import admin from '../config/firebaseAdmin';
import { Notification, NotificationType, INotificationMetadata } from '../models/Notification';
import { User } from '../models/User';

export interface SendPushOptions {
  title: string;
  body: string;
  type?: NotificationType;
  data?: Record<string, string>;
  metadata?: INotificationMetadata;
}

export interface BroadcastResult {
  /** Active (not blocked/deleted) users */
  activeUsers: number;
  /** Active users with at least one push token */
  usersWithTokens: number;
  /** Unique device tokens attempted */
  devices: number;
  delivered: number;
  failed: number;
  /** Users with at least one device that accepted the push */
  usersReached: number;
  prunedTokens: number;
  /** FCM error code -> count */
  errors: Record<string, number>;
}

export class FCMService {
  /**
   * Returns true when the user's push preferences suppress this notification type.
   */
  private static isPushSuppressed(type: NotificationType, user: any, userId: string): boolean {
    if (user.notificationPreferences?.push) {
      const pushPrefs = user.notificationPreferences.push;
      if (type === 'SpikeAlert' && (pushPrefs.healthInsights === false || pushPrefs.biomarkersSpikes === false)) {
        console.log(`[FCM] Suppressed SpikeAlert push for user ${userId} per notification preferences.`);
        return true;
      }
      if (type === 'LogReminder' && pushPrefs.dailyCheckin === false) {
        console.log(`[FCM] Suppressed LogReminder push for user ${userId} per notification preferences.`);
        return true;
      }
      if (['HabitReminder', 'BreathworkReminder'].includes(type) && (pushPrefs.habitsBreathwork === false || pushPrefs.habitReminders === false)) {
        console.log(`[FCM] Suppressed ${type} push for user ${userId} per habits reminder preference.`);
        return true;
      }
      if (['ReportProcessed', 'ReportUploadReminder'].includes(type) && pushPrefs.reportUpload === false) {
        console.log(`[FCM] Suppressed ${type} push for user ${userId} per notification preferences.`);
        return true;
      }
      if (type === 'DailyMotivation' && (pushPrefs.dailyMotivation === false || user.dailyMotivationEnabled === false)) {
        console.log(`[FCM] Suppressed DailyMotivation push for user ${userId} per notification preferences.`);
        return true;
      }
      if (
        ['OrderPlaced', 'OrderPaid', 'OrderProcessing', 'OrderShipped', 'OrderDelivered', 'OrderCancelled'].includes(type) &&
        pushPrefs.orderUpdates === false
      ) {
        console.log(`[FCM] Suppressed ${type} order push for user ${userId} per notification preferences.`);
        return true;
      }
    }
    return false;
  }

  /** Collect unique device tokens from fcmTokens[] and legacy fcmToken. */
  private static collectTokens(user: any): string[] {
    const tokenSet = new Set<string>();
    if (Array.isArray(user?.fcmTokens)) {
      user.fcmTokens.forEach((dt: any) => {
        if (dt && dt.token && typeof dt.token === 'string' && dt.token.trim()) {
          tokenSet.add(dt.token.trim());
        }
      });
    }
    if (user?.fcmToken && typeof user.fcmToken === 'string' && user.fcmToken.trim()) {
      tokenSet.add(user.fcmToken.trim());
    }
    return Array.from(tokenSet);
  }

  private static readonly DEAD_TOKEN_CODES = [
    'messaging/registration-token-not-registered',
    'messaging/invalid-registration-token',
    'messaging/invalid-argument'
  ];

