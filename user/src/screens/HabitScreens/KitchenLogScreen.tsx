import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, ShieldAlert, Award, ShoppingBag, Utensils, RotateCcw, Calendar, CheckCircle2, Clock, Trash2, Leaf } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { HabitsService } from '../../services/habitsService';

interface KitchenLogScreenProps {
  onBack: () => void;
  onNavigateToShop?: (query: string) => void;
  initialFilter?: '7' | '30' | '365';
}

export const KitchenLogScreen: React.FC<KitchenLogScreenProps> = ({ onBack, onNavigateToShop, initialFilter }) => {
  const { user, token, apiUrl } = useAuth();
  const { t } = useLanguage();
  const { showToast } = useToast();
  
  // 5 Audit Questions
  const [kitchenQ1, setKitchenQ1] = useState<boolean | null>(null); // Non-stick with scratches/PTFE (true = Yes Risk -1, false = No Safe 0)
  const [kitchenQ2, setKitchenQ2] = useState<boolean | null>(null); // Store/microwave hot food in plastic (true = Yes Risk -1, false = No Safe 0)
  const [kitchenQ3, setKitchenQ3] = useState<boolean | null>(null); // Plastic cutting boards or synthetic utensils (true = Yes Risk -1, false = No Safe 0)
  const [kitchenQ4, setKitchenQ4] = useState<boolean | null>(null); // High-temp cooked meat / deeply browned/fried (true = Yes Risk -1, false = No Safe 0)
  const [kitchenQ5, setKitchenQ5] = useState<boolean | null>(null); // Smoked or salted fish (high nitrosamines) (true = Yes Risk -1, false = No Safe 0)

  const [loading, setLoading] = useState(false);
  const [todayLogId, setTodayLogId] = useState<string | null>(null);
  const [historyFilter, setHistoryFilter] = useState<'7' | '30' | '365'>(initialFilter || '7');
  const [historyLogs, setHistoryLogs] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const isLoadedRef = useRef(false);
  const isUserInteractingRef = useRef(false);

  useEffect(() => {
    if (initialFilter) {
      setHistoryFilter(initialFilter);
    }
  }, [initialFilter]);

  useEffect(() => {
    if (user?.id && token) {
      loadHistory();
      const days = historyFilter === '30' ? 30 : historyFilter === '365' ? 365 : 7;
      fetchHistoryList(days);
    }
  }, [user?.id, token, historyFilter]);

  const fetchHistoryList = async (days: number = historyFilter === '30' ? 30 : historyFilter === '365' ? 365 : 7) => {
    if (!user?.id || !token) return;
    setLoadingHistory(true);
    try {
      const logs = await HabitsService.getRecentHabits(apiUrl, token, 'Kitchen', days);
      const sorted = (logs || []).sort((a: any, b: any) => 
        new Date(b.timestamp || (b as any).createdAt).getTime() - new Date(a.timestamp || (a as any).createdAt).getTime()
      );
      setHistoryLogs(sorted);
    } catch (err) {
      console.error('Error fetching kitchen history:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleFilterChange = (filter: '7' | '30' | '365') => {
    setHistoryFilter(filter);
    fetchHistoryList(filter === '30' ? 30 : filter === '365' ? 365 : 7);
  };

  const loadHistory = async () => {
    if (!user?.id) return;
    try {
      const logs = await HabitsService.getRecentHabits(apiUrl, token, 'Kitchen', 7);
      const todayStr = new Date().toDateString();

      // Daily Reset: strictly only prefill if logged TODAY!
      const todayLog = logs.find(l => new Date(l.timestamp || (l as any).createdAt).toDateString() === todayStr);

      if (todayLog && todayLog.value && (todayLog.value.answers || todayLog.value)) {
        const answers = todayLog.value.answers || todayLog.value;
        setTodayLogId(todayLog.id || (todayLog as any)._id || null);
        setKitchenQ1(answers.kitchenQ1 ?? null);
        setKitchenQ2(answers.kitchenQ2 ?? null);
        setKitchenQ3(answers.kitchenQ3 ?? null);
        setKitchenQ4(answers.kitchenQ4 ?? null);
        setKitchenQ5(answers.kitchenQ5 ?? null);
      } else {
        // Fresh daily state for new day
        setTodayLogId(null);
        setKitchenQ1(null);
        setKitchenQ2(null);
        setKitchenQ3(null);
        setKitchenQ4(null);
        setKitchenQ5(null);
      }
    } catch (err) {
      console.error(err);
    } finally {
      isLoadedRef.current = true;
    }
  };

  const calculateScore = () => {
    if (kitchenQ1 === null && kitchenQ2 === null && kitchenQ3 === null && kitchenQ4 === null && kitchenQ5 === null) return null;
    let score = 0;
    if (kitchenQ1 === true) score -= 1;
    if (kitchenQ2 === true) score -= 1;
    if (kitchenQ3 === true) score -= 1;
    if (kitchenQ4 === true) score -= 1;
    if (kitchenQ5 === true) score -= 1;
    return score;
  };

  const kitchenScore = calculateScore();
  const hasAnyAnswer = kitchenQ1 !== null || kitchenQ2 !== null || kitchenQ3 !== null || kitchenQ4 !== null || kitchenQ5 !== null;

  // Auto-save ONLY when user actively changes answers (never during initial data load)
  useEffect(() => {
    if (!isLoadedRef.current || !isUserInteractingRef.current) {
      return;
    }
    if (hasAnyAnswer && user?.id && token) {
      HabitsService.logHabit(apiUrl, token, 'Kitchen', {
        score: kitchenScore,
        answers: {
          kitchenQ1,
          kitchenQ2,
          kitchenQ3,
          kitchenQ4,
          kitchenQ5
        }
      })
        .then(() => fetchHistoryList(Number(historyFilter)))
        .catch(err => console.error('Kitchen habit auto-save error', err));
    }
  }, [kitchenQ1, kitchenQ2, kitchenQ3, kitchenQ4, kitchenQ5, kitchenScore, hasAnyAnswer, apiUrl, token, user?.id]);

  const handleAnswerQ1 = (val: boolean) => {
    isUserInteractingRef.current = true;
    setKitchenQ1(val);
  };

  const handleAnswerQ2 = (val: boolean) => {
    isUserInteractingRef.current = true;
    setKitchenQ2(val);
  };

  const handleAnswerQ3 = (val: boolean) => {
    isUserInteractingRef.current = true;
    setKitchenQ3(val);
  };

  const handleAnswerQ4 = (val: boolean) => {
    isUserInteractingRef.current = true;
    setKitchenQ4(val);
  };

  const handleAnswerQ5 = (val: boolean) => {
    isUserInteractingRef.current = true;
    setKitchenQ5(val);
  };

  const handleResetLog = async () => {
    isUserInteractingRef.current = false;
    setKitchenQ1(null);
    setKitchenQ2(null);
    setKitchenQ3(null);
    setKitchenQ4(null);
    setKitchenQ5(null);
    setLoading(true);
    try {
      if (todayLogId && token) {
        await HabitsService.deleteHabit(apiUrl, token, todayLogId);
        setTodayLogId(null);
      }
      // Also ensure any other kitchen log logged today is cleared
      if (token) {
        const logs = await HabitsService.getRecentHabits(apiUrl, token, 'all', 2);
        const todayStr = new Date().toDateString();
        const todayKitchenLogs = logs.filter(l => 
          (l.type?.toUpperCase().includes('KITCHEN')) &&
          new Date(l.timestamp || (l as any).createdAt).toDateString() === todayStr
        );
        for (const log of todayKitchenLogs) {
          const id = log.id || (log as any)._id;
          if (id) {
            await HabitsService.deleteHabit(apiUrl, token, id);
          }
        }
      }
    } catch (err) {
      console.error('Failed to reset kitchen habit', err);
    } finally {
      setLoading(false);
      fetchHistoryList(Number(historyFilter));
    }
  };

  const handleDeleteLog = async (id: string) => {
    if (!token) return;
    try {
      await HabitsService.deleteHabit(apiUrl, token, id);
      showToast(t('habits.habitDeleted', 'Log deleted'), 'info');
      await fetchHistoryList(Number(historyFilter));
      await loadHistory();
    } catch (err) {
      console.error('Failed to delete kitchen log', err);
      showToast(t('habits.habitDeleteFailed', 'Failed to delete log'), 'error');
    }
  };

  const handleSaveLogs = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      await HabitsService.logHabit(apiUrl, token, 'Kitchen', {
        score: kitchenScore,
        answers: {
          kitchenQ1,
          kitchenQ2,
          kitchenQ3,
          kitchenQ4,
          kitchenQ5
        }
      });
      onBack();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div 
      className="min-h-screen bg-slate-50 dark:bg-slate-950 px-4 max-w-2xl mx-auto space-y-4 animate-in fade-in duration-300 pb-24 font-sans antialiased text-slate-800 dark:text-slate-100"
    >
      {/* HEADER */}
      <div
        className="sticky top-0 z-20 -mx-4 px-4 pb-3 bg-white dark:bg-slate-900 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3 sub-page-internal-header"
        style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button 
            onClick={onBack}
            aria-label={t('common.back', 'Back')}
            className="h-10 w-10 shrink-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50 leading-tight truncate">
              {t('kitchen.checkYourKitchen', 'Check Your Kitchen')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {t('kitchen.damageKitchenAudit', 'Damage · Kitchen Audit')}
            </p>
          </div>
        </div>

        {/* Daily Reset Button */}
        {(todayLogId || hasAnyAnswer) && (
          <button
            type="button"
            onClick={handleResetLog}
            disabled={loading}
            aria-label={t('kitchen.resetToday', 'Reset Today')}
            className="shrink-0 inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-semibold whitespace-nowrap text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer active:scale-95"
            title={t('resetAnswersToday')}
          >
            <RotateCcw className="w-4 h-4" />
            <span className="hidden xs:inline">{t('kitchen.resetToday', 'Reset Today')}</span>
          </button>
        )}
      </div>

      {/* Summary Tiles */}
      <div className="grid grid-cols-2 gap-3">
        <div className={`rounded-2xl p-3.5 border ${todayLogId || hasAnyAnswer ? 'bg-emerald-50/70 border-emerald-200/80 dark:bg-emerald-500/10 dark:border-emerald-500/25' : 'bg-white border-slate-200/70 dark:bg-slate-900 dark:border-slate-800'}`}>
          <p className={`text-xs font-medium ${todayLogId || hasAnyAnswer ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-500 dark:text-slate-400'}`}>{t('kitchen.todayStatus', 'Today')}</p>
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-50 mt-1.5 flex items-center gap-1.5">
            {todayLogId || hasAnyAnswer ? <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" /> : <Clock className="w-4 h-4 text-slate-400 shrink-0" />}
            <span className="truncate">{todayLogId || hasAnyAnswer ? t('environmental.loggedToday', 'Logged (Today)') : t('environmental.dailyCheckin', 'Daily Check-in')}</span>
          </p>
        </div>
        <div className={`rounded-2xl p-3.5 border ${kitchenScore === null ? 'bg-white border-slate-200/70 dark:bg-slate-900 dark:border-slate-800' : kitchenScore === 0 ? 'bg-emerald-50/70 border-emerald-200/80 dark:bg-emerald-500/10 dark:border-emerald-500/25' : 'bg-rose-50/70 border-rose-200/80 dark:bg-rose-500/10 dark:border-rose-500/25'}`}>
          <p className={`text-xs font-medium ${kitchenScore === null ? 'text-slate-500 dark:text-slate-400' : kitchenScore === 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}`}>{t('kitchen.riskScore', 'Risk score')}</p>
          <p className="text-2xl font-semibold text-slate-900 dark:text-slate-50 mt-0.5">
            {kitchenScore === null ? '—' : kitchenScore}
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 ml-1">/ -5</span>
          </p>
        </div>
      </div>

      <div className="space-y-4 bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-2xl p-4 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)]">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Utensils className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">{t('kitchen.kitchenSafetyQuestions', 'Kitchen Safety Questions')}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">{t('kitchen.kitchenSafetyDesc', 'Identify plastic water cans, synthetic non-stick cookware exposure, and plastic commodity storage.')}</p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">{t('environmental.microplasticsExposure', 'Microplastics & Utensils Audit')}</p>
          </div>
        </div>

        {/* Status Score Banner */}
        {hasAnyAnswer && (
          <div>
            {kitchenScore === 0 ? (
              <div className="bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 text-emerald-800 dark:text-emerald-300 text-xs p-3.5 rounded-xl font-medium flex items-center gap-2.5">
                <Award className="h-5 w-5 shrink-0 text-emerald-500" />
                <span>{t('kitchenSafePlasticFree', 'Safe! Your kitchen is low in plastic exposure.')}</span>
              </div>
            ) : (
              <div className="bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/25 text-rose-800 dark:text-rose-300 text-xs p-3.5 rounded-xl font-normal leading-relaxed flex items-start gap-2.5">
                <ShieldAlert className="h-5 w-5 shrink-0 text-rose-500" />
                <span>
                  <strong className="font-semibold">{t('kitchen.riskFlagged', 'Risk Flagged')} ({kitchenScore}):</strong>{' '}
                  {kitchenQ4 === true || kitchenQ5 === true
                    ? t('kitchen.riskExtendedDesc', 'Using scratched non-stick cookware, microwaving hot food in plastic, eating high-temp charred foods, or consuming smoked/salted fish increases toxic chemical exposures.')
                    : t('kitchen.riskDescription', 'Using scratched non-stick cookware, microwaving hot food in plastic, or using synthetic utensils releases microplastics and toxic chemicals.')}
                </span>
              </div>
            )}
          </div>
        )}

        <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
          {/* Question 1 */}
          <div className="py-4">
            <p className="sr-only">{t('kitchen.question1', 'Question 1')}</p>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 leading-relaxed mb-3">
              1. {t('kitchen.q1Text', 'Do you use non-stick cookware with scratches or PTFE coatings?')}
            </p>
            <div className="flex gap-2">
              <button 
                type="button"
                onClick={() => handleAnswerQ1(true)}
                className={`flex-1 h-10 px-3 rounded-full font-semibold text-xs whitespace-nowrap transition-all border cursor-pointer ${kitchenQ1 === true ? 'bg-rose-500 border-rose-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
              >
                {t('common.yesRiskMinus1', 'Yes (Risk -1)')}
              </button>
              <button 
                type="button"
                onClick={() => handleAnswerQ1(false)}
                className={`flex-1 h-10 px-3 rounded-full font-semibold text-xs whitespace-nowrap transition-all border cursor-pointer ${kitchenQ1 === false ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
              >
                {t('common.noSafeZero', 'No (Safe 0)')}
              </button>
            </div>
          </div>

          {/* Question 2 */}
          <div className="py-4">
            <p className="sr-only">{t('kitchen.question2', 'Question 2')}</p>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 leading-relaxed mb-3">
              2. {t('kitchen.q2Text', 'Do you store or microwave hot food in plastic containers?')}
            </p>
            <div className="flex gap-2">
              <button 
                type="button"
                onClick={() => handleAnswerQ2(true)}
                className={`flex-1 h-10 px-3 rounded-full font-semibold text-xs whitespace-nowrap transition-all border cursor-pointer ${kitchenQ2 === true ? 'bg-rose-500 border-rose-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
              >
                {t('common.yesRiskMinus1', 'Yes (Risk -1)')}
              </button>
              <button 
                type="button"
                onClick={() => handleAnswerQ2(false)}
                className={`flex-1 h-10 px-3 rounded-full font-semibold text-xs whitespace-nowrap transition-all border cursor-pointer ${kitchenQ2 === false ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
              >
                {t('common.noSafeZero', 'No (Safe 0)')}
              </button>
            </div>
          </div>

          {/* Question 3 */}
          <div className="py-4">
            <p className="sr-only">{t('kitchen.question3', 'Question 3')}</p>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 leading-relaxed mb-3">
              3. {t('kitchen.q3Text', 'Do you use plastic cutting boards or synthetic cooking utensils?')}
            </p>
            <div className="flex gap-2">
              <button 
                type="button"
                onClick={() => handleAnswerQ3(true)}
                className={`flex-1 h-10 px-3 rounded-full font-semibold text-xs whitespace-nowrap transition-all border cursor-pointer ${kitchenQ3 === true ? 'bg-rose-500 border-rose-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
              >
                {t('common.yesRiskMinus1', 'Yes (Risk -1)')}
              </button>
              <button 
                type="button"
                onClick={() => handleAnswerQ3(false)}
                className={`flex-1 h-10 px-3 rounded-full font-semibold text-xs whitespace-nowrap transition-all border cursor-pointer ${kitchenQ3 === false ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
              >
                {t('common.noSafeZero', 'No (Safe 0)')}
              </button>
            </div>
          </div>

          {/* Question 4 */}
          <div className="py-4">
            <p className="sr-only">{t('kitchen.question4', 'Question 4')}</p>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 leading-relaxed mb-3">
              4. {t('kitchen.q4Text', 'Did you eat high temperature cooked meat (pan frying or grilling) or heavily browned foods like darkly toasted bread, deep brown/black deeply fried vegetables or chips?')}
            </p>
            <div className="flex gap-2">
              <button 
                type="button"
                onClick={() => handleAnswerQ4(true)}
                className={`flex-1 h-10 px-3 rounded-full font-semibold text-xs whitespace-nowrap transition-all border cursor-pointer ${kitchenQ4 === true ? 'bg-rose-500 border-rose-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
              >
                {t('common.yesRiskMinus1', 'Yes (Risk -1)')}
              </button>
              <button 
                type="button"
                onClick={() => handleAnswerQ4(false)}
                className={`flex-1 h-10 px-3 rounded-full font-semibold text-xs whitespace-nowrap transition-all border cursor-pointer ${kitchenQ4 === false ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
              >
                {t('common.noSafeZero', 'No (Safe 0)')}
              </button>
            </div>
          </div>

          {/* Question 5 */}
          <div className="py-4">
            <p className="sr-only">{t('kitchen.question5', 'Question 5')}</p>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 leading-relaxed mb-3">
              5. {t('kitchen.q5Text', 'Did you cook or consume smoked or salted fish (high nitrosamines)?')}
            </p>
            <div className="flex gap-2">
              <button 
                type="button"
                onClick={() => handleAnswerQ5(true)}
                className={`flex-1 h-10 px-3 rounded-full font-semibold text-xs whitespace-nowrap transition-all border cursor-pointer ${kitchenQ5 === true ? 'bg-rose-500 border-rose-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
              >
                {t('common.yesRiskMinus1', 'Yes (Risk -1)')}
              </button>
              <button 
                type="button"
                onClick={() => handleAnswerQ5(false)}
                className={`flex-1 h-10 px-3 rounded-full font-semibold text-xs whitespace-nowrap transition-all border cursor-pointer ${kitchenQ5 === false ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
              >
                {t('common.noSafeZero', 'No (Safe 0)')}
              </button>
            </div>
          </div>
        </div>

        {/* Natural Kitchen Guidelines Card */}
        <div className="bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 rounded-xl p-4 space-y-2.5">
          <h4 className="text-sm font-semibold text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
            <Leaf className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{t('kitchen.naturalGuidelines', '🍳 Natural Kitchen & Utensil Guidelines').replace('🍳', '').trim()}</span>
          </h4>
          <ul className="text-xs text-emerald-800 dark:text-emerald-300 space-y-2 list-disc pl-4 leading-relaxed">
            <li><strong className="font-semibold">{t('castIronBrassTava')}</strong>: {t('castIronDesc')}</li>
            <li><strong className="font-semibold">{t('nonPlasticWaterStorage')}</strong>: {t('nonPlasticWaterDesc')}</li>
            <li><strong className="font-semibold">{t('glassStainlessJars')}</strong>: {t('glassStainlessDesc')}</li>
          </ul>
        </div>

        {hasAnyAnswer && (
          <div className="bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200/80 dark:border-blue-500/25 rounded-xl p-4 space-y-2 animate-in fade-in duration-200">
            <p className="text-xs text-blue-900 dark:text-blue-200 font-medium leading-relaxed">
              {t('kitchen.lookingForPlasticFree', 'Looking for plastic-free stainless steel or glass kitchen storage containers?')}
            </p>
            <button 
              type="button"
              onClick={() => onNavigateToShop?.('Safe kitchen')}
              className="inline-flex items-center gap-1.5 text-xs text-primary dark:text-blue-400 hover:underline font-semibold text-left cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4 shrink-0" />
              <span>{t('orderPlasticFreeKitchen')}</span>
            </button>
          </div>
        )}

        <button 
          type="button"
          onClick={handleSaveLogs}
          disabled={loading || !hasAnyAnswer}
          className={`w-full h-11 rounded-xl font-semibold text-sm whitespace-nowrap transition-all ${hasAnyAnswer ? 'bg-primary hover:bg-primary-dark text-white cursor-pointer active:scale-[0.98]' : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'}`}
        >
          {loading ? t('common.saving') : t('kitchen.saveKitchenLog', 'Save Kitchen Audit Log')}
        </button>
      </div>

      {/* Past History with 7D / 30D Filter */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-2xl p-4 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)]">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
            {historyFilter === '365' ? t('common.last1Year', '1-Year Kitchen History') : historyFilter === '30' ? t('common.last30Days', 'Last 30 Days History') : t('common.last7Days', 'Last 7 Days History')}
            </h3>
          </div>

          {/* 7D / 30D / 1Y Filter Pill Toggle */}
          <div className="inline-flex shrink-0 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => handleFilterChange('7')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                historyFilter === '7'
                  ? 'bg-white dark:bg-slate-700 text-primary dark:text-blue-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
              }`}
            >
              7D
            </button>
            <button
              type="button"
              onClick={() => handleFilterChange('30')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                historyFilter === '30'
                  ? 'bg-white dark:bg-slate-700 text-primary dark:text-blue-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
              }`}
            >
              30D
            </button>
            <button
              type="button"
              onClick={() => handleFilterChange('365')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                historyFilter === '365'
                  ? 'bg-white dark:bg-slate-700 text-primary dark:text-blue-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
              }`}
            >
              1Y
            </button>
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {loadingHistory ? (
            <div className="text-center py-8">
              <div className="w-6 h-6 border-2 border-slate-200 border-t-primary rounded-full animate-spin mx-auto mb-2" />
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('common.loading', 'Loading history...')}</p>
            </div>
          ) : historyLogs.length === 0 ? (
            <div className="text-center py-8">
              <Utensils className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {historyFilter === '7'
                  ? t('kitchen.noEntries7d', 'No kitchen audit entries logged in the last 7 days')
                  : t('kitchen.noEntries30d', 'No kitchen audit entries logged in the last 30 days')}
              </p>
            </div>
          ) : (
            historyLogs.map((h: any) => {
              const val = h.value;
              const ans = val?.answers || (typeof val === 'object' ? val : {});
              let logScore = typeof val?.score === 'number' ? val.score : null;
              if (logScore === null && (ans.kitchenQ1 !== undefined || ans.kitchenQ2 !== undefined || ans.kitchenQ3 !== undefined || ans.kitchenQ4 !== undefined || ans.kitchenQ5 !== undefined)) {
                let risks = 0;
                if (ans.kitchenQ1 === true) risks -= 1;
                if (ans.kitchenQ2 === true) risks -= 1;
                if (ans.kitchenQ3 === true) risks -= 1;
                if (ans.kitchenQ4 === true) risks -= 1;
                if (ans.kitchenQ5 === true) risks -= 1;
                logScore = risks;
              }
              const isSafe = logScore === 0;
              const isAi = h.source === 'chatbot' || val?.source === 'ai_mia';
              const logDate = new Date(h.timestamp || h.createdAt);

              return (
                <div 
                  key={h.id || h._id} 
                  className="py-3 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-slate-400" />
                        {logDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </span>
                      {isAi && (
                        <span className="text-[11px] whitespace-nowrap bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 font-medium px-2 py-0.5 rounded-full">
                          AI Log
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {isSafe ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full whitespace-nowrap text-[11px] font-medium bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                          {t('kitchenSafe', 'Safe (0)')}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full whitespace-nowrap text-[11px] font-medium bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300">
                          <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
                          {t('kitchenRisk', 'Risk Flagged')} ({logScore})
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteLog(h.id || h._id)}
                        className="h-8 w-8 flex items-center justify-center hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-500 rounded-lg transition-colors cursor-pointer"
                        title={t('common.delete', 'Delete log')}
                        aria-label={t('common.delete', 'Delete log')}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Summary of answers */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-x-3 gap-y-1 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 text-[11px]">
                    <div className="flex items-center justify-between sm:justify-start gap-1 text-slate-600 dark:text-slate-300">
                      <span className="text-slate-500 dark:text-slate-400">Non-stick:</span>
                      <span className={`font-semibold ${ans.kitchenQ1 === true ? 'text-rose-600 dark:text-rose-400' : ans.kitchenQ1 === false ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                        {ans.kitchenQ1 === true ? 'Risk (-1)' : ans.kitchenQ1 === false ? 'Safe (0)' : '—'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between sm:justify-start gap-1 text-slate-600 dark:text-slate-300">
                      <span className="text-slate-500 dark:text-slate-400">Plastics:</span>
                      <span className={`font-semibold ${ans.kitchenQ2 === true ? 'text-rose-600 dark:text-rose-400' : ans.kitchenQ2 === false ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                        {ans.kitchenQ2 === true ? 'Risk (-1)' : ans.kitchenQ2 === false ? 'Safe (0)' : '—'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between sm:justify-start gap-1 text-slate-600 dark:text-slate-300">
                      <span className="text-slate-500 dark:text-slate-400">Utensils:</span>
                      <span className={`font-semibold ${ans.kitchenQ3 === true ? 'text-rose-600 dark:text-rose-400' : ans.kitchenQ3 === false ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                        {ans.kitchenQ3 === true ? 'Risk (-1)' : ans.kitchenQ3 === false ? 'Safe (0)' : '—'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between sm:justify-start gap-1 text-slate-600 dark:text-slate-300">
                      <span className="text-slate-500 dark:text-slate-400">High-Temp:</span>
                      <span className={`font-semibold ${ans.kitchenQ4 === true ? 'text-rose-600 dark:text-rose-400' : ans.kitchenQ4 === false ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                        {ans.kitchenQ4 === true ? 'Risk (-1)' : ans.kitchenQ4 === false ? 'Safe (0)' : '—'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between sm:justify-start gap-1 text-slate-600 dark:text-slate-300">
                      <span className="text-slate-500 dark:text-slate-400">Smoked:</span>
                      <span className={`font-semibold ${ans.kitchenQ5 === true ? 'text-rose-600 dark:text-rose-400' : ans.kitchenQ5 === false ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                        {ans.kitchenQ5 === true ? 'Risk (-1)' : ans.kitchenQ5 === false ? 'Safe (0)' : '—'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
