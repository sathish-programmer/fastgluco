import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { FileOpener } from '@capacitor-community/file-opener';
import { apiFetch, UPLOAD_TIMEOUT_MS } from './apiFetch';

export interface DownloadFileOptions {
  url: string;
  filename: string;
  token?: string | null;
  mimeType?: string;
}

/**
 * Robust cross-platform file downloader supporting Web, Android, and iOS.
 * - On Web: Triggers standard browser blob download via programmatic anchor.
 * - On Native (Android / iOS): saves the file to the device (Documents/MitoReboot) and opens it
 *   directly in the default viewer. The share sheet is only a fallback when no viewer app exists.
 */
export async function downloadFile({
  url,
  filename,
  token,
  mimeType = 'application/pdf'
}: DownloadFileOptions): Promise<void> {
  const headers: Record<string, string> = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await apiFetch(url, { headers, timeoutMs: UPLOAD_TIMEOUT_MS });

  if (!response.ok) {
    let errorMsg = `Download failed with status ${response.status}`;
    try {
      const errorJson = await response.json();
      if (errorJson.message) errorMsg = errorJson.message;
      else if (errorJson.error) errorMsg = errorJson.error;
    } catch {
      // response is not JSON
    }
    throw new Error(errorMsg);
  }

  const rawBlob = await response.blob();
  if (!rawBlob || rawBlob.size === 0) {
    throw new Error('Downloaded file is empty.');
  }
  const blob = rawBlob.type ? rawBlob : new Blob([rawBlob], { type: mimeType });

  // 1. Native Mobile Platform (Android / iOS)
  if (Capacitor.isNativePlatform()) {
    // Convert Blob to Base64 string for Capacitor Filesystem
    const base64Data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        // Strip data:mime/type;base64, prefix if present
        const base64 = result.includes(',') ? result.split(',')[1] : result;
        resolve(base64);
      };
      reader.onerror = () => reject(new Error('Failed to convert file to binary format.'));
      reader.readAsDataURL(blob);
    });

    // Save the file where the user can find it again, then open it straight in the phone's viewer
    // (no share sheet). Android: Documents/MitoReboot (falls back to app storage on old Android without
    // storage permission). iOS: the app's Documents folder, visible in the Files app.
    const safeName = filename.replace(/[\\/:*?"<>|]+/g, '_');
    let fileUri: string;
    try {
      const saved = await Filesystem.writeFile({
        path: `MitoReboot/${safeName}`,
        data: base64Data,
        directory: Directory.Documents,
        recursive: true
      });
      fileUri = saved.uri;
    } catch {
      const saved = await Filesystem.writeFile({
        path: safeName,
        data: base64Data,
        directory: Directory.Data,
        recursive: true
      });
      fileUri = saved.uri;
    }

    try {
      await FileOpener.open({
        filePath: fileUri,
        contentType: blob.type || mimeType,
        openWithDefault: true
      });
    } catch (openErr: any) {
      // No app on the phone can open this file type: fall back to the share sheet so it is never lost
      const msg = (openErr?.message || '').toLowerCase();
      if (msg.includes('cancel')) return;
      try {
        await Share.share({ title: safeName, url: fileUri, dialogTitle: 'Open file' });
      } catch (shareErr: any) {
        const smsg = (shareErr?.message || '').toLowerCase();
        if (smsg.includes('cancel') || smsg.includes('abort') || smsg.includes('dismiss')) return;
        throw shareErr;
      }
    }
    return;
  }

  // 2. Web Browser
  const blobUrl = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  setTimeout(() => {
    window.URL.revokeObjectURL(blobUrl);
  }, 2000);
}
