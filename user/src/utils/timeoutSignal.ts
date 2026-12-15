/**
 * AbortSignal that fires after `ms`. Uses AbortSignal.timeout when available and falls back to
 * an AbortController + setTimeout on older WebViews (AbortSignal.timeout needs iOS 16+).
 */
export const timeoutSignal = (ms: number): AbortSignal => {
  if (typeof AbortSignal !== 'undefined' && typeof (AbortSignal as any).timeout === 'function') {
    return (AbortSignal as any).timeout(ms);
  }
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
};
