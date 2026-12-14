import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Info, ShieldAlert, Award, ShoppingBag, ExternalLink, RotateCcw, CheckCircle2, Clock, Calendar, Trash2, Wind, Droplets, Sprout, Package, ChefHat, ChevronRight, Lightbulb, ShieldCheck, XCircle } from 'lucide-react';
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
      const sorted = (logs || []).sort((a: any, b: any) => 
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
      const todayLog = logs.find(l => new Date(l.timestamp || (l as any).createdAt).toDateString() === todayStr);
      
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
    if (hasAnyAnswer && user?.id && token) {
      HabitsService.logHabit(apiUrl, token, 'Environmental', {
        score: overallScore,
        answers: {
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
        }
      })
        .then(() => fetchHistoryList(historyFilter === '30' ? 30 : historyFilter === '365' ? 365 : 7))
        .catch(err => console.error('Environmental habit auto-save error', err));
    }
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
        answers: {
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
        }
      });
      onBack(); // Go back to dashboard immediately to trigger re-fetch of logs
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Category status badge helpers
  const getStatusBadge = (score: number | null, countFilled: boolean) => {
    if (!countFilled) return <span className="shrink-0 whitespace-nowrap text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-2 py-0.5 rounded-full">{t('environmental.notLogged', 'Not Logged')}</span>;
    if (score === 0) return <span className="shrink-0 whitespace-nowrap text-[11px] font-medium bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full">{t('environmental.safe', 'Safe')}</span>;
    return <span className="shrink-0 whitespace-nowrap text-[11px] font-medium bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 px-2 py-0.5 rounded-full">{t('environmental.risk', 'Risk')} ({score})</span>;
  };

  // Presentation helpers (class names only)
  const cardCls = 'rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)]';
  const pillCls = (active: boolean, tone: 'good' | 'bad') =>
    `flex-1 min-w-0 h-11 px-3 rounded-full text-[13px] font-semibold border whitespace-nowrap truncate transition-colors ${
      active
        ? tone === 'good'
          ? 'bg-emerald-500 border-emerald-500 text-white'
          : 'bg-rose-500 border-rose-500 text-white'
        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
    }`;
  const primaryBtnCls = (enabled: boolean) =>
    `w-full h-11 rounded-xl text-sm font-semibold whitespace-nowrap truncate px-4 transition-colors ${
      enabled ? 'bg-primary hover:bg-primary-dark text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
    }`;
  const qLabelCls = 'text-xs font-medium text-slate-500 dark:text-slate-400 mb-1';
  const qTextCls = 'text-sm font-medium text-slate-800 dark:text-slate-100 leading-relaxed mb-3';
  const tagCls = (risk: boolean) =>
    `px-2 py-0.5 rounded-full text-[11px] font-medium ${risk ? 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300' : 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'}`;
  const filterBtnCls = (active: boolean) =>
    `h-7 px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
      active ? 'bg-white dark:bg-slate-700 text-primary dark:text-blue-300 shadow-sm' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
    }`;

  return (
    <div 
      className="pb-28 pt-4 px-4 sm:px-6 md:px-8 max-w-5xl mx-auto bg-slate-50 dark:bg-slate-950 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100"
      style={{ paddingTop: 'max(2rem, env(safe-area-inset-top))' }}
    >
      
      {/* HEADER */}
      <div className="sub-page-internal-header sticky top-0 z-20 -mx-4 sm:-mx-6 md:-mx-8 px-4 sm:px-6 md:px-8 py-3 mb-4 bg-white dark:bg-slate-900 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button 
            onClick={currentView === 'hub' ? onBack : () => setCurrentView('hub')}
            aria-label={t('common.back', 'Back')}
            className="h-10 w-10 shrink-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50 truncate">
              {currentView === 'hub' && t('environmental.environment', 'Environment')}
              {currentView === 'air' && t('environmental.airPollution', 'Air Pollution')}
              {currentView === 'water' && t('environmental.waterCarcinogens', 'Water Carcinogens')}
              {currentView === 'pesticides' && t('environmental.pesticideExposure', 'Pesticide Exposure')}
              {currentView === 'microplastics' && t('environmental.microplasticsExposure', 'Microplastics Exposure')}
              {currentView === 'kitchen' && t('env.checkYourKitchen', 'Check Your Kitchen')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{t('environmental.damageBreadcrumb', 'Damage · Environment')}</p>
          </div>
        </div>

        {/* Daily Status & Reset Button */}
        <div className="flex items-center gap-2 shrink-0">
          {hasAnyAnswer && (
            <button
              type="button"
              onClick={handleResetLog}
              disabled={loading}
              aria-label={t('environmental.resetToday', 'Reset Today')}
              className="h-9 w-9 inline-flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-500/10 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
              title={t('environmental.resetToday', 'Reset Today')}
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
          <span className={`whitespace-nowrap text-[11px] font-medium px-2 py-0.5 rounded-full ${todayLogId || hasAnyAnswer ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'}`}>
            {todayLogId || hasAnyAnswer ? t('environmental.loggedToday', 'Logged (Today)') : t('environmental.dailyCheckin', 'Daily Check-in')}
          </span>
        </div>
      </div>

      {/* VIEW 1: HUB SCREEN */}
      {currentView === 'hub' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          {/* Live Score Card */}
          <div className={`${cardCls} p-4 flex flex-col sm:flex-row items-center gap-4 sm:gap-6`}>
            <div className="relative w-28 h-28 flex items-center justify-center shrink-0">
              <svg className="w-full h-full transform -rotate-90">
                <circle cx="56" cy="56" r="48" strokeWidth="8" stroke="#f1f5f9" className="dark:stroke-slate-800" fill="transparent" />
                <circle 
                  cx="56" cy="56" r="48" strokeWidth="8" 
                  stroke={overallScore === 0 ? '#10b981' : overallScore >= -2 ? '#f59e0b' : '#f43f5e'} 
                  fill="transparent" 
                  strokeLinecap="round"
                  strokeDasharray={301.6}
                  strokeDashoffset={301.6 - (301.6 * (4 + (overallScore || 0))) / 4}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <span className="text-[28px] leading-none font-semibold text-slate-900 dark:text-slate-100">{overallScore}</span>
                <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">{t('environmental.score', 'Score')}</span>
              </div>
            </div>

            <div className="flex-1 w-full text-center sm:text-left space-y-2">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{t('environmental.exposureScore', 'Environmental Exposure Score')}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {t('environmental.exposureScoreDesc', 'Your score ranges from 0 (Safe) to -4 (High Exposure). Minimize daily environmental carcinogen exposure to reduce systemic DNA damage.')}
              </p>
              {hasAnyAnswer && (
                <div className="pt-1 text-left">
                  {overallScore === 0 && (
                    <div className="bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-[13px] p-3 rounded-xl font-medium flex items-start gap-2.5">
                      <Award className="h-4 w-4 shrink-0 mt-0.5" />
                      {t('environmental.safeFeedback', 'Excellent! You have very low exposure risks today. Keep following these best practices.')}
                    </div>
                  )}
                  {overallScore < 0 && overallScore >= -2 && (
                    <div className="bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 text-amber-800 dark:text-amber-300 text-[13px] p-3 rounded-xl font-medium flex items-start gap-2.5">
                      <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                      {t('environmental.moderateFeedback', 'Moderate risk flagged. Take simple steps like carbon-filtering water and avoiding peak outdoor hours.')}
                    </div>
                  )}
                  {overallScore <= -3 && (
                    <div className="bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/25 text-rose-700 dark:text-rose-300 text-[13px] p-3 rounded-xl font-medium">
                      <div className="flex items-start gap-2.5">
                        <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                        {t('environmental.highFeedback', 'High environmental risk. We suggest scheduling a preventative oncology checkup.')}
                      </div>
                      {onBookAppointment && (
                        <button 
                          onClick={() => onBookAppointment('Preventive Oncologist Consultation')}
                          className="mt-3 w-full h-11 px-4 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm rounded-xl whitespace-nowrap truncate transition-colors"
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

          {/* Category list */}
          <div className={`${cardCls} overflow-hidden`}>
            <div className="px-4 pt-4 pb-3">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{t('env.exposureCategories', 'Exposure categories')}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('env.exposureCategoriesCaption', 'Tap a category to answer today’s questions')}</p>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
              {/* Air Pollution */}
              <button 
                onClick={() => setCurrentView('air')}
                className="w-full min-h-[64px] px-4 py-3 text-left flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
              >
                <span className="h-10 w-10 shrink-0 rounded-xl bg-cyan-50 dark:bg-cyan-500/10 text-cyan-600 dark:text-cyan-300 flex items-center justify-center">
                  <Wind className="h-5 w-5" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{t('environmental.airPassiveSmoke', 'Air Pollution & Passive Smoke')}</span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400 truncate">{t('environmental.airPassiveDesc', 'Live AQI widget, second-hand smoke & smog test')}</span>
                </span>
                {getStatusBadge(airScore, airQ1 !== null || airQ2 !== null || airQ3 !== null)}
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              </button>

              {/* Water Pollution */}
              <button 
                onClick={() => setCurrentView('water')}
                className="w-full min-h-[64px] px-4 py-3 text-left flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
              >
                <span className="h-10 w-10 shrink-0 rounded-xl bg-sky-50 dark:bg-sky-500/10 text-sky-600 dark:text-sky-300 flex items-center justify-center">
                  <Droplets className="h-5 w-5" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{t('env.waterPollution', 'Water Pollution')}</span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400 truncate">{t('environmental.dualFiltration', 'Dual Filtration: Activated Carbon + RO')}</span>
                </span>
                {getStatusBadge(waterScore, waterQ1 !== null)}
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              </button>

              {/* Pesticides */}
              <button 
                onClick={() => setCurrentView('pesticides')}
                className="w-full min-h-[64px] px-4 py-3 text-left flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
              >
                <span className="h-10 w-10 shrink-0 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
                  <Sprout className="h-5 w-5" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{t('env.pesticidesExposure', 'Pesticides Exposure')}</span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400 truncate">{t('environmental.produceRisks', 'Non-organic & produce chemical risks')}</span>
                </span>
                {getStatusBadge(pesticidesScore, pesticidesQ1 !== null)}
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              </button>

              {/* Microplastics */}
              <button 
                onClick={() => setCurrentView('microplastics')}
                className="w-full min-h-[64px] px-4 py-3 text-left flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
              >
                <span className="h-10 w-10 shrink-0 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-300 flex items-center justify-center">
                  <Package className="h-5 w-5" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{t('env.microplasticsExposure', 'Microplastics Exposure')}</span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400 truncate">{t('environmental.heatedContainers', 'Heated food containers & bottled water')}</span>
                </span>
                {getStatusBadge(microplasticsScore, microplasticsQ1 !== null)}
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              </button>
            </div>
          </div>

          {/* Action Footer */}
          <div>
            <button 
              onClick={handleSaveLogs}
              disabled={loading || !hasAnyAnswer}
              className={primaryBtnCls(hasAnyAnswer)}
            >
              {loading ? t('common.saving') : t('environmental.saveExposureLog', 'Save Exposure Log')}
            </button>
            {!hasAnyAnswer && (
              <p className="text-xs text-center text-slate-500 dark:text-slate-400 mt-2">{t('env.answerAtLeastOne', 'Please answer at least one category to save.')}</p>
            )}
          </div>

          {/* ─── ENVIRONMENTAL AUDIT HISTORY SECTION ─── */}
          <div className={`${cardCls} overflow-hidden`}>
            <div className="px-4 pt-4 pb-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="h-10 w-10 shrink-0 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-primary dark:text-blue-300 flex items-center justify-center">
                  <Calendar className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {historyFilter === '365'
                      ? t('environmental.last1Year', '1-Year Environmental History')
                      : historyFilter === '30'
                      ? t('environmental.last30Days', 'Last 30 Days History')
                      : t('environmental.last7Days', 'Last 7 Days History')}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{t('env.historyCaption', 'Your past exposure check-ins')}</p>
                </div>
              </div>

              <div className="flex items-center shrink-0 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl">
                <button
                  type="button"
                  onClick={() => handleFilterChange('7')}
                  className={filterBtnCls(historyFilter === '7')}
                >
                  7D
                </button>
                <button
                  type="button"
                  onClick={() => handleFilterChange('30')}
                  className={filterBtnCls(historyFilter === '30')}
                >
                  30D
                </button>
                <button
                  type="button"
                  onClick={() => handleFilterChange('365')}
                  className={filterBtnCls(historyFilter === '365')}
                >
                  1Y
                </button>
              </div>
            </div>

            <div className="border-t border-slate-100 dark:border-slate-800">
              {loadingHistory ? (
                <div className="text-center py-8">
                  <div className="w-6 h-6 border-2 border-slate-200 dark:border-slate-700 border-t-primary rounded-full animate-spin mx-auto mb-2" />
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t('common.loading', 'Loading history...')}</p>
                </div>
              ) : historyLogs.length === 0 ? (
                <div className="text-center py-8 px-4">
                  <ShieldAlert className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {historyFilter === '365'
                      ? t('environmental.noEntries365d', 'No environmental audit entries logged in the last 1 year')
                      : historyFilter === '30'
                      ? t('environmental.noEntries30d', 'No environmental audit entries logged in the last 30 days')
                      : t('environmental.noEntries7d', 'No environmental audit entries logged in the last 7 days')}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {historyLogs.map((h: any) => {
                  const val = h.value;
                  const ans = val?.answers || (typeof val === 'object' ? val : {});
                  const score = typeof val?.score === 'number' ? val.score : 0;
                  const isSafe = score === 0;
                  const logDate = new Date(h.timestamp || h.createdAt);

                  const hasAir = ans.airQ1 !== undefined || ans.airQ2 !== undefined || ans.airQ3 !== undefined;
                  const airRisk = ans.airQ1 === true || ans.airQ2 === true || ans.airQ3 === true;

                  const hasWater = ans.waterQ1 !== undefined;
                  const waterRisk = ans.waterQ1 === false;

                  const hasPesticides = ans.pesticidesQ1 !== undefined;
                  const pesticideRisk = ans.pesticidesQ1 === true;

                  const hasPlastics = ans.microplasticsQ1 !== undefined;
                  const plasticRisk = ans.microplasticsQ1 === true;

                  const hasKitchen = ans.kitchenQ1 !== undefined || ans.kitchenQ2 !== undefined || ans.kitchenQ3 !== undefined || ans.kitchenQ4 !== undefined || ans.kitchenQ5 !== undefined;
                  const kitchenRisk = ans.kitchenQ1 === false || ans.kitchenQ2 === false || ans.kitchenQ3 === false || ans.kitchenQ4 === true || ans.kitchenQ5 === true;
                  const hasAnySubTags = hasAir || hasWater || hasPesticides || hasPlastics || hasKitchen;

                  return (
                    <div
                      key={h.id || h._id}
                      className="px-4 py-3 flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-sm font-medium text-slate-800 dark:text-slate-100 flex items-center gap-1.5 truncate">
                            <Clock className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                            {logDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </span>
                          {h.source === 'chatbot' && (
                            <span className="shrink-0 whitespace-nowrap text-[11px] bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 font-medium px-2 py-0.5 rounded-full">
                              AI Log
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {isSafe ? (
                            <span className="inline-flex items-center gap-1 whitespace-nowrap px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {t('environmental.safe', 'Safe (0)')}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 whitespace-nowrap px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300">
                              <ShieldAlert className="w-3.5 h-3.5" />
                              {t('environmental.riskFlagged', { score }, `Risk (${score})`)}
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => handleDeleteLog(h.id || h._id)}
                            aria-label={t('common.delete', 'Delete log')}
                            className="h-8 w-8 inline-flex items-center justify-center hover:bg-rose-50 dark:hover:bg-rose-500/10 text-slate-400 hover:text-rose-500 rounded-lg transition-colors cursor-pointer"
                            title={t('common.delete', 'Delete log')}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {/* Sub-category breakdown tags or fallback notes */}
                      {hasAnySubTags ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {hasAir && (
                            <span className={tagCls(airRisk)}>
                              Air: {airRisk ? 'Risk (-1)' : 'Clean'}
                            </span>
                          )}
                          {hasWater && (
                            <span className={tagCls(waterRisk)}>
                              Water: {waterRisk ? 'Unfiltered (-1)' : 'Filtered'}
                            </span>
                          )}
                          {hasPesticides && (
                            <span className={tagCls(pesticideRisk)}>
                              Pesticides: {pesticideRisk ? 'Risk (-1)' : 'Safe'}
                            </span>
                          )}
                          {hasPlastics && (
                            <span className={tagCls(plasticRisk)}>
                              Plastics: {plasticRisk ? 'Risk (-1)' : 'Plastic-Free'}
                            </span>
                          )}
                          {hasKitchen && (
                            <span className={tagCls(kitchenRisk)}>
                              Kitchen: {kitchenRisk ? 'Risk (-1)' : 'Safe'}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {val?.option || val?.notes || (isSafe ? 'Clean environment, no toxic exposures flagged' : 'Environmental risk flagged')}
                        </div>
                      )}
                    </div>
                  );
                })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: AIR POLLUTION */}
      {currentView === 'air' && (
        <div className="space-y-4 animate-in slide-in-from-right duration-250">
          
          {/* Hero Air Quality Tracking System (At the Top) */}
          <LiveAQIWidget onNavigateToShop={onNavigateToShop} />

          {/* Air Pollution Risk Assessment Questionnaire (Below Hero Tracker) */}
          <div className={`${cardCls} overflow-hidden`}>
            <div className="p-4 flex items-start gap-3">
              <span className="h-10 w-10 shrink-0 rounded-xl bg-cyan-50 dark:bg-cyan-500/10 text-cyan-600 dark:text-cyan-300 flex items-center justify-center">
                <Wind className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">{t('env.airAssessmentTitle', 'Air & Passive Smoke Exposure Assessment')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">{t('env.personalizedRiskQ', 'Personalized Risk Questionnaire')}</p>
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
              {/* Q1 */}
              <div className="p-4">
                <p className={qLabelCls}>{t('env.questionNum', 'Question')} 1</p>
                <p className={qTextCls}>
                  {t('env.airQ1', 'Does your work or daily routine require you to stay outdoors for more than 2 hours on days with poor air quality (AQI > 150)?')}
                </p>
                <div className="flex gap-2">
                  <button 
                    onClick={() => handleAnswerAirQ1(true)}
                    className={pillCls(airQ1 === true, 'bad')}
                  >
                    {t('habits.yesMinus1', 'Yes (-1)')}
                  </button>
                  <button 
                    onClick={() => handleAnswerAirQ1(false)}
                    className={pillCls(airQ1 === false, 'good')}
                  >
                    {t('habits.noZero', 'No (0)')}
                  </button>
                </div>
              </div>

              {/* Question 2 */}
              <div className="p-4">
                <p className={qLabelCls}>{t('env.questionNum', 'Question')} 2</p>
                <p className={qTextCls}>
                  {t('env.airQ2', 'Do you use mosquito coils or burn incense (agarbatti) in closed, unventilated indoor spaces daily?')}
                </p>
                <div className="flex gap-2">
                  <button 
                    onClick={() => handleAnswerAirQ2(true)}
                    className={pillCls(airQ2 === true, 'bad')}
                  >
                    {t('habits.yesMinus1', 'Yes (-1)')}
                  </button>
                  <button 
                    onClick={() => handleAnswerAirQ2(false)}
                    className={pillCls(airQ2 === false, 'good')}
                  >
                    {t('habits.noZero', 'No (0)')}
                  </button>
                </div>
              </div>

              {/* Question 3 */}
              <div className="p-4">
                <p className={qLabelCls}>{t('env.questionNum', 'Question')} 3</p>
                <p className={qTextCls}>
                  {t('env.airQ3', 'Are you regularly exposed to passive second-hand cigarette/bidi smoke at home or in your workplace?')}
                </p>
                <div className="flex gap-2">
                  <button 
                    onClick={() => handleAnswerAirQ3(true)}
                    className={pillCls(airQ3 === true, 'bad')}
                  >
                    {t('habits.yesMinus1', 'Yes (-1)')}
                  </button>
                  <button 
                    onClick={() => handleAnswerAirQ3(false)}
                    className={pillCls(airQ3 === false, 'good')}
                  >
                    {t('habits.noZero', 'No (0)')}
                  </button>
                </div>
              </div>
            </div>

            <div className="p-4 space-y-4 border-t border-slate-100 dark:border-slate-800">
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
              <div className="bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200/80 dark:border-blue-500/25 rounded-xl p-4 space-y-3 animate-in fade-in duration-300">
                <p className="text-[13px] text-slate-700 dark:text-slate-200 leading-relaxed flex items-start gap-2">
                  <Lightbulb className="h-4 w-4 shrink-0 mt-0.5 text-primary dark:text-blue-300" />
                  <span><strong className="font-semibold text-slate-900 dark:text-slate-100">{t('recommendationTitle')}:</strong> {t('env.airExposureRecDesc', 'Reduce your exposure to air pollution and passive second-hand smoke where possible. Use an N95 mask and an air purifier when appropriate.')}</span>
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button 
                    onClick={() => onNavigateToShop?.('N95 Mask')}
                    className="flex items-center gap-2 h-11 px-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors text-left w-full min-w-0"
                  >
                    <ShoppingBag className="h-4 w-4 shrink-0 text-primary dark:text-blue-300" />
                    <span className="text-[13px] font-semibold text-slate-800 dark:text-slate-200 truncate">{t('env.orderN95Masks', 'Order N95 Masks')}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 ml-auto text-slate-400" />
                  </button>
                  <button 
                    onClick={() => onNavigateToShop?.('Air Purifier')}
                    className="flex items-center gap-2 h-11 px-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors text-left w-full min-w-0"
                  >
                    <ShoppingBag className="h-4 w-4 shrink-0 text-primary dark:text-blue-300" />
                    <span className="text-[13px] font-semibold text-slate-800 dark:text-slate-200 truncate">{t('env.orderAirPurifier', 'Order Air Purifier')}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 ml-auto text-slate-400" />
                  </button>
                </div>
              </div>
            )}

            <button 
              onClick={() => setCurrentView('hub')}
              disabled={airQ1 === null || airQ2 === null || airQ3 === null}
              className={primaryBtnCls(airQ1 !== null && airQ2 !== null && airQ3 !== null)}
            >
              {t('env.doneWithAirCategory', 'Done with Air Exposure Category')}
            </button>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: WATER POLLUTION */}
      {currentView === 'water' && (
        <div className="space-y-4 animate-in slide-in-from-right duration-250">
          <div className={`${cardCls} overflow-hidden`}>
            <div className="p-4 flex items-start gap-3 border-b border-slate-100 dark:border-slate-800">
              <span className="h-10 w-10 shrink-0 rounded-xl bg-sky-50 dark:bg-sky-500/10 text-sky-600 dark:text-sky-300 flex items-center justify-center">
                <Droplets className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">{t('env.waterPollution', 'Water Pollution')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">{t('environmental.dualFiltration', 'Dual Filtration: Activated Carbon + RO')}</p>
              </div>
            </div>
            <div className="p-4">
              <p className={qLabelCls}>{t('env.questionNum', 'Question')} 1</p>
              <p className={qTextCls}>
                {t('env.waterQ1', 'Do you know that your regular drinking water is free of carcinogenic contaminants (e.g., heavy metals, pesticides, PFAS)?')}
              </p>
              <div className="flex flex-col gap-2">
                <button 
                  onClick={() => handleAnswerWaterQ1(true)}
                  className={`w-full ${pillCls(waterQ1 === true, 'good')}`}
                >
                  {t('habits.waterFreeZero', 'Yes, it is free (0)')}
                </button>
                <button 
                  onClick={() => handleAnswerWaterQ1(false)}
                  className={`w-full ${pillCls(waterQ1 === false, 'bad')}`}
                >
                  {t('habits.waterNotSureMinus1', 'No / Not sure (-1)')}
                </button>
              </div>
            </div>
          </div>

            {/* Info Symbol & Table Toggle */}
            <div>
              <button 
                onClick={() => setShowWaterInfo(v => !v)}
                className="inline-flex items-center gap-2 h-10 max-w-full px-3.5 text-[13px] font-semibold text-primary dark:text-blue-300 bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200/80 dark:border-blue-500/25 rounded-xl hover:bg-blue-50 dark:hover:bg-blue-500/15 transition-colors"
              >
                <Info className="h-4 w-4 shrink-0" />
                <span className="truncate">{t('waterCarcinogenFaq')}</span>
              </button>
            </div>

            {showWaterInfo && (
              <div className={`${cardCls} overflow-hidden animate-in slide-in-from-top duration-200`}>
                <div className="grid grid-cols-12 bg-slate-50 dark:bg-slate-800/60 px-4 py-3 border-b border-slate-100 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 gap-2">
                  <span className="col-span-4">{t('habits.technology', 'Technology')}</span>
                  <span className="col-span-5">{t('habits.mainPurpose', 'Main Purpose')}</span>
                  <span className="col-span-3 text-right">MitoReboot</span>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  <div className="grid grid-cols-12 px-4 py-3 items-center gap-2">
                    <span className="col-span-4 font-medium text-slate-800 dark:text-slate-100 flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-700 shrink-0" />
                      Candle / Gravity
                    </span>
                    <span className="col-span-5 text-slate-500 dark:text-slate-400">{t('habits.mudDirtCysts', 'Mud, dirt, basic cysts')}</span>
                    <span className="col-span-3 text-right text-rose-600 dark:text-rose-400 font-semibold">{t('habits.noLabel', 'No')}</span>
                  </div>
                  <div className="grid grid-cols-12 px-4 py-3 items-center gap-2">
                    <span className="col-span-4 font-medium text-slate-800 dark:text-slate-100 flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-sky-500 shrink-0" />
                      UV / UF
                    </span>
                    <span className="col-span-5 text-slate-500 dark:text-slate-400">{t('habits.bacteriaVirusesOnly', 'Bacteria & Viruses only')}</span>
                    <span className="col-span-3 text-right text-rose-600 dark:text-rose-400 font-semibold">{t('habits.noLabel', 'No')}</span>
                  </div>
                  <div className="grid grid-cols-12 px-4 py-3 items-center gap-2">
                    <span className="col-span-4 font-medium text-slate-800 dark:text-slate-100 flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-slate-700 dark:bg-slate-400 shrink-0" />
                      Activated Carbon
                    </span>
                    <span className="col-span-5 text-slate-500 dark:text-slate-400">{t('habits.pesticidesChlorineVoc', 'Pesticides, chlorine, VOCs, carcinogens')}</span>
                    <span className="col-span-3 text-right text-emerald-600 dark:text-emerald-400 font-semibold">{t('habits.yesLabel', 'Yes')}</span>
                  </div>
                  <div className="grid grid-cols-12 px-4 py-3 items-center gap-2">
                    <span className="col-span-4 font-medium text-slate-800 dark:text-slate-100 flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-blue-600 shrink-0" />
                      RO (Reverse Osmosis)
                    </span>
                    <span className="col-span-5 text-slate-500 dark:text-slate-400">{t('habits.heavyMetalsArsenic', 'Heavy metals, arsenic, nitrates, microplastics')}</span>
                    <span className="col-span-3 text-right text-emerald-600 dark:text-emerald-400 font-semibold">{t('habits.yesLabel', 'Yes')}</span>
                  </div>
                </div>
              </div>
            )}

            {/* MitoReboot Recommendation Card */}
            <div className="bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200/80 dark:border-blue-500/25 rounded-2xl p-4 space-y-4">
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-xl bg-white dark:bg-slate-900 border border-blue-200/80 dark:border-blue-500/25 flex items-center justify-center shrink-0">
                  <ShieldCheck className="h-5 w-5 text-primary dark:text-blue-300" />
                </div>
                <div className="space-y-1 min-w-0 flex-1">
                  <p className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">{t('habits.mitoRebootRecommendation', 'MitoReboot Official Recommendation')}</p>
                  <p className="text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {t('waterFilterAdvice')}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => onNavigateToShop?.('Water Purifier')}
                className="w-full h-11 px-4 bg-primary hover:bg-primary-dark text-white rounded-xl text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer min-w-0"
              >
                <ShoppingBag className="h-4 w-4 shrink-0" />
                <span className="truncate">{t('orderDualFilter')}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-80" />
              </button>
            </div>

            <button 
              onClick={() => setCurrentView('hub')}
              disabled={waterQ1 === null}
              className={primaryBtnCls(waterQ1 !== null)}
            >
              {t('habits.doneWithWaterCategory', 'Done with Water Pollution Category')}
            </button>
        </div>
      )}

      {/* VIEW 4: PESTICIDES */}
      {currentView === 'pesticides' && (
        <div className="space-y-4 animate-in slide-in-from-right duration-250">
          <div className={`${cardCls} overflow-hidden`}>
            <div className="p-4 flex items-start gap-3 border-b border-slate-100 dark:border-slate-800">
              <span className="h-10 w-10 shrink-0 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
                <Sprout className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">{t('env.pesticidesExposure', 'Pesticides Exposure')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">{t('environmental.produceRisks', 'Non-organic & produce chemical risks')}</p>
              </div>
            </div>
            <div className="p-4">
            <p className={qLabelCls}>{t('env.questionNum', 'Question')} 1</p>
            <p className={qTextCls}>
              {t('env.pesticidesQ1', 'Do you regularly consume conventionally grown produce without taking steps to reduce pesticide residues (e.g., washing thoroughly or choosing lower-residue options when possible)?')}
            </p>
            <div className="flex flex-col gap-2">
              <button 
                onClick={() => handleAnswerPesticidesQ1(true)}
                className={`w-full ${pillCls(pesticidesQ1 === true, 'bad')}`}
              >
                {t('habits.pesticidesConsumeMinus1', 'Yes, I consume without steps (-1)')}
              </button>
              <button 
                onClick={() => handleAnswerPesticidesQ1(false)}
                className={`w-full ${pillCls(pesticidesQ1 === false, 'good')}`}
              >
                {t('habits.pesticidesWashZero', 'No, I wash or choose organic (0)')}
              </button>
            </div>
            </div>
          </div>

            {/* Dirty Dozen Washing Tips Card */}
            <div className="bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 rounded-2xl p-4 space-y-2">
              <h4 className="text-[15px] font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-2">
                <Lightbulb className="h-4 w-4 shrink-0" />
                {t('habits.dirtyDozenWashingTips', 'Dirty Dozen & Residue Washing Tips')}
              </h4>
              <ul className="text-[13px] text-amber-800 dark:text-amber-200 space-y-1.5 list-disc pl-5 leading-relaxed">
                <li>{t('produceWashAdvice')}</li>
                <li>{t('peelSkinsAdvice')}</li>
                <li>{t('dirtyDozenAdvice')}</li>
              </ul>
            </div>

            {pesticidesQ1 !== null && (
              <div className="bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 rounded-2xl p-4 space-y-2 animate-in fade-in duration-200">
                <p className="text-[13px] text-emerald-800 dark:text-emerald-200">
                  {t('habits.organicReducesPesticides', 'Choosing organic produce drastically reduces chemical pesticide residue levels in your diet.')}
                </p>
                <button 
                  onClick={() => onNavigateToShop?.('Pesticide free food')}
                  className="inline-flex items-center gap-1.5 text-[13px] text-emerald-700 dark:text-emerald-300 hover:underline font-semibold text-left"
                >
                  <ShoppingBag className="h-4 w-4 shrink-0" />
                  {t('habits.orderOrganicFood', 'Click here to Order Organic Food')}
                </button>
              </div>
            )}

          <button 
            onClick={() => setCurrentView('hub')}
            disabled={pesticidesQ1 === null}
            className={primaryBtnCls(pesticidesQ1 !== null)}
          >
            {t('habits.doneWithPesticidesCategory', 'Done with Pesticides Category')}
          </button>
        </div>
      )}

      {/* VIEW 5: MICROPLASTICS */}
      {currentView === 'microplastics' && (
        <div className="space-y-4 animate-in slide-in-from-right duration-250">
          <div className={`${cardCls} overflow-hidden`}>
            <div className="p-4 flex items-start gap-3 border-b border-slate-100 dark:border-slate-800">
              <span className="h-10 w-10 shrink-0 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-300 flex items-center justify-center">
                <Package className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">{t('env.microplasticsExposure', 'Microplastics Exposure')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">{t('environmental.heatedContainers', 'Heated food containers & bottled water')}</p>
              </div>
            </div>
            <div className="p-4">
            <p className={qLabelCls}>{t('env.questionNum', 'Question')} 1</p>
            <p className={qTextCls}>
              {t('env.microplasticsQ1', 'Do you regularly drink from plastic water bottles or consume food stored, served, or heated in plastic containers (especially non-food-grade plastics)?')}
            </p>
            <div className="flex flex-col gap-2">
              <button 
                onClick={() => handleAnswerMicroplasticsQ1(true)}
                className={`w-full ${pillCls(microplasticsQ1 === true, 'bad')}`}
              >
                {t('habits.microplasticsRegularMinus1', 'Yes, regularly (-1)')}
              </button>
              <button 
                onClick={() => handleAnswerMicroplasticsQ1(false)}
                className={`w-full ${pillCls(microplasticsQ1 === false, 'good')}`}
              >
                {t('habits.microplasticsAvoidZero', 'No, I avoid plastic containers (0)')}
              </button>
            </div>
            </div>
          </div>

            {/* Plastic Swap Guide Card */}
            <div className={`${cardCls} p-4 space-y-3`}>
              <div className="flex items-center gap-3">
                <span className="h-10 w-10 shrink-0 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <h4 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">
                  {t('habits.safeContainerPlasticSwaps', 'Safe Container Plastic Swaps')}
                </h4>
              </div>
              <div className="grid grid-cols-2 text-[13px] gap-2">
                <div className="bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/25 p-3 rounded-xl text-slate-700 dark:text-slate-200">
                  <span className="flex items-center gap-1 font-semibold text-rose-700 dark:text-rose-300 text-xs mb-1">
                    <XCircle className="h-3.5 w-3.5 shrink-0" />
                    {t('env.avoidHeading', 'Avoid')}
                  </span>
                  {t('habits.avoidPetBottles', 'Disposable PET water bottles, heating plastic in microwaves, plastic tea bags.')}
                </div>
                <div className="bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 p-3 rounded-xl text-slate-700 dark:text-slate-200">
                  <span className="flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300 text-xs mb-1">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    {t('env.chooseHeading', 'Choose')}
                  </span>
                  {t('habits.chooseGlassBottles', 'Borosilicate glass bottles, food-grade stainless steel containers, ceramic dinnerware.')}
                </div>
              </div>
            </div>

            {microplasticsQ1 !== null && (
              <div className="bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200/80 dark:border-blue-500/25 rounded-2xl p-4 space-y-2 animate-in fade-in duration-200">
                <p className="text-[13px] text-slate-700 dark:text-slate-200">
                  {t('habits.swapPlasticStorage', 'Swap plastic storage for premium borosilicate glass or stainless steel containers.')}
                </p>
                <button 
                  onClick={() => onNavigateToShop?.('Safe kitchen')}
                  className="inline-flex items-center gap-1.5 text-[13px] text-primary dark:text-blue-300 hover:underline font-semibold text-left"
                >
                  <ShoppingBag className="h-4 w-4 shrink-0" />
                  {t('habits.orderPlasticFreeProducts', 'Click here to Order Plastic-Free Products')}
                </button>
              </div>
            )}

          <button 
            onClick={() => setCurrentView('hub')}
            disabled={microplasticsQ1 === null}
            className={primaryBtnCls(microplasticsQ1 !== null)}
          >
            {t('habits.doneWithMicroplasticsCategory', 'Done with Microplastics Category')}
          </button>
        </div>
      )}

      {/* VIEW 6: CHECK YOUR KITCHEN AUDIT */}
      {currentView === 'kitchen' && (
        <div className="space-y-4 animate-in slide-in-from-right duration-250">
          <div className={`${cardCls} overflow-hidden`}>
          <div className="p-4 flex items-start gap-3 border-b border-slate-100 dark:border-slate-800">
            <span className="h-10 w-10 shrink-0 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-300 flex items-center justify-center">
              <ChefHat className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">{t('env.checkYourKitchen', 'Check Your Kitchen')}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('env.checkKitchenDesc', 'Audit water cans, synthetic non-stick cookware exposure, and plastic commodity storage.')}</p>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {/* Question 1 */}
            <div className="p-4">
              <p className={qLabelCls}>{t('env.questionNum', 'Question')} 1</p>
              <p className={qTextCls}>
                {t('habits.isDrinkingWater', 'Is your drinking water')} <strong className="font-semibold">{t('notInPlasticCan')}</strong>?
              </p>
              <div className="flex gap-2">
                <button 
                  onClick={() => handleAnswerKitchenQ1(true)}
                  className={pillCls(kitchenQ1 === true, 'good')}
                >
                  {t('habits.yesSafeZero', 'Yes (Safe - 0)')}
                </button>
                <button 
                  onClick={() => handleAnswerKitchenQ1(false)}
                  className={pillCls(kitchenQ1 === false, 'bad')}
                >
                  {t('habits.noRiskMinus1', 'No (Risk -1)')}
                </button>
              </div>
            </div>

            {/* Question 2 */}
            <div className="p-4">
              <p className={qLabelCls}>{t('env.questionNum', 'Question')} 2</p>
              <p className={qTextCls}>
                {t('habits.areUtensils', 'Are utensils like')} <strong className="font-semibold">{t('naturalCookware')}</strong> ({t('castIronDesc', 'iron, brass, or clay, avoiding synthetic non-stick coatings')})?
              </p>
              <div className="flex gap-2">
                <button 
                  onClick={() => handleAnswerKitchenQ2(true)}
                  className={pillCls(kitchenQ2 === true, 'good')}
                >
                  {t('habits.yesSafeZero', 'Yes (Safe - 0)')}
                </button>
                <button 
                  onClick={() => handleAnswerKitchenQ2(false)}
                  className={pillCls(kitchenQ2 === false, 'bad')}
                >
                  {t('habits.noRiskMinus1', 'No (Risk -1)')}
                </button>
              </div>
            </div>

            {/* Question 3 */}
            <div className="p-4">
              <p className={qLabelCls}>{t('env.questionNum', 'Question')} 3</p>
              <p className={qTextCls}>
                {t('habits.areCommodities', 'Are commodities and ingredients')} <strong className="font-semibold">{t('nonPlasticContainers')}</strong> ({t('glassStainlessDesc', 'glass, stainless steel, ceramic')})?
              </p>
              <div className="flex gap-2">
                <button 
                  onClick={() => handleAnswerKitchenQ3(true)}
                  className={pillCls(kitchenQ3 === true, 'good')}
                >
                  {t('habits.yesSafeZero', 'Yes (Safe - 0)')}
                </button>
                <button 
                  onClick={() => handleAnswerKitchenQ3(false)}
                  className={pillCls(kitchenQ3 === false, 'bad')}
                >
                  {t('habits.noRiskMinus1', 'No (Risk -1)')}
                </button>
              </div>
            </div>

            {/* Question 4 */}
            <div className="p-4">
              <p className={qLabelCls}>{t('env.questionNum', 'Question')} 4</p>
              <p className={qTextCls}>
                {t('kitchen.q4Text', 'Did you eat high temperature cooked meat (pan frying or grilling) or heavily browned foods like darkly toasted bread, deep brown/black deeply fried vegetables or chips?')}
              </p>
              <div className="flex gap-2">
                <button 
                  onClick={() => handleAnswerKitchenQ4(false)}
                  className={pillCls(kitchenQ4 === false, 'good')}
                >
                  {t('habits.noSafeZero', 'No (Safe - 0)')}
                </button>
                <button 
                  onClick={() => handleAnswerKitchenQ4(true)}
                  className={pillCls(kitchenQ4 === true, 'bad')}
                >
                  {t('habits.yesRiskMinus1', 'Yes (Risk -1)')}
                </button>
              </div>
            </div>

            {/* Question 5 */}
            <div className="p-4">
              <p className={qLabelCls}>{t('env.questionNum', 'Question')} 5</p>
              <p className={qTextCls}>
                {t('kitchen.q5Text', 'Did you cook or consume smoked or salted fish (high nitrosamines)?')}
              </p>
              <div className="flex gap-2">
                <button 
                  onClick={() => handleAnswerKitchenQ5(false)}
                  className={pillCls(kitchenQ5 === false, 'good')}
                >
                  {t('habits.noSafeZero', 'No (Safe - 0)')}
                </button>
                <button 
                  onClick={() => handleAnswerKitchenQ5(true)}
                  className={pillCls(kitchenQ5 === true, 'bad')}
                >
                  {t('habits.yesRiskMinus1', 'Yes (Risk -1)')}
                </button>
              </div>
            </div>
          </div>
          </div>

          {/* Kitchen Best Practices Card */}
          <div className="bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 rounded-2xl p-4 space-y-2">
            <h4 className="text-[15px] font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <ChefHat className="h-4 w-4 shrink-0" />
              {t('env.naturalKitchenGuidelines', 'Natural Kitchen & Utensil Guidelines')}
            </h4>
            <ul className="text-[13px] text-emerald-800 dark:text-emerald-200 space-y-1.5 list-disc pl-5 leading-relaxed">
              <li><strong className="font-semibold">{t('castIronBrassTava')}</strong>: {t('castIronDesc')}</li>
              <li><strong className="font-semibold">{t('nonPlasticWaterStorage')}</strong>: {t('nonPlasticWaterDesc')}</li>
              <li><strong className="font-semibold">{t('glassStainlessJars')}</strong>: {t('glassStainlessDesc')}</li>
            </ul>
          </div>

          {(kitchenQ1 !== null || kitchenQ2 !== null || kitchenQ3 !== null) && (
            <div className="bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200/80 dark:border-blue-500/25 rounded-2xl p-4 space-y-2 animate-in fade-in duration-200">
              <p className="text-[13px] text-slate-700 dark:text-slate-200">
                {t('env.lookingForPlasticFree', 'Looking for plastic-free stainless steel or glass kitchen storage containers?')}
              </p>
              <button 
                onClick={() => onNavigateToShop?.('Safe kitchen')}
                className="inline-flex items-center gap-1.5 text-[13px] text-primary dark:text-blue-300 hover:underline font-semibold text-left cursor-pointer"
              >
                <ShoppingBag className="h-4 w-4 shrink-0" />
                {t('orderPlasticFreeKitchen')}
              </button>
            </div>
          )}

          <button 
            onClick={() => setCurrentView('hub')}
            disabled={kitchenQ1 === null && kitchenQ2 === null && kitchenQ3 === null}
            className={primaryBtnCls(kitchenQ1 !== null || kitchenQ2 !== null || kitchenQ3 !== null)}
          >
            {t('env.doneWithKitchenCategory', 'Done with Kitchen Category')}
          </button>
        </div>
      )}

      {showAirModal && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-2xl p-5 max-w-sm w-full text-center space-y-3 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)]">
            <div className="h-12 w-12 rounded-xl bg-cyan-50 dark:bg-cyan-500/10 text-cyan-600 dark:text-cyan-300 flex items-center justify-center mx-auto">
              <Wind className="h-6 w-6" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{t('env.airSafetyRecs', 'Air Safety Recommendations')}</h3>
            <p className="text-[13px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {t('env.airSafetyDesc', 'Reduce your exposure to air pollution where possible. Use an N95 mask and an air purifier when appropriate.')}
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                onClick={() => {
                  setShowAirModal(false);
                  onNavigateToShop?.('N95 Mask');
                }}
                className="h-11 px-3 bg-primary hover:bg-primary-dark text-white font-semibold rounded-xl text-sm transition-colors whitespace-nowrap truncate cursor-pointer"
              >
                <span>{t('masksN95')}</span>
              </button>
              <button
                onClick={() => {
                  setShowAirModal(false);
                  onNavigateToShop?.('Air Purifier');
                }}
                className="h-11 px-3 bg-primary hover:bg-primary-dark text-white font-semibold rounded-xl text-sm transition-colors whitespace-nowrap truncate cursor-pointer"
              >
                <span>{t('airPurifier')}</span>
              </button>
            </div>
            <button
              onClick={() => setShowAirModal(false)}
              className="w-full h-11 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold rounded-xl text-sm transition-colors"
            >
              {t('common.dismiss', 'Dismiss')}
            </button>
          </div>
        </div>
      )}

    </div>
  );
};
