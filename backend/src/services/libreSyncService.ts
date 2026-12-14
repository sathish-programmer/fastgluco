import crypto from 'crypto';
import { Types } from 'mongoose';
import { User, IUser } from '../models/User';
import { GlucoseReading } from '../models/GlucoseReading';
import { cacheService } from './cacheService';
import { decryptSecret, encryptSecret, isEncryptedSecret } from '../utils/secretBox';

const LLU_FETCH_TIMEOUT_MS = 15000;
const DEFAULT_TICKET_TTL_SECONDS = 50 * 60;

/** Minimal user shape needed for a sync (full IUser docs also satisfy it). */
export interface LibreSyncUser {
  _id: Types.ObjectId | string | any;
  email?: string;
  libreEmail?: string;
  librePassword?: string;
  libreRegion?: string;
  libreActive?: boolean;
}

export const LIBRE_SYNC_USER_FIELDS = '_id email libreEmail librePassword libreRegion libreActive isDeleted isBlocked';

class LluHttpError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export class LibreSyncService {
  /**
   * Retrieves the base URL based on the user's selected region.
   */
  private static getBaseUrl(region: string): string {
    const r = (region || 'ap').toLowerCase().trim();
    switch (r) {
      case 'us':
        return 'https://api-us.libreview.io';
      case 'eu':
        return 'https://api-eu.libreview.io';
      case 'de':
        return 'https://api-de.libreview.io';
      case 'fr':
        return 'https://api-fr.libreview.io';
      case 'jp':
        return 'https://api-jp.libreview.io';
      case 'au':
        return 'https://api-au.libreview.io';
      case 'ap':
      default:
        return 'https://api-ap.libreview.io';
    }
  }

