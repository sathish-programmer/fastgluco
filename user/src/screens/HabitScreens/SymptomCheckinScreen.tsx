import React, { useState, useEffect } from 'react';
import { ArrowLeft, Award, Clock, Calendar, RotateCcw, Stethoscope, ChevronRight, ChevronDown, ShieldAlert, Bot, CheckCircle2, Play, ExternalLink } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { HabitsService } from '../../services/habitsService';
import { scheduleSymptomCheckinReminder } from '../../utils/notificationScheduler';
import { EducationalVideoModal, getYouTubeThumbnailUrl } from '../../components/EducationalVideoModal';
import { getStoredSymptomCheckins, getNextCheckinDueDate, deduplicateHistory } from '../../utils/symptomCheckinHelper';
import { apiFetch } from '../../utils/apiFetch';
export { getStoredSymptomCheckins, getNextCheckinDueDate, deduplicateHistory };

export interface SymptomQuestion {
  id: string;
  t: string;
  h: string;
  red: number;
  na?: boolean;
}

export const SYMPTOM_QUESTIONS: SymptomQuestion[] = [
  { id: "wt", t: "Unexplained weight loss", h: "Losing weight without trying (diet or exercise)", red: 0 },
  { id: "ap", t: "Loss of appetite", h: "Not feeling hungry or full after a few bites", red: 0 },
  { id: "vo", t: "Change in voice", h: "Hoarseness or a changed voice that doesn't clear up", red: 0 },
  { id: "ea", t: "Difficulty in eating or swallowing", h: "Food sticking, pain or trouble swallowing", red: 1 },
  { id: "ga", t: "Repeated gastritis or indigestion", h: "Burning, acidity or upper-stomach discomfort that keeps returning", red: 0 },
  { id: "mo", t: "Ulcer or growth in the mouth", h: "A sore, white/red patch or lump that hasn't healed in 3 weeks", red: 1 },
  { id: "bl", t: "Blood in stool", h: "Red or black stools", red: 1 },
  { id: "bh", t: "Change in bowel habit", h: "New constipation, diarrhoea or a feeling of incomplete emptying", red: 0 },
  { id: "ab", t: "Abdominal fullness", h: "Persistent bloating or a feeling of fullness or swelling", red: 0 },
  { id: "vg", t: "Abnormal bleeding or vaginal discharge", h: "Bleeding between periods, after sex or after menopause; unusual discharge", red: 1, na: true },
  { id: "br", t: "Lump in the breast", h: "A new lump, thickening or change in the breast or underarm", red: 1, na: true },
  { id: "ha", t: "Persistent headache beyond 2 weeks", h: "New or unusual headache lasting longer than 2 weeks that doesn't go away", red: 1 }
];

export const SPECIALIST_MAP: Record<string, string> = {
  wt: "General physician or oncologist",
  ap: "General physician or oncologist",
  vo: "ENT / head and neck specialist",
  ea: "Gastroenterologist or ENT specialist",
  ga: "Gastroenterologist",
  mo: "Oral or head and neck oncologist",
  bl: "Gastroenterologist or colorectal specialist",
  bh: "Gastroenterologist or colorectal specialist",
  ab: "Gastroenterologist",
  vg: "Gynaecologist",
  br: "Breast specialist",
  ha: "Neurologist"
};

export interface CheckinHistoryItem {
  date: string;
  score: number;
  yes: string[];
  yesIds?: string[];
  answers?: Record<string, 'yes' | 'no' | 'na'>;
}

export const reconstructAnswers = (item: CheckinHistoryItem): Record<string, 'yes' | 'no' | 'na'> => {
  if (item.answers && Object.keys(item.answers).length > 0) {
    return { ...item.answers };
  }
  const rec: Record<string, 'yes' | 'no' | 'na'> = {};
  SYMPTOM_QUESTIONS.forEach(q => {
    const isYes = (item.yes && item.yes.includes(q.t)) || (item.yesIds && item.yesIds.includes(q.id));
    rec[q.id] = isYes ? 'yes' : 'no';
  });
  return rec;
};

