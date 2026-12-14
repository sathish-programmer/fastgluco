import { apiFetch } from '../utils/apiFetch';
export interface OfflineMeal {
  id?: string;
  name: string;
  category: string;
  mealType: string;
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
  quantity: number;
  unit: string;
  loggedAt: string;
  /** Owner of a queued item; only replayed while this user is logged in */
  userId?: string;
}

export interface LogMealResult {
  success: boolean;
  offline: boolean;
  data?: any;
  /** Server error message for rejected (4xx) requests */
  error?: string;
  status?: number;
}

/** Best-effort id of the logged-in user (from the cached profile written by AuthContext). */
const getCachedUserId = (): string | undefined => {
  try {
    const raw = localStorage.getItem('fastgluco_user_cache');
    if (!raw) return undefined;
    const parsed = JSON.parse(raw);
    return parsed?.id || parsed?._id || undefined;
  } catch {
    return undefined;
  }
};

export class SyncService {
  private static STORAGE_KEY = 'fastgluco_offline_meals';

  /** Items owned by the given user. Untagged legacy items (queued before ownership was
   *  recorded, and never surviving a logout) are treated as the current user's. */
  private static belongsTo(meal: OfflineMeal, userId?: string): boolean {
    if (!meal.userId) return true;
    return !!userId && meal.userId === userId;
  }

  /**
   * Save a meal either online or offline depending on internet state.
   * Only network failures and 5xx responses are queued; 4xx errors are returned to the caller.
   */
  public static async logMeal(meal: Omit<OfflineMeal, 'id'>, token: string, apiUrl: string, userId?: string): Promise<LogMealResult> {
    const ownerId = userId || getCachedUserId();
    if (!navigator.onLine) {
      this.enqueueOffline(meal, ownerId);
      return { success: true, offline: true };
    }

    let response: Response;
    try {
      response = await apiFetch(`${apiUrl}/food-logs`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(meal)
      });
    } catch (error) {
      console.warn('Network request failed, queuing meal offline:', error);
      this.enqueueOffline(meal, ownerId);
      return { success: true, offline: true };
    }

    if (response.ok) {
      const data = await response.json().catch(() => ({}));
      return { success: true, offline: false, data: data.log };
    }

    if (response.status >= 500) {
      // Server temporarily unavailable: keep the meal and retry later
      this.enqueueOffline(meal, ownerId);
      return { success: true, offline: true };
    }

    // 4xx: the server rejected the request, retrying will not help
    let message: string | undefined;
    try {
      const body = await response.json();
      message = body?.message || body?.error;
    } catch {
      message = undefined;
    }
    return { success: false, offline: false, error: message, status: response.status };
  }

  /**
   * Try to sync the logged-in user's queued offline meals to the server.
   * Returns the number of meals synced.
   */
  public static async syncOfflineQueue(token: string, apiUrl: string, userId?: string): Promise<number> {
    const ownerId = userId || getCachedUserId();
    const fullQueue = this.getOfflineQueue();
    const queue = fullQueue.filter((meal) => this.belongsTo(meal, ownerId));
    // Items of other accounts are never posted with this user's token
    const othersQueue = fullQueue.filter((meal) => !this.belongsTo(meal, ownerId));
    if (queue.length === 0) return 0;

    console.log(`Attempting to sync ${queue.length} offline meals...`);
    let syncedCount = 0;
    const remainingQueue: OfflineMeal[] = [];

    for (const meal of queue) {
      try {
        // Same payload as before, minus the local owner tag
        const { userId: _owner, ...payload } = meal;
        void _owner;
        const response = await apiFetch(`${apiUrl}/food-logs`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        });

        if (response.ok) {
          syncedCount++;
        } else {
          remainingQueue.push(meal);
        }
      } catch (error) {
        console.error('Failed to sync meal:', error);
        remainingQueue.push(meal);
      }
    }

    // Re-read so items queued while syncing are not lost
    const latest = this.getOfflineQueue();
    const processedIds = new Set(queue.map((m) => m.id));
    const addedMeanwhile = latest.filter((m) => !processedIds.has(m.id) && !othersQueue.some((o) => o.id === m.id));
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify([...othersQueue, ...remainingQueue, ...addedMeanwhile]));
    return syncedCount;
  }

  /**
   * Fetch all queued offline meals (all accounts)
   */
  public static getOfflineQueue(): OfflineMeal[] {
    const data = localStorage.getItem(this.STORAGE_KEY);
    if (!data) return [];
    try {
      const parsed = JSON.parse(data);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  /**
   * Number of queued meals waiting to be synced for the given (or current) user
   */
  public static getPendingCount(userId?: string): number {
    const ownerId = userId || getCachedUserId();
    return this.getOfflineQueue().filter((meal) => this.belongsTo(meal, ownerId)).length;
  }

  /**
   * Drop queued items that cannot be attributed to an account (called on logout)
   */
  public static dropUnownedItems(): void {
    const queue = this.getOfflineQueue();
    const owned = queue.filter((meal) => !!meal.userId);
    if (owned.length !== queue.length) {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(owned));
    }
  }

  /**
   * Push meal onto the offline queue
   */
  private static enqueueOffline(meal: Omit<OfflineMeal, 'id'>, userId?: string) {
    const queue = this.getOfflineQueue();
    const newMeal: OfflineMeal = {
      ...meal,
      ...(userId ? { userId } : {}),
      id: 'offline-' + Date.now() + '-' + Math.round(Math.random() * 1000)
    };
    queue.push(newMeal);
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(queue));
    console.log('Meal enqueued offline:', newMeal);
  }
}
