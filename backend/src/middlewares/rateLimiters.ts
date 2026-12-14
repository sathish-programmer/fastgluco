import { Request } from 'express';
import rateLimit, { MemoryStore, Options, Store, ClientRateLimitInfo, IncrementResponse } from 'express-rate-limit';
import { RedisStore, RedisReply } from 'rate-limit-redis';
import { getRedis, isRedisReady, isRedisDisabled } from '../config/redis';

/**
 * Rate limiters shared across all PM2 cluster workers via Redis.
 *
 * Each limiter uses a FailoverStore: Redis (rate-limit-redis) when the shared
 * connection is ready, the default in-process MemoryStore otherwise. Combined with
 * passOnStoreError, a Redis outage at boot or mid-run never blocks or crashes requests.
 */
class FailoverStore implements Store {
  public localKeys = false;
  public prefix: string;
  private memory = new MemoryStore();
  private redisStore: RedisStore | null = null;
  private options!: Options;
  private warned = false;

  constructor(prefix: string) {
    this.prefix = prefix;
  }

  init(options: Options): void {
    this.options = options;
    this.memory.init(options);
  }

  private active(): Store {
    if (!isRedisReady()) {
      if (!this.warned && !isRedisDisabled()) {
        console.warn(`[RateLimit] Redis unavailable — "${this.prefix}" using per-process memory store.`);
        this.warned = true;
      }
      return this.memory;
    }
    if (!this.redisStore) {
      const client = getRedis()!;
      const store = new RedisStore({
        prefix: this.prefix,
        sendCommand: (command: string, ...args: string[]) =>
          client.call(command, ...args) as Promise<RedisReply>
      });
      // The constructor eagerly loads Lua scripts; mark those promises handled so a
      // transient failure can't become an unhandledRejection (it retries on use).
      (store as any).incrementScriptSha?.catch?.(() => {});
      (store as any).getScriptSha?.catch?.(() => {});
      store.init(this.options);
      this.redisStore = store;
    }
    this.warned = false;
    return this.redisStore;
  }

  async get(key: string): Promise<ClientRateLimitInfo | undefined> {
    const s = this.active();
    return s.get ? s.get(key) : undefined;
  }

  async increment(key: string): Promise<IncrementResponse> {
    return this.active().increment(key);
  }

  async decrement(key: string): Promise<void> {
    return this.active().decrement(key);
  }

  async resetKey(key: string): Promise<void> {
    await this.memory.resetKey(key);
    if (isRedisReady() && this.redisStore) await this.redisStore.resetKey(key);
  }

  shutdown(): void {
    this.memory.shutdown();
  }
}

const clientIp = (req: Request): string => req.ip || req.socket.remoteAddress || 'unknown';

/** Last 10 digits of the submitted mobile number ('' when absent). */
const normalizedMobile = (req: Request): string => {
  const raw = (req.body && (req.body.mobileNumber ?? req.body.phone)) || '';
  const digits = String(raw).replace(/\D/g, '');
  return digits.slice(-10);
};

const make = (prefix: string, opts: Partial<Options>) =>
  rateLimit({
    standardHeaders: true,
    legacyHeaders: false,
    passOnStoreError: true,
    store: new FailoverStore(prefix),
    ...opts
  });

// Global API limiter (was inline in app.ts)
export const globalApiLimiter = make('rl:global:', {
  windowMs: 15 * 60 * 1000,
  max: 5000,
  keyGenerator: (req) => clientIp(req),
  message: { message: 'Too many requests. Try again later.' }
});

const OTP_MESSAGE = { message: 'Too many verification code attempts. Please wait 15 minutes before trying again.' };

// OTP per phone+IP: many users behind one carrier NAT IP are not locked out together.
const otpPhoneKey = (req: Request) => {
  const mobile = normalizedMobile(req);
  return `${clientIp(req)}:${mobile || 'nomobile'}`;
};

export const otpLimiter = make('rl:otp:send:', {
  windowMs: 15 * 60 * 1000,
  max: 5,
  keyGenerator: otpPhoneKey,
  message: OTP_MESSAGE
});

export const otpVerifyLimiter = make('rl:otp:verify:', {
  windowMs: 15 * 60 * 1000,
  max: 5,
  keyGenerator: otpPhoneKey,
  message: OTP_MESSAGE
});

// Looser per-IP OTP ceiling (send + verify combined) to stop mass abuse from one IP
export const otpIpLimiter = make('rl:otp:ip:', {
  windowMs: 15 * 60 * 1000,
  max: 60,
  keyGenerator: (req) => clientIp(req),
  message: OTP_MESSAGE
});

// Staff logins (admin / doctor / vendor)
export const staffLoginLimiter = make('rl:staff-login:', {
  windowMs: 15 * 60 * 1000,
  // Keyed by IP + email: the admin console tries admin -> doctor -> vendor -> lab in turn, so a
  // shared office IP must not lock out other staff. Still caps guessing on any one account.
  max: 30,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `${clientIp(req)}:${String((req.body && req.body.email) || '').toLowerCase().trim() || 'noemail'}`,
  message: { message: 'Too many login attempts. Please wait 15 minutes before trying again.' }
});

// Public contact/support form
export const supportLimiter = make('rl:support:', {
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: { message: 'Too many support requests. Please try again later or email support@mitoreboot.in.' }
});

// Lab staff logins
export const labLoginLimiter = make('rl:lab-login:', {
  windowMs: 15 * 60 * 1000,
  // Keyed by IP + email: the admin console tries admin -> doctor -> vendor -> lab in turn, so a
  // shared office IP must not lock out other staff. Still caps guessing on any one account.
  max: 30,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `${clientIp(req)}:${String((req.body && req.body.email) || '').toLowerCase().trim() || 'noemail'}`,
  message: { message: 'Too many login attempts. Please wait 15 minutes before trying again.' }
});

// Per-user ceiling on AI / LLM-backed endpoints (Gemini chat, Ask Mito, food image scan).
// Must be mounted after authenticateToken so req.user is set; falls back to IP if it isn't.
export const aiUserLimiter = make('rl:ai:user:', {
  windowMs: 60 * 1000,
  max: 20,
  keyGenerator: (req) => {
    const userId = (req as any).user?.id;
    return userId ? `u:${String(userId)}` : `ip:${clientIp(req)}`;
  },
  message: { message: 'You are sending messages too quickly. Please wait a minute and try again.' }
});
