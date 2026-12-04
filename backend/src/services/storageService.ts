import fs from 'fs';
import path from 'path';
import { pipeline } from 'stream/promises';
import { Readable } from 'stream';
import {
  S3Client,
  PutObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand
} from '@aws-sdk/client-s3';
import { getSignedUrl as presign } from '@aws-sdk/s3-request-presigner';

/**
 * Cloudflare R2 (S3-compatible, PRIVATE bucket) storage for files under backend/uploads.
 *
 * Object keys mirror the path relative to uploads/ (e.g. `image-123.jpg`,
 * `prescriptions/Prescription-....pdf`), so every stored `/uploads/<key>` URL keeps working.
 * The local file stays as a cache; when it is missing, GET /uploads/<key> redirects to a
 * short-lived signed R2 URL. Disabled (exact old local-only behavior) unless all of
 * R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_BUCKET are set.
 */

export const UPLOADS_ROOT = path.join(process.cwd(), 'uploads');

const CONTENT_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.pdf': 'application/pdf',
  '.csv': 'text/csv',
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.m4v': 'video/x-m4v',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
  '.json': 'application/json',
  '.txt': 'text/plain'
};

// Types safe to render inline in a browser (no script execution). Everything else is served
// with Content-Disposition: attachment.
const INLINE_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.webp', '.gif', '.pdf',
  '.mp4', '.mov', '.webm', '.m4v', '.mp3', '.m4a', '.wav'
]);

export function contentTypeFor(fileName: string): string {
  return CONTENT_TYPES[path.extname(fileName).toLowerCase()] || 'application/octet-stream';
}

export function isInlineSafe(fileName: string): boolean {
  return INLINE_EXTENSIONS.has(path.extname(fileName).toLowerCase());
}

/**
 * Normalizes a key relative to uploads/. Returns null for anything that could escape the
 * uploads folder (.., absolute paths, backslashes, NUL bytes, dotfiles).
 */
export function sanitizeKey(raw: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  let key = raw.replace(/^\/+/, '');
  if (!key || key.includes('\0') || key.includes('\\')) return null;
  const parts = key.split('/');
  if (parts.some(p => p === '' || p === '.' || p === '..' || p.startsWith('.'))) return null;
  key = parts.join('/');
  const abs = path.resolve(UPLOADS_ROOT, key);
  if (!abs.startsWith(UPLOADS_ROOT + path.sep)) return null;
  return key;
}

/** Converts an absolute local path inside uploads/ to its R2 key (posix separators). */
export function keyForLocalPath(localPath: string): string | null {
  const rel = path.relative(UPLOADS_ROOT, path.resolve(localPath));
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return null;
  return sanitizeKey(rel.split(path.sep).join('/'));
}

let client: S3Client | null = null;
let bucket = '';

function getClient(): S3Client | null {
  if (client) return client;
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const b = process.env.R2_BUCKET;
  if (!accountId || !accessKeyId || !secretAccessKey || !b) return null;
  bucket = b;
  client = new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey }
  });
  return client;
}

// Small in-process cache of HeadObject results so repeated GET /uploads/<key> for files that
// only live in R2 don't hit R2 twice per request.
const EXISTS_TTL_MS = 60 * 1000;
const EXISTS_CACHE_MAX = 5000;
const existsCache = new Map<string, { value: boolean; at: number }>();

function cacheExists(key: string, value: boolean) {
  if (existsCache.size >= EXISTS_CACHE_MAX) {
    const oldest = existsCache.keys().next().value;
    if (oldest !== undefined) existsCache.delete(oldest);
  }
  existsCache.set(key, { value, at: Date.now() });
}

export class StorageService {
  static isEnabled(): boolean {
    return getClient() !== null;
  }

  static async putFile(localPath: string, key: string, contentType?: string): Promise<void> {
    const s3 = getClient();
    if (!s3) return;
    const safeKey = sanitizeKey(key);
    if (!safeKey) throw new Error(`Invalid storage key: ${key}`);
    const stat = await fs.promises.stat(localPath);
    await s3.send(new PutObjectCommand({
      Bucket: bucket,
      Key: safeKey,
      Body: fs.createReadStream(localPath),
      ContentLength: stat.size,
      ContentType: contentType || contentTypeFor(safeKey)
    }));
    cacheExists(safeKey, true);
  }

