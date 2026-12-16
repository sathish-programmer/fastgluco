import mongoose from 'mongoose';
import { User } from '../models/User';
import HabitLog from '../models/HabitLog';
import { FCMService } from '../services/fcmService';
import { toIst } from './cronUtils';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const LOOKBACK_DAYS = 120;
const CHUNK = 1000;

/** IST calendar day as YYYY-MM-DD (same day boundaries the app uses for the streak). */
const istDay = (d: Date) => toIst(d).toISOString().slice(0, 10);

export class StreakRescueCron {
  /**
   * Runs once in the evening (IST). Finds users whose habit streak is still alive
   * (they logged a habit yesterday) but who haven't logged one today, and sends a
   * push: "Your N-day streak ends at midnight". Uses the LogReminder type (same as the daily check-in reminder), so users
   * who switched off check-in reminders don't get it.
   */
  public static async sendStreakAtRiskPushes() {
    try {
      const now = new Date();
      const today = istDay(now);
      const yesterday = istDay(new Date(now.getTime() - DAY_MS));

      // Midnight IST today, expressed in UTC
      const istNow = toIst(now);
      istNow.setUTCHours(0, 0, 0, 0);
      const startOfTodayUtc = new Date(istNow.getTime() - IST_OFFSET_MS);
      const startOfYesterdayUtc = new Date(startOfTodayUtc.getTime() - DAY_MS);
      const lookbackStartUtc = new Date(startOfTodayUtc.getTime() - LOOKBACK_DAYS * DAY_MS);

      // 1. Users who logged a habit yesterday (their streak is alive) ...
      const loggedYesterday: mongoose.Types.ObjectId[] = await HabitLog.distinct('userId', {
        timestamp: { $gte: startOfYesterdayUtc, $lt: startOfTodayUtc }
      });
      if (loggedYesterday.length === 0) return;

      // ... and not yet today
      const loggedToday = new Set(
        (await HabitLog.distinct('userId', { userId: { $in: loggedYesterday }, timestamp: { $gte: startOfTodayUtc } })).map(String)
      );
      const atRiskIds = loggedYesterday.filter((id) => !loggedToday.has(String(id)));
      if (atRiskIds.length === 0) return;

      // Only active users
      const activeUsers = await User.find({ _id: { $in: atRiskIds }, isBlocked: false, isDeleted: false }).select('_id').lean();
      const activeIds = activeUsers.map((u: any) => u._id);

      let sent = 0;
      for (let i = 0; i < activeIds.length; i += CHUNK) {
        const ids = activeIds.slice(i, i + CHUNK);

        // 2. Distinct IST days with a habit log per user (lookback window)
        const rows: Array<{ _id: mongoose.Types.ObjectId; days: string[] }> = await HabitLog.aggregate([
          { $match: { userId: { $in: ids }, timestamp: { $gte: lookbackStartUtc, $lt: startOfTodayUtc } } },
          {
            $group: {
              _id: '$userId',
              days: { $addToSet: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp', timezone: 'Asia/Kolkata' } } }
            }
          }
        ]);

        // 3. Streak = consecutive days ending yesterday
        const pushes = rows
          .map((r) => {
            const days = new Set(r.days);
            let streak = 0;
            let cursor = new Date(`${yesterday}T00:00:00Z`);
            while (days.has(cursor.toISOString().slice(0, 10))) {
              streak++;
              cursor = new Date(cursor.getTime() - DAY_MS);
            }
            return { userId: String(r._id), streak };
          })
          .filter((p) => p.streak >= 1)
          .map((p) => ({
            userId: p.userId,
            title: p.streak === 1 ? 'Keep your streak going 🔥' : `Your ${p.streak}-day streak ends at midnight 🔥`,
            body:
              p.streak === 1
                ? 'You logged a habit yesterday. Log one today in Mito_Reboot to build your streak.'
                : 'Log one habit in Mito_Reboot before midnight to keep it going.',
            type: 'LogReminder' as const,
            data: { route: 'DailyCheckin' },
            metadata: { route: 'DailyCheckin', status: `streak-${today}` } as any
          }));

        if (pushes.length > 0) {
          await FCMService.sendBatch(pushes);
          sent += pushes.length;
        }
      }

      console.log(`[StreakRescueCron] Sent streak-at-risk push to ${sent} users.`);
    } catch (err) {
      console.error('[StreakRescueCron] Cron execution error:', err);
    }
  }
}
