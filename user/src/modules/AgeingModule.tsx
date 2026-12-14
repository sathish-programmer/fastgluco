import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Eye, Smile, Bone, Heart, Brain, Activity, Hourglass, ListChecks, Check, AlertTriangle } from 'lucide-react';
import { Card, SectionTitle, ScoreBadge, TalkToDoctorCard, ConditionSaveButton, ConditionHistoryModal, pctColor } from './shared/ConditionUI';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { HabitsService, type HabitLog } from '../services/habitsService';

const AGE_GROUPS = ['30-40', '40-50', '50-60', '60-70'];

interface CategoryMeta {
  labelKey: string;
  defaultLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}

const CATEGORY_META: Record<string, CategoryMeta> = {
  eyes: { labelKey: 'protocols.eyes', defaultLabel: 'Eyes', icon: Eye, color: '#3B82F6' },
  dental: { labelKey: 'protocols.dental', defaultLabel: 'Dental', icon: Smile, color: '#F59E0B' },
  bone: { labelKey: 'protocols.bone', defaultLabel: 'Bone', icon: Bone, color: '#64748B' },
  cardiac: { labelKey: 'protocols.cardiac', defaultLabel: 'Cardiac', icon: Heart, color: '#F43F5E' },
  brain: { labelKey: 'protocols.brain', defaultLabel: 'Brain', icon: Brain, color: '#14B8A6' },
  metabolic: { labelKey: 'protocols.metabolic', defaultLabel: 'Metabolic', icon: Activity, color: '#10B981' }
};

const CATEGORY_ORDER = ['eyes', 'dental', 'bone', 'cardiac', 'brain', 'metabolic'];

const FOUNDATIONAL_FACTORS = [
  { id: 'found_exercise', labelKey: 'habits.exercisedToday', defaultLabel: 'Exercised today?' },
  { id: 'found_sleep', labelKey: 'habits.slept8Hours', defaultLabel: 'Slept 8 hours?' },
  { id: 'found_diet', labelKey: 'habits.balancedDiet', defaultLabel: 'Ate a balanced, whole-food diet today?' },
  { id: 'found_fasting', labelKey: 'habits.fastingWindow', defaultLabel: 'Kept to your fasting window?' },
  { id: 'found_antioxidants', labelKey: 'habits.antioxidantFoods', defaultLabel: 'Ate antioxidant-rich foods today?' },
  { id: 'found_stress', labelKey: 'habits.lowStressToday', defaultLabel: 'Low stress today?' }
];

