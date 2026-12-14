import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Activity, AlertTriangle, Check, Calendar, Plus, History, ChevronRight, X, FileText, Droplet, Droplets, Gauge, Footprints, Eye } from 'lucide-react';
import { Card, SectionTitle, YesNoToggle, ModeTabs, StressTracker, TalkToDoctorCard, ConditionSaveButton, ConditionHistoryModal } from './shared/ConditionUI';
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

const YEARLY_CHECKS_TEMPLATE = [
  { key: 'peripheral', labelKey: 'protocols.peripheralCheck', label: 'Peripheral Neuropathy & Foot (Podiatry) Check' },
  { key: 'retinopathy', labelKey: 'protocols.retinopathyCheck', label: 'Retinopathy Screening (Dilated Eye Exam)' },
  { key: 'nephropathy', labelKey: 'protocols.nephropathyCheck', label: 'Nephropathy Screening (Kidney / Urine Microalbumin)' }
];

const CHECK_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  peripheral: Footprints,
  retinopathy: Eye,
  nephropathy: Droplets
};

function daysSince(dateStr: string) {
  if (!dateStr) return null;
  return Math.floor((Date.now() - new Date(dateStr).getTime()) / (1000 * 60 * 60 * 24));
}

export const DiabetesModule: React.FC = () => {
  const { t, language } = useLanguage();
  const { apiUrl, token, user } = useAuth();
  const activeLocale = LOCALE_MAP[language] || 'en-US';
  const [mode, setMode] = useState<string>(() => localStorage.getItem('mito_diab_mode') || 'Prevention');
  const [showHba1cHistoryModal, setShowHba1cHistoryModal] = useState<boolean>(false);
  const [showHistoryModal, setShowHistoryModal] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [historyLogs, setHistoryLogs] = useState<HabitLog[]>([]);
  const [, setIsLoadingCloud] = useState<boolean>(false);

  // Prevention State (Scoped to current day)
  const [exercised, setExercised] = useState<boolean | null>(() => {
    if (localStorage.getItem('mito_diab_date') !== new Date().toDateString()) return null;
    const v = localStorage.getItem('mito_diab_exercised');
    return v === null ? null : v === 'true';
  });
  const [tookAlcohol, setTookAlcohol] = useState<boolean | null>(() => {
    if (localStorage.getItem('mito_diab_date') !== new Date().toDateString()) return null;
    const v = localStorage.getItem('mito_diab_alcohol');
    return v === null ? null : v === 'true';
  });
  const [ateJunk, setAteJunk] = useState<boolean | null>(() => {
    if (localStorage.getItem('mito_diab_date') !== new Date().toDateString()) return null;
    const v = localStorage.getItem('mito_diab_junk');
    return v === null ? null : v === 'true';
  });
  const [slept8, setSlept8] = useState<boolean | null>(() => {
    if (localStorage.getItem('mito_diab_date') !== new Date().toDateString()) return null;
    const v = localStorage.getItem('mito_diab_slept8');
    return v === null ? null : v === 'true';
  });
  const [stress, setStress] = useState<number>(() => {
    if (localStorage.getItem('mito_diab_date') !== new Date().toDateString()) return 5;
    return Number(localStorage.getItem('mito_diab_stress')) || 5;
  });
  const [lastFbsPpbs, setLastFbsPpbs] = useState<string>(() => localStorage.getItem('mito_diab_last_fbs') || '');

  // Treatment State
  const [hba1cLog, setHba1cLog] = useState<{ date: string; value: number }[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('mito_diab_hba1c') || '[]');
    } catch {
      return [];
    }
  });
  const [newHba1cDate, setNewHba1cDate] = useState<string>('');
  const [newHba1cValue, setNewHba1cValue] = useState<string>('');
  const [yearlyChecks, setYearlyChecks] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(localStorage.getItem('mito_diab_yearly_checks') || '{}');
    } catch {
      return {};
    }
  });
  const [ateHighCarb, setAteHighCarb] = useState<boolean | null>(() => {
    if (localStorage.getItem('mito_diab_date') !== new Date().toDateString()) return null;
    const v = localStorage.getItem('mito_diab_highcarb');
    return v === null ? null : v === 'true';
  });

  // Check if today has already been logged
  const isLoggedToday = useMemo(() => {
    const today = new Date().toDateString();
    return historyLogs.some(l => new Date(l.timestamp || (l as any).createdAt).toDateString() === today);
  }, [historyLogs]);

  const hasAnsweredDaily = exercised !== null || tookAlcohol !== null || ateJunk !== null || slept8 !== null;

  // Load from backend on mount so web & app remain in sync
  const loadHistory = useCallback(async () => {
    if (!token) return;
    try {
      setIsLoadingCloud(true);
      const logs = await HabitsService.getRecentHabits(apiUrl, token, 'diabetes', 365);
      setHistoryLogs(logs || []);
      if (logs && logs.length > 0) {
        // 1. Long-term medical history (persists across days)
        for (const log of logs) {
          const val = log.value;
          if (val) {
            if (val.mode && !localStorage.getItem('mito_diab_mode')) setMode(val.mode);
            if (val.lastFbsPpbs && !lastFbsPpbs) setLastFbsPpbs(val.lastFbsPpbs);
            if (val.hba1cLog && Array.isArray(val.hba1cLog)) {
              setHba1cLog(prev => {
                const map = new Map<string, number>();
                val.hba1cLog.forEach((item: any) => map.set(item.date, item.value));
                prev.forEach(item => map.set(item.date, item.value));
                return Array.from(map.entries())
                  .map(([date, value]) => ({ date, value }))
                  .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
              });
            }
            if (val.yearlyChecks) {
              setYearlyChecks(prev => ({ ...val.yearlyChecks, ...prev }));
            }
            break;
          }
        }

        // 2. Daily habits ONLY populated if recorded for TODAY
        const currentToday = new Date().toDateString();
        const todayLog = logs.find(l => new Date(l.timestamp || (l as any).createdAt).toDateString() === currentToday);
        if (todayLog?.value) {
          const val = todayLog.value;
          if (val.mode && !localStorage.getItem('mito_diab_mode')) setMode(val.mode);
          if (val.exercised !== undefined) setExercised(val.exercised);
          if (val.tookAlcohol !== undefined) setTookAlcohol(val.tookAlcohol);
          if (val.ateJunk !== undefined) setAteJunk(val.ateJunk);
          if (val.slept8 !== undefined) setSlept8(val.slept8);
          if (val.stress !== undefined) setStress(Number(val.stress));
          if (val.ateHighCarb !== undefined) setAteHighCarb(val.ateHighCarb);
          setLastSaved(new Date(todayLog.timestamp || (todayLog as any).createdAt));
        } else if (localStorage.getItem('mito_diab_date') !== currentToday) {
          // Reset daily habits for fresh day so past days' negative/positive entries don't bleed into today
          setExercised(null);
          setTookAlcohol(null);
          setAteJunk(null);
          setSlept8(null);
          setStress(5);
          setAteHighCarb(null);
        }
      }
    } catch (e) {
      console.error('Failed to load diabetes history from cloud', e);
    } finally {
      setIsLoadingCloud(false);
    }
  }, [apiUrl, token]);

  useEffect(() => {
    if (user?.id && token) {
      loadHistory();
    }
  }, [user?.id, token, loadHistory]);

  // Persist State
  useEffect(() => { localStorage.setItem('mito_diab_mode', mode); }, [mode]);
  // Persist State to Local Storage as secondary cache (stamped with date)
  useEffect(() => {
    const today = new Date().toDateString();
    if (exercised !== null || tookAlcohol !== null || ateJunk !== null || slept8 !== null) {
      localStorage.setItem('mito_diab_date', today);
    }
    if (exercised !== null) localStorage.setItem('mito_diab_exercised', String(exercised));
  }, [exercised, tookAlcohol, ateJunk, slept8]);
  useEffect(() => { if (tookAlcohol !== null) localStorage.setItem('mito_diab_alcohol', String(tookAlcohol)); }, [tookAlcohol]);
  useEffect(() => { if (ateJunk !== null) localStorage.setItem('mito_diab_junk', String(ateJunk)); }, [ateJunk]);
  useEffect(() => { if (slept8 !== null) localStorage.setItem('mito_diab_slept8', String(slept8)); }, [slept8]);
  useEffect(() => { localStorage.setItem('mito_diab_stress', String(stress)); }, [stress]);
  useEffect(() => { localStorage.setItem('mito_diab_last_fbs', lastFbsPpbs); }, [lastFbsPpbs]);
  useEffect(() => { localStorage.setItem('mito_diab_hba1c', JSON.stringify(hba1cLog)); }, [hba1cLog]);
  useEffect(() => { localStorage.setItem('mito_diab_yearly_checks', JSON.stringify(yearlyChecks)); }, [yearlyChecks]);
  useEffect(() => { if (ateHighCarb !== null) localStorage.setItem('mito_diab_highcarb', String(ateHighCarb)); }, [ateHighCarb]);

  const preventionScore = useMemo(() => {
    let s = 0;
    if (exercised === true) s += 1;
    if (exercised === false) s -= 1;
    if (tookAlcohol === true) s -= 1;
    if (tookAlcohol === false) s += 1;
    if (ateJunk === true) s -= 1;
    if (ateJunk === false) s += 1;
    if (slept8 === true) s += 1;
    if (slept8 === false) s -= 1;
    s += stress <= 5 ? 1 : -1;
    return s;
  }, [exercised, tookAlcohol, ateJunk, slept8, stress]);

  const fbsDays = daysSince(lastFbsPpbs);
  const fbsDue = fbsDays == null ? null : fbsDays > 365;

  const handleSave = async () => {
    if (!token) return;
    try {
      setIsSaving(true);
      const payload = {
        mode,
        exercised,
        tookAlcohol,
        ateJunk,
        slept8,
        stress,
        lastFbsPpbs,
        hba1cLog,
        yearlyChecks,
        ateHighCarb,
        preventionScore
      };
      await HabitsService.logHabit(apiUrl, token, 'diabetes', payload);
      setLastSaved(new Date());
      await loadHistory();
    } catch (err) {
      console.error('Failed to save diabetes log to cloud', err);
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
      console.error('Failed to delete diabetes habit log', err);
    }
  };

  const addHba1c = async () => {
    if (!newHba1cDate || !newHba1cValue) return;
    const num = parseFloat(newHba1cValue);
    if (isNaN(num)) return;
    const updated = [...hba1cLog, { date: newHba1cDate, value: num }].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );
    setHba1cLog(updated);
    setNewHba1cDate('');
    setNewHba1cValue('');
    if (token) {
      try {
        await HabitsService.logHabit(apiUrl, token, 'diabetes', {
          mode,
          exercised,
          tookAlcohol,
          ateJunk,
          slept8,
          stress,
          lastFbsPpbs,
          hba1cLog: updated,
          yearlyChecks,
          ateHighCarb,
          preventionScore
        });
        setLastSaved(new Date());
        loadHistory();
      } catch (err) {
        console.error('Auto-save hba1c error:', err);
      }
    }
  };

  const removeHba1c = async (dateStr: string) => {
    const updated = hba1cLog.filter(e => e.date !== dateStr);
    setHba1cLog(updated);
    if (token) {
      try {
        await HabitsService.logHabit(apiUrl, token, 'diabetes', {
          mode,
          exercised,
          tookAlcohol,
          ateJunk,
          slept8,
          stress,
          lastFbsPpbs,
          hba1cLog: updated,
          yearlyChecks,
          ateHighCarb,
          preventionScore
        });
        setLastSaved(new Date());
        loadHistory();
      } catch (err) {
        console.error('Auto-save remove hba1c error:', err);
      }
    }
  };

  const hba1cStats = useMemo(() => {
    if (hba1cLog.length === 0) return { latest: null, min: null, max: null, avg: null };
    const vals = hba1cLog.map(e => e.value);
    const latest = hba1cLog[hba1cLog.length - 1]?.value ?? null;
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    return { latest, min, max, avg: parseFloat(avg.toFixed(1)) };
  }, [hba1cLog]);

  const chartData = hba1cLog.map(e => ({
    date: new Date(e.date).toLocaleDateString(activeLocale, { month: 'short', year: '2-digit' }),
    HbA1c: e.value
  }));

  return (
    <div className="space-y-4">
      {/* Module header */}
      <div className="rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] p-4">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-pink-50 dark:bg-pink-500/15 text-pink-600 dark:text-pink-300 flex items-center justify-center shrink-0">
            <Droplet className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center rounded-full bg-pink-50 dark:bg-pink-500/10 border border-pink-200/80 dark:border-pink-500/25 px-2.5 py-0.5 text-[11px] font-medium text-pink-700 dark:text-pink-300">
              {t('protocols.glycemicInsulinControl')}
            </span>
            <h1 className="mt-1.5 text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">{t('protocols.diabetesProtocol')}</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              {t('protocols.diabetesSubtitle')}
            </p>
          </div>
        </div>
      </div>

      <ModeTabs modes={['Prevention', 'Treatment']} active={mode} onChange={setMode} />

      <ConditionSaveButton
        onSave={handleSave}
        isSaving={isSaving}
        lastSaved={lastSaved}
        saveButtonText={t('protocols.saveDiabetesEntry', "Save Today's Entry")}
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
                <p className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-tight">{t('protocols.diabetesPreventionScore')}</p>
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
                  ? t('protocols.diabetesSummary')
                  : hasAnsweredDaily
                    ? t('protocols.saveToRecordScore', 'Save below to record this score for today')
                    : t('protocols.answerHabitsHint', 'Log your habits below to track your score')}
              </span>
            </div>
          </Card>

          <Card>
            <SectionTitle icon={Activity}>{t('protocols.dailyGlycemicDefense')}</SectionTitle>
            <YesNoToggle label={t('protocols.exercised20Min')} value={exercised} onChange={setExercised} goodAnswer={true} />
            <YesNoToggle label={t('protocols.hadAlcohol')} value={tookAlcohol} onChange={setTookAlcohol} goodAnswer={false} />
            <YesNoToggle label={t('protocols.ateJunkUltra')} value={ateJunk} onChange={setAteJunk} goodAnswer={false} />
            <YesNoToggle label={t('protocols.slept8Hours')} value={slept8} onChange={setSlept8} goodAnswer={true} />
            <div className="pt-2">
              <StressTracker value={stress} onChange={setStress} />
            </div>
          </Card>

          <Card>
            <SectionTitle icon={Calendar}>{t('protocols.yearlyScreening')}</SectionTitle>
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-1.5">
              {t('protocols.lastFbsPpbs')}
            </label>
            <input
              type="date"
              value={lastFbsPpbs}
              onChange={(e) => setLastFbsPpbs(e.target.value)}
              className="w-full h-11 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl px-3 text-sm font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:border-primary dark:focus:border-blue-400"
            />
            {fbsDue !== null && (
              <div className={`mt-3 p-3 rounded-xl border text-xs font-medium flex items-center gap-2.5 ${
                fbsDue
                  ? 'bg-rose-50/70 border-rose-200/80 text-rose-700 dark:bg-rose-500/10 dark:border-rose-500/25 dark:text-rose-300'
                  : 'bg-emerald-50/70 border-emerald-200/80 text-emerald-700 dark:bg-emerald-500/10 dark:border-emerald-500/25 dark:text-emerald-300'
              }`}>
                {fbsDue ? <AlertTriangle className="h-4 w-4 shrink-0" /> : <Check className="h-4 w-4 shrink-0" />}
                <span>{fbsDue ? t('protocols.overdueScreening') : t('protocols.upToDateScreening')}</span>
              </div>
            )}
          </Card>
        </>
      )}

      {mode === 'Treatment' && (
        <>
          <Card>
            <SectionTitle icon={Activity}>{t('protocols.quarterlyHba1c')}</SectionTitle>
            <div className="flex gap-2 mb-3">
              <input
                type="date"
                value={newHba1cDate}
                onChange={(e) => setNewHba1cDate(e.target.value)}
                className="flex-1 min-w-0 h-11 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl px-3 text-sm font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:border-primary dark:focus:border-blue-400"
              />
              <input
                type="number"
                step="0.1"
                placeholder={t('protocols.hba1cPlaceholder', 'e.g. 6.5%')}
                value={newHba1cValue}
                onChange={(e) => setNewHba1cValue(e.target.value)}
                className="w-24 h-11 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl px-3 text-sm font-medium text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-primary dark:focus:border-blue-400"
              />
              <button
                type="button"
                onClick={addHba1c}
                className="h-11 px-3.5 bg-primary hover:bg-primary-dark text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer flex items-center gap-1 shrink-0"
              >
                <Plus className="h-4 w-4" /> {t('protocols.addReading')}
              </button>
            </div>

            {chartData.length > 0 ? (
              <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 pt-3 pr-2" style={{ width: '100%', height: 210 }}>
                <ResponsiveContainer>
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.6} />
                    <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
                    <YAxis stroke="#64748b" fontSize={11} domain={['auto', 'auto']} />
                    <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '12px', color: '#fff', fontSize: '12px' }} />
                    <Line type="monotone" dataKey="HbA1c" stroke="#DB2777" strokeWidth={2.5} dot={{ r: 4, fill: '#DB2777' }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                {t('protocols.hba1cEmpty')}
              </p>
            )}

            {/* Compact History Trigger Bar */}
            {hba1cLog.length > 0 && (
              <button
                type="button"
                onClick={() => setShowHba1cHistoryModal(true)}
                className="w-full mt-3 min-h-[56px] px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex items-center justify-between gap-2 cursor-pointer text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-9 w-9 rounded-xl bg-pink-50 dark:bg-pink-500/15 text-pink-600 dark:text-pink-300 flex items-center justify-center shrink-0">
                    <History className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                      {t('protocols.hba1cHistory', { count: hba1cLog.length })}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {t('protocols.latest')}: {hba1cStats.latest}% · {t('protocols.average')}: {hba1cStats.avg}%
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-primary dark:text-blue-400 flex items-center gap-0.5 shrink-0">
                  {t('protocols.viewAllTests', 'View All Tests')} <ChevronRight className="h-4 w-4" />
                </span>
              </button>
            )}
          </Card>

          {/* Full HbA1c History & Analytics Modal */}
          {showHba1cHistoryModal && (
            <div className="fixed inset-0 bg-slate-900/50 z-[999] flex items-center justify-center p-4 animate-in fade-in duration-200">
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 max-w-md w-full border border-slate-200/70 dark:border-slate-800 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-200">
                {/* Modal Header */}
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-10 w-10 rounded-xl bg-pink-50 dark:bg-pink-500/15 text-pink-600 dark:text-pink-300 flex items-center justify-center shrink-0">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{t('protocols.hba1cRecords')}</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{t('protocols.hba1cQuarterly')}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowHba1cHistoryModal(false)}
                    className="h-9 w-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Quick HbA1c Summary */}
                {hba1cLog.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 my-3">
                    <div className="p-2.5 rounded-xl bg-pink-50/70 border border-pink-200/80 dark:bg-pink-500/10 dark:border-pink-500/25">
                      <span className="text-[11px] font-medium text-pink-700 dark:text-pink-300 block">{t('protocols.latest')}</span>
                      <span className="text-lg font-semibold text-slate-900 dark:text-slate-100">{hba1cStats.latest}%</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 dark:bg-emerald-500/10 dark:border-emerald-500/25">
                      <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 block">{t('protocols.lowestBest')}</span>
                      <span className="text-lg font-semibold text-slate-900 dark:text-slate-100">{hba1cStats.min}%</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-200/80 dark:bg-blue-500/10 dark:border-blue-500/25">
                      <span className="text-[11px] font-medium text-blue-700 dark:text-blue-300 block">{t('protocols.average')}</span>
                      <span className="text-lg font-semibold text-slate-900 dark:text-slate-100">{hba1cStats.avg}%</span>
                    </div>
                  </div>
                )}

                {/* Scrollable Timeline List */}
                <div className="flex-1 overflow-y-auto rounded-xl border border-slate-200/70 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                  {hba1cLog
                    .slice()
                    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                    .map((item) => {
                      const logDate = new Date(item.date);
                      const isNormal = item.value < 5.7;
                      const isPrediabetic = item.value >= 5.7 && item.value < 6.5;

                      return (
                        <div
                          key={item.date}
                          className="min-h-[56px] px-3 py-2.5 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="h-10 w-10 rounded-xl bg-pink-50 dark:bg-pink-500/15 text-pink-700 dark:text-pink-300 flex flex-col items-center justify-center shrink-0">
                              <span className="text-[11px] font-medium leading-none">{logDate.toLocaleString(activeLocale, { month: 'short' })}</span>
                              <span className="text-sm font-semibold leading-none mt-0.5">{logDate.getDate()}</span>
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">
                                {logDate.toLocaleDateString(activeLocale, { month: 'short', day: 'numeric', year: 'numeric' })}
                              </p>
                              <div className="flex items-center gap-2 mt-0.5">
                                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                  {item.value}%
                                </span>
                                <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                                  isNormal
                                    ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                    : isPrediabetic
                                    ? 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300'
                                    : 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300'
                                }`}>
                                  {isNormal ? t('protocols.normal') : isPrediabetic ? t('protocols.prediabetic') : t('protocols.diabetic')}
                                </span>
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => removeHba1c(item.date)}
                            className="h-8 w-8 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                            title={t('common.delete')}
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      );
                    })}
                </div>

                {/* Modal Footer */}
                <div className="pt-3 mt-1">
                  <button
                    type="button"
                    onClick={() => setShowHba1cHistoryModal(false)}
                    className="w-full h-11 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold rounded-xl cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                  >
                    {t('protocols.closeHistory')}
                  </button>
                </div>
              </div>
            </div>
          )}

          <Card>
            <SectionTitle icon={Calendar}>{t('protocols.annualOrganProtection')}</SectionTitle>
            <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              {YEARLY_CHECKS_TEMPLATE.map(c => {
                const dateVal = yearlyChecks[c.key] || '';
                const d = daysSince(dateVal);
                const isOverdue = d !== null && d > 365;
                const CheckIcon = CHECK_ICONS[c.key] || Calendar;
                return (
                  <div key={c.key} className="px-3 py-3">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="h-8 w-8 rounded-lg bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 flex items-center justify-center shrink-0">
                        <CheckIcon className="h-4 w-4" />
                      </div>
                      <p className="flex-1 min-w-0 text-sm font-medium text-slate-800 dark:text-slate-200 leading-snug">{c.labelKey ? t(c.labelKey, c.label) : c.label}</p>
                      {dateVal && (
                        <span className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full shrink-0 ${
                          isOverdue
                            ? 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300'
                            : 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        }`}>
                          {isOverdue ? t('protocols.overdue', 'Overdue') : t('protocols.ok', 'OK')}
                        </span>
                      )}
                    </div>
                    <input
                      type="date"
                      value={dateVal}
                      onChange={(e) => setYearlyChecks(prev => ({ ...prev, [c.key]: e.target.value }))}
                      className="w-full h-10 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl px-3 text-sm font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:border-primary dark:focus:border-blue-400"
                    />
                  </div>
                );
              })}
            </div>
          </Card>

          <Card>
            <SectionTitle icon={Activity}>{t('protocols.dailyDietaryGlycemic')}</SectionTitle>
            <YesNoToggle label={t('protocols.highCarbRefined')} value={ateHighCarb} onChange={setAteHighCarb} goodAnswer={false} />
          </Card>

          <TalkToDoctorCard
            specialty={t('protocols.diabetologist')}
            note={t('protocols.diabetologistNote')}
          />
        </>
      )}

      {/* Global Condition History Modal */}
      <ConditionHistoryModal
        title={t('protocols.diabetesHistoryTitle', 'Diabetes & Glycemic Tracking History')}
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
                {val.tookAlcohol !== undefined && (
                  <span>Alcohol: <b className="font-semibold">{val.tookAlcohol ? 'Yes' : 'No'}</b></span>
                )}
                {val.ateJunk !== undefined && (
                  <span>Junk Food: <b className="font-semibold">{val.ateJunk ? 'Yes' : 'No'}</b></span>
                )}
                {val.slept8 !== undefined && (
                  <span>8h Sleep: <b className="font-semibold">{val.slept8 ? 'Yes' : 'No'}</b></span>
                )}
                {val.lastFbsPpbs && (
                  <span>FBS/PPBS: <b className="font-semibold">{val.lastFbsPpbs}</b></span>
                )}
                {val.ateHighCarb !== undefined && (
                  <span>High Carb: <b className="font-semibold">{val.ateHighCarb ? 'Yes' : 'No'}</b></span>
                )}
              </div>
              {Array.isArray(val.hba1cLog) && val.hba1cLog.length > 0 && (
                <div className="pt-1.5 text-[11px] text-pink-700 dark:text-pink-300 font-medium border-t border-slate-100 dark:border-slate-800">
                  HbA1c: {val.hba1cLog.map((h: any) => `${h.date} (${h.value}%)`).join(', ')}
                </div>
              )}
            </div>
          );
        }}
      />
    </div>
  );
};
