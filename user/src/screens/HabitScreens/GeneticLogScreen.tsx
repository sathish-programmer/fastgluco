import React, { useState, useEffect } from 'react';
import { ArrowLeft, Dna, AlertTriangle, ShieldAlert, ShieldCheck, ArrowRight, Trash2, Check, History, MessageSquare, FlaskConical } from 'lucide-react';
import { ConsultationBanner } from '../../components/ConsultationBanner';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { HabitsService, type HabitLog } from '../../services/habitsService';
import { GeneticRiskAIChatModal } from '../../components/GeneticRiskAIChatModal';

interface GeneticLogScreenProps {
  onBack: () => void;
  onBookAppointment?: (reason: string) => void;
  onNavigateToShop?: (query: string) => void;
  initialFilter?: '7' | '30' | '365';
}

const CANCER_TYPES_LIST = [
  { id: 'breast', label: 'Breast Cancer', icon: '🎗️', points: 1 },
  { id: 'ovarian', label: 'Ovarian Cancer (High-Risk Flag)', icon: '🧬', points: 2 },
  { id: 'colon', label: 'Colorectal / Colon Cancer', icon: '🩸', points: 1 },
  { id: 'pancreatic', label: 'Pancreatic Cancer', icon: '🔬', points: 2 },
  { id: 'prostate', label: 'Prostate Cancer', icon: '🩺', points: 1 },
  { id: 'other', label: 'Other Cancers', icon: '⚕️', points: 1 },
];

