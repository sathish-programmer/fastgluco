import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Brain, Activity, Plus, Pill, Heart, History, ChevronRight, X, CheckCircle2 } from 'lucide-react';
import { Card, SectionTitle, Slider1to10, YesNoToggle, TalkToDoctorCard, ConditionSaveButton, ConditionHistoryModal } from './shared/ConditionUI';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { HabitsService, type HabitLog } from '../services/habitsService';

const TIME_SLOTS = ['9:00 AM', '2:00 PM', '6:00 PM', '10:00 PM'];
const SYMPTOMS = [
  { key: 'tremor', labelKey: 'protocols.tremorSeverity', defaultLabel: 'Tremor Severity' },
  { key: 'rigidity', labelKey: 'protocols.rigiditySeverity', defaultLabel: 'Muscle Rigidity / Stiffness' },
  { key: 'bradykinesia', labelKey: 'protocols.bradykinesiaSeverity', defaultLabel: 'Bradykinesia (Slowness of Movement)' }
];

const DOPAMINE_BOOSTERS = [
  { key: 'hugged', labelKey: 'protocols.huggedLovedOne', defaultLabel: 'Hugged a loved one' },
  { key: 'kindWords', labelKey: 'protocols.receivedKindWords', defaultLabel: 'Received / gave kind words' },
  { key: 'morningSunlight', labelKey: 'protocols.morningSunlight', defaultLabel: 'Morning sunlight exposure' },
  { key: 'favouriteMusic', labelKey: 'protocols.favouriteMusic', defaultLabel: 'Listened to favourite music' },
  { key: 'gentleMassage', labelKey: 'protocols.gentleMassage', defaultLabel: 'Gentle massage / stretch' },
  { key: 'watchedComedy', labelKey: 'protocols.watchedComedy', defaultLabel: 'Laughed / watched comedy' }
];

