import express, { Request, Response, NextFunction } from 'express';
import { signUploadUrlsInJson, stripUploadSignaturesFromBody, isSensitiveUploadKey, verifyUploadSignature } from './utils/signedUploads';
import cors from 'cors';
import helmet from 'helmet';
import { globalApiLimiter } from './middlewares/rateLimiters';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { asyncCompressionMiddleware } from './middlewares/asyncCompressionMiddleware';
import { cacheService } from './services/cacheService';
import {
  StorageService,
  UPLOADS_ROOT,
  sanitizeKey as sanitizeUploadKey,
  isInlineSafe as isInlineSafeUpload
} from './services/storageService';
import apiRouter from './routes/api';

const app = express();

// 1. Helmet Security Middleware
app.set('trust proxy', 1); // Trust first proxy (e.g. Nginx, CloudFront) to get real client IPs for rate-limiting

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  crossOriginOpenerPolicy: false // Allows links from email clients and external openers to load and redirect without ERR_BLOCKED_BY_RESPONSE
}));

// 2. CORS configurations
const allowedOrigins = [
  'https://app.mitoreboot.in',
  'https://mitoreboot.in',
  'https://www.mitoreboot.in',
  // Capacitor mobile app webview origins (see user/capacitor.config.ts)
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
  'ionic://localhost',
  // Local development
  'http://localhost:5173',
  'http://localhost:3000'
];

const isAllowedOrigin = (origin: string): boolean => {
  if (allowedOrigins.includes(origin)) return true;
  try {
    const { protocol, hostname } = new URL(origin);
    // Local dev servers on any port (website 5174, admin 5175, ...): only pages on the developer's own machine send these
    if ((protocol === 'http:' || protocol === 'https:') && (hostname === 'localhost' || hostname === '127.0.0.1')) return true;
    return protocol === 'https:' && hostname.endsWith('.mitoreboot.in');
  } catch {
    return false;
  }
};

const corsOptions: cors.CorsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (native mobile HTTP, curl, server-to-server)
    if (!origin || isAllowedOrigin(origin)) {
      return callback(null, true);
    }
    // Unknown browser origin: send no CORS headers so the browser blocks the response
    return callback(null, false);
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Requested-With',
    'Accept',
    'Origin',
    'X-Platform',
    'x-platform',
    'x-app-platform',
    'x-app-version',
    'x-app-build',
    'x-os-version',
    'x-device-model',
    'x-device-id',
    'x-request-id',
    'X-Request-Id',
    'Cache-Control',
    'Pragma',
    'Expires',
    'If-None-Match',
    'If-Modified-Since',
    'sec-ch-ua',
    'sec-ch-ua-mobile',
    'sec-ch-ua-platform'
  ],
  credentials: true,
  optionsSuccessStatus: 200
};

// Public, browser-cached GETs (legal, founders, FAQs, guides) answer every origin with the same
// "Access-Control-Allow-Origin: *". With a per-origin value, a copy Chrome cached while on
// admin.mitoreboot.in was reused on www.mitoreboot.in and blocked there. These endpoints return
// no user data and no frontend sends cookies, so the wildcard (without credentials) is safe.
const PUBLIC_CACHED_GET = /^\/api\/(legal\/[^/]+|founders|faqs|guides(\/[^/]+)?)\/?$/;
const publicCorsOptions: cors.CorsOptions = { ...corsOptions, origin: '*', credentials: false };

