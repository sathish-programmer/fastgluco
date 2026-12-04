import { Queue, JobsOptions } from 'bullmq';
import { createBullConnection, isRedisReady } from '../config/redis';

/**
 * Shared helpers for BullMQ producers. Queues are created lazily, only once Redis is
 * reachable, and every enqueue is time-boxed so a Redis outage can never hang a caller
 * (BullMQ connections use maxRetriesPerRequest: null, which would otherwise wait forever).
 */

export const QUEUE_NAMES = {
  email: 'email',
  libreSync: 'libre-sync'
} as const;

const queues = new Map<string, Queue>();

export const getQueue = (name: string): Queue | null => {
  if (!isRedisReady()) return null;
  let q = queues.get(name);
  if (!q) {
    const connection = createBullConnection();
    if (!connection) return null;
    q = new Queue(name, { connection: connection as any });
    q.on('error', () => { /* outage logged once by config/redis */ });
    queues.set(name, q);
  }
  return q;
};

const withTimeout = <T>(p: Promise<T>, ms: number): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`BullMQ enqueue timed out after ${ms}ms`)), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });

/** Returns true if enqueued; false if Redis unavailable or enqueue failed (caller should fall back). */
export const tryAdd = async (queueName: string, jobName: string, data: any, opts?: JobsOptions, timeoutMs = 5000): Promise<boolean> => {
  const q = getQueue(queueName);
  if (!q) return false;
  try {
    await withTimeout(q.add(jobName, data, opts), timeoutMs);
    return true;
  } catch (err: any) {
    console.warn(`[Queue:${queueName}] enqueue failed (${err?.message}); falling back.`);
    return false;
  }
};

export const tryAddBulk = async (
  queueName: string,
  jobs: Array<{ name: string; data: any; opts?: JobsOptions }>,
  timeoutMs = 15000
): Promise<boolean> => {
  const q = getQueue(queueName);
  if (!q) return false;
  try {
    await withTimeout(q.addBulk(jobs), timeoutMs);
    return true;
  } catch (err: any) {
    console.warn(`[Queue:${queueName}] bulk enqueue failed (${err?.message}); falling back.`);
    return false;
  }
};

export const closeQueues = async (): Promise<void> => {
  await Promise.allSettled(Array.from(queues.values()).map((q) => q.close()));
  queues.clear();
};
