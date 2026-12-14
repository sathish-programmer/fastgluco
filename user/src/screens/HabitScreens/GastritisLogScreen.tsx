import React, { useState, useEffect } from 'react';
import { ArrowLeft, Flame, ShoppingBag, Trash2, AlertTriangle, FlaskConical, Leaf } from 'lucide-react';
import { ConsultationBanner } from '../../components/ConsultationBanner';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { HabitsService, type HabitLog } from '../../services/habitsService';

interface GastritisLogScreenProps {
  onBack: () => void;
  onBookAppointment?: (recommendationId: string) => void;
  onNavigateToShop?: (query: string) => void;
  initialFilter?: '7' | '30' | '365';
}

export const GastritisLogScreen: React.FC<GastritisLogScreenProps> = ({ onBack, onBookAppointment, onNavigateToShop, initialFilter }) => {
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

  const [gastritis, setGastritis] = useState<boolean | null>(null);
  const [showHpyPopup, setShowHpyPopup] = useState<boolean>(false);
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
    if (user?.id) loadHistory(Number(historyFilter));
  }, [user, historyFilter]);

  const loadHistory = async (days: number = Number(historyFilter)) => {
    if (!user?.id) return;
    try {
      setLoadingHistory(true);
      const logs = await HabitsService.getRecentHabits(apiUrl, token, 'Gastritis', days);
      setHistory(logs || []);
      if (logs && logs.length > 0) {
        const todayStr = new Date().toDateString();
        const todayLog = logs.find(l => new Date(l.timestamp || (l as any).createdAt).toDateString() === todayStr);
        if (todayLog?.value?.gastritis !== undefined) {
          setGastritis(todayLog.value.gastritis);
        }
      }
    } catch (err) {
      console.error('Failed to load gastritis history', err);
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
      console.error('Failed to delete gastritis log', err);
    }
  };

  const handleSelectGastritis = async (val: boolean) => {
    setGastritis(val);
    if (!user?.id) return;
    setLoading(true);
    try {
      await HabitsService.logHabit(apiUrl, token, 'Gastritis', { gastritis: val });
      await loadHistory();
    } catch (err) {
      console.error('Failed to log gastritis log', err);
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
          <h2 className="truncate text-base font-semibold leading-tight text-slate-900 dark:text-slate-100">{t('gastritis.gutHealthTracker', 'Gut Health Tracker')}</h2>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">{t('gastritis.damageBreadcrumb', 'Damage · Gastritis')}</p>
        </div>
      </div>

      <div className="mb-4 flex items-start gap-3 rounded-2xl border border-orange-200/80 bg-orange-50/70 p-4 dark:border-orange-500/25 dark:bg-orange-500/10">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-orange-600 dark:bg-orange-500/15 dark:text-orange-400">
          <Flame className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-orange-700 dark:text-orange-300">{t('gastritis.trackAcidity', 'Track Acidity')}</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {t('gastritis.trackAcidityDesc', 'Frequent gastritis or acidity can be a sign of underlying issues like H. Pylori, which increases the risk of stomach ulcers and cancer.')}
          </p>
        </div>
      </div>

      <div className="mb-4 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {t('gastritis.assessment', 'Assessment')}
        </h3>
        <p className="mb-4 mt-0.5 text-sm text-slate-600 dark:text-slate-400">
          {t('gastritis.doYouFeelAcidityOften', 'Do you feel gastritis or acidity often?')}
        </p>
        <div className="grid grid-cols-2 gap-3">
          <button 
            onClick={() => handleSelectGastritis(true)}
            disabled={loading}
            className={`h-11 min-w-0 truncate whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer ${gastritis === true ? 'border-orange-500 bg-orange-500 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'}`}
          >
            {t('common.yes', 'Yes')}
          </button>
          <button 
            onClick={() => handleSelectGastritis(false)}
            disabled={loading}
            className={`h-11 min-w-0 truncate whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer ${gastritis === false ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'}`}
          >
            {t('common.no', 'No')}
          </button>
        </div>

        {gastritis === true && (
          <div className="mt-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
            <div className="mb-3 flex items-start gap-3 rounded-xl border border-orange-200/80 bg-orange-50/70 p-3 dark:border-orange-500/25 dark:bg-orange-500/10">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-orange-600 dark:text-orange-400" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-orange-800 dark:text-orange-300">{t('gastritis.frequentRequiresEvaluation', 'Frequent gastritis requires evaluation.')}</p>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{t('gastritis.chooseOption', 'Please choose one of the following recommended options:')}</p>
              </div>
            </div>

            <div className="mb-3 rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-primary/50 dark:border-slate-700 dark:bg-slate-800/60">
              <div className="mb-3 flex items-start gap-3">
                <div className="flex h-10 w-10 rounded-xl shrink-0 items-center justify-center bg-cyan-50 text-cyan-600 dark:bg-cyan-500/10 dark:text-cyan-400">
                  <FlaskConical className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t('gastritis.option1HpyTest', 'Option 1: H. Pylori Test')}</h4>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {t('gastritis.option1Desc', 'Take an H. Pylori blood test at home. After the test results arrive, consult a gastric specialist.')}
                  </p>
                </div>
              </div>
              <button onClick={() => {
                setShowHpyPopup(true);
              }} className="inline-flex h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-dark">
                <ShoppingBag className="h-4 w-4 shrink-0" /> <span className="truncate">{t('gastritis.buyHpyTest', 'Buy H. Pylori Test')}</span>
              </button>
            </div>

            <ConsultationBanner
              sourceModule="Gastritis"
              reason="Gastric Specialist Consultation"
              triggerCondition="Has frequent gastritis"
              riskLevel="Medium"
              recommendedSpecialty="Gastroenterologist"
              title={t('directConsultation')}
              description={t('gastritis.consultDesc', 'Directly consult a gastric specialist for advice and diagnosis.')}
              colorTheme="amber"
              onBookAppointment={onBookAppointment!}
            />
          </div>
        )}

        {gastritis === false && (
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-3 animate-in fade-in duration-300 dark:border-emerald-500/25 dark:bg-emerald-500/10">
            <Leaf className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">{t('gastritis.thatsGreat', "That's great!")}</p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{t('gastritis.thatsGreatDesc', 'Maintain a healthy diet to keep your gut happy and inflammation low.')}</p>
            </div>
          </div>
        )}
      </div>

      {/* Gastritis History Section */}
      <div className="mb-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="min-w-0 truncate text-base font-semibold text-slate-900 dark:text-slate-100">
            {historyFilter === '365'
              ? t('gastritis.recentHistory365', 'Gut Health History (1 Year)')
              : historyFilter === '30'
              ? t('gastritis.recentHistory30', 'Gut Health History (30 Days)')
              : t('gastritis.recentHistory', 'Gut Health History (7 Days)')}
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
          <div className="rounded-2xl border border-slate-200/70 bg-white py-6 text-center dark:border-slate-800 dark:bg-slate-900">
            <div className="mx-auto mb-2 h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-primary" />
            <span className="text-xs text-slate-500 dark:text-slate-400">{t('common.loading', 'Loading history...')}</span>
          </div>
        ) : history.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/70 bg-white px-4 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            {t('gastritis.noHistoryYet', 'No gut health logs yet. Complete the check above!')}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {history.map((h) => {
              const hasGas = h.value?.gastritis === true;
              return (
                <div key={h.id || (h as any)._id} className="flex min-h-12 items-center gap-3 px-4 py-3">
                  <div className={hasGas ? 'flex h-8 w-8 rounded-lg shrink-0 items-center justify-center bg-orange-50 text-orange-600 dark:bg-orange-500/10 dark:text-orange-400' : 'flex h-8 w-8 rounded-lg shrink-0 items-center justify-center bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'}>
                    {hasGas ? <Flame className="h-4 w-4" /> : <Leaf className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-slate-800 dark:text-slate-200">
                      {hasGas ? t('gastritis.frequentAcidity', 'Frequent Gastritis / Acidity') : t('gastritis.noAcidity', 'No Gastritis')}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                      {new Date(h.timestamp || (h as any).createdAt).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric', year: 'numeric' })} · {new Date(h.timestamp || (h as any).createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  {hasGas ? (
                    <span className="shrink-0 whitespace-nowrap rounded-full bg-orange-50 px-2 py-0.5 text-[11px] font-medium text-orange-700 dark:bg-orange-500/10 dark:text-orange-300">
                      Risk -1
                    </span>
                  ) : (
                    <span className="shrink-0 whitespace-nowrap rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                      Safe 0
                    </span>
                  )}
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
              );
            })}
          </div>
        )}
      </div>

      {/* H. PYLORI TESTING & CONSULTATION POPUP */}
      {showHpyPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-200/70 bg-white p-5 text-center shadow-xl animate-in zoom-in duration-200 dark:border-slate-800 dark:bg-slate-900">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-primary dark:bg-blue-500/10 dark:text-blue-400">
              <ShoppingBag className="h-6 w-6" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{t('gastritis.advisoryTitle', 'Testing & Consultation Advisory')}</h3>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {t('gastritis.advisoryDesc', 'After complete testing, you must BOOK CONSULTATION if you have any results (like a positive test or persistent symptoms). We want to help guide you and inform you of the next steps.')}
            </p>
            <div className="flex flex-col gap-2 pt-1">
              <button 
                onClick={() => {
                  setShowHpyPopup(false);
                  if (onNavigateToShop) onNavigateToShop('H. Pylori');
                }}
                className="h-11 w-full truncate whitespace-nowrap rounded-xl bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-dark"
              >
                {t('gastritis.proceedToBuyTest', 'Proceed to Buy Test')}
              </button>
              {onBookAppointment && (
                <button 
                  onClick={() => {
                    setShowHpyPopup(false);
                    onBookAppointment('pending_H. Pylori Test Follow-up');
                  }}
                  className="h-10 w-full truncate whitespace-nowrap rounded-xl border border-blue-200 bg-blue-50 px-4 text-sm font-semibold text-primary transition-colors hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300"
                >
                  {t('gastritis.bookConsultationFirst', 'Book Consultation First')}
                </button>
              )}
              <button 
                onClick={() => setShowHpyPopup(false)}
                className="h-10 w-full truncate whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {t('common.cancel', 'Cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};;