  /**
   * Batch send for cron fan-out (daily motivation, check-in reminders).
   * Per chunk of users: one Notification.insertMany (same fields as sendNotificationToUser),
   * one lean User lookup, one unread-count aggregate, and messaging().sendEach with <=500
   * messages per call. Dead tokens are pruned with a single bulkWrite.
   * Returns the set of userIds with at least one successful delivery.
   */
  public static async sendBatch(items: Array<{ userId: string } & SendPushOptions>): Promise<{
    deliveredUserIds: Set<string>;
    successCount: number;
    failureCount: number;
  }> {
    const deliveredUserIds = new Set<string>();
    let successCount = 0;
    let failureCount = 0;
    const USER_CHUNK = 500;

    for (let i = 0; i < items.length; i += USER_CHUNK) {
      const chunk = items.slice(i, i + USER_CHUNK);
      try {
        const now = new Date();
        // 1. In-app notification records (single insertMany)
        const notifDocs = await Notification.insertMany(
          chunk.map(({ userId, title, body, type = 'General', data = {}, metadata = {} }) => ({
            userId,
            title,
            body,
            type,
            metadata: {
              ...metadata,
              route: data.route || metadata.route,
              appointmentId: data.appointmentId || metadata.appointmentId,
              orderId: data.orderId || metadata.orderId,
              status: data.status || metadata.status
            },
            isRead: false,
            sentAt: now,
            isSent: true
          })),
          { ordered: false }
        );

        const notifIdByUser = new Map<string, string>(
          notifDocs.map((d: any) => [String(d.userId), String(d._id)] as [string, string])
        );

        // 2. Users (tokens + prefs) in one lean query
        const userIds = chunk.map((c) => c.userId);
        const users = await User.find({ _id: { $in: userIds } })
          .select('fcmTokens fcmToken notificationPreferences dailyMotivationEnabled')
          .lean();
        const userMap = new Map(users.map((u: any) => [String(u._id), u]));

        // 3. Unread counts for iOS badges (single aggregate)
        const unreadAgg = await Notification.aggregate([
          { $match: { userId: { $in: users.map((u: any) => u._id) }, isRead: false, isDeleted: false } },
          { $group: { _id: '$userId', count: { $sum: 1 } } }
        ]);
        const unreadMap = new Map(unreadAgg.map((r: any) => [String(r._id), r.count as number]));

        // 4. Build one message per device token
        const messages: admin.messaging.Message[] = [];
        const meta: Array<{ userId: string; token: string }> = [];
        chunk.forEach((item) => {
          const { userId, title, body, type = 'General', data = {} } = item;
          const user = userMap.get(String(userId));
          if (!user) return;
          if (FCMService.isPushSuppressed(type, user, userId)) return;
          const tokens = FCMService.collectTokens(user);
          if (tokens.length === 0) return;

          const payloadData: Record<string, string> = {
            notificationType: type,
            notificationId: notifIdByUser.get(String(userId)) || '',
            timestamp: now.toISOString(),
            ...data
          };
          Object.keys(payloadData).forEach((k) => {
            if (typeof payloadData[k] !== 'string') payloadData[k] = String(payloadData[k]);
          });
          const isSoundEnabled = user.notificationPreferences?.alarmSoundEnabled !== false;

          for (const token of tokens) {
            messages.push({
              token,
              notification: { title, body },
              data: payloadData,
              android: {
                priority: 'high',
                notification: {
                  channelId: 'mitoreboot_notifications',
                  sound: isSoundEnabled ? 'health_bell' : undefined,
                  defaultSound: false,
                  defaultVibrateTimings: true,
                  icon: 'ic_stat_notification',
                  color: '#0D9488'
                }
              },
              apns: {
                headers: { 'apns-priority': '10' },
                payload: {
                  aps: {
                    sound: isSoundEnabled ? 'health_bell.wav' : undefined,
                    badge: unreadMap.get(String(userId)) || 0
                  }
                }
              }
            });
            meta.push({ userId: String(userId), token });
          }
        });

        // 5. Send in <=500-message batches
        const deadByUser = new Map<string, string[]>();
        for (let m = 0; m < messages.length; m += 500) {
          const slice = messages.slice(m, m + 500);
          const res = await admin.messaging().sendEach(slice);
          successCount += res.successCount;
          failureCount += res.failureCount;
          res.responses.forEach((r, k) => {
            const { userId, token } = meta[m + k];
            if (r.success) {
              deliveredUserIds.add(userId);
            } else if (r.error && FCMService.DEAD_TOKEN_CODES.includes(r.error.code)) {
              const arr = deadByUser.get(userId) || [];
              arr.push(token);
              deadByUser.set(userId, arr);
            }
          });
        }

        // 6. Prune dead tokens (single bulkWrite)
        if (deadByUser.size > 0) {
          const ops = Array.from(deadByUser.entries()).map(([userId, dead]) => {
            const legacy = userMap.get(userId)?.fcmToken;
            return {
              updateOne: {
                filter: { _id: userId },
                update: {
                  $pull: { fcmTokens: { token: { $in: dead } } },
                  ...(legacy && dead.includes(legacy) ? { $unset: { fcmToken: 1 } } : {})
                }
              }
            };
          });
          await User.bulkWrite(ops as any, { ordered: false }).catch((e) =>
            console.warn('[FCM Batch] Dead token prune failed:', e?.message)
          );
        }
        console.log(`[FCM Batch] ${chunk.length} users, ${messages.length} messages: ${deliveredUserIds.size} users delivered so far.`);
      } catch (err) {
        console.error('[FCM Batch] Error dispatching batch:', err);
      }
    }

    return { deliveredUserIds, successCount, failureCount };
  }

