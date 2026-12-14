import React, { useState, useEffect } from 'react';
import { ArrowLeft, BrainCircuit, MessageSquare, CheckCircle2, AlertTriangle, ShieldCheck, Wind, Trash2, Brain, Laugh, Smile, Meh, Frown, Angry, Minus, Plus, ClipboardList, Lightbulb, Target, ChevronRight, History } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { HabitsService, type HabitLog } from '../../services/habitsService';
import { ConsultationBanner } from '../../components/ConsultationBanner';
import { DeStressAIChatModal } from '../../components/DeStressAIChatModal';

interface StressLogScreenProps {
  onBack: () => void;
  onBookAppointment?: (reason: string) => void;
  onNavigateToIntimacy?: () => void;
  onNavigateToBreath?: () => void;
  initialFilter?: '7' | '30' | '365';
}

const faces = [
  { id: 'calm', label: 'Calm', emoji: '😁', baseScore: 0 },
  { id: 'steady', label: 'Steady', emoji: '🙂', baseScore: 1 },
  { id: 'tense', label: 'Tense', emoji: '😐', baseScore: 2 },
  { id: 'stressed', label: 'Overwhelmed', emoji: '☹️', baseScore: 3 },
  { id: 'maxed', label: 'High Stress', emoji: '😫', baseScore: 4 },
];

const STRESS_SUB_OPTIONS = [
  { id: 'work_life', label: 'Work-life balance & burnout' },
  { id: 'relationship', label: 'Relationship issues' },
  { id: 'loss', label: 'Loss of dear ones' },
  { id: 'mood_swings', label: 'Premenstrual or hormonal mood swings' },
  { id: 'sexual_health', label: 'Sexual health' },
  { id: 'others', label: 'Financial or other concerns' }
];

