import React, { useState, useEffect } from 'react';
import { ArrowLeft, Check, X, Info, ChevronDown, ChevronUp, Trash2, ChevronRight, Calendar, ShieldCheck, Apple, Leaf, FlaskConical, Pill } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { HabitsService, type HabitLog } from '../../services/habitsService';
import { BooksShowcaseSection } from '../../components/BooksShowcaseSection';

interface AntioxidantLogScreenProps {
  onBack: () => void;
  onViewShop?: () => void;
  onNavigateToDiagnostics?: () => void;
  onNavigateToShopCategory?: (category: string, subcategory?: string) => void;
  onBookAppointment?: (reason: string) => void;
  initialFilter?: '7' | '30' | '365';
}

const ANTIOXIDANT_FOODS = [
  { antioxidant: 'Vitamin C', source: 'Orange', serving: '1 medium' },
  { antioxidant: 'Vitamin C', source: 'Guava', serving: '1 medium' },
  { antioxidant: 'Vitamin C', source: 'Kiwi', serving: '2 fruits' },
  { antioxidant: 'Vitamin C', source: 'Amla (Indian gooseberry)', serving: '1–2 fruits' },
  { antioxidant: 'Vitamin C', source: 'Bell pepper', serving: '½ cup' },
  { antioxidant: 'Vitamin E', source: 'Almonds', serving: '30 g (~23 almonds)' },
  { antioxidant: 'Vitamin E', source: 'Sunflower seeds', serving: '30 g' },
  { antioxidant: 'Vitamin E', source: 'Avocado', serving: '½ fruit' },
  { antioxidant: 'Beta-carotene', source: 'Carrot', serving: '1 medium' },
  { antioxidant: 'Beta-carotene', source: 'Sweet potato', serving: '1 medium' },
  { antioxidant: 'Beta-carotene', source: 'Pumpkin', serving: '1 cup cooked' },
  { antioxidant: 'Beta-carotene', source: 'Spinach', serving: '1 cup cooked' },
  { antioxidant: 'Lycopene', source: 'Tomato', serving: '2 medium' },
  { antioxidant: 'Lycopene', source: 'Watermelon', serving: '2 cups' },
  { antioxidant: 'Lutein & Zeaxanthin', source: 'Kale', serving: '1 cup cooked' },
  { antioxidant: 'Lutein & Zeaxanthin', source: 'Spinach', serving: '1 cup cooked' },
  { antioxidant: 'Anthocyanins', source: 'Blueberries', serving: '1 cup' },
  { antioxidant: 'Anthocyanins', source: 'Blackberries', serving: '1 cup' },
  { antioxidant: 'Anthocyanins', source: 'Jamun', serving: '1 cup' },
  { antioxidant: 'Polyphenols', source: 'Green tea', serving: '2 cups' },
  { antioxidant: 'Polyphenols', source: 'Black tea', serving: '2 cups' },
  { antioxidant: 'Polyphenols', source: 'Cocoa (≥70%)', serving: '20–30 g' },
  { antioxidant: 'Polyphenols', source: 'Coffee', serving: '1–2 cups' },
  { antioxidant: 'Curcumin', source: 'Turmeric', serving: '½–1 tsp/day (with black pepper)' },
  { antioxidant: 'Resveratrol', source: 'Red grapes', serving: '1 cup' },
  { antioxidant: 'Quercetin', source: 'Onion', serving: '½ onion' },
  { antioxidant: 'Quercetin', source: 'Apple', serving: '1 medium' },
  { antioxidant: 'Sulforaphane', source: 'Broccoli sprouts', serving: '½ cup' },
  { antioxidant: 'Sulforaphane', source: 'Broccoli', serving: '1 cup' },
  { antioxidant: 'Organosulfur', source: 'Garlic', serving: '1–2 cloves' },
  { antioxidant: 'Organosulfur', source: 'Onion', serving: '½ onion' },
  { antioxidant: 'Selenium', source: 'Brazil nuts', serving: '1–2 nuts (avoid excess)' },
  { antioxidant: 'Omega-3 (anti-inflammatory)', source: 'Flaxseed', serving: '1 tablespoon' },
  { antioxidant: 'Omega-3', source: 'Chia seeds', serving: '1 tablespoon' },
  { antioxidant: 'Omega-3', source: 'Walnuts', serving: '30 g' },
];

