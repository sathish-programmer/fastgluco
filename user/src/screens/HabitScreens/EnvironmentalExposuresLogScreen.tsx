import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Info, ShieldAlert, Award, ShoppingBag, ExternalLink, RotateCcw, CheckCircle2, Clock, Calendar, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { HabitsService } from '../../services/habitsService';
import { ConsultationBanner } from '../../components/ConsultationBanner';
import { LiveAQIWidget } from '../../components/LiveAQIWidget';

interface EnvironmentalExposuresLogScreenProps {
  onBack: () => void;
  onBookAppointment?: (reason: string) => void;
  onNavigateToShop?: (query: string) => void;
  initialFilter?: '7' | '30' | '365';
}

// Drop unanswered (null/undefined) keys so the server-side same-day merge keeps earlier answers.
const withoutNulls = <T extends Record<string, unknown>>(obj: T): Partial<T> =>
  Object.fromEntries(Object.entries(obj).filter(([, v]) => v != null)) as Partial<T>;

export const EnvironmentalExposuresLogScreen: React.FC<EnvironmentalExposuresLogScreenProps> = ({ onBack, onBookAppointment, onNavigateToShop, initialFilter }) => {
  const { user, token, apiUrl } = useAuth();
  const { t } = useLanguage();
  const { showToast } = useToast();
  
  // Sub-screens: 'hub' | 'air' | 'water' | 'pesticides' | 'microplastics' | 'kitchen'
  const [currentView, setCurrentView] = useState<'hub' | 'air' | 'water' | 'pesticides' | 'microplastics' | 'kitchen'>('hub');
  
  // Answers state
  const [airQ1, setAirQ1] = useState<boolean | null>(null);
  const [airQ2, setAirQ2] = useState<boolean | null>(null);
  const [airQ3, setAirQ3] = useState<boolean | null>(null); // Passive smoking (true = Yes, false = No)
  const [waterQ1, setWaterQ1] = useState<boolean | null>(null); // true = Yes, false = No/Not sure
  const [pesticidesQ1, setPesticidesQ1] = useState<boolean | null>(null); // true = Yes, false = No
  const [microplasticsQ1, setMicroplasticsQ1] = useState<boolean | null>(null); // true = Yes, false = No

  // Kitchen audit answers state
  const [kitchenQ1, setKitchenQ1] = useState<boolean | null>(null); // Drinking water NOT stored in plastic can (true = Yes, false = No)
  const [kitchenQ2, setKitchenQ2] = useState<boolean | null>(null); // Utensils (Tava, pan) made of natural substances like iron, brass, aluminum (true = Yes, false = No)
  const [kitchenQ3, setKitchenQ3] = useState<boolean | null>(null); // Commodities stored preferably in non-plastic containers (true = Yes, false = No)
  const [kitchenQ4, setKitchenQ4] = useState<boolean | null>(null); // High-temp meat / fried foods (false = Safe 0, true = Risk -1)
  const [kitchenQ5, setKitchenQ5] = useState<boolean | null>(null); // Smoked / salted fish (false = Safe 0, true = Risk -1)

  const [showWaterInfo, setShowWaterInfo] = useState(true);
  const [showAirModal, setShowAirModal] = useState(false);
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
      const logs = await HabitsService.getRecentHabits(apiUrl, token, 'Environmental', days);
      // The server's 'Environmental' query also returns Kitchen and damage-habit records,
      // which use different answer meanings and have their own screens. Show only ours.
      const sorted = (logs || []).filter((l: any) => /^environmental$/i.test(String(l.type || ''))).sort((a: any, b: any) => 
        new Date(b.timestamp || (b as any).createdAt).getTime() - new Date(a.timestamp || (a as any).createdAt).getTime()
      );
      setHistoryLogs(sorted);
    } catch (err) {
      console.error('Error fetching environmental history:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleFilterChange = (filter: '7' | '30' | '365') => {
    setHistoryFilter(filter);
    fetchHistoryList(filter === '30' ? 30 : filter === '365' ? 365 : 7);
  };

  const handleDeleteLog = async (id: string) => {
    if (!token) return;
    try {
      await HabitsService.deleteHabit(apiUrl, token, id);
      showToast(t('habits.habitDeleted', 'Log deleted'), 'info');
      await fetchHistoryList(historyFilter === '30' ? 30 : historyFilter === '365' ? 365 : 7);
      await loadHistory();
    } catch (err) {
      console.error('Failed to delete environmental log', err);
      showToast(t('habits.habitDeleteFailed', 'Failed to delete log'), 'error');
    }
  };

  useEffect(() => {
    if ((airQ1 === true || airQ2 === true || airQ3 === true) && currentView === 'air' && isUserInteractingRef.current) {
      setShowAirModal(true);
    }
  }, [airQ1, airQ2, airQ3, currentView]);

  const loadHistory = async () => {
    if (!user?.id) return;
    try {
      const logs = await HabitsService.getRecentHabits(apiUrl, token, 'Environmental', 7);
      const todayStr = new Date().toDateString();
      // Daily Reset: strictly only prefill if logged TODAY!
      const todayLog = logs.find(l =>
        /^environmental$/i.test(String(l.type || '')) &&
        new Date(l.timestamp || (l as any).createdAt).toDateString() === todayStr
      );
      
      if (todayLog && todayLog.value && todayLog.value.answers) {
        setTodayLogId(todayLog.id || (todayLog as any)._id || null);
        const ans = todayLog.value.answers;
        setAirQ1(ans.airQ1 ?? null);
        setAirQ2(ans.airQ2 ?? null);
        setAirQ3(ans.airQ3 ?? null);
        setWaterQ1(ans.waterQ1 ?? null);
        setPesticidesQ1(ans.pesticidesQ1 ?? null);
        setMicroplasticsQ1(ans.microplasticsQ1 ?? null);
        setKitchenQ1(ans.kitchenQ1 ?? null);
        setKitchenQ2(ans.kitchenQ2 ?? null);
        setKitchenQ3(ans.kitchenQ3 ?? null);
        setKitchenQ4(ans.kitchenQ4 ?? null);
        setKitchenQ5(ans.kitchenQ5 ?? null);
      } else {
        // Daily reset: Nothing logged today yet!
        setTodayLogId(null);
        setAirQ1(null);
        setAirQ2(null);
        setAirQ3(null);
        setWaterQ1(null);
        setPesticidesQ1(null);
        setMicroplasticsQ1(null);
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

  // Scores calculation
  const getAirScore = () => {
    if (airQ1 === null && airQ2 === null && airQ3 === null) return null;
    let score = 0;
    if (airQ1 === true) score -= 1;
    if (airQ2 === true) score -= 1;
    if (airQ3 === true) score -= 1;
    return score;
  };

  const getWaterScore = () => {
    if (waterQ1 === null) return null;
    return waterQ1 === true ? 0 : -1; // Yes = 0, No/Not sure = -1
  };

  const getPesticidesScore = () => {
    if (pesticidesQ1 === null) return null;
    return pesticidesQ1 === true ? -1 : 0; // Yes = -1, No = 0
  };

  const getMicroplasticsScore = () => {
    if (microplasticsQ1 === null) return null;
    return microplasticsQ1 === true ? -1 : 0; // Yes = -1, No = 0
  };

  const getKitchenScore = () => {
    if (kitchenQ1 === null && kitchenQ2 === null && kitchenQ3 === null && kitchenQ4 === null && kitchenQ5 === null) return null;
    let score = 0;
    if (kitchenQ1 === false) score -= 1;
    if (kitchenQ2 === false) score -= 1;
    if (kitchenQ3 === false) score -= 1;
    if (kitchenQ4 === true) score -= 1;
    if (kitchenQ5 === true) score -= 1;
    return score;
  };

  // Calculate live overall score
  const airScore = getAirScore();
  const waterScore = getWaterScore();
  const pesticidesScore = getPesticidesScore();
  const microplasticsScore = getMicroplasticsScore();
  const kitchenScore = getKitchenScore();

  const hasAnyAnswer = airQ1 !== null || airQ2 !== null || airQ3 !== null || waterQ1 !== null || pesticidesQ1 !== null || microplasticsQ1 !== null || kitchenQ1 !== null || kitchenQ2 !== null || kitchenQ3 !== null || kitchenQ4 !== null || kitchenQ5 !== null;

  const getOverallScore = () => {
    let score = 0;
    if (airScore !== null) score += Math.max(-1, airScore);
    if (waterScore !== null) score += waterScore;
    if (pesticidesScore !== null) score += pesticidesScore;
    if (microplasticsScore !== null) score += microplasticsScore;
    if (kitchenScore !== null) score += Math.max(-1, kitchenScore);
    return Math.max(-4, score);
  };

  const overallScore = getOverallScore();

  // Auto-save to DB whenever answers change intentionally by user
  useEffect(() => {
    if (!isLoadedRef.current || !isUserInteractingRef.current) {
      return;
    }
    if (!(hasAnyAnswer && user?.id && token)) return;
    // Debounce: one save after the user stops tapping, instead of a POST per tap
    // (parallel first-of-day POSTs could create duplicate records or land out of order).
    const timer = setTimeout(() => {
      HabitsService.logHabit(apiUrl, token, 'Environmental', {
        score: overallScore,
        answers: withoutNulls({
          airQ1,
          airQ2,
          airQ3,
          waterQ1,
          pesticidesQ1,
          microplasticsQ1,
          kitchenQ1,
          kitchenQ2,
          kitchenQ3,
          kitchenQ4,
          kitchenQ5
        })
      })
        .then(() => fetchHistoryList(historyFilter === '30' ? 30 : historyFilter === '365' ? 365 : 7))
        .catch(err => {
          console.error('Environmental habit auto-save error', err);
          showToast(t('common.saveFailed', 'Could not save. Please check your connection and try again.'), 'error');
        });
    }, 500);
    return () => clearTimeout(timer);
  }, [airQ1, airQ2, airQ3, waterQ1, pesticidesQ1, microplasticsQ1, kitchenQ1, kitchenQ2, kitchenQ3, kitchenQ4, kitchenQ5, overallScore, hasAnyAnswer, apiUrl, token, user?.id, historyFilter]);

  const handleResetLog = async () => {
    isUserInteractingRef.current = false;
    setAirQ1(null);
    setAirQ2(null);
    setAirQ3(null);
    setWaterQ1(null);
    setPesticidesQ1(null);
    setMicroplasticsQ1(null);
    setKitchenQ1(null);
    setKitchenQ2(null);
    setKitchenQ3(null);
    setKitchenQ4(null);
    setKitchenQ5(null);
    if (todayLogId && token) {
      setLoading(true);
      try {
        await HabitsService.deleteHabit(apiUrl, token, todayLogId);
        setTodayLogId(null);
      } catch (err) {
        console.error('Failed to reset environmental habit', err);
      } finally {
        setLoading(false);
        fetchHistoryList(historyFilter === '30' ? 30 : historyFilter === '365' ? 365 : 7);
      }
    }
  };

  const handleAnswerAirQ1 = (val: boolean) => { isUserInteractingRef.current = true; setAirQ1(val); };
  const handleAnswerAirQ2 = (val: boolean) => { isUserInteractingRef.current = true; setAirQ2(val); };
  const handleAnswerAirQ3 = (val: boolean) => { isUserInteractingRef.current = true; setAirQ3(val); };
  const handleAnswerWaterQ1 = (val: boolean) => { isUserInteractingRef.current = true; setWaterQ1(val); };
  const handleAnswerPesticidesQ1 = (val: boolean) => { isUserInteractingRef.current = true; setPesticidesQ1(val); };
  const handleAnswerMicroplasticsQ1 = (val: boolean) => { isUserInteractingRef.current = true; setMicroplasticsQ1(val); };
  const handleAnswerKitchenQ1 = (val: boolean) => { isUserInteractingRef.current = true; setKitchenQ1(val); };
  const handleAnswerKitchenQ2 = (val: boolean) => { isUserInteractingRef.current = true; setKitchenQ2(val); };
  const handleAnswerKitchenQ3 = (val: boolean) => { isUserInteractingRef.current = true; setKitchenQ3(val); };
  const handleAnswerKitchenQ4 = (val: boolean) => { isUserInteractingRef.current = true; setKitchenQ4(val); };
  const handleAnswerKitchenQ5 = (val: boolean) => { isUserInteractingRef.current = true; setKitchenQ5(val); };

  const handleSaveLogs = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      await HabitsService.logHabit(apiUrl, token, 'Environmental', {
        score: overallScore,
        answers: withoutNulls({
          airQ1,
          airQ2,
          airQ3,
          waterQ1,
          pesticidesQ1,
          microplasticsQ1,
          kitchenQ1,
          kitchenQ2,
          kitchenQ3,
          kitchenQ4,
          kitchenQ5
        })
      });
      onBack(); // Go back to dashboard immediately to trigger re-fetch of logs
    } catch (err) {
      console.error(err);
      showToast(t('common.saveFailed', 'Could not save. Please check your connection and try again.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  // Category status badge helpers
  const getStatusBadge = (score: number | null, countFilled: boolean) => {
    if (!countFilled) return <span className="text-[10px] bg-slate-100 text-slate-400 font-bold px-2 py-0.5 rounded-full">{t('environmental.notLogged', 'Not Logged')}</span>;
    if (score === 0) return <span className="text-[10px] bg-emerald-50 text-emerald-600 font-bold px-2 py-0.5 rounded-full">{t('environmental.safe', 'Safe')}</span>;
    return <span className="text-[10px] bg-rose-50 text-rose-600 font-bold px-2 py-0.5 rounded-full">{t('environmental.risk', 'Risk')} ({score})</span>;
  };

  return (
    <div 
      className="pb-28 pt-4 px-4 sm:px-6 md:px-8 max-w-5xl mx-auto bg-slate-50 dark:bg-slate-950 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100"
      style={{ paddingTop: 'max(2rem, env(safe-area-inset-top))' }}
    >
      
      {/* HEADER */}
      <div className="flex items-center justify-between gap-4 mb-8 sub-page-internal-header px-1">
        <div className="flex items-center gap-3">
          <button 
            onClick={currentView === 'hub' ? onBack : () => setCurrentView('hub')}
            className="h-10 w-10 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm transition-all cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <span className="text-[10px] font-bold text-slate-400 tracking-[0.2em] uppercase">{t('environmental.damageBreadcrumb', 'Damage · Environment')}</span>
            <h2 className="text-2xl font-sans font-bold text-slate-800 dark:text-slate-50 leading-none mt-1">
              {currentView === 'hub' && t('environmental.environment', 'Environment')}
              {currentView === 'air' && t('environmental.airPollution', 'Air Pollution')}
              {currentView === 'water' && t('environmental.waterCarcinogens', 'Water Carcinogens')}
              {currentView === 'pesticides' && t('environmental.pesticideExposure', 'Pesticide Exposure')}
              {currentView === 'microplastics' && t('environmental.microplasticsExposure', 'Microplastics Exposure')}
            </h2>
          </div>
        </div>

        {/* Daily Status & Reset Button */}
        <div className="flex items-center gap-2">
          {hasAnyAnswer && (
            <button
              type="button"
              onClick={handleResetLog}
              disabled={loading}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-slate-200 dark:border-slate-700 transition-all cursor-pointer shadow-2xs active:scale-95"
              title={t('environmental.resetToday', 'Reset Today')}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden xs:inline">{t('environmental.resetToday', 'Reset Today')}</span>
            </button>
          )}
          <span className={`text-[10px] font-extrabold uppercase px-2 py-1 rounded-lg border ${todayLogId || hasAnyAnswer ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200/60 dark:border-emerald-800/50' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200/60 dark:border-slate-700/60'}`}>
            {todayLogId || hasAnyAnswer ? t('environmental.loggedToday', 'Logged (Today)') : t('environmental.dailyCheckin', 'Daily Check-in')}
          </span>
        </div>
      </div>

      {/* VIEW 1: HUB SCREEN */}
      {currentView === 'hub' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Live Score Ring Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl p-6 sm:p-8 shadow-sm flex flex-col sm:flex-row items-center gap-6 sm:gap-8">
            <div className="relative w-28 h-28 flex items-center justify-center shrink-0">
              <svg className="w-full h-full transform -rotate-90">
                <circle cx="56" cy="56" r="48" strokeWidth="8" stroke="#f1f5f9" className="dark:stroke-slate-800" fill="transparent" />
                <circle 
                  cx="56" cy="56" r="48" strokeWidth="8" 
                  stroke={overallScore === 0 ? '#10b981' : overallScore >= -2 ? '#f59e0b' : '#f43f5e'} 
                  fill="transparent" 
                  strokeDasharray={301.6}
                  strokeDashoffset={301.6 - (301.6 * (4 + (overallScore || 0))) / 4}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <span className="text-3xl font-black text-slate-800 dark:text-slate-100">{overallScore}</span>
                <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-widest">{t('environmental.score', 'Score')}</span>
              </div>
            </div>

            <div className="flex-1 text-center sm:text-left space-y-2">
              <h3 className="font-extrabold text-slate-850 dark:text-slate-100 text-sm">{t('environmental.exposureScore', 'Environmental Exposure Score')}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {t('environmental.exposureScoreDesc', 'Your score ranges from 0 (Safe) to -4 (High Exposure). Minimize daily environmental carcinogen exposure to reduce systemic DNA damage.')}
              </p>
              {hasAnyAnswer && (
                <div className="pt-2">
                  {overallScore === 0 && (
                    <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30 text-emerald-700 dark:text-emerald-400 text-xs p-4 rounded-2xl font-bold flex items-center gap-2.5">
                      <Award className="h-4 w-4 shrink-0" />
                      {t('environmental.safeFeedback', 'Excellent! You have very low exposure risks today. Keep following these best practices.')}
                    </div>
                  )}
                  {overallScore < 0 && overallScore >= -2 && (
                    <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/30 text-amber-700 dark:text-amber-400 text-xs p-4 rounded-2xl font-bold flex items-center gap-2.5">
                      <ShieldAlert className="h-4 w-4 shrink-0" />
                      {t('environmental.moderateFeedback', 'Moderate risk flagged. Take simple steps like carbon-filtering water and avoiding peak outdoor hours.')}
                    </div>
                  )}
                  {overallScore <= -3 && (
                    <div className="bg-rose-50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/30 text-rose-700 dark:text-rose-400 text-xs p-4 rounded-2xl font-bold">
                      <div className="flex items-center gap-2">
                        <ShieldAlert className="h-4 w-4 shrink-0" />
                        {t('environmental.highFeedback', 'High environmental risk. We suggest scheduling a preventative oncology checkup.')}
                      </div>
                      {onBookAppointment && (
                        <button 
                          onClick={() => onBookAppointment('Preventive Oncologist Consultation')}
                          className="mt-3 w-full bg-rose-600 hover:bg-rose-700 text-white font-bold text-[10px] uppercase py-2.5 px-4 rounded-xl shadow-sm transition-all"
                        >
                          {t('environmental.bookConsultation', 'Book Preventive Oncologist Consultation')}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Hub Option Tiles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Air Pollution */}
            <button 
              onClick={() => setCurrentView('air')}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl p-6 text-left flex justify-between items-center hover:border-indigo-300 dark:hover:border-indigo-700 transition-all shadow-sm group"
            >
              <div className="space-y-1.5">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block flex items-center gap-1.5">
                  01 · {t('environmental.outdoorAirTitle', 'Outdoor Air, Smoke & Fumes')}
                  <span className="text-[9px] bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded-md font-extrabold">{t('environmental.aqiTracked', 'AQI Tracked')}</span>
                </span>
                <span className="font-bold text-slate-800 dark:text-slate-200 text-base block group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">{t('environmental.airPassiveSmoke', 'Air Pollution & Passive Smoke')}</span>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium block">{t('environmental.airPassiveDesc', 'Live AQI widget, second-hand smoke & smog test')}</span>
              </div>
              {getStatusBadge(airScore, airQ1 !== null || airQ2 !== null || airQ3 !== null)}
            </button>

            {/* Water Pollution */}
            <button 
              onClick={() => setCurrentView('water')}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl p-6 text-left flex justify-between items-center hover:border-indigo-300 dark:hover:border-indigo-700 transition-all shadow-sm group"
            >
              <div className="space-y-1.5">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block flex items-center gap-1.5">
                  02 · {t('environmental.waterContaminants', 'Water Contaminants')}
                  <span className="text-[9px] bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 px-2 py-0.5 rounded-md font-extrabold">{t('environmental.carbonRo', 'Carbon + RO')}</span>
                </span>
                <span className="font-bold text-slate-800 dark:text-slate-200 text-base block group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">{t('env.waterPollution', 'Water Pollution')}</span>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium block">{t('environmental.dualFiltration', 'Dual Filtration: Activated Carbon + RO')}</span>
              </div>
              {getStatusBadge(waterScore, waterQ1 !== null)}
            </button>

            {/* Pesticides */}
            <button 
              onClick={() => setCurrentView('pesticides')}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl p-6 text-left flex justify-between items-center hover:border-indigo-300 dark:hover:border-indigo-700 transition-all shadow-sm group"
            >
              <div className="space-y-1.5">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">03 · {t('environmental.produceFarming', 'Produce & Farming')}</span>
                <span className="font-bold text-slate-800 dark:text-slate-200 text-base block group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">{t('env.pesticidesExposure', 'Pesticides Exposure')}</span>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium block">{t('environmental.produceRisks', 'Non-organic & produce chemical risks')}</span>
              </div>
              {getStatusBadge(pesticidesScore, pesticidesQ1 !== null)}
            </button>

            {/* Microplastics */}
            <button 
              onClick={() => setCurrentView('microplastics')}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl p-6 text-left flex justify-between items-center hover:border-indigo-300 dark:hover:border-indigo-700 transition-all shadow-sm group"
            >
              <div className="space-y-1.5">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">04 · {t('environmental.plasticContainers', 'Plastic Containers')}</span>
                <span className="font-bold text-slate-800 dark:text-slate-200 text-base block group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">{t('env.microplasticsExposure', 'Microplastics Exposure')}</span>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium block">{t('environmental.heatedContainers', 'Heated food containers & bottled water')}</span>
              </div>
              {getStatusBadge(microplasticsScore, microplasticsQ1 !== null)}
            </button>
          </div>

          {/* Action Footer */}
          <div className="pt-6 border-t border-slate-200 dark:border-slate-800 mt-6">
            <button 
              onClick={handleSaveLogs}
              disabled={loading || !hasAnyAnswer}
              className={`w-full py-4 rounded-2xl font-bold text-sm text-white transition-all shadow-sm ${hasAnyAnswer ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-slate-300 dark:bg-slate-800 cursor-not-allowed opacity-50'}`}
            >
              {loading ? t('common.saving') : t('environmental.saveExposureLog', 'Save Exposure Log')}
            </button>
            {!hasAnyAnswer && (
              <p className="text-[10px] text-center text-slate-450 mt-2.5 font-bold uppercase tracking-wider">{t('env.answerAtLeastOne', 'Please answer at least one category to save.')}</p>
            )}
          </div>

          {/* ─── ENVIRONMENTAL AUDIT HISTORY SECTION ─── */}
          <div className="mt-8 space-y-3 pt-6 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-indigo-500" />
                <span className="text-[11px] font-black tracking-widest uppercase text-slate-500 dark:text-slate-400">
                  {historyFilter === '365'
                    ? t('environmental.last1Year', '1-Year Environmental History')
                    : historyFilter === '30'
                    ? t('environmental.last30Days', 'Last 30 Days History')
                    : t('environmental.last7Days', 'Last 7 Days History')}
                </span>
              </div>

              <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
                <button
                  type="button"
                  onClick={() => handleFilterChange('7')}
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
                  onClick={() => handleFilterChange('30')}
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
                  onClick={() => handleFilterChange('365')}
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

            <div className="space-y-2">
              {loadingHistory ? (
                <div className="text-center py-8">
                  <div className="w-6 h-6 border-2 border-slate-200 border-t-indigo-500 rounded-full animate-spin mx-auto mb-2" />
                  <p className="text-xs text-slate-400 font-medium">{t('common.loading', 'Loading history...')}</p>
                </div>
              ) : historyLogs.length === 0 ? (
                <div className="text-center py-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
                  <ShieldAlert className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
                    {historyFilter === '365'
                      ? t('environmental.noEntries365d', 'No environmental audit entries logged in the last 1 year')
                      : historyFilter === '30'
                      ? t('environmental.noEntries30d', 'No environmental audit entries logged in the last 30 days')
                      : t('environmental.noEntries7d', 'No environmental audit entries logged in the last 7 days')}
                  </p>
                </div>
              ) : (
                historyLogs.map((h: any) => {
                  const val = h.value;
                  const ans = val?.answers || (typeof val === 'object' ? val : {});
                  const score = typeof val?.score === 'number' ? val.score : 0;
                  const isSafe = score === 0;
                  const logDate = new Date(h.timestamp || h.createdAt);

                  const hasAir = ans.airQ1 != null || ans.airQ2 != null || ans.airQ3 != null;
                  const airRisk = ans.airQ1 === true || ans.airQ2 === true || ans.airQ3 === true;

                  const hasWater = ans.waterQ1 != null;
                  const waterRisk = ans.waterQ1 === false;

                  const hasPesticides = ans.pesticidesQ1 != null;
                  const pesticideRisk = ans.pesticidesQ1 === true;

                  const hasPlastics = ans.microplasticsQ1 != null;
                  const plasticRisk = ans.microplasticsQ1 === true;

                  const hasKitchen = ans.kitchenQ1 != null || ans.kitchenQ2 != null || ans.kitchenQ3 != null || ans.kitchenQ4 != null || ans.kitchenQ5 != null;
                  const kitchenRisk = ans.kitchenQ1 === false || ans.kitchenQ2 === false || ans.kitchenQ3 === false || ans.kitchenQ4 === true || ans.kitchenQ5 === true;
                  const hasAnySubTags = hasAir || hasWater || hasPesticides || hasPlastics || hasKitchen;

                  return (
                    <div
                      key={h.id || h._id}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs rounded-2xl p-4 flex flex-col gap-2.5 transition-all hover:border-slate-300 dark:hover:border-slate-700"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            {logDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </span>
                          {h.source === 'chatbot' && (
                            <span className="text-[9px] bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 font-black px-2 py-0.5 rounded-full border border-indigo-100 dark:border-indigo-900/50 uppercase tracking-wider">
                              AI Log
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          {isSafe ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-black bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                              {t('environmental.safe', 'Safe (0)')}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-black bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                              <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
                              {t('environmental.riskFlagged', { score }, `Risk (${score})`)}
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => handleDeleteLog(h.id || h._id)}
                            className="p-1 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-300 hover:text-rose-500 rounded-lg transition-colors cursor-pointer"
                            title={t('common.delete', 'Delete log')}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Sub-category breakdown tags or fallback notes */}
                      {hasAnySubTags ? (
                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-[10.5px]">
                          {hasAir && (
                            <span className={`px-2 py-0.5 rounded-md font-semibold border ${airRisk ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800' : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'}`}>
                              Air: {airRisk ? 'Risk (-1)' : 'Clean'}
                            </span>
                          )}
                          {hasWater && (
                            <span className={`px-2 py-0.5 rounded-md font-semibold border ${waterRisk ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800' : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'}`}>
                              Water: {waterRisk ? 'Unfiltered (-1)' : 'Filtered'}
                            </span>
                          )}
                          {hasPesticides && (
                            <span className={`px-2 py-0.5 rounded-md font-semibold border ${pesticideRisk ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800' : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'}`}>
                              Pesticides: {pesticideRisk ? 'Risk (-1)' : 'Safe'}
                            </span>
                          )}
                          {hasPlastics && (
                            <span className={`px-2 py-0.5 rounded-md font-semibold border ${plasticRisk ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800' : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'}`}>
                              Plastics: {plasticRisk ? 'Risk (-1)' : 'Plastic-Free'}
                            </span>
                          )}
                          {hasKitchen && (
                            <span className={`px-2 py-0.5 rounded-md font-semibold border ${kitchenRisk ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800' : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'}`}>
                              Kitchen: {kitchenRisk ? 'Risk (-1)' : 'Safe'}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                          {val?.option || val?.notes || (isSafe ? 'Clean environment, no toxic exposures flagged' : 'Environmental risk flagged')}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: AIR POLLUTION */}
      {currentView === 'air' && (
        <div className="space-y-6 animate-in slide-in-from-right duration-250">
          
          {/* Hero Air Quality Tracking System (At the Top) */}
          <LiveAQIWidget onNavigateToShop={onNavigateToShop} />

          {/* Air Pollution Risk Assessment Questionnaire (Below Hero Tracker) */}
          <div className="space-y-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl p-6 sm:p-8 shadow-sm">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">{t('env.personalizedRiskQ', 'Personalized Risk Questionnaire')}</span>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-100 mt-0.5">{t('env.airAssessmentTitle', 'Air & Passive Smoke Exposure Assessment')}</h3>
            </div>

            <div className="space-y-5">
              {/* Q1 */}
              <div>
                <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mb-2">{t('env.questionNum', 'Question')} 1</p>
                <p className="text-sm font-semibold text-slate-850 dark:text-slate-100 leading-relaxed mb-3.5">
                  {t('env.airQ1', 'Does your work or daily routine require you to stay outdoors for more than 2 hours on days with poor air quality (AQI > 150)?')}
                </p>
                <div className="flex gap-3">
                  <button 
                    onClick={() => handleAnswerAirQ1(true)}
                    className={`flex-1 py-3.5 px-4 rounded-xl font-bold text-xs transition-all border ${airQ1 === true ? 'bg-rose-500 border-rose-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}`}
                  >
                    {t('habits.yesMinus1', 'Yes (-1)')}
                  </button>
                  <button 
                    onClick={() => handleAnswerAirQ1(false)}
                    className={`flex-1 py-3.5 px-4 rounded-xl font-bold text-xs transition-all border ${airQ1 === false ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}`}
                  >
                    {t('habits.noZero', 'No (0)')}
                  </button>
                </div>
              </div>

              {/* Question 2 */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
              <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mb-2">{t('env.questionNum', 'Question')} 2</p>
              <p className="text-sm font-semibold text-slate-850 dark:text-slate-100 leading-relaxed mb-3">
                {t('env.airQ2', 'Do you use mosquito coils or burn incense (agarbatti) in closed, unventilated indoor spaces daily?')}
              </p>
              <div className="flex gap-3">
                <button 
                  onClick={() => handleAnswerAirQ2(true)}
                  className={`flex-1 py-3 px-4 rounded-xl font-bold text-xs transition-all border ${airQ2 === true ? 'bg-rose-500 border-rose-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}`}
                >
                  {t('habits.yesMinus1', 'Yes (-1)')}
                </button>
                <button 
                  onClick={() => handleAnswerAirQ2(false)}
                  className={`flex-1 py-3 px-4 rounded-xl font-bold text-xs transition-all border ${airQ2 === false ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}`}
                >
                  {t('habits.noZero', 'No (0)')}
                </button>
              </div>
            </div>

            {/* Question 3 */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
              <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mb-2">{t('env.questionNum', 'Question')} 3</p>
              <p className="text-sm font-semibold text-slate-850 dark:text-slate-100 leading-relaxed mb-3">
                {t('env.airQ3', 'Are you regularly exposed to passive second-hand cigarette/bidi smoke at home or in your workplace?')}
              </p>
              <div className="flex gap-3">
                <button 
                  onClick={() => handleAnswerAirQ3(true)}
                  className={`flex-1 py-3 px-4 rounded-xl font-bold text-xs transition-all border ${airQ3 === true ? 'bg-rose-500 border-rose-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}`}
                >
                  {t('habits.yesMinus1', 'Yes (-1)')}
                </button>
                <button 
                  onClick={() => handleAnswerAirQ3(false)}
                  className={`flex-1 py-3 px-4 rounded-xl font-bold text-xs transition-all border ${airQ3 === false ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}`}
                >
                  {t('habits.noZero', 'No (0)')}
                </button>
              </div>
            </div>

            {/* Recommendation & Doctor Trigger if Air Score is severe */}
            {(airQ1 === true || airQ2 === true || airQ3 === true) && (
              <ConsultationBanner
                sourceModule="Environmental"
                reason="Pulmonologist Consultation"
                triggerCondition="Severe air & smoke inhalation risks"
                riskLevel="High"
                recommendedSpecialty="Pulmonologist"
                title={t('pulmonologistConsultation')}
                description={t('env.pulmonologistConsultDesc', 'Your score flags significant particulate, chemical, or passive smoke inhalation risks. Consider speaking to a pulmonologist to check lung health.')}
                colorTheme="rose"
                onBookAppointment={onBookAppointment}
              />
            )}

            {(airQ1 === true || airQ2 === true || airQ3 === true) && (
              <div className="bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/30 rounded-2xl p-5 space-y-4 animate-in fade-in duration-300">
                <p className="text-xs text-indigo-750 dark:text-indigo-400 font-semibold leading-relaxed">
                  ℹ️ <strong>{t('recommendationTitle')}:</strong> {t('env.airExposureRecDesc', 'Reduce your exposure to air pollution and passive second-hand smoke where possible. Use an N95 mask and an air purifier when appropriate.')}
                </p>
                <div className="grid grid-cols-2 gap-3.5">
                  <button 
                    onClick={() => onNavigateToShop?.('N95 Mask')}
                    className="flex flex-col items-center justify-center p-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl hover:border-indigo-300 dark:hover:border-indigo-800 transition-all text-center group w-full"
                  >
                    <ShoppingBag className="h-5 w-5 text-indigo-500 mb-1.5 group-hover:scale-110 transition-transform" />
                    <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200">{t('env.orderN95Masks', 'Order N95 Masks')}</span>
                    <span className="text-[9px] text-slate-400 mt-1 inline-flex items-center gap-0.5">{t('shop.shopNow', 'Shop now')} <ExternalLink className="h-2 w-2" /></span>
                  </button>
                  <button 
                    onClick={() => onNavigateToShop?.('Air Purifier')}
                    className="flex flex-col items-center justify-center p-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl hover:border-indigo-300 dark:hover:border-indigo-800 transition-all text-center group w-full"
                  >
                    <ShoppingBag className="h-5 w-5 text-indigo-500 mb-1.5 group-hover:scale-110 transition-transform" />
                    <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200">{t('env.orderAirPurifier', 'Order Air Purifier')}</span>
                    <span className="text-[9px] text-slate-400 mt-1 inline-flex items-center gap-0.5">{t('shop.shopNow', 'Shop now')} <ExternalLink className="h-2 w-2" /></span>
                  </button>
                </div>
              </div>
            )}

            <button 
              onClick={() => setCurrentView('hub')}
              disabled={airQ1 === null || airQ2 === null || airQ3 === null}
              className={`w-full py-4 rounded-2xl font-bold text-xs transition-all text-white ${airQ1 !== null && airQ2 !== null && airQ3 !== null ? 'bg-indigo-600 hover:bg-indigo-700 cursor-pointer shadow-sm' : 'bg-slate-200 dark:bg-slate-800 cursor-not-allowed opacity-60'}`}
            >
              {t('env.doneWithAirCategory', 'Done with Air Exposure Category')}
            </button>
          </div>
        </div>
        </div>
      )}

      {/* VIEW 3: WATER POLLUTION */}
      {currentView === 'water' && (
        <div className="space-y-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl p-6 sm:p-8 shadow-sm animate-in slide-in-from-right duration-250">
          <div className="space-y-4">
            <div>
              <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mb-2">{t('env.questionNum', 'Question')} 1</p>
              <p className="text-sm font-semibold text-slate-850 dark:text-slate-100 leading-relaxed mb-4">
                {t('env.waterQ1', 'Do you know that your regular drinking water is free of carcinogenic contaminants (e.g., heavy metals, pesticides, PFAS)?')}
              </p>
              <div className="flex gap-3 mb-5">
                <button 
                  onClick={() => handleAnswerWaterQ1(true)}
                  className={`flex-1 py-3.5 px-4 rounded-xl font-bold text-xs transition-all border ${waterQ1 === true ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}`}
                >
                  {t('habits.waterFreeZero', 'Yes, it is free (0)')}
                </button>
                <button 
                  onClick={() => handleAnswerWaterQ1(false)}
                  className={`flex-1 py-3.5 px-4 rounded-xl font-bold text-xs transition-all border ${waterQ1 === false ? 'bg-rose-500 border-rose-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}`}
                >
                  {t('habits.waterNotSureMinus1', 'No / Not sure (-1)')}
                </button>
              </div>
            </div>

            {/* Info Symbol & Table Toggle */}
            <div className="pt-2">
              <button 
                onClick={() => setShowWaterInfo(v => !v)}
                className="inline-flex items-center gap-2 text-xs text-indigo-600 dark:text-indigo-400 font-bold hover:underline transition-colors py-2 px-3.5 bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/50 rounded-xl"
              >
                <Info className="h-4 w-4 text-indigo-500 shrink-0" />
                <span>{t('waterCarcinogenFaq')}</span>
              </button>
            </div>

            {showWaterInfo && (
              <div className="mt-5 mb-8 border border-indigo-100 dark:border-slate-800 rounded-3xl overflow-hidden shadow-xs animate-in slide-in-from-top duration-200">
                <div className="grid grid-cols-12 bg-indigo-50/80 dark:bg-indigo-950/50 px-5 py-4 border-b border-indigo-100 dark:border-slate-800 text-[10px] font-black uppercase text-indigo-700 dark:text-indigo-300 tracking-wider gap-2">
                  <span className="col-span-4">{t('habits.technology', 'Technology')}</span>
                  <span className="col-span-5">{t('habits.mainPurpose', 'Main Purpose')}</span>
                  <span className="col-span-3 text-right">MitoReboot</span>
                </div>
                <div className="bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  <div className="grid grid-cols-12 px-5 py-4 items-center gap-2">
                    <span className="col-span-4 font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-700 shrink-0" />
                      Candle / Gravity
                    </span>
                    <span className="col-span-5 text-slate-500 dark:text-slate-400">{t('habits.mudDirtCysts', 'Mud, dirt, basic cysts')}</span>
                    <span className="col-span-3 text-right text-rose-500 font-bold">{t('habits.noLabel', 'No')}</span>
                  </div>
                  <div className="grid grid-cols-12 px-5 py-4 items-center gap-2">
                    <span className="col-span-4 font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-blue-500 shrink-0" />
                      UV / UF
                    </span>
                    <span className="col-span-5 text-slate-500 dark:text-slate-400">{t('habits.bacteriaVirusesOnly', 'Bacteria & Viruses only')}</span>
                    <span className="col-span-3 text-right text-rose-500 font-bold">{t('habits.noLabel', 'No')}</span>
                  </div>
                  <div className="grid grid-cols-12 px-5 py-4 items-center gap-2">
                    <span className="col-span-4 font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-slate-800 shrink-0" />
                      Activated Carbon
                    </span>
                    <span className="col-span-5 text-slate-500 dark:text-slate-400">{t('habits.pesticidesChlorineVoc', 'Pesticides, chlorine, VOCs, carcinogens')}</span>
                    <span className="col-span-3 text-right text-emerald-600 font-black">{t('habits.yesLabel', 'Yes')}</span>
                  </div>
                  <div className="grid grid-cols-12 px-5 py-4 items-center gap-2">
                    <span className="col-span-4 font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-indigo-600 shrink-0" />
                      RO (Reverse Osmosis)
                    </span>
                    <span className="col-span-5 text-slate-500 dark:text-slate-400">{t('habits.heavyMetalsArsenic', 'Heavy metals, arsenic, nitrates, microplastics')}</span>
                    <span className="col-span-3 text-right text-emerald-600 font-black">{t('habits.yesLabel', 'Yes')}</span>
                  </div>
                </div>
              </div>
            )}

            {/* MitoReboot Recommendation Card */}
            <div className="my-8 bg-gradient-to-br from-indigo-50/90 via-blue-50/80 to-slate-50 dark:from-indigo-950/40 dark:via-blue-950/40 dark:to-slate-900 border border-indigo-200/80 dark:border-indigo-800/60 rounded-3xl p-6 sm:p-7 space-y-5 shadow-sm">
              <div className="flex items-start gap-4">
                <div className="h-10 w-10 rounded-2xl bg-indigo-500/15 border border-indigo-500/25 flex items-center justify-center shrink-0 mt-0.5">
                  <ShieldAlert className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                </div>
                <div className="space-y-1.5 min-w-0 flex-1">
                  <p className="text-xs font-black text-indigo-700 dark:text-indigo-300 uppercase tracking-wider">{t('habits.mitoRebootRecommendation', 'MitoReboot Official Recommendation')}</p>
                  <p className="text-xs text-slate-800 dark:text-slate-100 font-semibold leading-relaxed">
                    {t('waterFilterAdvice')}
                  </p>
                </div>
              </div>
              <div className="pt-2">
                <button 
                  onClick={() => onNavigateToShop?.('Water Purifier')}
                  className="w-full py-4 px-6 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-xs sm:text-sm font-extrabold transition-all flex items-center justify-center gap-2.5 shadow-md hover:shadow-lg cursor-pointer active:scale-95"
                >
                  <ShoppingBag className="h-4.5 w-4.5" />
                  <span>{t('orderDualFilter')}</span>
                  <ExternalLink className="h-3.5 w-3.5 opacity-80 ml-0.5" />
                </button>
              </div>
            </div>

            <button 
              onClick={() => setCurrentView('hub')}
              disabled={waterQ1 === null}
              className={`w-full py-4 rounded-2xl font-bold text-xs text-white transition-all ${waterQ1 !== null ? 'bg-indigo-600 hover:bg-indigo-700 shadow-sm' : 'bg-slate-200 dark:bg-slate-800 opacity-60 cursor-not-allowed'}`}
            >
              {t('habits.doneWithWaterCategory', 'Done with Water Pollution Category')}
            </button>
          </div>
        </div>
      )}

      {/* VIEW 4: PESTICIDES */}
      {currentView === 'pesticides' && (
        <div className="space-y-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl p-6 sm:p-8 shadow-sm animate-in slide-in-from-right duration-250">
          <div>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mb-2">{t('env.questionNum', 'Question')} 1</p>
            <p className="text-sm font-semibold text-slate-850 dark:text-slate-100 leading-relaxed mb-4">
              {t('env.pesticidesQ1', 'Do you regularly consume conventionally grown produce without taking steps to reduce pesticide residues (e.g., washing thoroughly or choosing lower-residue options when possible)?')}
            </p>
            <div className="flex gap-3 mb-6">
              <button 
                onClick={() => handleAnswerPesticidesQ1(true)}
                className={`flex-1 py-3.5 px-4 rounded-xl font-bold text-xs transition-all border ${pesticidesQ1 === true ? 'bg-rose-500 border-rose-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}`}
              >
                {t('habits.pesticidesConsumeMinus1', 'Yes, I consume without steps (-1)')}
              </button>
              <button 
                onClick={() => handleAnswerPesticidesQ1(false)}
                className={`flex-1 py-3.5 px-4 rounded-xl font-bold text-xs transition-all border ${pesticidesQ1 === false ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}`}
              >
                {t('habits.pesticidesWashZero', 'No, I wash or choose organic (0)')}
              </button>
            </div>

            {/* Dirty Dozen Washing Tips Card */}
            <div className="bg-amber-50/50 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/30 rounded-2xl p-5 space-y-3">
              <h4 className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                🥬 {t('habits.dirtyDozenWashingTips', 'Dirty Dozen & Residue Washing Tips')}
              </h4>
              <ul className="text-xs text-amber-700 dark:text-amber-450 space-y-2 list-disc pl-4 leading-relaxed font-semibold">
                <li>{t('produceWashAdvice')}</li>
                <li>{t('peelSkinsAdvice')}</li>
                <li>{t('dirtyDozenAdvice')}</li>
              </ul>
            </div>

            {pesticidesQ1 !== null && (
              <div className="bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30 rounded-2xl p-5 mt-5 space-y-2.5 animate-in fade-in duration-200">
                <p className="text-xs text-emerald-700 dark:text-emerald-450 font-semibold">
                  {t('habits.organicReducesPesticides', 'Choosing organic produce drastically reduces chemical pesticide residue levels in your diet.')}
                </p>
                <button 
                  onClick={() => onNavigateToShop?.('Pesticide free food')}
                  className="inline-flex items-center gap-1.5 text-xs text-emerald-650 hover:underline font-bold text-left"
                >
                  🥬 {t('habits.orderOrganicFood', 'Click here to Order Organic Food')}
                </button>
              </div>
            )}
          </div>

          <button 
            onClick={() => setCurrentView('hub')}
            disabled={pesticidesQ1 === null}
            className={`w-full py-4 rounded-2xl font-bold text-xs text-white transition-all ${pesticidesQ1 !== null ? 'bg-indigo-600 hover:bg-indigo-700 shadow-sm' : 'bg-slate-200 dark:bg-slate-800 opacity-60 cursor-not-allowed'}`}
          >
            {t('habits.doneWithPesticidesCategory', 'Done with Pesticides Category')}
          </button>
        </div>
      )}

      {/* VIEW 5: MICROPLASTICS */}
      {currentView === 'microplastics' && (
        <div className="space-y-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl p-6 sm:p-8 shadow-sm animate-in slide-in-from-right duration-250">
          <div>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mb-2">{t('env.questionNum', 'Question')} 1</p>
            <p className="text-sm font-semibold text-slate-850 dark:text-slate-100 leading-relaxed mb-4">
              {t('env.microplasticsQ1', 'Do you regularly drink from plastic water bottles or consume food stored, served, or heated in plastic containers (especially non-food-grade plastics)?')}
            </p>
            <div className="flex gap-3 mb-6">
              <button 
                onClick={() => handleAnswerMicroplasticsQ1(true)}
                className={`flex-1 py-3.5 px-4 rounded-xl font-bold text-xs transition-all border ${microplasticsQ1 === true ? 'bg-rose-500 border-rose-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}`}
              >
                {t('habits.microplasticsRegularMinus1', 'Yes, regularly (-1)')}
              </button>
              <button 
                onClick={() => handleAnswerMicroplasticsQ1(false)}
                className={`flex-1 py-3.5 px-4 rounded-xl font-bold text-xs transition-all border ${microplasticsQ1 === false ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}`}
              >
                {t('habits.microplasticsAvoidZero', 'No, I avoid plastic containers (0)')}
              </button>
            </div>

            {/* Plastic Swap Guide Card */}
            <div className="bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30 rounded-2xl p-5 space-y-3">
              <h4 className="text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                🥛 {t('habits.safeContainerPlasticSwaps', 'Safe Container Plastic Swaps')}
              </h4>
              <div className="grid grid-cols-2 text-xs text-emerald-700 dark:text-emerald-450 gap-3 font-semibold">
                <div className="bg-white/60 dark:bg-slate-900/40 p-3 rounded-xl border border-emerald-100/50">
                  <span className="block font-black text-rose-600 uppercase tracking-widest text-[9px] mb-1">{t('habits.avoidLabel', 'Avoid ❌')}</span>
                  {t('habits.avoidPetBottles', 'Disposable PET water bottles, heating plastic in microwaves, plastic tea bags.')}
                </div>
                <div className="bg-white/60 dark:bg-slate-900/40 p-3 rounded-xl border border-emerald-100/50">
                  <span className="block font-black text-emerald-600 uppercase tracking-widest text-[9px] mb-1">{t('habits.chooseLabel', 'Choose ✅')}</span>
                  {t('habits.chooseGlassBottles', 'Borosilicate glass bottles, food-grade stainless steel containers, ceramic dinnerware.')}
                </div>
              </div>
            </div>

            {microplasticsQ1 !== null && (
              <div className="bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/30 rounded-2xl p-5 mt-5 space-y-2.5 animate-in fade-in duration-200">
                <p className="text-xs text-indigo-700 dark:text-indigo-400 font-semibold">
                  {t('habits.swapPlasticStorage', 'Swap plastic storage for premium borosilicate glass or stainless steel containers.')}
                </p>
                <button 
                  onClick={() => onNavigateToShop?.('Safe kitchen')}
                  className="inline-flex items-center gap-1.5 text-xs text-indigo-650 hover:underline font-bold text-left"
                >
                  🥛 {t('habits.orderPlasticFreeProducts', 'Click here to Order Plastic-Free Products')}
                </button>
              </div>
            )}
          </div>

          <button 
            onClick={() => setCurrentView('hub')}
            disabled={microplasticsQ1 === null}
            className={`w-full py-4 rounded-2xl font-bold text-xs text-white transition-all ${microplasticsQ1 !== null ? 'bg-indigo-600 hover:bg-indigo-700 shadow-sm' : 'bg-slate-200 dark:bg-slate-800 opacity-60'}`}
          >
            {t('habits.doneWithMicroplasticsCategory', 'Done with Microplastics Category')}
          </button>
        </div>
      )}

      {/* VIEW 6: CHECK YOUR KITCHEN AUDIT */}
      {currentView === 'kitchen' && (
        <div className="space-y-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl p-6 sm:p-8 shadow-sm animate-in slide-in-from-right duration-250">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">{t('habits.kitchenMicroplasticsAudit', 'Kitchen Microplastics & Utensils Audit')}</span>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-100 mt-0.5">{t('env.checkYourKitchen', 'Check Your Kitchen')}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{t('env.checkKitchenDesc', 'Audit water cans, synthetic non-stick cookware exposure, and plastic commodity storage.')}</p>
          </div>

          <div className="space-y-6">
            {/* Question 1 */}
            <div>
              <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mb-2">{t('env.questionNum', 'Question')} 1</p>
              <p className="text-sm font-semibold text-slate-850 dark:text-slate-100 leading-relaxed mb-3.5">
                {t('habits.isDrinkingWater', 'Is your drinking water')} <strong>{t('notInPlasticCan')}</strong>?
              </p>
              <div className="flex gap-3">
                <button 
                  onClick={() => handleAnswerKitchenQ1(true)}
                  className={`flex-1 py-3.5 px-4 rounded-xl font-bold text-xs transition-all border ${kitchenQ1 === true ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}`}
                >
                  {t('habits.yesSafeZero', 'Yes (Safe - 0)')}
                </button>
                <button 
                  onClick={() => handleAnswerKitchenQ1(false)}
                  className={`flex-1 py-3.5 px-4 rounded-xl font-bold text-xs transition-all border ${kitchenQ1 === false ? 'bg-rose-500 border-rose-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}`}
                >
                  {t('habits.noRiskMinus1', 'No (Risk -1)')}
                </button>
              </div>
            </div>

            {/* Question 2 */}
            <div className="pt-5 border-t border-slate-100 dark:border-slate-800">
              <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mb-2">{t('env.questionNum', 'Question')} 2</p>
              <p className="text-sm font-semibold text-slate-850 dark:text-slate-100 leading-relaxed mb-3.5">
                {t('habits.areUtensils', 'Are utensils like')} <strong>{t('naturalCookware')}</strong> ({t('castIronDesc', 'iron, brass, or clay, avoiding synthetic non-stick coatings')})?
              </p>
              <div className="flex gap-3">
                <button 
                  onClick={() => handleAnswerKitchenQ2(true)}
                  className={`flex-1 py-3.5 px-4 rounded-xl font-bold text-xs transition-all border ${kitchenQ2 === true ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}`}
                >
                  {t('habits.yesSafeZero', 'Yes (Safe - 0)')}
                </button>
                <button 
                  onClick={() => handleAnswerKitchenQ2(false)}
                  className={`flex-1 py-3.5 px-4 rounded-xl font-bold text-xs transition-all border ${kitchenQ2 === false ? 'bg-rose-500 border-rose-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}`}
                >
                  {t('habits.noRiskMinus1', 'No (Risk -1)')}
                </button>
              </div>
            </div>

            {/* Question 3 */}
            <div className="pt-5 border-t border-slate-100 dark:border-slate-800">
              <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mb-2">{t('env.questionNum', 'Question')} 3</p>
              <p className="text-sm font-semibold text-slate-850 dark:text-slate-100 leading-relaxed mb-3.5">
                {t('habits.areCommodities', 'Are commodities and ingredients')} <strong>{t('nonPlasticContainers')}</strong> ({t('glassStainlessDesc', 'glass, stainless steel, ceramic')})?
              </p>
              <div className="flex gap-3">
                <button 
                  onClick={() => handleAnswerKitchenQ3(true)}
                  className={`flex-1 py-3.5 px-4 rounded-xl font-bold text-xs transition-all border ${kitchenQ3 === true ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}`}
                >
                  {t('habits.yesSafeZero', 'Yes (Safe - 0)')}
                </button>
                <button 
                  onClick={() => handleAnswerKitchenQ3(false)}
                  className={`flex-1 py-3.5 px-4 rounded-xl font-bold text-xs transition-all border ${kitchenQ3 === false ? 'bg-rose-500 border-rose-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}`}
                >
                  {t('habits.noRiskMinus1', 'No (Risk -1)')}
                </button>
              </div>
            </div>

            {/* Question 4 */}
            <div className="pt-5 border-t border-slate-100 dark:border-slate-800">
              <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mb-2">{t('env.questionNum', 'Question')} 4</p>
              <p className="text-sm font-semibold text-slate-850 dark:text-slate-100 leading-relaxed mb-3.5">
                {t('kitchen.q4Text', 'Did you eat high temperature cooked meat (pan frying or grilling) or heavily browned foods like darkly toasted bread, deep brown/black deeply fried vegetables or chips?')}
              </p>
              <div className="flex gap-3">
                <button 
                  onClick={() => handleAnswerKitchenQ4(false)}
                  className={`flex-1 py-3.5 px-4 rounded-xl font-bold text-xs transition-all border ${kitchenQ4 === false ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}`}
                >
                  {t('habits.noSafeZero', 'No (Safe - 0)')}
                </button>
                <button 
                  onClick={() => handleAnswerKitchenQ4(true)}
                  className={`flex-1 py-3.5 px-4 rounded-xl font-bold text-xs transition-all border ${kitchenQ4 === true ? 'bg-rose-500 border-rose-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}`}
                >
                  {t('habits.yesRiskMinus1', 'Yes (Risk -1)')}
                </button>
              </div>
            </div>

            {/* Question 5 */}
            <div className="pt-5 border-t border-slate-100 dark:border-slate-800">
              <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mb-2">{t('env.questionNum', 'Question')} 5</p>
              <p className="text-sm font-semibold text-slate-850 dark:text-slate-100 leading-relaxed mb-3.5">
                {t('kitchen.q5Text', 'Did you cook or consume smoked or salted fish (high nitrosamines)?')}
              </p>
              <div className="flex gap-3">
                <button 
                  onClick={() => handleAnswerKitchenQ5(false)}
                  className={`flex-1 py-3.5 px-4 rounded-xl font-bold text-xs transition-all border ${kitchenQ5 === false ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}`}
                >
                  {t('habits.noSafeZero', 'No (Safe - 0)')}
                </button>
                <button 
                  onClick={() => handleAnswerKitchenQ5(true)}
                  className={`flex-1 py-3.5 px-4 rounded-xl font-bold text-xs transition-all border ${kitchenQ5 === true ? 'bg-rose-500 border-rose-500 text-white' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}`}
                >
                  {t('habits.yesRiskMinus1', 'Yes (Risk -1)')}
                </button>
              </div>
            </div>
          </div>

          {/* Kitchen Best Practices Card */}
          <div className="bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30 rounded-2xl p-5 space-y-3">
            <h4 className="text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
              🍳 {t('env.naturalKitchenGuidelines', 'Natural Kitchen & Utensil Guidelines')}
            </h4>
            <ul className="text-xs text-emerald-700 dark:text-emerald-450 space-y-2 list-disc pl-4 font-semibold leading-relaxed">
              <li><strong>{t('castIronBrassTava')}</strong>: {t('castIronDesc')}</li>
              <li><strong>{t('nonPlasticWaterStorage')}</strong>: {t('nonPlasticWaterDesc')}</li>
              <li><strong>{t('glassStainlessJars')}</strong>: {t('glassStainlessDesc')}</li>
            </ul>
          </div>

          {(kitchenQ1 !== null || kitchenQ2 !== null || kitchenQ3 !== null) && (
            <div className="bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/30 rounded-2xl p-5 space-y-2.5 animate-in fade-in duration-200">
              <p className="text-xs text-indigo-700 dark:text-indigo-400 font-semibold">
                {t('env.lookingForPlasticFree', 'Looking for plastic-free stainless steel or glass kitchen storage containers?')}
              </p>
              <button 
                onClick={() => onNavigateToShop?.('Safe kitchen')}
                className="inline-flex items-center gap-1.5 text-xs text-indigo-650 hover:underline font-bold text-left cursor-pointer"
              >
                🥛 {t('orderPlasticFreeKitchen')}
              </button>
            </div>
          )}

          <button 
            onClick={() => setCurrentView('hub')}
            disabled={kitchenQ1 === null && kitchenQ2 === null && kitchenQ3 === null}
            className={`w-full py-4 rounded-2xl font-bold text-xs text-white transition-all ${kitchenQ1 !== null || kitchenQ2 !== null || kitchenQ3 !== null ? 'bg-indigo-600 hover:bg-indigo-700 cursor-pointer shadow-sm' : 'bg-slate-200 dark:bg-slate-800 opacity-60'}`}
          >
            {t('env.doneWithKitchenCategory', 'Done with Kitchen Category')}
          </button>
        </div>
      )}

      {showAirModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-sm w-full text-center space-y-4 shadow-xl">
            <div className="h-12 w-12 rounded-full bg-indigo-50 dark:bg-indigo-950/30 flex items-center justify-center mx-auto text-2xl">
              🌬️
            </div>
            <h3 className="text-lg font-black text-slate-800 dark:text-slate-100">{t('env.airSafetyRecs', 'Air Safety Recommendations')}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {t('env.airSafetyDesc', 'Reduce your exposure to air pollution where possible. Use an N95 mask and an air purifier when appropriate.')}
            </p>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                onClick={() => {
                  setShowAirModal(false);
                  onNavigateToShop?.('N95 Mask');
                }}
                className="py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-[10px] uppercase shadow-sm transition-all flex flex-col items-center justify-center cursor-pointer"
              >
                <span>{t('masksN95')}</span>
              </button>
              <button
                onClick={() => {
                  setShowAirModal(false);
                  onNavigateToShop?.('Air Purifier');
                }}
                className="py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-[10px] uppercase shadow-sm transition-all flex flex-col items-center justify-center cursor-pointer"
              >
                <span>{t('airPurifier')}</span>
              </button>
            </div>
            <button
              onClick={() => setShowAirModal(false)}
              className="w-full py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-350 font-bold rounded-xl text-xs transition-all"
            >
              {t('common.dismiss', 'Dismiss')}
            </button>
          </div>
        </div>
      )}

    </div>
  );
};
