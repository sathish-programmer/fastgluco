import crypto from 'crypto';

/**
 * Encrypts small secrets (e.g. a user's LibreLinkUp password) at rest with AES-256-GCM.
 * Stored format: "enc:v1:<iv b64>:<tag b64>:<ciphertext b64>".
 * The key comes from DATA_ENCRYPTION_KEY, else is derived from JWT_SECRET. If that secret ever
 * changes, stored values can no longer be decrypted and users must reconnect LibreLinkUp.
 */
const PREFIX = 'enc:v1:';

const getKey = (): Buffer => {
  const material = process.env.DATA_ENCRYPTION_KEY || process.env.JWT_SECRET;
  if (!material) throw new Error('DATA_ENCRYPTION_KEY or JWT_SECRET must be set to encrypt stored secrets');
  return crypto.createHash('sha256').update(`mitoreboot-secret-box:${material}`).digest();
};

export const isEncryptedSecret = (value?: string | null): boolean => typeof value === 'string' && value.startsWith(PREFIX);

export const encryptSecret = (plain: string): string => {
  if (!plain || isEncryptedSecret(plain)) return plain;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString('base64')}:${tag.toString('base64')}:${ciphertext.toString('base64')}`;
};

/** Returns the plain value. Values saved before encryption existed are returned unchanged. */
export const decryptSecret = (stored?: string | null): string => {
  if (!stored) return '';
  if (!isEncryptedSecret(stored)) return stored;
  const [ivB64, tagB64, dataB64] = stored.slice(PREFIX.length).split(':');
  const decipher = crypto.createDecipheriv('aes-256-gcm', getKey(), Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64')), decipher.final()]).toString('utf8');
};
