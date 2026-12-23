import React, { useState, useEffect } from 'react';
import { ArrowLeft, Moon, Check, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { HabitsService, type HabitLog } from '../../services/habitsService';
import { toLocalDateTimeInputValue } from '../../utils/localDate';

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

  // datetime-local needs a *local* "YYYY-MM-DDTHH:mm" string (toISOString would be UTC).
  const toLocalInputValue = toLocalDateTimeInputValue;
  // Default: fast ending now, started 16 hours ago (a typical 16:8 window).
  const [ended, setEnded] = useState(() => toLocalInputValue(new Date()));
  const [started, setStarted] = useState(() => toLocalInputValue(new Date(Date.now() - 16 * 60 * 60 * 1000)));
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const startMs = new Date(started).getTime();
  const endMs = new Date(ended).getTime();
  const durationMins = Number.isFinite(startMs) && Number.isFinite(endMs) ? Math.round((endMs - startMs) / 60000) : NaN;
  const durationLabel = Number.isFinite(durationMins) && durationMins > 0
    ? `${String(Math.floor(durationMins / 60)).padStart(2, '0')}:${String(durationMins % 60).padStart(2, '0')}`
    : '00:00';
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
      // Show logged fasts. Entries from this screen carry started/ended; chatbot entries carry
      // completed/hours. Skipped fasts (completed: false, 0 hours) stay hidden.
      const completedFasts = (logs || []).filter(h => {
        const val = h.value;
        if (val === 1 || val === true) return true;
        if (!val || typeof val !== 'object') return false;
        if (val.completed === false) return false;
        return val.completed === true || Number(val.hours) > 0 || (!!val.started && !!val.ended) || val.score > 0;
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
    if (!user?.id || !token) return;
    setFormError(null);
    setSavedMsg(null);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
      setFormError(t('fasting.invalidTimes', 'Please choose both a start and an end time.'));
      return;
    }
    if (endMs <= startMs) {
      setFormError(t('fasting.endBeforeStart', 'End time must be after the start time.'));
      return;
    }
    if (endMs > Date.now() + 5 * 60 * 1000) {
      setFormError(t('fasting.endInFuture', 'End time cannot be in the future.'));
      return;
    }
    if (durationMins > 72 * 60) {
      setFormError(t('fasting.tooLong', 'A fast longer than 72 hours looks like a typo. Please check the dates.'));
      return;
    }
    setLoading(true);
    try {
      const hours = Math.round((durationMins / 60) * 10) / 10;
      await HabitsService.logHabit(
        apiUrl,
        token,
        'Fasting',
        {
          started: new Date(startMs).toISOString(),
          ended: new Date(endMs).toISOString(),
          hours,
          minutes: durationMins,
          completed: true,
          score: hours >= 12 ? 1 : 0
        },
        // File the fast under the day it ended, not the moment the form was submitted.
        new Date(endMs).toISOString()
      );
      await loadHistory();
      setSavedMsg(t('fasting.saved', 'Fast saved.'));
    } catch (err) {
      console.error('Failed to log fasting', err);
      setFormError(t('fasting.saveFailed', 'Could not save your fast. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div 
      className="pb-24 pt-6 px-4 max-w-5xl mx-auto bg-slate-50 dark:bg-slate-950 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100 transition-colors duration-300"
      style={{ paddingTop: 'max(1.5rem, env(safe-area-inset-top))' }}
    >
      <div className="flex items-center gap-4 mb-6 sub-page-internal-header">
        <button 
          onClick={onBack}
          className="h-10 w-10 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm transition-all"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <span className="text-[10px] font-bold text-slate-400 tracking-[0.2em] uppercase">{t('habits.fasting', 'Repair · Fasting')}</span>
          <h2 className="text-2xl font-sans font-bold text-slate-800 dark:text-slate-100 leading-none mt-1">{t('dashboard.fastingWindow', 'Give cells a break')}</h2>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm rounded-2xl p-4 mb-4">
        <h3 className="font-bold text-slate-800 dark:text-slate-100 mb-1.5">{t('dashboard.eatingWindow', 'Fasting & Eating Window')}</h3>
        <p className="text-xs text-slate-550 dark:text-slate-450 leading-relaxed">
          {t('habits.fastingEatingWindowGuidelines', 'Eating window guidelines: Wind up dinner by 7 PM, take breakfast by 9 AM. Maintain your calorie intake, and avoid processed and unhealthy food.')}
        </p>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-emerald-100 dark:border-emerald-950/20 shadow-[0_8px_30px_rgba(16,185,129,0.04)] rounded-2xl p-6 mb-4 text-center relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-50 dark:bg-emerald-950/20 rounded-bl-full -z-10"></div>
        <div className="text-5xl font-mono font-black text-emerald-500 tracking-widest mb-2 drop-shadow-sm">{durationLabel}</div>
        <div className="flex items-center justify-center gap-1.5 text-xs text-slate-500 dark:text-slate-450 font-bold">
          <Moon className="h-4 w-4 text-emerald-400 fill-emerald-100" />
          <span>{t('dashboard.activeFasting', 'Fasting — repair pathways are working')}</span>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm rounded-3xl p-5 mb-4">
        <span className="text-[10px] font-bold text-slate-400 tracking-widest uppercase block mb-4">{t('habits.logHabit', { habit: t('habits.fasting') })}</span>
        
        <div className="flex flex-col gap-4 mb-5 min-w-0">
          <div className="min-w-0">
            <label className="text-[10px] font-bold text-slate-500 dark:text-slate-450 mb-1.5 block uppercase tracking-wider">{t('habits.started', 'Started')}</label>
            <input 
              type="datetime-local" 
              value={started}
              onChange={(e) => setStarted(e.target.value)}
              max={toLocalInputValue(new Date())}
              className="mito-datetime-input block w-full min-w-0 max-w-full box-border appearance-none bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 h-12 text-sm text-left text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100 dark:focus:ring-emerald-950/30"
            />
          </div>
          <div className="min-w-0">
            <label className="text-[10px] font-bold text-slate-500 dark:text-slate-450 mb-1.5 block uppercase tracking-wider">{t('habits.ended', 'Ended')}</label>
            <input 
              type="datetime-local" 
              value={ended}
              onChange={(e) => setEnded(e.target.value)}
              max={toLocalInputValue(new Date())}
              className="mito-datetime-input block w-full min-w-0 max-w-full box-border appearance-none bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 h-12 text-sm text-left text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100 dark:focus:ring-emerald-950/30"
            />
          </div>
        </div>

        {formError && (
          <p className="text-xs font-semibold text-rose-600 dark:text-rose-400 mb-3" role="alert">{formError}</p>
        )}
        {savedMsg && !formError && (
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mb-3" role="status">{savedMsg}</p>
        )}
        <button 
          onClick={handleLog}
          disabled={loading}
          className="w-full py-3.5 rounded-xl font-bold text-white bg-emerald-500 hover:bg-emerald-600 transition-all shadow-sm disabled:opacity-50"
        >
          {loading ? t('common.loading') : t('common.save')}
        </button>
      </div>

      <div>
        <div className="flex items-center justify-between mb-3">
          <span className="text-[10px] font-bold text-slate-400 tracking-widest uppercase block">
            {historyFilter === '365' ? t('fasting.recentFasts365', 'Fasting History (1 Year)') : historyFilter === '30' ? t('fasting.recentFasts30', 'Fasting History (30 Days)') : t('fasting.recentFasts', 'Recent Fasts (7 Days)')}
          </span>
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
            <button
              type="button"
              onClick={() => setHistoryFilter('7')}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                historyFilter === '7'
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
              }`}
            >
              7D
            </button>
            <button
              type="button"
              onClick={() => setHistoryFilter('30')}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                historyFilter === '30'
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
              }`}
            >
              30D
            </button>
            <button
              type="button"
              onClick={() => setHistoryFilter('365')}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                historyFilter === '365'
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
              }`}
            >
              1Y
            </button>
          </div>
        </div>
        {loadingHistory ? (
          <div className="text-center py-8">
            <div className="w-6 h-6 border-2 border-slate-200 border-t-slate-400 rounded-full animate-spin mx-auto mb-3"></div>
          </div>
        ) : history.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-xs text-slate-400">{t('common.noDataFound')}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {history.map((h) => (
              <div key={h.id || (h as any)._id} className="bg-white border border-slate-200 shadow-sm rounded-xl p-3 flex justify-between items-center">
                <div>
                  <span className="text-sm font-bold text-slate-700 flex items-center gap-2">
                    <Check className="h-4 w-4 text-emerald-500" /> {t('common.completed')}
                    {Number(h.value?.hours) > 0 && (
                      <span className="text-xs font-semibold text-emerald-600">· {Number(h.value.hours)}h</span>
                    )}
                  </span>
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    {new Date(h.timestamp || (h as any).createdAt).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' })} · {new Date(h.timestamp || (h as any).createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteLog(h.id || (h as any)._id)}
                  className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg transition-colors cursor-pointer"
                  title={t('common.delete', 'Delete')}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