export const ParkinsonModule: React.FC = () => {
  const { t } = useLanguage();
  const { apiUrl, token, user } = useAuth();
  const [showMedModal, setShowMedModal] = useState<boolean>(false);
  const [showDailyHistoryModal, setShowDailyHistoryModal] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [historyLogs, setHistoryLogs] = useState<HabitLog[]>([]);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  const [symptomScores, setSymptomScores] = useState<Record<string, Record<string, number>>>(() => {
    if (localStorage.getItem('mito_pd_date') !== new Date().toDateString()) return {};
    try {
      return JSON.parse(localStorage.getItem('mito_pd_symptom_scores') || '{}');
    } catch {
      return {};
    }
  });

  const [drugLog, setDrugLog] = useState<{ id: number; name: string; dose: string; time: string; taken?: boolean }[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('mito_pd_drug_log') || '[]');
    } catch {
      return [];
    }
  });

  const [drugName, setDrugName] = useState<string>('');
  const [drugDose, setDrugDose] = useState<string>('');
  const [drugTime, setDrugTime] = useState<string>('');

  const [slept8, setSlept8] = useState<boolean | null>(() => {
    if (localStorage.getItem('mito_pd_date') !== new Date().toDateString()) return null;
    const v = localStorage.getItem('mito_pd_slept8');
    return v === null ? null : v === 'true';
  });
  const [lovedActivity, setLovedActivity] = useState<boolean | null>(() => {
    if (localStorage.getItem('mito_pd_date') !== new Date().toDateString()) return null;
    const v = localStorage.getItem('mito_pd_loved');
    return v === null ? null : v === 'true';
  });
  const [lovedActivityNote, setLovedActivityNote] = useState<string>(() => {
    if (localStorage.getItem('mito_pd_date') !== new Date().toDateString()) return '';
    return localStorage.getItem('mito_pd_loved_note') || '';
  });
  const [darkChocolate, setDarkChocolate] = useState<boolean | null>(() => {
    if (localStorage.getItem('mito_pd_date') !== new Date().toDateString()) return null;
    const v = localStorage.getItem('mito_pd_choc');
    return v === null ? null : v === 'true';
  });
  const [boosters, setBoosters] = useState<Record<string, boolean>>(() => {
    if (localStorage.getItem('mito_pd_date') !== new Date().toDateString()) return {};
    try {
      return JSON.parse(localStorage.getItem('mito_pd_boosters') || '{}');
    } catch {
      return {};
    }
  });

  // Check if today has already been logged
  const isLoggedToday = useMemo(() => {
    const today = new Date().toDateString();
    return historyLogs.some(l => new Date(l.timestamp || (l as any).createdAt).toDateString() === today);
  }, [historyLogs]);

  // Load from backend on mount
  const loadHistory = useCallback(async () => {
    if (!token) return;
    try {
      const logs = await HabitsService.getRecentHabits(apiUrl, token, 'parkinson', 365);
      setHistoryLogs(logs || []);
      if (logs && logs.length > 0) {
        // 1. Persistent medication schedule
        for (const log of logs) {
          const val = log.value;
          if (val?.drugLog && Array.isArray(val.drugLog)) {
            setDrugLog(prev => {
              const map = new Map<number | string, any>();
              val.drugLog.forEach((d: any) => map.set(d.id || d.name, d));
              prev.forEach(d => map.set(d.id || d.name, d));
              return Array.from(map.values());
            });
            break;
          }
        }

        // 2. Daily habits & symptoms ONLY from today's log
        const currentToday = new Date().toDateString();
        const todayLog = logs.find(l => new Date(l.timestamp || (l as any).createdAt).toDateString() === currentToday);
        if (todayLog?.value) {
          const val = todayLog.value;
          if (val.symptomScores) {
            setSymptomScores(prev => ({ ...val.symptomScores, ...prev }));
          }
          if (val.slept8 !== undefined) setSlept8(val.slept8);
          if (val.lovedActivity !== undefined) setLovedActivity(val.lovedActivity);
          if (val.lovedActivityNote && !localStorage.getItem('mito_pd_loved_note')) setLovedActivityNote(val.lovedActivityNote);
          if (val.darkChocolate !== undefined) setDarkChocolate(val.darkChocolate);
          if (val.boosters) {
            setBoosters(prev => ({ ...val.boosters, ...prev }));
          }
          setLastSaved(new Date(todayLog.timestamp || (todayLog as any).createdAt));
        } else if (localStorage.getItem('mito_pd_date') !== currentToday) {
          // Reset daily items for fresh day
          setSymptomScores({});
          setSlept8(null);
          setLovedActivity(null);
          setLovedActivityNote('');
          setDarkChocolate(null);
          setBoosters({});
        }
      }
    } catch (e) {
      console.error('Failed to load parkinson history from cloud', e);
    }
  }, [apiUrl, token]);

  useEffect(() => {
    if (user?.id && token) {
      loadHistory();
    }
  }, [user?.id, token, loadHistory]);

  // Persist State to Local Storage (date-stamped)
  useEffect(() => {
    const today = new Date().toDateString();
    if (Object.keys(symptomScores).length > 0 || slept8 !== null || lovedActivity !== null || darkChocolate !== null || Object.keys(boosters).length > 0) {
      localStorage.setItem('mito_pd_date', today);
    }
    localStorage.setItem('mito_pd_symptom_scores', JSON.stringify(symptomScores));
  }, [symptomScores, slept8, lovedActivity, darkChocolate, boosters]);
  useEffect(() => { localStorage.setItem('mito_pd_drug_log', JSON.stringify(drugLog)); }, [drugLog]);
  useEffect(() => { if (slept8 !== null) localStorage.setItem('mito_pd_slept8', String(slept8)); }, [slept8]);
  useEffect(() => { if (lovedActivity !== null) localStorage.setItem('mito_pd_loved', String(lovedActivity)); }, [lovedActivity]);
  useEffect(() => { localStorage.setItem('mito_pd_loved_note', lovedActivityNote); }, [lovedActivityNote]);
  useEffect(() => { if (darkChocolate !== null) localStorage.setItem('mito_pd_choc', String(darkChocolate)); }, [darkChocolate]);
  useEffect(() => { localStorage.setItem('mito_pd_boosters', JSON.stringify(boosters)); }, [boosters]);

  const showFeedback = (msg: string) => {
    setSaveToast(msg);
    setTimeout(() => setSaveToast(null), 2500);
  };

  const [lastSavedSlot, setLastSavedSlot] = useState<string | null>(null);

  const setScore = (slot: string, key: string, value: number) => {
    setSymptomScores(prev => {
      const next = {
        ...prev,
        [slot]: {
          ...(prev[slot] || { tremor: 1, rigidity: 1, bradykinesia: 1 }),
          [key]: value
        }
      };
      return next;
    });
    setLastSavedSlot(slot);
  };

  const addDrug = () => {
    const trimmedName = drugName.trim();
    if (!trimmedName) {
      showFeedback('Please enter medication name');
      return;
    }

    const now = new Date();
    const fallbackTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const finalTime = drugTime || fallbackTime;

    const newEntry = {
      id: Date.now(),
      name: trimmedName,
      dose: drugDose.trim() || 'Standard Dose',
      time: finalTime,
      taken: true
    };

    setDrugLog(prev => [...prev, newEntry].sort((a, b) => a.time.localeCompare(b.time)));
    setDrugName('');
    setDrugDose('');
    setDrugTime('');
    showFeedback(`Logged ${trimmedName} at ${finalTime}`);
  };

  const toggleDrugTaken = (id: number) => {
    setDrugLog(prev => prev.map(d => d.id === id ? { ...d, taken: !d.taken } : d));
  };

  const removeDrug = (id: number) => {
    setDrugLog(prev => prev.filter(d => d.id !== id));
    showFeedback(t('protocols.medicationDoseRemoved'));
  };

  const toggleBooster = (b: string) => {
    setBoosters(prev => {
      const next = { ...prev, [b]: !prev[b] };
      return next;
    });
  };

  const activeBoosterList = useMemo(() => {
    const list: string[] = [];
    DOPAMINE_BOOSTERS.forEach(b => {
      if (boosters[b.key]) list.push(b.key);
    });
    if (slept8 === true) list.push('8 Hours Restful Sleep');
    if (lovedActivity === true) list.push(lovedActivityNote ? `Activity: ${lovedActivityNote}` : 'Loved Activity');
    if (darkChocolate === true) list.push('Dark Chocolate (>70%)');
    return list;
  }, [boosters, slept8, lovedActivity, lovedActivityNote, darkChocolate]);

  const boosterCount = activeBoosterList.length;

  const chartData = TIME_SLOTS.map(slot => ({
    time: slot,
    Tremor: symptomScores[slot]?.tremor ?? null,
    Rigidity: symptomScores[slot]?.rigidity ?? null,
    Bradykinesia: symptomScores[slot]?.bradykinesia ?? null
  }));

  const hasAnyScore = Object.values(symptomScores).some(slot =>
    slot && Object.values(slot).some(v => typeof v === 'number')
  );

  const loggedSlotsCount = useMemo(() => {
    return TIME_SLOTS.filter(slot => {
      const slotScores = symptomScores[slot];
      return slotScores && Object.values(slotScores).some(v => typeof v === 'number');
    }).length;
  }, [symptomScores]);

  const medsTakenCount = useMemo(() => {
    return drugLog.filter(d => d.taken !== false).length;
  }, [drugLog]);

  const handleSave = async () => {
    if (!token) return;
    try {
      setIsSaving(true);
      const payload = {
        symptomScores,
        drugLog,
        slept8,
        lovedActivity,
        lovedActivityNote,
        darkChocolate,
        boosters,
        boosterCount,
        loggedSlotsCount,
        medsTakenCount
      };
      await HabitsService.logHabit(apiUrl, token, 'parkinson', payload);
      setLastSaved(new Date());
      await loadHistory();
    } catch (err) {
      console.error('Failed to save parkinson log', err);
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
      console.error('Failed to delete parkinson habit log', err);
    }
  };

  return (
    <div className="space-y-5 relative">
      {/* Toast Confirmation */}
      {saveToast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] bg-slate-900/95 text-white dark:bg-white dark:text-slate-900 px-4 py-2.5 rounded-xl shadow-[0_10px_28px_-10px_rgba(15,23,42,0.45)] border border-slate-700/40 text-sm font-medium flex items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-200">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 dark:text-emerald-600 shrink-0" />
          <span>{saveToast}</span>
        </div>
      )}

      {/* Module Title Banner */}
      <div className="rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] p-4">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-cyan-50 dark:bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 flex items-center justify-center shrink-0">
            <Brain className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-cyan-700 dark:text-cyan-300">{t('protocols.neuroprotectiveCare')}</p>
            <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-50 leading-snug">{t('protocols.parkinsonProtocol')}</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed max-w-xl">
              {t('protocols.parkinsonSubtitle')}
            </p>
          </div>
        </div>

        {/* Live Multi-Metric Counters & Progress */}
        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div className="rounded-xl p-3 bg-teal-50/70 border border-teal-200/80 dark:bg-teal-500/10 dark:border-teal-500/25">
              <span className="text-xs font-medium text-teal-700 dark:text-teal-300 block truncate">{t('protocols.dopamineBoostersToday')}</span>
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-50">{t('protocols.activeBoosters', { count: boosterCount })}</span>
            </div>
            <div className="rounded-xl p-3 bg-cyan-50/70 border border-cyan-200/80 dark:bg-cyan-500/10 dark:border-cyan-500/25">
              <span className="text-xs font-medium text-cyan-700 dark:text-cyan-300 block truncate">{t('protocols.symptomsTracked', 'Symptom Slots')}</span>
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-50">{t('protocols.slotsLoggedCount', { count: loggedSlotsCount }, `${loggedSlotsCount} / 4 Logged`)}</span>
            </div>
            <div className="rounded-xl p-3 bg-emerald-50/70 border border-emerald-200/80 dark:bg-emerald-500/10 dark:border-emerald-500/25 col-span-2 sm:col-span-1">
              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300 block truncate">{t('protocols.medsTaken', 'Meds Taken')}</span>
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-50">{t('protocols.medsTakenCount', { taken: medsTakenCount, total: drugLog.length || 0 }, `${medsTakenCount} / ${drugLog.length || 0} Doses`)}</span>
            </div>
          </div>
          <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-cyan-500 transition-all duration-500 rounded-full"
              style={{ width: `${Math.min(100, Math.round(((boosterCount + (loggedSlotsCount > 0 ? 3 : 0)) / 12) * 100))}%` }}
            ></div>
          </div>
        </div>
      </div>

      <ConditionSaveButton
        onSave={handleSave}
        isSaving={isSaving}
        lastSaved={lastSaved}
        saveButtonText={t('protocols.saveParkinsonEntry', "Save Today's Entry")}
        onViewHistory={() => setShowDailyHistoryModal(true)}
        historyCount={historyLogs.length}
        isLoggedToday={isLoggedToday}
      />

      {/* Symptom Severity by Time of Day */}
      <Card>
        <SectionTitle icon={Brain}>{t('protocols.symptomSeverityByTime')}</SectionTitle>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
          {t('protocols.symptomSeverityDesc')}
        </p>
        <div className="space-y-4">
          {TIME_SLOTS.map(slot => {
            const slotScores = symptomScores[slot] || {};
            const vals = [slotScores.tremor, slotScores.rigidity, slotScores.bradykinesia].filter((v): v is number => typeof v === 'number');
            const avgSlotScore = vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1) : null;

            return (
              <div key={slot} className="border-t border-slate-100 dark:border-slate-800 pt-3.5 first:border-t-0 first:pt-0">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-cyan-700 dark:text-cyan-300">{slot}</span>
                    {lastSavedSlot === slot && (
                      <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 rounded-full flex items-center gap-1 animate-in fade-in">
                        <CheckCircle2 className="h-3 w-3" /> {t('protocols.autoSaved', 'Saved')}
                      </span>
                    )}
                  </div>
                  {avgSlotScore && (
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300">
                      {t('protocols.avgSeverity', { score: avgSlotScore })}
                    </span>
                  )}
                </div>
                <div className="space-y-2">
                  {SYMPTOMS.map(s => (
                    <Slider1to10
                      key={s.key}
                      label={t(s.labelKey, s.defaultLabel)}
                      value={symptomScores[slot]?.[s.key]}
                      onChange={(v) => setScore(slot, s.key, v)}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Today's Motor Fluctuation Pattern */}
      {hasAnyScore && (
        <Card>
          <SectionTitle icon={Activity}>{t('protocols.motorFluctuationCurve')}</SectionTitle>
          <div style={{ width: '100%', height: 230 }}>
            <ResponsiveContainer>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.6} />
                <XAxis dataKey="time" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} domain={[1, 10]} />
                <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '12px', color: '#fff', fontSize: '12px' }} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '12px' }} />
                <Line type="monotone" dataKey="Tremor" stroke="#EF4444" strokeWidth={2.5} connectNulls dot={{ r: 3.5 }} />
                <Line type="monotone" dataKey="Rigidity" stroke="#F59E0B" strokeWidth={2.5} connectNulls dot={{ r: 3.5 }} />
                <Line type="monotone" dataKey="Bradykinesia" stroke="#0891B2" strokeWidth={2.5} connectNulls dot={{ r: 3.5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {/* Medication Tracker */}
      <Card>
        <SectionTitle icon={Pill}>{t('protocols.medicationSchedule')}</SectionTitle>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-3">
          <input
            type="text"
            placeholder={t('protocols.drugNamePlaceholder')}
            value={drugName}
            onChange={(e) => setDrugName(e.target.value)}
            className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl h-11 px-3 text-sm font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:border-primary"
          />
          <input
            type="text"
            placeholder={t('protocols.dosePlaceholder')}
            value={drugDose}
            onChange={(e) => setDrugDose(e.target.value)}
            className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl h-11 px-3 text-sm font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:border-primary"
          />
          <input
            type="time"
            value={drugTime}
            onChange={(e) => setDrugTime(e.target.value)}
            className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl h-11 px-3 text-sm font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:border-primary"
          />
        </div>
        <button
          type="button"
          onClick={addDrug}
          className="w-full h-11 bg-primary hover:bg-primary-dark text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5 mb-3"
        >
          <Plus className="h-4 w-4" /> {t('protocols.logDoseTiming')}
        </button>

        {drugLog.length > 0 ? (
          <div className="space-y-2">
            <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            {drugLog.map(d => (
              <div
                key={d.id}
                className="min-h-12 px-3 py-2.5 flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => toggleDrugTaken(d.id)}
                    className={`h-6 w-6 rounded-md border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                      d.taken !== false
                        ? 'bg-emerald-500 border-emerald-500 text-white'
                        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900'
                    }`}
                    title="Toggle taken status"
                  >
                    {d.taken !== false && <CheckCircle2 className="h-3.5 w-3.5" />}
                  </button>
                  <div className="min-w-0">
                    <p className={`font-medium text-sm truncate ${d.taken !== false ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400 line-through'}`}>
                      {d.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {d.dose}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-cyan-700 dark:text-cyan-300 font-semibold text-xs px-2 py-0.5 rounded-full bg-cyan-50 dark:bg-cyan-500/15 tabular-nums">
                    {d.time}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeDrug(d.id)}
                    className="h-8 w-8 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400 flex items-center justify-center transition-colors cursor-pointer"
                    title="Delete entry"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
            </div>

            {/* View Full History Button */}
            <button
              type="button"
              onClick={() => setShowMedModal(true)}
              className="w-full min-h-12 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex items-center justify-between gap-2 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer text-left"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="h-9 w-9 rounded-xl bg-cyan-50 dark:bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 flex items-center justify-center shrink-0"><History className="h-4 w-4" /></span>
                {t('protocols.medicationSchedule')} ({t('protocols.recordedCount', { count: drugLog.length, defaultValue: `${drugLog.length} Recorded` })})
              </span>
              <span className="text-primary font-semibold flex items-center gap-0.5 text-xs shrink-0">
                {t('protocols.manage', 'Manage')} <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </button>
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">{t('protocols.noDosesLoggedToday', 'No medication doses logged today. Enter your dose details above to track schedule adherence.')}</p>
        )}
      </Card>

      {/* Medication History Modal */}
      {showMedModal && (
        <div className="fixed inset-0 bg-slate-900/60 z-[999] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 max-w-md w-full border border-slate-200/70 dark:border-slate-800 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.3)] flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="h-10 w-10 rounded-xl bg-cyan-50 dark:bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 flex items-center justify-center shrink-0">
                  <Pill className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{t('protocols.medicationSchedule')}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t('protocols.doseTimingsAdherence', 'Daily dose timings & adherence')}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowMedModal(false)}
                className="h-8 w-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto my-3 rounded-2xl border border-slate-200/70 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              {drugLog.map(d => (
                <div
                  key={d.id}
                  className="min-h-12 p-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleDrugTaken(d.id)}
                      className={`h-6 w-6 rounded-lg border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                        d.taken !== false
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900'
                      }`}
                    >
                      {d.taken !== false && <CheckCircle2 className="h-4 w-4" />}
                    </button>
                    <div className="min-w-0">
                      <p className={`font-medium text-sm truncate ${d.taken !== false ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400 line-through'}`}>
                        {d.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {d.dose} · {t('protocols.scheduledFor', 'Scheduled for')} <strong className="font-semibold text-cyan-700 dark:text-cyan-300">{d.time}</strong>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeDrug(d.id)}
                    className="h-8 w-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    title={t('common.delete')}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 mt-2">
              <button
                type="button"
                onClick={() => setShowMedModal(false)}
                className="w-full h-11 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold rounded-xl cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                {t('protocols.closeSchedule', 'Close Schedule')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mood & Dopamine Boosters */}
      <Card>
        <SectionTitle icon={Heart}>{t('protocols.moodDopamineSupport', 'Mood & Dopamine Support')}</SectionTitle>
        <YesNoToggle label={t('protocols.slept8Hours', '8 Hours Restful Sleep')} value={slept8} onChange={setSlept8} goodAnswer={true} />
        <YesNoToggle
          label={t('protocols.lovedActivity', 'Engaged in Loved Activity (10+ mins)')}
          sublabel={t('protocols.lovedActivitySub', 'Singing, drawing, gardening, or hobbies')}
          value={lovedActivity}
          onChange={setLovedActivity}
          goodAnswer={true}
        />
        {lovedActivity === true && (
          <input
            type="text"
            placeholder={t('protocols.lovedActivityPlaceholder', 'What activity did you enjoy?')}
            value={lovedActivityNote}
            onChange={(e) => setLovedActivityNote(e.target.value)}
            className="w-full mt-2 mb-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl h-11 px-3 text-sm font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:border-primary"
          />
        )}
        <YesNoToggle
          label={t('protocols.ateDarkChocolate', 'Ate dark chocolate (>70% cacao) today?')}
          value={darkChocolate}
          onChange={setDarkChocolate}
          goodAnswer={true}
        />

        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 block mb-2">
            {t('protocols.selectDopamineBoosters', 'Select Dopamine Boosters Experienced Today:')}
          </span>
          <div className="flex flex-wrap gap-2">
            {DOPAMINE_BOOSTERS.map(b => (
              <button
                key={b.key}
                type="button"
                onClick={() => toggleBooster(b.key)}
                className={`px-3 h-9 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                  boosters[b.key]
                    ? 'bg-teal-50 text-teal-700 border-teal-300 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/40'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {t(b.labelKey, b.defaultLabel)}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <TalkToDoctorCard
        specialty={t('protocols.neurologist')}
        note={t('protocols.parkinsonDoctorNote')}
      />

      {/* Global Parkinson History Modal */}
      <ConditionHistoryModal
        title={t('protocols.parkinsonHistoryTitle', "Parkinson's Care & Dopamine Tracking History")}
        isOpen={showDailyHistoryModal}
        onClose={() => setShowDailyHistoryModal(false)}
        logs={historyLogs}
        onDelete={handleDeleteHistoryLog}
        renderLogDetails={(val) => {
          if (!val) return null;
          return (
            <div className="space-y-1.5 mt-1 text-[11px] text-slate-600 dark:text-slate-300">
              <div className="flex flex-wrap items-center gap-2">
                {val.boosterCount !== undefined && (
                  <span className="font-semibold px-2 py-0.5 rounded-full text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-500/15">
                    Boosters: {val.boosterCount} active
                  </span>
                )}
                {val.medsTakenCount !== undefined && (
                  <span className="font-semibold px-2 py-0.5 rounded-full text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15">
                    Meds: {val.medsTakenCount} doses
                  </span>
                )}
                {val.loggedSlotsCount !== undefined && (
                  <span className="font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                    Symptom Slots: {val.loggedSlotsCount}/4
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1 text-[11px] pt-1">
                {val.slept8 !== undefined && (
                  <span>8h Sleep: <b>{val.slept8 ? 'Yes' : 'No'}</b></span>
                )}
                {val.lovedActivity !== undefined && (
                  <span>Loved Activity: <b>{val.lovedActivity ? 'Yes' : 'No'}</b></span>
                )}
                {val.darkChocolate !== undefined && (
                  <span>Dark Chocolate: <b>{val.darkChocolate ? 'Yes' : 'No'}</b></span>
                )}
              </div>
              {Array.isArray(val.drugLog) && val.drugLog.length > 0 && (
                <div className="pt-1 text-[11px] text-cyan-700 dark:text-cyan-300 font-medium border-t border-slate-100 dark:border-slate-800">
                  Meds: {val.drugLog.map((d: any) => `${d.name} (${d.time || 'Daily'})`).join(', ')}
                </div>
              )}
            </div>
          );
        }}
      />
    </div>
  );
};
