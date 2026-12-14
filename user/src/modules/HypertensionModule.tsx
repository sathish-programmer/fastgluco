import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Heart, HeartPulse, Activity, Gauge, Sun, Moon, Plus, History, ChevronRight, X } from 'lucide-react';
import { Card, SectionTitle, YesNoToggle, ModeTabs, StressTracker, TalkToDoctorCard, ConditionSaveButton, ConditionHistoryModal } from './shared/ConditionUI';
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

/** Presentation-only: tint classes for a BP reading by category (normal / elevated / high). */
function bpTone(sys?: number | null, dia?: number | null) {
  if (!sys || !dia) {
    return {
      tile: 'bg-slate-50 border-slate-200/80 dark:bg-slate-800/40 dark:border-slate-700',
      text: 'text-slate-600 dark:text-slate-300',
      pill: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
    };
  }
  if (sys < 120 && dia < 80) {
    return {
      tile: 'bg-emerald-50/70 border-emerald-200/80 dark:bg-emerald-500/10 dark:border-emerald-500/25',
      text: 'text-emerald-700 dark:text-emerald-300',
      pill: 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
    };
  }
  if (sys < 140 && dia < 90) {
    return {
      tile: 'bg-amber-50/70 border-amber-200/80 dark:bg-amber-500/10 dark:border-amber-500/25',
      text: 'text-amber-700 dark:text-amber-300',
      pill: 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300'
    };
  }
  return {
    tile: 'bg-rose-50/70 border-rose-200/80 dark:bg-rose-500/10 dark:border-rose-500/25',
    text: 'text-rose-700 dark:text-rose-300',
    pill: 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300'
  };
}