// Group by antioxidant for nicer display
const grouped = ANTIOXIDANT_FOODS.reduce<Record<string, { source: string; serving: string }[]>>((acc, row) => {
  if (!acc[row.antioxidant]) acc[row.antioxidant] = [];
  acc[row.antioxidant].push({ source: row.source, serving: row.serving });
  return acc;
}, {});

const antioxidantColors: Record<string, string> = {
  'Vitamin C': 'bg-orange-50 text-orange-700 border-orange-100 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/25',
  'Vitamin E': 'bg-amber-50 text-amber-700 border-amber-100 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/25',
  'Beta-carotene': 'bg-yellow-50 text-yellow-700 border-yellow-100 dark:bg-yellow-500/15 dark:text-yellow-300 dark:border-yellow-500/25',
  'Lycopene': 'bg-red-50 text-red-700 border-red-100 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/25',
  'Lutein & Zeaxanthin': 'bg-lime-50 text-lime-700 border-lime-100 dark:bg-lime-500/15 dark:text-lime-300 dark:border-lime-500/25',
  'Anthocyanins': 'bg-blue-50 text-blue-700 border-blue-100 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/25',
  'Polyphenols': 'bg-emerald-50 text-emerald-700 border-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25',
  'Curcumin': 'bg-yellow-50 text-yellow-800 border-yellow-200 dark:bg-yellow-500/15 dark:text-yellow-300 dark:border-yellow-500/25',
  'Resveratrol': 'bg-rose-50 text-rose-700 border-rose-100 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/25',
  'Quercetin': 'bg-green-50 text-green-700 border-green-100 dark:bg-green-500/15 dark:text-green-300 dark:border-green-500/25',
  'Sulforaphane': 'bg-teal-50 text-teal-700 border-teal-100 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/25',
  'Organosulfur': 'bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  'Selenium': 'bg-cyan-50 text-cyan-700 border-cyan-100 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border-cyan-500/25',
  'Omega-3 (anti-inflammatory)': 'bg-sky-50 text-sky-700 border-sky-100 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/25',
  'Omega-3': 'bg-sky-50 text-sky-700 border-sky-100 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/25',
};

