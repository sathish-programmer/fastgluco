import { User } from '../models/User';
import HabitLog from '../models/HabitLog';
import { FoodLog } from '../models/FoodLog';
import { FCMService } from '../services/fcmService';
import { queueEmail } from '../services/emailService';
import { runWithConcurrency, toIst, isSameIstDay, istDayKey } from './cronUtils';

const EMAIL_CONCURRENCY = 5;
const ACTIVITY_CHUNK = 1000;

export class DailyCheckinReminderCron {
  /**
   * Run hourly to check for users due for their daily metabolic check-in reminder.
   * Streams lean users, checks today's activity with 2 queries per 1000 candidates,
   * sends FCM in batches, bounds email concurrency, and marks users with one bulkWrite.
   */
  public static async sendDailyCheckinReminders() {
    try {
      const now = new Date();
      const istTime = toIst(now);
      const currentHour = istTime.getUTCHours();
      const dayKey = istDayKey(istTime);

      // Start of day in UTC corresponding to midnight IST today
      const startOfDayIst = new Date(istTime);
      startOfDayIst.setUTCHours(0, 0, 0, 0);
      const startOfDayUtc = new Date(startOfDayIst.getTime() - 5.5 * 60 * 60 * 1000);

      const cursor = User.find({ isBlocked: false, isDeleted: false })
        .select('_id name email notificationPreferences checkinReminderTime lastCheckinReminderSentAt')
        .lean()
        .cursor();

      type Candidate = { userId: string; _id: any; email?: string; name: string; pushEnabled: boolean; emailEnabled: boolean };
      const candidates: Candidate[] = [];

      for await (const user of cursor as AsyncIterable<any>) {
        try {
          const userTimeStr = user.checkinReminderTime || user.notificationPreferences?.checkinReminderTime || '20:00';
          const [userHour] = String(userTimeStr).split(':').map(Number);
          if (userHour !== currentHour) continue;

          if (user.lastCheckinReminderSentAt && isSameIstDay(new Date(user.lastCheckinReminderSentAt), istTime)) continue;

          const prefs = user.notificationPreferences || {};
          const pushEnabled = prefs.push?.dailyCheckin !== false;
          const emailEnabled = (prefs.email?.dailyCheckin === true || prefs.sms?.dailyCheckin === true) && !!user.email;
          if (!pushEnabled && !emailEnabled) continue;

          candidates.push({ userId: String(user._id), _id: user._id, email: user.email, name: user.name || 'Valued Patient', pushEnabled, emailEnabled });
        } catch (userErr) {
          console.error(`[DailyCheckinReminderCron] Error evaluating user ${user?._id}:`, userErr);
        }
      }

      if (candidates.length === 0) return;

      // Skip users who already completed check-in or food log today
      const activeToday = new Set<string>();
      for (let i = 0; i < candidates.length; i += ACTIVITY_CHUNK) {
        const ids = candidates.slice(i, i + ACTIVITY_CHUNK).map((c) => c._id);
        const [habitUsers, foodUsers] = await Promise.all([
          HabitLog.distinct('userId', { userId: { $in: ids }, timestamp: { $gte: startOfDayUtc } }),
          FoodLog.distinct('userId', { userId: { $in: ids }, loggedAt: { $gte: startOfDayUtc } })
        ]);
        habitUsers.forEach((id: any) => activeToday.add(String(id)));
        foodUsers.forEach((id: any) => activeToday.add(String(id)));
      }
      const due = candidates.filter((c) => !activeToday.has(c.userId));
      if (due.length === 0) return;

      // 1. Batched FCM push
      const pushUsers = due.filter((d) => d.pushEnabled);
      if (pushUsers.length > 0) {
        await FCMService.sendBatch(
          pushUsers.map((d) => ({
            userId: d.userId,
            title: 'Mito Reboot • Daily Health Check-in',
            body: 'Time for your daily metabolic check-in! Log your habits to keep your cellular defense active.',
            type: 'LogReminder' as const,
            data: { route: 'DailyCheckin' }
          }))
        );
      }

      // 2. Email reminders (queued; direct fallback bounded)
      const emailUsers = due.filter((d) => d.emailEnabled);
      await runWithConcurrency(emailUsers, EMAIL_CONCURRENCY, (d) =>
        queueEmail('sendDailyCheckinEmail', [d.email as string, d.name], { jobId: `checkin-${d.userId}-${dayKey}` })
      );

      // 3. Mark as sent (same semantics as before: attempted push or email)
      await User.bulkWrite(
        due.map((d) => ({
          updateOne: { filter: { _id: d._id }, update: { $set: { lastCheckinReminderSentAt: now } } }
        })),
        { ordered: false }
      );

      console.log(`[DailyCheckinReminderCron] Reminded ${due.length} users (push: ${pushUsers.length}, email: ${emailUsers.length}).`);
    } catch (err) {
      console.error('[DailyCheckinReminderCron] Cron execution error:', err);
    }
  }
}
