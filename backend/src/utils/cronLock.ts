import { CronLock } from '../models/CronLock';

export interface CronLockOptions {
  /**
   * Fail CLOSED: if the lock DB call errors, skip the run. Use for jobs that send
   * notifications/emails (a duplicate send is worse than a skipped tick).
   * Default false (fail-open, legacy behaviour).
   */
  failClosed?: boolean;
}

export interface CronLockHandle {
  key: string;
  /** Identifies this acquisition; only the holder can renew/release. */
  lockedAt: Date;
}

export interface WithLockOptions extends CronLockOptions {
  /** Renew the lock every heartbeatMs while the job runs (default: ttl / 3). */
  heartbeatMs?: number;
  /**
   * After the run, keep the lock until at least lockedAt + minHoldMs so a second
   * host whose cron ticks a few seconds later can't re-run the same tick.
   * Default: min(ttl, 50s).
   */
  minHoldMs?: number;
}

export class CronLockService {
  /**
   * Tries to acquire a distributed lock for a scheduled cron job.
   * Returns true if lock was acquired, false if another instance is already executing this job.
   * (Backwards-compatible boolean API.)
   */
  public static async acquire(jobKey: string, lockDurationMs: number = 45000, opts: CronLockOptions = {}): Promise<boolean> {
    const handle = await this.acquireHandle(jobKey, lockDurationMs, opts);
    return !!handle;
  }

  /**
   * Acquire and return a handle usable with renew()/release(). null when not acquired.
   */
  public static async acquireHandle(jobKey: string, lockDurationMs: number = 45000, opts: CronLockOptions = {}): Promise<CronLockHandle | null> {
    const now = new Date();
    try {
      const expiresAt = new Date(now.getTime() + lockDurationMs);

      // Atomic findOneAndUpdate: only lock if record exists and is expired
      const updated = await CronLock.findOneAndUpdate(
        { key: jobKey, expiresAt: { $lt: now } },
        { $set: { lockedAt: now, expiresAt } },
        { new: true }
      );

      if (updated) {
        return { key: jobKey, lockedAt: now };
      }

      // If record does not exist yet, attempt creation (unique constraint prevents races)
      try {
        await CronLock.create({ key: jobKey, lockedAt: now, expiresAt });
        return { key: jobKey, lockedAt: now };
      } catch (insertErr: any) {
        if (insertErr.code === 11000) {
          return null; // Another instance holds the lock
        }
        throw insertErr;
      }
    } catch (err) {
      if (opts.failClosed) {
        console.warn(`[CronLock] Lock check failed for "${jobKey}" — skipping run (fail-closed):`, (err as any)?.message || err);
        return null;
      }
      // Fail-open: If DB check fails, execute to avoid missing critical jobs
      console.warn(`[CronLock] Warning checking lock for "${jobKey}" (fail-open, running anyway):`, err);
      return { key: jobKey, lockedAt: now };
    }
  }

  /** Extend the lock while a long job is still running. Returns false if we no longer own it. */
  public static async renew(handle: CronLockHandle, lockDurationMs: number): Promise<boolean> {
    try {
      const res = await CronLock.updateOne(
        { key: handle.key, lockedAt: handle.lockedAt },
        { $set: { expiresAt: new Date(Date.now() + lockDurationMs) } }
      );
      return res.matchedCount > 0;
    } catch (err) {
      console.warn(`[CronLock] Renew failed for "${handle.key}":`, (err as any)?.message || err);
      return false;
    }
  }

  /** Release the lock (only if we still own it), keeping it at least until lockedAt + minHoldMs. */
  public static async release(handle: CronLockHandle, minHoldMs: number = 0): Promise<void> {
    try {
      const releaseAt = new Date(Math.max(Date.now(), handle.lockedAt.getTime() + minHoldMs));
      await CronLock.updateOne(
        { key: handle.key, lockedAt: handle.lockedAt },
        { $set: { expiresAt: releaseAt } }
      );
    } catch (err) {
      console.warn(`[CronLock] Release failed for "${handle.key}" (lock will expire on its own):`, (err as any)?.message || err);
    }
  }

  /**
   * Acquire -> run fn with heartbeat renewals -> release. Returns false if the lock
   * was not acquired (fn not run). Errors from fn are logged, not thrown.
   */
  public static async withLock(
    jobKey: string,
    lockDurationMs: number,
    fn: () => Promise<unknown>,
    opts: WithLockOptions = {}
  ): Promise<boolean> {
    const handle = await this.acquireHandle(jobKey, lockDurationMs, opts);
    if (!handle) return false;

    const heartbeatMs = Math.max(5000, opts.heartbeatMs ?? Math.floor(lockDurationMs / 3));
    const timer = setInterval(() => {
      this.renew(handle, lockDurationMs).catch(() => {});
    }, heartbeatMs);
    if (typeof timer.unref === 'function') timer.unref();

    try {
      await fn();
    } catch (err) {
      console.error(`[Cron] Job "${jobKey}" failed:`, err);
    } finally {
      clearInterval(timer);
      await this.release(handle, opts.minHoldMs ?? Math.min(lockDurationMs, 50000));
    }
    return true;
  }
}