export const AntioxidantLogScreen: React.FC<AntioxidantLogScreenProps> = ({
  onBack,
  onViewShop,
  onNavigateToDiagnostics: _onNavigateToDiagnostics,
  onNavigateToShopCategory,
  onBookAppointment,
  initialFilter = '7'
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
  const [answer, setAnswer] = useState<'yes' | 'no' | null>(null);
  const [showVitaminModal, setShowVitaminModal] = useState<boolean>(false);
  const [history, setHistory] = useState<HabitLog[]>([]);
  const [historyFilter, setHistoryFilter] = useState<'7' | '30' | '365'>(initialFilter || '7');
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [loading, setLoading] = useState(false);
  const [showFoodTable, setShowFoodTable] = useState(false);

  useEffect(() => {
    if (initialFilter) {
      setHistoryFilter(initialFilter);
    }
  }, [initialFilter]);

  useEffect(() => {
    if (user?.id) loadHistory(Number(historyFilter));
  }, [user, historyFilter]);

  const loadHistory = async (days = Number(historyFilter)) => {
    if (!user?.id) return;
    try {
      setLoadingHistory(true);
      const logs = await HabitsService.getRecentHabits(apiUrl, token, 'Antioxidants', days);
      setHistory(logs);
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
      await loadHistory();
    } catch (err) {
      console.error('Failed to delete habit', err);
    }
  };

  const handleLog = async () => {
    if (!user?.id || answer === null) return;
    setLoading(true);
    try {
      await HabitsService.logHabit(apiUrl, token, 'Antioxidants', { consumed: answer === 'yes' });
      setAnswer(null);
      await loadHistory();
    } catch (err) {
      console.error('Failed to log antioxidants', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="pb-24 px-4 max-w-5xl mx-auto bg-slate-50 dark:bg-slate-950 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100"
    >

      {/* Header */}
      <div
        className="sticky top-0 z-20 -mx-4 px-4 pb-3 mb-4 bg-white dark:bg-slate-900 border-b border-slate-200/70 dark:border-slate-800 flex items-center gap-3 sub-page-internal-header"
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
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50 leading-tight truncate">{t('dailyAntioxidantLog', 'Daily Antioxidant Log')}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{t('antioxidantsHeader', 'Repair · Antioxidants')}</p>
        </div>
      </div>

      {/* Context Card */}
      <div className="bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 rounded-2xl p-4 mb-3">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-semibold text-emerald-900 dark:text-emerald-200 text-[15px] mb-0.5">{t('whyAntioxidantsMatter', 'Why antioxidants matter')}</h3>
            <p className="text-xs text-emerald-800/80 dark:text-emerald-300/90 leading-relaxed">
              {t('antioxidantsDesc', 'Antioxidants neutralise free radicals that damage DNA and accelerate ageing. Daily intake through food or supplements helps your cells repair and defend against chronic disease.')}
            </p>
          </div>
        </div>
      </div>

      {/* Summary Tiles */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="rounded-2xl p-3.5 bg-emerald-50/70 border border-emerald-200/80 dark:bg-emerald-500/10 dark:border-emerald-500/25">
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">{t('consumedAntioxidants', 'Consumed antioxidants')}</p>
          <p className="text-2xl font-semibold text-slate-900 dark:text-slate-50 mt-1">
            {history.filter(h => h.value?.consumed === true).length}
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 ml-1">/ {history.length}</span>
          </p>
        </div>
        <div className="rounded-2xl p-3.5 bg-rose-50/70 border border-rose-200/80 dark:bg-rose-500/10 dark:border-rose-500/25">
          <p className="text-xs font-medium text-rose-700 dark:text-rose-300">{t('notConsumed', 'Not consumed')}</p>
          <p className="text-2xl font-semibold text-slate-900 dark:text-slate-50 mt-1">
            {history.filter(h => h.value?.consumed !== true).length}
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 ml-1">/ {history.length}</span>
          </p>
        </div>
      </div>

      {/* Main Question Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] rounded-2xl p-4 mb-4">

        <div className="flex items-start gap-3 mb-3">
          <div className="h-10 w-10 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Apple className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">{t('antioxidantsLogToday', 'Log today')}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t('antioxidantsLogCaption', 'Food or supplements both count')}</p>
          </div>
        </div>

        {/* Question with underlined antioxidant-rich food + info icon */}
        <p className="text-sm font-medium text-slate-700 dark:text-slate-200 leading-relaxed mb-4">
          {t('doYouConsume', 'Do you consume')}{' '}
          <button
            onClick={() => setShowFoodTable(v => !v)}
            className="inline-flex items-center gap-0.5 text-emerald-700 dark:text-emerald-400 underline underline-offset-2 decoration-dashed font-semibold hover:text-emerald-800 transition-colors"
          >
            {t('antioxidantRichFoods', 'antioxidant-rich foods')}
            <Info className="h-3.5 w-3.5 ml-0.5 text-emerald-500" />
          </button>
          {' '}{t('orTakeSupplements', 'or take antioxidant supplements')}{' '}
          {onViewShop ? (
            <button
              onClick={onViewShop}
              className="text-primary dark:text-blue-400 font-semibold hover:underline transition-all"
            >
              {t('tablets', '[TABLETS]')}
            </button>
          ) : (
            <span className="text-slate-400 font-medium">{t('tablets', '[TABLETS]')}</span>
          )}
          {' '}{t('toSupportRepair', "to support your body's repair mechanisms")}{' '}
          <span className="font-semibold text-slate-900 dark:text-slate-50">{t('everyday', 'EVERYDAY?')}</span>
        </p>

        {/* Collapsible Food Table */}
        {showFoodTable && (
          <div className="mb-4 rounded-xl border border-slate-200/70 dark:border-slate-800 overflow-hidden">
            {/* Table Header */}
            <div className="bg-emerald-50/70 dark:bg-emerald-500/10 px-3 py-2.5 flex items-center justify-between border-b border-emerald-200/80 dark:border-emerald-500/25">
              <div className="flex items-center gap-2">
                <Leaf className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">{t('antioxidantFoodSources', 'Antioxidant Food Sources')}</span>
              </div>
              <button
                onClick={() => setShowFoodTable(false)}
                aria-label={t('common.close', 'Close')}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 transition-colors"
              >
                <ChevronUp className="h-4 w-4" />
              </button>
            </div>

            {/* Column Headers */}
            <div className="grid grid-cols-3 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{t('antioxidant', 'Antioxidant')}</span>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{t('foodSource', 'Food Source')}</span>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 text-right">{t('oneServing', 'One Serving')}</span>
            </div>

            {/* Grouped Rows */}
            <div className="max-h-72 overflow-y-auto bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
              {Object.entries(grouped).map(([antioxidant, items]) => (
                items.map((item, idx) => (
                  <div
                    key={`${antioxidant}-${idx}`}
                    className="grid grid-cols-3 gap-2 px-3 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    {idx === 0 ? (
                      <span className={`inline-flex items-center self-start mt-0.5 text-[11px] font-medium px-2 py-0.5 rounded-full border w-fit ${antioxidantColors[antioxidant] || 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'}`}>
                        {antioxidant}
                      </span>
                    ) : (
                      <span />
                    )}
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-200 self-center">{item.source}</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 text-right self-center">{item.serving}</span>
                  </div>
                ))
              ))}
            </div>
          </div>
        )}

        {/* Show table toggle if hidden */}
        {!showFoodTable && (
          <button
            onClick={() => setShowFoodTable(true)}
            className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-4 hover:text-emerald-800 transition-colors"
          >
            <ChevronDown className="h-4 w-4" />
            {t('viewAntioxidantFoodSources', 'View antioxidant-rich food sources')}
          </button>
        )}

        {/* Yes / No Buttons */}
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setAnswer('yes')}
            className={`h-11 px-3 rounded-full font-semibold text-sm whitespace-nowrap transition-all border flex items-center justify-center gap-1.5 ${answer === 'yes'
                ? 'bg-emerald-500 border-emerald-500 text-white'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-emerald-300 hover:text-emerald-600'
              }`}
          >
            <Check className="h-4 w-4 shrink-0" />
            <span className="truncate">{t('yesIDid', 'Yes, I did')}</span>
          </button>
          <button
            onClick={() => setAnswer('no')}
            className={`h-11 px-3 rounded-full font-semibold text-sm whitespace-nowrap transition-all border flex items-center justify-center gap-1.5 ${answer === 'no'
                ? 'bg-rose-500 border-rose-500 text-white'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-rose-300 hover:text-rose-500'
              }`}
          >
            <X className="h-4 w-4 shrink-0" />
            <span className="truncate">{t('notToday', 'Not today')}</span>
          </button>
        </div>

        {/* Log Button */}
        {answer !== null && (
          <button
            onClick={handleLog}
            disabled={loading}
            className="w-full mt-3 h-11 px-4 rounded-xl font-semibold text-sm whitespace-nowrap text-white transition-all disabled:opacity-50 bg-primary hover:bg-primary-dark"
          >
            <span className="block truncate">{loading ? t('common.loading', 'Saving…') : `${t('common.save', 'Save')} — ${answer === 'yes' ? t('consumedAntioxidants', 'Consumed antioxidants') : t('notConsumed', 'Not consumed')}`}</span>
          </button>
        )}
      </div>

      {/* History */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] rounded-2xl p-4">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Calendar className="h-5 w-5" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              {historyFilter === '365' ? t('oneYearTrend', '1-Year Trend') : historyFilter === '30' ? t('thirtyDayTrend', '30-Day Trend') : t('sevenDayTrend', '7-Day Trend')}
            </h3>
          </div>
          <div className="inline-flex shrink-0 rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
            <button
              onClick={() => setHistoryFilter('7')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-all cursor-pointer ${
                historyFilter === '7'
                  ? 'bg-white dark:bg-slate-700 text-primary dark:text-blue-400 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
              }`}
            >
              7D
            </button>
            <button
              onClick={() => setHistoryFilter('30')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-all cursor-pointer ${
                historyFilter === '30'
                  ? 'bg-white dark:bg-slate-700 text-primary dark:text-blue-400 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
              }`}
            >
              30D
            </button>
            <button
              onClick={() => setHistoryFilter('365')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-all cursor-pointer ${
                historyFilter === '365'
                  ? 'bg-white dark:bg-slate-700 text-primary dark:text-blue-400 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
              }`}
            >
              1Y
            </button>
          </div>
        </div>
        {loadingHistory ? (
          <div className="text-center py-8">
            <div className="w-6 h-6 border-2 border-slate-200 border-t-primary rounded-full animate-spin mx-auto mb-3" />
          </div>
        ) : history.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-xs text-slate-500 dark:text-slate-400">{t('noDaysLogged', 'No days logged yet. Start your streak today!')}</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {history.map((h) => {
              const consumed = h.value?.consumed === true;
              return (
                <div key={h.id || (h as any)._id} className="min-h-[56px] py-2.5 flex justify-between items-center gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${consumed ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : 'bg-rose-50 dark:bg-rose-500/15 text-rose-500 dark:text-rose-400'}`}>
                      {consumed ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100 block truncate">
                        {consumed ? t('consumedAntioxidants', 'Consumed antioxidants') : t('notConsumed', 'Not consumed')}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 block">
                        {new Date(h.timestamp || (h as any).createdAt).toLocaleDateString(activeLocale, { weekday: 'short', month: 'short', day: 'numeric' })} · {new Date(h.timestamp || (h as any).createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => handleDelete(h.id || (h as any)._id)}
                    aria-label={t('common.delete', 'Delete')}
                    className="h-9 w-9 shrink-0 flex items-center justify-center hover:bg-rose-50 dark:hover:bg-rose-950/30 text-slate-400 hover:text-rose-500 rounded-lg transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
      {/* Check Vitamin Levels (Accredited Lab Advisory) */}
      <div className="mt-4">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2 px-1">
          {t('wantToCheckActualLevels', 'Want to check your actual levels?')}
        </p>
        <button
          onClick={() => setShowVitaminModal(true)}
          className="w-full rounded-2xl p-4 flex items-center justify-between gap-3 text-left bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60 active:scale-[0.99] cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-cyan-50 dark:bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
              <FlaskConical className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">{t('checkVitaminLevels', 'Check Vitamin Levels')}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t('checkAccreditedLabSummary', 'Check in any accredited lab and book a consult with our experts')}
              </p>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 text-slate-400 shrink-0" />
        </button>
      </div>

      {/* Accredited Lab & Consult Modal */}
      {showVitaminModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-5 shadow-xl relative">
            <button
              onClick={() => setShowVitaminModal(false)}
              aria-label={t('common.close', 'Close')}
              className="absolute top-3 right-3 h-9 w-9 flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-3 mb-4 pr-8">
              <div className="h-10 w-10 rounded-xl bg-cyan-50 dark:bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
                <FlaskConical className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {t('checkVitaminLevels', 'Check Vitamin Levels')}
                </h3>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {t('diagnosticGuidance', 'Diagnostic Guidance')}
                </span>
              </div>
            </div>

            <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-100 dark:border-slate-800 mb-5">
              <p className="font-semibold text-slate-800 dark:text-slate-100 text-sm">
                {t('accreditedLabTitle', 'Check in any accredited lab of your choice')}
              </p>
              <p className="text-slate-600 dark:text-slate-300">
                {t('accreditedLabExplain', 'As we are not linking to any lab at this point, you can get your Vitamin D, B12, or antioxidant panel checked at any NABL or certified diagnostic laboratory convenient to you.')}
              </p>
              <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-700/80">
                <p className="font-medium text-slate-700 dark:text-slate-200">
                  {t('accreditedLabConsultPrompt', 'Once you receive your lab reports, book a consultation with our medical specialists and clinical dietitians to review your levels and guide your nutritional plan.')}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              {onBookAppointment && (
                <button
                  onClick={() => {
                    setShowVitaminModal(false);
                    onBookAppointment('Vitamin & Nutrition Consultation');
                  }}
                  className="w-full h-11 px-4 bg-primary hover:bg-primary-dark active:scale-[0.99] text-white font-semibold text-sm whitespace-nowrap rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Calendar className="h-4 w-4 shrink-0" />
                  <span className="truncate">{t('bookExpertConsult', 'Book a Consult with Our Experts')}</span>
                </button>
              )}
              <button
                onClick={() => setShowVitaminModal(false)}
                className="w-full h-11 px-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-sm rounded-xl transition-all cursor-pointer"
              >
                {t('common.close', 'Close')}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Books Column: Elderly Memory, Women Health & Natural Antioxidant Food */}
      <div className="mt-4">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2 px-1">
          {t('recommendedBooksTitle', 'Evidence-Based Literature · Books Column')}
        </p>
        <BooksShowcaseSection
          onNavigateToShop={(cat, sub) => {
            if (onNavigateToShopCategory) {
              onNavigateToShopCategory(cat, sub);
            } else if (onViewShop) {
              onViewShop();
            }
          }}
          title="Books & Collections"
          subtitle="1. Books for elderly memory · 2. Books for women health · 3. Books on natural antioxidant food"
        />
      </div>

      {/* Shop for Supplements */}
      {onViewShop && (
        <div className="mt-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2 px-1">{t('cantGetEnoughFromFood', "Can't get enough from food?")}</p>
          <button
            onClick={onViewShop}
            className="w-full rounded-2xl p-4 flex items-center justify-between gap-3 text-left bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Pill className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">{t('shopAntioxidantSupplements', 'Shop Antioxidant Supplements')}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t('vitaminCECurcumin', 'Vitamin C, E, Curcumin, Omega-3 & more')}</p>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 text-slate-400 shrink-0" />
          </button>
        </div>
      )}
    </div>
  );
};