  static async getSignedUrl(
    key: string,
    expiresSec = 300,
    opts: { attachmentName?: string } = {}
  ): Promise<string> {
    const s3 = getClient();
    if (!s3) throw new Error('R2 storage is not configured');
    const safeKey = sanitizeKey(key);
    if (!safeKey) throw new Error(`Invalid storage key: ${key}`);
    const cmd = new GetObjectCommand({
      Bucket: bucket,
      Key: safeKey,
      ...(opts.attachmentName
        ? { ResponseContentDisposition: `attachment; filename="${opts.attachmentName.replace(/["\\\r\n]/g, '_')}"` }
        : {})
    });
    return presign(s3, cmd, { expiresIn: expiresSec });
  }

  /** HeadObject. Returns the object size, or null if it does not exist. Throws on other errors. */
  static async head(key: string): Promise<number | null> {
    const s3 = getClient();
    if (!s3) return null;
    const safeKey = sanitizeKey(key);
    if (!safeKey) return null;
    try {
      const out = await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: safeKey }));
      return out.ContentLength ?? 0;
    } catch (err: any) {
      if (err?.name === 'NotFound' || err?.$metadata?.httpStatusCode === 404) return null;
      throw err;
    }
  }

  static async exists(key: string): Promise<boolean> {
    if (!getClient()) return false;
    const safeKey = sanitizeKey(key);
    if (!safeKey) return false;
    const cached = existsCache.get(safeKey);
    if (cached && Date.now() - cached.at < EXISTS_TTL_MS) return cached.value;
    const value = (await StorageService.head(safeKey)) !== null;
    cacheExists(safeKey, value);
    return value;
  }

  static async deleteObject(key: string): Promise<void> {
    const s3 = getClient();
    if (!s3) return;
    const safeKey = sanitizeKey(key);
    if (!safeKey) return;
    await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: safeKey }));
    cacheExists(safeKey, false);
  }

  /**
   * Makes sure uploads/<key> exists on local disk (downloading it from R2 if the local cache
   * copy was cleaned up). Returns the absolute local path, or null if it exists nowhere.
   * Use before code that reads the file from disk (parsing, res.download, etc.).
   */
  static async ensureLocal(key: string): Promise<string | null> {
    const safeKey = sanitizeKey(key);
    if (!safeKey) return null;
    const localPath = path.join(UPLOADS_ROOT, safeKey);
    if (fs.existsSync(localPath)) return localPath;
    const s3 = getClient();
    if (!s3) return null;
    try {
      const out = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: safeKey }));
      if (!out.Body) return null;
      await fs.promises.mkdir(path.dirname(localPath), { recursive: true });
      const tmp = `${localPath}.${process.pid}.${Date.now()}.tmp`;
      await pipeline(out.Body as Readable, fs.createWriteStream(tmp));
      await fs.promises.rename(tmp, localPath);
      return localPath;
    } catch (err: any) {
      if (err?.name === 'NoSuchKey' || err?.$metadata?.httpStatusCode === 404) return null;
      console.error(`[Storage] ensureLocal failed for ${safeKey}:`, err?.message || err);
      return null;
    }
  }
}

async function* walk(dir: string): AsyncGenerator<string> {
  let entries: fs.Dirent[];
  try {
    entries = await fs.promises.readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (entry.isFile()) yield full;
  }
}

/**
 * Deletes local files under uploads/ older than `maxAgeHours`, but ONLY if the same object
 * exists in R2 with the same size. No-op when R2 is disabled. Intended to run once a day.
 */
export async function cleanupLocalUploads(maxAgeHours = 48): Promise<{ scanned: number; deleted: number; kept: number; errors: number }> {
  const result = { scanned: 0, deleted: 0, kept: 0, errors: 0 };
  if (!StorageService.isEnabled()) return result;
  const cutoff = Date.now() - maxAgeHours * 60 * 60 * 1000;

  for await (const file of walk(UPLOADS_ROOT)) {
    if (file.endsWith('.tmp')) continue;
    result.scanned++;
    try {
      const stat = await fs.promises.stat(file);
      if (stat.mtimeMs > cutoff) { result.kept++; continue; }
      const key = keyForLocalPath(file);
      if (!key) { result.kept++; continue; }
      const remoteSize = await StorageService.head(key);
      if (remoteSize === null || remoteSize !== stat.size) { result.kept++; continue; }
      await fs.promises.unlink(file);
      result.deleted++;
    } catch (err: any) {
      result.errors++;
      console.error(`[Storage] cleanup failed for ${file}:`, err?.message || err);
    }
  }
  console.log(`[Storage] Local uploads cleanup: scanned=${result.scanned} deleted=${result.deleted} kept=${result.kept} errors=${result.errors}`);
  return result;
}
