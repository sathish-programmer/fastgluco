import { Worker, Job } from 'bullmq';
import { createBullConnection, onRedisReady, isRedisDisabled } from '../config/redis';
import { QUEUE_NAMES } from './bull';
import { LibreSyncService } from '../services/libreSyncService';
import { EmailService, QUEUEABLE_EMAIL_METHODS, QueueableEmailMethod } from '../services/emailService';

/**
 * BullMQ consumers. Started by src/worker.ts (or server.ts when RUN_JOBS_IN_API=true).
 * Workers are only created once Redis is reachable; producers fall back to direct
 * execution while it isn't, so nothing is lost.
 */

const workers: Worker[] = [];
let started = false;

const createWorkers = () => {
  if (started) return;
  started = true;

  const libreConn = createBullConnection();
  const emailConn = createBullConnection();
  if (!libreConn || !emailConn) return;

  const libreWorker = new Worker(
    QUEUE_NAMES.libreSync,
    async (job: Job<{ userId: string }>) => {
      const res = await LibreSyncService.syncUserById(job.data.userId);
      return res;
    },
    {
      connection: libreConn as any,
      concurrency: 10,
      limiter: { max: 20, duration: 1000 } // max 20 jobs/sec to LibreLinkUp
    }
  );

  const emailWorker = new Worker(
    QUEUE_NAMES.email,
    async (job: Job<{ method: QueueableEmailMethod; args: any[] }>) => {
      const { method, args } = job.data;
      if (!QUEUEABLE_EMAIL_METHODS.includes(method)) {
        throw new Error(`Email method not allowed on queue: ${method}`);
      }
      await (EmailService as any)[method](...(args || []));
    },
    {
      connection: emailConn as any,
      concurrency: 5,
      limiter: { max: 10, duration: 1000 } // matches SMTP pool rateLimit (10/s)
    }
  );

  for (const w of [libreWorker, emailWorker]) {
    w.on('error', () => { /* outage logged once by config/redis */ });
    w.on('failed', (job, err) => {
      console.warn(`[Queue:${w.name}] job ${job?.id} failed:`, err?.message);
    });
    workers.push(w);
  }
  console.log('[Queue] BullMQ workers started: libre-sync (concurrency 10, 20/s), email (concurrency 5, 10/s).');
};

export const startQueueWorkers = (): void => {
  if (isRedisDisabled()) {
    console.log('[Queue] Redis disabled — background jobs run inline.');
    return;
  }
  onRedisReady(createWorkers);
};

export const closeQueueWorkers = async (): Promise<void> => {
  await Promise.allSettled(workers.map((w) => w.close()));
  workers.length = 0;
};
