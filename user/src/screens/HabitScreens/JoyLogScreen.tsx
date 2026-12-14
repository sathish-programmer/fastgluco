import React, { useState, useEffect } from 'react';
import { ArrowLeft, Check, Minus, Smile, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { HabitsService, type HabitLog } from '../../services/habitsService';

interface JoyLogScreenProps {
  onBack: () => void;
  initialFilter?: '7' | '30' | '365';
}

export const JoyLogScreen: React.FC<JoyLogScreenProps> = ({ onBack, initialFilter }) => {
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

  const [joy, setJoy] = useState('');
  const [didDoJoy, setDidDoJoy] = useState<boolean | null>(null);
  const [historyFilter, setHistoryFilter] = useState<'7' | '30' | '365'>(initialFilter || '7');
  const [history, setHistory] = useState<HabitLog[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [loading, setLoading] = useState(false);
  const [showPromptModal, setShowPromptModal] = useState(false);
  const [promptActivityValue, setPromptActivityValue] = useState('');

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
      const logs = await HabitsService.getRecentHabits(apiUrl, token, 'Joy', days);
      // Strictly show actual completed joy sessions
      const completedSessions = (logs || []).filter(h => {
        const val = h.value || {};
        return val.done === true || val === 1 || val?.score > 0;
      });
      setHistory(completedSessions);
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

  const handleLog = async (done: boolean) => {
    let activity = joy.trim();
    if (done && !activity) {
      setPromptActivityValue('');
      setShowPromptModal(true);
      return;
    }

    setDidDoJoy(done);
    if (!user?.id) return;
    setLoading(true);
    try {
      await HabitsService.logHabit(apiUrl, token, 'Joy', { joyActivity: activity || 'Things I love', done });
      await loadHistory();
    } catch (err) {
      console.error('Failed to log joy', err);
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
          <h2 className="truncate text-base font-semibold leading-tight text-slate-900 dark:text-slate-100">{t('habits.doWhatYouLove', 'Do what you love')}</h2>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">{t('habits.joyHeader', 'Repair · Joy')}</p>
        </div>
      </div>

      <div className="mb-4 flex items-start gap-3 rounded-2xl border border-teal-200/80 bg-teal-50/70 p-4 dark:border-teal-500/25 dark:bg-teal-500/10">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-teal-600 dark:bg-teal-500/15 dark:text-teal-400">
          <Smile className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-teal-700 dark:text-teal-300">{t('habits.joyBiochemistry', 'Joy is biochemistry.')}</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {t('habits.joyDesc', 'Thirty minutes of something you love shifts you into the calm, repair-friendly state.')}
          </p>
        </div>
      </div>

      <div className="mb-4 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-3 text-base font-semibold text-slate-900 dark:text-slate-100">{t('habits.yourJoyThisWeek', 'Your joy this week')}</h3>

        <input 
          type="text" 
          placeholder={t('habits.joyPlaceholder', 'Painting, gardening, music, cooking...')}
          value={joy}
          onChange={(e) => setJoy(e.target.value)}
          className="mb-2 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:placeholder:text-slate-500"
        />
        <p className="mb-5 pl-1 text-xs leading-normal text-teal-700 dark:text-teal-300">
          {t('habits.joyNudgeQuote', 'Do you like singing? Do it! Do you like painting? Splash some colour on the paper!')}
        </p>

        <p className="mb-3 text-sm font-medium text-slate-700 dark:text-slate-300">{t('habits.give30MinToday', 'Did you give it 30 minutes today?')}</p>

        <div className="grid grid-cols-2 gap-3">
          <button 
            onClick={() => handleLog(true)}
            disabled={loading}
            className={`h-11 min-w-0 truncate whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer ${didDoJoy === true ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'}`}
          >
            {t('habits.yesExclamation', 'Yes!')}
          </button>
          <button 
            onClick={() => handleLog(false)}
            disabled={loading}
            className={`h-11 min-w-0 truncate whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer ${didDoJoy === false ? 'border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'}`}
          >
            {t('habits.notToday', 'Not today')}
          </button>
        </div>
      </div>

      <div className="mb-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="min-w-0 truncate text-base font-semibold text-slate-900 dark:text-slate-100">
            {historyFilter === '365' ? t('habits.recent365', 'Joy History (1 Year)') : historyFilter === '30' ? t('habits.recent30', 'Joy History (30 Days)') : t('habits.recent', 'Joy History (7 Days)')}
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
                <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${h.value.done ? 'bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-400' : 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500'}`}>
                  {h.value.done ? <Check className="h-4 w-4" /> : <Minus className="h-4 w-4" />}
                </div>
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-slate-800 dark:text-slate-200">
                    {h.value.done ? (h.value.joyActivity || t('habits.myJoy', 'My joy')) : t('habits.missed', 'Missed')}
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                    {new Date(h.timestamp || (h as any).createdAt).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' })} · {new Date(h.timestamp || (h as any).createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <button onClick={() => handleDelete(h.id || (h as any)._id)} aria-label={t('common.delete', 'Delete')} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/10 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
        )}
      </div>

      {showPromptModal && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 max-w-sm w-full shadow-xl animate-scale-in">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">{t('habits.whatDidYouDoJoy', 'What did you do for joy today?')}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 leading-normal">{t('habits.whatDidYouDoJoyDesc', 'Please mention the activity you did for at least 30 minutes today.')}</p>
            <input 
              type="text" 
              placeholder={t('habits.joyPlaceholderModal', 'Painting, singing, walking...')}
              value={promptActivityValue}
              onChange={(e) => setPromptActivityValue(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl h-11 px-3 mb-5 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              autoFocus
            />
            <div className="flex gap-3 justify-end">
              <button 
                onClick={() => setShowPromptModal(false)}
                className="h-10 whitespace-nowrap px-4 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
              >
                {t('habits.cancel', 'Cancel')}
              </button>
              <button 
                onClick={async () => {
                  if (!promptActivityValue.trim()) return;
                  setJoy(promptActivityValue);
                  setShowPromptModal(false);
                  
                  setDidDoJoy(true);
                  if (!user?.id) return;
                  setLoading(true);
                  try {
                    await HabitsService.logHabit(apiUrl, token, 'Joy', { joyActivity: promptActivityValue.trim(), done: true });
                    await loadHistory();
                  } catch (err) {
                    console.error('Failed to log joy', err);
                  } finally {
                    setLoading(false);
                  }
                }}
                disabled={!promptActivityValue.trim() || loading}
                className="h-10 whitespace-nowrap px-4 bg-primary hover:bg-primary-dark text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
              >
                {t('habits.saveJoy', 'Save Joy')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
