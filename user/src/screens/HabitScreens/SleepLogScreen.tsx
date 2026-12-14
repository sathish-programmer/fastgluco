import React, { useState, useEffect } from 'react';
import { ArrowLeft, Check, Minus, Plus, Moon, Trash2, MessageSquare, Smartphone, AlertCircle, Brain, BedDouble, Clock, Wind, Stethoscope, CheckCircle2, History, Frown, Meh, Smile, Star } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { HabitsService, type HabitLog } from '../../services/habitsService';
import { ConsultationBanner } from '../../components/ConsultationBanner';
import { DeStressAIChatModal } from '../../components/DeStressAIChatModal';

interface SleepLogScreenProps {
  onBack: () => void;
  onBookAppointment?: (recommendationId: string) => void;
  initialFilter?: '7' | '30' | '365';
}

const LOCALE_MAP: Record<string, string> = {
  en: 'en-US',
  ta: 'ta-IN',
  te: 'te-IN',
  kn: 'kn-IN',
  hi: 'hi-IN'
};

export const SleepLogScreen: React.FC<SleepLogScreenProps> = ({ onBack, onBookAppointment, initialFilter }) => {
  const { t, language } = useLanguage();
  const { user, token, apiUrl } = useAuth();
  const { showToast } = useToast();
  const [hours, setHours] = useState<number>(7);
  const [quality, setQuality] = useState<string>('good');
  const [difficultyFallingAsleep, setDifficultyFallingAsleep] = useState<boolean | null>(null);
  const [stoppedScreenTime, setStoppedScreenTime] = useState<boolean | null>(null);
  const [snoring, setSnoring] = useState<boolean>(false);
  const [showSleepPopup, setShowSleepPopup] = useState<boolean>(false);
  const [showMiaSleepModal, setShowMiaSleepModal] = useState<boolean>(false);
  const [historyFilter, setHistoryFilter] = useState<'7' | '30' | '365'>(initialFilter || '7');
  const [history, setHistory] = useState<HabitLog[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [loading, setLoading] = useState(false);

  const activeLocale = LOCALE_MAP[language] || 'en-US';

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
      const logs = await HabitsService.getRecentHabits(apiUrl, token, 'Sleep', days);
      setHistory(logs);
      if (logs.length > 0) {
        const todayStr = new Date().toDateString();
        const todayLog = logs.find(l => new Date(l.timestamp || (l as any).createdAt).toDateString() === todayStr);
        if (todayLog?.value) {
          if (typeof todayLog.value.hours === 'number') setHours(todayLog.value.hours);
          if (todayLog.value.quality) setQuality(todayLog.value.quality);
          if (todayLog.value.difficultyFallingAsleep !== undefined) setDifficultyFallingAsleep(todayLog.value.difficultyFallingAsleep);
          if (todayLog.value.stoppedScreenTime !== undefined) setStoppedScreenTime(todayLog.value.stoppedScreenTime);
          if (todayLog.value.snoring !== undefined) setSnoring(todayLog.value.snoring);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!token) return;
    try {
      await HabitsService.deleteHabit(apiUrl, token, id);
      showToast(t('habits.habitDeleted', 'Log deleted'), 'info');
      await loadHistory();
    } catch (err) {
      console.error('Failed to delete habit', err);
      showToast(t('habits.habitDeleteFailed', 'Failed to delete log'), 'error');
    }
  };

  const handleLog = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const isDamaged = quality === 'poor' || hours < 6 || snoring === true || (difficultyFallingAsleep === true && stoppedScreenTime === false);
      const score = isDamaged ? -1 : 0;
      await HabitsService.logHabit(apiUrl, token, 'Sleep', { 
        hours, 
        quality,
        difficultyFallingAsleep,
        stoppedScreenTime,
        snoring,
        score
      });
      showToast(t('habits.sleepLoggedSuccess', 'Sleep logged successfully!'), 'success');
      await loadHistory();
      if (quality === 'poor' || hours < 6 || snoring === true || (difficultyFallingAsleep === true && stoppedScreenTime === false)) {
        setShowSleepPopup(true);
      }
    } catch (err) {
      console.error('Failed to log sleep', err);
      showToast(t('habits.sleepLogFailed', 'Failed to log sleep. Please try again.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  const cardCls = 'rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)]';
  const pillBase = 'w-full h-10 px-4 rounded-full border text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap min-w-0';
  const pillIdle = 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800';
  const expertBtn = 'h-9 px-3 rounded-xl text-xs font-semibold text-white transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0';
  const filterBtn = (active: boolean) => `h-7 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
    active
      ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-300 shadow-sm'
      : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
  }`;

  return (
    <div 
      className="pb-24 px-4 max-w-5xl mx-auto bg-slate-50 dark:bg-slate-950 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100 transition-colors duration-300"
    >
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
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white leading-tight truncate">{t('habits.catchUpRest', 'Catch up on rest')}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{t('habits.sleepDebtSub', 'Damage · Sleep Debt')}</p>
        </div>
      </div>

      <div className="space-y-4">
        {/* Summary tiles */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border p-4 bg-blue-50/70 border-blue-200/80 dark:bg-blue-500/10 dark:border-blue-500/25">
            <p className="text-xs font-medium text-blue-700 dark:text-blue-300 truncate">{t('habits.hoursSleptLastNight', 'Hours slept last night')}</p>
            <p className="mt-1 text-[26px] leading-none font-semibold text-slate-900 dark:text-white">
              {hours}<span className="ml-1 text-xs font-medium text-slate-500 dark:text-slate-400">{t('habits.hrs', 'hrs')}</span>
            </p>
          </div>
          <div className="rounded-2xl border p-4 bg-sky-50/70 border-sky-200/80 dark:bg-sky-500/10 dark:border-sky-500/25">
            <p className="text-xs font-medium text-sky-700 dark:text-sky-300 truncate">{t('habits.sleepQuality', 'Sleep Quality')}</p>
            <p className="mt-1 text-[26px] leading-none font-semibold text-slate-900 dark:text-white truncate">
              {t('habits.quality_' + quality, quality.charAt(0).toUpperCase() + quality.slice(1))}
            </p>
          </div>
        </div>

        {/* Mia Sleep AI Assessment card */}
        <div className="rounded-2xl border p-4 bg-blue-50/70 border-blue-200/80 dark:bg-blue-500/10 dark:border-blue-500/25">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 shrink-0 rounded-xl bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-300 flex items-center justify-center border border-blue-200/80 dark:border-blue-500/25">
              <Brain className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-blue-700 dark:text-blue-300">{t('mia.sleepAssessment', 'Sleep Health & Mental AI')}</p>
              <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white leading-snug mt-0.5">{t('habits.troubleSleepingTitle', 'Having trouble sleeping or staying asleep?')}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mt-1">
                {t('habits.troubleSleepingDesc', 'Chat with Mia, your Mental Health & Sleep AI Expert, for root-cause diagnosis and 4 personalized sleep steps.')}
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowMiaSleepModal(true)}
            className="mt-3 w-full h-10 bg-primary hover:bg-primary-dark text-white font-semibold text-sm px-4 rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <MessageSquare className="h-4 w-4 shrink-0" /> <span className="truncate">{t('habits.startSleepAssessment', 'Start Sleep Assessment')}</span>
          </button>
        </div>

        {/* Info card */}
        <div className={`${cardCls} p-4 flex items-start gap-3`}>
          <div className="h-10 w-10 shrink-0 rounded-xl bg-sky-50 dark:bg-sky-500/10 text-sky-600 dark:text-sky-300 flex items-center justify-center">
            <Moon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">{t('habits.sleepClearsBrain', 'Sleep clears the brain.')}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">
              {t('habits.sleepClearsBrainDesc', 'Deep sleep triggers the glymphatic system to wash away metabolic waste. Aim for 7-9 hours.')}
            </p>
          </div>
        </div>

        {/* Log card */}
        <div className={`${cardCls} p-4`}>
          <div className="flex items-center gap-3 mb-4">
            <div className="h-10 w-10 shrink-0 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-300 flex items-center justify-center">
              <BedDouble className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">{t('habits.hoursSleptLastNight', 'Hours slept last night')}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('habits.sleepAimCaption', 'Aim for 7–9 hours')}</p>
            </div>
          </div>
        
          <div className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-slate-800/60 px-3 py-3 mb-5">
            <button 
              onClick={() => setHours(Math.max(0, hours - 0.5))}
              aria-label={t('common.decrease', 'Decrease')}
              className="h-11 w-11 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-95 transition-all text-slate-600 dark:text-slate-300"
            >
              <Minus className="h-5 w-5" />
            </button>
            <div className="text-center">
              <span className="text-4xl font-semibold text-blue-600 dark:text-blue-300">{hours}</span>
              <span className="text-sm font-medium text-slate-500 dark:text-slate-400 ml-1">{t('habits.hrs', 'hrs')}</span>
            </div>
            <button 
              onClick={() => setHours(Math.min(24, hours + 0.5))}
              aria-label={t('common.increase', 'Increase')}
              className="h-11 w-11 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-95 transition-all text-slate-600 dark:text-slate-300"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>

          <p className="text-sm font-medium text-slate-800 dark:text-slate-200 mb-2">{t('habits.sleepQuality', 'Sleep Quality')}</p>
          <div className="grid grid-cols-4 gap-2">
            {[
              { value: 'poor', label: t('habits.poor', 'Poor'), emoji: Frown },
              { value: 'fair', label: t('habits.fair', 'Fair'), emoji: Meh },
              { value: 'good', label: t('habits.good', 'Good'), emoji: Smile },
              { value: 'excellent', label: t('habits.excellent', 'Excellent'), emoji: Star }
            ].map(q => (
              <button
                key={q.value}
                type="button"
                onClick={() => setQuality(q.value)}
                className={`h-16 px-1 rounded-xl flex flex-col items-center justify-center gap-1 border transition-colors text-center min-w-0 ${
                  quality === q.value 
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300' 
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                <q.emoji className="h-5 w-5" />
                <span className="text-[11px] font-semibold truncate max-w-full">{q.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Questions card */}
        <div className={`${cardCls} divide-y divide-slate-100 dark:divide-slate-800`}>
          {/* Difficulty Falling Asleep Question */}
          <div className="p-4">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-blue-500" />
                {t('habits.difficultyFallingAsleepLabel', 'Sleep Latency')}
              </span>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {difficultyFallingAsleep === true ? t('common.yes', 'Yes') : difficultyFallingAsleep === false ? t('common.no', 'No') : ''}
              </span>
            </div>
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200 mb-3">
              {t('habits.difficultyFallingAsleepPrompt', 'Did you have difficulty in beginning to fall asleep?')}
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setDifficultyFallingAsleep(false);
                  setStoppedScreenTime(null);
                }}
                className={`${pillBase} ${
                  difficultyFallingAsleep === false
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : pillIdle
                }`}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" /> <span className="truncate">{t('habits.noEasySleep', 'No · Fall asleep easily')}</span>
              </button>
              <button
                type="button"
                onClick={() => setDifficultyFallingAsleep(true)}
                className={`${pillBase} ${
                  difficultyFallingAsleep === true
                    ? 'border-amber-500 bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : pillIdle
                }`}
              >
                <Clock className="h-4 w-4 shrink-0" /> <span className="truncate">{t('habits.yesDifficulty', 'Yes · Takes 30+ mins')}</span>
              </button>
            </div>

            {/* Conditional Screen Time & Doom Scrolling Follow-up */}
            {difficultyFallingAsleep === true && (
              <div className="mt-3 p-3.5 bg-sky-50/70 dark:bg-sky-500/10 border border-sky-200/80 dark:border-sky-500/25 rounded-xl animate-in fade-in slide-in-from-top-2 duration-200">
                <div className="flex items-center gap-2 mb-1.5 text-sky-700 dark:text-sky-300">
                  <Smartphone className="h-4 w-4 shrink-0" />
                  <span className="text-sm font-semibold">
                    {t('habits.screenTimeHeader', 'Screen Time & Doom Scrolling Check')}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mb-3 leading-relaxed">
                  {t('habits.screenTimeQuestion', 'Did you stop doom scrolling and bright screen watching at least 2 hours prior to sleep?')}
                </p>
                <div className="flex flex-col gap-2 mb-3">
                  <button
                    type="button"
                    onClick={() => setStoppedScreenTime(true)}
                    className={`${pillBase} ${
                      stoppedScreenTime === true
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : pillIdle
                    }`}
                  >
                    <Moon className="h-4 w-4 shrink-0" /> <span className="truncate">{t('habits.yesStoppedScreens', 'Yes · Powered off 2h prior')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStoppedScreenTime(false)}
                    className={`${pillBase} ${
                      stoppedScreenTime === false
                        ? 'border-rose-400 bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        : pillIdle
                    }`}
                  >
                    <Smartphone className="h-4 w-4 shrink-0" /> <span className="truncate">{t('habits.noWatchedScreens', 'No · Watched screens in bed')}</span>
                  </button>
                </div>

                {/* If YES to stopping screens 2h prior, but still taking 30+ mins: Clinical Latency -> Connect to Expert */}
                {stoppedScreenTime === true && (
                  <div className="p-3.5 bg-white dark:bg-slate-900 border border-blue-200/80 dark:border-blue-500/25 rounded-xl space-y-3 animate-in fade-in duration-200">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                      <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                        <span className="font-semibold text-slate-900 dark:text-white">{t('habits.clinicalLatencyTitle', 'Persistent Sleep Latency Check:')}</span>{' '}
                        {t('habits.clinicalLatencyDesc', 'Taking 30+ minutes to fall asleep despite adhering to a 2-hour pre-bed screen curfew indicates physiological sleep latency. Connecting with a specialist can help evaluate circadian rhythm and sleep architecture.')}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-medium min-w-0">
                        {t('habits.consultSleepSpecialist', 'Consult a sleep specialist:')}
                      </span>
                      <button
                        type="button"
                        onClick={() => onBookAppointment?.('pending_Sleep Specialist')}
                        className={`${expertBtn} bg-primary hover:bg-primary-dark`}
                      >
                        <Stethoscope className="h-3.5 w-3.5" /> {t('habits.connectToExpert', 'Connect to Expert')}
                      </button>
                    </div>
                  </div>
                )}

                {/* If NO to stopping screens: Advisory & Habit Change Prompt + Connect to Expert if doesn't improve */}
                {stoppedScreenTime === false && (
                  <div className="p-3.5 bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 rounded-xl space-y-3 animate-in fade-in duration-200">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <div className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                        <span className="font-semibold">{t('habits.habitChangeTitle', 'Change Habit Tonight & Revert Tomorrow:')}</span>{' '}
                        {t('habits.habitChangeDesc', 'Blue light and rapid algorithm feeds suppress melatonin by up to 50%. Please power down all bright screens at least 2 hours before bed tonight, try relaxing reading or breathwork, and log your progress tomorrow morning.')}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-amber-200/60 dark:border-amber-500/20">
                      <span className="text-xs text-amber-800 dark:text-amber-300 font-medium min-w-0">
                        {t('habits.connectIfNoImprove', "Connect to expert if doesn't improve:")}
                      </span>
                      <button
                        type="button"
                        onClick={() => onBookAppointment?.('pending_Sleep Specialist')}
                        className={`${expertBtn} bg-primary hover:bg-primary-dark`}
                      >
                        <Stethoscope className="h-3.5 w-3.5" /> {t('habits.connectToExpert', 'Connect to Expert')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Snoring Check Question */}
          <div className="p-4">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Wind className="h-3.5 w-3.5 text-sky-500" />
                {t('habits.snoringLabel', 'Snoring & Airway Check')}
              </span>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {snoring ? t('common.yes', 'Yes') : t('common.no', 'No')}
              </span>
            </div>
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200 mb-3">
              {t('habits.snoringPrompt', 'Do you snore loudly during sleep, gasp for breath, or wake up unrefreshed?')}
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setSnoring(false)}
                className={`${pillBase} ${
                  !snoring
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : pillIdle
                }`}
              >
                <Moon className="h-4 w-4 shrink-0" /> <span className="truncate">{t('habits.noSnoring', 'No · Quiet Peaceful Sleep')}</span>
              </button>
              <button
                type="button"
                onClick={() => setSnoring(true)}
                className={`${pillBase} ${
                  snoring
                    ? 'border-rose-500 bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                    : pillIdle
                }`}
              >
                <Wind className="h-4 w-4 shrink-0" /> <span className="truncate">{t('habits.yesSnoring', 'Yes · Snoring / Airway Gasps')}</span>
              </button>
            </div>
            {snoring && (
              <div className="mt-3 p-3.5 bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/25 rounded-xl space-y-3 animate-in fade-in duration-200">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <div className="text-xs text-rose-900 dark:text-rose-200 leading-relaxed">
                    <span className="font-semibold">{t('habits.airwayWarningTitle', 'Airway Resistance & Oxygen Alert:')}</span>{' '}
                    {t('habits.snoringWarning', 'Airway resistance, loud snoring, or gasping reduces nighttime blood oxygen saturation and strains cardiovascular recovery.')}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 pt-3 border-t border-rose-200/60 dark:border-rose-500/20">
                  <span className="text-xs text-rose-800 dark:text-rose-300 font-medium min-w-0">
                    {t('habits.consultEntSleep', 'Clinical airway evaluation:')}
                  </span>
                  <button
                    type="button"
                    onClick={() => onBookAppointment?.('pending_Sleep Specialist')}
                    className={`${expertBtn} bg-rose-600 hover:bg-rose-700`}
                  >
                    <Stethoscope className="h-3.5 w-3.5" /> {t('habits.connectToExpert', 'Connect to Expert')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <button 
          onClick={handleLog}
          disabled={loading}
          className="w-full h-11 rounded-xl font-semibold text-sm transition-colors bg-primary hover:bg-primary-dark text-white disabled:opacity-50 whitespace-nowrap"
        >
          {t('habits.logHabit', { habit: t('habits.sleep', 'Sleep') }, 'Log sleep')}
        </button>

        {/* History */}
        <div className={`${cardCls} overflow-hidden`}>
          <div className="flex items-center justify-between gap-2 p-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 shrink-0 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-300 flex items-center justify-center">
                <History className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white truncate">
                {historyFilter === '365' ? t('habits.oneYearTrend', '1-Year Trend') : historyFilter === '30' ? t('habits.thirtyDayTrend', '30-Day Trend') : t('habits.sevenDayTrend', '7-Day Trend')}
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
          {loadingHistory ? (
            <div className="text-center py-8 border-t border-slate-100 dark:border-slate-800">
              <div className="w-6 h-6 border-2 border-slate-200 dark:border-slate-700 border-t-blue-500 rounded-full animate-spin mx-auto"></div>
            </div>
          ) : history.length === 0 ? (
            <div className="text-center py-8 border-t border-slate-100 dark:border-slate-800">
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('common.noDaysLogged', 'No days logged yet')}</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
              {history.map((h) => (
                <div key={h.id || (h as any)._id} className="px-4 py-3 min-h-12 flex items-center gap-3">
                  <div className={`h-8 w-8 shrink-0 rounded-lg flex items-center justify-center ${h.value.hours >= 7 && !h.value.snoring ? 'bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-300' : 'bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-300'}`}>
                    {h.value.hours >= 7 && !h.value.snoring ? <Moon className="h-4 w-4" /> : <Clock className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 flex flex-wrap items-center gap-1.5">
                      {h.value.hours ?? 0} {t('habits.hoursWord', 'hours')}
                      {h.value.snoring && (
                        <span className="text-[11px] font-medium bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 px-2 py-0.5 rounded-full whitespace-nowrap">
                          {t('habits.snoring', 'Snoring')}
                        </span>
                      )}
                      {h.value.difficultyFallingAsleep && (
                        <span className="text-[11px] font-medium bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-full whitespace-nowrap">
                          {t('habits.latency', 'Latency')}
                        </span>
                      )}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 block">
                      {new Date(h.timestamp || (h as any).createdAt).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' })} · {new Date(h.timestamp || (h as any).createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      {h.value.quality && ` · ${t('habits.quality', 'Quality')}: ${t('habits.quality_' + h.value.quality, h.value.quality.charAt(0).toUpperCase() + h.value.quality.slice(1))}`}
                      {h.value.stoppedScreenTime === false && ` · ${t('habits.screensUsed', 'Screens used before bed')}`}
                    </span>
                  </div>
                  {h.value.hours >= 7 && !h.value.snoring && !(h.value.difficultyFallingAsleep && h.value.stoppedScreenTime === false) ? (
                    <Check className="h-4 w-4 shrink-0 text-emerald-500" />
                  ) : (
                    <Minus className="h-4 w-4 shrink-0 text-amber-500" />
                  )}
                  <button onClick={() => handleDelete(h.id || (h as any)._id)} aria-label={t('common.delete', 'Delete')} className="p-1.5 shrink-0 hover:bg-rose-50 dark:hover:bg-rose-500/10 text-slate-400 hover:text-rose-500 rounded-lg transition-colors cursor-pointer"><Trash2 className="h-4 w-4" /></button>
                </div>
              ))}
            </div>
          )}
        </div>

        {history.some(h => h.value.hours <= 5) && (
          <ConsultationBanner
            sourceModule="Sleep"
            reason="Sleep Consultation"
            triggerCondition="Logged <= 5 hours of sleep"
            riskLevel="Medium"
            recommendedSpecialty="Sleep Specialist"
            title={t('sleepQualitySupport', 'Sleep Quality Support')}
            description={t('habits.sleepDeprivationDesc', "You've logged less than 5 hours of sleep recently. Chronic sleep deprivation can accelerate cellular aging. Consider consulting a specialist.")}
            colorTheme="amber"
            onBookAppointment={onBookAppointment!}
          />
        )}
      </div>

      {/* SLEEP ADVISORY POPUP */}
      {showSleepPopup && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-sm p-5 shadow-xl border border-slate-200/70 dark:border-slate-800 space-y-4 animate-in zoom-in duration-200">
            <div className="text-center">
              <div className="mx-auto w-12 h-12 bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-300 rounded-xl flex items-center justify-center mb-3">
                <Moon className="h-6 w-6" />
              </div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">{t('sleep.sleepAdvisoryAlert', 'Sleep Advisory Alert')}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-2">
                {t('sleep.advisoryDesc', 'Your sleep quality is poor or duration is less than 6 hours. Please select the option that best describes your situation:')}
              </p>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <button 
                onClick={() => {
                  setShowSleepPopup(false);
                  if (onBookAppointment) onBookAppointment('pending_Mental Health Specialist');
                }}
                className="w-full text-left p-3.5 bg-rose-50/70 hover:bg-rose-50 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/25 rounded-xl transition-colors flex flex-col gap-0.5"
              >
                <span className="text-xs font-medium text-rose-700 dark:text-rose-300">{t('sleep.option1', 'Option 1')}</span>
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">{t('sleep.stressedHenceSleepIssue', 'Stressed and hence sleep issue')}</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">{t('sleep.consultMentalHealth', 'Consult a Mental Health Specialist')}</span>
              </button>

              <button 
                onClick={() => {
                  setShowSleepPopup(false);
                  if (onBookAppointment) onBookAppointment('pending_Sleep Specialist');
                }}
                className="w-full text-left p-3.5 bg-blue-50/70 hover:bg-blue-50 dark:bg-blue-500/10 border border-blue-200/80 dark:border-blue-500/25 rounded-xl transition-colors flex flex-col gap-0.5"
              >
                <span className="text-xs font-medium text-blue-700 dark:text-blue-300">{t('sleep.option2', 'Option 2')}</span>
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">{t('sleep.notStressed', 'Not stressed')}</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">{t('sleep.bookSleepSpecialist', 'Book a Sleep Specialist Consult')}</span>
              </button>

              <button 
                onClick={() => setShowSleepPopup(false)}
                className="w-full h-10 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-sm font-semibold transition-colors text-center mt-1"
              >
                {t('common.cancel', 'Cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mia Sleep & Mental Health AI Expert Modal */}
      <DeStressAIChatModal
        isOpen={showMiaSleepModal}
        onClose={() => setShowMiaSleepModal(false)}
        initialMode="sleep"
        onBookAppointment={onBookAppointment}
      />
    </div>
  );
};
