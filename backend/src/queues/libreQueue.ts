import { User } from '../models/User';
import { LibreSyncService } from '../services/libreSyncService';
import { QUEUE_NAMES, tryAddBulk } from './bull';
import { isRedisReady } from '../config/redis';

const BUCKET_MS = 10 * 60 * 1000;
const CHUNK = 500;

/**
 * Cron entry point (every 10 min): enqueue one libre-sync job per active user.
 * jobId = libre-<userId>-<10-min bucket> dedupes overlapping ticks.
 * (BullMQ rejects custom ids containing ':' so '-' is used as separator.)
 * Falls back to the sequential in-process loop when Redis is unavailable.
 */
export const enqueueLibreSyncForAllUsers = async (): Promise<{ mode: 'queued' | 'inline'; count: number; succeeded?: number; failed?: number }> => {
  if (!isRedisReady()) {
    console.warn('[LibreSync] Redis unavailable — running sequential in-process sync.');
    const stats = await LibreSyncService.runGlobalBackgroundSync();
    return { mode: 'inline', count: stats.succeeded + stats.failed, ...stats };
  }

  const bucket = Math.floor(Date.now() / BUCKET_MS);
  const cursor = User.find({ libreActive: true, isDeleted: false, isBlocked: false })
    .select('_id')
    .lean()
    .cursor();

  let batch: Array<{ name: string; data: any; opts?: any }> = [];
  let count = 0;
  const failedIds: string[] = [];

  const flush = async () => {
    if (batch.length === 0) return;
    const ok = await tryAddBulk(QUEUE_NAMES.libreSync, batch);
    if (!ok) failedIds.push(...batch.map((j) => j.data.userId));
    else count += batch.length;
    batch = [];
  };

  for await (const u of cursor) {
    const userId = String(u._id);
    batch.push({
      name: 'sync-user',
      data: { userId },
      opts: {
        jobId: `libre-${userId}-${bucket}`,
        attempts: 1, // next 10-min tick retries naturally
        removeOnComplete: { age: 3600, count: 2000 },
        removeOnFail: { age: 24 * 3600, count: 5000 }
      }
    });
    if (batch.length >= CHUNK) await flush();
  }
  await flush();

  // Redis dropped mid-enqueue: sync the remainder inline so nobody is skipped
  if (failedIds.length > 0) {
    console.warn(`[LibreSync] ${failedIds.length} users could not be enqueued — syncing inline.`);
    for (const id of failedIds) {
      await LibreSyncService.syncUserById(id).catch(() => null);
    }
  }

  return { mode: 'queued', count };
};