const AGE_DATA: Record<string, Record<string, { riskKey: string; defaultRisk: string; factors: { id: string; labelKey: string; defaultLabel: string }[] }>> = {
  '30-40': {
    eyes: {
      riskKey: 'risk.e30', defaultRisk: 'Early digital eye strain; first signs of presbyopia in some.',
      factors: [
        { id: 'e30_2020', labelKey: 'factors.e30_2020', defaultLabel: '20-20-20 screen breaks' },
        { id: 'e30_outdoor', labelKey: 'factors.e30_outdoor', defaultLabel: '60+ min outdoor daylight' },
        { id: 'e30_diet', labelKey: 'factors.e30_diet', defaultLabel: 'Leafy greens / lutein-rich foods' }
      ]
    },
    dental: {
      riskKey: 'risk.d30', defaultRisk: 'Gum recession begins; enamel wear from stress grinding.',
      factors: [
        { id: 'd30_brush', labelKey: 'factors.d30_brush', defaultLabel: 'Brush 2x + floss daily' },
        { id: 'd30_sugar', labelKey: 'factors.d30_sugar', defaultLabel: 'Limit sugary / acidic drinks' },
        { id: 'd30_grind', labelKey: 'factors.d30_grind', defaultLabel: 'Address stress-grinding (mouthguard/relaxation)' }
      ]
    },
    bone: {
      riskKey: 'risk.b30', defaultRisk: 'Peak bone mass window closing — last chance to bank density.',
      factors: [
        { id: 'b30_resist', labelKey: 'factors.b30_resist', defaultLabel: 'Resistance training (2-3x/week)' },
        { id: 'b30_calcium', labelKey: 'factors.b30_calcium', defaultLabel: 'Calcium + vitamin D intake' },
        { id: 'b30_sun', labelKey: 'factors.b30_sun', defaultLabel: '10-15 min sun exposure' }
      ]
    },
    cardiac: {
      riskKey: 'risk.c30', defaultRisk: 'Subtle lipid and BP drift begins, often unnoticed.',
      factors: [
        { id: 'c30_cardio', labelKey: 'factors.c30_cardio', defaultLabel: '150 min/week moderate cardio' },
        { id: 'c30_sodium', labelKey: 'factors.c30_sodium', defaultLabel: 'Low-sodium, high-fibre meals' },
        { id: 'c30_sleep', labelKey: 'factors.c30_sleep', defaultLabel: '7-8 hrs sleep' }
      ]
    },
    brain: {
      riskKey: 'risk.n30', defaultRisk: 'Chronic stress and sleep debt start affecting focus and memory.',
      factors: [
        { id: 'n30_sleep', labelKey: 'factors.n30_sleep', defaultLabel: 'Consistent sleep schedule' },
        { id: 'n30_meditate', labelKey: 'factors.n30_meditate', defaultLabel: '10+ min mindfulness / meditation' },
        { id: 'n30_learn', labelKey: 'factors.n30_learn', defaultLabel: 'New-skill or learning activity' }
      ]
    },
    metabolic: {
      riskKey: 'risk.m30', defaultRisk: 'Insulin sensitivity starts its slow decline.',
      factors: [
        { id: 'm30_fast', labelKey: 'factors.m30_fast', defaultLabel: 'Adhere to fasting window' },
        { id: 'm30_carb', labelKey: 'factors.m30_carb', defaultLabel: 'Low-carb, whole-food meals' },
        { id: 'm30_steps', labelKey: 'factors.m30_steps', defaultLabel: '8000+ steps' }
      ]
    }
  },
  '40-50': {
    eyes: {
      riskKey: 'risk.e40', defaultRisk: 'Presbyopia sets in; early cataract risk begins.',
      factors: [
        { id: 'e40_uv', labelKey: 'factors.e40_uv', defaultLabel: 'UV-protective eyewear outdoors' },
        { id: 'e40_antiox', labelKey: 'factors.e40_antiox', defaultLabel: 'Antioxidant-rich diet (lutein/zeaxanthin)' },
        { id: 'e40_checkup', labelKey: 'factors.e40_checkup', defaultLabel: 'Annual eye check-up adherence' }
      ]
    },
    dental: {
      riskKey: 'risk.d40', defaultRisk: 'Periodontal disease risk rises; gum recession progresses.',
      factors: [
        { id: 'd40_deep', labelKey: 'factors.d40_deep', defaultLabel: 'Periodontal deep-clean / check-up' },
        { id: 'd40_tobacco', labelKey: 'factors.d40_tobacco', defaultLabel: 'Reduce tobacco / alcohol exposure' },
        { id: 'd40_floss', labelKey: 'factors.d40_floss', defaultLabel: 'Diligent brushing + flossing' }
      ]
    },
    bone: {
      riskKey: 'risk.b40', defaultRisk: 'Bone loss begins (accelerating post-menopause in women).',
      factors: [
        { id: 'b40_resist', labelKey: 'factors.b40_resist', defaultLabel: 'Resistance + impact training' },
        { id: 'b40_dexa', labelKey: 'factors.b40_dexa', defaultLabel: 'Baseline DEXA bone density scan' },
        { id: 'b40_vitd', labelKey: 'factors.b40_vitd', defaultLabel: 'Vit D3 + K2 supplementation' }
      ]
    },
    cardiac: {
      riskKey: 'risk.c40', defaultRisk: 'Atherosclerosis accelerates; CAC scoring becomes relevant.',
      factors: [
        { id: 'c40_cac', labelKey: 'factors.c40_cac', defaultLabel: 'CAC / lipid panel check' },
        { id: 'c40_zone2', labelKey: 'factors.c40_zone2', defaultLabel: 'Zone-2 aerobic cardio (3-4x/wk)' },
        { id: 'c40_bp', labelKey: 'factors.c40_bp', defaultLabel: 'Regular BP tracking' }
      ]
    },
    brain: {
      riskKey: 'risk.n40', defaultRisk: 'Early white-matter changes; metabolic brain risk rises.',
      factors: [
        { id: 'n40_ketones', labelKey: 'factors.n40_ketones', defaultLabel: 'Metabolic switching / fasting' },
        { id: 'n40_omega3', labelKey: 'factors.n40_omega3', defaultLabel: 'Omega-3 EPA/DHA intake' },
        { id: 'n40_sleep', labelKey: 'factors.n40_sleep', defaultLabel: 'Strict sleep hygiene (7-8 hrs)' }
      ]
    },
    metabolic: {
      riskKey: 'risk.m40', defaultRisk: 'Visceral adiposity and prediabetes risk increase.',
      factors: [
        { id: 'm40_fasting', labelKey: 'factors.m40_fasting', defaultLabel: '14-16 hr intermittent fasting' },
        { id: 'm40_cgm', labelKey: 'factors.m40_cgm', defaultLabel: 'Glycemic variability control' },
        { id: 'm40_muscle', labelKey: 'factors.m40_muscle', defaultLabel: 'Lean muscle preservation' }
      ]
    }
  },
  '50-60': {
    eyes: {
      riskKey: 'risk.e50', defaultRisk: 'Glaucoma, macular degeneration, and dry eye risk rise.',
      factors: [
        { id: 'e50_pressure', labelKey: 'factors.e50_pressure', defaultLabel: 'Intraocular pressure check' },
        { id: 'e50_omega3', labelKey: 'factors.e50_omega3', defaultLabel: 'Omega-3 for dry eye & retina' },
        { id: 'e50_screens', labelKey: 'factors.e50_screens', defaultLabel: 'Anti-glare / warm lighting' }
      ]
    },
    dental: {
      riskKey: 'risk.d50', defaultRisk: 'Dry mouth (xerostomia), root caries, tooth loss risk.',
      factors: [
        { id: 'd50_saliva', labelKey: 'factors.d50_saliva', defaultLabel: 'Hydration & saliva stimulants' },
        { id: 'd50_fluoride', labelKey: 'factors.d50_fluoride', defaultLabel: 'Remineralizing / fluoride care' },
        { id: 'd50_checkup', labelKey: 'factors.d50_checkup', defaultLabel: 'Twice-yearly dental scaling' }
      ]
    },
    bone: {
      riskKey: 'risk.b50', defaultRisk: 'Osteopenia/osteoporosis acceleration; fracture risk.',
      factors: [
        { id: 'b50_heavy', labelKey: 'factors.b50_heavy', defaultLabel: 'Heavy compound resistance work' },
        { id: 'b50_balance', labelKey: 'factors.b50_balance', defaultLabel: 'Balance / single-leg training' },
        { id: 'b50_protein', labelKey: 'factors.b50_protein', defaultLabel: '1.2-1.6g/kg daily protein' }
      ]
    },
    cardiac: {
      riskKey: 'risk.c50', defaultRisk: 'Hypertension prevalence reaches >50%; arterial stiffness.',
      factors: [
        { id: 'c50_arteries', labelKey: 'factors.c50_arteries', defaultLabel: 'Nitric oxide foods (beets/greens)' },
        { id: 'c50_sodium', labelKey: 'factors.c50_sodium', defaultLabel: 'Strict low-sodium adherence' },
        { id: 'c50_vo2', labelKey: 'factors.c50_vo2', defaultLabel: 'High-intensity interval / VO2 work' }
      ]
    },
    brain: {
      riskKey: 'risk.n50', defaultRisk: 'Synaptic plasticity slows; neuroinflammation increases.',
      factors: [
        { id: 'n50_exercise', labelKey: 'factors.n50_exercise', defaultLabel: 'BDNF-boosting aerobic exercise' },
        { id: 'n50_social', labelKey: 'factors.n50_social', defaultLabel: 'Social and intellectual engagement' },
        { id: 'n50_polyphenols', labelKey: 'factors.n50_polyphenols', defaultLabel: 'Polyphenol-rich nutrition' }
      ]
    },
    metabolic: {
      riskKey: 'risk.m50', defaultRisk: 'Sarcopenia and metabolic slowdown peak.',
      factors: [
        { id: 'm50_strength', labelKey: 'factors.m50_strength', defaultLabel: 'Progressive overload lifting' },
        { id: 'm50_fast', labelKey: 'factors.m50_fast', defaultLabel: 'Circadian aligned fasting' },
        { id: 'm50_postmeal', labelKey: 'factors.m50_postmeal', defaultLabel: '15-min post-meal walks' }
      ]
    }
  },
  '60-70': {
    eyes: {
      riskKey: 'risk.e60', defaultRisk: 'Cataracts very common; retinal thinning; AMD.',
      factors: [
        { id: 'e60_exam', labelKey: 'factors.e60_exam', defaultLabel: 'Comprehensive dilated eye exam' },
        { id: 'e60_sunglasses', labelKey: 'factors.e60_sunglasses', defaultLabel: 'Polarized UV sunglasses' },
        { id: 'e60_lighting', labelKey: 'factors.e60_lighting', defaultLabel: 'High-contrast reading lights' }
      ]
    },
    dental: {
      riskKey: 'risk.d60', defaultRisk: 'Tooth loss, bone resorption in jaw, oral cancer check.',
      factors: [
        { id: 'd60_cancer', labelKey: 'factors.d60_cancer', defaultLabel: 'Oral mucosal cancer screening' },
        { id: 'd60_implant', labelKey: 'factors.d60_implant', defaultLabel: 'Implant / denture care' },
        { id: 'd60_clean', labelKey: 'factors.d60_clean', defaultLabel: 'Soft-bristled gentle cleaning' }
      ]
    },
    bone: {
      riskKey: 'risk.b60', defaultRisk: 'Fall-related hip fracture risk rises sharply.',
      factors: [
        { id: 'b60_fall', labelKey: 'factors.b60_fall', defaultLabel: 'Tai Chi / balance fall prevention' },
        { id: 'b60_dexa', labelKey: 'factors.b60_dexa', defaultLabel: 'Regular DEXA tracking' },
        { id: 'b60_sun', labelKey: 'factors.b60_sun', defaultLabel: 'Daily outdoor sunlight' }
      ]
    },
    cardiac: {
      riskKey: 'risk.c60', defaultRisk: 'Congestive heart failure, arrhythmia, and valve wear.',
      factors: [
        { id: 'c60_ecg', labelKey: 'factors.c60_ecg', defaultLabel: 'Annual ECG / Echo review' },
        { id: 'c60_walk', labelKey: 'factors.c60_walk', defaultLabel: 'Daily brisk walking (30-45 min)' },
        { id: 'c60_hydration', labelKey: 'factors.c60_hydration', defaultLabel: 'Adequate clean hydration' }
      ]
    },
    brain: {
      riskKey: 'risk.n60', defaultRisk: 'Cognitive decline risk rises; memory consolidation.',
      factors: [
        { id: 'n60_cognitive', labelKey: 'factors.n60_cognitive', defaultLabel: 'Daily cognitive challenge / puzzles' },
        { id: 'n60_sleep', labelKey: 'factors.n60_sleep', defaultLabel: 'Deep sleep optimization (cool room)' },
        { id: 'n60_meds', labelKey: 'factors.n60_meds', defaultLabel: 'Review anticholinergic medications' }
      ]
    },
    metabolic: {
      riskKey: 'risk.m60', defaultRisk: 'Sarcopenic obesity and frailty risk.',
      factors: [
        { id: 'm60_protein', labelKey: 'factors.m60_protein', defaultLabel: 'High biological value protein 3x/day' },
        { id: 'm60_bands', labelKey: 'factors.m60_bands', defaultLabel: 'Resistance band work' },
        { id: 'm60_glucose', labelKey: 'factors.m60_glucose', defaultLabel: 'Avoid glucose rollercoasters' }
      ]
    }
  }
};