  /**
   * Send a rich push notification to a specific user across all registered devices
   */
  public static async sendNotificationToUser(
    userId: string,
    options: SendPushOptions
  ): Promise<boolean> {
    const { title, body, type = 'General', data = {}, metadata = {} } = options;

    try {
      // 1. Create in-app notification record in Database
      const notifDoc = await Notification.create({
        userId,
        title,
        body,
        type,
        metadata: {
          ...metadata,
          route: data.route || metadata.route,
          appointmentId: data.appointmentId || metadata.appointmentId,
          orderId: data.orderId || metadata.orderId,
          status: data.status || metadata.status
        },
        isRead: false,
        sentAt: new Date(),
        isSent: true
      });

      const user = await User.findById(userId);
      if (!user) {
        console.warn(`[FCM] User ${userId} not found, saved in-app notification only.`);
        return false;
      }

      // Check user push notification preferences
      if (FCMService.isPushSuppressed(type, user, userId)) {
        return false;
      }

      // Collect all valid tokens from fcmTokens array and legacy fcmToken field
      const tokens = FCMService.collectTokens(user);

      if (tokens.length === 0) {
        console.log(`[FCM] No active device tokens registered for user ${userId}. In-app notification saved.`);
        return false;
      }

      // 3. Count unread notifications for iOS badge
      const unreadCount = await Notification.countDocuments({
        userId,
        isRead: false,
        isDeleted: false
      });

      // 4. Construct payload ensuring strictly string values in data map
      const payloadData: Record<string, string> = {
        notificationType: type,
        notificationId: notifDoc._id.toString(),
        timestamp: new Date().toISOString(),
        ...data
      };

      // Ensure all values are strings
      Object.keys(payloadData).forEach((key) => {
        if (typeof payloadData[key] !== 'string') {
          payloadData[key] = String(payloadData[key]);
        }
      });

      const isSoundEnabled = user.notificationPreferences?.alarmSoundEnabled !== false;

      const message: admin.messaging.MulticastMessage = {
        tokens,
        notification: {
          title,
          body
        },
        data: payloadData,
        android: {
          priority: 'high',
          notification: {
            channelId: 'mitoreboot_notifications',
            sound: isSoundEnabled ? 'health_bell' : undefined,
            defaultSound: false,
            defaultVibrateTimings: true,
            icon: 'ic_stat_notification',
            color: '#0D9488'
          }
        },
        apns: {
          headers: {
            'apns-priority': '10'
          },
          payload: {
            aps: {
              sound: isSoundEnabled ? 'health_bell.wav' : undefined,
              badge: unreadCount
            }
          }
        }
      };

      // 5. Send via Firebase Admin Multicast
      const response = await admin.messaging().sendEachForMulticast(message);
      console.log(`[FCM] Sent notification to user ${userId}: ${response.successCount} succeeded, ${response.failureCount} failed.`);

      // 6. Prune dead or invalid tokens automatically
      if (response.failureCount > 0) {
        const deadTokens: string[] = [];
        response.responses.forEach((resp, idx) => {
          if (!resp.success && resp.error) {
            const errorCode = resp.error.code;
            console.warn(`[FCM] Token delivery error for token [${tokens[idx].substring(0, 10)}...]:`, errorCode);
            if (
              errorCode === 'messaging/registration-token-not-registered' ||
              errorCode === 'messaging/invalid-registration-token' ||
              errorCode === 'messaging/invalid-argument'
            ) {
              deadTokens.push(tokens[idx]);
            }
          }
        });

        if (deadTokens.length > 0) {
          console.log(`[FCM] Pruning ${deadTokens.length} dead tokens for user ${userId}`);
          await User.updateOne(
            { _id: userId },
            {
              $pull: { fcmTokens: { token: { $in: deadTokens } } },
              ...(deadTokens.includes(user.fcmToken || '') ? { $unset: { fcmToken: 1 } } : {})
            }
          );
        }
      }

      return response.successCount > 0;
    } catch (error) {
      console.error('[FCM] Error dispatching push notification:', error);
      return false;
    }
  }

  /**
   * Backwards-compatible method used across existing controllers
   */
  public static async sendPushNotification(
    userId: string,
    title: string,
    body: string,
    type: any = 'General',
    extraData?: Record<string, string>
  ): Promise<boolean> {
    return this.sendNotificationToUser(userId, {
      title,
      body,
      type,
      data: extraData
    });
  }

