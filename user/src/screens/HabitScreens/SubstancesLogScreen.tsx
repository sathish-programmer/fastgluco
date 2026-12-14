import React, { useState, useEffect } from 'react';
import { ArrowLeft, Trash2, Check, ShieldCheck, Phone, AlertTriangle, HeartHandshake } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { HabitsService, type HabitLog } from '../../services/habitsService';
import { apiFetch } from '../../utils/apiFetch';
 
interface SubstancesLogScreenProps {
  onBack: () => void;
  initialFilter?: '7' | '30' | '365';
}
 
export const SubstancesLogScreen: React.FC<SubstancesLogScreenProps> = ({ onBack, initialFilter = '7' }) => {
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

  const [loading, setLoading] = useState(false);
  const [showSupportPopup, setShowSupportPopup] = useState<boolean>(false);
  const [deaddictionNumber, setDeaddictionNumber] = useState<string>('1800-11-0031');
  const [history, setHistory] = useState<HabitLog[]>([]);
  const [historyFilter, setHistoryFilter] = useState<'7' | '30' | '365'>(initialFilter || '7');
  const [loadingHistory, setLoadingHistory] = useState(true);

  useEffect(() => {
    if (initialFilter) {
      setHistoryFilter(initialFilter);
    }
  }, [initialFilter]);

  useEffect(() => {
    const fetchHelpline = async () => {
      try {
        const res = await apiFetch(`${apiUrl}/patient/deaddiction-number`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          if (data.number) setDeaddictionNumber(data.number);
        }
      } catch (err) {
        console.error('Failed to fetch deaddiction helpline number', err);
      }
    };
    if (user?.id) fetchHelpline();
  }, [user, apiUrl, token]);

  useEffect(() => {
    if (user?.id) loadHistory(Number(historyFilter));
  }, [user, historyFilter]);

  const loadHistory = async (days = Number(historyFilter)) => {
    if (!user?.id) return;
    try {
      setLoadingHistory(true);
      const logs = await HabitsService.getRecentHabits(apiUrl, token, 'Substances', days);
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

  const handleLog = async (used: boolean) => {
    if (!user?.id) return;
    setLoading(true);
    try {
      await HabitsService.logHabit(apiUrl, token, 'Substances', { used });
      await loadHistory();
      if (used) {
        setShowSupportPopup(true);
      }
    } catch (err) {
      console.error('Failed to log substances', err);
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
          disabled={loading}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold leading-tight text-slate-900 dark:text-slate-100">{t('noJudgmentHere', 'No judgment here')}</h2>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">{t('substancesHeader', 'Damage · Substances')}</p>
        </div>
      </div>

      <div className="mb-4 flex items-start gap-3 rounded-2xl border border-rose-200/80 bg-rose-50/70 p-4 dark:border-rose-500/25 dark:bg-rose-500/10">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-rose-700 dark:text-rose-300">{t('privateConfidential', 'Private & confidential')}</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {t('substancesPrivacyDesc', 'This helps us point you to the right support. Nothing leaves your device without your consent.')}
          </p>
        </div>
      </div>

      <div className="mb-4 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-4 text-base font-semibold leading-snug text-slate-900 dark:text-slate-100">
          {t('substancesQuestion', 'Used any recreational or non-prescribed substances recently?')}
        </h3>
        
        <div className="grid grid-cols-2 gap-3">
          <button 
            onClick={() => handleLog(true)}
            disabled={loading}
            className="h-11 min-w-0 truncate whitespace-nowrap rounded-full border border-rose-200 bg-rose-50 px-4 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
          >
            {t('common.yes', 'Yes')}
          </button>
          <button 
            onClick={() => handleLog(false)}
            disabled={loading}
            className="h-11 min-w-0 truncate whitespace-nowrap rounded-full border border-emerald-200 bg-emerald-50 px-4 text-sm font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
          >
            {t('common.no', 'No')}
          </button>
        </div>

        {/* Deaddiction Support Helpline Card */}
        <div className="mt-4 flex items-start gap-3 rounded-xl border border-cyan-200/80 bg-cyan-50/70 p-3 dark:border-cyan-500/25 dark:bg-cyan-500/10">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-400">
            <Phone className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t('deaddictionHelpline', 'National Tele-Mental Health & De-addiction Helpline')}</h4>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {t('needHelpSupport', 'Need free, confidential de-addiction support?')}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold tabular-nums text-cyan-700 dark:bg-slate-900 dark:text-cyan-300">
                {deaddictionNumber}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {t('callNationalHelpline', 'Toll-Free, 24/7 Helpline')}
              </span>
            </div>
            <a
              href={`tel:${deaddictionNumber.replace(/-/g, '')}`}
              className="mt-3 inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-dark"
            >
              <Phone className="h-4 w-4" />
              {t('common.call', 'Call Now')}
            </a>
          </div>
        </div>
      </div>

      {/* History */}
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
            {history.map((h) => {
              const used = h.value?.used === true;
              return (
                <div key={h.id || (h as any)._id} className="flex min-h-12 items-center gap-3 px-4 py-3">
                  <div className={used ? 'flex h-8 w-8 rounded-lg shrink-0 items-center justify-center bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400' : 'flex h-8 w-8 rounded-lg shrink-0 items-center justify-center bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'}>
                    {used ? <AlertTriangle className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-slate-800 dark:text-slate-200">
                      {used ? t('substancesUsed', 'Substance exposure logged') : t('substancesFree', 'Substance free')}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                      {new Date(h.timestamp).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' })} · {new Date(h.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <button onClick={() => handleDelete(h.id || (h as any)._id)} aria-label={t('common.delete', 'Delete')} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/10 cursor-pointer">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* DEADDICTION HELPLINE POPUP */}
      {showSupportPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-200/70 bg-white p-5 text-center shadow-xl animate-in zoom-in duration-200 dark:border-slate-800 dark:bg-slate-900">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
              <HeartHandshake className="h-6 w-6" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{t('deaddictionHelpline', 'Deaddiction Support')}</h3>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {t('needHelpSupport', 'If you or a loved one needs guidance or confidential assistance, please reach out to a certified Deaddiction Specialist.')}
            </p>
            <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
              <span className="mb-1 text-xs font-medium text-slate-500 dark:text-slate-400">{t('callNationalHelpline', 'National Helpline')}</span>
              <span className="text-base font-semibold tabular-nums text-slate-900 dark:text-slate-100">{deaddictionNumber}</span>
              <span className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">Toll-Free · 24/7 Helpline</span>
            </div>
            <div className="flex flex-col gap-2 pt-1">
              <a 
                href={`tel:${deaddictionNumber.replace(/-/g, '')}`}
                className="flex h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-primary text-sm font-semibold text-white transition-colors hover:bg-primary-dark"
              >
                <Phone className="h-4 w-4" />
                {t('common.call', 'Call Helpline Now')}
              </a>
              <button 
                onClick={() => {
                  setShowSupportPopup(false);
                  onBack();
                }}
                className="h-10 w-full truncate whitespace-nowrap rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {t('common.close', 'Close & Go Back')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
