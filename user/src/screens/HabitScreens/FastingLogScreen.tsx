import React, { useState, useEffect } from 'react';
import { ArrowLeft, Moon, Check, Clock, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { HabitsService, type HabitLog } from '../../services/habitsService';

interface FastingLogScreenProps {
  onBack: () => void;
  initialFilter?: '7' | '30' | '365';
}

export const FastingLogScreen: React.FC<FastingLogScreenProps> = ({ onBack, initialFilter }) => {
  const { user, token, apiUrl } = useAuth();
  const { t, language } = useLanguage();

  const LOCALE_MAP: Record<string, string> = {
    en: 'en-US',
    ta: 'ta-IN',
    te: 'te-IN',
    kn: 'kn-IN',
    hi: 'hi-IN'
  };
  const activeLocale = LOCALE_MAP[language] || 'en-US';

  const [started, setStarted] = useState('2026-07-01T20:20');
  const [ended, setEnded] = useState('2026-07-01T20:20');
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
      const logs = await HabitsService.getRecentHabits(apiUrl, token, 'Fasting', days);
      // Strictly show actual completed intermittent fasts
      const completedFasts = (logs || []).filter(h => {
        const val = h.value || {};
        return val.completed === true || val.hours >= 12 || val === 1 || val?.score > 0;
      });
      setHistory(completedFasts);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleDeleteLog = async (id: string) => {
    if (!token) return;
    try {
      await HabitsService.deleteHabit(apiUrl, token, id);
      await loadHistory();
    } catch (err) {
      console.error('Failed to delete fasting log', err);
    }
  };
  const handleLog = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      await HabitsService.logHabit(apiUrl, token, 'Fasting', { started, ended });
      await loadHistory();
    } catch (err) {
      console.error('Failed to log fasting', err);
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
          <h2 className="truncate text-base font-semibold leading-tight text-slate-900 dark:text-slate-100">{t('dashboard.fastingWindow', 'Give cells a break')}</h2>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">{t('habits.fasting', 'Repair · Fasting')}</p>
        </div>
      </div>

      <div className="mb-4 flex items-start gap-3 rounded-2xl border border-blue-200/80 bg-blue-50/70 p-4 dark:border-blue-500/25 dark:bg-blue-500/10">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
          <Clock className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-blue-700 dark:text-blue-300">{t('dashboard.eatingWindow', 'Fasting & Eating Window')}</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {t('habits.fastingEatingWindowGuidelines', 'Eating window guidelines: Wind up dinner by 7 PM, take breakfast by 9 AM. Maintain your calorie intake, and avoid processed and unhealthy food.')}
          </p>
        </div>
      </div>

      <div className="mb-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-4 dark:border-emerald-500/25 dark:bg-emerald-500/10">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <Moon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[28px] font-semibold leading-none tabular-nums text-emerald-700 dark:text-emerald-300">01:21</div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{t('dashboard.activeFasting', 'Fasting — repair pathways are working')}</p>
          </div>
        </div>
      </div>

      <div className="mb-4 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-4 text-base font-semibold text-slate-900 dark:text-slate-100">{t('habits.logHabit', { habit: t('habits.fasting') })}</h3>
        
        <div className="mb-5 flex flex-col gap-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">{t('habits.started', 'Started')}</label>
            <input 
              type="datetime-local" 
              value={started}
              onChange={(e) => setStarted(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:placeholder:text-slate-500"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">{t('habits.ended', 'Ended')}</label>
            <input 
              type="datetime-local" 
              value={ended}
              onChange={(e) => setEnded(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:placeholder:text-slate-500"
            />
          </div>
        </div>

        <button 
          onClick={handleLog}
          disabled={loading}
          className="h-11 w-full whitespace-nowrap rounded-xl bg-primary font-semibold text-white transition-colors hover:bg-primary-dark disabled:opacity-50 cursor-pointer"
        >
          {loading ? t('common.loading') : t('common.save')}
        </button>
      </div>

      <div className="mb-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="min-w-0 truncate text-base font-semibold text-slate-900 dark:text-slate-100">
            {historyFilter === '365' ? t('fasting.recentFasts365', 'Fasting History (1 Year)') : historyFilter === '30' ? t('fasting.recentFasts30', 'Fasting History (30 Days)') : t('fasting.recentFasts', 'Recent Fasts (7 Days)')}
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
            <p className="text-xs text-slate-500 dark:text-slate-400">{t('common.noDataFound')}</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {history.map((h) => (
              <div key={h.id || (h as any)._id} className="flex min-h-12 items-center gap-3 px-4 py-3">
                <div className="flex h-8 w-8 rounded-lg shrink-0 items-center justify-center bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
                  <Check className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-slate-800 dark:text-slate-200">{t('common.completed')}</span>
                  <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                    {new Date(h.timestamp || (h as any).createdAt).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' })} · {new Date(h.timestamp || (h as any).createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteLog(h.id || (h as any)._id)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/10 cursor-pointer"
                  title={t('common.delete', 'Delete')}
                  aria-label={t('common.delete', 'Delete')}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