export const AgeingModule: React.FC = () => {
  const { t } = useLanguage();
  const { apiUrl, token, user } = useAuth();
  const [showDailyHistoryModal, setShowDailyHistoryModal] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [historyLogs, setHistoryLogs] = useState<HabitLog[]>([]);

  const [selectedAge, setSelectedAge] = useState<string>(() => {
    return localStorage.getItem('mito_ageing_selected_decade') || '40-50';
  });
  const [checkedFactors, setCheckedFactors] = useState<Record<string, boolean>>(() => {
    if (localStorage.getItem('mito_ageing_date') !== new Date().toDateString()) return {};
    try {
      return JSON.parse(localStorage.getItem('mito_ageing_factors') || '{}');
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
      const logs = await HabitsService.getRecentHabits(apiUrl, token, 'ageing', 365);
      setHistoryLogs(logs || []);
      if (logs && logs.length > 0) {
        // 1. Initial persistent decade selection (only if user has not set one locally)
        const localSavedDecade = localStorage.getItem('mito_ageing_selected_decade');
        if (!localSavedDecade) {
          for (const log of logs) {
            if (log.value?.selectedAge) {
              setSelectedAge(log.value.selectedAge);
              localStorage.setItem('mito_ageing_selected_decade', log.value.selectedAge);
              break;
            }
          }
        }

        // 2. Daily habits & factors ONLY from today's log
        const currentToday = new Date().toDateString();
        const todayLog = logs.find(l => new Date(l.timestamp || (l as any).createdAt).toDateString() === currentToday);
        if (todayLog?.value) {
          const val = todayLog.value;
          if (!localSavedDecade && val.selectedAge) {
            setSelectedAge(val.selectedAge);
            localStorage.setItem('mito_ageing_selected_decade', val.selectedAge);
          }
          if (val.checkedFactors) {
            setCheckedFactors(prev => ({ ...val.checkedFactors, ...prev }));
          }
          setLastSaved(new Date(todayLog.timestamp || (todayLog as any).createdAt));
        } else if (localStorage.getItem('mito_ageing_date') !== currentToday) {
          // Fresh day: reset checked factors
          setCheckedFactors({});
        }
      }
    } catch (e) {
      console.error('Failed to load ageing history from cloud', e);
    }
  }, [apiUrl, token]);

  useEffect(() => {
    if (user?.id && token) {
      loadHistory();
    }
  }, [user?.id, token, loadHistory]);

  const toggleFactor = (id: string) => {
    setCheckedFactors(prev => {
      const next = { ...prev, [id]: !prev[id] };
      const today = new Date().toDateString();
      localStorage.setItem('mito_ageing_date', today);
      localStorage.setItem('mito_ageing_factors', JSON.stringify(next));
      return next;
    });
  };

  const currentAgeData = AGE_DATA[selectedAge] || AGE_DATA['40-50'];

  const foundationalScore = useMemo(() => {
    const total = FOUNDATIONAL_FACTORS.length;
    const completed = FOUNDATIONAL_FACTORS.filter(f => checkedFactors[f.id]).length;
    return Math.round((completed / total) * 100);
  }, [checkedFactors]);

  const categoryScores = useMemo(() => {
    const res: Record<string, number> = {};
    CATEGORY_ORDER.forEach(cat => {
      const factors = currentAgeData[cat]?.factors || [];
      if (factors.length === 0) res[cat] = 0;
      else {
        const done = factors.filter(f => checkedFactors[f.id]).length;
        res[cat] = Math.round((done / factors.length) * 100);
      }
    });
    return res;
  }, [currentAgeData, checkedFactors]);

  const overallScore = useMemo(() => {
    const values = Object.values(categoryScores);
    if (values.length === 0) return foundationalScore;
    const avgCat = values.reduce((a, b) => a + b, 0) / values.length;
    return Math.round(foundationalScore * 0.4 + avgCat * 0.6);
  }, [foundationalScore, categoryScores]);

  const handleSave = async () => {
    if (!token) return;
    try {
      setIsSaving(true);
      const payload = {
        selectedAge,
        checkedFactors,
        foundationalScore,
        categoryScores,
        overallScore
      };
      await HabitsService.logHabit(apiUrl, token, 'ageing', payload);
      localStorage.setItem('mito_ageing_selected_decade', selectedAge);
      setLastSaved(new Date());
      await loadHistory();
    } catch (err) {
      console.error('Failed to save ageing log', err);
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
      console.error('Failed to delete ageing habit log', err);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-2xl p-4 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:shadow-none">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-300 flex items-center justify-center shrink-0">
            <Hourglass className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center rounded-full bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 text-[11px] font-medium px-2 py-0.5 mb-1">
              {t('protocols.longevityProtocol', 'Longevity Protocol')}
            </span>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100 leading-tight">{t('protocols.healthyAgeingTitle', 'Healthy Ageing & Longevity')}</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed max-w-xl">
              {t('protocols.healthyAgeingSubtitle', 'Decade-specific organ defense and foundational cellular longevity habits.')}
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-2xl border p-3.5 bg-emerald-50/70 border-emerald-200/80 dark:bg-emerald-500/10 dark:border-emerald-500/25">
          <div className="flex items-end justify-between gap-3">
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">{t('protocols.overallLongevityScore', 'Overall Longevity Score:')}</span>
            <span className="text-[28px] leading-none font-semibold text-slate-900 dark:text-slate-100">
              {overallScore}<span className="text-xs font-medium text-slate-500 dark:text-slate-400 ml-0.5">%</span>
            </span>
          </div>
          <div className="mt-3 h-2 rounded-full bg-white/80 dark:bg-slate-800 overflow-hidden">
            <div className="h-full rounded-full transition-all" style={{ width: `${overallScore}%`, backgroundColor: pctColor(overallScore) }} />
          </div>
        </div>
      </div>

      <div>
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-2">
          {t('protocols.selectDecade', 'Select Your Decade:')}
        </span>
        <div className="grid grid-cols-4 gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
          {AGE_GROUPS.map(age => (
            <button
              key={age}
              type="button"
              onClick={() => {
                setSelectedAge(age);
                localStorage.setItem('mito_ageing_selected_decade', age);
              }}
              className={`h-9 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer text-center ${
                selectedAge === age
                  ? 'bg-white dark:bg-slate-900 text-primary dark:text-blue-300 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              {age}
            </button>
          ))}
        </div>
      </div>

      <ConditionSaveButton
        onSave={handleSave}
        isSaving={isSaving}
        lastSaved={lastSaved}
        saveButtonText={t('protocols.saveAgeingEntry', "Save Today's Entry")}
        onViewHistory={() => setShowDailyHistoryModal(true)}
        historyCount={historyLogs.length}
        isLoggedToday={isLoggedToday}
      />

      <Card>
        <div className="flex items-center justify-between gap-3 mb-1">
          <SectionTitle icon={ListChecks}>{t('protocols.foundationalHabits', 'Foundational Longevity Habits')}</SectionTitle>
          <div className="mb-3 shrink-0"><ScoreBadge pct={foundationalScore} /></div>
        </div>
        <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mb-2">
          <div className="h-full rounded-full transition-all" style={{ width: `${foundationalScore}%`, backgroundColor: pctColor(foundationalScore) }} />
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {FOUNDATIONAL_FACTORS.map(factor => {
            const isDone = !!checkedFactors[factor.id];
            return (
              <button
                key={factor.id}
                type="button"
                onClick={() => toggleFactor(factor.id)}
                className="w-full min-h-12 py-2.5 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <span className={`text-sm font-medium leading-snug ${isDone ? 'text-slate-900 dark:text-slate-100' : 'text-slate-700 dark:text-slate-300'}`}>{t(factor.labelKey, factor.defaultLabel)}</span>
                <div className={`h-6 w-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                  isDone ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600'
                }`}>
                  {isDone && <Check className="h-4 w-4 stroke-[3]" />}
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      <div className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {t('protocols.decadeOrganDefense', { decade: selectedAge }, `${selectedAge} Decade Organ Defense Factors:`)}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t('protocols.decadeOrganDefenseCaption', 'Tap a habit to mark it done for today')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {CATEGORY_ORDER.map(catKey => {
            const meta = CATEGORY_META[catKey];
            const data = currentAgeData[catKey];
            if (!data) return null;
            const Icon = meta.icon;
            const score = categoryScores[catKey] || 0;

            return (
              <Card key={catKey} className="relative overflow-hidden">
                <div className="flex items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${meta.color}1A`, color: meta.color }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">{t(meta.labelKey, meta.defaultLabel)}</span>
                  </div>
                  <ScoreBadge pct={score} />
                </div>

                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mb-3">
                  <div className="h-full rounded-full transition-all" style={{ width: `${score}%`, backgroundColor: pctColor(score) }} />
                </div>

                <div className="flex items-start gap-2 rounded-xl border px-3 py-2.5 mb-1 bg-amber-50/70 border-amber-200/80 dark:bg-amber-500/10 dark:border-amber-500/25">
                  <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {t(data.riskKey, data.defaultRisk)}
                  </p>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.factors.map(f => {
                    const done = !!checkedFactors[f.id];
                    return (
                      <div
                        key={f.id}
                        onClick={() => toggleFactor(f.id)}
                        className="min-h-12 py-2.5 flex items-center justify-between gap-3 cursor-pointer transition-colors"
                      >
                        <span className={`text-sm leading-snug ${done ? 'font-medium text-slate-900 dark:text-slate-100' : 'text-slate-700 dark:text-slate-300'}`}>{t(f.labelKey, f.defaultLabel)}</span>
                        <div className={`h-6 w-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                          done ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600'
                        }`}>
                          {done && <Check className="h-4 w-4 stroke-[3]" />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      <TalkToDoctorCard
        specialty={t('specialty.geriatrician', 'Geriatrician / Preventive Physician')}
        note={t('doctor.geriatricianDesc', 'Schedule annual health span assessments, bone density DEXA scans, and metabolic blood panels with your physician.')}
      />

      <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 px-2 text-center leading-relaxed">
        {t('disclaimer.educationalTrackingNote', "Educational tracking, not a diagnosis. Screening intervals and thresholds should follow your clinician's guidance.")}
      </p>

      {/* Global Ageing History Modal */}
      <ConditionHistoryModal
        title={t('protocols.ageingHistoryTitle', 'Healthy Ageing & Longevity Tracking History')}
        isOpen={showDailyHistoryModal}
        onClose={() => setShowDailyHistoryModal(false)}
        logs={historyLogs}
        onDelete={handleDeleteHistoryLog}
        renderLogDetails={(val) => {
          if (!val) return null;
          return (
            <div className="space-y-1.5 mt-1 text-xs text-slate-600 dark:text-slate-300">
              <div className="flex flex-wrap items-center gap-1.5">
                {val.selectedAge && (
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300">
                    Decade: {val.selectedAge}
                  </span>
                )}
                {val.overallScore !== undefined && (
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                    Longevity Score: {val.overallScore}%
                  </span>
                )}
                {val.foundationalScore !== undefined && (
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                    Foundational: {val.foundationalScore}%
                  </span>
                )}
              </div>
              {val.checkedFactors && (
                <div className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                  Completed Habits: <b className="font-semibold text-slate-700 dark:text-slate-200">{Object.values(val.checkedFactors).filter(Boolean).length} factors completed</b>
                </div>
              )}
            </div>
          );
        }}
      />
    </div>
  );
};
