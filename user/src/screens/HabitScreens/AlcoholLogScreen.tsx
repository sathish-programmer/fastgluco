import React, { useState, useEffect } from 'react';
import { ArrowLeft, Check, Minus, Plus, Wine, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { HabitsService, type HabitLog } from '../../services/habitsService';
import { ConsultationBanner } from '../../components/ConsultationBanner';

interface AlcoholLogScreenProps {
  onBack: () => void;
  onBookAppointment?: (reason: string) => void;
  initialFilter?: '7' | '30' | '365';
}

export const AlcoholLogScreen: React.FC<AlcoholLogScreenProps> = ({ onBack, onBookAppointment, initialFilter = '7' }) => {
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

  const [drinks, setDrinks] = useState<number>(0);
  const [history, setHistory] = useState<HabitLog[]>([]);
  const [historyFilter, setHistoryFilter] = useState<'7' | '30' | '365'>(initialFilter || '7');
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialFilter) {
      setHistoryFilter(initialFilter);
    }
  }, [initialFilter]);

  useEffect(() => {
    if (user?.id) loadHistory(Number(historyFilter));
  }, [user, historyFilter]);

  const loadHistory = async (days = Number(historyFilter)) => {
    if (!user?.id) return;
    try {
      setLoadingHistory(true);
      const logs = await HabitsService.getRecentHabits(apiUrl, token, 'Alcohol', days);
      setHistory(logs);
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

  const handleLog = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      await HabitsService.logHabit(apiUrl, token, 'Alcohol', { drinks });
      await loadHistory();
    } catch (err) {
      console.error('Failed to log alcohol', err);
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
          <h2 className="truncate text-base font-semibold leading-tight text-slate-900 dark:text-slate-100">{t('habits.trackAndTaper', 'Track and taper')}</h2>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">{t('habits.alcoholHeader', 'Damage · Alcohol')}</p>
        </div>
      </div>

      <div className="mb-4 flex items-start gap-3 rounded-2xl border border-rose-200/80 bg-rose-50/70 p-4 dark:border-rose-500/25 dark:bg-rose-500/10">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
          <Wine className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-rose-700 dark:text-rose-300">{t('habits.ethanolDisrupts', 'Ethanol disrupts repair.')}</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {t('habits.ethanolDesc', 'Alcohol is metabolized into acetaldehyde, a known carcinogen that damages DNA and prevents cells from repairing themselves.')}
          </p>
        </div>
      </div>

      <div className="mb-4 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-4 text-base font-semibold text-slate-900 dark:text-slate-100">{t('habits.drinksToday', 'Drinks today')}</h3>

        <div className="mb-5 flex items-center justify-between">
          <button
            onClick={() => setDrinks(Math.max(0, drinks - 1))}
            aria-label={t('habits.decrease', 'Decrease')}
            className="flex h-12 w-12 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition-all hover:bg-slate-50 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            <Minus className="h-5 w-5" />
          </button>
          <div className="text-center">
            <span className="text-[28px] font-semibold leading-none text-rose-600 dark:text-rose-400">{drinks}</span>
            <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">{t('habits.drinks', 'Drinks')}</span>
          </div>
          <button
            onClick={() => setDrinks(drinks + 1)}
            aria-label={t('habits.increase', 'Increase')}
            className="flex h-12 w-12 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition-all hover:bg-slate-50 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>

        <button
          onClick={handleLog}
          disabled={loading}
          className="h-11 w-full whitespace-nowrap rounded-xl bg-primary font-semibold text-white transition-colors hover:bg-primary-dark disabled:opacity-50 cursor-pointer"
        >
          {loading ? t('habits.saving', 'Saving...') : t('habits.logAlcohol', 'Log drinks')}
        </button>
      </div>

      <div className="mb-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="min-w-0 truncate text-base font-semibold text-slate-900 dark:text-slate-100">
            {historyFilter === '365' ? t('habits.oneYearTrend', '1-Year Trend') : historyFilter === '30' ? t('habits.thirtyDayTrend', '30-Day Trend') : t('habits.sevenDayTrend', '7-Day Trend')}
          </h3>
          <div className="inline-flex shrink-0 rounded-full bg-slate-100 p-0.5 dark:bg-slate-800">
            <button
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
                <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${h.value.drinks === 0 ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400' : 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400'}`}>
                  {h.value.drinks === 0 ? <Check className="h-4 w-4" /> : <Wine className="h-4 w-4" />}
                </div>
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-slate-800 dark:text-slate-200">
                    {h.value.drinks === 0 ? t('habits.zeroDrinksClean', '0 drinks (Clean day)') : t('habits.drinksCount', { count: h.value.drinks }, `${h.value.drinks} drinks`)}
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

      {history.some(h => h.value.drinks > 0) && (
        <ConsultationBanner
          sourceModule="Alcohol"
          reason="Alcohol De-addiction Consultation"
          triggerCondition="Logged > 0 drinks"
          riskLevel="High"
          recommendedSpecialty="Hepatologist/De-addiction Specialist"
          title={t('habits.alcoholConsultTitle', 'De-addiction Support')}
          description={t('habits.alcoholConsultDesc', 'Regular alcohol consumption affects cellular repair and liver health. We provide confidential support to help you reduce intake.')}
          colorTheme="rose"
          onBookAppointment={onBookAppointment!}
        />
      )}
    </div>
  );
};
