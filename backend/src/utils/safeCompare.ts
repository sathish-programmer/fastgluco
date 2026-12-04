import crypto from 'crypto';

/**
 * Constant-time comparison of two hex-encoded strings (e.g. HMAC signatures).
 * Returns false (without throwing) on missing/non-string input or length mismatch.
 */
export function safeCompareHex(expected: unknown, provided: unknown): boolean {
  if (typeof expected !== 'string' || typeof provided !== 'string') return false;
  if (!expected || !provided) return false;
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