export const StressLogScreen: React.FC<StressLogScreenProps> = ({ onBack, onBookAppointment, onNavigateToIntimacy, onNavigateToBreath, initialFilter }) => {
  const { t, language } = useLanguage();
  const { showToast } = useToast();

  const LOCALE_MAP: Record<string, string> = {
    en: 'en-US',
    ta: 'ta-IN',
    te: 'te-IN',
    kn: 'kn-IN',
    hi: 'hi-IN'
  };
  const activeLocale = LOCALE_MAP[language] || 'en-US';

  const { user, token, apiUrl } = useAuth();
  const [selectedFace, setSelectedFace] = useState<string | null>(null);
  const [historyFilter, setHistoryFilter] = useState<'7' | '30' | '365'>(initialFilter || '7');
  const [history, setHistory] = useState<HabitLog[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [loading, setLoading] = useState(false);
  
  // Breath Count (Respiratory Inhalations / Min)
  // Clinical rule: <= 12 is calm/optimal, > 12 indicates stress / need to calm down
  const [breathRate, setBreathRate] = useState<number>(12);

  // Clinical Stress Screening Questions (scored 0-2 each)
  const [qNervous, setQNervous] = useState<number>(0);
  const [qTension, setQTension] = useState<number>(0);
  const [qOverwhelmed, setQOverwhelmed] = useState<number>(0);

  const [selectedSubOption, setSelectedSubOption] = useState<string | null>(null);
  
  // AI Modal is CLOSED by default so user can complete manual scoring first
  const [showDeStressModal, setShowDeStressModal] = useState<boolean>(false);
  const [initialCategory, setInitialCategory] = useState('general');

  useEffect(() => {
    if (initialFilter) {
      setHistoryFilter(initialFilter);
    }
  }, [initialFilter]);

  useEffect(() => {
    if (user?.id && token) loadHistory(Number(historyFilter));
  }, [user?.id, token, historyFilter]);

  const loadHistory = async (days: number = Number(historyFilter)) => {
    if (!user?.id || !token) return;
    try {
      setLoadingHistory(true);
      const rawLogs = await HabitsService.getRecentHabits(apiUrl, token, 'Stress', days);
      setHistory(rawLogs);

      const todayStr = new Date().toDateString();
      const todayLog = rawLogs.find(l => new Date(l.timestamp).toDateString() === todayStr);
      if (todayLog && todayLog.value) {
        if (todayLog.value.faceId) setSelectedFace(todayLog.value.faceId);
        
        const sub = todayLog.value.subOption || todayLog.value.label || '';
        if (sub.includes('work') || sub.includes('Work-Life')) setSelectedSubOption('work_life');
        else if (sub.includes('relation') || sub.includes('Relationship')) setSelectedSubOption('relationship');
        else if (sub.includes('loss') || sub.includes('Loss')) setSelectedSubOption('loss');
        else if (sub.includes('hormon') || sub.includes('Premenstru')) setSelectedSubOption('mood_swings');
        else if (sub.includes('sexual') || sub.includes('Sexual')) setSelectedSubOption('sexual_health');
        else if (sub.includes('other') || sub.includes('Other')) setSelectedSubOption('others');

        if (typeof todayLog.value.breathCount === 'number') {
          setBreathRate(todayLog.value.breathCount);
        }

        if (todayLog.value.questions) {
          if (typeof todayLog.value.questions.qNervous === 'number') setQNervous(todayLog.value.questions.qNervous);
          if (typeof todayLog.value.questions.qTension === 'number') setQTension(todayLog.value.questions.qTension);
          if (typeof todayLog.value.questions.qOverwhelmed === 'number') setQOverwhelmed(todayLog.value.questions.qOverwhelmed);
        }
      }

    } catch (err) {
      console.error(err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleDeleteLog = async (id: string) => {
    if (!token) return;
    try {
      await HabitsService.deleteHabit(apiUrl, token, id);
      showToast(t('habits.habitDeleted', 'Log deleted'), 'info');
      await loadHistory();
    } catch (err) {
      console.error('Failed to delete stress log', err);
      showToast(t('habits.habitDeleteFailed', 'Failed to delete log'), 'error');
    }
  };

  // Compute total manual stress score (0-10 scale)
  const faceBase = faces.find(f => f.id === selectedFace)?.baseScore ?? 0;
  const questionsTotal = qNervous + qTension + qOverwhelmed; // 0 to 6
  // Scaled composite score out of 10
  const computedStressScore = Math.min(10, faceBase * 1.5 + questionsTotal);
  
  const getStressTier = (score: number) => {
    if (score <= 3) return { label: t('stress.low', 'Low / Manageable Stress'), color: 'emerald', bg: 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200/80 dark:border-emerald-500/25 text-emerald-800 dark:text-emerald-200' };
    if (score <= 6) return { label: t('stress.moderate', 'Moderate Stress Load'), color: 'amber', bg: 'bg-amber-50/70 dark:bg-amber-500/10 border-amber-200/80 dark:border-amber-500/25 text-amber-800 dark:text-amber-200' };
    return { label: t('stress.high', 'High Stress / Overwhelmed'), color: 'rose', bg: 'bg-rose-50/70 dark:bg-rose-500/10 border-rose-200/80 dark:border-rose-500/25 text-rose-800 dark:text-rose-200' };
  };

  const stressTier = getStressTier(computedStressScore);

  const handleLog = async () => {
    if (!selectedFace || !user?.id) return;
    setLoading(true);
    try {
      const faceData = faces.find(f => f.id === selectedFace);
      await HabitsService.logHabit(apiUrl, token, 'Stress', { 
        faceId: selectedFace, 
        label: faceData?.label, 
        emoji: faceData?.emoji,
        stressScore: computedStressScore,
        breathCount: breathRate,
        subOption: selectedSubOption ? (STRESS_SUB_OPTIONS.find(o => o.id === selectedSubOption)?.label || selectedSubOption) : null,
        questions: { qNervous, qTension, qOverwhelmed }
      });
      showToast(t('stress.loggedSuccess', "Today's stress assessment saved!"), 'success');
      await loadHistory();
    } catch (err) {
      console.error('Failed to log stress', err);
      showToast(t('common.errorOccurred', 'Failed to save stress log. Please try again.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  const sadDaysCount = history.filter(h => h.value.faceId === 'tense' || h.value.faceId === 'stressed' || h.value.faceId === 'maxed').length;

  const cardCls = 'rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)]';
  const faceIcons: Record<string, React.ElementType> = { calm: Laugh, steady: Smile, tense: Meh, stressed: Frown, maxed: Angry };
  const choicePill = (active: boolean) => `h-9 px-3.5 rounded-full border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
    active
      ? 'bg-teal-600 border-teal-600 text-white'
      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
  }`;
  const filterBtn = (active: boolean) => `h-7 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
    active
      ? 'bg-white dark:bg-slate-700 text-teal-700 dark:text-teal-300 shadow-sm'
      : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
  }`;
  const tierTone = computedStressScore <= 3 ? 'emerald' : computedStressScore <= 6 ? 'amber' : 'rose';
  const tierTile = tierTone === 'emerald'
    ? 'bg-emerald-50/70 border-emerald-200/80 dark:bg-emerald-500/10 dark:border-emerald-500/25'
    : tierTone === 'amber'
    ? 'bg-amber-50/70 border-amber-200/80 dark:bg-amber-500/10 dark:border-amber-500/25'
    : 'bg-rose-50/70 border-rose-200/80 dark:bg-rose-500/10 dark:border-rose-500/25';
  const tierText = tierTone === 'emerald' ? 'text-emerald-700 dark:text-emerald-300' : tierTone === 'amber' ? 'text-amber-700 dark:text-amber-300' : 'text-rose-700 dark:text-rose-300';

  return (
    <div 
      className="pb-24 px-4 max-w-5xl mx-auto bg-slate-50 dark:bg-slate-950 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100 transition-colors duration-300"
    >
      {/* Header */}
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
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white leading-tight truncate">{t('habits.areYouStressed', 'Stress & Mood Assessment')}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{t('habits.stress', 'Damage · Stress')}</p>
        </div>
      </div>

      <div className="space-y-4">
        {/* Summary tiles */}
        <div className="grid grid-cols-2 gap-3">
          <div className={`rounded-2xl border p-4 ${tierTile}`}>
            <p className={`text-xs font-medium truncate ${tierText}`}>{t('stress.calculatedScore', 'Calculated Stress Index')}</p>
            <p className="mt-1 text-[26px] leading-none font-semibold text-slate-900 dark:text-white">
              {Math.round(computedStressScore)}<span className="ml-1 text-xs font-medium text-slate-500 dark:text-slate-400">/ 10</span>
            </p>
          </div>
          <div className={`rounded-2xl border p-4 ${breathRate > 12 ? 'bg-rose-50/70 border-rose-200/80 dark:bg-rose-500/10 dark:border-rose-500/25' : 'bg-teal-50/70 border-teal-200/80 dark:bg-teal-500/10 dark:border-teal-500/25'}`}>
            <p className={`text-xs font-medium truncate ${breathRate > 12 ? 'text-rose-700 dark:text-rose-300' : 'text-teal-700 dark:text-teal-300'}`}>
              {breathRate > 12 ? t('stress.elevated', 'Elevated') : t('stress.calmState', 'Calm')}
            </p>
            <p className="mt-1 text-[26px] leading-none font-semibold text-slate-900 dark:text-white">
              {breathRate}<span className="ml-1 text-xs font-medium text-slate-500 dark:text-slate-400">{t('stress.inhalationsShort', 'inhalations/m')}</span>
            </p>
          </div>
        </div>

        {/* Mia Mental Health AI Expert card (Optional Trigger) */}
        <div className="rounded-2xl border p-4 bg-teal-50/70 border-teal-200/80 dark:bg-teal-500/10 dark:border-teal-500/25">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 shrink-0 rounded-xl bg-white dark:bg-slate-900 text-teal-600 dark:text-teal-300 flex items-center justify-center border border-teal-200/80 dark:border-teal-500/25">
              <Brain className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-teal-700 dark:text-teal-300">{t('mia.mentalHealthAiExpert', 'Mental Health AI Expert')}</p>
              <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white leading-snug mt-0.5">{t('mia.stressHeading', 'Stress Management & Mood Log')}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mt-1">
                {t('mia.greetingStressDesc', 'Score your stress manually below. If you want interactive conversational therapy, sleep assessments, or guided breathing, Mia is available 24/7.')}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setInitialCategory('general');
              setShowDeStressModal(true);
            }}
            className="mt-3 w-full h-10 bg-primary hover:bg-primary-dark text-white font-semibold text-sm px-4 rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <MessageSquare className="h-4 w-4 shrink-0" /> <span className="truncate">{t('mia.chatWithMia', 'Chat with Mia')}</span>
          </button>
        </div>

        {/* Clinical Context Card */}
        <div className={`${cardCls} p-4 flex items-start gap-3`}>
          <div className="h-10 w-10 shrink-0 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-300 flex items-center justify-center">
            <BrainCircuit className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white leading-snug">{t('habits.stressImpact', 'Chronic high stress elevates cortisol and blood sugar.')}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">
              {t('stress.stressSubtext', 'Tracking daily stress helps identify triggers and restores hormonal balance. Complete your manual score below.')}
            </p>
          </div>
        </div>

        {/* Step 1: Mood Face Selector */}
        <div className={`${cardCls} p-4`}>
          <div className="flex items-center gap-3 mb-4">
            <div className="h-10 w-10 shrink-0 rounded-xl bg-teal-50 dark:bg-teal-500/10 text-teal-700 dark:text-teal-300 flex items-center justify-center">
              <Smile className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white leading-snug">
                {t('stress.step1Title', "Step 1 · Today's Mood & Emotional Load")}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {t('stress.tapAFace', 'Selected mood today:')}{' '}
                <span className="font-semibold text-teal-700 dark:text-teal-300">
                  {selectedFace ? t(`stress.${selectedFace}`, faces.find(f => f.id === selectedFace)?.label || '') : t('stress.tapPrompt', 'Tap an emotion above')}
                </span>
              </p>
            </div>
          </div>
          
          <div className="grid grid-cols-5 gap-1.5">
            {faces.map((f) => {
              const FaceIcon = faceIcons[f.id] || Meh;
              return (
                <button 
                  key={f.id}
                  onClick={() => {
                    setSelectedFace(f.id);
                  }}
                  className={`h-[72px] min-w-0 flex flex-col items-center justify-center gap-1.5 rounded-xl border transition-colors ${
                    selectedFace === f.id
                      ? 'bg-teal-50 dark:bg-teal-500/15 border-teal-500 text-teal-700 dark:text-teal-300'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <FaceIcon className="h-6 w-6" />
                  <span className={`text-[11px] truncate max-w-full px-0.5 ${selectedFace === f.id ? 'font-semibold' : 'font-medium'}`}>
                    {t(`stress.${f.id}`, f.label)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2 · Count Your Breath (Respiratory Rate & Stress Regulation) */}
        <div className={`${cardCls} p-4 space-y-4`}>
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 shrink-0 rounded-xl bg-cyan-50 dark:bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 flex items-center justify-center">
              <Wind className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white leading-snug">
                {t('stress.countYourBreath', 'Count Your Breath (Inhalations / Min)')}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">
                {t('stress.countYourBreathSub', 'Rest quietly for 30s and count your inhalations over 1 minute. Number of inhalations: if more than 12, you need to calm down and do a breathing exercise.')}
              </p>
            </div>
          </div>

          {/* Interactive Stepper & Presets */}
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 space-y-3">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setBreathRate(prev => Math.max(4, prev - 1))}
                aria-label={t('common.decrease', 'Decrease')}
                className="h-11 w-11 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-95 transition-all flex items-center justify-center cursor-pointer"
              >
                <Minus className="h-5 w-5" />
              </button>
              <div className="text-center">
                <span className={`text-4xl font-semibold ${breathRate > 12 ? 'text-rose-600 dark:text-rose-300' : 'text-teal-700 dark:text-teal-300'}`}>{breathRate}</span>
                <span className="text-xs text-slate-500 dark:text-slate-400 block font-medium">{t('stress.inhalationsPerMin', 'inhalations / min')}</span>
              </div>
              <button
                type="button"
                onClick={() => setBreathRate(prev => Math.min(35, prev + 1))}
                aria-label={t('common.increase', 'Increase')}
                className="h-11 w-11 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-95 transition-all flex items-center justify-center cursor-pointer"
              >
                <Plus className="h-5 w-5" />
              </button>
            </div>

            {/* Quick presets */}
            <div className="flex items-center gap-2 flex-wrap justify-center">
              {[
                { val: 8, label: '8-10 (Calm)' },
                { val: 12, label: '11-12 (Optimal)' },
                { val: 15, label: '13-16 (Stress)' },
                { val: 18, label: '>16 (High)' }
              ].map(p => (
                <button
                  key={p.val}
                  type="button"
                  onClick={() => setBreathRate(p.val)}
                  className={`h-8 px-3 rounded-full text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                    breathRate === p.val
                      ? 'bg-teal-600 text-white border-teal-600'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Real-time Dynamic Feedback Alert */}
          {breathRate > 12 ? (
            <div className="p-3.5 bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/25 rounded-xl space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-rose-900 dark:text-rose-200 leading-snug">
                    {t('stress.breathHighAlertTitle', 'Breath rate is > 12 inhalations/min')}
                  </p>
                  <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5 leading-relaxed">
                    {t('stress.breathHighAlertDesc', 'Your sympathetic nervous system is elevated. You need to calm down — do a calming breathing exercise to lower cortisol.')}
                  </p>
                </div>
              </div>
              {onNavigateToBreath && (
                <button
                  type="button"
                  onClick={onNavigateToBreath}
                  className="w-full h-10 bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold px-4 rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Wind className="h-4 w-4 shrink-0" />
                  <span className="truncate">{t('stress.doBreathingExercise', 'Do Breathing Exercise')}</span>
                </button>
              )}
            </div>
          ) : (
            <div className="p-3 bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 rounded-xl flex items-start gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <p className="text-xs font-medium text-emerald-800 dark:text-emerald-200 leading-relaxed">
                {t('stress.breathCalmDesc', 'Your inhalation rate is ≤ 12/min. Your body is in a calm, restorative parasympathetic state.')}
              </p>
            </div>
          )}
        </div>

        {/* Step 3: Clinical Screening Questions */}
        <div className={`${cardCls} overflow-hidden`}>
          <div className="flex items-start gap-3 p-4">
            <div className="h-10 w-10 shrink-0 rounded-xl bg-teal-50 dark:bg-teal-500/10 text-teal-700 dark:text-teal-300 flex items-center justify-center">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white leading-snug">
                {t('stress.step2Title', 'Step 3 · Manual Stress Check Questions')}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t('stress.step2Subtitle', 'Rate each indicator to calculate your clinical stress score:')}
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
            {/* Question 1: Nervous / Racing Thoughts */}
            <div className="p-4 space-y-2.5">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                1. {t('stress.q1', 'Feeling nervous, anxious, or unable to stop worrying?')}
              </p>
              <div className="flex flex-wrap gap-2">
                {[
                  { score: 0, label: t('stress.notAtAll', 'Not at all') },
                  { score: 1, label: t('stress.sometimes', 'Several days') },
                  { score: 2, label: t('stress.often', 'Nearly every day') },
                ].map((opt) => (
                  <button
                    key={opt.score}
                    type="button"
                    onClick={() => setQNervous(opt.score)}
                    className={choicePill(qNervous === opt.score)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Question 2: Physical Tension / Headaches */}
            <div className="p-4 space-y-2.5">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                2. {t('stress.q2', 'Trouble relaxing, physical muscle tension, or headaches?')}
              </p>
              <div className="flex flex-wrap gap-2">
                {[
                  { score: 0, label: t('stress.none', 'None') },
                  { score: 1, label: t('stress.mild', 'Mild / Moderate') },
                  { score: 2, label: t('stress.severe', 'Severe / Frequent') },
                ].map((opt) => (
                  <button
                    key={opt.score}
                    type="button"
                    onClick={() => setQTension(opt.score)}
                    className={choicePill(qTension === opt.score)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Question 3: Overwhelmed by Responsibilities */}
            <div className="p-4 space-y-2.5">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                3. {t('stress.q3', 'Feeling overwhelmed by personal, work, or care responsibilities?')}
              </p>
              <div className="flex flex-wrap gap-2">
                {[
                  { score: 0, label: t('stress.manageable', 'Manageable') },
                  { score: 1, label: t('stress.strained', 'Often strained') },
                  { score: 2, label: t('stress.overwhelming', 'Overwhelming') },
                ].map((opt) => (
                  <button
                    key={opt.score}
                    type="button"
                    onClick={() => setQOverwhelmed(opt.score)}
                    className={choicePill(qOverwhelmed === opt.score)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Calculated Score Meter */}
            <div className="p-4">
              <div className={`p-4 rounded-xl border ${stressTier.bg} flex items-center justify-between gap-3`}>
                <div className="min-w-0">
                  <span className="text-xs font-medium block opacity-80">
                    {t('stress.calculatedScore', 'Calculated Stress Index')}
                  </span>
                  <div className="text-sm font-semibold flex items-center gap-1.5 mt-0.5">
                    {computedStressScore <= 3 ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" /> : <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />}
                    <span className="min-w-0">{stressTier.label}</span>
                  </div>
                </div>
                <div className="text-right shrink-0 whitespace-nowrap">
                  <span className="text-2xl font-semibold">{Math.round(computedStressScore)}</span>
                  <span className="text-xs font-medium opacity-80"> / 10</span>
                </div>
              </div>
              <div className="mt-3 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full ${tierTone === 'emerald' ? 'bg-emerald-500' : tierTone === 'amber' ? 'bg-amber-500' : 'bg-rose-500'}`}
                  style={{ width: `${Math.min(100, computedStressScore * 10)}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Clinical Insight: Vitamin & Thyroid Deficiencies in Chronic Stress */}
        <div className="rounded-2xl border p-4 bg-amber-50/70 border-amber-200/80 dark:bg-amber-500/10 dark:border-amber-500/25">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 shrink-0 rounded-xl bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-300 flex items-center justify-center border border-amber-200/80 dark:border-amber-500/25">
              <Lightbulb className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <span className="text-xs font-medium text-amber-700 dark:text-amber-300 block">
                {t('stress.medicalInsightTag', 'Medical & Biochemical Insight')}
              </span>
              <p className="text-[15px] font-semibold text-slate-900 dark:text-white leading-snug mt-0.5">
                {t('stress.vitaminDeficiencyMain', 'Repeated anxiety and stress can also be a vitamin deficiency issue. Check your Vitamin D, B12, and thyroid levels.')}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                {t('stress.vitaminDeficiencySub', 'Subclinical thyroid imbalances and low levels of Vitamin D3 or B12 directly affect brain neurotransmitters, often manifesting as persistent worry, brain fog, fatigue, and low resilience to stress.')}
              </p>
            </div>
          </div>
        </div>

        {/* Step 3: Contributing Factors (Optional) */}
        <div className={`${cardCls} overflow-hidden`}>
          <div className="flex items-start gap-3 p-4">
            <div className="h-10 w-10 shrink-0 rounded-xl bg-teal-50 dark:bg-teal-500/10 text-teal-700 dark:text-teal-300 flex items-center justify-center">
              <Target className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white leading-snug">{t('stress.whatIsContributing', 'What is contributing to your stress?')}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t('stress.selectFactor', 'Select a primary factor (optional)')}</p>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
            {STRESS_SUB_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                onClick={() => {
                  setSelectedSubOption(opt.id === selectedSubOption ? null : opt.id);
                  if (opt.id === 'sexual_health' && onNavigateToIntimacy) {
                    onNavigateToIntimacy();
                  }
                }}
                className={`w-full min-h-12 px-4 py-2.5 text-left text-sm font-medium transition-colors flex items-center justify-between gap-3 ${selectedSubOption === opt.id ? 'bg-teal-50/70 dark:bg-teal-500/10 text-teal-800 dark:text-teal-200' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'}`}
              >
                <span className="min-w-0">{t(`stress.sub.${opt.id}`, opt.label)}</span>
                {selectedSubOption === opt.id
                  ? <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-300" />
                  : <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 dark:text-slate-600" />}
              </button>
            ))}
          </div>
        </div>

        {/* Manual Submission Button */}
        <button 
          onClick={handleLog}
          disabled={!selectedFace || loading}
          className={`w-full h-11 rounded-xl font-semibold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap px-4 ${
            selectedFace 
              ? 'bg-primary hover:bg-primary-dark text-white disabled:opacity-50' 
              : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed'
          }`}
        >
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span className="truncate">{loading ? t('common.saving', 'Saving...') : `${t('stress.logToday', "Log Today's Stress")} (Score: ${Math.round(computedStressScore)}/10)`}</span>
        </button>

        {/* High Stress Specialist Consultation Recommendation */}
        {(sadDaysCount >= 3 || computedStressScore >= 7) && (
          <div>
            <ConsultationBanner
              sourceModule="Stress"
              reason="Stress Consultation"
              triggerCondition="Logged high stress"
              riskLevel="High"
              recommendedSpecialty="Psychologist/Counselor"
              title={t('stressManagementSupport', 'Stress Management Support')}
              description="You've logged high stress levels recently. Consider talking to a certified mental health professional to help manage it effectively."
              colorTheme="amber"
              onBookAppointment={onBookAppointment!}
            />
          </div>
        )}

        {/* Past History */}
        <div className={`${cardCls} overflow-hidden`}>
          <div className="flex items-center justify-between gap-2 p-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 shrink-0 rounded-xl bg-teal-50 dark:bg-teal-500/10 text-teal-700 dark:text-teal-300 flex items-center justify-center">
                <History className="h-5 w-5" />
              </div>
              <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white leading-snug min-w-0">
                {historyFilter === '30' ? t('common.last30Days', 'Last 30 Days History') : t('common.last7Days', 'Last 7 Days History')}
              </h3>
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
          
          <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
            {loadingHistory ? (
              <div className="text-center py-8">
                <div className="w-6 h-6 border-2 border-slate-200 dark:border-slate-700 border-t-teal-500 rounded-full animate-spin mx-auto"></div>
              </div>
            ) : history.length === 0 ? (
              <div className="text-center py-8 px-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {historyFilter === '30'
                    ? t('common.noDaysLogged30', 'No stress entries logged in the last 30 days')
                    : t('common.noDaysLogged', 'No stress entries logged in the last 7 days')}
                </p>
              </div>
            ) : (
              history.map((h) => {
                const HistFaceIcon = (h.value?.faceId && faceIcons[h.value.faceId]) || Meh;
                const rawLabel = h.value?.label || h.value?.option || (h.value?.faceId ? h.value.faceId.charAt(0).toUpperCase() + h.value.faceId.slice(1) : 'Stress Logged');
                const scoreVal = typeof h.value?.stressScore === 'number' ? h.value.stressScore : null;
                const breathVal = typeof h.value?.breathCount === 'number' ? h.value.breathCount : null;
                const isAi = h.value?.source === 'ai_mia';

                return (
                  <div key={h.id || (h as any)._id} className="px-4 py-3 min-h-12 flex items-start gap-3">
                    <div className="h-8 w-8 shrink-0 rounded-lg bg-teal-50 dark:bg-teal-500/10 text-teal-700 dark:text-teal-300 flex items-center justify-center">
                      <HistFaceIcon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">{rawLabel}</span>
                        {scoreVal !== null && (
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {Math.round(scoreVal)}/10
                          </span>
                        )}
                        {isAi && (
                          <span className="text-[11px] bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 font-medium px-2 py-0.5 rounded-full whitespace-nowrap">
                            Mia AI
                          </span>
                        )}
                      </div>
                      {h.value?.subOption && (
                        <span className="text-xs text-slate-600 dark:text-slate-300 block mt-0.5">
                          {h.value.subOption}
                        </span>
                      )}
                      <div className="flex items-center gap-1.5 flex-wrap mt-1">
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {new Date(h.timestamp).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </span>
                        {breathVal !== null && (
                          <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full inline-flex items-center gap-1 whitespace-nowrap ${
                            breathVal > 12
                              ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                          }`}>
                            <Wind className="h-3 w-3" />
                            <span>{breathVal} {t('stress.inhalationsShort', 'inhalations/m')}</span>
                            <span className="opacity-80">· {breathVal > 12 ? t('stress.needCalmShort', 'Calm down') : t('stress.calmState', 'Calm')}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteLog(h.id || (h as any)._id)}
                      className="p-1.5 shrink-0 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                      title={t('common.delete', 'Delete')}
                      aria-label={t('common.delete', 'Delete')}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Mia Mental Health AI Chat Modal (Only opens when user explicitly clicks) */}
      <DeStressAIChatModal
        isOpen={showDeStressModal}
        onClose={() => setShowDeStressModal(false)}
        initialCategory={initialCategory}
        onBookAppointment={onBookAppointment}
      />
    </div>
  );
};
