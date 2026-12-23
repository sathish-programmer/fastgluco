import React, { useState, useEffect } from 'react';
import { ArrowLeft, Check, Minus, Trash2 } from 'lucide-react';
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
      await HabitsService.logHabit(apiUrl, token, 'Joy', { joyActivity: activity || 'Things I love', done, isCompleted: done, score: done ? 1 : 0 });
      await loadHistory();
    } catch (err) {
      console.error('Failed to log joy', err);
      alert(t('common.saveFailed', 'Could not save. Please check your connection and try again.'));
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
          <span className="text-[10px] font-bold text-slate-400 tracking-[0.2em] uppercase">{t('habits.joyHeader', 'Repair · Joy')}</span>
          <h2 className="text-2xl font-sans font-bold text-slate-800 dark:text-slate-100 leading-none mt-1">{t('habits.doWhatYouLove', 'Do what you love')}</h2>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm rounded-2xl p-4 mb-6">
        <h3 className="font-bold text-slate-800 dark:text-slate-100 mb-1.5">{t('habits.joyBiochemistry', 'Joy is biochemistry.')}</h3>
        <p className="text-xs text-slate-550 dark:text-slate-400 leading-relaxed">
          {t('habits.joyDesc', 'Thirty minutes of something you love shifts you into the calm, repair-friendly state.')}
        </p>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm rounded-3xl p-5 mb-8">
        <span className="text-[10px] font-bold text-slate-400 tracking-widest uppercase block mb-3">{t('habits.yourJoyThisWeek', 'Your joy this week')}</span>
        
        <input 
          type="text" 
          placeholder={t('habits.joyPlaceholder', 'Painting, gardening, music, cooking...')}
          value={joy}
          onChange={(e) => setJoy(e.target.value)}
          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 mb-3 text-sm text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-950/30"
        />
        <p className="text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold mb-6 pl-1 leading-normal">
          {t('habits.joyNudgeQuote', 'Do you like singing? Do it! Do you like painting? Splash some colour on the paper!')}
        </p>

        <span className="text-[10px] font-bold text-slate-400 tracking-widest uppercase block mb-4">{t('habits.give30MinToday', 'Did you give it 30 minutes today?')}</span>
        
        <div className="grid grid-cols-2 gap-3">
          <button 
            onClick={() => handleLog(true)}
            disabled={loading}
            className={`py-3.5 rounded-xl font-bold transition-all shadow-sm disabled:opacity-50 cursor-pointer ${didDoJoy === true ? 'bg-indigo-500 text-white' : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-indigo-300'}`}
          >
            {t('habits.yesExclamation', 'Yes!')}
          </button>
          <button 
            onClick={() => handleLog(false)}
            disabled={loading}
            className={`py-3.5 rounded-xl font-bold transition-all shadow-sm disabled:opacity-50 cursor-pointer ${didDoJoy === false ? 'bg-slate-250 dark:bg-slate-800 text-slate-800 dark:text-slate-200' : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-850'}`}
          >
            {t('habits.notToday', 'Not today')}
          </button>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-3">
          <span className="text-[10px] font-bold text-slate-400 tracking-widest uppercase block">
            {historyFilter === '365' ? t('habits.recent365', 'Joy History (1 Year)') : historyFilter === '30' ? t('habits.recent30', 'Joy History (30 Days)') : t('habits.recent', 'Joy History (7 Days)')}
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
            <p className="text-xs text-slate-400 dark:text-slate-500">{t('habits.noDaysLogged', 'No days logged yet')}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {history.map((h) => (
              <div key={h.id || (h as any)._id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm rounded-xl p-3 flex justify-between items-center">
                <div>
                  <span className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
                    {h.value.done ? '🎉' : '😔'} {h.value.done ? (h.value.joyActivity || t('habits.myJoy', 'My joy')) : t('habits.missed', 'Missed')}
                  </span>
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    {new Date(h.timestamp || (h as any).createdAt).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' })} · {new Date(h.timestamp || (h as any).createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                {h.value.done ? (
                  <Check className="h-4 w-4 text-indigo-500" />
                ) : (
                  <Minus className="h-4 w-4 text-slate-300" />
                )}
                <button onClick={() => handleDelete(h.id || (h as any)._id)} className="ml-3 p-1.5 hover:bg-rose-50 text-slate-300 hover:text-rose-500 rounded-lg transition-colors cursor-pointer"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
        )}
      </div>

      {showPromptModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-sm w-full shadow-2xl animate-scale-in">
            <h3 className="text-base font-bold text-slate-800 dark:text-slate-105 mb-2">{t('habits.whatDidYouDoJoy', 'What did you do for joy today?')}</h3>
            <p className="text-xs text-slate-500 mb-4 leading-normal">{t('habits.whatDidYouDoJoyDesc', 'Please mention the activity you did for at least 30 minutes today.')}</p>
            <input 
              type="text" 
              placeholder={t('habits.joyPlaceholderModal', 'Painting, singing, walking...')}
              value={promptActivityValue}
              onChange={(e) => setPromptActivityValue(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 mb-5 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
              autoFocus
            />
            <div className="flex gap-3 justify-end">
              <button 
                onClick={() => setShowPromptModal(false)}
                className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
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
                    await HabitsService.logHabit(apiUrl, token, 'Joy', { joyActivity: promptActivityValue.trim(), done: true, isCompleted: true, score: 1 });
                    await loadHistory();
                  } catch (err) {
                    console.error('Failed to log joy', err);
                    alert(t('common.saveFailed', 'Could not save. Please check your connection and try again.'));
                  } finally {
                    setLoading(false);
                  }
                }}
                disabled={!promptActivityValue.trim() || loading}
                className="px-4 py-2 bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-bold rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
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
