import Redis, { RedisOptions } from 'ioredis';

/**
 * Shared Redis connection factory.
 *
 * Env handling (same as the original cacheService):
 *   ENABLE_REDIS=false              -> Redis fully disabled (memory fallbacks everywhere)
 *   REDIS_URL / REDIS_TLS_URL       -> connection URL (takes precedence)
 *   REDIS_HOST / REDIS_PORT / REDIS_PASSWORD
 *   default                         -> redis://127.0.0.1:6379
 *
 * Everything that uses Redis must degrade gracefully when it is down: check
 * isRedisReady() before relying on it.
 */

let commandClient: Redis | null = null;
let hasLoggedOutage = false;
const readyCallbacks: Array<() => void> = [];

export const isRedisDisabled = (): boolean => process.env.ENABLE_REDIS === 'false';

const backoff = (times: number) => Math.min(times * 1000, 10000); // keep retrying forever, capped at 10s

const createClient = (options: RedisOptions): Redis => {
  const redisUrl = process.env.REDIS_URL || process.env.REDIS_TLS_URL;
  if (redisUrl) {
    return new Redis(redisUrl, options);
  }
  return new Redis({
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
    ...options
  });
};

/**
 * Singleton client for regular commands (cache, rate limiting, ticket cache).
 * Fails fast (no offline queue) so HTTP requests are never held up by a Redis outage.
 * Returns null when Redis is disabled.
 */
export const getRedis = (): Redis | null => {
  if (isRedisDisabled()) return null;
  if (commandClient) return commandClient;

  try {
    commandClient = createClient({
      maxRetriesPerRequest: 1,
      connectTimeout: 3000,
      enableOfflineQueue: false,
      lazyConnect: true,
      // Fast retries first; afterwards stop ioredis' own (event-loop-holding) loop and
      // re-dial every 30s on an unref'd timer, so a missing Redis never keeps a
      // script/test process alive but production still reconnects after a Redis restart.
      retryStrategy: (times) => (times > 5 ? null : Math.min(times * 1000, 3000))
    });

    commandClient.on('end', () => {
      const t = setTimeout(() => {
        if (commandClient && commandClient.status === 'end') {
          commandClient.connect().catch(() => { /* next 'end' reschedules */ });
        }
      }, 30000);
      t.unref();
    });

    commandClient.on('ready', () => {
      if (hasLoggedOutage) console.log('[Redis] Reconnected.');
      else console.log('⚡ [Redis] Connected.');
      hasLoggedOutage = false;
      while (readyCallbacks.length) {
        const cb = readyCallbacks.shift();
        try { cb && cb(); } catch (e) { console.error('[Redis] onReady callback failed:', e); }
      }
    });

    commandClient.on('error', (err) => {
      if (!hasLoggedOutage) {
        console.warn(`[Redis] Unavailable (${err?.message || 'connection failed'}). Using in-memory/direct fallbacks.`);
        hasLoggedOutage = true;
      }
    });

    commandClient.connect().catch(() => { /* handled by 'error' + retryStrategy */ });
  } catch (e: any) {
    console.warn('[Redis] Could not initialize client:', e?.message);
    commandClient = null;
  }
  return commandClient;
};

export const isRedisReady = (): boolean => {
  const c = getRedis();
  return !!c && c.status === 'ready';
};

/** Run cb once the shared client is ready (immediately if already ready). No-op when disabled. */
export const onRedisReady = (cb: () => void): void => {
  if (isRedisDisabled()) return;
  if (isRedisReady()) { cb(); return; }
  readyCallbacks.push(cb);
  getRedis();
};

/** Waits up to timeoutMs for Redis to become ready. Resolves false on timeout/disabled. */
export const waitForRedis = (timeoutMs = 5000): Promise<boolean> => {
  if (isRedisDisabled()) return Promise.resolve(false);
  if (isRedisReady()) return Promise.resolve(true);
  return new Promise((resolve) => {
    let done = false;
    const t = setTimeout(() => { if (!done) { done = true; resolve(false); } }, timeoutMs);
    onRedisReady(() => { if (!done) { done = true; clearTimeout(t); resolve(true); } });
  });
};

/**
 * New dedicated connection for BullMQ (Queue/Worker). BullMQ requires
 * maxRetriesPerRequest: null. Returns null when Redis is disabled.
 */
export const createBullConnection = (): Redis | null => {
  if (isRedisDisabled()) return null;
  const conn = createClient({
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    retryStrategy: backoff
  });
  conn.on('error', () => { /* logged once by the shared client */ });
  return conn;
};

export const closeRedis = async (): Promise<void> => {
  if (!commandClient) return;
  try { await commandClient.quit(); } catch { commandClient.disconnect(); }
  commandClient = null;
};
