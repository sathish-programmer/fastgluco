import cron from 'node-cron';

type ScheduledTask = ReturnType<typeof cron.schedule>;
import { SubscriptionCron } from './subscriptionCron';
import { AppointmentReminderCron } from './appointmentReminderCron';
import { VendorOrderStatusCron } from './vendorOrderStatusCron';
import { DailyCheckinReminderCron } from './dailyCheckinReminderCron';
import { StreakRescueCron } from './streakRescueCron';
import { DailyMotivationCron } from './dailyMotivationCron';
import { FoodSyncService } from '../services/foodSyncService';
import { AppHealthSyncService } from '../services/appHealthSyncService';
import { CronLockService } from '../utils/cronLock';
import { enqueueLibreSyncForAllUsers } from '../queues/libreQueue';
import { cleanupLocalUploads, StorageService } from '../services/storageService';
import { UserDataPurgeService } from '../services/userDataPurgeService';

/**
 * All node-cron schedules. Registered by the dedicated worker process (src/worker.ts),
 * or by the API when RUN_JOBS_IN_API=true (local dev). CronLock (with release + heartbeat)
 * still guards against overlap / multiple hosts. Jobs that notify users fail CLOSED.
 */
const tasks: ScheduledTask[] = [];
let registered = false;

const NOTIFY = { failClosed: true };

export const registerCronJobs = (): void => {
  if (registered) return;
  registered = true;

  // Daily subscription expiry checks (sends expiry emails -> fail closed)
  tasks.push(cron.schedule('0 0 * * *', async () => {
    await CronLockService.withLock('checkExpiringSubscriptions', 300000, async () => {
      console.log('Running daily cron jobs...');
      await SubscriptionCron.checkExpiringSubscriptions();
    }, NOTIFY);
  }));

  // Weekly food database sync from source URLs at 2:00 AM every Sunday
  tasks.push(cron.schedule('0 2 * * 0', async () => {
    await CronLockService.withLock('weeklyFoodSync', 600000, async () => {
      console.log('Running weekly food database sync...');
      await FoodSyncService.syncAllDatasets();
    });
  }));

  // LibreLinkUp auto-sync every 10 minutes: enqueue one BullMQ job per active user
  // (falls back to the sequential in-process loop when Redis is down)
  tasks.push(cron.schedule('*/10 * * * *', async () => {
    await CronLockService.withLock('libreBackgroundSync', 500000, async () => {
      const res = await enqueueLibreSyncForAllUsers();
      if (res.mode === 'queued') {
        console.log(`[LibreSync] Enqueued ${res.count} user sync jobs.`);
      } else {
        console.log(`LibreLinkUp sync complete: ${res.succeeded} users succeeded, ${res.failed} users failed.`);
      }
    });
  }));

  // Appointment reminders — every minute (emails 30 / 10 mins before)
  tasks.push(cron.schedule('* * * * *', async () => {
    await CronLockService.withLock('appointmentReminders', 50000, async () => {
      await AppointmentReminderCron.sendUpcomingReminders();
    }, { ...NOTIFY, minHoldMs: 50000 });
  }));

  // Daily metabolic check-in reminder — hourly
  tasks.push(cron.schedule('0 * * * *', async () => {
    await CronLockService.withLock('dailyCheckinReminders', 300000, async () => {
      await DailyCheckinReminderCron.sendDailyCheckinReminders();
    }, NOTIFY);
  }));

  // Streak at risk — 9 PM IST: users who logged yesterday but not yet today
  tasks.push(cron.schedule('0 21 * * *', async () => {
    await CronLockService.withLock('streakRescuePush', 600000, async () => {
      await StreakRescueCron.sendStreakAtRiskPushes();
    }, NOTIFY);
  }, { timezone: 'Asia/Kolkata' }));

  // Daily Motivation 365 — every 15 mins (IST)
  tasks.push(cron.schedule('*/15 * * * *', async () => {
    await CronLockService.withLock('dailyMotivationPush', 600000, async () => {
      await DailyMotivationCron.sendDailyMotivationPush();
    }, NOTIFY);
  }, { timezone: 'Asia/Kolkata' }));

  // Vendor order status (Arivu Foods) at 9 AM and 10 PM IST
  tasks.push(cron.schedule('0 9,22 * * *', async () => {
    await CronLockService.withLock('vendorOrderStatus', 600000, async () => {
      console.log('[VendorOrderStatusCron] Running scheduled 9 AM / 10 PM IST vendor order status sync...');
      await VendorOrderStatusCron.syncActiveVendorOrders();
    });
  }, { timezone: 'Asia/Kolkata' }));

  // Periodic evaluator (every 15 mins) for admin-configured vendor polling interval
  tasks.push(cron.schedule('*/15 * * * *', async () => {
    await CronLockService.withLock('vendorPeriodicPoll', 600000, async () => {
      await VendorOrderStatusCron.checkAndRunPeriodicPoll();
    });
  }));

  // App Store & Play Store metrics sync (every 6 hours)
  tasks.push(cron.schedule('0 */6 * * *', async () => {
    await CronLockService.withLock('appHealthSync', 1800000, async () => {
      console.log('[AppHealthSync] Running scheduled App Store & Play Store metrics sync...');
      const config = await AppHealthSyncService.getOrCreateConfig();
      if (config.autoSyncEnabled) {
        await AppHealthSyncService.syncAll();
      }
    });
  }));

  // Remove local copies of uploads older than 48h that are safely stored in R2 (daily 03:30)
  tasks.push(cron.schedule('30 3 * * *', async () => {
    if (!StorageService.isEnabled()) return;
    await CronLockService.withLock('localUploadCleanup', 3600000, async () => {
      const r = await cleanupLocalUploads(48);
      console.log(`[UploadCleanup] scanned=${r.scanned} deleted=${r.deleted} kept=${r.kept} errors=${r.errors}`);
    });
  }));

  // Erase accounts whose 30-day deletion recovery period has ended (daily 04:00 server time)
  tasks.push(cron.schedule('0 4 * * *', async () => {
    await CronLockService.withLock('purgeDeletedAccounts', 3600000, async () => {
      const purged = await UserDataPurgeService.purgeDueAccounts(200);
      console.log(`[Purge] Deleted-account purge finished: ${purged} accounts erased.`);
    });
  }));

  console.log('Cron jobs scheduled successfully.');
};

export const stopCronJobs = (): void => {
  tasks.forEach((t) => {
    try { t.stop(); } catch { /* ignore */ }
  });
  tasks.length = 0;
  registered = false;
};
