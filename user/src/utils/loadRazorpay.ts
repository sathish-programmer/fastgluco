const RAZORPAY_SCRIPT_ID = 'razorpay-script';
const RAZORPAY_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

let loadPromise: Promise<boolean> | null = null;

/**
 * Injects the Razorpay checkout script once (on first checkout) and resolves `true` once
 * `window.Razorpay` is available, or `false` if it failed to load. Never rejects.
 */
export function loadRazorpay(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if ((window as any).Razorpay) return Promise.resolve(true);
  if (loadPromise) return loadPromise;

  loadPromise = new Promise<boolean>((resolve) => {
    let script = document.getElementById(RAZORPAY_SCRIPT_ID) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = RAZORPAY_SCRIPT_ID;
      script.src = RAZORPAY_SRC;
      script.async = true;
      document.body.appendChild(script);
    }
    const done = (ok: boolean) => {
      if (!ok) {
        // Allow a retry on the next checkout attempt.
        script?.remove();
        loadPromise = null;
      }
      resolve(ok && !!(window as any).Razorpay);
    };
    script.addEventListener('load', () => done(true), { once: true });
    script.addEventListener('error', () => done(false), { once: true });
  });
  return loadPromise;
}

/** Like loadRazorpay(), but throws a user-friendly error if the checkout script can't be loaded. */
export async function ensureRazorpay(): Promise<void> {
  const ok = await loadRazorpay();
  if (!ok) {
    throw new Error('Unable to load the payment gateway. Please check your internet connection and try again.');
  }
}
