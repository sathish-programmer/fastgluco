import React, { useState, useEffect } from 'react';
import { ArrowLeft, Clock, Check, Minus, Trash2, Leaf, Bell } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { HabitsService, type HabitLog } from '../../services/habitsService';
import { scheduleHabitReminder, STILLNESS_NOTIFICATION_ID } from '../../utils/notificationScheduler';

interface StillnessLogScreenProps {
  onBack: () => void;
  initialFilter?: '7' | '30' | '365';
}

const LOCALE_MAP: Record<string, string> = {
  en: 'en-US',
  ta: 'ta-IN',
  te: 'te-IN',
  kn: 'kn-IN',
  hi: 'hi-IN'
};

export const StillnessLogScreen: React.FC<StillnessLogScreenProps> = ({ onBack, initialFilter }) => {
  const { user, token, apiUrl } = useAuth();
  const { t, language } = useLanguage();
  const { showToast } = useToast();
  const activeLocale = LOCALE_MAP[language] || 'en-US';
  const [didSit, setDidSit] = useState<boolean | null>(null);
  const [reminderTime, setReminderTime] = useState('06:30');
  const [loading, setLoading] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<'7' | '30' | '365'>(initialFilter || '7');
  const [history, setHistory] = useState<HabitLog[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  useEffect(() => {
    if (initialFilter) {
      setHistoryFilter(initialFilter);
    }
  }, [initialFilter]);

  useEffect(() => {
    if (user?.id && token) loadHistory(Number(historyFilter));
  }, [user?.id, token, historyFilter]);

  const loadHistory = async (days: number = Number(historyFilter)) => {
    if (!user?.id || !token) return;
    try {
      setLoadingHistory(true);
      const logs = await HabitsService.getRecentHabits(apiUrl, token, 'Stillness', days);
      // Strictly show actual completed stillness / meditation sessions
      const practicedSessions = (logs || []).filter(h => {
        const val = h.value || {};
        return val.sat === true || val === 1 || val?.score > 0;
      });
      setHistory(practicedSessions);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!token) return;
    try {
      await HabitsService.deleteHabit(apiUrl, token, id);
      await loadHistory();
    } catch (err) {
      console.error('Failed to delete habit', err);
    }
  };

  const handleLog = async (sat: boolean) => {
    setDidSit(sat);
    if (!user?.id) return;
    setLoading(true);
    try {
      await HabitsService.logHabit(apiUrl, token, 'Stillness', { sat });
      await loadHistory();
    } catch (err) {
      console.error('Failed to log stillness', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pb-24 px-4 max-w-5xl mx-auto bg-slate-50 dark:bg-slate-950 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100 transition-colors duration-300">
      <div
        className="sticky top-0 z-20 -mx-4 mb-4 flex items-center gap-3 border-b border-slate-200/70 bg-white px-4 pb-3 dark:border-slate-800 dark:bg-slate-900 sub-page-internal-header"
        style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
      >
        <button
          onClick={onBack}
          aria-label={t('common.back', 'Back')}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold leading-tight text-slate-900 dark:text-slate-100">{t('habits.tenQuietMinutes', 'Ten quiet minutes')}</h2>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">{t('habits.stillnessHeader', 'Repair · Stillness')}</p>
        </div>
      </div>

      <div className="mb-4 flex items-start gap-3 rounded-2xl border border-teal-200/80 bg-teal-50/70 p-4 dark:border-teal-500/25 dark:bg-teal-500/10">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-teal-600 dark:bg-teal-500/15 dark:text-teal-400">
          <Leaf className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-teal-700 dark:text-teal-300">{t('habits.stillnessLowersCortisol', 'Stillness lowers cortisol.')}</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {t('habits.stillnessDesc', 'Stillness lowers cortisol, supporting immunity and longevity. Aim for at least 10 minutes.')}
          </p>
        </div>
      </div>

      <div className="mb-4 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-4 text-base font-semibold leading-snug text-slate-900 dark:text-slate-100">{t('habits.meditateQuestion', 'Did you meditate / sit for 10 min minimum today?')}</h3>
        
        <div className="grid grid-cols-2 gap-3">
          <button 
            onClick={() => handleLog(true)}
            disabled={loading}
            className={`h-11 min-w-0 truncate whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer ${didSit === true ? 'border-teal-500 bg-teal-500 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'}`}
          >
            {t('common.yes', 'Yes')}
          </button>
          <button 
            onClick={() => handleLog(false)}
            disabled={loading}
            className={`h-11 min-w-0 truncate whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer ${didSit === false ? 'border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'}`}
          >
            {t('common.no', 'No')}
          </button>
        </div>
      </div>

      <div className="mb-4 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 rounded-xl shrink-0 items-center justify-center bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-400">
            <Bell className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{t('habits.dailyReminder', 'Daily Reminder')}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t('habits.quietWindowHelps', 'A quiet window helps')} · {t('habits.tenMinutesCounts', 'Even ten minutes counts. Set a daily time?')}</p>
          </div>
        </div>
        
        <div className="relative mb-4">
          <input 
            type="time" 
            value={reminderTime}
            onChange={(e) => setReminderTime(e.target.value)}
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:placeholder:text-slate-500 appearance-none pr-11 font-medium"
          />
          <Clock className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
        </div>

        <button 
          onClick={async () => {
            const ok = await scheduleHabitReminder(
              STILLNESS_NOTIFICATION_ID,
              'Mito Reboot • Stillness & Meditation',
              'Take 10 minutes to practice stillness and calm breathing today.',
              reminderTime
            );
            showToast(ok ? t('habits.reminderSetSuccess', { time: reminderTime }, `Daily stillness reminder set for ${reminderTime}`) : t('habits.permissionNeeded', 'Permission needed to set reminder'), ok ? 'success' : 'error');
          }}
          className="h-11 w-full whitespace-nowrap rounded-xl bg-primary font-semibold text-white transition-colors hover:bg-primary-dark disabled:opacity-50 cursor-pointer"
        >
          {t('habits.setReminder', 'Set reminder')}
        </button>
      </div>

      <div className="mb-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="min-w-0 truncate text-base font-semibold text-slate-900 dark:text-slate-100">
            {historyFilter === '365' ? t('habits.last1Year', 'Last 1 Year') : historyFilter === '30' ? t('habits.last30Days', 'Last 30 Days') : t('habits.last7Days', 'Last 7 Days')}
          </h3>
          <div className="inline-flex shrink-0 rounded-full bg-slate-100 p-0.5 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setHistoryFilter('7')}
              className={`h-7 whitespace-nowrap rounded-full px-3 text-[11px] font-semibold transition-all cursor-pointer ${
                historyFilter === '7'
                  ? 'bg-white text-primary shadow-sm dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              7D
            </button>
            <button
              type="button"
              onClick={() => setHistoryFilter('30')}
              className={`h-7 whitespace-nowrap rounded-full px-3 text-[11px] font-semibold transition-all cursor-pointer ${
                historyFilter === '30'
                  ? 'bg-white text-primary shadow-sm dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              30D
            </button>
            <button
              type="button"
              onClick={() => setHistoryFilter('365')}
              className={`h-7 whitespace-nowrap rounded-full px-3 text-[11px] font-semibold transition-all cursor-pointer ${
                historyFilter === '365'
                  ? 'bg-white text-primary shadow-sm dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              1Y
            </button>
          </div>
        </div>
        {loadingHistory ? (
          <div className="rounded-2xl border border-slate-200/70 bg-white py-8 text-center dark:border-slate-800 dark:bg-slate-900">
            <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-slate-200 border-t-primary"></div>
          </div>
        ) : history.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/70 bg-white py-8 text-center dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs text-slate-500 dark:text-slate-400">{t('habits.noDaysLogged', 'No days logged yet')}</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {history.map((h) => (
              <div key={h.id || (h as any)._id} className="flex min-h-12 items-center gap-3 px-4 py-3">
                <div className={h.value.sat ? 'flex h-8 w-8 rounded-lg shrink-0 items-center justify-center bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-400' : 'flex h-8 w-8 rounded-lg shrink-0 items-center justify-center bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}>
                  {h.value.sat ? <Check className="h-4 w-4" /> : <Minus className="h-4 w-4" />}
                </div>
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-slate-800 dark:text-slate-200">
                    {h.value.sat ? t('habits.meditatedOver10', 'Meditated (>=10 min)') : t('common.no', 'No')}
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                    {new Date(h.timestamp).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' })} · {new Date(h.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <button onClick={() => handleDelete(h.id || (h as any)._id)} aria-label={t('common.delete', 'Delete')} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/10 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
