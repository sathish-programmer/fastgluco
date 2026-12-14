import dotenv from 'dotenv';
import path from 'path';

// Load environment variables from backend root directory
dotenv.config({ path: path.join(__dirname, '../.env') });

import app from './app';
import { connectDB } from './config/db';
import { EmailService } from './services/emailService';
import { seedWorkflows } from './utils/seedWorkflows';
import { seedAskMitoTopics } from './utils/seedAskMitoTopics';
import { PaymentGatewayConfig } from './models/PaymentGatewayConfig';
import { Invoice } from './models/Invoice';
import { UserSubscription } from './models/UserSubscription';
import { CronLockService } from './utils/cronLock';
import { terminateOcrScheduler } from './utils/ocrScheduler';
import mongoose from 'mongoose';
import { Server } from 'http';
import { registerCronJobs, stopCronJobs } from './cron/scheduler';
import { startQueueWorkers, closeQueueWorkers } from './queues/workers';
import { closeQueues } from './queues/bull';
import { closeRedis } from './config/redis';

const PORT = process.env.PORT || 5001;

// Tokens signed with a hard-coded fallback secret could be forged by anyone who reads the code
if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16)) {
  console.error('[Startup] JWT_SECRET is missing or too short in production. Refusing to start.');
  process.exit(1);
}

// PM2 cluster mode sets NODE_APP_INSTANCE per worker ('0' for the first one).
// Boot-time seeding/backfills run only in the primary worker (or when not under PM2).
const IS_PRIMARY_WORKER = process.env.NODE_APP_INSTANCE === undefined || process.env.NODE_APP_INSTANCE === '0';

// Cron schedules + BullMQ consumers live in the dedicated worker process (src/worker.ts,
// PM2 app "mitoreboot-worker"). For local dev without a worker, set RUN_JOBS_IN_API=true
// to run them in-process (primary instance only).
const RUN_JOBS_IN_API = process.env.RUN_JOBS_IN_API === 'true';

let httpServer: Server | null = null;
let shuttingDown = false;

const shutdown = async (signal: string) => {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[Shutdown] ${signal} received — closing HTTP server...`);
  const force = setTimeout(() => {
    console.error('[Shutdown] Timed out, forcing exit.');
    process.exit(1);
  }, 15000);
  force.unref();
  try {
    if (httpServer) {
      await new Promise<void>((resolve) => httpServer!.close(() => resolve()));
    }
    if (RUN_JOBS_IN_API) {
      stopCronJobs();
      await closeQueueWorkers();
    }
    await closeQueues();
    await terminateOcrScheduler().catch(() => {});
    await mongoose.connection.close();
    await closeRedis();
    console.log('[Shutdown] Clean exit.');
    process.exit(0);
  } catch (err) {
    console.error('[Shutdown] Error during shutdown:', err);
    process.exit(1);
  }
};

process.on('SIGTERM', () => { shutdown('SIGTERM'); });
process.on('SIGINT', () => { shutdown('SIGINT'); });
process.on('unhandledRejection', (reason) => {
  console.error('[Process] Unhandled promise rejection:', reason);
});

// Boot up server
const bootstrap = async () => {
  try {
    // Connect to database
    await connectDB();

    const bootLock = IS_PRIMARY_WORKER ? await CronLockService.acquireHandle('bootSeedTasks', 60000) : null;
    const runBootTasks = !!bootLock;
    if (!runBootTasks) {
      console.log(`[Init] Skipping boot seeding/backfills on worker ${process.env.NODE_APP_INSTANCE}`);
    }

    // Auto-reseed AI chat workflows (upsert correct 3-mode workflows + remove stale)
    if (runBootTasks) {
      await seedWorkflows();
      await seedAskMitoTopics();
    }

    // Verify Brevo SMTP connection
    await EmailService.verifyConnection();

    // Ensure PaymentGatewayConfig has the official registered corporate address and official tagline
    if (runBootTasks) try {
      const pgConfig = await PaymentGatewayConfig.findOne();
      if (pgConfig) {
        let needsSave = false;
        if (!pgConfig.appTagline || pgConfig.appTagline === 'The circadian fasting app' || pgConfig.appTagline.includes('METABOLIC HEALTH') || pgConfig.appTagline.includes('Cellular Health')) {
          pgConfig.appTagline = 'Preventive Lifestyle App';
          needsSave = true;
        }
        if (needsSave) {
          await pgConfig.save();
          console.log('[Init] Updated PaymentGatewayConfig tagline to Preventive Lifestyle App');
        }
      }
    } catch (cfgErr) {
      console.error('[Init] Error validating PaymentGatewayConfig:', cfgErr);
    }

    // Backfill any legacy invoices that lack subscriptionPeriodEnd
    if (runBootTasks) try {
      const pendingInvoices = await Invoice.find({
        $or: [
          { subscriptionPeriodEnd: { $exists: false } },
          { subscriptionPeriodEnd: null }
        ]
      });
      if (pendingInvoices.length > 0) {
        for (const inv of pendingInvoices) {
          const userSub = await UserSubscription.findOne({ userId: inv.userId }).sort({ createdAt: -1 });
          let periodEnd = userSub?.endDate;
          if (!periodEnd) {
            const fallbackEnd = new Date(inv.subscriptionPeriodStart || inv.createdAt || Date.now());
            fallbackEnd.setFullYear(fallbackEnd.getFullYear() + 1);
            periodEnd = fallbackEnd;
          }
          const updateFields: any = {
            subscriptionPeriodEnd: periodEnd,
            billingCycle: inv.billingCycle || userSub?.billingCycle || 'yearly'
          };
          if (inv.originalAmount === undefined || inv.originalAmount === null) {
            updateFields.originalAmount = inv.amount || 0;
          }
          await Invoice.updateOne({ _id: inv._id }, { $set: updateFields });
        }
        console.log(`[Init] Backfilled subscriptionPeriodEnd for ${pendingInvoices.length} invoices.`);
      }
    } catch (invErr) {
      console.error('[Init] Error backfilling invoices:', invErr);
    }

    // Release the boot lock so a quick restart (e.g. a deploy within 60s) still runs the boot tasks
    if (bootLock) await CronLockService.release(bootLock).catch(() => {});

    httpServer = app.listen(PORT, () => {
      console.log(`===================================================`);
      console.log(` Mito_Reboot Backend Service is running locally `);
      console.log(` Port: ${PORT} `);
      console.log(` Healthcheck: http://localhost:${PORT}/health `);
      console.log(`===================================================`);

      if (!RUN_JOBS_IN_API) {
        console.log('Cron jobs/queue workers run in the mitoreboot-worker process (set RUN_JOBS_IN_API=true to run them here).');
        return;
      }
      if (!IS_PRIMARY_WORKER) {
        console.log(`RUN_JOBS_IN_API: jobs not started on worker ${process.env.NODE_APP_INSTANCE} (primary only).`);
        return;
      }
      registerCronJobs();
      startQueueWorkers();
    });
  } catch (error) {
    console.error('Server failed to start:', error);
    process.exit(1);
  }
};

bootstrap();
