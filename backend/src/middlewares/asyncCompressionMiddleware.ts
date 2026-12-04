import { Request, Response, NextFunction } from 'express';
import zlib from 'zlib';

/**
 * Native Zero-Dependency Gzip/Deflate Compression Middleware (non-blocking).
 * Same behavior/headers as compressionMiddleware.ts, but compresses on the libuv
 * threadpool (zlib.gzip / zlib.deflate) instead of blocking the event loop with *Sync.
 * Only intercepts res.send/res.json; res.sendFile / res.download / streams are untouched.
 */
export const asyncCompressionMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const acceptEncoding = (req.headers['accept-encoding'] as string) || '';
  if (!acceptEncoding.includes('gzip') && !acceptEncoding.includes('deflate')) {
    return next();
  }

  const originalSend = res.send;

  res.send = function (body: any): Response {
    if (res.headersSent) {
      return originalSend.call(this, body);
    }

    // Only compress string or Buffer payloads
    let buffer: Buffer | null = null;
    const contentType = res.getHeader('Content-Type') as string | undefined;

    if (typeof body === 'string') {
      buffer = Buffer.from(body);
      if (!contentType) {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
      }
    } else if (Buffer.isBuffer(body)) {
      buffer = body;
    } else if (typeof body === 'object' && body !== null) {
      const jsonStr = JSON.stringify(body);
      buffer = Buffer.from(jsonStr);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
    }

    // Do not compress tiny payloads (< 1024 bytes) to avoid CPU overhead
    if (!buffer || buffer.length < 1024) {
      return originalSend.call(this, body);
    }

    const useGzip = acceptEncoding.includes('gzip');
    const compressFn = useGzip ? zlib.gzip : zlib.deflate;
    const input = buffer;
    const self = this;

    compressFn(input, { level: 6 }, (err, compressed) => {
      if (res.headersSent || res.writableEnded) return;
      if (err) {
        // If compression fails, fall back smoothly to uncompressed body
        originalSend.call(self, input);
        return;
      }
      // Remove Content-Length so compressed size is calculated correctly
      res.removeHeader('Content-Length');
      res.setHeader('Content-Encoding', useGzip ? 'gzip' : 'deflate');
      res.setHeader('Vary', 'Accept-Encoding');
      originalSend.call(self, compressed);
    });

    return res;
  };

  next();
};
