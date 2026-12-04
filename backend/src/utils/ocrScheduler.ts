import path from 'path';
import Tesseract from 'tesseract.js';

/**
 * Shared, lazily-created Tesseract scheduler (tesseract.js v7).
 *
 * - Workers are created on first use and reused across calls, so eng.traineddata is
 *   loaded once per worker instead of once per page.
 * - cachePath matches tesseract.js's previous default ('.' = process cwd), which is where
 *   backend/eng.traineddata already lives, so no new download is triggered.
 * - Concurrent callers share one in-flight init promise; jobs are queued by the scheduler.
 * - Workers are terminated after IDLE_TIMEOUT_MS with no active jobs to free memory.
 */
const WORKER_COUNT = 2;
const IDLE_TIMEOUT_MS = 10 * 60 * 1000;

let schedulerPromise: Promise<Tesseract.Scheduler> | null = null;
let idleTimer: NodeJS.Timeout | null = null;
let activeJobs = 0;

async function createSharedScheduler(): Promise<Tesseract.Scheduler> {
  const scheduler = Tesseract.createScheduler();
  try {
    const workers = await Promise.all(
      Array.from({ length: WORKER_COUNT }, () =>
        Tesseract.createWorker('eng', undefined, {
          cachePath: path.resolve('.'),
          logger: () => {}
        })
      )
    );
    workers.forEach(w => scheduler.addWorker(w));
    return scheduler;
  } catch (err) {
    try { await scheduler.terminate(); } catch (_) {}
    throw err;
  }
}

function getScheduler(): Promise<Tesseract.Scheduler> {
  if (!schedulerPromise) {
    schedulerPromise = createSharedScheduler().catch(err => {
      schedulerPromise = null; // allow retry on next call
      throw err;
    });
  }
  return schedulerPromise;
}

function scheduleIdleShutdown() {
  if (idleTimer) clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    idleTimer = null;
    if (activeJobs > 0 || !schedulerPromise) return;
    const p = schedulerPromise;
    schedulerPromise = null;
    p.then(s => s.terminate()).catch(() => {});
  }, IDLE_TIMEOUT_MS);
  idleTimer.unref(); // never keep the process alive just for this timer
}

/** Recognize text in an image (path/buffer) using the shared worker pool. */
export async function recognizeText(image: Tesseract.ImageLike): Promise<string> {
  activeJobs++;
  if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
  try {
    const scheduler = await getScheduler();
    const result = await scheduler.addJob('recognize', image);
    return result?.data?.text || '';
  } finally {
    activeJobs--;
    if (activeJobs === 0) scheduleIdleShutdown();
  }
}

/** Terminate workers immediately (e.g. on graceful shutdown). */
export async function terminateOcrScheduler(): Promise<void> {
  if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
  const p = schedulerPromise;
  schedulerPromise = null;
  if (p) {
    try { await (await p).terminate(); } catch (_) {}
  }
}