  /**
   * Gets the standard headers required for Abbott LLU API calls.
   */
  private static getHeaders(token?: string): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Product': 'llu.android',
      'Version': '4.12.0',
      'Accept': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Linux; Android 10; LLU) AppleWebKit/537.36'
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  }

  /**
   * Verifies LLU credentials by performing a test login.
   * Returns true if login is successful.
   */
  public static async verifyCredentials(email: string, passwordHash: string, region: string): Promise<boolean> {
    try {
      const baseUrl = this.getBaseUrl(region);
      const url = `${baseUrl}/llu/auth/login`;
      const response = await fetch(url, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({ email, password: passwordHash }),
        signal: AbortSignal.timeout(LLU_FETCH_TIMEOUT_MS)
      });
      if (!response.ok) return false;
      const data = await response.json() as any;
      return !!(data?.data?.authTicket?.token);
    } catch (err) {
      console.error('LibreLinkUp login verification failed:', err);
      return false;
    }
  }

  /** Cache key bound to the credentials, so changing email/password/region misses the cache. */
  private static ticketCacheKey(user: LibreSyncUser): string {
    const fp = crypto
      .createHash('sha256')
      .update(`${user.libreEmail}|${user.librePassword}|${user.libreRegion || 'ap'}`)
      .digest('hex')
      .slice(0, 16);
    return `libre:ticket:${user._id.toString()}:${fp}`;
  }

  /**
   * Returns an LLU auth token, reusing a cached authTicket until it expires.
   * LLU login response: { data: { authTicket: { token, expires (unix seconds), duration (ms) } } }
   */
  private static async getAuthToken(user: LibreSyncUser, baseUrl: string, forceRefresh = false): Promise<string> {
    const cacheKey = this.ticketCacheKey(user);
    if (!forceRefresh) {
      const cached = await cacheService.get<string>(cacheKey).catch(() => null);
      if (cached) return cached;
    } else {
      await cacheService.del(cacheKey).catch(() => false);
    }

    const loginRes = await fetch(`${baseUrl}/llu/auth/login`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({ email: user.libreEmail, password: user.librePassword }),
      signal: AbortSignal.timeout(LLU_FETCH_TIMEOUT_MS)
    });
    if (!loginRes.ok) {
      throw new LluHttpError(`Login API responded with status ${loginRes.status}`, loginRes.status);
    }

    const loginData = await loginRes.json() as any;
    const ticket = loginData?.data?.authTicket;
    const token = ticket?.token;
    if (!token) {
      throw new Error('LLU login failed, token not found in response.');
    }

    // Cache until 5 minutes before expiry (bounded to [60s, 12h])
    let ttlSeconds = DEFAULT_TICKET_TTL_SECONDS;
    const expiresSec = Number(ticket?.expires);
    const durationMs = Number(ticket?.duration);
    if (Number.isFinite(expiresSec) && expiresSec > 0) {
      ttlSeconds = Math.floor(expiresSec - Date.now() / 1000) - 300;
    } else if (Number.isFinite(durationMs) && durationMs > 0) {
      ttlSeconds = Math.floor(durationMs / 1000) - 300;
    }
    ttlSeconds = Math.min(Math.max(ttlSeconds, 60), 12 * 60 * 60);
    await cacheService.set(cacheKey, token, ttlSeconds).catch(() => false);
    return token;
  }

  private static async getJson(url: string, token: string): Promise<any> {
    const res = await fetch(url, {
      method: 'GET',
      headers: this.getHeaders(token),
      signal: AbortSignal.timeout(LLU_FETCH_TIMEOUT_MS)
    });
    if (!res.ok) {
      throw new LluHttpError(`${url.replace(/^https:\/\/[^/]+/, '')} responded with status ${res.status}`, res.status);
    }
    return res.json();
  }

  /**
   * Syncs glucose readings for a single user from LibreLinkUp.
   */
  public static async syncUserReadings(user: LibreSyncUser | IUser): Promise<{ success: boolean; count: number; error?: string }> {
    if (!user.libreEmail || !user.librePassword || !user.libreActive) {
      return { success: false, count: 0, error: 'LibreLinkUp not fully configured or active for this user.' };
    }

    // The password is stored encrypted; decrypt it only for the LibreLinkUp login
    let plainPassword: string;
    try {
      plainPassword = decryptSecret(user.librePassword);
    } catch (decErr: any) {
      console.error(`[LibreSync] Could not decrypt LibreLinkUp password for user ${user._id}:`, decErr?.message || decErr);
      return { success: false, count: 0, error: 'Saved LibreLinkUp password could not be read. Please reconnect LibreLinkUp.' };
    }
    if (!isEncryptedSecret(user.librePassword)) {
      // Encrypt passwords saved before encryption existed
      User.updateOne({ _id: user._id, librePassword: user.librePassword }, { $set: { librePassword: encryptSecret(plainPassword) } })
        .catch((e: any) => console.error('[LibreSync] Failed to encrypt stored password:', e?.message || e));
    }
    const authUser: LibreSyncUser = {
      _id: user._id,
      libreEmail: user.libreEmail,
      librePassword: plainPassword,
      libreRegion: user.libreRegion
    };

    try {
      const baseUrl = this.getBaseUrl(user.libreRegion || 'ap');

      // 1. Authenticate (cached ticket) + 2. fetch connections; on 401 refresh the ticket once
      const connectionsUrl = `${baseUrl}/llu/connections`;
      let token = await this.getAuthToken(authUser, baseUrl);
      let connectionsData: any;
      try {
        connectionsData = await this.getJson(connectionsUrl, token);
      } catch (e: any) {
        if (e instanceof LluHttpError && (e.status === 401 || e.status === 403)) {
          token = await this.getAuthToken(authUser, baseUrl, true);
          connectionsData = await this.getJson(connectionsUrl, token);
        } else {
          throw e;
        }
      }
      const connections = connectionsData?.data || [];

      if (connections.length === 0) {
        return { success: true, count: 0, error: 'No connected patients found in this LibreLinkUp account.' };
      }

      // Skip readings older than 24h before the latest stored CGM reading (LibreLinkUp's graph covers
      // ~12h). Late-arriving history points inside that window are still saved; the upsert below
      // ignores ones we already have. Future-dated rows (bad imports) are ignored for the cutoff.
      const last = await GlucoseReading.findOne({ userId: user._id, source: 'CGM', timestamp: { $lte: new Date(Date.now() + 10 * 60 * 1000) } })
        .sort({ timestamp: -1 })
        .select('timestamp')
        .lean();
      const lastTs = last?.timestamp ? new Date(last.timestamp).getTime() - 24 * 60 * 60 * 1000 : 0;

      const readingsByTs = new Map<number, number>();

      for (const connection of connections) {
        const connectionId = connection.id;
        if (!connectionId) continue;

        let resBody: any;
        try {
          resBody = await this.getJson(`${baseUrl}/llu/connections/${connectionId}/measurements`, token);
        } catch {
          continue;
        }
        const measurementsData = resBody?.data || {};

        const collect = (m: any) => {
          if (!m) return;
          const val = m.ValueInMgPerDl || m.Value;
          const tsStr = m.Timestamp || m.FactoryTimestamp;
          if (!val || !tsStr) return;
          const ts = new Date(tsStr);
          const value = Math.round(val);
          if (isNaN(ts.getTime()) || value <= 0) return;
          if (ts.getTime() <= lastTs) return;
          readingsByTs.set(ts.getTime(), value);
        };

        // A. Real-time active reading
        collect(measurementsData.connection?.glucoseMeasurement);
        // B. Graph readings (historic)
        for (const item of measurementsData.graphData || []) collect(item);
      }

      let totalInserted = 0;
      if (readingsByTs.size > 0) {
        const ops = Array.from(readingsByTs.entries()).map(([ts, value]) => ({
          updateOne: {
            filter: { userId: user._id, timestamp: new Date(ts) },
            update: { $setOnInsert: { userId: user._id, timestamp: new Date(ts), value, source: 'CGM' } },
            upsert: true
          }
        }));
        try {
          const result = await GlucoseReading.bulkWrite(ops as any, { ordered: false });
          totalInserted = result.upsertedCount || 0;
        } catch (dbErr: any) {
          // Concurrent upsert races surface as E11000 on the unique {userId, timestamp} index
          const writeErrors: any[] = dbErr?.writeErrors || [];
          const onlyDupes = dbErr?.code === 11000 || (writeErrors.length > 0 && writeErrors.every((w) => (w.code ?? w.err?.code) === 11000));
          if (!onlyDupes) {
            console.error('Error saving glucose readings:', dbErr);
          }
          totalInserted = dbErr?.result?.upsertedCount ?? dbErr?.result?.nUpserted ?? 0;
        }
      }

      // Update user last sync timestamp
      await User.updateOne({ _id: user._id }, { $set: { libreLastSyncAt: new Date() } });

      return { success: true, count: totalInserted };
    } catch (err: any) {
      const msg = err?.name === 'TimeoutError' ? 'LibreLinkUp request timed out.' : (err?.message || 'Sync operation failed.');
      console.error(`LibreLinkUp sync failed for user ${user.email || user._id}:`, msg);
      return { success: false, count: 0, error: msg };
    }
  }

  /** Loads the user (lean, only needed fields) and syncs. Used by the BullMQ job. */
  public static async syncUserById(userId: string): Promise<{ success: boolean; count: number; error?: string }> {
    const user = await User.findOne({ _id: userId, libreActive: true, isDeleted: false, isBlocked: false })
      .select(LIBRE_SYNC_USER_FIELDS)
      .lean();
    if (!user) return { success: false, count: 0, error: 'User not found or LibreLinkUp inactive.' };
    return this.syncUserReadings(user as unknown as LibreSyncUser);
  }

  /**
   * Sequential background sync of all active LibreLinkUp users.
   * Fallback path when Redis/BullMQ is unavailable (see queues/libreQueue.ts).
   */
  public static async runGlobalBackgroundSync(): Promise<{ succeeded: number; failed: number }> {
    let succeeded = 0;
    let failed = 0;

    const cursor = User.find({ libreActive: true, isDeleted: false, isBlocked: false })
      .select(LIBRE_SYNC_USER_FIELDS)
      .lean()
      .cursor();

    for await (const user of cursor) {
      const res = await this.syncUserReadings(user as unknown as LibreSyncUser);
      if (res.success) {
        succeeded++;
      } else {
        failed++;
      }
    }

    return { succeeded, failed };
  }
}
