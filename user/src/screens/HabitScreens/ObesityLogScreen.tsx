import React, { useState, useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { ArrowLeft, Scale, Trash2, Calculator } from 'lucide-react';
import { ConsultationBanner } from '../../components/ConsultationBanner';
import { HabitsService, type HabitLog } from '../../services/habitsService';

interface ObesityLogScreenProps {
  onBack: () => void;
  onBookAppointment?: (reason: string) => void;
  initialFilter?: '7' | '30' | '365';
}

export const ObesityLogScreen: React.FC<ObesityLogScreenProps> = ({ onBack, onBookAppointment, initialFilter }) => {
  const { user, token, apiUrl } = useAuth();
  const { t, language } = useLanguage();
  const LOCALE_MAP: Record<string, string> = {
    en: 'en-US',
    ta: 'ta-IN',
    te: 'te-IN',
    kn: 'kn-IN',
    hi: 'hi-IN'
  };
  const activeLocale = LOCALE_MAP[language] || 'en-US';

  const [height, setHeight] = useState<string>(user?.height ? String(user.height) : '');
  const [weight, setWeight] = useState<string>(user?.weight ? String(user.weight) : '');
  const [difficultyLosing, setDifficultyLosing] = useState<boolean | null>(null);
  const [historyFilter, setHistoryFilter] = useState<'7' | '30' | '365'>(initialFilter || '7');
  const [history, setHistory] = useState<HabitLog[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (initialFilter) {
      setHistoryFilter(initialFilter);
    }
  }, [initialFilter]);

  useEffect(() => {
    if (user?.id) loadHistory(Number(historyFilter));
  }, [user, historyFilter]);

  const loadHistory = async (days: number = Number(historyFilter)) => {
    if (!user?.id) return;
    try {
      setLoadingHistory(true);
      const logs = await HabitsService.getRecentHabits(apiUrl, token, 'Obesity', days);
      setHistory(logs || []);
      if (logs && logs.length > 0) {
        const latest = logs[0];
        if (latest.value) {
          if (latest.value.height && !height) setHeight(String(latest.value.height));
          if (latest.value.weight && !weight) setWeight(String(latest.value.weight));
          if (latest.value.difficultyLosing !== undefined) setDifficultyLosing(latest.value.difficultyLosing);
        }
      }
    } catch (err) {
      console.error('Failed to load obesity history', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleDeleteLog = async (id: string) => {
    if (!token) return;
    try {
      await HabitsService.deleteHabit(apiUrl, token, id);
      await loadHistory();
    } catch (err) {
      console.error('Failed to delete obesity log', err);
    }
  };

  const handleSaveObesity = async (diff: boolean | null = difficultyLosing) => {
    if (!user?.id) return;
    const h = parseFloat(height);
    const w = parseFloat(weight);
    const calculatedBmi = (!isNaN(h) && !isNaN(w) && h > 0) ? (w / Math.pow(h / 100, 2)).toFixed(1) : null;
    if (!calculatedBmi) return;

    const bmiNum = parseFloat(calculatedBmi);
    const isRisk = bmiNum >= 25 || diff === true;
    setSaving(true);
    try {
      await HabitsService.logHabit(apiUrl, token, 'Obesity', {
        height: h,
        weight: w,
        bmi: calculatedBmi,
        difficultyLosing: diff,
        score: isRisk ? -1 : 0
      });
      await loadHistory();
    } catch (err) {
      console.error('Failed to save obesity habit', err);
    } finally {
      setSaving(false);
    }
  };

  const calculateBMI = () => {
    const h = parseFloat(height);
    const w = parseFloat(weight);
    if (!isNaN(h) && !isNaN(w) && h > 0) {
      return (w / Math.pow(h / 100, 2)).toFixed(1);
    }
    return null;
  };

  const bmi = calculateBMI();
  let bmiCategory = '';
  let catColor = '';
  
  if (bmi) {
    const val = parseFloat(bmi);
    if (val < 18.5) { bmiCategory = t('underweight'); catColor = 'text-sky-500'; }
    else if (val >= 18.5 && val <= 24.9) { bmiCategory = t('optimalBmi'); catColor = 'text-emerald-500'; }
    else if (val >= 25 && val <= 29.9) { bmiCategory = t('overweight'); catColor = 'text-amber-500'; }
    else { bmiCategory = t('obese'); catColor = 'text-rose-500'; }
  }

  return (
    <div className="pb-24 px-4 max-w-5xl mx-auto bg-slate-50 dark:bg-slate-950 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100 transition-colors duration-300">
      <div
        className="sticky top-0 z-20 -mx-4 mb-4 flex items-center gap-3 border-b border-slate-200/70 bg-white px-4 pb-3 dark:border-slate-800 dark:bg-slate-900 sub-page-internal-header"
        style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
      >
        <button
          onClick={onBack}
          aria-label={t('common.back', 'Back')}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold leading-tight text-slate-900 dark:text-slate-100">{t('obesity.obesityTracker', 'Obesity Tracker')}</h2>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">{t('obesity.damageBreadcrumb', 'Damage · Obesity')}</p>
        </div>
      </div>

      <div className="mb-4 flex items-start gap-3 rounded-2xl border border-blue-200/80 bg-blue-50/70 p-4 dark:border-blue-500/25 dark:bg-blue-500/10">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
          <Scale className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-blue-700 dark:text-blue-300">{t('obesity.knowYourBmi', 'Know your BMI')}</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {t('obesity.knowYourBmiDesc', 'Body Mass Index helps assess healthy weight range relative to height. Chronic obesity accelerates cellular ageing and raises cancer risk.')}
          </p>
        </div>
      </div>

      <div className="mb-4 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 rounded-xl shrink-0 items-center justify-center bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
            <Calculator className="h-5 w-5" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{t('obesity.bmiCalculator', 'BMI Calculator')}</h3>
        </div>
        
        <div className="mb-4 grid grid-cols-2 gap-3">
          <div className="min-w-0">
            <label className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">{t('obesity.heightCm', 'Height (cm)')}</label>
            <input
              type="number"
              step="any"
              placeholder="e.g. 165"
              value={height}
              onChange={(e) => setHeight(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:placeholder:text-slate-500 font-medium"
            />
          </div>
          <div className="min-w-0">
            <label className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">{t('obesity.weightKg', 'Weight (kg)')}</label>
            <input
              type="number"
              step="any"
              placeholder="e.g. 70"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:placeholder:text-slate-500 font-medium"
            />
          </div>
        </div>

        {bmi && (
          <div className="mb-4 rounded-xl border border-blue-200/80 bg-blue-50/70 p-4 text-center dark:border-blue-500/25 dark:bg-blue-500/10">
            <div className="text-xs font-medium text-blue-700 dark:text-blue-300">{t('obesity.yourBmi', 'Your BMI')}</div>
            <div className="mt-1 text-[28px] font-semibold leading-none tabular-nums text-slate-900 dark:text-slate-100">{bmi}</div>
            <div className={`text-sm font-semibold mt-1.5 ${catColor}`}>{bmiCategory}</div>
          </div>
        )}

        {bmi && (
          <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
            <p className="mb-3 text-sm font-medium text-slate-700 dark:text-slate-300">{t('obesity.difficultyLosingWeight', 'Do you face difficulty in losing weight despite effort?')}</p>
            <div className="grid grid-cols-2 gap-3">
              <button 
                onClick={() => {
                  setDifficultyLosing(true);
                  handleSaveObesity(true);
                }}
                disabled={saving}
                className={`h-11 min-w-0 truncate whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer ${difficultyLosing === true ? 'border-blue-500 bg-blue-500 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'}`}
              >
                {t('common.yes', 'Yes')}
              </button>
              <button 
                onClick={() => {
                  setDifficultyLosing(false);
                  handleSaveObesity(false);
                }}
                disabled={saving}
                className={`h-11 min-w-0 truncate whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer ${difficultyLosing === false ? 'border-blue-500 bg-blue-500 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'}`}
              >
                {t('common.no', 'No')}
              </button>
            </div>

            {difficultyLosing === true && (
              <ConsultationBanner
                sourceModule="Obesity"
                reason="Endocrinologist Consultation"
                triggerCondition="Has difficulty losing weight"
                riskLevel="High"
                recommendedSpecialty="Endocrinologist"
                title={t('recommendationTitle')}
                description={t('obesity.endocrinologistDesc', 'We suggest consulting an endocrinologist to rule out any hormonal imbalances.')}
                colorTheme="amber"
                onBookAppointment={onBookAppointment!}
              />
            )}

            {difficultyLosing === false && (
              <ConsultationBanner
                sourceModule="Obesity"
                reason="Endocrinologist Consultation"
                triggerCondition="Tracking weekly weight"
                riskLevel="Low"
                recommendedSpecialty="Endocrinologist"
                title={t('common.great', 'Great!')}
                description={t('obesity.weeklyWeightDesc', 'Please log your weekly weight in the app until your target weight is achieved. If a decrease is not happening over time, click below:')}
                colorTheme="emerald"
                onBookAppointment={onBookAppointment!}
              />
            )}
          </div>
        )}

        {bmi && (
          <div className="mt-4">
            <button
              onClick={() => handleSaveObesity(difficultyLosing)}
              disabled={saving}
              className="h-11 w-full whitespace-nowrap rounded-xl bg-primary font-semibold text-white transition-colors hover:bg-primary-dark disabled:opacity-50 cursor-pointer truncate px-4 text-sm"
            >
              {saving ? t('common.saving', 'Saving...') : t('obesity.saveLog', 'Save Weight & BMI Log')}
            </button>
          </div>
        )}
      </div>

      {/* Obesity History Section */}
      <div className="mb-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="min-w-0 truncate text-base font-semibold text-slate-900 dark:text-slate-100">
            {historyFilter === '365'
              ? t('obesity.recentHistory365', 'BMI History (1 Year)')
              : historyFilter === '30'
              ? t('obesity.recentHistory30', 'BMI History (30 Days)')
              : t('obesity.recentHistory', 'BMI History (7 Days)')}
          </h3>
          <div className="inline-flex shrink-0 rounded-full bg-slate-100 p-0.5 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setHistoryFilter('7')}
              className={`h-7 whitespace-nowrap rounded-full px-3 text-[11px] font-semibold transition-all cursor-pointer ${
                historyFilter === '7'
                  ? 'bg-white text-primary shadow-sm dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              7D
            </button>
            <button
              type="button"
              onClick={() => setHistoryFilter('30')}
              className={`h-7 whitespace-nowrap rounded-full px-3 text-[11px] font-semibold transition-all cursor-pointer ${
                historyFilter === '30'
                  ? 'bg-white text-primary shadow-sm dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              30D
            </button>
            <button
              type="button"
              onClick={() => setHistoryFilter('365')}
              className={`h-7 whitespace-nowrap rounded-full px-3 text-[11px] font-semibold transition-all cursor-pointer ${
                historyFilter === '365'
                  ? 'bg-white text-primary shadow-sm dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              1Y
            </button>
          </div>
        </div>
        {loadingHistory ? (
          <div className="rounded-2xl border border-slate-200/70 bg-white py-6 text-center dark:border-slate-800 dark:bg-slate-900">
            <div className="mx-auto mb-2 h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-primary" />
            <span className="text-xs text-slate-500 dark:text-slate-400">{t('common.loading', 'Loading history...')}</span>
          </div>
        ) : history.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/70 bg-white px-4 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            {t('obesity.noHistoryYet', 'No BMI logs yet. Calculate and save above!')}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {history.map((h) => {
              const val = h.value || {};
              const bmiVal = val.bmi ? parseFloat(val.bmi) : null;
              const isOverweight = (bmiVal !== null && bmiVal >= 25) || val.difficultyLosing === true;

              return (
                <div key={h.id || (h as any)._id} className="flex min-h-12 items-center gap-3 px-4 py-3">
                  <div className={isOverweight ? 'flex h-8 w-8 rounded-lg shrink-0 items-center justify-center bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400' : 'flex h-8 w-8 rounded-lg shrink-0 items-center justify-center bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'}>
                    <Scale className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-slate-800 dark:text-slate-200">
                      BMI: {val.bmi || 'Logged'} {val.weight ? `· ${val.weight} kg` : ''}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                      {new Date(h.timestamp || (h as any).createdAt).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric', year: 'numeric' })} · {new Date(h.timestamp || (h as any).createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  {isOverweight ? (
                    <span className="shrink-0 whitespace-nowrap rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                      Risk -1
                    </span>
                  ) : (
                    <span className="shrink-0 whitespace-nowrap rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                      Optimal
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteLog(h.id || (h as any)._id)}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/10 cursor-pointer"
                    title={t('common.delete', 'Delete')}
                    aria-label={t('common.delete', 'Delete')}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