const STORAGE_KEY = "symptomCheckins";
const INTERVAL_DAYS = 21; // 3 weeks

export const isSameCalendarDay = (d1: string, d2: string): boolean => {
  try {
    return new Date(d1).toDateString() === new Date(d2).toDateString();
  } catch {
    return d1.slice(0, 10) === d2.slice(0, 10);
  }
};

export const areAnswersEqual = (
  a?: Record<string, 'yes' | 'no' | 'na'> | null,
  b?: Record<string, 'yes' | 'no' | 'na'> | null
): boolean => {
  if (!a && !b) return true;
  if (!a || !b) return false;
  const allKeys = Array.from(new Set([...Object.keys(a), ...Object.keys(b)]));
  for (const k of allKeys) {
    if ((a[k] || 'no') !== (b[k] || 'no')) {
      return false;
    }
  }
  return true;
};

interface SymptomCheckinScreenProps {
  onBack: () => void;
  onBookAppointment?: (recommendationId?: string) => void;
  onOpenAiAssistant?: () => void;
}

export const SymptomCheckinScreen: React.FC<SymptomCheckinScreenProps> = ({ 
  onBack, 
  onBookAppointment,
  onOpenAiAssistant 
}) => {
  const { apiUrl, token } = useAuth();
  const { t } = useLanguage();

  const [answers, setAnswers] = useState<Record<string, 'yes' | 'no' | 'na'>>({});
  const [history, setHistory] = useState<CheckinHistoryItem[]>([]);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [expandedHistoryDate, setExpandedHistoryDate] = useState<string | null>(null);
  const [result, setResult] = useState<{
    score: number;
    red: boolean;
    yesItems: SymptomQuestion[];
    specialties: string[];
  } | null>(null);

  // Animated Breast Self-Examination Video
  const [breastVideoConfig, setBreastVideoConfig] = useState<{
    youtubeUrl: string;
    title: string;
    description: string;
    isActive: boolean;
  }>({
    youtubeUrl: 'https://youtu.be/hymu-0jWtdM?si=n8pz91JRuhK4opin',
    title: 'Animated Self Breast Examination Guide',
    description: 'Step-by-step visual animation for monthly breast self-examination and awareness',
    isActive: true
  });
  const [showVideoModal, setShowVideoModal] = useState<boolean>(false);

  useEffect(() => {
    const fetchVideoConfig = async () => {
      try {
        const res = await apiFetch(`${apiUrl}/content/educational-videos/breast_self_exam`, { auth: false });
        if (res.ok) {
          const json = await res.json();
          if (json.data) {
            setBreastVideoConfig({
              youtubeUrl: json.data.youtubeUrl || '',
              title: json.data.title || 'Animated Self Breast Examination Guide',
              description: json.data.description || 'Step-by-step visual animation for monthly breast self-examination and awareness',
              isActive: json.data.isActive !== false
            });
          }
        }
      } catch (e) {
        // Fallback to default state
      }
    };
    fetchVideoConfig();
  }, [apiUrl]);

  useEffect(() => {
    const loaded = getStoredSymptomCheckins();
    setHistory(loaded);
    if (loaded.length > 0) {
      const last = loaded[loaded.length - 1];
      const initialAnswers = reconstructAnswers(last);
      setAnswers(initialAnswers);

      const yesQuestions = SYMPTOM_QUESTIONS.filter(q => initialAnswers[q.id] === 'yes');
      const hasRedFlag = yesQuestions.some(q => q.red === 1);
      const specs: string[] = [];
      yesQuestions.forEach(q => {
        const sp = SPECIALIST_MAP[q.id];
        if (sp && !specs.includes(sp)) specs.push(sp);
      });

      // Default to showing user's completed assessment
      setResult({
        score: last.score,
        red: hasRedFlag,
        yesItems: yesQuestions,
        specialties: specs
      });
    }
  }, []);

  const formatDate = (isoString: string) => {
    try {
      return new Date(isoString).toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
    } catch {
      return isoString;
    }
  };

  const { nextDue, isDue } = getNextCheckinDueDate();

  const handleSelectOption = (questionId: string, val: 'yes' | 'no' | 'na') => {
    setAnswers(prev => ({ ...prev, [questionId]: val }));
  };

  const isComplete = SYMPTOM_QUESTIONS.every(q => answers[q.id] !== undefined);

  const handleSubmit = async () => {
    const yesQuestions = SYMPTOM_QUESTIONS.filter(q => answers[q.id] === 'yes');
    const score = yesQuestions.length;
    const hasRedFlag = yesQuestions.some(q => q.red === 1);

    const specs: string[] = [];
    yesQuestions.forEach(q => {
      const sp = SPECIALIST_MAP[q.id];
      if (sp && !specs.includes(sp)) {
        specs.push(sp);
      }
    });

    // Check if answers actually changed compared to the last check-in
    const hasExisting = history.length > 0;
    const lastRecord = hasExisting ? history[history.length - 1] : null;
    const lastAnswers = lastRecord ? reconstructAnswers(lastRecord) : null;
    const hasAnswersChanged = !lastAnswers || !areAnswersEqual(answers, lastAnswers);

    // If user clicked update but made NO changes, simply return to results view
    if (isEditing && !hasAnswersChanged) {
      setIsEditing(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const newRecord: CheckinHistoryItem = {
      date: new Date().toISOString(),
      score,
      yes: yesQuestions.map(q => q.t),
      yesIds: yesQuestions.map(q => q.id),
      answers: { ...answers }
    };

    let updated: CheckinHistoryItem[];
    if (lastRecord && isSameCalendarDay(lastRecord.date, newRecord.date)) {
      // Update today's existing check-in in-place instead of creating a second row
      updated = [...history];
      updated[updated.length - 1] = newRecord;
    } else {
      // New check-in on a different date
      updated = [...history, newRecord];
    }
    updated = deduplicateHistory(updated);

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {
      console.warn('Failed to save to localStorage', e);
    }
    setHistory(updated);
    setIsEditing(false);

    setResult({
      score,
      red: hasRedFlag,
      yesItems: yesQuestions,
      specialties: specs
    });

    if (apiUrl && token) {
      try {
        await HabitsService.logHabit(apiUrl, token, 'SymptomCheckin', {
          score,
          redFlag: hasRedFlag,
          symptoms: yesQuestions.map(q => q.t),
          answers
        });
      } catch (err) {
        console.warn('Failed to sync symptom checkin with backend', err);
      }
    }

    // Schedule 3-weekly reminder for 21 days from now at 10:00 AM
    try {
      const nextDueDate = new Date();
      nextDueDate.setDate(nextDueDate.getDate() + INTERVAL_DAYS);
      nextDueDate.setHours(10, 0, 0, 0);
      await scheduleSymptomCheckinReminder(nextDueDate);
    } catch (schedErr) {
      console.warn('Failed to schedule 3-weekly reminder:', schedErr);
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReset = () => {
    setAnswers({});
    setIsEditing(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConsultSpecialist = () => {
    if (onBookAppointment) {
      onBookAppointment('cancer_specialist');
    }
  };

  return (
    <div
      className="min-h-screen bg-slate-50 dark:bg-slate-950 px-4 max-w-2xl mx-auto space-y-4 animate-in fade-in duration-300 pb-24 font-sans antialiased text-slate-800 dark:text-slate-100"
    >
      {/* HEADER - WHITE STICKY TOP BAR */}
      <div
        className="sticky top-0 z-20 -mx-4 px-4 pb-3 bg-white dark:bg-slate-900 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3 sub-page-internal-header"
        style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onBack}
            aria-label={t('common.back', 'Back')}
            className="h-10 w-10 shrink-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50 leading-tight truncate">
              {t('symptomCheck.title', '3-Weekly Symptom Check-in')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {t('symptomCheck.tagline', 'Early Warning · Prevention')}
            </p>
          </div>
        </div>

        {onOpenAiAssistant && (
          <button
            type="button"
            onClick={onOpenAiAssistant}
            className="shrink-0 inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-primary hover:bg-primary-dark text-white font-semibold text-xs whitespace-nowrap cursor-pointer active:scale-95 transition-all"
          >
            <Bot className="w-4 h-4" />
            <span>{t('symptomCheck.askAi', 'Ask AI')}</span>
          </button>
        )}
      </div>

      {/* Due / Interval Summary Tile */}
      <div className={`p-4 rounded-2xl border flex items-start gap-3 ${
        isDue
          ? 'bg-amber-50/70 border-amber-200/80 dark:bg-amber-500/10 dark:border-amber-500/25'
          : 'bg-emerald-50/70 border-emerald-200/80 dark:bg-emerald-500/10 dark:border-emerald-500/25'
      }`}>
        <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
          isDue
            ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400'
            : 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
        }`}>
          <Clock className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <p className={`text-sm font-semibold ${isDue ? 'text-amber-800 dark:text-amber-200' : 'text-emerald-800 dark:text-emerald-200'}`}>
              {t('symptomCheck.nextCheckinLabel', 'Next check-in')}
            </p>
            {/* Status Badge */}
            <span className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
              isDue
                ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300'
                : 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
            }`}>
              {isDue ? t('dashboard.dueNow', 'Due Now') : t('dashboard.activeCheck', 'Active')}
            </span>
          </div>
          <div className="text-xs mt-1 leading-relaxed text-slate-600 dark:text-slate-300">
            {!history.length ? (
              <span>{t('symptomCheck.dueFirst', 'First check-in. Your next reminder will be set 3 weeks after you finish.')}</span>
            ) : isDue ? (
              <span className="font-medium text-amber-700 dark:text-amber-300">
                {t('symptomCheck.dueLate', { date: nextDue ? formatDate(nextDue.toISOString()) : '' }, 'Your check-in was due on {{date}}. Please complete it now.')}
              </span>
            ) : (
              <span>
                {t('symptomCheck.dueNext', { date: nextDue ? formatDate(nextDue.toISOString()) : '' }, 'Next check-in due {{date}}.')}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* RESULT VIEW */}
      {result && !isEditing ? (
        <div className="space-y-4 animate-in fade-in duration-300">
          <div className="p-4 rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)]">
            {result.score === 0 ? (
              <div className="bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 p-4 rounded-2xl flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Award className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-[15px] font-semibold text-emerald-900 dark:text-emerald-100">
                    {t('symptomCheck.scoreZero', 'Score 0 of 12: All Clear')}
                  </h3>
                  <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-0.5">
                    {t('symptomCheck.msgZero', "No symptoms reported. We'll remind you again in 3 weeks.")}
                  </p>
                </div>
              </div>
            ) : (
              <div className="bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/25 p-4 rounded-2xl flex items-start gap-3">
                <div className="h-10 w-10 rounded-xl bg-rose-100 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <ShieldAlert className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <h3 className="text-[15px] font-semibold text-rose-900 dark:text-rose-100">
                    {result.red || result.score >= 2
                      ? t('symptomCheck.scoreDoctorSoon', { score: result.score }, 'Score {{score}} of 12: Please see a doctor soon')
                      : t('symptomCheck.scoreWatching', 'Score 1 of 12: Keep watching')
                    }
                  </h3>
                  <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5 leading-relaxed">
                    {result.red || result.score >= 2
                      ? t('symptomCheck.msgDoctorSoon', "Book a clinic visit within the next week or two, and tell the doctor how long each symptom has been present.")
                      : t('symptomCheck.msgWatching', "If this symptom is still there at your next check-in, or gets worse, see a doctor.")
                    }
                  </p>
                </div>
              </div>
            )}

            {/* Reported Symptoms Breakdown */}
            {result.score > 0 && (
              <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                    {t('symptomCheck.reportedSymptoms', 'Reported symptoms lasting over 3 weeks')}
                  </p>
                  <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                    {result.yesItems.map((q) => (
                      <div key={q.id} className="min-h-[48px] px-3 py-2.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                          <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                            {t(`symptomCheck.q_${q.id}_title`, q.t)}
                          </span>
                        </div>
                        {q.red === 1 && (
                          <span className="text-[11px] font-medium whitespace-nowrap bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 px-2 py-0.5 rounded-full shrink-0">
                            {t('symptomCheck.priorityReview', 'Priority Review')}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>

                  {result.yesItems.some(q => q.id === 'br') && breastVideoConfig.isActive && breastVideoConfig.youtubeUrl && (
                    <div className="mt-3 p-3 rounded-2xl bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/25 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          onClick={() => setShowVideoModal(true)}
                          className="relative w-16 h-11 sm:w-20 sm:h-[52px] rounded-xl overflow-hidden bg-slate-900 border border-rose-200/60 dark:border-rose-900/40 shrink-0 cursor-pointer group"
                        >
                          {getYouTubeThumbnailUrl(breastVideoConfig.youtubeUrl) ? (
                            <img
                              src={getYouTubeThumbnailUrl(breastVideoConfig.youtubeUrl)}
                              alt="Thumbnail"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              onError={(e) => {
                                (e.currentTarget as HTMLElement).style.display = 'none';
                              }}
                            />
                          ) : null}
                          <div className="absolute inset-0 bg-black/25 group-hover:bg-black/15 flex items-center justify-center transition-colors">
                            <div className="w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center">
                              <Play className="w-3 h-3 fill-white ml-0.5" />
                            </div>
                          </div>
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {breastVideoConfig.title || t('video.breastExamTitle', 'Animated Self Breast Examination Guide')}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {t('video.watchPrompt', 'Visual guide on checking for lumps, dimpling, or changes')}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowVideoModal(true)}
                        className="h-8 px-3 rounded-full text-xs font-semibold whitespace-nowrap bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-slate-700 transition-colors cursor-pointer flex items-center gap-1 shrink-0"
                      >
                        <Play className="w-3 h-3 fill-rose-600 dark:fill-rose-400" />
                        <span>{t('watch', 'Watch')}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Suggested Specialists */}
                {result.yesItems.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-cyan-50/70 dark:bg-cyan-500/10 border border-cyan-200/80 dark:border-cyan-500/25 flex items-start gap-3">
                    <div className="h-9 w-9 rounded-xl bg-cyan-100 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 flex items-center justify-center shrink-0">
                      <Stethoscope className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-medium text-cyan-800 dark:text-cyan-300 block mb-0.5">
                        {t('symptomCheck.suggestedSpecialists', 'Suggested Specialist(s)')}
                      </span>
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {result.yesItems
                          .map(q => t(`symptomCheck.spec_${q.id}`, SPECIALIST_MAP[q.id] || ''))
                          .filter(Boolean)
                          .filter((val, i, arr) => arr.indexOf(val) === i)
                          .join(' · ')}
                      </p>
                    </div>
                  </div>
                )}

                {/* Primary Consultation Action Callout */}
                <div className="space-y-2.5">
                  <div className="p-3 bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 rounded-xl">
                    <p className="text-xs font-medium text-amber-800 dark:text-amber-200 leading-relaxed">
                      {t('symptomCheck.yesWarning', 'If Yes to any symptom, consult a specialist for thorough clinical evaluation.')}
                    </p>
                  </div>

                  <button
                    onClick={handleConsultSpecialist}
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-dark text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
                  >
                    <Stethoscope className="w-4 h-4 shrink-0" />
                    <span className="text-center">{t('symptomCheck.consultSpecialist', 'Consult a cancer specialist in your town')}</span>
                  </button>

                  {onBookAppointment && (
                    <button
                      onClick={() => onBookAppointment('symptom_checkin')}
                      className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all cursor-pointer"
                    >
                      <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                      <span className="text-center">{t('symptomCheck.bookApptInApp', 'Book Doctor Consultation in App')}</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Review & Edit Answers / Ask AI Assistant */}
            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setIsEditing(true);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="w-full h-11 inline-flex items-center justify-center gap-2 px-4 rounded-xl text-sm font-semibold whitespace-nowrap text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span className="truncate">{t('symptomCheck.reviewEditAnswers', 'Review & Edit Answers')}</span>
              </button>
              {onOpenAiAssistant && (
                <button
                  type="button"
                  onClick={onOpenAiAssistant}
                  className="w-full h-11 inline-flex items-center justify-center gap-2 px-4 rounded-xl text-sm font-semibold whitespace-nowrap text-primary dark:text-blue-300 bg-blue-50 dark:bg-blue-500/10 border border-blue-200/80 dark:border-blue-500/25 hover:bg-blue-100 dark:hover:bg-blue-500/20 transition-all cursor-pointer"
                >
                  <Bot className="w-4 h-4 shrink-0" />
                  <span className="truncate">{t('symptomCheck.askAi', 'Ask AI Assistant')}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* MAIN QUESTIONNAIRE CARD */
        <div className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-2xl p-4 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)]">
          {/* Active Review / Edit Mode Banner */}
          {isEditing && result && (
            <div className="mb-4 flex items-center justify-between gap-2 bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 px-3 py-2.5 rounded-xl">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="text-xs font-semibold text-emerald-900 dark:text-emerald-100 truncate">
                  {t('symptomCheck.loggedOptions', 'Your Logged Answers')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsEditing(false);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="text-xs font-semibold whitespace-nowrap text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer shrink-0"
              >
                {t('symptomCheck.backToResults', 'Back to Results')} ↑
              </button>
            </div>
          )}

          {/* Card Header */}
          <div className="flex items-start gap-3 pb-3">
            <div className="h-10 w-10 rounded-xl bg-cyan-50 dark:bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
              <Stethoscope className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                {t('symptomCheck.cardHeaderTitle', '12 Early Warning Symptom Questions')}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                {t('symptomCheck.subtitle', 'Answer Yes or No for the last 3 weeks. It takes about a minute.')}
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                {t('symptomCheck.cardHeaderTag', 'Clinical Red Flag & Early Detection')}
              </p>
            </div>
          </div>

          {/* Question List */}
          <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
            {SYMPTOM_QUESTIONS.map((q, idx) => {
              const currentAnswer = answers[q.id];
              return (
                <div key={q.id} className="py-4">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 leading-snug">
                      {idx + 1}. {t(`symptomCheck.q_${q.id}_title`, q.t)}
                    </p>
                    {q.red === 1 && (
                      <span className="text-[11px] font-medium whitespace-nowrap bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 px-2 py-0.5 rounded-full shrink-0">
                        {t('symptomCheck.keySign', 'Key Sign')}
                      </span>
                    )}
                  </div>
                  <p className="sr-only">
                    {t('symptomCheck.questionNum', { num: idx + 1 }, `Question ${idx + 1}`)}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-3 leading-relaxed">
                    {t(`symptomCheck.q_${q.id}_desc`, q.h)}
                  </p>

                  {/* Animated Breast Exam Video Banner for Breast Lump Question */}
                  {q.id === 'br' && breastVideoConfig.isActive && breastVideoConfig.youtubeUrl && (
                    <div className="mb-3 p-3 rounded-2xl bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/25 flex items-center justify-between gap-3 animate-in fade-in duration-200">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          onClick={() => setShowVideoModal(true)}
                          className="relative w-16 h-11 sm:w-20 sm:h-[52px] rounded-xl overflow-hidden bg-slate-900 border border-rose-200/60 dark:border-rose-900/40 shrink-0 cursor-pointer group"
                        >
                          {getYouTubeThumbnailUrl(breastVideoConfig.youtubeUrl) ? (
                            <img
                              src={getYouTubeThumbnailUrl(breastVideoConfig.youtubeUrl)}
                              alt="Thumbnail"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              onError={(e) => {
                                (e.currentTarget as HTMLElement).style.display = 'none';
                              }}
                            />
                          ) : null}
                          <div className="absolute inset-0 bg-black/25 group-hover:bg-black/15 flex items-center justify-center transition-colors">
                            <div className="w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center">
                              <Play className="w-3 h-3 fill-white ml-0.5" />
                            </div>
                          </div>
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[11px] font-medium text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-500/20 px-2 py-0.5 rounded-full">
                              {t('video.animationBadge', 'Animated Video')}
                            </span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">· Self Exam</span>
                          </div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate mt-0.5">
                            {breastVideoConfig.title || t('video.breastExamTitle', 'Animated Self Breast Examination Guide')}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {t('video.watchPrompt', 'Visual guide on checking for lumps, dimpling, or changes')}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setShowVideoModal(true)}
                          className="h-8 px-3 rounded-full text-xs font-semibold whitespace-nowrap bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-slate-700 transition-colors cursor-pointer flex items-center gap-1"
                        >
                          <Play className="w-3 h-3 fill-rose-600 dark:fill-rose-400" />
                          <span>{t('watch', 'Watch')}</span>
                        </button>
                        <a
                          href={breastVideoConfig.youtubeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                          title="Open in YouTube"
                          aria-label="Open in YouTube"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      </div>
                    </div>
                  )}

                  {/* Option Buttons */}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleSelectOption(q.id, 'no')}
                      className={`flex-1 h-10 px-3 rounded-full font-semibold text-sm whitespace-nowrap transition-all border cursor-pointer flex items-center justify-center ${
                        currentAnswer === 'no'
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                      }`}
                    >
                      {t('no', 'No')}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSelectOption(q.id, 'yes')}
                      className={`flex-1 h-10 px-3 rounded-full font-semibold text-sm whitespace-nowrap transition-all border cursor-pointer flex items-center justify-center ${
                        currentAnswer === 'yes'
                          ? 'bg-rose-500 border-rose-500 text-white'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                      }`}
                    >
                      {t('yes', 'Yes')}
                    </button>

                    {q.na && (
                      <button
                        type="button"
                        onClick={() => handleSelectOption(q.id, 'na')}
                        className={`flex-1 min-w-0 h-10 px-2 rounded-full font-semibold text-xs whitespace-nowrap transition-all border cursor-pointer flex items-center justify-center ${
                          currentAnswer === 'na'
                            ? 'bg-slate-600 border-slate-600 text-white'
                            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700'
                        }`}
                      >
                        <span className="truncate">{t('symptomCheck.notApplicable', 'Not applicable')}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Submit Button */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
            {isEditing && result && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditing(false);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="flex-1 h-11 px-4 rounded-xl font-semibold text-sm whitespace-nowrap bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all cursor-pointer"
                >
                  {t('common.cancel', 'Cancel')}
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="flex-1 h-11 px-3 rounded-xl font-semibold text-sm whitespace-nowrap bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-all cursor-pointer"
                >
                  {t('common.reset', 'Reset')}
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!isComplete}
              className={`w-full h-11 px-5 rounded-xl font-semibold text-sm whitespace-nowrap transition-all flex items-center justify-center gap-2 ${
                isComplete
                  ? 'bg-primary hover:bg-primary-dark text-white cursor-pointer active:scale-[0.99]'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700 cursor-not-allowed'
              }`}
            >
              <span className="truncate">{isEditing ? t('symptomCheck.updateCheckin', 'Update My Check-in') : t('symptomCheck.seeScore', 'See my score')}</span>
              <ChevronRight className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </div>
      )}

      {/* Past Check-ins History */}
      {history.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-2xl p-4 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)]">
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t('symptomCheck.pastCheckins', 'Past check-ins')}
            </h3>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {history
              .slice()
              .reverse()
              .slice(0, 6)
              .map((item) => {
                const isExpanded = expandedHistoryDate === item.date;
                const itemAnswers = reconstructAnswers(item);

                return (
                  <div key={item.date} className="py-3">
                    <button
                      type="button"
                      onClick={() => setExpandedHistoryDate(isExpanded ? null : item.date)}
                      className="w-full min-h-[40px] flex items-center justify-between gap-2 text-sm cursor-pointer hover:opacity-85 transition-opacity"
                    >
                      <div className="flex flex-col items-start min-w-0">
                        <span className="text-slate-800 dark:text-slate-200 font-medium">
                          {formatDate(item.date)}
                        </span>
                        <span className="text-xs text-primary dark:text-blue-400 font-medium">
                          {isExpanded ? t('symptomCheck.hideLoggedDetails', 'Hide details') : t('symptomCheck.viewLoggedDetails', 'View logged details')}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`font-semibold px-2.5 py-0.5 rounded-full text-xs whitespace-nowrap ${
                          item.score === 0
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                            : 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400'
                        }`}>
                          {item.score} / {SYMPTOM_QUESTIONS.length}
                        </span>
                        <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${isExpanded ? 'rotate-180 text-primary' : ''}`} />
                      </div>
                    </button>

                    {/* EXPANDED ACCORDION VIEW OF LOGGED OPTIONS */}
                    {isExpanded && (
                      <div className="mt-3 p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 rounded-xl space-y-2 animate-in fade-in duration-200">
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          {item.score === 0
                            ? t('symptomCheck.allClearNoSymptoms', "All 12 questions answered 'No' (All Clear)")
                            : t('symptomCheck.reportedCount', { count: item.score }, `${item.score} symptoms reported lasting 3+ weeks`)}
                        </p>

                        <div className="divide-y divide-slate-200/70 dark:divide-slate-700/50">
                          {SYMPTOM_QUESTIONS.map((q, qIdx) => {
                            const ans = itemAnswers[q.id];
                            return (
                              <div key={q.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                                <span className="text-slate-700 dark:text-slate-200 font-medium truncate">
                                  {qIdx + 1}. {t(`symptomCheck.q_${q.id}_title`, q.t)}
                                </span>
                                <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
                                  ans === 'yes'
                                    ? 'bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300'
                                    : ans === 'no'
                                      ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                                      : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                                }`}>
                                  {ans === 'yes' ? t('yes', 'Yes') : ans === 'no' ? t('no', 'No') : t('symptomCheck.notApplicable', 'N/A')}
                                </span>
                              </div>
                            );
                          })}
                        </div>

                        {/* Button to load in main view */}
                        <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/60 flex justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              setAnswers(itemAnswers);
                              const yesItems = SYMPTOM_QUESTIONS.filter(q => itemAnswers[q.id] === 'yes');
                              const red = yesItems.some(q => q.red === 1);
                              const specs: string[] = [];
                              yesItems.forEach(q => {
                                const sp = SPECIALIST_MAP[q.id];
                                if (sp && !specs.includes(sp)) specs.push(sp);
                              });
                              setResult({
                                score: item.score,
                                red,
                                yesItems,
                                specialties: specs
                              });
                              setIsEditing(false);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className="text-xs font-semibold whitespace-nowrap text-primary dark:text-blue-400 hover:underline cursor-pointer"
                          >
                            {t('symptomCheck.loadThisCheckin', 'Load in Main View')} ↑
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Clinical Disclaimer Note */}
      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed px-2 text-center">
        {t('symptomCheck.disclaimer', "This check-in is a screening reminder, not a diagnosis. Many of these symptoms have common, harmless causes, but any that last more than 3 weeks deserve a doctor's review.")}
      </p>

      {/* Educational Video Modal */}
      <EducationalVideoModal
        isOpen={showVideoModal}
        onClose={() => setShowVideoModal(false)}
        videoUrl={breastVideoConfig.youtubeUrl}
        title={breastVideoConfig.title}
        description={breastVideoConfig.description}
      />
    </div>
  );
};
