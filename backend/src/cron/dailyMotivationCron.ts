import { User } from '../models/User';
import { FCMService } from '../services/fcmService';
import { queueEmail } from '../services/emailService';
import { getDailyMotivationForUser } from '../data/dailyMotivationData';
import { runWithConcurrency, toIst, isSameIstDay, istDayKey } from './cronUtils';

const FEATURE_LAUNCH_DATE = new Date('2026-10-26T00:00:00.000Z');
const EMAIL_CONCURRENCY = 5;

export class DailyMotivationCron {
  /**
   * Run every 15 minutes to evaluate whether users are due for their daily motivation notification.
   * Compares time against user's configured dailyMotivationTime in Indian Standard Time (IST).
   *
   * Suppression rules:
   * 1. If user already opened the app and viewed today's motivation popup, suppress push notification.
   * 2. If user already received today's notification, prevent duplicate push.
   * 3. Respect user push preferences and notification permissions.
   *
   * Scales by streaming lean users (only needed fields), sending FCM in batches
   * (FCMService.sendBatch), bounding email concurrency, and marking users with one bulkWrite.
   */
  public static async sendDailyMotivationPush(): Promise<void> {
    try {
      const now = new Date();
      const istTime = toIst(now);
      const currentHour = istTime.getUTCHours();
      const currentMinute = istTime.getUTCMinutes();
      const dayKey = istDayKey(istTime);

      const cursor = User.find({
        isBlocked: false,
        isDeleted: false,
        dailyMotivationEnabled: { $ne: false }
      })
        .select(
          '_id name email notificationPreferences dailyMotivationTime ' +
          'lastDailyMotivationSentAt lastDailyMotivationViewedAt dailyMotivationDayOffset dailyMotivationStartDate'
        )
        .lean()
        .cursor();

      type Due = { userId: string; email?: string; name: string; dayNumber: number; text: string; emailEnabled: boolean; resetStartDate: boolean };
      const due: Due[] = [];

      for await (const user of cursor as AsyncIterable<any>) {
        try {
          const pushPrefs = user.notificationPreferences?.push;
          if (pushPrefs && pushPrefs.dailyMotivation === false) continue;

          // User configured motivation time (default: 08:00 AM)
          const targetTimeStr = user.dailyMotivationTime || user.notificationPreferences?.dailyMotivationTime || '08:00';
          const [targetHour, targetMinute = 0] = String(targetTimeStr).split(':').map(Number);
          if (currentHour !== targetHour) continue;
          if (Math.abs(currentMinute - targetMinute) > 15) continue;

          // 1. DUPLICATE CHECK: already received today (IST)?
          if (user.lastDailyMotivationSentAt && isSameIstDay(new Date(user.lastDailyMotivationSentAt), istTime)) continue;

          // 2. SUPPRESSION RULE: already viewed today's motivation in-app?
          if (user.lastDailyMotivationViewedAt && isSameIstDay(new Date(user.lastDailyMotivationViewedAt), istTime)) {
            console.log(`[DailyMotivationCron] User ${user._id} already viewed Day's motivation in app. Push notification suppressed.`);
            continue;
          }

          // 3. 365-day sequential message
          let startDate = user.dailyMotivationStartDate ? new Date(user.dailyMotivationStartDate) : null;
          const resetStartDate = !startDate || startDate < FEATURE_LAUNCH_DATE;
          if (resetStartDate) startDate = now;
          const { dayNumber, text } = getDailyMotivationForUser(startDate as Date, user.dailyMotivationDayOffset || 0);

          const prefs = user.notificationPreferences || {};
          due.push({
            userId: String(user._id),
            email: user.email,
            name: user.name || 'Valued Member',
            dayNumber,
            text,
            emailEnabled: prefs.email?.dailyMotivation === true || prefs.sms?.dailyMotivation === true,
            resetStartDate
          });
        } catch (userErr) {
          console.error(`[DailyMotivationCron] Error evaluating user ${user?._id}:`, userErr);
        }
      }

      if (due.length === 0) return;

      // 4. Batched FCM push
      const { deliveredUserIds } = await FCMService.sendBatch(
        due.map((d) => ({
          userId: d.userId,
          title: `Mito Reboot • Day ${d.dayNumber}`,
          body: d.text,
          type: 'DailyMotivation' as const,
          data: {
            route: 'DailyMotivation',
            notificationType: 'DailyMotivation',
            dayNumber: String(d.dayNumber),
            message: d.text
          }
        }))
      );

      // 5. Email (queued; direct fallback bounded to EMAIL_CONCURRENCY)
      const emailUsers = due.filter((d) => d.emailEnabled && d.email);
      await runWithConcurrency(emailUsers, EMAIL_CONCURRENCY, (d) =>
        queueEmail('sendDailyMotivationEmail', [d.email as string, d.name, d.dayNumber, d.text], {
          jobId: `motivation-${d.userId}-${dayKey}`
        })
      );
      const emailed = new Set(emailUsers.map((d) => d.userId));

      // 6. Single bulkWrite for start-date resets and sent markers
      const ops: any[] = [];
      let sentCount = 0;
      for (const d of due) {
        const $set: Record<string, Date> = {};
        if (d.resetStartDate) $set.dailyMotivationStartDate = now;
        if (deliveredUserIds.has(d.userId) || emailed.has(d.userId)) {
          $set.lastDailyMotivationSentAt = now;
          sentCount++;
        }
        if (Object.keys($set).length > 0) {
          ops.push({ updateOne: { filter: { _id: d.userId }, update: { $set } } });
        }
      }
      if (ops.length > 0) await User.bulkWrite(ops, { ordered: false });

      console.log(`[DailyMotivationCron] Due: ${due.length}, push delivered: ${deliveredUserIds.size}, emailed: ${emailed.size}, marked sent: ${sentCount}.`);
    } catch (err) {
      console.error('[DailyMotivationCron] Cron execution error:', err);
    }
  }
}