  /**
   * Broadcast push notification to all active users.
   * Returns real delivery counts from FCM and prunes tokens FCM reports as dead.
   */
  public static async broadcastNotification(
    title: string,
    body: string,
    extraData?: Record<string, string>
  ): Promise<BroadcastResult> {
    const result: BroadcastResult = {
      activeUsers: 0,
      usersWithTokens: 0,
      devices: 0,
      delivered: 0,
      failed: 0,
      usersReached: 0,
      prunedTokens: 0,
      errors: {}
    };

    // 1. In-app broadcast record (shown in every user's bell, push or not)
    await Notification.create({
      title,
      body,
      type: 'General',
      isRead: false,
      sentAt: new Date(),
      isSent: true
    });

    result.activeUsers = await User.countDocuments({ isBlocked: false, isDeleted: false });

    // 2. Collect tokens per user (a token is sent once even if it appears on two accounts)
    const users = await User.find({
      $or: [
        { 'fcmTokens.0': { $exists: true } },
        { fcmToken: { $exists: true, $ne: '' } }
      ],
      isBlocked: false,
      isDeleted: false
    }).select('fcmTokens fcmToken').lean();

    const tokenOwners = new Map<string, Set<string>>();
    users.forEach((u: any) => {
      const userId = String(u._id);
      FCMService.collectTokens(u).forEach((token) => {
        if (!tokenOwners.has(token)) tokenOwners.set(token, new Set());
        tokenOwners.get(token)!.add(userId);
      });
    });

    const tokenList = Array.from(tokenOwners.keys());
    result.usersWithTokens = users.length;
    result.devices = tokenList.length;
    if (tokenList.length === 0) {
      console.log('[FCM Broadcast] No registered tokens found.');
      return result;
    }

    console.log(`[FCM Broadcast] Broadcasting to ${tokenList.length} devices of ${users.length} users...`);

    const deadTokens: string[] = [];
    const reachedUsers = new Set<string>();

    // 3. Batch dispatch in chunks of 500 (Firebase multicast limit)
    const batchSize = 500;
    for (let i = 0; i < tokenList.length; i += batchSize) {
      const batchTokens = tokenList.slice(i, i + batchSize);
      const message: admin.messaging.MulticastMessage = {
        tokens: batchTokens,
        notification: { title, body },
        data: {
          notificationType: 'General',
          route: 'Notifications',
          timestamp: new Date().toISOString(),
          ...(extraData || {})
        },
        android: {
          priority: 'high',
          notification: {
            channelId: 'mitoreboot_notifications',
            sound: 'health_bell',
            icon: 'ic_stat_notification',
            color: '#0D9488'
          }
        },
        apns: {
          headers: { 'apns-priority': '10' },
          payload: { aps: { sound: 'health_bell.wav' } }
        }
      };

      try {
        const res = await admin.messaging().sendEachForMulticast(message);
        result.delivered += res.successCount;
        result.failed += res.failureCount;
        res.responses.forEach((r, idx) => {
          const token = batchTokens[idx];
          if (r.success) {
            tokenOwners.get(token)?.forEach((id) => reachedUsers.add(id));
            return;
          }
          const code = r.error?.code || 'unknown';
          result.errors[code] = (result.errors[code] || 0) + 1;
          if (FCMService.DEAD_TOKEN_CODES.includes(code)) deadTokens.push(token);
        });
      } catch (error: any) {
        // Whole batch rejected (e.g. Firebase credentials or quota): count every token as failed
        const code = error?.code || 'batch-error';
        console.error('[FCM Broadcast] Batch failed:', error?.message || error);
        result.failed += batchTokens.length;
        result.errors[code] = (result.errors[code] || 0) + batchTokens.length;
      }
    }

    result.usersReached = reachedUsers.size;

    // 4. Remove dead tokens so future sends don't count them
    if (deadTokens.length > 0) {
      try {
        await User.updateMany(
          { 'fcmTokens.token': { $in: deadTokens } },
          { $pull: { fcmTokens: { token: { $in: deadTokens } } } }
        );
        await User.updateMany({ fcmToken: { $in: deadTokens } }, { $unset: { fcmToken: 1 } });
        result.prunedTokens = deadTokens.length;
      } catch (pruneErr: any) {
        console.error('[FCM Broadcast] Failed to prune dead tokens:', pruneErr?.message || pruneErr);
      }
    }

    console.log(
      `[FCM Broadcast] Done: ${result.delivered}/${result.devices} devices delivered, ${result.failed} failed, ` +
      `${result.usersReached}/${result.usersWithTokens} users reached, ${result.prunedTokens} dead tokens removed` +
      (Object.keys(result.errors).length ? `, errors ${JSON.stringify(result.errors)}` : '')
    );
    return result;
  }
}
