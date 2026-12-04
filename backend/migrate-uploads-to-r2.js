/**
 * Copies every file under backend/uploads to the private Cloudflare R2 bucket, using the path
 * relative to uploads/ as the object key (so existing `/uploads/<key>` URLs keep resolving).
 * Skips objects that already exist in R2 with the same size. NEVER deletes local files.
 *
 * Env is loaded the same way src/server.ts does: backend/.env (dist/server.js loads `../.env`).
 * Variables already set in the shell win (dotenv does not override).
 *
 * Preview:   node migrate-uploads-to-r2.js --dry-run
 * Upload:    node migrate-uploads-to-r2.js
 */
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const { S3Client, PutObjectCommand, HeadObjectCommand } = require('@aws-sdk/client-s3');

dotenv.config({ path: path.join(__dirname, '.env') });

const DRY_RUN = process.argv.includes('--dry-run');
const CONCURRENCY = 8;
const UPLOADS_ROOT = path.join(__dirname, 'uploads');

const CONTENT_TYPES = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.gif': 'image/gif', '.pdf': 'application/pdf', '.csv': 'text/csv', '.mp4': 'video/mp4',
  '.mov': 'video/quicktime', '.webm': 'video/webm', '.m4v': 'video/x-m4v', '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.json': 'application/json', '.txt': 'text/plain'
};
const contentTypeFor = (f) => CONTENT_TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream';

const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET } = process.env;
if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET) {
  console.error('Missing R2_ACCOUNT_ID / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY / R2_BUCKET in env or backend/.env');
  process.exit(1);
}

const s3 = new S3Client({
  region: 'auto',
  endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY }
});

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue; // same rule as the server: dotfiles are never served
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.isFile() && !entry.name.endsWith('.tmp')) out.push(full);
  }
  return out;
}

async function remoteSize(key) {
  try {
    const out = await s3.send(new HeadObjectCommand({ Bucket: R2_BUCKET, Key: key }));
    return out.ContentLength ?? 0;
  } catch (err) {
    if (err && (err.name === 'NotFound' || (err.$metadata && err.$metadata.httpStatusCode === 404))) return null;
    throw err;
  }
}

async function run() {
  if (!fs.existsSync(UPLOADS_ROOT)) {
    console.error(`No uploads folder at ${UPLOADS_ROOT}`);
    process.exit(1);
  }
  const files = walk(UPLOADS_ROOT);
  console.log(`${DRY_RUN ? '[DRY RUN] ' : ''}Found ${files.length} local files in ${UPLOADS_ROOT} -> bucket ${R2_BUCKET}`);

  const stats = { uploaded: 0, skipped: 0, failed: 0, bytes: 0 };
  let done = 0;
  let next = 0;

  async function worker() {
    while (next < files.length) {
      const file = files[next++];
      const key = path.relative(UPLOADS_ROOT, file).split(path.sep).join('/');
      try {
        const size = fs.statSync(file).size;
        const existing = await remoteSize(key);
        if (existing !== null && existing === size) {
          stats.skipped++;
        } else if (DRY_RUN) {
          stats.uploaded++;
          stats.bytes += size;
          console.log(`  would upload ${key} (${size} bytes)`);
        } else {
          await s3.send(new PutObjectCommand({
            Bucket: R2_BUCKET,
            Key: key,
            Body: fs.createReadStream(file),
            ContentLength: size,
            ContentType: contentTypeFor(key)
          }));
          stats.uploaded++;
          stats.bytes += size;
        }
      } catch (err) {
        stats.failed++;
        console.error(`  FAILED ${key}: ${err && err.message ? err.message : err}`);
      }
      done++;
      if (done % 50 === 0 || done === files.length) {
        console.log(`  progress ${done}/${files.length} (uploaded ${stats.uploaded}, skipped ${stats.skipped}, failed ${stats.failed})`);
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, files.length || 1) }, worker));

  const mb = (stats.bytes / 1024 / 1024).toFixed(1);
  console.log(`${DRY_RUN ? '[DRY RUN] would upload' : 'Uploaded'} ${stats.uploaded} files (${mb} MB), skipped ${stats.skipped} already in R2, failed ${stats.failed}.`);
  console.log('Local files were NOT deleted.');
  process.exit(stats.failed ? 2 : 0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
