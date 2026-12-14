import React, { useState, useEffect } from 'react';
import { 
  ArrowLeft, 
  Utensils, 
  Salad, 
  Drumstick, 
  Wheat, 
  Check, 
  AlertTriangle, 
  Save, 
  ClipboardCheck, 
  Calculator, 
  Calendar, 
  ChevronRight, 
  Trash2,
  Info
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { HabitsService, type HabitLog } from '../../services/habitsService';

interface DietLogScreenProps {
  onBack: () => void;
  onNavigateToFoodLog?: () => void;
  initialFilter?: '7' | '30' | '365';
}

export const DietLogScreen: React.FC<DietLogScreenProps> = ({ 
  onBack, 
  onNavigateToFoodLog,
  initialFilter
}) => {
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

  const [ateBalancedDiet, setAteBalancedDiet] = useState<boolean | null>(null);
  const [ateJunkFood, setAteJunkFood] = useState<boolean | null>(null);
  const [notes, setNotes] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<'7' | '30' | '365'>(initialFilter || '7');
  const [history, setHistory] = useState<HabitLog[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  // Calculate live net score
  const balancedScore = ateBalancedDiet === true ? 1 : 0;
  const junkScore = ateJunkFood === true ? -1 : 0;
  const netScore = balancedScore + junkScore;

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

  const loadHistory = async (days: number = Number(historyFilter)) => {
    if (!user?.id || !token) return;
    try {
      setLoadingHistory(true);
      const logs = await HabitsService.getRecentHabits(apiUrl, token, 'Diet', days);
      setHistory(logs);

      // Pre-populate if already logged today
      const todayStr = new Date().toDateString();
      const todayLog = logs.find(h => new Date(h.timestamp || (h as any).createdAt).toDateString() === todayStr);
      if (todayLog && typeof todayLog.value === 'object') {
        if (todayLog.value.balancedDiet !== undefined) setAteBalancedDiet(todayLog.value.balancedDiet);
        if (todayLog.value.junkFood !== undefined) setAteJunkFood(todayLog.value.junkFood);
        if (todayLog.value.notes) setNotes(todayLog.value.notes);
      }
    } catch (err) {
      console.error('Failed to load diet habit history:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleSave = async () => {
    if (!user?.id || !token) return;
    if (ateBalancedDiet === null && ateJunkFood === null) {
      alert(t('diet.pleaseSelect', 'Please answer at least one question to log your diet check-in.'));
      return;
    }

    setLoading(true);
    try {
      await HabitsService.logHabit(apiUrl, token, 'Diet', {
        balancedDiet: ateBalancedDiet === true,
        junkFood: ateJunkFood === true,
        score: netScore,
        netScore: netScore,
        balancedScore,
        junkScore,
        notes: notes.trim()
      });

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
      await loadHistory();
    } catch (err) {
      console.error('Failed to log diet habit:', err);
      alert(t('diet.saveFailed', 'Could not save diet log. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t('common.confirmDelete', 'Are you sure you want to delete this log?'))) return;
    try {
      await HabitsService.deleteHabit(apiUrl, token, id);
      await loadHistory();
    } catch (err) {
      console.error('Failed to delete diet log:', err);
    }
  };

  return (
    <div
      className="pb-28 px-4 max-w-5xl mx-auto bg-slate-50 dark:bg-slate-950 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100 transition-colors duration-300"
    >
      {/* Internal Navigation Header */}
      <div
        className="sticky top-0 z-20 -mx-4 px-4 pb-3 mb-4 bg-white dark:bg-slate-900 border-b border-slate-200/70 dark:border-slate-800 flex items-center gap-3 sub-page-internal-header"
        style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
      >
        <button
          onClick={onBack}
          className="h-10 w-10 shrink-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          aria-label={t('common.back', 'Back')}
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50 leading-tight truncate">
            {t('habits.dietTracker', 'Balanced Diet & Nutrition')}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {t('habits.defenceDiet', 'Build Defence · Cellular Nutrition')}
          </p>
        </div>
      </div>

      {/* Visual Healthy Plate Showcase */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] rounded-2xl p-4 mb-4 overflow-hidden">
        <div className="flex items-start justify-between gap-2.5 mb-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 shrink-0 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Utensils className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-base leading-snug">
                {t('diet.plateProtocol', 'Healthy Eating Plate Protocol')}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {t('diet.cancerPreventionRule', 'Foundational Prevention Standard')}
              </p>
            </div>
          </div>
          <span className="shrink-0 text-[11px] font-medium px-2.5 py-0.5 rounded-full whitespace-nowrap bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
            50 · 25 · 25 Rule
          </span>
        </div>

        {/* Plate Image Illustration */}
        <div className="relative my-3 flex justify-center">
          <div className="relative rounded-xl overflow-hidden border border-slate-100 dark:border-slate-800 w-full max-w-sm flex items-center justify-center bg-white dark:bg-slate-900">
            <img
              src="/assets/balanced-diet-plate.jpg"
              alt="Balanced Diet Plate: 50% Vegetables, 25% Protein, 25% Carbs"
              className="w-full h-auto max-h-72 object-contain rounded-xl transition-transform duration-300"
              onError={(e) => {
                // Graceful fallback if image path isn't loaded
                (e.currentTarget as HTMLElement).style.display = 'none';
              }}
            />
          </div>
        </div>

        {/* Nutritional Breakdown Highlights */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-3">
          <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25">
            <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold text-sm mb-1">
              <Salad className="h-4 w-4" />
              <span>50% Vegetables & Greens</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">
              Broccoli, carrots, tomatoes, leafy greens, onions. Packed with polyphenols & protective fiber.
            </p>
          </div>

          <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25">
            <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-semibold text-sm mb-1">
              <Drumstick className="h-4 w-4" />
              <span>25% Clean Protein</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">
              Fish, eggs, lentils, tofu, almonds, clean dairy. Sourcing <strong className="font-semibold">0.8 to 1 gm per kg</strong> body weight.
            </p>
          </div>

          <div className="p-3 rounded-xl bg-orange-50/70 dark:bg-orange-500/10 border border-orange-200/80 dark:border-orange-500/25">
            <div className="flex items-center gap-1.5 text-orange-700 dark:text-orange-400 font-semibold text-sm mb-1">
              <Wheat className="h-4 w-4" />
              <span>25% Complex Carbs</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">
              Sweet potato, brown rice, whole oats, seeds. Clean sustained fuel without rapid glucose spikes.
            </p>
          </div>
        </div>

        {/* Clinical Definition Box */}
        <div className="mt-3 p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200/80 dark:border-blue-500/25 flex items-start gap-3">
          <Info className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-0.5">
              {t('diet.whatIsBalanced', 'What defines a Balanced Diet?')}
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              &ldquo;A balanced diet is an eating pattern that provides all essential nutrients by typically sourcing <strong className="font-semibold">45% to 65%</strong> of daily calories from carbohydrates, <strong className="font-semibold">10% to 35%</strong> from proteins <em>(0.8 to 1 gm per kg)</em>, and <strong className="font-semibold">20% to 35%</strong> from healthy fats.&rdquo;
            </p>
          </div>
        </div>
      </div>

      {/* Two-Question Check-in Questionnaire */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] rounded-2xl p-4 mb-4">
        <div className="flex items-center justify-between gap-2 mb-1">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 shrink-0 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <ClipboardCheck className="h-5 w-5" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
              {t('diet.dailyCheckin', "Today's Diet Assessment")}
            </h3>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
            {new Date().toLocaleDateString(activeLocale, { weekday: 'short', month: 'short', day: 'numeric' })}
          </span>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {/* Question 1: Balanced Diet */}
        <div className="py-4">
          <div className="flex items-start justify-between gap-2 mb-1">
            <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-100 leading-snug">
              1. {t('diet.qBalanced', 'Did you eat a balanced diet today?')}
            </h4>
            <span className="text-[11px] font-medium whitespace-nowrap px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 shrink-0">
              Score +1
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3 leading-relaxed">
            {t('diet.qBalancedDesc', 'Did your meals follow the healthy plate guideline with ~50% vegetables, 0.8–1g/kg protein, and healthy complex carbs?')}
          </p>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setAteBalancedDiet(true)}
              className={`h-10 px-3 rounded-full font-semibold text-sm whitespace-nowrap flex items-center justify-center gap-1.5 transition-all border ${
                ateBalancedDiet === true
                  ? 'bg-emerald-500 text-white border-emerald-500'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-300'
              }`}
            >
              <Check className={`h-4 w-4 shrink-0 ${ateBalancedDiet === true ? 'text-white' : 'text-emerald-500'}`} />
              <span className="truncate">{t('common.yes', 'Yes')} (+1)</span>
            </button>

            <button
              type="button"
              onClick={() => setAteBalancedDiet(false)}
              className={`h-10 px-3 rounded-full font-semibold text-sm whitespace-nowrap flex items-center justify-center gap-1.5 transition-all border ${
                ateBalancedDiet === false
                  ? 'bg-slate-700 text-white border-slate-700 dark:bg-slate-600 dark:border-slate-600'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-slate-300'
              }`}
            >
              <span className="truncate">{t('common.no', 'No')} (0)</span>
            </button>
          </div>
        </div>

        {/* Question 2: Junk Food */}
        <div className="py-4">
          <div className="flex items-start justify-between gap-2 mb-2">
            <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-100 leading-snug">
              2. {t('diet.qJunk', 'Did you eat junk food today?')}
            </h4>
            <span className="text-[11px] font-medium whitespace-nowrap px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300 shrink-0">
              Score -1
            </span>
          </div>
          <div className="mb-3 p-3 bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 rounded-xl flex items-start gap-2.5">
            <Info className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
              <strong className="font-semibold text-amber-950 dark:text-amber-100">{t('diet.junkFoodInfoTitle', 'Important Definition:')}</strong>{' '}
              {t('diet.qJunkDesc', 'Junk food is not just pizza and burger, but also ultra-processed foods with long shelf lives, packaged snacks, instant noodles, chemical preservatives, refined sugars, deep-fried foods, and sugary sodas.')}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setAteJunkFood(true)}
              className={`h-10 px-3 rounded-full font-semibold text-sm whitespace-nowrap flex items-center justify-center gap-1.5 transition-all border ${
                ateJunkFood === true
                  ? 'bg-rose-500 text-white border-rose-500'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-rose-300'
              }`}
            >
              <AlertTriangle className={`h-4 w-4 shrink-0 ${ateJunkFood === true ? 'text-white' : 'text-rose-500'}`} />
              <span className="truncate">{t('common.yes', 'Yes')} (-1)</span>
            </button>

            <button
              type="button"
              onClick={() => setAteJunkFood(false)}
              className={`h-10 px-3 rounded-full font-semibold text-sm whitespace-nowrap flex items-center justify-center gap-1.5 transition-all border ${
                ateJunkFood === false
                  ? 'bg-emerald-500 text-white border-emerald-500'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-300'
              }`}
            >
              <Check className={`h-4 w-4 shrink-0 ${ateJunkFood === false ? 'text-white' : 'text-emerald-500'}`} />
              <span className="truncate">{t('diet.cleanNoJunk', 'No (Clean 0)')}</span>
            </button>
          </div>
        </div>

        {/* Optional Notes */}
        <div className="py-4">
          <label className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-1.5">
            {t('common.optionalNotes', 'Optional meal notes (what you ate today)')}
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('diet.notesPlaceholder', 'e.g. Steamed veggies, grilled fish, brown rice...')}
            className="w-full h-11 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 text-sm text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-primary focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-500/20"
          />
        </div>
        </div>

        {/* Live Net Score Display */}
        {(ateBalancedDiet !== null || ateJunkFood !== null) && (
          <div className={`p-3.5 rounded-xl mb-3 border transition-all ${
            netScore > 0
              ? 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200/80 dark:border-emerald-500/25 text-emerald-900 dark:text-emerald-100'
              : netScore < 0
                ? 'bg-rose-50/70 dark:bg-rose-500/10 border-rose-200/80 dark:border-rose-500/25 text-rose-900 dark:text-rose-100'
                : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
          }`}>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-xs font-medium opacity-80 block">
                  {t('diet.netScoreEffect', 'Net Tug-of-War Score Impact')}
                </span>
                <p className="text-sm font-semibold mt-0.5 leading-snug">
                  {netScore > 0
                    ? t('diet.scorePositive', 'Cellular Repair Force boosted! (+1 Point)')
                    : netScore < 0
                      ? t('diet.scoreNegative', 'Cellular Stress / Damage penalty applied (-1 Point)')
                      : t('diet.scoreNeutral', 'Neutral Score (0 points applied to Cellular Balance)')}
                </p>
              </div>
              <div className={`text-2xl font-semibold tabular-nums shrink-0 ${
                netScore > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : netScore < 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-700 dark:text-slate-200'
              }`}>
                {netScore > 0 ? `+${netScore}` : netScore}
              </div>
            </div>
          </div>
        )}

        {/* Save CTA */}
        <button
          type="button"
          onClick={handleSave}
          disabled={loading || (ateBalancedDiet === null && ateJunkFood === null)}
          className="w-full h-11 px-4 rounded-xl font-semibold text-sm whitespace-nowrap text-white bg-primary hover:bg-primary-dark active:scale-[0.99] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {loading ? (
            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
          ) : saveSuccess ? (
            <>
              <Check className="h-5 w-5 shrink-0" />
              <span className="truncate">{t('common.savedSuccessfully', 'Logged to Cellular Dashboard!')}</span>
            </>
          ) : (
            <>
              <Save className="h-4 w-4 shrink-0" />
              <span className="truncate">{t('diet.saveDietScore', "Save Today's Diet Score")}</span>
            </>
          )}
        </button>
      </div>

      {/* Bridge to Cancer Treatment Food Log (Carb / Fat / Protein Calculator) */}
      {onNavigateToFoodLog && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] rounded-2xl p-4 mb-4">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 shrink-0 rounded-xl bg-orange-50 dark:bg-orange-500/15 text-orange-600 dark:text-orange-400 flex items-center justify-center">
              <Calculator className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h4 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                {t('diet.fullFoodModule', 'Open Detailed Food & Nutrition Log')}
              </h4>
              <span className="text-xs font-medium text-orange-700 dark:text-orange-300 block mt-0.5">
                {t('diet.needExactMacros', 'Want exact Carb, Fat & Protein calculation?')}
              </span>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-1">
                {t('diet.fullFoodDesc', 'Feed what you ate item by item or snap a meal picture to calculate exact grams of carbohydrates, healthy fats, fiber, and protein.')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onNavigateToFoodLog}
            className="mt-3 w-full h-10 px-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm whitespace-nowrap flex items-center justify-center gap-1.5 transition-all"
          >
            <span className="truncate">{t('diet.openFoodLog', 'Open Log')}</span>
            <ChevronRight className="h-4 w-4 shrink-0" />
          </button>
        </div>
      )}

      {/* 7-Day History */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] rounded-2xl p-4">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 shrink-0 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center">
              <Calendar className="h-5 w-5" />
            </div>
            <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
            {historyFilter === '365'
              ? t('diet.recentDietHistory365', 'Past 1 Year Diet Check-ins')
              : historyFilter === '30'
              ? t('diet.recentDietHistory30', 'Past 30 Days Diet Check-ins')
              : t('diet.recentDietHistory', 'Past 7 Days Diet Check-ins')}
            </h3>
          </div>
          <div className="flex items-center shrink-0 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
            <button
              type="button"
              onClick={() => setHistoryFilter('7')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                historyFilter === '7'
                  ? 'bg-white dark:bg-slate-700 text-primary dark:text-blue-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
              }`}
            >
              7D
            </button>
            <button
              type="button"
              onClick={() => setHistoryFilter('30')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                historyFilter === '30'
                  ? 'bg-white dark:bg-slate-700 text-primary dark:text-blue-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
              }`}
            >
              30D
            </button>
            <button
              type="button"
              onClick={() => setHistoryFilter('365')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                historyFilter === '365'
                  ? 'bg-white dark:bg-slate-700 text-primary dark:text-blue-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
              }`}
            >
              1Y
            </button>
          </div>
        </div>

        {loadingHistory ? (
          <div className="text-center py-6">
            <div className="w-5 h-5 border-2 border-slate-200 border-t-primary rounded-full animate-spin mx-auto mb-2"></div>
            <span className="text-xs text-slate-500 dark:text-slate-400">{t('common.loading', 'Loading history...')}</span>
          </div>
        ) : history.length === 0 ? (
          <div className="text-center py-6 text-slate-500 dark:text-slate-400 text-xs">
            {t('diet.noHistoryYet', 'No diet check-ins logged yet. Complete today\'s assessment above!')}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {history.map((h) => {
              const val = h.value || {};
              const isBalanced = val.balancedDiet === true;
              const isJunk = val.junkFood === true;
              const score = val.netScore !== undefined ? val.netScore : (val.score || 0);

              return (
                <div
                  key={h.id || (h as any)._id}
                  className="min-h-[56px] py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-9 h-9 shrink-0 rounded-xl flex items-center justify-center font-semibold text-xs ${
                      score > 0
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : score < 0
                          ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                          : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}>
                      {score > 0 ? `+${score}` : score}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                          {new Date(h.timestamp || (h as any).createdAt).toLocaleDateString(activeLocale, { weekday: 'short', month: 'short', day: 'numeric' })} · {new Date(h.timestamp || (h as any).createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        {isBalanced && (
                          <span className="text-[11px] font-medium whitespace-nowrap px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                            Balanced
                          </span>
                        )}
                        {isJunk && (
                          <span className="text-[11px] font-medium whitespace-nowrap px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300">
                            Junk Food
                          </span>
                        )}
                        {!isBalanced && !isJunk && (
                          <span className="text-[11px] font-medium whitespace-nowrap px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            Neutral
                          </span>
                        )}
                      </div>
                      {val.notes && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                          &ldquo;{val.notes}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDelete(h.id || (h as any)._id)}
                    className="h-9 w-9 shrink-0 flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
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
