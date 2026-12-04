/**
 * Single source of truth for the backend API base URL.
 *
 * Resolution order:
 *   1. VITE_API_URL (build-time env)
 *   2. Local backend in `vite dev` only
 *   3. Production API (never localhost in a production build)
 */
export const PRODUCTION_API_URL = 'https://api.mitoreboot.in/api';

export const API_BASE_URL: string =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? 'http://localhost:5001/api' : PRODUCTION_API_URL);
