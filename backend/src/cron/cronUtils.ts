/**
 * Small helpers shared by the reminder crons.
 */

/** Run async fn over items with at most `limit` in flight (inline p-limit). Never rejects. */
export async function runWithConcurrency<T>(items: T[], limit: number, fn: (item: T) => Promise<unknown>): Promise<void> {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++];
      try {
        await fn(item);
      } catch (err) {
        console.error('[Cron] concurrent task failed:', err);
      }
    }
  });
  await Promise.all(workers);
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export const toIst = (d: Date): Date => new Date(d.getTime() + IST_OFFSET_MS);

/** True when both instants fall on the same IST calendar day. */
export const isSameIstDay = (a: Date, istNow: Date): boolean => {
  const ai = toIst(a);
  return (
    ai.getUTCDate() === istNow.getUTCDate() &&
    ai.getUTCMonth() === istNow.getUTCMonth() &&
    ai.getUTCFullYear() === istNow.getUTCFullYear()
  );
};

/** YYYYMMDD of an IST date (for job ids). */
export const istDayKey = (istNow: Date): string =>
  `${istNow.getUTCFullYear()}${String(istNow.getUTCMonth() + 1).padStart(2, '0')}${String(istNow.getUTCDate()).padStart(2, '0')}`;