export const HypertensionModule: React.FC = () => {
  const { t, language } = useLanguage();
  const activeLocale = LOCALE_MAP[language] || 'en-US';
  const { apiUrl, token, user } = useAuth();
  const [mode, setMode] = useState<string>(() => localStorage.getItem('mito_htn_mode') || 'Prevention');
  const [showBpHistoryModal, setShowBpHistoryModal] = useState<boolean>(false);
  const [showHistoryModal, setShowHistoryModal] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [historyLogs, setHistoryLogs] = useState<HabitLog[]>([]);

  // Prevention State (Scoped to current day)
  const [exercised, setExercised] = useState<boolean | null>(() => {
    if (localStorage.getItem('mito_htn_date') !== new Date().toDateString()) return null;
    const v = localStorage.getItem('mito_htn_exercised');
    return v === null ? null : v === 'true';
  });
  const [meditated, setMeditated] = useState<boolean | null>(() => {
    if (localStorage.getItem('mito_htn_date') !== new Date().toDateString()) return null;
    const v = localStorage.getItem('mito_htn_meditated');
    return v === null ? null : v === 'true';
  });
  const [lowSalt, setLowSalt] = useState<boolean | null>(() => {
    if (localStorage.getItem('mito_htn_date') !== new Date().toDateString()) return null;
    const v = localStorage.getItem('mito_htn_lowsalt');
    return v === null ? null : v === 'true';
  });
  const [slept8, setSlept8] = useState<boolean | null>(() => {
    if (localStorage.getItem('mito_htn_date') !== new Date().toDateString()) return null;
    const v = localStorage.getItem('mito_htn_slept8');
    return v === null ? null : v === 'true';
  });
  const [stress, setStress] = useState<number>(() => {
    if (localStorage.getItem('mito_htn_date') !== new Date().toDateString()) return 5;
    return Number(localStorage.getItem('mito_htn_stress')) || 5;
  });

  // Treatment State
  const [bpLog, setBpLog] = useState<{ date: string; amSys?: number; amDia?: number; pmSys?: number; pmDia?: number }[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('mito_htn_bplog') || '[]');
    } catch {
      return [];
    }
  });
  const [entryDate, setEntryDate] = useState<string>('');
  const [amSys, setAmSys] = useState<string>('');
  const [amDia, setAmDia] = useState<string>('');
  const [pmSys, setPmSys] = useState<string>('');
  const [pmDia, setPmDia] = useState<string>('');
  const [highSaltToday, setHighSaltToday] = useState<boolean | null>(() => {
    if (localStorage.getItem('mito_htn_date') !== new Date().toDateString()) return null;
    const v = localStorage.getItem('mito_htn_highsalt_tx');
    return v === null ? null : v === 'true';
  });
  const [exercisedTx, setExercisedTx] = useState<boolean | null>(() => {
    if (localStorage.getItem('mito_htn_date') !== new Date().toDateString()) return null;
    const v = localStorage.getItem('mito_htn_exercised_tx');
    return v === null ? null : v === 'true';
  });
  const [meditatedTx, setMeditatedTx] = useState<boolean | null>(() => {
    if (localStorage.getItem('mito_htn_date') !== new Date().toDateString()) return null;
    const v = localStorage.getItem('mito_htn_meditated_tx');
    return v === null ? null : v === 'true';
  });
  const [lovedActivity, setLovedActivity] = useState<boolean | null>(() => {
    if (localStorage.getItem('mito_htn_date') !== new Date().toDateString()) return null;
    const v = localStorage.getItem('mito_htn_loved');
    return v === null ? null : v === 'true';
  });
  const [slept8Tx, setSlept8Tx] = useState<boolean | null>(() => {
    if (localStorage.getItem('mito_htn_date') !== new Date().toDateString()) return null;
    const v = localStorage.getItem('mito_htn_slept8_tx');
    return v === null ? null : v === 'true';
  });
  const [stressTx, setStressTx] = useState<number>(() => {
    if (localStorage.getItem('mito_htn_date') !== new Date().toDateString()) return 5;
    return Number(localStorage.getItem('mito_htn_stress_tx')) || 5;
  });

  // Check if today has already been logged
  const isLoggedToday = useMemo(() => {
    const today = new Date().toDateString();
    return historyLogs.some(l => new Date(l.timestamp || (l as any).createdAt).toDateString() === today);
  }, [historyLogs]);

  const hasAnsweredDaily = exercised !== null || meditated !== null || lowSalt !== null || slept8 !== null;

  // Load from cloud on mount
  const loadHistory = useCallback(async () => {
    if (!token) return;
    try {
      const logs = await HabitsService.getRecentHabits(apiUrl, token, 'hypertension', 365);
      setHistoryLogs(logs || []);
      if (logs && logs.length > 0) {
        // 1. Long-term clinical history (preserve bpLog)
        for (const log of logs) {
          const val = log.value;
          if (val) {
            if (val.mode && !localStorage.getItem('mito_htn_mode')) setMode(val.mode);
            if (val.bpLog && Array.isArray(val.bpLog)) {
              setBpLog(prev => {
                const map = new Map<string, any>();
                val.bpLog.forEach((item: any) => map.set(item.date, item));
                prev.forEach(item => map.set(item.date, item));
                return Array.from(map.values()).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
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
          if (val.mode && !localStorage.getItem('mito_htn_mode')) setMode(val.mode);
          if (val.exercised !== undefined) setExercised(val.exercised);
          if (val.meditated !== undefined) setMeditated(val.meditated);
          if (val.lowSalt !== undefined) setLowSalt(val.lowSalt);
          if (val.slept8 !== undefined) setSlept8(val.slept8);
          if (val.stress !== undefined) setStress(Number(val.stress));
          if (val.highSaltToday !== undefined) setHighSaltToday(val.highSaltToday);
          if (val.exercisedTx !== undefined) setExercisedTx(val.exercisedTx);
          if (val.meditatedTx !== undefined) setMeditatedTx(val.meditatedTx);
          if (val.lovedActivity !== undefined) setLovedActivity(val.lovedActivity);
          if (val.slept8Tx !== undefined) setSlept8Tx(val.slept8Tx);
          if (val.stressTx !== undefined) setStressTx(Number(val.stressTx));
          setLastSaved(new Date(todayLog.timestamp || (todayLog as any).createdAt));
        } else if (localStorage.getItem('mito_htn_date') !== currentToday) {
          // Fresh day: reset daily answers so past days' records don't bleed into today
          setExercised(null);
          setMeditated(null);
          setLowSalt(null);
          setSlept8(null);
          setStress(5);
          setHighSaltToday(null);
          setExercisedTx(null);
          setMeditatedTx(null);
          setLovedActivity(null);
          setSlept8Tx(null);
          setStressTx(5);
        }
      }
    } catch (e) {
      console.error('Failed to load hypertension history from cloud', e);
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
        mode,
        exercised,
        meditated,
        lowSalt,
        slept8,
        stress,
        bpLog,
        highSaltToday,
        exercisedTx,
        meditatedTx,
        lovedActivity,
        slept8Tx,
        stressTx,
        preventionScore
      };
      await HabitsService.logHabit(apiUrl, token, 'hypertension', payload);
      setLastSaved(new Date());
      await loadHistory();
    } catch (err) {
      console.error('Failed to save hypertension log', err);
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
      console.error('Failed to delete hypertension habit log', err);
    }
  };

  // Persist State
  useEffect(() => { localStorage.setItem('mito_htn_mode', mode); }, [mode]);
  useEffect(() => {
    const today = new Date().toDateString();
    if (exercised !== null || meditated !== null || lowSalt !== null || slept8 !== null || highSaltToday !== null || exercisedTx !== null || meditatedTx !== null || lovedActivity !== null || slept8Tx !== null) {
      localStorage.setItem('mito_htn_date', today);
    }
    if (exercised !== null) localStorage.setItem('mito_htn_exercised', String(exercised));
  }, [exercised, meditated, lowSalt, slept8, highSaltToday, exercisedTx, meditatedTx, lovedActivity, slept8Tx]);
  useEffect(() => { if (meditated !== null) localStorage.setItem('mito_htn_meditated', String(meditated)); }, [meditated]);
  useEffect(() => { if (lowSalt !== null) localStorage.setItem('mito_htn_lowsalt', String(lowSalt)); }, [lowSalt]);
  useEffect(() => { if (slept8 !== null) localStorage.setItem('mito_htn_slept8', String(slept8)); }, [slept8]);
  useEffect(() => { localStorage.setItem('mito_htn_stress', String(stress)); }, [stress]);
  useEffect(() => { localStorage.setItem('mito_htn_bplog', JSON.stringify(bpLog)); }, [bpLog]);
  useEffect(() => { if (highSaltToday !== null) localStorage.setItem('mito_htn_highsalt_tx', String(highSaltToday)); }, [highSaltToday]);
  useEffect(() => { if (exercisedTx !== null) localStorage.setItem('mito_htn_exercised_tx', String(exercisedTx)); }, [exercisedTx]);
  useEffect(() => { if (meditatedTx !== null) localStorage.setItem('mito_htn_meditated_tx', String(meditatedTx)); }, [meditatedTx]);
  useEffect(() => { if (lovedActivity !== null) localStorage.setItem('mito_htn_loved', String(lovedActivity)); }, [lovedActivity]);
  useEffect(() => { if (slept8Tx !== null) localStorage.setItem('mito_htn_slept8_tx', String(slept8Tx)); }, [slept8Tx]);
  useEffect(() => { localStorage.setItem('mito_htn_stress_tx', String(stressTx)); }, [stressTx]);

  const preventionScore = useMemo(() => {
    let s = 0;
    if (exercised === true) s += 1;
    if (exercised === false) s -= 1;
    if (meditated === true) s += 1;
    if (meditated === false) s -= 1;
    if (lowSalt === true) s += 1;
    if (lowSalt === false) s -= 1;
    if (slept8 === true) s += 1;
    if (slept8 === false) s -= 1;
    s += stress <= 5 ? 1 : -1;
    return s;
  }, [exercised, meditated, lowSalt, slept8, stress]);

  const addBpEntry = () => {
    if (!entryDate) return;
    const numAmSys = amSys ? Number(amSys) : undefined;
    const numAmDia = amDia ? Number(amDia) : undefined;
    const numPmSys = pmSys ? Number(pmSys) : undefined;
    const numPmDia = pmDia ? Number(pmDia) : undefined;

    setBpLog(prev =>
      [
        ...prev.filter(e => e.date !== entryDate),
        {
          date: entryDate,
          amSys: numAmSys,
          amDia: numAmDia,
          pmSys: numPmSys,
          pmDia: numPmDia
        }
      ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    );

    // Trigger proactive actionable alert if BP is elevated (>130 / >85)
    const maxSys = Math.max(numAmSys || 0, numPmSys || 0);
    const maxDia = Math.max(numAmDia || 0, numPmDia || 0);
    if (maxSys >= 130 || maxDia >= 85) {
      triggerHealthInsightNotification({
        category: 'HYPERTENSION_HIGH',
        metricValue: maxSys || 135,
        secondaryValue: maxDia || 88
      });
    }

    setEntryDate('');
    setAmSys('');
    setAmDia('');
    setPmSys('');
    setPmDia('');
  };

  const removeBpEntry = (dateStr: string) => {
    setBpLog(prev => prev.filter(e => e.date !== dateStr));
  };

  const bpStats = useMemo(() => {
    const amEntries = bpLog.filter(e => e.amSys && e.amDia);
    const pmEntries = bpLog.filter(e => e.pmSys && e.pmDia);
    const avgAmSys = amEntries.length ? Math.round(amEntries.reduce((s, e) => s + (e.amSys || 0), 0) / amEntries.length) : null;
    const avgAmDia = amEntries.length ? Math.round(amEntries.reduce((s, e) => s + (e.amDia || 0), 0) / amEntries.length) : null;
    const avgPmSys = pmEntries.length ? Math.round(pmEntries.reduce((s, e) => s + (e.pmSys || 0), 0) / pmEntries.length) : null;
    const avgPmDia = pmEntries.length ? Math.round(pmEntries.reduce((s, e) => s + (e.pmDia || 0), 0) / pmEntries.length) : null;
    return { avgAmSys, avgAmDia, avgPmSys, avgPmDia };
  }, [bpLog]);

  const chartData = bpLog.map(e => ({
    date: new Date(e.date).toLocaleDateString(activeLocale, { day: 'numeric', month: 'short' }),
    'AM Systolic': e.amSys,
    'AM Diastolic': e.amDia,
    'PM Systolic': e.pmSys,
    'PM Diastolic': e.pmDia
  }));

  return (
    <div className="space-y-4">
      {/* Module header */}
      <div className="rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] p-4">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 flex items-center justify-center shrink-0">
            <HeartPulse className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">{t('protocols.hypertensionProtocol')}</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              {t('protocols.hypertensionSubtitle')}
            </p>
          </div>
        </div>
      </div>

      <ModeTabs modes={['Prevention', 'Treatment']} active={mode} onChange={setMode} />

      <ConditionSaveButton
        onSave={handleSave}
        isSaving={isSaving}
        lastSaved={lastSaved}
        saveButtonText={t('protocols.saveHypertensionEntry', "Save Today's Entry")}
        onViewHistory={() => setShowHistoryModal(true)}
        historyCount={historyLogs.length}
        isLoggedToday={isLoggedToday}
      />

      {mode === 'Prevention' && (
        <>
          <Card>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-primary dark:text-blue-300 flex items-center justify-center shrink-0">
                <Gauge className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-tight">{t('protocols.dailyHypertensionScore')}</p>
              </div>
              <span className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full shrink-0 ${
                isLoggedToday
                  ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : hasAnsweredDaily
                    ? 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
              }`}>
                {isLoggedToday ? t('common.loggedTodayBadge', 'Logged Today') : hasAnsweredDaily ? t('common.previewUnsaved', 'Preview (Unsaved)') : t('common.notLoggedToday', 'Not Logged Today')}
              </span>
            </div>
            <div className={`mt-3 rounded-xl border p-3 flex items-center justify-between gap-3 ${
              !hasAnsweredDaily && !isLoggedToday
                ? 'bg-slate-50 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-700'
                : preventionScore >= 0
                  ? 'bg-emerald-50/70 border-emerald-200/80 dark:bg-emerald-500/10 dark:border-emerald-500/25'
                  : 'bg-rose-50/70 border-rose-200/80 dark:bg-rose-500/10 dark:border-rose-500/25'
            }`}>
              <p className={`text-[28px] leading-none font-semibold ${
                !hasAnsweredDaily && !isLoggedToday
                  ? 'text-slate-400 dark:text-slate-500'
                  : preventionScore >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
              }`}>
                {!hasAnsweredDaily && !isLoggedToday ? '--' : (preventionScore > 0 ? `+${preventionScore}` : preventionScore)}
              </p>
              <span className="text-xs text-slate-500 dark:text-slate-400 text-right max-w-[180px] leading-snug">
                {isLoggedToday
                  ? t('protocols.hypertensionSummary')
                  : hasAnsweredDaily
                    ? t('protocols.saveToRecordScore', 'Save below to record this score for today')
                    : t('protocols.answerHabitsHint', 'Log your habits below to track your score')}
              </span>
            </div>
          </Card>

          <Card>
            <SectionTitle icon={Heart}>{t('protocols.dailyLifestyleVitals')}</SectionTitle>
            <YesNoToggle label={t('protocols.exercised20Min')} value={exercised} onChange={setExercised} goodAnswer={true} />
            <YesNoToggle label={t('protocols.meditatedToday')} value={meditated} onChange={setMeditated} goodAnswer={true} />
            <YesNoToggle label={t('protocols.ateLowSalt')} value={lowSalt} onChange={setLowSalt} goodAnswer={true} />
            <YesNoToggle label={t('protocols.slept8Hours')} value={slept8} onChange={setSlept8} goodAnswer={true} />
            <div className="pt-2">
              <StressTracker value={stress} onChange={setStress} />
            </div>
          </Card>
        </>
      )}

      {mode === 'Treatment' && (
        <>
          <Card>
            <SectionTitle icon={Activity}>{t('protocols.bpMorningEvening')}</SectionTitle>
            <input
              type="date"
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
              className="w-full h-11 mb-3 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl px-3 text-sm font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:border-primary dark:focus:border-blue-400"
            />
            <div className="grid grid-cols-2 gap-2.5 mb-3">
              <div className="rounded-xl border p-2.5 bg-amber-50/70 border-amber-200/80 dark:bg-amber-500/10 dark:border-amber-500/25">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300 mb-2">
                  <Sun className="h-3.5 w-3.5" /> {t('protocols.bpMorning', 'Morning')}
                </p>
                <div className="space-y-2">
                  <input
                    type="number"
                    placeholder={t('bp.amSysPlaceholder', 'AM Systolic (e.g. 120)')}
                    value={amSys}
                    onChange={(e) => setAmSys(e.target.value)}
                    className="w-full h-10 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 placeholder:text-slate-400 placeholder:text-xs focus:outline-none focus:border-primary dark:focus:border-blue-400"
                  />
                  <input
                    type="number"
                    placeholder={t('bp.amDiaPlaceholder', 'AM Diastolic (e.g. 80)')}
                    value={amDia}
                    onChange={(e) => setAmDia(e.target.value)}
                    className="w-full h-10 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 placeholder:text-slate-400 placeholder:text-xs focus:outline-none focus:border-primary dark:focus:border-blue-400"
                  />
                </div>
              </div>
              <div className="rounded-xl border p-2.5 bg-blue-50/70 border-blue-200/80 dark:bg-blue-500/10 dark:border-blue-500/25">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300 mb-2">
                  <Moon className="h-3.5 w-3.5" /> {t('protocols.bpEvening', 'Evening')}
                </p>
                <div className="space-y-2">
                  <input
                    type="number"
                    placeholder={t('bp.pmSysPlaceholder', 'PM Systolic (e.g. 125)')}
                    value={pmSys}
                    onChange={(e) => setPmSys(e.target.value)}
                    className="w-full h-10 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 placeholder:text-slate-400 placeholder:text-xs focus:outline-none focus:border-primary dark:focus:border-blue-400"
                  />
                  <input
                    type="number"
                    placeholder={t('bp.pmDiaPlaceholder', 'PM Diastolic (e.g. 82)')}
                    value={pmDia}
                    onChange={(e) => setPmDia(e.target.value)}
                    className="w-full h-10 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 placeholder:text-slate-400 placeholder:text-xs focus:outline-none focus:border-primary dark:focus:border-blue-400"
                  />
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={addBpEntry}
              className="w-full h-11 bg-primary hover:bg-primary-dark text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5 mb-3"
            >
              <Plus className="h-4 w-4" /> {t('protocols.logBpReading')}
            </button>

            {chartData.length > 0 ? (
              <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 pt-3 pr-2" style={{ width: '100%', height: 230 }}>
                <ResponsiveContainer>
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.6} />
                    <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
                    <YAxis stroke="#64748b" fontSize={11} domain={['auto', 'auto']} />
                    <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '12px', color: '#fff', fontSize: '12px' }} />
                    <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '11px' }} />
                    <Line type="monotone" dataKey="AM Systolic" stroke="#E11D48" strokeWidth={2.5} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="AM Diastolic" stroke="#FB7185" strokeWidth={2.5} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="PM Systolic" stroke="#2563EB" strokeWidth={2.5} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="PM Diastolic" stroke="#60A5FA" strokeWidth={2.5} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                {t('protocols.bpEmpty')}
              </p>
            )}

            {/* Compact History Trigger Bar */}
            {bpLog.length > 0 && (
              <button
                type="button"
                onClick={() => setShowBpHistoryModal(true)}
                className="w-full mt-3 min-h-[56px] px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex items-center justify-between gap-2 cursor-pointer text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-9 w-9 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 flex items-center justify-center shrink-0">
                    <History className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                      {t('protocols.bpHistory', { count: bpLog.length })}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {bpStats.avgAmSys ? `${t('protocols.avgMorningAm')}: ${bpStats.avgAmSys}/${bpStats.avgAmDia} mmHg` : t('protocols.viewRecordedReadings', 'View recorded readings')}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-primary dark:text-blue-400 flex items-center gap-0.5 shrink-0">
                  {t('protocols.viewAllLogs', 'View All Logs')} <ChevronRight className="h-4 w-4" />
                </span>
              </button>
            )}
          </Card>

          {/* Full BP History & Analytics Modal */}
          {showBpHistoryModal && (
            <div className="fixed inset-0 bg-slate-900/50 z-[999] flex items-center justify-center p-4 animate-in fade-in duration-200">
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 max-w-md w-full border border-slate-200/70 dark:border-slate-800 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-200">
                {/* Modal Header */}
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-10 w-10 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 flex items-center justify-center shrink-0">
                      <Heart className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{t('protocols.bpMorningEvening')}</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{t('protocols.amPmLongitudinalLogs', 'AM & PM longitudinal pressure logs')}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowBpHistoryModal(false)}
                    className="h-9 w-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Quick Pressure Summary */}
                {bpLog.length > 0 && (
                  <div className="grid grid-cols-2 gap-2 my-3">
                    {[
                      { key: 'am', label: t('protocols.avgMorningAm'), sys: bpStats.avgAmSys, dia: bpStats.avgAmDia },
                      { key: 'pm', label: t('protocols.avgEveningPm'), sys: bpStats.avgPmSys, dia: bpStats.avgPmDia }
                    ].map(tile => {
                      const tone = bpTone(tile.sys, tile.dia);
                      return (
                        <div key={tile.key} className={`p-2.5 rounded-xl border ${tone.tile}`}>
                          <span className={`text-[11px] font-medium block ${tone.text}`}>{tile.label}</span>
                          <span className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                            {tile.sys ? `${tile.sys}/${tile.dia}` : '--'}
                          </span>
                          {tile.sys ? <span className="text-xs text-slate-500 dark:text-slate-400"> mmHg</span> : null}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Scrollable Timeline List */}
                <div className="flex-1 overflow-y-auto rounded-xl border border-slate-200/70 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                  {bpLog
                    .slice()
                    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                    .map((log) => {
                      const logDate = new Date(log.date);
                      const amTone = bpTone(log.amSys, log.amDia);
                      const pmTone = bpTone(log.pmSys, log.pmDia);
                      return (
                        <div
                          key={log.date}
                          className="min-h-[56px] px-3 py-2.5 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="h-10 w-10 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 flex flex-col items-center justify-center shrink-0">
                              <span className="text-[11px] font-medium leading-none">{logDate.toLocaleString(activeLocale, { month: 'short' })}</span>
                              <span className="text-sm font-semibold leading-none mt-0.5">{logDate.getDate()}</span>
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">
                                {logDate.toLocaleDateString(activeLocale, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                              </p>
                              <div className="flex flex-wrap gap-1.5 mt-1">
                                {log.amSys ? (
                                  <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${amTone.pill}`}>
                                    AM: {log.amSys}/{log.amDia} mmHg
                                  </span>
                                ) : null}
                                {log.pmSys ? (
                                  <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${pmTone.pill}`}>
                                    PM: {log.pmSys}/{log.pmDia} mmHg
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => removeBpEntry(log.date)}
                            className="h-8 w-8 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                            title={t('common.delete')}
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      );
                    })}
                </div>

                {/* BP category legend */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-2.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" />{t('protocols.bpNormal', 'Normal (<120/80)')}</span>
                  <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-500" />{t('protocols.bpElevated', 'Elevated (<140/90)')}</span>
                  <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-500" />{t('protocols.bpHigh', 'High (140/90+)')}</span>
                </div>

                {/* Modal Footer */}
                <div className="pt-3 mt-1">
                  <button
                    type="button"
                    onClick={() => setShowBpHistoryModal(false)}
                    className="w-full h-11 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold rounded-xl cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                  >
                    {t('protocols.closeHistory')}
                  </button>
                </div>
              </div>
            </div>
          )}

          <Card>
            <SectionTitle icon={Heart}>{t('protocols.treatmentDailyHabits')}</SectionTitle>
            <YesNoToggle label={t('protocols.highSaltToday')} value={highSaltToday} onChange={setHighSaltToday} goodAnswer={false} />
            <YesNoToggle label={t('protocols.exercised20Min')} value={exercisedTx} onChange={setExercisedTx} goodAnswer={true} />
            <YesNoToggle label={t('protocols.meditatedToday')} value={meditatedTx} onChange={setMeditatedTx} goodAnswer={true} />
            <YesNoToggle
              label={t('protocols.lovedActivity')}
              sublabel={t('protocols.lovedActivitySub')}
              value={lovedActivity}
              onChange={setLovedActivity}
              goodAnswer={true}
            />
            <YesNoToggle label={t('protocols.slept8Hours')} value={slept8Tx} onChange={setSlept8Tx} goodAnswer={true} />
            <div className="pt-2">
              <StressTracker value={stressTx} onChange={setStressTx} />
            </div>
          </Card>

          <TalkToDoctorCard
            specialty={t('protocols.cardiologist')}
            note={t('protocols.bpDoctorNote')}
          />
        </>
      )}

      {/* Global Hypertension History Modal */}
      <ConditionHistoryModal
        title={t('protocols.hypertensionHistoryTitle', 'Hypertension & Blood Pressure History')}
        isOpen={showHistoryModal}
        onClose={() => setShowHistoryModal(false)}
        logs={historyLogs}
        onDelete={handleDeleteHistoryLog}
        activeLocale={activeLocale}
        renderLogDetails={(val) => {
          if (!val) return null;
          return (
            <div className="space-y-1.5 mt-1 text-xs text-slate-600 dark:text-slate-300">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                  Mode: {val.mode || 'Prevention'}
                </span>
                {val.preventionScore !== undefined && (
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10">
                    Score: {val.preventionScore > 0 ? `+${val.preventionScore}` : val.preventionScore}
                  </span>
                )}
                {val.stress !== undefined && (
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-500/10 text-teal-700 dark:text-teal-300">
                    Stress: {val.stress}/10
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1 text-[11px] pt-1">
                {val.exercised !== undefined && (
                  <span>Exercise: <b className="font-semibold">{val.exercised ? 'Yes' : 'No'}</b></span>
                )}
                {val.meditated !== undefined && (
                  <span>Meditated: <b className="font-semibold">{val.meditated ? 'Yes' : 'No'}</b></span>
                )}
                {val.lowSalt !== undefined && (
                  <span>Low Salt: <b className="font-semibold">{val.lowSalt ? 'Yes' : 'No'}</b></span>
                )}
                {val.slept8 !== undefined && (
                  <span>8h Sleep: <b className="font-semibold">{val.slept8 ? 'Yes' : 'No'}</b></span>
                )}
                {val.highSaltToday !== undefined && (
                  <span>High Salt Today: <b className="font-semibold">{val.highSaltToday ? 'Yes' : 'No'}</b></span>
                )}
                {val.lovedActivity !== undefined && (
                  <span>Loved Activity: <b className="font-semibold">{val.lovedActivity ? 'Yes' : 'No'}</b></span>
                )}
              </div>
              {Array.isArray(val.bpLog) && val.bpLog.length > 0 && (
                <div className="pt-1.5 text-[11px] text-rose-700 dark:text-rose-300 font-medium border-t border-slate-100 dark:border-slate-800">
                  BP Records: {val.bpLog.map((b: any) => `${b.date} (AM: ${b.amSys || '-'}/${b.amDia || '-'}, PM: ${b.pmSys || '-'}/${b.pmDia || '-'})`).join('; ')}
                </div>
              )}
            </div>
          );
        }}
      />
    </div>
  );
};
