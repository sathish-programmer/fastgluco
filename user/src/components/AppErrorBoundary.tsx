import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

const CHUNK_ERROR_RE = /Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk|error loading dynamically imported module/i;
const CHUNK_RELOAD_KEY = 'mito_chunk_reload_at';
// Only auto-reload if we haven't already done so in the last minute (prevents reload loops).
const CHUNK_RELOAD_WINDOW_MS = 60_000;

export const isChunkLoadError = (error: unknown): boolean => {
  if (!error) return false;
  const message = typeof error === 'string' ? error : (error as any)?.message || (error as any)?.name || '';
  return CHUNK_ERROR_RE.test(String(message));
};

/**
 * Reloads the page once to pick up fresh chunks after a deploy (stale index referencing
 * removed hashed files). Returns true if a reload was triggered.
 */
export const tryChunkReload = (): boolean => {
  try {
    const last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || 0);
    if (last && Date.now() - last < CHUNK_RELOAD_WINDOW_MS) return false;
    sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
  } catch {
    // sessionStorage unavailable: don't risk a loop
    return false;
  }
  window.location.reload();
  return true;
};

let globalHandlersInstalled = false;

/** Installs global error / unhandledrejection logging (console only; no external service). */
export const installGlobalErrorHandlers = () => {
  if (globalHandlersInstalled || typeof window === 'undefined') return;
  globalHandlersInstalled = true;

  window.addEventListener('error', (event: ErrorEvent) => {
    console.error('[GlobalError]', event.error || event.message, event.filename ? `${event.filename}:${event.lineno}:${event.colno}` : '');
  });

  window.addEventListener('unhandledrejection', (event: PromiseRejectionEvent) => {
    console.error('[UnhandledRejection]', event.reason);
  });

  // Vite fires this when a lazy chunk's preload fails (typically a stale build after deploy).
  window.addEventListener('vite:preloadError', (event: Event) => {
    console.error('[ChunkPreloadError]', (event as any).payload);
    if (tryChunkReload()) event.preventDefault();
  });
};

interface State {
  error: Error | null;
}

export class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[AppErrorBoundary]', error, info?.componentStack);
    if (isChunkLoadError(error)) {
      tryChunkReload();
    }
  }

  private handleReload = () => {
    try {
      sessionStorage.removeItem(CHUNK_RELOAD_KEY);
    } catch {
      /* ignore */
    }
    window.location.reload();
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    const chunkError = isChunkLoadError(error);

    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 flex items-center justify-center p-6">
        <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-slate-100 dark:border-slate-800 p-6 text-center">
          <div className="mx-auto mb-4 h-14 w-14 rounded-2xl bg-amber-50 dark:bg-amber-900/30 flex items-center justify-center">
            <AlertTriangle className="h-7 w-7 text-amber-500" />
          </div>
          <h1 className="text-lg font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
            {chunkError ? 'A new version is available' : 'Something went wrong'}
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
            {chunkError
              ? 'Part of the app could not be loaded. Please reload to get the latest version.'
              : 'An unexpected error occurred. Your data is safe — please reload the app to continue.'}
          </p>
          <button
            type="button"
            onClick={this.handleReload}
            className="mt-6 w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white font-bold text-sm py-3 transition"
          >
            <RefreshCw className="h-4 w-4" />
            Reload
          </button>
        </div>
      </div>
    );
  }
}
