import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { Calendar, Activity, Scale, AlertCircle, Plus, History, ChevronRight, X, CalendarHeart } from 'lucide-react';
import { Card, SectionTitle, YesNoToggle, TalkToDoctorCard, StressTracker, ConditionSaveButton, ConditionHistoryModal } from './shared/ConditionUI';
import { triggerHealthInsightNotification } from '../utils/notificationScheduler';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { HabitsService, type HabitLog } from '../services/habitsService';
import { toLocalDateStr } from '../utils/localDate';

const LOCALE_MAP: Record<string, string> = {
  en: 'en-US',
  ta: 'ta-IN',
  te: 'te-IN',
  kn: 'kn-IN',
  hi: 'hi-IN'
};

export const PCODModule: React.FC = () => {
  const { t, language } = useLanguage();
  const { apiUrl, token, user } = useAuth();
  const activeLocale = LOCALE_MAP[language] || 'en-US';
  const [showPeriodHistoryModal, setShowPeriodHistoryModal] = useState<boolean>(false);
  const [showDailyHistoryModal, setShowDailyHistoryModal] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [historyLogs, setHistoryLogs] = useState<HabitLog[]>([]);

  const [height, setHeight] = useState<string>(() => localStorage.getItem('mito_pcod_height') || '');
  const [weight, setWeight] = useState<string>(() => localStorage.getItem('mito_pcod_weight') || '');
  const [exercised, setExercised] = useState<boolean | null>(() => {
    if (localStorage.getItem('mito_pcod_date') !== new Date().toDateString()) return null;
    const val = localStorage.getItem('mito_pcod_exercised');
    return val === null ? null : val === 'true';
  });
  const [ateJunk, setAteJunk] = useState<boolean | null>(() => {
    if (localStorage.getItem('mito_pcod_date') !== new Date().toDateString()) return null;
    const val = localStorage.getItem('mito_pcod_junk');
    return val === null ? null : val === 'true';
  });
  const [slept8, setSlept8] = useState<boolean | null>(() => {
    if (localStorage.getItem('mito_pcod_date') !== new Date().toDateString()) return null;
    const val = localStorage.getItem('mito_pcod_slept8');
    return val === null ? null : val === 'true';
  });
  const [stress, setStress] = useState<number>(() => {
    if (localStorage.getItem('mito_pcod_date') !== new Date().toDateString()) return 5;
    return Number(localStorage.getItem('mito_pcod_stress')) || 5;
  });
  const [hirsutism, setHirsutism] = useState<boolean | null>(() => {
    if (localStorage.getItem('mito_pcod_date') !== new Date().toDateString()) return null;
    const val = localStorage.getItem('mito_pcod_hirsutism');
    return val === null ? null : val === 'true';
  });
  const [periodDates, setPeriodDates] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('mito_pcod_periods') || '[]');
    } catch {
      return [];
    }
  });
  const [newPeriodDate, setNewPeriodDate] = useState<string>(() => toLocalDateStr());

  // Check if today has already been logged
  const isLoggedToday = useMemo(() => {
    const today = new Date().toDateString();
    return historyLogs.some(l => new Date(l.timestamp || (l as any).createdAt).toDateString() === today);
  }, [historyLogs]);

  const hasAnsweredDaily = exercised !== null || ateJunk !== null || slept8 !== null;

  // Load from backend on mount
  const loadHistory = useCallback(async () => {
    if (!token) return;
    try {
      const logs = await HabitsService.getRecentHabits(apiUrl, token, 'pcod', 365);
      setHistoryLogs(logs || []);
      if (logs && logs.length > 0) {
        // 1. Persistent medical & profile history (height, weight, periodDates)
        for (const log of logs) {
          const val = log.value;
          if (val) {
            if (val.height && !localStorage.getItem('mito_pcod_height')) setHeight(val.height);
            if (val.weight && !localStorage.getItem('mito_pcod_weight')) setWeight(val.weight);
            if (val.periodDates && Array.isArray(val.periodDates)) {
              setPeriodDates(prev => {
                const set = new Set([...val.periodDates, ...prev]);
                return Array.from(set).sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
              });
            }
            break;
          }
        }

        // 2. Daily habits ONLY from today's log
        const currentToday = new Date().toDateString();
        const todayLog = logs.find(l => new Date(l.timestamp || (l as any).createdAt).toDateString() === currentToday);
        if (todayLog?.value) {
          const val = todayLog.value;
          if (val.exercised !== undefined) setExercised(val.exercised);
          if (val.ateJunk !== undefined) setAteJunk(val.ateJunk);
          if (val.slept8 !== undefined) setSlept8(val.slept8);
          if (val.stress !== undefined) setStress(Number(val.stress));
          if (val.hirsutism !== undefined) setHirsutism(val.hirsutism);
          setLastSaved(new Date(todayLog.timestamp || (todayLog as any).createdAt));
        } else if (localStorage.getItem('mito_pcod_date') !== currentToday) {
          // Reset daily answers for fresh day
          setExercised(null);
          setAteJunk(null);
          setSlept8(null);
          setStress(5);
          setHirsutism(null);
        }
      }
    } catch (e) {
      console.error('Failed to load PCOD history from cloud', e);
    }
  }, [apiUrl, token]);

  useEffect(() => {
    if (user?.id && token) {
      loadHistory();
    }
  }, [user?.id, token, loadHistory]);

  const handleSave = async () => {
    if (!token) return;
    try {
      setIsSaving(true);
      const payload = {
        height,
        weight,
        exercised,
        ateJunk,
        slept8,
        stress,
        hirsutism,
        periodDates,
        dailyScore,
        bmi
      };
      await HabitsService.logHabit(apiUrl, token, 'pcod', payload);
      setLastSaved(new Date());
      await loadHistory();
    } catch (err) {
      console.error('Failed to save PCOD log', err);
      alert(t('common.saveFailed', 'Could not save. Please check your connection and try again.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteHistoryLog = async (id: string) => {
    if (!token) return;
    try {
      await HabitsService.deleteHabit(apiUrl, token, id);
      await loadHistory();
    } catch (err) {
      console.error('Failed to delete PCOD habit log', err);
    }
  };

  // Persist state to local cache (date-stamped)
  useEffect(() => { localStorage.setItem('mito_pcod_height', height); }, [height]);
  useEffect(() => { localStorage.setItem('mito_pcod_weight', weight); }, [weight]);
  useEffect(() => {
    const today = new Date().toDateString();
    if (exercised !== null || ateJunk !== null || slept8 !== null || hirsutism !== null) {
      localStorage.setItem('mito_pcod_date', today);
    }
    if (exercised !== null) localStorage.setItem('mito_pcod_exercised', String(exercised));
  }, [exercised, ateJunk, slept8, hirsutism]);
  useEffect(() => { if (ateJunk !== null) localStorage.setItem('mito_pcod_junk', String(ateJunk)); }, [ateJunk]);
  useEffect(() => { if (slept8 !== null) localStorage.setItem('mito_pcod_slept8', String(slept8)); }, [slept8]);
  useEffect(() => { localStorage.setItem('mito_pcod_stress', String(stress)); }, [stress]);
  useEffect(() => { if (hirsutism !== null) localStorage.setItem('mito_pcod_hirsutism', String(hirsutism)); }, [hirsutism]);
  useEffect(() => { localStorage.setItem('mito_pcod_periods', JSON.stringify(periodDates)); }, [periodDates]);

  // BMI Calculation
  const bmi = useMemo(() => {
    const h = parseFloat(height) / 100;
    const w = parseFloat(weight);
    if (!h || !w || h <= 0 || w <= 0) return null;
    return w / (h * h);
  }, [height, weight]);

  const bmiCategory = (b: number | null) => {
    if (b == null) return { label: t('protocols.enterDetails', 'Enter details'), color: '#94A3B8', bg: 'bg-slate-100 dark:bg-slate-800' };
    if (b < 18.5) return { label: t('protocols.underweight'), color: '#F59E0B', bg: 'bg-amber-50 dark:bg-amber-950/40 text-amber-600' };
    if (b < 25) return { label: t('protocols.optimalBmi'), color: '#10B981', bg: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600' };
    if (b < 30) return { label: t('protocols.overweight'), color: '#F59E0B', bg: 'bg-amber-50 dark:bg-amber-950/40 text-amber-600' };
    return { label: t('protocols.obese'), color: '#EF4444', bg: 'bg-rose-50 dark:bg-rose-950/40 text-rose-600' };
  };
  const bmiCat = bmiCategory(bmi);

  // Daily Score
  const dailyScore = useMemo(() => {
    let s = 0;
    if (exercised === true) s += 1;
    if (exercised === false) s -= 1;
    if (ateJunk === true) s -= 1;
    if (ateJunk === false) s += 1;
    if (slept8 === true) s += 1;
    if (slept8 === false) s -= 1;
    s += stress <= 5 ? 1 : -1;
    return s;
  }, [exercised, ateJunk, slept8, stress]);

  // Period Cycle Stats
  const cycleStats = useMemo(() => {
    if (periodDates.length < 2) return { avgLength: null, nextPredicted: null };
    const dates = periodDates.map(d => new Date(d).getTime()).sort((a, b) => a - b);
    const gaps: number[] = [];
    for (let i = 1; i < dates.length; i++) {
      gaps.push((dates[i] - dates[i - 1]) / (1000 * 60 * 60 * 24));
    }
    const recent = gaps.slice(-6);
    const avg = recent.reduce((a, b) => a + b, 0) / recent.length;
    const last = dates[dates.length - 1];
    const next = new Date(last);
    next.setDate(next.getDate() + Math.round(avg));
    return { avgLength: avg, nextPredicted: next };
  }, [periodDates]);

  // Period dates used to stay only on this device until the daily save, and deleted ones came
  // back from the cloud copy. Save as soon as the list changes.
  const periodDatesDirtyRef = useRef(false);
  useEffect(() => {
    if (!periodDatesDirtyRef.current) return;
    periodDatesDirtyRef.current = false;
    handleSave();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodDates]);

  const logPeriod = () => {
    if (!newPeriodDate) return;
    periodDatesDirtyRef.current = true;
    const updatedDates = [...new Set([...periodDates, newPeriodDate])].sort();
    setPeriodDates(updatedDates);
    setNewPeriodDate(toLocalDateStr());

    // Check if cycle interval is irregular (> 35 days)
    if (updatedDates.length >= 2) {
      const dates = updatedDates.map(d => new Date(d).getTime()).sort((a, b) => a - b);
      const lastGap = (dates[dates.length - 1] - dates[dates.length - 2]) / (1000 * 60 * 60 * 24);
      if (lastGap > 35) {
        triggerHealthInsightNotification({
          category: 'PCOS_IRREGULAR',
          metricValue: Math.round(lastGap)
        });
      }
    }
  };

  const removePeriodDate = (dStr: string) => {
    periodDatesDirtyRef.current = true;
    setPeriodDates(prev => prev.filter(d => d !== dStr));
  };

  return (
    <div className="space-y-5">
      {/* Module Title Banner */}
      <div className="bg-gradient-to-r from-pink-600 via-rose-600 to-purple-600 rounded-3xl p-6 text-white shadow-xl">
        <div className="flex items-center gap-2 mb-1.5">
          <CalendarHeart className="h-5 w-5 text-pink-200" />
          <span className="text-xs font-black uppercase tracking-widest text-pink-100">{t('protocols.hormonalCycleDefense')}</span>
        </div>
        <h1 className="text-xl font-black tracking-tight text-white">{t('protocols.pcodProtocol')}</h1>
        <p className="text-xs text-pink-100/90 mt-1 leading-relaxed max-w-xl">
          {t('protocols.pcodSubtitle')}
        </p>

        {/* Daily Score Indicator */}
        <div className="mt-4 pt-4 border-t border-white/20 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-pink-100">{t('protocols.pcodScoreLabel')}</span>
            <span className={`text-[9.5px] font-black px-2 py-0.5 rounded-full ${
              isLoggedToday 
                ? 'bg-emerald-500/30 text-emerald-100' 
                : hasAnsweredDaily 
                  ? 'bg-amber-500/30 text-amber-100'
                  : 'bg-white/10 text-pink-200'
            }`}>
              {isLoggedToday ? t('common.loggedTodayBadge', 'Logged Today') : hasAnsweredDaily ? t('common.previewUnsaved', 'Preview (Unsaved)') : t('common.notLoggedToday', 'Not Logged Today')}
            </span>
          </div>
          <span className="text-lg font-black bg-white/20 px-3.5 py-1 rounded-xl backdrop-blur-md">
            {!hasAnsweredDaily && !isLoggedToday ? '--' : (dailyScore > 0 ? `+${dailyScore}` : dailyScore)}
          </span>
        </div>
      </div>

      <ConditionSaveButton
        onSave={handleSave}
        isSaving={isSaving}
        lastSaved={lastSaved}
        saveButtonText={t('protocols.savePcodEntry', "Save Today's Entry")}
        onViewHistory={() => setShowDailyHistoryModal(true)}
        historyCount={historyLogs.length}
        isLoggedToday={isLoggedToday}
      />

      {/* Height, Weight & BMI */}
      <Card>
        <SectionTitle icon={Scale}>{t('protocols.metabolicBMI')}</SectionTitle>
        <div className="grid grid-cols-2 gap-3 mb-3">
          <div>
            <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block mb-1">{t('protocols.heightCm')}</label>
            <input
              type="number"
              value={height}
              onChange={(e) => setHeight(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-pink-500"
              placeholder="e.g. 162"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block mb-1">{t('protocols.weightKg')}</label>
            <input
              type="number"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-pink-500"
              placeholder="e.g. 68"
            />
          </div>
        </div>
        {bmi !== null && (
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-400">{t('protocols.cardiovascularBMI')}:</span>
            <span className={`text-xs font-black px-3 py-1 rounded-xl ${bmiCat.bg}`}>
              {bmi.toFixed(1)} · {bmiCat.label}
            </span>
          </div>
        )}
      </Card>

      {/* Daily Habits */}
      <Card>
        <SectionTitle icon={Activity}>{t('protocols.dailyHormonalHabits')}</SectionTitle>
        <YesNoToggle label={t('protocols.exercised20Min')} value={exercised} onChange={setExercised} goodAnswer={true} />
        <YesNoToggle label={t('protocols.ateJunkUltra')} value={ateJunk} onChange={setAteJunk} goodAnswer={false} />
        <YesNoToggle label={t('protocols.slept8Hours')} value={slept8} onChange={setSlept8} goodAnswer={true} />
        <div className="pt-2">
          <StressTracker value={stress} onChange={setStress} />
        </div>
      </Card>

      {/* Menstrual Period Tracker & Cycle Predictor */}
      <Card>
        <SectionTitle icon={Calendar}>{t('protocols.periodTracker')}</SectionTitle>
        <div className="flex gap-2 mb-3">
          <input
            type="date"
            value={newPeriodDate}
            onChange={(e) => setNewPeriodDate(e.target.value)}
            className="flex-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-pink-500"
          />
          <button
            type="button"
            onClick={logPeriod}
            className="px-4 py-2 bg-pink-600 hover:bg-pink-700 text-white text-xs font-black rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5 shrink-0"
          >
            <Plus className="h-4 w-4" /> {t('protocols.logPeriod')}
          </button>
        </div>

        {/* Prediction Summary Card */}
        {cycleStats.avgLength ? (
          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-pink-50 via-rose-50 to-purple-50 dark:from-pink-950/30 dark:via-rose-950/20 dark:to-purple-950/30 border border-pink-200/80 dark:border-pink-900/40 text-xs font-bold text-pink-950 dark:text-pink-200 mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[10px] text-pink-500 font-bold uppercase tracking-wider block">{t('protocols.avgCycle')}</span>
              <span className="text-sm font-black text-pink-700 dark:text-pink-300">{Math.round(cycleStats.avgLength)} {t('habits.days')}</span>
            </div>
            <div className="h-7 w-[1px] bg-pink-200 dark:bg-pink-800/60 hidden sm:block"></div>
            <div>
              <span className="text-[10px] text-purple-500 font-bold uppercase tracking-wider block">{t('protocols.nextPredictedPeriod')}</span>
              <span className="text-sm font-black text-purple-700 dark:text-purple-300">{cycleStats.nextPredicted?.toLocaleDateString(activeLocale, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
            </div>
          </div>
        ) : (
          <p className="text-[11px] text-slate-400 dark:text-slate-500 italic mb-3">
            {t('protocols.periodEmpty')}
          </p>
        )}

        {/* Compact History Trigger Bar */}
        {periodDates.length > 0 && (
          <button
            type="button"
            onClick={() => setShowPeriodHistoryModal(true)}
            className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 hover:border-pink-300 dark:hover:border-pink-800 transition-all flex items-center justify-between gap-2 group cursor-pointer text-left"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-8 w-8 rounded-xl bg-pink-100 dark:bg-pink-900/50 text-pink-600 dark:text-pink-300 flex items-center justify-center shrink-0">
                <History className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {t('protocols.periodHistory', { count: periodDates.length })}
                </p>
                <p className="text-[10.5px] text-slate-400 truncate">
                  {t('protocols.latest')}: {new Date(periodDates.slice().sort((a,b) => new Date(b).getTime() - new Date(a).getTime())[0]).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric', year: 'numeric' })}
                </p>
              </div>
            </div>
            <span className="text-xs font-bold text-pink-600 dark:text-pink-400 flex items-center gap-0.5 shrink-0 group-hover:translate-x-0.5 transition-transform">
              {t('protocols.viewAllHistory', 'View All History')} <ChevronRight className="h-4 w-4" />
            </span>
          </button>
        )}
      </Card>

      {/* Full Period History & Analytics Modal */}
      {showPeriodHistoryModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[999] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-xl bg-pink-100 dark:bg-pink-900/50 text-pink-600 dark:text-pink-300 flex items-center justify-center">
                  <Calendar className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-800 dark:text-slate-100">{t('protocols.periodTracker')}</h3>
                  <p className="text-[10.5px] text-slate-400">{t('protocols.allRecordedCyclesDesc', 'All recorded menstrual cycles & regularity')}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPeriodHistoryModal(false)}
                className="h-8 w-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Quick Metrics Cards */}
            {periodDates.length >= 2 && (
              <div className="grid grid-cols-3 gap-2 my-3.5">
                <div className="p-2.5 rounded-2xl bg-pink-50/70 dark:bg-pink-950/30 border border-pink-100 dark:border-pink-900/40 text-center">
                  <span className="text-[9px] font-extrabold uppercase text-pink-500 block">{t('protocols.totalLogs')}</span>
                  <span className="text-base font-black text-pink-700 dark:text-pink-300">{periodDates.length}</span>
                </div>
                <div className="p-2.5 rounded-2xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900/40 text-center">
                  <span className="text-[9px] font-extrabold uppercase text-purple-500 block">{t('protocols.avgDuration')}</span>
                  <span className="text-base font-black text-purple-700 dark:text-purple-300">{Math.round(cycleStats.avgLength || 0)}d</span>
                </div>
                <div className="p-2.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40 text-center">
                  <span className="text-[9px] font-extrabold uppercase text-indigo-500 block">{t('protocols.nextPredictedPeriod')}</span>
                  <span className="text-xs font-black text-indigo-700 dark:text-indigo-300 mt-1 block">
                    {cycleStats.nextPredicted ? cycleStats.nextPredicted.toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' }) : '--'}
                  </span>
                </div>
              </div>
            )}

            {/* Scrollable Timeline List */}
            <div className="flex-1 overflow-y-auto space-y-2 py-2 pr-1">
              {periodDates
                .slice()
                .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())
                .map((dStr, idx, arr) => {
                  const currentDate = new Date(dStr);
                  const prevDateStr = arr[idx + 1];
                  const cycleDays = prevDateStr
                    ? Math.round((currentDate.getTime() - new Date(prevDateStr).getTime()) / (1000 * 60 * 60 * 24))
                    : null;

                  return (
                    <div
                      key={dStr}
                      className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-pink-500 to-rose-500 text-white flex flex-col items-center justify-center shrink-0 shadow-xs">
                          <span className="text-[9px] font-semibold leading-none uppercase">{currentDate.toLocaleString(activeLocale, { month: 'short' })}</span>
                          <span className="text-xs font-black leading-none mt-0.5">{currentDate.getDate()}</span>
                        </div>
                        <div className="min-w-0">
                          <p className="font-extrabold text-slate-900 dark:text-slate-100 text-xs">
                            {currentDate.toLocaleDateString(activeLocale, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                          </p>
                          {cycleDays !== null ? (
                            <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1.5">
                              <span>{t('protocols.cycleGap', { days: cycleDays })}</span>
                              <span className={`text-[9.5px] font-black px-2 py-0.5 rounded-md ${
                                cycleDays >= 21 && cycleDays <= 35
                                  ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                              }`}>
                                {cycleDays >= 21 && cycleDays <= 35 ? t('protocols.regular') : t('protocols.varied')}
                              </span>
                            </p>
                          ) : (
                            <p className="text-[10px] text-slate-400 italic mt-0.5">{t('protocols.baselineRecorded')}</p>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => removePeriodDate(dStr)}
                        className="h-7 w-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 flex items-center justify-center text-xs font-bold transition-all cursor-pointer shrink-0"
                        title={t('common.delete')}
                      >
                        ✕
                      </button>
                    </div>
                  );
                })}
            </div>

            {/* Modal Footer */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 mt-2">
              <button
                type="button"
                onClick={() => setShowPeriodHistoryModal(false)}
                className="w-full py-2.5 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-black rounded-xl cursor-pointer hover:opacity-95 transition-opacity"
              >
                {t('protocols.closeHistory')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Symptom Check-in */}
      <Card>
        <SectionTitle icon={AlertCircle}>{t('protocols.symptomCheckIn')}</SectionTitle>
        <YesNoToggle
          label={t('protocols.hirsutismLabel')}
          sublabel={t('protocols.hirsutismSub')}
          value={hirsutism}
          onChange={setHirsutism}
          goodAnswer={false}
        />
      </Card>

      {/* Doctor Advice Card */}
      <TalkToDoctorCard
        specialty={t('protocols.gynaecologist')}
        note={t('protocols.pcodDoctorNote')}
      />

      {/* Global PCOD Daily History Modal */}
      <ConditionHistoryModal
        title={t('protocols.pcodHistoryTitle', 'PCOD / PCOS Health Tracking History')}
        isOpen={showDailyHistoryModal}
        onClose={() => setShowDailyHistoryModal(false)}
        logs={historyLogs}
        onDelete={handleDeleteHistoryLog}
        activeLocale={activeLocale}
        renderLogDetails={(val) => {
          if (!val) return null;
          return (
            <div className="space-y-1.5 mt-1 text-[11px] text-slate-600 dark:text-slate-300">
              <div className="flex flex-wrap items-center gap-2">
                {val.dailyScore !== undefined && (
                  <span className="font-black px-2 py-0.5 rounded-md text-pink-600 bg-pink-50 dark:bg-pink-950/40">
                    Daily Score: {val.dailyScore > 0 ? `+${val.dailyScore}` : val.dailyScore}
                  </span>
                )}
                {val.stress !== undefined && (
                  <span className="px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/40 text-purple-600">
                    Stress: {val.stress}/10
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1 text-[10.5px] pt-1">
                {val.height && val.weight && (
                  <span>Weight/Height: <b>{val.weight}kg / {val.height}cm</b></span>
                )}
                {val.exercised !== undefined && (
                  <span>Exercise: <b>{val.exercised ? 'Yes' : 'No'}</b></span>
                )}
                {val.ateJunk !== undefined && (
                  <span>Junk Food: <b>{val.ateJunk ? 'Yes' : 'No'}</b></span>
                )}
                {val.slept8 !== undefined && (
                  <span>8h Sleep: <b>{val.slept8 ? 'Yes' : 'No'}</b></span>
                )}
                {val.hirsutism !== undefined && (
                  <span>Excess Hair/Acne: <b>{val.hirsutism ? 'Yes' : 'No'}</b></span>
                )}
              </div>
              {Array.isArray(val.periodDates) && val.periodDates.length > 0 && (
                <div className="pt-1.5 text-[10.5px] text-pink-600 dark:text-pink-400 font-bold border-t border-slate-100 dark:border-slate-800">
                  Logged Period Dates: {val.periodDates.slice(0, 4).join(', ')}
                </div>
              )}
            </div>
          );
        }}
      />
    </div>
  );
};
