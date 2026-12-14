import React, { useState, useEffect, useRef } from 'react';
import { 
  ArrowLeft, 
  Wind, 
  Play, 
  Pause, 
  RotateCcw, 
  Clock, 
  Trash2, 
  HeartPulse, 
  Brain, 
  ShieldCheck, 
  Activity, 
  Zap,
  ListChecks,
  ClipboardCheck,
  CalendarClock,
  Bell,
  History
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { HabitsService, type HabitLog } from '../../services/habitsService';
import { scheduleHabitReminder, BREATHWORK_NOTIFICATION_ID, playNotificationChime } from '../../utils/notificationScheduler';

interface BreathLogScreenProps {
  onBack: () => void;
  initialFilter?: '7' | '30' | '365';
}

type TechniqueId = 'box' | 'relax478' | 'coherent' | 'energizing';

interface Technique {
  id: TechniqueId;
  name: string;
  tagline: string;
  badge: string;
  description: string;
  phases: { name: string; duration: number; instruction: string }[];
  benefit: string;
  recommendedMinutes: number;
}

export const BreathLogScreen: React.FC<BreathLogScreenProps> = ({ onBack, initialFilter }) => {
  const { user, token, apiUrl } = useAuth();
  const { showToast } = useToast();
  const { t, language } = useLanguage();

  const LOCALE_MAP: Record<string, string> = {
    en: 'en-US',
    ta: 'ta-IN',
    te: 'te-IN',
    kn: 'kn-IN',
    hi: 'hi-IN'
  };
  const activeLocale = LOCALE_MAP[language] || 'en-US';

  const TECHNIQUES: Technique[] = [
    {
      id: 'box',
      name: t('breath.techniques.box.name', 'Box Breathing'),
      tagline: t('breath.techniques.box.tagline', '4-4-4-4 Navy SEAL Focus'),
      badge: t('breath.techniques.box.badge', 'Cellular Calm'),
      description: t('breath.techniques.box.description', 'Equal duration for inhale, hold, exhale, hold. Balances autonomic nervous system and clears mental brain fog.'),
      phases: [
        { name: t('breath.phaseNameInhale', 'Inhale'), duration: 4, instruction: t('breath.techniques.box.phaseInhale', 'Breathe in slowly through your nose into the abdomen') },
        { name: t('breath.phaseNameHold', 'Hold'), duration: 4, instruction: t('breath.techniques.box.phaseHold', 'Hold gently with lungs comfortably full') },
        { name: t('breath.phaseNameExhale', 'Exhale'), duration: 4, instruction: t('breath.techniques.box.phaseExhale', 'Smoothly release breath through nose or mouth') },
        { name: t('breath.phaseNameHold', 'Hold'), duration: 4, instruction: t('breath.techniques.box.phaseHoldEmpty', 'Rest quietly before the next breath') }
      ],
      benefit: t('breath.techniques.box.benefit', 'Lowers acute sympathetic surge & cortisol spike within 3 minutes.'),
      recommendedMinutes: 5
    },
    {
      id: 'relax478',
      name: t('breath.techniques.relax478.name', '4-7-8 Relaxing Breath'),
      tagline: t('breath.techniques.relax478.tagline', 'Dr. Weil Parasympathetic Brake'),
      badge: t('breath.techniques.relax478.badge', 'Deep Rest'),
      description: t('breath.techniques.relax478.description', 'Extended hold and slow exhalation triggers strong vagal nerve stimulation and slows rapid pulse.'),
      phases: [
        { name: t('breath.phaseNameInhale', 'Inhale'), duration: 4, instruction: t('breath.techniques.relax478.phaseInhale', 'Inhale quietly through nose') },
        { name: t('breath.phaseNameHold', 'Hold'), duration: 7, instruction: t('breath.techniques.relax478.phaseHold', 'Retain oxygen gently without straining') },
        { name: t('breath.phaseNameExhale', 'Exhale'), duration: 8, instruction: t('breath.techniques.relax478.phaseExhale', 'Exhale completely with a gentle whoosh sound') }
      ],
      benefit: t('breath.techniques.relax478.benefit', 'Boosts melatonin readiness, lowers blood pressure, ideal for sleep & evening wind-down.'),
      recommendedMinutes: 4
    },
    {
      id: 'coherent',
      name: t('breath.techniques.coherent.name', 'Coherent Resonant (5.5s)'),
      tagline: t('breath.techniques.coherent.tagline', 'Optimal HRV & Vascular Tone'),
      badge: t('breath.techniques.coherent.badge', 'Heart Coherence'),
      description: t('breath.techniques.coherent.description', 'Breathe at roughly 5.5 to 6 breaths per minute to align heart rate variability (HRV) with respiratory rhythm.'),
      phases: [
        { name: t('breath.phaseNameInhale', 'Inhale'), duration: 5.5, instruction: t('breath.techniques.coherent.phaseInhale', 'Smooth continuous diaphragmatic inhale') },
        { name: t('breath.phaseNameExhale', 'Exhale'), duration: 5.5, instruction: t('breath.techniques.coherent.phaseExhale', 'Smooth effortless release without pauses') }
      ],
      benefit: t('breath.techniques.coherent.benefit', 'Maximizes nitric oxide absorption & cellular perfusion.'),
      recommendedMinutes: 10
    },
    {
      id: 'energizing',
      name: t('breath.techniques.energizing.name', 'Diaphragmatic Belly Reset'),
      tagline: t('breath.techniques.energizing.tagline', 'Deep Lymphatic & Lung Oxygenation'),
      badge: t('breath.techniques.energizing.badge', 'Vitality'),
      description: t('breath.techniques.energizing.description', 'Deep abdominal expansion that massages internal organs and engages lower lung lobes where capillary density is highest.'),
      phases: [
        { name: t('breath.phaseNameInhale', 'Deep Inhale'), duration: 4, instruction: t('breath.techniques.energizing.phaseInhale', 'Expand belly first, then ribcage, then upper chest') },
        { name: t('breath.phaseNamePause', 'Pause'), duration: 2, instruction: t('breath.techniques.energizing.phasePause', 'Brief mindful pause') },
        { name: t('breath.phaseNameExhale', 'Full Exhale'), duration: 6, instruction: t('breath.techniques.energizing.phaseExhale', 'Draw navel gently back toward the spine') }
      ],
      benefit: t('breath.techniques.energizing.benefit', 'Expels stagnant air in lung bases and improves mitochondrial respiration.'),
      recommendedMinutes: 5
    }
  ];

  const [selectedTech, setSelectedTech] = useState<TechniqueId>('box');
  const [isActive, setIsActive] = useState(false);
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [phaseSecondsLeft, setPhaseSecondsLeft] = useState(0);
  const [totalSecondsTrained, setTotalSecondsTrained] = useState(0);
  const [completedCycles, setCompletedCycles] = useState(0);

  const [customMinutes, setCustomMinutes] = useState<number>(5);
  const [logging, setLogging] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<'7' | '30' | '365'>(initialFilter || '7');
  const [history, setHistory] = useState<HabitLog[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [reminderTime, setReminderTime] = useState('08:00');
  const [savingReminder, setSavingReminder] = useState(false);

  const currentTechnique = TECHNIQUES.find(t => t.id === selectedTech) || TECHNIQUES[0];
  const activePhase = currentTechnique.phases[phaseIndex] || currentTechnique.phases[0];

  // Ref to handle timer interval
  const timerRef = useRef<any>(null);

  useEffect(() => {
    if (initialFilter) {
      setHistoryFilter(initialFilter);
    }
  }, [initialFilter]);

  useEffect(() => {
    if (user?.id && token) {
      loadHistory(Number(historyFilter));
    }
  }, [user?.id, token, historyFilter]);

  // Reset pacer when technique changes
  useEffect(() => {
    setIsActive(false);
    setPhaseIndex(0);
    setPhaseSecondsLeft(currentTechnique.phases[0].duration);
    setCompletedCycles(0);
    setTotalSecondsTrained(0);
  }, [selectedTech]);

  // Pacer timer engine
  useEffect(() => {
    if (!isActive) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    const intervalStepMs = 100; // high precision tick
    let currentPhaseIdx = phaseIndex;
    let currentRemaining = phaseSecondsLeft > 0 ? phaseSecondsLeft : currentTechnique.phases[0].duration;

    timerRef.current = setInterval(() => {
      currentRemaining = Math.max(0, currentRemaining - 0.1);
      setTotalSecondsTrained(prev => prev + 0.1);

      if (currentRemaining <= 0.05) {
        // Next phase
        const nextPhaseIdx = (currentPhaseIdx + 1) % currentTechnique.phases.length;
        if (nextPhaseIdx === 0) {
          setCompletedCycles(c => c + 1);
        }
        currentPhaseIdx = nextPhaseIdx;
        currentRemaining = currentTechnique.phases[nextPhaseIdx].duration;
        setPhaseIndex(nextPhaseIdx);
      }

      setPhaseSecondsLeft(Math.round(currentRemaining * 10) / 10);
    }, intervalStepMs);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isActive, phaseIndex, selectedTech]);

  const toggleTrainer = () => {
    if (!isActive && phaseSecondsLeft <= 0) {
      setPhaseIndex(0);
      setPhaseSecondsLeft(currentTechnique.phases[0].duration);
    }
    setIsActive(!isActive);
  };

  const resetTrainer = () => {
    setIsActive(false);
    setPhaseIndex(0);
    setPhaseSecondsLeft(currentTechnique.phases[0].duration);
    setCompletedCycles(0);
    setTotalSecondsTrained(0);
  };

  const loadHistory = async (days: number = Number(historyFilter)) => {
    if (!user?.id || !token) return;
    try {
      setLoadingHistory(true);
      const logs = await HabitsService.getRecentHabits(apiUrl, token, 'Breath', days);
      // Strictly show actual practiced breath sessions (filter out "Not Today" check-ins)
      const practicedSessions = (logs || []).filter(item => {
        const v = (item.value || {}) as any;
        const mins = v.minutes !== undefined ? v.minutes : (v.duration !== undefined ? v.duration : 0);
        const isNotPracticed = v.done === false || v.isCompleted === false || mins === 0 || (typeof v.option === 'string' && v.option.toLowerCase().includes('not today'));
        return !isNotPracticed && mins > 0;
      });
      setHistory(practicedSessions);
    } catch (err) {
      console.error('Failed to load breath history:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleLogBreath = async (minutesToLog: number) => {
    if (!user?.id) return;
    setLogging(true);
    try {
      await HabitsService.logHabit(apiUrl, token, 'Breath', {
        minutes: minutesToLog,
        technique: currentTechnique.name,
        techniqueId: currentTechnique.id,
        isCompleted: true,
        done: true,
        cycles: completedCycles > 0 ? completedCycles : Math.round(minutesToLog * 60 / currentTechnique.phases.reduce((acc, p) => acc + p.duration, 0))
      });
      playNotificationChime();
      showToast(`${t('common.logged', 'Logged')} ${minutesToLog} ${t('common.minutes', 'Minutes')} ${currentTechnique.name}! ${t('breath.repairForceBreadcrumb', 'Repair Force · Cellular Breath')}`, 'success');
      await loadHistory();
    } catch (err) {
      console.error('Failed to log breathwork', err);
      showToast('Could not save breathwork log. Please try again.', 'error');
    } finally {
      setLogging(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!token) return;
    try {
      await HabitsService.deleteHabit(apiUrl, token, id);
      showToast('Deleted habit log', 'info');
      await loadHistory();
    } catch (err) {
      console.error('Failed to delete log', err);
    }
  };

  const handleSaveReminder = async () => {
    if (!reminderTime) return;
    setSavingReminder(true);
    try {
      await scheduleHabitReminder(
        BREATHWORK_NOTIFICATION_ID,
        'Power of Breath Reminder 🫁',
        'Take 5 mindful minutes for box breathing to oxygenate your cells and lower stress hormones.',
        reminderTime
      );
      playNotificationChime();
      showToast(`${t('breath.notificationTitle', 'Daily Breathwork Notification')}: ${reminderTime}`, 'success');
    } catch (err) {
      console.error('Failed to schedule reminder', err);
      showToast('Failed to schedule reminder.', 'error');
    } finally {
      setSavingReminder(false);
    }
  };

  // Compute visual circle scale
  const isHolding = activePhase.name.toLowerCase().includes('hold') || activePhase.name.toLowerCase().includes('pause');
  const isInhaling = activePhase.name.toLowerCase().includes('inhale');
  const isExhaling = activePhase.name.toLowerCase().includes('exhale');

  let orbScale = 1;
  if (isActive) {
    const fraction = (activePhase.duration - phaseSecondsLeft) / activePhase.duration;
    if (isInhaling) {
      orbScale = 1 + fraction * 0.45; // 1.0 -> 1.45
    } else if (isExhaling) {
      orbScale = 1.45 - fraction * 0.45; // 1.45 -> 1.0
    } else if (isHolding) {
      orbScale = phaseIndex === 1 ? 1.45 : 1.0;
    }
  }

  const cardCls = 'rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)]';
  const filterBtn = (active: boolean) => `h-7 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
    active
      ? 'bg-white dark:bg-slate-700 text-cyan-700 dark:text-cyan-300 shadow-sm'
      : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
  }`;

  return (
    <div 
      className="pb-28 px-4 max-w-4xl mx-auto bg-slate-50 dark:bg-slate-950 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100 transition-colors duration-300"
    >
      {/* Internal Subpage Header */}
      <div
        className="sub-page-internal-header sticky top-0 z-20 -mx-4 px-4 pb-3 mb-4 bg-white dark:bg-slate-900 border-b border-slate-200/70 dark:border-slate-800 flex items-center gap-3"
        style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
      >
        <button 
          onClick={onBack}
          aria-label={t('common.back', 'Back')}
          className="h-10 w-10 shrink-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-semibold text-slate-900 dark:text-white leading-tight truncate">
            {t('breath.powerOfBreath', 'Power of Breath')}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {t('breath.repairForceBreadcrumb', 'Repair Force · Cellular Breath')}
          </p>
        </div>
        <span className="hidden min-[380px]:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 whitespace-nowrap shrink-0">
          <Wind className="w-3 h-3" /> {t('breath.activeRepair', 'Active Repair')}
        </span>
      </div>

      <div className="space-y-4">
        {/* Hero Overview Card */}
        <div className="rounded-2xl border p-4 bg-cyan-50/70 border-cyan-200/80 dark:bg-cyan-500/10 dark:border-cyan-500/25">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 shrink-0 rounded-xl bg-white dark:bg-slate-900 text-cyan-600 dark:text-cyan-300 flex items-center justify-center border border-cyan-200/80 dark:border-cyan-500/25">
              <Wind className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-cyan-700 dark:text-cyan-300">
                {t('breath.mitochondrialAtpBadge', 'Mitochondrial ATP & Vagal Tone')}
              </p>
              <h2 className="text-[15px] font-semibold text-slate-900 dark:text-white leading-snug mt-0.5">
                {t('breath.heroTitle', 'Breathe intentionally to reset cellular stress')}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mt-1">
                {t('breath.heroDesc', 'Slow nasal breathing releases sinus nitric oxide, dilates micro-vessels, and activates the parasympathetic brake to halt cellular oxidation.')}
              </p>
            </div>
          </div>
        </div>

        {/* Summary tiles */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl border p-3 bg-cyan-50/70 border-cyan-200/80 dark:bg-cyan-500/10 dark:border-cyan-500/25 min-w-0">
            <p className="text-xs font-medium text-cyan-700 dark:text-cyan-300 truncate">{t('breath.sinusNo', 'Sinus NO')}</p>
            <p className="mt-1 text-2xl leading-none font-semibold text-slate-900 dark:text-white">+15x</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">{t('breath.viaNasal', 'via Nasal')}</p>
          </div>
          <div className="rounded-2xl border p-3 bg-emerald-50/70 border-emerald-200/80 dark:bg-emerald-500/10 dark:border-emerald-500/25 min-w-0">
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300 truncate">{t('breath.hrv', 'HRV')}</p>
            <p className="mt-1 text-2xl leading-none font-semibold text-slate-900 dark:text-white">+42%</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">{t('breath.coherence', 'Coherence')}</p>
          </div>
          <div className="rounded-2xl border p-3 bg-teal-50/70 border-teal-200/80 dark:bg-teal-500/10 dark:border-teal-500/25 min-w-0">
            <p className="text-xs font-medium text-teal-700 dark:text-teal-300 truncate">{t('breath.cortisol', 'Cortisol')}</p>
            <p className="mt-1 text-2xl leading-none font-semibold text-slate-900 dark:text-white">-35%</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">{t('breath.fiveMinSession', '5 min session')}</p>
          </div>
        </div>

        {/* Technique Selector */}
        <div className={`${cardCls} p-4`}>
          <div className="flex items-center gap-3 mb-3">
            <div className="h-10 w-10 shrink-0 rounded-xl bg-cyan-50 dark:bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 flex items-center justify-center">
              <ListChecks className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white truncate">
                {t('breath.chooseExercise', 'Choose Breathing Exercise')}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {TECHNIQUES.length} {t('breath.protocolsAvailable', 'Protocols Available')}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {TECHNIQUES.map((tech) => {
              const isSelected = selectedTech === tech.id;
              return (
                <button
                  key={tech.id}
                  onClick={() => setSelectedTech(tech.id)}
                  className={`p-3 rounded-xl text-left border transition-colors min-w-0 flex flex-col ${
                    isSelected 
                      ? 'bg-cyan-50 dark:bg-cyan-500/15 border-cyan-500 text-cyan-900 dark:text-cyan-100' 
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className={`self-start text-[11px] font-medium px-2 py-0.5 rounded-full mb-1.5 max-w-full truncate ${
                    isSelected 
                      ? 'bg-cyan-600 text-white' 
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}>
                    {tech.badge}
                  </span>
                  <h3 className="font-semibold text-sm leading-snug line-clamp-1">
                    {tech.name}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                    {tech.tagline}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive Breath Trainer Studio */}
        <div className={`${cardCls} p-4 sm:p-5 transition-colors`}>
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            
            {/* Visual Breathing Orb */}
            <div className="flex flex-col items-center justify-center w-full md:w-1/2 py-2">
              <div className="relative flex items-center justify-center w-56 h-56">
                {/* Outer soft ring */}
                <div 
                  className={`absolute inset-4 rounded-full bg-cyan-100 dark:bg-cyan-500/10 transition-all duration-700 ${
                    isActive ? 'scale-110 opacity-100' : 'scale-95 opacity-60'
                  }`} 
                />
                
                {/* Animated Pacer Orb */}
                <div 
                  className="w-40 h-40 rounded-full flex flex-col items-center justify-center border-4 border-white dark:border-slate-900 transition-transform duration-300 ease-out text-center relative overflow-hidden"
                  style={{
                    transform: `scale(${orbScale})`,
                    background: isInhaling 
                      ? '#0891b2' 
                      : isHolding 
                        ? '#059669' 
                        : '#2563eb',
                    boxShadow: '0 6px 20px -8px rgba(15,23,42,0.35)'
                  }}
                >
                  <div className="relative z-10 text-white px-2">
                    <span className="text-xs font-medium text-white/90 block">
                      {isActive ? activePhase.name : t('breath.ready', 'Ready')}
                    </span>
                    <span className="text-3xl font-semibold tabular-nums tracking-tight">
                      {isActive ? `${Math.ceil(phaseSecondsLeft)}s` : `${currentTechnique.phases[0].duration}s`}
                    </span>
                    <span className="text-[11px] text-white/85 font-medium block mt-0.5 line-clamp-1">
                      {isActive ? `${t('breath.cycleNum', 'Cycle #')}${completedCycles + 1}` : currentTechnique.name}
                    </span>
                  </div>
                </div>
              </div>

              {/* Live Instruction */}
              <div className="mt-3 text-center min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 max-w-sm w-full">
                <p className="text-xs font-medium text-slate-700 dark:text-slate-200 leading-relaxed">
                  {isActive ? activePhase.instruction : currentTechnique.description}
                </p>
              </div>

              {/* Trainer Controls */}
              <div className="flex items-center gap-2 mt-4 w-full max-w-sm">
                <button
                  onClick={toggleTrainer}
                  className={`flex-1 h-11 px-4 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-amber-500 hover:bg-amber-600 text-white'
                      : 'bg-primary hover:bg-primary-dark text-white'
                  }`}
                >
                  {isActive ? (
                    <>
                      <Pause className="w-4 h-4 shrink-0" /> <span className="truncate">{t('breath.pauseSession', 'Pause Session')}</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 shrink-0 fill-current" /> <span className="truncate">{t('breath.startPractice', 'Start Practice')}</span>
                    </>
                  )}
                </button>

                <button
                  onClick={resetTrainer}
                  className="h-11 w-11 shrink-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-center"
                  title={t('resetSession')}
                  aria-label={t('resetSession', 'Reset session')}
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Technique Details & Sequence Breakdown */}
            <div className="w-full md:w-1/2 flex flex-col justify-between border-t md:border-t-0 md:border-l border-slate-100 dark:border-slate-800 pt-4 md:pt-0 md:pl-6">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    {t('breath.cadenceBreakdown', 'Cadence Breakdown')}
                  </span>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {currentTechnique.phases.reduce((acc, p) => acc + p.duration, 0)}{t('breath.sPerCycle', 's per cycle')}
                  </span>
                </div>

                {/* Phase Step List */}
                <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden mb-4">
                  {currentTechnique.phases.map((p, idx) => {
                    const isCurrent = isActive && phaseIndex === idx;
                    return (
                      <div 
                        key={idx}
                        className={`px-3 py-2.5 transition-colors flex items-center justify-between gap-2 ${
                          isCurrent 
                            ? 'bg-cyan-50 dark:bg-cyan-500/15 text-cyan-900 dark:text-cyan-100' 
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className={`w-6 h-6 shrink-0 rounded-full flex items-center justify-center text-[11px] font-semibold ${
                            isCurrent ? 'bg-cyan-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}>
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-medium leading-tight">{p.name}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug">{p.instruction}</p>
                          </div>
                        </div>
                        <span className="text-sm font-semibold tabular-nums shrink-0">
                          {p.duration}s
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Science Note Callout */}
                <div className="bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 rounded-xl p-3 text-emerald-900 dark:text-emerald-200">
                  <p className="text-sm font-semibold flex items-center gap-1.5 mb-0.5">
                    <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    {t('breath.physioBenefit', 'Physiological Benefit:')}
                  </p>
                  <p className="text-xs leading-relaxed text-emerald-800 dark:text-emerald-300">
                    {currentTechnique.benefit}
                  </p>
                </div>
              </div>

              {/* Quick Session Counter */}
              {totalSecondsTrained > 2 && (
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>{t('breath.practicedJustNow', 'Practiced just now:')} <strong className="font-semibold text-slate-800 dark:text-slate-200">{Math.round(totalSecondsTrained)}s</strong></span>
                  <span>{t('breath.completedCycles', 'Completed:')} <strong className="font-semibold text-slate-800 dark:text-slate-200">{completedCycles} {t('breath.cycles', 'cycles')}</strong></span>
                </div>
              )}
            </div>

          </div>
        </div>

        {/* Quick Logging Section */}
        <div className={`${cardCls} p-4 transition-colors`}>
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="h-10 w-10 shrink-0 rounded-xl bg-cyan-50 dark:bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 flex items-center justify-center">
                <ClipboardCheck className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white leading-snug">
                  {t('breath.logTodaysSession', "Log Today's Breathwork Session")}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t('breath.dailyHabitLogger', 'Daily Habit Logger')}
                </p>
              </div>
            </div>
            <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 rounded-full whitespace-nowrap shrink-0">
              {t('breath.plusRepairScore', '+1 Repair Score')}
            </span>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-3">
            {t('breath.recordDesc', 'Record your daily practice to strengthen your Cellular Repair Defence and keep your streak active.')}
          </p>

          {/* Quick Log Presets */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
            {[3, 5, 10, 15].map((mins) => (
              <button
                key={mins}
                onClick={() => handleLogBreath(mins)}
                disabled={logging}
                className="h-[72px] px-3 rounded-xl bg-white dark:bg-slate-900 hover:bg-cyan-50 dark:hover:bg-cyan-500/10 border border-slate-200 dark:border-slate-700 hover:border-cyan-300 dark:hover:border-cyan-500/40 text-slate-800 dark:text-slate-200 flex flex-col items-center justify-center gap-0.5 transition-colors active:scale-95 disabled:opacity-50 min-w-0"
              >
                <Clock className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                <span className="text-sm font-semibold whitespace-nowrap">{mins} {t('common.minutes', 'Minutes')}</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-full">{mins === 5 ? t('breath.standard', 'Standard') : mins === 10 ? t('breath.optimal', 'Optimal') : mins > 10 ? t('breath.deep', 'Deep') : t('breath.quick', 'Quick')}</span>
              </button>
            ))}
          </div>

          {/* Custom Input Logger */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/60 rounded-xl px-3 h-11">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap flex-1 truncate">{t('breath.customDuration', 'Custom Duration:')}</span>
              <input
                type="number"
                min={1}
                max={120}
                value={customMinutes}
                onChange={(e) => setCustomMinutes(Math.max(1, parseInt(e.target.value) || 1))}
                className="w-16 h-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 text-sm font-semibold text-center focus:outline-none focus:ring-2 focus:ring-cyan-500/40 text-slate-800 dark:text-slate-100"
              />
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{t('breath.mins', 'mins')}</span>
            </div>

            <button
              onClick={() => handleLogBreath(customMinutes)}
              disabled={logging}
              className="w-full h-11 px-4 rounded-xl bg-primary hover:bg-primary-dark text-white font-semibold text-sm transition-colors disabled:opacity-50 flex items-center justify-center whitespace-nowrap"
            >
              {logging ? t('common.saving') : t('breath.saveLog', 'Save Log')}
            </button>
          </div>
        </div>

        {/* Science & Health Tips */}
        <div className={`${cardCls} overflow-hidden`}>
          <div className="flex items-center gap-3 p-4">
            <div className="h-10 w-10 shrink-0 rounded-xl bg-cyan-50 dark:bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 flex items-center justify-center">
              <Brain className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white leading-snug min-w-0">
              {t('breath.scienceNotesTitle', 'Health & Cellular Science Notes')}
            </h3>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
            {/* Card 1: Nitric Oxide */}
            <div className="p-4 flex items-start gap-3">
              <div className="h-8 w-8 rounded-lg bg-cyan-50 dark:bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 shrink-0 flex items-center justify-center">
                <Zap className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h4 className="font-semibold text-sm text-slate-900 dark:text-white mb-0.5">
                  {t('breath.card1Title', 'Nasal Breathing & Nitric Oxide (NO)')}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {t('breath.card1Desc', 'Your paranasal sinuses continuously produce nitric oxide gas. Breathing strictly in and out through the nose carries NO into the lower lungs, expanding alveolar capillaries and increasing arterial oxygen saturation by up to 10–18%.')}
                </p>
              </div>
            </div>

            {/* Card 2: Vagus Nerve & Heart Rate Variability */}
            <div className="p-4 flex items-start gap-3">
              <div className="h-8 w-8 rounded-lg bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 shrink-0 flex items-center justify-center">
                <HeartPulse className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h4 className="font-semibold text-sm text-slate-900 dark:text-white mb-0.5">
                  {t('breath.card2Title', 'Vagus Nerve Anti-Inflammatory Reflex')}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {t('breath.card2Desc', 'When exhalations are slower than inhalations (as in 4-7-8 and Box breathing), the vagal nerve releases acetylcholine on the sinoatrial node, calming heart rate and downregulating inflammatory cytokines (TNF-α and IL-6).')}
                </p>
              </div>
            </div>

            {/* Card 3: The Bohr Effect & CO2 Tolerance */}
            <div className="p-4 flex items-start gap-3">
              <div className="h-8 w-8 rounded-lg bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0 flex items-center justify-center">
                <Activity className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h4 className="font-semibold text-sm text-slate-900 dark:text-white mb-0.5">
                  {t('breath.card3Title', 'The Bohr Effect & Cellular Oxygen Delivery')}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {t('breath.card3Desc', 'Over-breathing or shallow mouth breathing expels too much CO₂, preventing hemoglobin from unbinding and releasing oxygen into your vital organs and brain. Gentle, slow breathing optimizes tissue oxygen delivery.')}
                </p>
              </div>
            </div>

            {/* Card 4: Daily Tactical Protocols */}
            <div className="p-4 flex items-start gap-3">
              <div className="h-8 w-8 rounded-lg bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 shrink-0 flex items-center justify-center">
                <CalendarClock className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h4 className="font-semibold text-sm text-slate-900 dark:text-white mb-0.5">
                  {t('breath.card4Title', 'Daily Rhythm Protocols')}
                </h4>
                <ul className="text-xs text-slate-500 dark:text-slate-400 space-y-1 mt-1 list-disc pl-4">
                  <li>{t('morningHRVBreathing')}</li>
                  <li>{t('preMealBoxBreathing')}</li>
                  <li>{t('bedtimeSleepBreathing')}</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Reminder Scheduler */}
        <div className={`${cardCls} p-4 transition-colors`}>
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 shrink-0 rounded-xl bg-cyan-50 dark:bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 flex items-center justify-center">
              <Bell className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h4 className="text-base font-semibold text-slate-900 dark:text-white leading-snug">
                {t('breath.notificationTitle', 'Daily Breathwork Notification')}
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t('breath.notificationDesc', 'Get a timely chime to pause and practice for 5 minutes.')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 mt-3">
            <input 
              type="time" 
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
              className="flex-1 min-w-0 h-10 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold tabular-nums text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
            />
            <button 
              onClick={handleSaveReminder}
              disabled={savingReminder}
              className="h-10 px-4 shrink-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-semibold rounded-xl transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              {savingReminder ? t('common.saving') : t('breath.setReminder', 'Set Reminder')}
            </button>
          </div>
        </div>

        {/* 7-Day History Card */}
        <div className={`${cardCls} overflow-hidden transition-colors`}>
          <div className="flex items-center justify-between gap-2 p-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 shrink-0 rounded-xl bg-cyan-50 dark:bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 flex items-center justify-center">
                <History className="h-5 w-5" />
              </div>
              <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white leading-snug min-w-0">{t('breath.recentSessions', 'Recent Breath Sessions')}</h3>
            </div>
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl shrink-0">
              <button
                type="button"
                onClick={() => setHistoryFilter('7')}
                className={filterBtn(historyFilter === '7')}
              >
                7D
              </button>
              <button
                type="button"
                onClick={() => setHistoryFilter('30')}
                className={filterBtn(historyFilter === '30')}
              >
                30D
              </button>
              <button
                type="button"
                onClick={() => setHistoryFilter('365')}
                className={filterBtn(historyFilter === '365')}
              >
                1Y
              </button>
            </div>
          </div>

          {loadingHistory ? (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800">{t('common.loading')}</div>
          ) : history.length === 0 ? (
            <div className="py-8 px-4 text-center text-xs text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800">
              {historyFilter === '30'
                ? t('breath.noSessionsDesc30', 'No breath sessions logged in the last 30 days. Start your first session above!')
                : t('breath.noSessionsDesc', 'No breath sessions logged in the last 7 days. Start your first session above!')}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
              {history.map((item) => {
                const dateStr = new Date(item.timestamp || (item as any).createdAt).toLocaleDateString(activeLocale, { 
                  weekday: 'short', 
                  month: 'short', 
                  day: 'numeric' 
                });
                const mins = (item.value as any)?.minutes !== undefined ? (item.value as any).minutes : ((item.value as any)?.duration ?? 0);
                const tech = (item.value as any)?.technique || t('dashboard.breathPractice', 'Breath Practice');

                const logId = item.id || (item as any)._id || `${item.timestamp}-${mins}`;

                return (
                  <div key={logId} className="px-4 py-3 min-h-12 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 shrink-0 rounded-lg bg-cyan-50 dark:bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
                        <Wind className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 block truncate">{tech}</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">{dateStr} · {new Date(item.timestamp || (item as any).createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {mins} {t('common.minutes', 'minutes')}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 rounded-full whitespace-nowrap">
                        {t('common.logged', 'Logged')}
                      </span>
                      <button 
                        onClick={() => handleDelete(logId)}
                        className="text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 p-1.5 rounded-lg transition-colors"
                        title={t('deleteLog')}
                        aria-label={t('deleteLog', 'Delete log')}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

    </div>
  );
};
export default BreathLogScreen;
