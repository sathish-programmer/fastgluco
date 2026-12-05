import { API_BASE_URL } from '../config/api';

/**
 * Resilient fetch wrapper for Mito Reboot API calls.
 *
 * - Resolves relative paths against API_BASE_URL.
 * - Attaches `Authorization: Bearer <current access token>` for API URLs (unless `auth: false`).
 * - Enforces a timeout via AbortController (combined with the caller's own signal).
 * - Retries idempotent GET/HEAD requests on network errors / 502 / 503 / 504 with backoff.
 * - On 401: single-flight access-token refresh, then retries the original request once.
 *   If the refresh is rejected by the server, dispatches `auth:expired` on window.
 * - Returns the native Response so existing call sites need minimal changes.
 */

// Storage keys (identical to AuthContext).
export const ACCESS_TOKEN_KEY = 'fastgluco_token';
export const REFRESH_TOKEN_KEY = 'fastgluco_refresh_token';

/** Fired after apiFetch silently refreshed the access token. detail: { accessToken } */
export const AUTH_TOKEN_REFRESHED_EVENT = 'auth:token-refreshed';
/** Fired when the refresh token is missing/rejected; AuthContext performs its logout flow. */
export const AUTH_EXPIRED_EVENT = 'auth:expired';

export const DEFAULT_TIMEOUT_MS = 20000;
export const UPLOAD_TIMEOUT_MS = 120000;
const DEFAULT_GET_RETRIES = 2;
const RETRYABLE_STATUSES = new Set([502, 503, 504]);

export interface ApiFetchInit extends RequestInit {
  /** Overall timeout in ms (default 20s; 120s when the body is FormData/Blob). 0 disables. */
  timeoutMs?: number;
  /** Retries for GET/HEAD on network errors / 502-504 (default 2). Ignored for other methods. */
  retry?: number;
  /** Set to false to skip attaching the Authorization header and 401 refresh handling. */
  auth?: boolean;
  /** Set to false to return a 401 as-is without attempting a token refresh. */
  refreshOn401?: boolean;
}

export class ApiTimeoutError extends Error {
  constructor(url: string, timeoutMs: number) {
    super(`Request timed out after ${Math.round(timeoutMs / 1000)}s. Please check your connection and try again.`);
    this.name = 'TimeoutError';
    (this as any).url = url;
  }
}

export const getAccessToken = (): string | null => {
  try {
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  } catch {
    return null;
  }
};

const resolveUrl = (input: string): string => {
  if (/^[a-z][a-z0-9+.-]*:/i.test(input) || input.startsWith('//')) return input;
  const base = API_BASE_URL.replace(/\/+$/, '');
  return `${base}${input.startsWith('/') ? '' : '/'}${input}`;
};

const isApiUrl = (url: string): boolean => url.startsWith(API_BASE_URL.replace(/\/+$/, ''));

// ---------------------------------------------------------------------------
// Token refresh (shared with AuthContext)
// ---------------------------------------------------------------------------

export type RefreshResult =
  | { ok: true; accessToken: string }
  | { ok: false; reason: 'no_refresh_token' | 'rejected' | 'network' };

let refreshInFlight: Promise<RefreshResult> | null = null;

const doRefresh = async (): Promise<RefreshResult> => {
  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
  if (!refreshToken) return { ok: false, reason: 'no_refresh_token' };
  try {
    const refreshRes = await apiFetch('/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
      auth: false
    });
    // 5xx from the refresh endpoint is a server/transport problem, not a revoked session.
    if (refreshRes.status >= 500) return { ok: false, reason: 'network' };
    if (!refreshRes.ok) return { ok: false, reason: 'rejected' };
    const data = await refreshRes.json();
    if (!data?.accessToken) return { ok: false, reason: 'rejected' };
    localStorage.setItem(ACCESS_TOKEN_KEY, data.accessToken);
    window.dispatchEvent(new CustomEvent(AUTH_TOKEN_REFRESHED_EVENT, { detail: { accessToken: data.accessToken } }));
    return { ok: true, accessToken: data.accessToken };
  } catch (e) {
    console.error('Refresh token failed:', e);
    return { ok: false, reason: 'network' };
  }
};

/**
 * Exchange the stored refresh token for a new access token (POST /auth/refresh).
 * Concurrent callers share a single in-flight request. On success the new access
 * token is persisted to localStorage and AUTH_TOKEN_REFRESHED_EVENT is dispatched.
 */
export const refreshAccessToken = (): Promise<RefreshResult> => {
  if (!refreshInFlight) {
    refreshInFlight = doRefresh().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
};

// ---------------------------------------------------------------------------
// Core request with timeout
// ---------------------------------------------------------------------------

const isAbortError = (err: unknown) => (err as any)?.name === 'AbortError';

const sleep = (ms: number, signal?: AbortSignal | null) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const t = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(t);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });

