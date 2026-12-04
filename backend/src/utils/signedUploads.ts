import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';

/**
 * Health documents under /uploads (CGM report exports, lab reports, prescriptions, invoices) are
 * served only with a valid, expiring signature: /uploads/<key>?exp=<unix>&sig=<hmac>.
 *
 * URLs are stored unsigned in MongoDB. `signUploadUrlsInJson` adds the signature to every
 * sensitive /uploads link in an API response, so a link only reaches someone the API already
 * allowed to see that record, and it stops working after UPLOAD_LINK_TTL_HOURS (default 7 days).
 * Public media (food photos, logos, doctor photos, shop images, admin media) stays unsigned.
 */

const DEFAULT_TTL_HOURS = 24 * 7;

const getSecret = (): string => {
  const base = process.env.UPLOAD_URL_SECRET || process.env.JWT_SECRET;
  if (!base) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('UPLOAD_URL_SECRET or JWT_SECRET must be set');
    }
    return 'dev-upload-url-secret';
  }
  // Derived key, so the raw JWT secret is never used directly for another purpose
  return crypto.createHmac('sha256', base).update('mitoreboot:signed-uploads:v1').digest('hex');
};

const ttlSeconds = (): number => {
  const hours = Number(process.env.UPLOAD_LINK_TTL_HOURS);
  return Math.round((Number.isFinite(hours) && hours > 0 ? hours : DEFAULT_TTL_HOURS) * 3600);
};

/** key = path below /uploads, without a leading slash, e.g. "prescriptions/Prescription-..pdf" */
export const isSensitiveUploadKey = (key: string): boolean => {
  const k = key.replace(/^\/+/, '');
  if (k.startsWith('prescriptions/') || k.startsWith('invoices/')) return true;
  const name = k.split('/').pop() || '';
  return /^(report|reportFile|Prescription|Invoice)[-_]/i.test(name);
};

const computeSig = (key: string, exp: number): string =>
  crypto.createHmac('sha256', getSecret()).update(`${key.replace(/^\/+/, '')}:${exp}`).digest('hex').slice(0, 40);

export const signUploadKey = (key: string, now = Date.now(), ttl = ttlSeconds()): { exp: number; sig: string } => {
  // Round expiry to the hour so repeated responses produce the same URL (keeps client caches stable)
  const exp = Math.ceil((Math.floor(now / 1000) + ttl) / 3600) * 3600;
  return { exp, sig: computeSig(key, exp) };
};

export const verifyUploadSignature = (key: string, exp: unknown, sig: unknown): boolean => {
  const expNum = Number(exp);
  if (!Number.isFinite(expNum) || typeof sig !== 'string' || !/^[a-f0-9]{40}$/.test(sig)) return false;
  if (expNum * 1000 < Date.now()) return false;
  const expected = computeSig(key, expNum);
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
};

// Matches "/uploads/<key>" inside any string (relative or absolute URL), plus an existing query.
const UPLOAD_URL_RE = /\/uploads\/([A-Za-z0-9._\-/]+)(\?[^"\s\\]*)?/g;
const SIG_PARAMS_RE = /[?&](exp|sig)=[^&"\s\\]*/g;

const signInString = (s: string, ttl?: number): string =>
  s.replace(UPLOAD_URL_RE, (full, key: string, query: string | undefined) => {
    if (!isSensitiveUploadKey(key)) return full;
    // Drop any old exp/sig, keep other params
    const rest = (query || '').replace(SIG_PARAMS_RE, '').replace(/^&/, '?');
    const { exp, sig } = signUploadKey(key, Date.now(), ttl);
    const sep = rest && rest !== '?' ? '&' : '?';
    return `/uploads/${key}${rest === '?' ? '' : rest}${sep}exp=${exp}&sig=${sig}`;
  });

/** Signs a sensitive /uploads link (relative or absolute) for use outside the API, e.g. emails (default 30 days). */
export const signUploadUrl = (url: string, ttlSecondsOverride = 30 * 24 * 3600): string =>
  url ? signInString(url, ttlSecondsOverride) : url;

/** Express middleware: signs sensitive /uploads links in JSON responses. */
export const signUploadUrlsInJson = (req: Request, res: Response, next: NextFunction) => {
  const originalJson = res.json.bind(res);
  res.json = (body?: any) => {
    if (body === undefined || body === null || typeof body !== 'object') return originalJson(body);
    let text: string;
    try {
      text = JSON.stringify(body);
    } catch {
      return originalJson(body);
    }
    if (!text || !text.includes('/uploads/')) return originalJson(body);
    const signed = signInString(text);
    if (signed === text) return originalJson(body);
    if (!res.get('Content-Type')) res.set('Content-Type', 'application/json; charset=utf-8');
    return res.send(signed);
  };
  next();
};

/** Removes exp/sig params from /uploads links in a string (so signed links are never stored). */
export const stripUploadSignature = (s: string): string =>
  s.includes('/uploads/') && s.includes('sig=')
    ? s.replace(UPLOAD_URL_RE, (full, key: string, query: string | undefined) => {
        if (!query) return full;
        const rest = query.replace(SIG_PARAMS_RE, '').replace(/^&/, '?');
        return `/uploads/${key}${rest === '?' ? '' : rest}`;
      })
    : s;

const stripDeep = (value: any, depth = 0): any => {
  if (depth > 12 || value === null || value === undefined) return value;
  if (typeof value === 'string') return stripUploadSignature(value);
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) value[i] = stripDeep(value[i], depth + 1);
    return value;
  }
  if (typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    for (const k of Object.keys(value)) value[k] = stripDeep(value[k], depth + 1);
  }
  return value;
};

/** Express middleware: clients that echo a signed link back (e.g. editing a record) store it clean. */
export const stripUploadSignaturesFromBody = (req: Request, _res: Response, next: NextFunction) => {
  if (req.body && typeof req.body === 'object') stripDeep(req.body);
  next();
};
