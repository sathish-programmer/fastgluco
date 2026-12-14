import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Flower2, Calendar, Activity, Scale, AlertCircle, Plus, History, ChevronRight, X } from 'lucide-react';
import { Card, SectionTitle, YesNoToggle, TalkToDoctorCard, StressTracker, ConditionSaveButton, ConditionHistoryModal } from './shared/ConditionUI';
import { triggerHealthInsightNotification } from '../utils/notificationScheduler';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { HabitsService, type HabitLog } from '../services/habitsService';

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
  const [newPeriodDate, setNewPeriodDate] = useState<string>('');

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

  const logPeriod = () => {
    if (!newPeriodDate) return;
    const updatedDates = [...new Set([...periodDates, newPeriodDate])].sort();
    setPeriodDates(updatedDates);
    setNewPeriodDate('');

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
    setPeriodDates(prev => prev.filter(d => d !== dStr));
  };

  return (
    <div className="space-y-5">
      {/* Module Title Banner */}
      <div className="rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] p-4">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-pink-50 dark:bg-pink-500/15 text-pink-600 dark:text-pink-300 flex items-center justify-center shrink-0">
            <Flower2 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-pink-600 dark:text-pink-300">{t('protocols.hormonalCycleDefense')}</p>
            <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-50 leading-snug">{t('protocols.pcodProtocol')}</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed max-w-xl">
              {t('protocols.pcodSubtitle')}
            </p>
          </div>
        </div>

        {/* Daily Score Indicator */}
        <div className="mt-4 p-3 rounded-xl bg-pink-50/70 border border-pink-200/80 dark:bg-pink-500/10 dark:border-pink-500/25 flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="text-sm font-semibold text-pink-700 dark:text-pink-300">{t('protocols.pcodScoreLabel')}</span>
            <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
              isLoggedToday 
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' 
                : hasAnsweredDaily 
                  ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
            }`}>
              {isLoggedToday ? t('common.loggedTodayBadge', 'Logged Today') : hasAnsweredDaily ? t('common.previewUnsaved', 'Preview (Unsaved)') : t('common.notLoggedToday', 'Not Logged Today')}
            </span>
          </div>
          <span className="text-2xl font-semibold text-pink-700 dark:text-pink-300 tabular-nums shrink-0">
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
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-1">{t('protocols.heightCm')}</label>
            <input
              type="number"
              value={height}
              onChange={(e) => setHeight(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl h-11 px-3 text-sm font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-primary"
              placeholder="e.g. 162"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-1">{t('protocols.weightKg')}</label>
            <input
              type="number"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl h-11 px-3 text-sm font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-primary"
              placeholder="e.g. 68"
            />
          </div>
        </div>
        {bmi !== null && (
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-slate-600 dark:text-slate-300">{t('protocols.cardiovascularBMI')}</span>
            <span className={`text-xs font-semibold px-3 py-1 rounded-full ${bmiCat.bg}`}>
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
            className="flex-1 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl h-11 px-3 text-sm font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:border-primary"
          />
          <button
            type="button"
            onClick={logPeriod}
            className="h-11 px-4 bg-primary hover:bg-primary-dark text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 shrink-0"
          >
            <Plus className="h-4 w-4" /> {t('protocols.logPeriod')}
          </button>
        </div>

        {/* Prediction Summary Card */}
        {cycleStats.avgLength ? (
          <div className="grid grid-cols-2 gap-2 mb-3">
            <div className="p-3 rounded-xl bg-pink-50/70 border border-pink-200/80 dark:bg-pink-500/10 dark:border-pink-500/25">
              <span className="text-xs font-medium text-pink-700 dark:text-pink-300 block">{t('protocols.avgCycle')}</span>
              <span className="text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">{Math.round(cycleStats.avgLength)} <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{t('habits.days')}</span></span>
            </div>
            <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200/80 dark:bg-rose-500/10 dark:border-rose-500/25">
              <span className="text-xs font-medium text-rose-700 dark:text-rose-300 block">{t('protocols.nextPredictedPeriod')}</span>
              <span className="text-base font-semibold text-slate-900 dark:text-slate-50 mt-1 block">{cycleStats.nextPredicted?.toLocaleDateString(activeLocale, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
            {t('protocols.periodEmpty')}
          </p>
        )}

        {/* Compact History Trigger Bar */}
        {periodDates.length > 0 && (
          <button
            type="button"
            onClick={() => setShowPeriodHistoryModal(true)}
            className="w-full min-h-12 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex items-center justify-between gap-2 group cursor-pointer text-left"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 rounded-xl bg-pink-50 dark:bg-pink-500/15 text-pink-600 dark:text-pink-300 flex items-center justify-center shrink-0">
                <History className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  {t('protocols.periodHistory', { count: periodDates.length })}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {t('protocols.latest')}: {new Date(periodDates.slice().sort((a,b) => new Date(b).getTime() - new Date(a).getTime())[0]).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric', year: 'numeric' })}
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold text-primary flex items-center gap-0.5 shrink-0">
              {t('protocols.viewAllHistory', 'View All History')} <ChevronRight className="h-4 w-4" />
            </span>
          </button>
        )}
      </Card>

      {/* Full Period History & Analytics Modal */}
      {showPeriodHistoryModal && (
        <div className="fixed inset-0 bg-slate-900/60 z-[999] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 max-w-md w-full border border-slate-200/70 dark:border-slate-800 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.3)] flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="h-10 w-10 rounded-xl bg-pink-50 dark:bg-pink-500/15 text-pink-600 dark:text-pink-300 flex items-center justify-center shrink-0">
                  <Calendar className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{t('protocols.periodTracker')}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t('protocols.allRecordedCyclesDesc', 'All recorded menstrual cycles & regularity')}</p>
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
                <div className="p-2.5 rounded-xl bg-pink-50/70 border border-pink-200/80 dark:bg-pink-500/10 dark:border-pink-500/25 text-center">
                  <span className="text-[11px] font-medium text-pink-700 dark:text-pink-300 block leading-tight">{t('protocols.totalLogs')}</span>
                  <span className="text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">{periodDates.length}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-rose-50/70 border border-rose-200/80 dark:bg-rose-500/10 dark:border-rose-500/25 text-center">
                  <span className="text-[11px] font-medium text-rose-700 dark:text-rose-300 block leading-tight">{t('protocols.avgDuration')}</span>
                  <span className="text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">{Math.round(cycleStats.avgLength || 0)}d</span>
                </div>
                <div className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-200/80 dark:bg-blue-500/10 dark:border-blue-500/25 text-center">
                  <span className="text-[11px] font-medium text-blue-700 dark:text-blue-300 block leading-tight">{t('protocols.nextPredictedPeriod')}</span>
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-50 mt-1 block">
                    {cycleStats.nextPredicted ? cycleStats.nextPredicted.toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' }) : '--'}
                  </span>
                </div>
              </div>
            )}

            {/* Scrollable Timeline List */}
            <div className="flex-1 overflow-y-auto my-2 rounded-2xl border border-slate-200/70 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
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
                      className="min-h-12 p-3 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-10 w-10 rounded-xl bg-pink-50 dark:bg-pink-500/15 text-pink-700 dark:text-pink-300 flex flex-col items-center justify-center shrink-0">
                          <span className="text-[11px] font-medium leading-none">{currentDate.toLocaleString(activeLocale, { month: 'short' })}</span>
                          <span className="text-sm font-semibold leading-none mt-0.5">{currentDate.getDate()}</span>
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 dark:text-slate-100 text-sm">
                            {currentDate.toLocaleDateString(activeLocale, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                          </p>
                          {cycleDays !== null ? (
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                              <span>{t('protocols.cycleGap', { days: cycleDays })}</span>
                              <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                                cycleDays >= 21 && cycleDays <= 35
                                  ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              }`}>
                                {cycleDays >= 21 && cycleDays <= 35 ? t('protocols.regular') : t('protocols.varied')}
                              </span>
                            </p>
                          ) : (
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t('protocols.baselineRecorded')}</p>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => removePeriodDate(dStr)}
                        className="h-8 w-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 flex items-center justify-center text-xs font-bold transition-all cursor-pointer shrink-0"
                        title={t('common.delete')}
                      >
                        <X className="h-4 w-4" />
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
                className="w-full h-11 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold rounded-xl cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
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
                  <span className="font-semibold px-2 py-0.5 rounded-full text-pink-700 dark:text-pink-300 bg-pink-50 dark:bg-pink-500/15">
                    Daily Score: {val.dailyScore > 0 ? `+${val.dailyScore}` : val.dailyScore}
                  </span>
                )}
                {val.stress !== undefined && (
                  <span className="font-medium px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300">
                    Stress: {val.stress}/10
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1 text-[11px] pt-1">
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
                <div className="pt-1.5 text-[11px] text-pink-700 dark:text-pink-300 font-medium border-t border-slate-100 dark:border-slate-800">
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