const corsDelegate = (req: cors.CorsRequest, callback: (err: Error | null, options?: cors.CorsOptions) => void) => {
  const path = ((req as any).path || (req as any).url || '').split('?')[0];
  const isPublicGet = (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') && PUBLIC_CACHED_GET.test(path);
  callback(null, isPublicGet ? publicCorsOptions : corsOptions);
};

app.use(cors(corsDelegate));
app.options('*', cors(corsDelegate));

// 3. Rate Limiter Middleware to avoid DDoS and brute force
app.use('/api', globalApiLimiter);

// 4. Request parsing (support large base64 medical reports and camera images)
// 4a. Distributed Request Correlation ID (x-request-id)
app.use((req: any, res: Response, next: NextFunction) => {
  const reqId = (req.headers['x-request-id'] as string) || crypto.randomUUID();
  req.id = reqId;
  res.setHeader('x-request-id', reqId);
  next();
});

// 4b. Native Response Compression (Gzip/Deflate for payloads >= 1KB)
app.use(asyncCompressionMiddleware);

// Keep a raw string copy of the body only for webhook endpoints (HMAC signature checks);
// copying every request body doubled memory use for large payloads.
const captureWebhookRawBody = (req: any, _res: any, buf: Buffer) => {
  if (typeof req.originalUrl === 'string' && req.originalUrl.includes('/webhook')) {
    req.rawBody = buf.toString();
  }
};
// Ask Mito patient queries send base64 data-URL attachments (client allows files up to 15MB,
// ~20MB once base64-encoded), so these routes keep the larger limit.
// Only signed-in requests may send the large body; others are refused before 50 MB is read into memory
app.use('/api/ask-mito/queries', (req: Request, res: Response, next: NextFunction) => {
  const hasBearer = typeof req.headers.authorization === 'string' && req.headers.authorization.startsWith('Bearer ');
  if (!hasBearer && Number(req.headers['content-length'] || 0) > 1024 * 1024) {
    return res.status(401).json({ message: 'Authentication token is required.' });
  }
  next();
});
app.use('/api/ask-mito/queries', express.json({ limit: '50mb', verify: captureWebhookRawBody }));
app.use(express.json({ limit: '10mb', verify: captureWebhookRawBody }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));
// Health documents are served only via expiring signed links (see utils/signedUploads.ts)
app.use(stripUploadSignaturesFromBody);
app.use('/api', signUploadUrlsInJson);

// 5. Serve uploaded files: local disk first (same as the old express.static), then fall back to a
// short-lived signed URL on the private R2 bucket when the local copy has been cleaned up.
app.use('/uploads', async (req: Request, res: Response, next: NextFunction) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  let decoded: string;
  try {
    decoded = decodeURIComponent(req.path);
  } catch {
    return res.status(400).end();
  }
  const key = sanitizeUploadKey(decoded);
  if (!key) return next();

  const fileName = path.basename(key);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (isSensitiveUploadKey(key)) {
    if (!verifyUploadSignature(key, req.query.exp, req.query.sig)) {
      return res.status(403).json({ message: 'This link has expired. Please reopen the file from the app.' });
    }
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
  }
  const inline = isInlineSafeUpload(fileName);

  const localPath = path.join(UPLOADS_ROOT, key);
  if (fs.existsSync(localPath) && fs.statSync(localPath).isFile()) {
    if (!inline) res.attachment(fileName);
    return res.sendFile(localPath, { dotfiles: 'deny' }, (err: any) => {
      if (err && !res.headersSent) next(err.status === 404 ? undefined : err);
    });
  }

  if (!StorageService.isEnabled()) return next();
  try {
    if (!(await StorageService.exists(key))) return next();
    const url = await StorageService.getSignedUrl(key, 300, inline ? {} : { attachmentName: fileName });
    res.setHeader('Cache-Control', 'private, max-age=60');
    return res.redirect(302, url);
  } catch (err: any) {
    console.error(`[Storage] R2 lookup failed for ${key}:`, err?.message || err);
    return res.status(502).json({ message: 'File temporarily unavailable' });
  }
});

// 6. Bind Master Router
import labRoutes from './routes/labRoutes';
import orderBridgeRoutes from './routes/orderBridgeRoutes';
import legalPublicRoutes from './routes/legalPublicRoutes';
app.use('/', orderBridgeRoutes);
app.use('/api', orderBridgeRoutes);
app.use('/', legalPublicRoutes);
app.use('/api', legalPublicRoutes);
app.use('/api/labs', labRoutes);
app.use('/api', apiRouter);

// 7. Base healthcheck & Detailed Observability Telemetry
const handleHealthCheck = async (_req: Request, res: Response) => {
  const startTime = Date.now();
  let dbStatus = 'disconnected';
  let dbLatencyMs: number | null = null;

  try {
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      await mongoose.connection.db.admin().ping();
      dbStatus = 'connected';
      dbLatencyMs = Date.now() - startTime;
    } else if (mongoose.connection.readyState === 2) {
      dbStatus = 'connecting';
    }
  } catch (err: any) {
    dbStatus = 'error: ' + (err?.message || 'ping failed');
  }

  const memoryUsage = process.memoryUsage();

  res.status(dbStatus === 'connected' ? 200 : 503).json({
    status: dbStatus === 'connected' ? 'healthy' : 'degraded',
    service: 'mitoreboot-backend',
    version: '1.0.0',
    uptimeSeconds: Math.floor(process.uptime()),
    database: {
      status: dbStatus,
      latencyMs: dbLatencyMs,
      readyState: mongoose.connection.readyState
    },
    cache: cacheService.getStatus(),
    system: {
      nodeVersion: process.version,
      memoryMB: {
        heapUsed: Math.round(memoryUsage.heapUsed / 1024 / 1024),
        heapTotal: Math.round(memoryUsage.heapTotal / 1024 / 1024),
        rss: Math.round(memoryUsage.rss / 1024 / 1024)
      }
    },
    timestamp: new Date().toISOString()
  });
};

app.get('/health', handleHealthCheck);
app.get('/healthz', handleHealthCheck);
app.get('/api/health', handleHealthCheck);

app.get('/ip', (req, res) => {
  res.json({
    ip: req.ip,
    forwarded: req.headers['x-forwarded-for']
  });
});

// 8. Global Error Handler
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  console.error('Unhandled Server Error:', err);

  const status = err.status || 500;
  const message = err.message || 'An unexpected server error occurred.';

  res.status(status).json({
    status: 'error',
    message
  });
});

export default app;
