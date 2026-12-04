import { Request, Response, NextFunction } from 'express';
import { StorageService, keyForLocalPath, contentTypeFor } from '../services/storageService';

/**
 * Runs after a multer diskStorage middleware. When R2 is enabled, copies req.file / req.files
 * to R2 under the same key as their path relative to uploads/. The local file is left in place
 * (controllers still read req.file.path). Upload failures are logged and never fail the request.
 */
export async function storeUpload(req: Request, _res: Response, next: NextFunction) {
  if (!StorageService.isEnabled()) return next();

  const anyReq = req as any;
  const files: any[] = [];
  if (anyReq.file) files.push(anyReq.file);
  if (Array.isArray(anyReq.files)) files.push(...anyReq.files);
  else if (anyReq.files && typeof anyReq.files === 'object') {
    for (const list of Object.values(anyReq.files)) {
      if (Array.isArray(list)) files.push(...list);
    }
  }

  await Promise.all(files.map(async (file) => {
    if (!file?.path) return;
    const key = keyForLocalPath(file.path);
    if (!key) return;
    try {
      await StorageService.putFile(file.path, key, contentTypeFor(key));
    } catch (err: any) {
      console.error(`[Storage] R2 upload failed for ${key} (local copy kept):`, err?.message || err);
    }
  }));

  next();
}
