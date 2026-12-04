import dotenv from 'dotenv';
import path from 'path';

// Load environment variables from backend root directory (same as server.ts)
dotenv.config({ path: path.join(__dirname, '../.env') });

import mongoose from 'mongoose';
import { connectDB } from './config/db';
import { registerCronJobs, stopCronJobs } from './cron/scheduler';
import { startQueueWorkers, closeQueueWorkers } from './queues/workers';
import { closeQueues } from './queues/bull';
import { closeRedis, getRedis } from './config/redis';

/**
 * Background worker process (PM2 app "mitoreboot-worker", 1 instance, fork mode).
 * Owns all node-cron schedules and BullMQ consumers (libre-sync, email), so the
 * clustered API processes only serve HTTP.
 */

let shuttingDown = false;

const shutdown = async (signal: string) => {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[Worker] ${signal} received — stopping crons and queue workers...`);
  const force = setTimeout(() => {
    console.error('[Worker] Shutdown timed out, forcing exit.');
    process.exit(1);
  }, 30000);
  force.unref();
  try {
    stopCronJobs();
    await closeQueueWorkers(); // waits for in-flight jobs
    await closeQueues();
    await mongoose.connection.close();
    await closeRedis();
    console.log('[Worker] Clean exit.');
    process.exit(0);
  } catch (err) {
    console.error('[Worker] Error during shutdown:', err);
    process.exit(1);
  }
};

process.on('SIGTERM', () => { shutdown('SIGTERM'); });
process.on('SIGINT', () => { shutdown('SIGINT'); });
process.on('unhandledRejection', (reason) => {
  console.error('[Worker] Unhandled promise rejection:', reason);
});

const main = async () => {
  await connectDB();
  getRedis(); // start connecting; everything degrades to inline/direct when unavailable
  registerCronJobs();
  startQueueWorkers();
  console.log(`[Worker] Background worker running (pid ${process.pid}).`);
};

main().catch((err) => {
  console.error('[Worker] Failed to start:', err);
  process.exit(1);
});
