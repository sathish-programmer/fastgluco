export interface CheckinHistoryItem {
  date: string;
  score: number;
  yes: string[];
  yesIds?: string[];
  answers?: Record<string, 'yes' | 'no' | 'na'>;
}

// The check-in screen and the notification scheduler write/read 'symptomCheckins'. This helper
// used to read 'mito_symptom_checkins', so saved check-ins vanished from history. Use one key,
// and fold in anything stored under the old key.
export const SYMPTOM_CHECKINS_STORAGE_KEY = 'symptomCheckins';
const STORAGE_KEY = SYMPTOM_CHECKINS_STORAGE_KEY;
const LEGACY_STORAGE_KEY = 'mito_symptom_checkins';
const INTERVAL_DAYS = 21; // 3 weeks

const isSameCalendarDay = (d1: string | Date, d2: string | Date): boolean => {
  const date1 = new Date(d1);
  const date2 = new Date(d2);
  return (
    date1.getFullYear() === date2.getFullYear() &&
    date1.getMonth() === date2.getMonth() &&
    date1.getDate() === date2.getDate()
  );
};

export const deduplicateHistory = (items: CheckinHistoryItem[]): CheckinHistoryItem[] => {
  if (!items || items.length <= 1) return items || [];
  const result: CheckinHistoryItem[] = [];
  for (let i = 0; i < items.length; i++) {
    const curr = items[i];
    const prev = result[result.length - 1];
    if (!prev) {
      result.push(curr);
      continue;
    }
    // If on the exact same calendar day, merge/keep the latest one
    if (isSameCalendarDay(prev.date, curr.date)) {
      result[result.length - 1] = curr;
    } else {
      result.push(curr);
    }
  }
  return result;
};

export const getStoredSymptomCheckins = (): CheckinHistoryItem[] => {
  try {
    const readList = (key: string): CheckinHistoryItem[] => {
      try {
        const v = JSON.parse(localStorage.getItem(key) || '[]');
        return Array.isArray(v) ? v : [];
      } catch {
        return [];
      }
    };
    const current = readList(STORAGE_KEY);
    const legacy = readList(LEGACY_STORAGE_KEY);
    const parsed = [...legacy, ...current].sort((x, y) => new Date(x.date).getTime() - new Date(y.date).getTime());
    if (parsed.length === 0) return [];
    if (legacy.length) {
      try { localStorage.removeItem(LEGACY_STORAGE_KEY); } catch {}
    }
    const deduped = deduplicateHistory(parsed);
    if (legacy.length || deduped.length !== current.length) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(deduped));
      } catch {}
    }
    return deduped;
  } catch {
    return [];
  }
};

export const getNextCheckinDueDate = (): { nextDue: Date | null; isDue: boolean } => {
  const history = getStoredSymptomCheckins();
  if (!history.length) return { nextDue: null, isDue: true };
  const last = history[history.length - 1];
  const due = new Date(last.date);
  due.setDate(due.getDate() + INTERVAL_DAYS);
  return { nextDue: due, isDue: due <= new Date() };
};
