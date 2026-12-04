import { useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';

interface VisiblePollingOptions {
  /** Run the callback immediately when polling starts (mount / enabled becomes true). Default: true. */
  immediate?: boolean;
}

/**
 * Runs `callback` every `intervalMs` while the page is visible and (on native) the app
 * is in the foreground. Pauses while hidden/backgrounded and fires once immediately on
 * becoming visible/active again. The latest callback is kept in a ref, so changing the
 * callback never recreates the interval.
 */
export function useVisiblePolling(
  callback: () => void | Promise<void>,
  intervalMs: number,
  enabled: boolean = true,
  options: VisiblePollingOptions = {}
): void {
  const callbackRef = useRef(callback);
  callbackRef.current = callback;
  const immediate = options.immediate ?? true;

  useEffect(() => {
    if (!enabled) return;

    let timer: ReturnType<typeof setInterval> | null = null;
    let appActive = true;
    let disposed = false;
    let lastRunAt = 0;

    const isVisible = () =>
      appActive && (typeof document === 'undefined' || document.visibilityState === 'visible');

    const run = () => {
      lastRunAt = Date.now();
      try {
        const result = callbackRef.current();
        if (result && typeof (result as Promise<void>).catch === 'function') {
          (result as Promise<void>).catch((err) => console.error('[useVisiblePolling]', err));
        }
      } catch (err) {
        console.error('[useVisiblePolling]', err);
      }
    };

    const stop = () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    };

    const start = (runNow: boolean) => {
      stop();
      if (disposed || !isVisible()) return;
      // visibilitychange and appStateChange can both fire on native resume; avoid a double fetch.
      if (runNow && Date.now() - lastRunAt > 1000) run();
      timer = setInterval(run, intervalMs);
    };

    const handleVisibility = () => {
      if (isVisible()) start(true);
      else stop();
    };

    document.addEventListener('visibilitychange', handleVisibility);

    let removeAppListener: (() => void) | null = null;
    if (Capacitor.isNativePlatform()) {
      CapacitorApp.addListener('appStateChange', ({ isActive }) => {
        const wasVisible = isVisible();
        appActive = isActive;
        const nowVisible = isVisible();
        if (nowVisible && !wasVisible) start(true);
        else if (!nowVisible) stop();
      })
        .then((handle) => {
          if (disposed) handle.remove();
          else removeAppListener = () => handle.remove();
        })
        .catch(() => {
          /* plugin unavailable: fall back to visibilitychange only */
        });
    }

    start(immediate);

    return () => {
      disposed = true;
      stop();
      document.removeEventListener('visibilitychange', handleVisibility);
      removeAppListener?.();
    };
  }, [enabled, intervalMs, immediate]);
}