const fetchWithTimeout = async (url: string, init: RequestInit, timeoutMs: number): Promise<Response> => {
  const callerSignal = init.signal;
  if (!timeoutMs || timeoutMs <= 0) return fetch(url, init);

  const controller = new AbortController();
  let timedOut = false;
  const onCallerAbort = () => controller.abort((callerSignal as any)?.reason);
  if (callerSignal) {
    if (callerSignal.aborted) controller.abort((callerSignal as any).reason);
    else callerSignal.addEventListener('abort', onCallerAbort, { once: true });
  }
  // Timer intentionally keeps running after headers arrive so a stalled body read also aborts.
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    // Use global fetch at call time so AuthContext's 403 interceptor still applies.
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    clearTimeout(timer);
    callerSignal?.removeEventListener('abort', onCallerAbort);
    if (timedOut && !callerSignal?.aborted) throw new ApiTimeoutError(url, timeoutMs);
    throw err;
  }
};

// ---------------------------------------------------------------------------
// apiFetch
// ---------------------------------------------------------------------------

export async function apiFetch(input: string, init: ApiFetchInit = {}): Promise<Response> {
  const { timeoutMs: timeoutOpt, retry, auth = true, refreshOn401 = true, ...rest } = init;
  const url = resolveUrl(input);
  const method = (rest.method || 'GET').toUpperCase();
  const isIdempotent = method === 'GET' || method === 'HEAD';
  const maxRetries = isIdempotent ? Math.max(0, retry ?? DEFAULT_GET_RETRIES) : 0;
  const isUploadBody = typeof FormData !== 'undefined' && rest.body instanceof FormData
    || typeof Blob !== 'undefined' && rest.body instanceof Blob;
  const timeoutMs = timeoutOpt ?? (isUploadBody ? UPLOAD_TIMEOUT_MS : DEFAULT_TIMEOUT_MS);
  const attachAuth = auth && isApiUrl(url);

  const buildInit = (tokenOverride?: string | null): { init: RequestInit; sentToken: string | null } => {
    const headers = new Headers(rest.headers || undefined);
    let sentToken: string | null = null;
    if (attachAuth) {
      const current = tokenOverride ?? getAccessToken();
      if (current) {
        headers.set('Authorization', `Bearer ${current}`);
        sentToken = current;
      } else {
        const existing = headers.get('Authorization');
        sentToken = existing?.replace(/^Bearer\s+/i, '') || null;
      }
    }
    return { init: { ...rest, headers }, sentToken };
  };

  const send = async (tokenOverride?: string | null) => {
    const { init: reqInit, sentToken } = buildInit(tokenOverride);
    let attempt = 0;
    // eslint-disable-next-line no-constant-condition
    while (true) {
      try {
        const res = await fetchWithTimeout(url, reqInit, timeoutMs);
        if (attempt < maxRetries && RETRYABLE_STATUSES.has(res.status)) {
          attempt++;
          await sleep(500 * Math.pow(3, attempt - 1), rest.signal);
          continue;
        }
        return { res, sentToken };
      } catch (err) {
        const retryable = !isAbortError(err) && !(err instanceof ApiTimeoutError) && !rest.signal?.aborted;
        if (attempt < maxRetries && retryable) {
          attempt++;
          await sleep(500 * Math.pow(3, attempt - 1), rest.signal);
          continue;
        }
        throw err;
      }
    }
  };

  const { res, sentToken } = await send();

  if (res.status !== 401 || !attachAuth || !refreshOn401 || !sentToken) return res;

  // Only a rejected token (auth middleware sends tokenExpired: true) ends the session. Other 401s
  // (e.g. "this record is not yours") are returned to the caller as ordinary errors, as before.
  let tokenRejected = false;
  try {
    const body = await res.clone().json();
    tokenRejected = body?.tokenExpired === true;
  } catch {
    tokenRejected = false;
  }
  if (!tokenRejected) return res;

  // Another request may have refreshed the token while this one was in flight.
  const latest = getAccessToken();
  if (latest && latest !== sentToken) {
    return (await send(latest)).res;
  }

  const refreshed = await refreshAccessToken();
  if (refreshed.ok) {
    return (await send(refreshed.accessToken)).res;
  }
  // Only signal expiry while the user still appears signed in (e.g. not during an explicit logout),
  // and not when the refresh merely failed due to connectivity.
  if (!refreshed.ok && (refreshed as { reason: string }).reason !== 'network' && getAccessToken()) {
    window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT));
  }
  return res;
}

export default apiFetch;