export const GeneticLogScreen: React.FC<GeneticLogScreenProps> = ({ onBack, onBookAppointment, onNavigateToShop, initialFilter }) => {
  const { user, token, apiUrl } = useAuth();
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

  // Manual Questionnaire States
  const [historyType, setHistoryType] = useState<'none' | 'second_degree' | 'first_degree' | 'personal' | 'both'>('none');
  const [selectedCancers, setSelectedCancers] = useState<string[]>([]);
  const [earlyOnset, setEarlyOnset] = useState<'no' | 'yes' | 'unsure'>('no');
  const [multipleOrRare, setMultipleOrRare] = useState<'no' | 'yes'>('no');
  const [knownMutation, setKnownMutation] = useState<'no' | 'yes' | 'not_tested'>('no');

  const [historyFilter, setHistoryFilter] = useState<'7' | '30' | '365'>(initialFilter || '7');
  const [history, setHistory] = useState<HabitLog[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [loading, setLoading] = useState(false);

  // Gia AI Modal is CLOSED by default so user can complete manual scoring first
  const [showGeneAIModal, setShowGeneAIModal] = useState<boolean>(false);

  useEffect(() => {
    if (initialFilter) {
      setHistoryFilter(initialFilter);
    }
  }, [initialFilter]);

  useEffect(() => {
    if (user?.id) loadGeneticHistory(Number(historyFilter));
  }, [user, historyFilter]);

  const loadGeneticHistory = async (days: number = Number(historyFilter)) => {
    if (!user?.id) return;
    try {
      setLoadingHistory(true);
      const logs = await HabitsService.getRecentHabits(apiUrl, token, 'Genetic', days);
      setHistory(logs || []);
      if (logs && logs.length > 0) {
        const latest = logs[0];
        if (latest.value) {
          if (latest.value.historyType) setHistoryType(latest.value.historyType);
          if (Array.isArray(latest.value.selectedCancers)) setSelectedCancers(latest.value.selectedCancers);
          if (latest.value.earlyOnset) setEarlyOnset(latest.value.earlyOnset);
          if (latest.value.multipleOrRare) setMultipleOrRare(latest.value.multipleOrRare);
          if (latest.value.knownMutation) setKnownMutation(latest.value.knownMutation);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleDeleteLog = async (id: string) => {
    if (!token) return;
    try {
      await HabitsService.deleteHabit(apiUrl, token, id);
      showToast(t('habits.habitDeleted', 'Log deleted'), 'info');
      await loadGeneticHistory();
    } catch (err) {
      console.error('Failed to delete genetic log', err);
      showToast(t('habits.habitDeleteFailed', 'Failed to delete log'), 'error');
    }
  };

  // Toggle cancer type selection
  const toggleCancerType = (id: string) => {
    setSelectedCancers(prev => 
      prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]
    );
  };

  // Calculate Manual Genetic Risk Score (NCCN & ASCO Red Flag Index)
  const computeGeneticRiskScore = () => {
    let score = 0;

    // Q1: History degree
    if (historyType === 'second_degree') score += 1;
    else if (historyType === 'first_degree') score += 2;
    else if (historyType === 'personal') score += 3;
    else if (historyType === 'both') score += 4;

    // Q2: Specific cancer types
    selectedCancers.forEach(cId => {
      const found = CANCER_TYPES_LIST.find(c => c.id === cId);
      if (found) score += found.points;
    });

    // Q3: Early onset before age 50
    if (earlyOnset === 'yes') score += 2;

    // Q4: Multiple primaries or rare tumors
    if (multipleOrRare === 'yes') score += 2;

    // Q5: Known mutation in family
    if (knownMutation === 'yes') score += 3;

    return score;
  };

  const riskScore = computeGeneticRiskScore();

  // Determine Stratification Tier
  const getRiskTier = (score: number) => {
    if (knownMutation === 'yes' || (earlyOnset === 'yes' && selectedCancers.some(c => c === 'breast' || c === 'ovarian' || c === 'pancreatic')) || score >= 4) {
      return {
        level: 'high',
        label: t('genetic.elevatedRisk', 'Elevated / Hereditary Red Flag'),
        description: t('genetic.elevatedRiskDesc', 'Meets NCCN & ASCO clinical red flags for hereditary cancer. Certified genetic counseling and germline multi-gene panel testing are strongly advised.'),
        color: 'rose',
        bg: 'bg-rose-50/70 dark:bg-rose-500/10 border-rose-200/80 dark:border-rose-500/25 text-rose-800 dark:text-rose-200',
        badge: 'bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-300'
      };
    }
    if (score >= 2 || historyType === 'second_degree' || historyType === 'first_degree') {
      return {
        level: 'moderate',
        label: t('genetic.moderateRisk', 'Moderate Familial Risk'),
        description: t('genetic.moderateRiskDesc', 'Some familial cancer history noted. Enhanced lifestyle prevention and earlier baseline cancer screenings are recommended.'),
        color: 'amber',
        bg: 'bg-amber-50/70 dark:bg-amber-500/10 border-amber-200/80 dark:border-amber-500/25 text-amber-800 dark:text-amber-200',
        badge: 'bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300'
      };
    }
    return {
      level: 'low',
      label: t('genetic.lowRisk', 'Low / Standard Population Risk'),
      description: t('genetic.lowRiskDesc', 'No major hereditary cancer indicators detected. Maintain routine healthy habits and age-appropriate general screenings.'),
      color: 'emerald',
      bg: 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200/80 dark:border-emerald-500/25 text-emerald-800 dark:text-emerald-200',
      badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300'
    };
  };

  const riskTier = getRiskTier(riskScore);
  const isHighRisk = riskTier.level === 'high';

  const handleSaveAssessment = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const hasElevatedRisk = riskTier.level !== 'low';
      await HabitsService.logHabit(apiUrl, token, 'Genetic', {
        geneticLink: hasElevatedRisk,
        riskScore,
        riskLevel: riskTier.level,
        score: hasElevatedRisk ? -1 : 0,
        historyType,
        selectedCancers,
        earlyOnset,
        multipleOrRare,
        knownMutation,
        summary: riskTier.label
      });
      showToast(t('genetic.savedSuccess', 'Genetic risk assessment saved successfully!'), 'success');
      await loadGeneticHistory();
    } catch (err) {
      console.error('Failed to log genetic assessment', err);
      showToast(t('common.errorOccurred', 'Failed to save genetic assessment. Please try again.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  const cardCls = 'rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)]';
  const optRow = (active: boolean) => `w-full min-h-11 px-3.5 py-2.5 rounded-xl border text-left text-sm font-medium transition-colors flex items-center justify-between gap-3 cursor-pointer ${
    active
      ? 'bg-teal-50 dark:bg-teal-500/15 border-teal-500 text-teal-900 dark:text-teal-200'
      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
  }`;
  const ptsPill = (active: boolean) => `text-[11px] font-medium px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap ${
    active ? 'bg-teal-100 dark:bg-teal-500/20 text-teal-700 dark:text-teal-300' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
  }`;
  const radioDot = (active: boolean) => `h-4 w-4 rounded-full border-2 shrink-0 flex items-center justify-center ${
    active ? 'border-teal-600 bg-teal-600' : 'border-slate-300 dark:border-slate-600'
  }`;
  const filterBtn = (active: boolean) => `h-7 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
    active
      ? 'bg-white dark:bg-slate-700 text-teal-700 dark:text-teal-300 shadow-sm'
      : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
  }`;
  const QHeader = ({ step, title, prompt, desc }: { step: number; title: string; prompt: string; desc?: string }) => (
    <div className="flex items-start gap-3 mb-4">
      <div className="h-10 w-10 shrink-0 rounded-xl bg-teal-50 dark:bg-teal-500/10 text-teal-700 dark:text-teal-300 flex items-center justify-center text-sm font-semibold">
        {step}
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{title}</p>
        <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white leading-snug mt-0.5">{prompt}</h3>
        {desc && <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-1">{desc}</p>}
      </div>
    </div>
  );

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
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white leading-tight truncate">{t('genetic.geneticLink', 'Genetic Risk Assessment')}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{t('genetic.damageBreadcrumb', 'Damage · Genetics')}</p>
        </div>
      </div>

      <div className="space-y-4">
        {/* Summary tiles */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border p-4 bg-teal-50/70 border-teal-200/80 dark:bg-teal-500/10 dark:border-teal-500/25">
            <p className="text-xs font-medium text-teal-700 dark:text-teal-300 truncate">{t('genetic.riskScoreLabel', 'Risk score')}</p>
            <p className="mt-1 text-[26px] leading-none font-semibold text-slate-900 dark:text-white">
              {riskScore}<span className="ml-1 text-xs font-medium text-slate-500 dark:text-slate-400">pts</span>
            </p>
          </div>
          <div className={`rounded-2xl border p-4 ${
            isHighRisk
              ? 'bg-rose-50/70 border-rose-200/80 dark:bg-rose-500/10 dark:border-rose-500/25'
              : riskTier.level === 'moderate'
              ? 'bg-amber-50/70 border-amber-200/80 dark:bg-amber-500/10 dark:border-amber-500/25'
              : 'bg-emerald-50/70 border-emerald-200/80 dark:bg-emerald-500/10 dark:border-emerald-500/25'
          }`}>
            <p className={`text-xs font-medium truncate ${isHighRisk ? 'text-rose-700 dark:text-rose-300' : riskTier.level === 'moderate' ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-300'}`}>
              {t('genetic.riskLevelLabel', 'Risk level')}
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white leading-snug line-clamp-2">{riskTier.label}</p>
          </div>
        </div>

        {/* Gia Genetic AI Counselor card (Optional Trigger) */}
        <div className="rounded-2xl border p-4 bg-teal-50/70 border-teal-200/80 dark:bg-teal-500/10 dark:border-teal-500/25">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 shrink-0 rounded-xl bg-white dark:bg-slate-900 text-teal-600 dark:text-teal-300 flex items-center justify-center border border-teal-200/80 dark:border-teal-500/25">
              <Dna className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-teal-700 dark:text-teal-300">{t('gia.badge', 'GENETIC AI COUNSELOR')}</p>
              <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white leading-snug mt-0.5">{t('genetic.tenPercentRisk', 'Roughly 10% of cancers have a genetic risk.')}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mt-1">
                {t('genetic.manualFirstPrompt', 'Complete your manual risk scoring questionnaire below. If you want interactive pedigree counseling or gene guidelines, Gia is available anytime.')}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">{t('gia.guidelines', 'NCCN v2.2025 & ASCO 2024 Guidelines')}</p>
            </div>
          </div>
          <button
            onClick={() => setShowGeneAIModal(true)}
            className="mt-3 w-full h-10 bg-primary hover:bg-primary-dark text-white font-semibold text-sm px-4 rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <MessageSquare className="h-4 w-4 shrink-0" /> <span className="truncate">{t('genetic.chatWithGia', 'Chat with Gia')}</span>
          </button>
        </div>

        {/* Question 1: Personal or Family Cancer Diagnosis */}
        <div className={`${cardCls} p-4`}>
          <QHeader
            step={1}
            title={t('genetic.q1Title', 'Question 1 · Personal or Family History')}
            prompt={t('genetic.q1Prompt', 'Has anyone in your biological family (or yourself) had a cancer diagnosis?')}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {[
              { id: 'none', label: t('genetic.none', 'No cancer history in family or self'), points: '0 pts' },
              { id: 'second_degree', label: t('genetic.secondDegree', '2nd-degree relative (Grandparent, Aunt, Uncle)'), points: '+1 pt' },
              { id: 'first_degree', label: t('genetic.firstDegree', '1st-degree relative (Parent, Sibling, Child)'), points: '+2 pts' },
              { id: 'personal', label: t('genetic.personal', 'Personal cancer diagnosis'), points: '+3 pts' },
              { id: 'both', label: t('genetic.both', 'Both personal & family cancer history'), points: '+4 pts' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setHistoryType(opt.id as any)}
                className={optRow(historyType === opt.id)}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className={radioDot(historyType === opt.id)}>
                    {historyType === opt.id && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                  </span>
                  <span className="leading-snug">{opt.label}</span>
                </span>
                <span className={ptsPill(historyType === opt.id)}>{opt.points}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Question 2: Cancer Types in Family */}
        <div className={`${cardCls} p-4`}>
          <QHeader
            step={2}
            title={t('genetic.q2Title', 'Question 2 · Specific Cancer Types')}
            prompt={t('genetic.q2Prompt', 'Which primary cancers have occurred in your biological family?')}
            desc={t('genetic.selectAllPrompt', 'Select all that apply in your pedigree:')}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {CANCER_TYPES_LIST.map((c) => {
              const selected = selectedCancers.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleCancerType(c.id)}
                  className={optRow(selected)}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className={`h-4 w-4 rounded border-2 shrink-0 flex items-center justify-center ${selected ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-300 dark:border-slate-600'}`}>
                      {selected && <Check className="h-3 w-3" />}
                    </span>
                    <span className="leading-snug">{c.label}</span>
                  </span>
                  <span className={ptsPill(selected)}>
                    +{c.points} pt
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Question 3: Early Onset (Diagnosed before age 50) */}
        <div className={`${cardCls} p-4`}>
          <QHeader
            step={3}
            title={t('genetic.q3Title', 'Question 3 · Early Onset Age')}
            prompt={t('genetic.q3Prompt', 'Was any relative diagnosed with cancer at or before age 50?')}
            desc={t('genetic.q3Desc', 'Diagnosis before age 50 is an NCCN key red flag for hereditary syndromic cancers (e.g. early BRCA or Lynch).')}
          />
          <div className="flex flex-col gap-2">
            {[
              { id: 'no', label: t('common.no', 'No'), points: '0 pts' },
              { id: 'yes', label: t('common.yes', 'Yes (<=50 yrs)'), points: '+2 pts' },
              { id: 'unsure', label: t('genetic.unsure', 'Unsure / Unknown'), points: '0 pts' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setEarlyOnset(opt.id as any)}
                className={optRow(earlyOnset === opt.id)}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className={radioDot(earlyOnset === opt.id)}>
                    {earlyOnset === opt.id && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                  </span>
                  <span className="truncate">{opt.label}</span>
                </span>
                <span className={ptsPill(earlyOnset === opt.id)}>{opt.points}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Question 4: Multiple Primaries or Rare Tumors */}
        <div className={`${cardCls} p-4`}>
          <QHeader
            step={4}
            title={t('genetic.q4Title', 'Question 4 · Rare Tumors or Bilateral Cancers')}
            prompt={t('genetic.q4Prompt', 'Are there rare cancers (e.g., male breast cancer, bilateral tumors, or multiple primaries)?')}
            desc={t('genetic.q4Desc', 'Male breast cancer, synchronous tumors, or rare sarcoma clusters strongly indicate germline mutations.')}
          />
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'no', label: t('common.no', 'No'), points: '0 pts' },
              { id: 'yes', label: t('common.yes', 'Yes'), points: '+2 pts' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMultipleOrRare(opt.id as any)}
                className={`h-11 px-3 rounded-full border text-sm font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer min-w-0 ${
                  multipleOrRare === opt.id
                    ? 'bg-teal-50 dark:bg-teal-500/15 border-teal-500 text-teal-800 dark:text-teal-200'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                <span className={ptsPill(multipleOrRare === opt.id)}>{opt.points}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Question 5: Known Mutation in Family */}
        <div className={`${cardCls} p-4`}>
          <QHeader
            step={5}
            title={t('genetic.q5Title', 'Question 5 · Prior Genetic Panel Testing')}
            prompt={t('genetic.q5Prompt', 'Has anyone in your biological family tested positive for a hereditary gene mutation?')}
            desc={t('genetic.q5Desc', 'Such as pathogenic variants in BRCA1, BRCA2, MLH1, MSH2, PALB2, TP53, or APC.')}
          />
          <div className="flex flex-col gap-2">
            {[
              { id: 'no', label: t('common.no', 'No Known Mutation'), points: '0 pts' },
              { id: 'yes', label: t('common.yes', 'Yes (Positive Variant)'), points: '+3 pts' },
              { id: 'not_tested', label: t('genetic.neverTested', 'Never Tested'), points: '0 pts' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setKnownMutation(opt.id as any)}
                className={optRow(knownMutation === opt.id)}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className={radioDot(knownMutation === opt.id)}>
                    {knownMutation === opt.id && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                  </span>
                  <span className="truncate">{opt.label}</span>
                </span>
                <span className={ptsPill(knownMutation === opt.id)}>{opt.points}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Live Calculated Genetic Risk Stratification Box */}
        <div className={`rounded-2xl p-4 border ${riskTier.bg} space-y-2`}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="h-10 w-10 shrink-0 rounded-xl bg-white dark:bg-slate-900 flex items-center justify-center">
                {isHighRisk ? (
                  <ShieldAlert className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                ) : riskTier.level === 'moderate' ? (
                  <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                ) : (
                  <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                )}
              </div>
              <div className="min-w-0">
                <span className="text-xs font-medium block opacity-80">
                  {t('genetic.stratificationTitle', 'Manual Genetic Risk Stratification')}
                </span>
                <h4 className="text-base font-semibold leading-snug">
                  {riskTier.label}
                </h4>
              </div>
            </div>

            <div className="px-2.5 py-1 rounded-full bg-white/80 dark:bg-slate-900/70 shrink-0 whitespace-nowrap">
              <span className="text-sm font-semibold">{riskScore} pts</span>
            </div>
          </div>

          <p className="text-xs leading-relaxed opacity-90">
            {riskTier.description}
          </p>
        </div>

        {/* Action Button: Save Assessment */}
        <button
          onClick={handleSaveAssessment}
          disabled={loading}
          className="w-full h-11 rounded-xl bg-primary hover:bg-primary-dark text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span className="truncate">{loading ? t('common.saving', 'Saving...') : t('genetic.saveAssessment', 'Save & Log Genetic Assessment')}</span>
        </button>

        {/* High-Risk Clinical Recommendation Banner */}
        {isHighRisk && onBookAppointment && (
          <ConsultationBanner
            sourceModule="Genetic Risk"
            reason="Genetic Counselor Consultation"
            triggerCondition="Family history of cancer"
            riskLevel="High"
            recommendedSpecialty="Genetic Counselor"
            title={t('recommendationTitle', 'Specialist Consultation Recommended')}
            description={t('genetic.consultRecommendDesc', 'Based on your manual scoring, we strongly recommend consulting a certified genetic counselor for clinical-grade germline multi-gene panel ordering.')}
            colorTheme="rose"
            onBookAppointment={onBookAppointment}
          />
        )}

        {/* Optional Diagnostics / Blood Test Card */}
        <div className={`${cardCls} p-4`}>
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 shrink-0 rounded-xl bg-cyan-50 dark:bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 flex items-center justify-center">
              <FlaskConical className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">
                {t('genetic.checkGeneticTendency', 'Order Hereditary Cancer Panel')}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">
                {t('genetic.checkGeneticDesc', 'Order a diagnostic multi-gene panel to screen for hereditary gene mutations (BRCA1/2, Lynch MMR, PALB2, TP53).')}
              </p>
            </div>
          </div>
          <button 
            onClick={() => onNavigateToShop?.('Genetic')}
            className="mt-3 w-full h-10 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-sm px-4 rounded-xl transition-colors whitespace-nowrap cursor-pointer flex items-center justify-center gap-1.5"
          >
            <span className="truncate">{t('genetic.bloodTest', 'View Lab Panels')}</span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </button>
        </div>

        {/* Past Genetic Assessment History */}
        <div className={`${cardCls} overflow-hidden`}>
          <div className="flex items-center justify-between gap-2 p-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 shrink-0 rounded-xl bg-teal-50 dark:bg-teal-500/10 text-teal-700 dark:text-teal-300 flex items-center justify-center">
                <History className="h-5 w-5" />
              </div>
              <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white leading-snug min-w-0">
                {historyFilter === '365'
                  ? t('genetic.assessmentHistory365', 'Assessment History (1 Year)')
                  : historyFilter === '30'
                  ? t('genetic.assessmentHistory30', 'Assessment History (30 Days)')
                  : t('genetic.assessmentHistory', 'Assessment History (7 Days)')}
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
                <p className="text-xs text-slate-500 dark:text-slate-400">{t('genetic.noHistoryYet', 'No genetic assessments logged yet. Complete the questions above to save your score.')}</p>
              </div>
            ) : (
              history.map((h) => {
                const isElevated = h.value?.geneticLink === true || h.value?.riskLevel === 'high';
                return (
                  <div key={h.id || (h as any)._id} className="px-4 py-3 min-h-12 flex items-center gap-3">
                    <div className={`h-8 w-8 shrink-0 rounded-lg flex items-center justify-center ${isElevated ? 'bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-300' : 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'}`}>
                      <Dna className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                          {h.value?.summary || (isElevated ? 'Elevated Genetic Risk' : 'Standard Population Risk')}
                        </span>
                        {typeof h.value?.riskScore === 'number' && (
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 shrink-0 whitespace-nowrap">
                            {h.value.riskScore} pts
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 block">
                        {new Date(h.timestamp || (h as any).createdAt).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric', year: 'numeric' })} · {new Date(h.timestamp || (h as any).createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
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

      {/* Genetic Risk Advisor AI Modal (Gia) - Only opened on explicit button click */}
      <GeneticRiskAIChatModal
        isOpen={showGeneAIModal}
        onClose={() => setShowGeneAIModal(false)}
        onBookAppointment={onBookAppointment}
        onNavigateToShop={onNavigateToShop}
      />
    </div>
  );
};
