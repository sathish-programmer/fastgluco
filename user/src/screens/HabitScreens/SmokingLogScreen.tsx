import React, { useState, useEffect } from 'react';
import { ArrowLeft, Cigarette, Flame, CheckCircle2, ShieldAlert, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { HabitsService, type HabitLog } from '../../services/habitsService';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip } from 'recharts';
import { ConsultationBanner } from '../../components/ConsultationBanner';
import { AiBannerQuickNudge } from '../../components/AiBannerQuickNudge';

interface SmokingLogScreenProps {
  onBack: () => void;
  onBookAppointment?: (reason: string) => void;
  onOpenAiCheckin?: () => void;
  initialFilter?: '7' | '30' | '365';
}

export const SmokingLogScreen: React.FC<SmokingLogScreenProps> = ({ onBack, onBookAppointment, onOpenAiCheckin, initialFilter }) => {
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

  const [count, setCount] = useState<number>(0); // Cigarettes / Bidis
  const [chewingCount, setChewingCount] = useState<number>(0); // Chewing tobacco / Gutkha / Khaini
  const [historyFilter, setHistoryFilter] = useState<'7' | '30' | '365'>(initialFilter || '7');
  const [history, setHistory] = useState<HabitLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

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
      const logs = await HabitsService.getRecentHabits(apiUrl, token, 'Smoking', days);
      const sorted = logs.reverse(); // for chart
      setHistory(sorted);

      // Populate today's current counts if already logged
      const todayStr = new Date().toDateString();
      const todayLog = logs.find(h => new Date(h.timestamp || (h as any).createdAt).toDateString() === todayStr);
      if (todayLog?.value) {
        const val = todayLog.value;
        if (val.cigarettesCount !== undefined) {
          setCount(val.cigarettesCount);
        } else if (typeof val.count === 'number' && val.chewingCount === undefined) {
          setCount(val.count);
        }
        if (val.chewingCount !== undefined) {
          setChewingCount(val.chewingCount);
        }
      }
    } catch (err) {
      console.error('Failed to load smoking history', err);
    }
  };

  const handleDeleteLog = async (id: string) => {
    if (!token) return;
    try {
      await HabitsService.deleteHabit(apiUrl, token, id);
      await loadHistory();
    } catch (err) {
      console.error('Failed to delete smoking log', err);
    }
  };

  const handleLog = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const totalTobacco = count + chewingCount;
      await HabitsService.logHabit(apiUrl, token, 'Smoking', {
        count: totalTobacco,
        cigarettesCount: count,
        chewingCount: chewingCount,
        totalExposure: totalTobacco,
        option: totalTobacco === 0 
          ? 'No (Clean Day)' 
          : `Smoked: ${count} sticks, Chewed: ${chewingCount} pouches`
      });
      await loadHistory();
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (err) {
      console.error('Failed to log smoking / chewing tobacco', err);
    } finally {
      setLoading(false);
    }
  };

  const get14DayChartData = () => {
    const daysMap: { [dateStr: string]: { total: number; sticks: number; chewing: number } } = {};
    const now = new Date();
    
    history.forEach(h => {
      const dStr = new Date(h.timestamp).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' });
      const val = h.value || {};
      const sticks = val.cigarettesCount ?? (val.chewingCount === undefined ? (val.count ?? 0) : 0);
      const chewing = val.chewingCount ?? 0;
      const total = val.count ?? (sticks + chewing);
      if (!daysMap[dStr]) {
        daysMap[dStr] = { total, sticks, chewing };
      } else {
        daysMap[dStr].total += total;
        daysMap[dStr].sticks += sticks;
        daysMap[dStr].chewing += chewing;
      }
    });

    const result = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const label = d.toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' });
      const data = daysMap[label] || { total: 0, sticks: 0, chewing: 0 };
      result.push({
        date: label,
        total: data.total,
        sticks: data.sticks,
        chewing: data.chewing
      });
    }
    return result;
  };

  const chartData = get14DayChartData();
  const totalExposure14Days = history.reduce((sum, h) => sum + (h.value?.count ?? ((h.value?.cigarettesCount ?? 0) + (h.value?.chewingCount ?? 0))), 0);
  const avgExposurePerDay = history.length > 0 ? (totalExposure14Days / history.length).toFixed(1) : '0';
  const tobaccoFreeDays = history.filter(h => {
    const total = h.value?.count ?? ((h.value?.cigarettesCount ?? 0) + (h.value?.chewingCount ?? 0));
    return total === 0;
  }).length;

  const totalToday = count + chewingCount;

  return (
    <div className="pb-24 px-4 max-w-5xl mx-auto bg-slate-50 dark:bg-slate-950 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100 transition-colors duration-300">
      {/* Header */}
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
          <h2 className="truncate text-base font-semibold leading-tight text-slate-900 dark:text-slate-100">{t('habits.smokingAndTobacco', 'Smoking & Chewing Tobacco')}</h2>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">{t('habits.tobaccoHeader', 'Damage · Tobacco Exposure')}</p>
        </div>
      </div>

      {/* AI Assistant Quick Banner */}
      <AiBannerQuickNudge onOpenAiCheckin={onOpenAiCheckin} />

      {/* Clinical Advisory Card */}
      <div className="my-4 rounded-2xl border border-rose-200/80 bg-rose-50/70 p-4 dark:border-rose-500/25 dark:bg-rose-500/10">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="mb-0.5 text-sm font-semibold text-rose-700 dark:text-rose-300">{t('habits.tobaccoAdvisoryTitle', 'Combustible & Smokeless Tobacco Risks')}</h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {t('habits.tobaccoAdvisoryDesc', 'Both smoking (cigarettes, bidis) and chewing tobacco (gutkha, khaini, paan masala with zarda) release potent carcinogenic nitrosamines (NNK, NNN), accelerating cellular DNA mutations and driving oral & respiratory malignancies.')}
            </p>
          </div>
        </div>
      </div>

      {/* Main Logging Card */}
      <div className="mb-4 space-y-5 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:border-slate-800 dark:bg-slate-900">
        
        {/* Section 1: Cigarettes & Bidis Smoked */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 rounded-xl shrink-0 items-center justify-center bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
                <Cigarette className="h-5 w-5" />
              </div>
              <span className="text-sm font-semibold leading-snug text-slate-900 dark:text-slate-100">{t('habits.cigarettesSmoked', '1. Cigarettes / Bidis Smoked')}</span>
            </div>
            <div className="flex shrink-0 items-baseline gap-1 rounded-xl border border-rose-200/80 bg-rose-50/70 px-3 py-1 dark:border-rose-500/25 dark:bg-rose-500/10">
              <span className="text-2xl font-semibold tabular-nums text-rose-600 dark:text-rose-400">{count}</span>
              <span className="text-xs text-rose-700 dark:text-rose-300">{t('habits.sticks', 'sticks')}</span>
            </div>
          </div>

          <div className="relative py-1">
            <input 
              type="range" 
              min="0" 
              max="40" 
              value={count} 
              onChange={(e) => setCount(parseInt(e.target.value) || 0)}
              className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full appearance-none cursor-pointer accent-rose-500 outline-none"
              style={{
                background: `linear-gradient(to right, #F43F5E 0%, #F43F5E ${(count / 40) * 100}%, #F1F5F9 ${(count / 40) * 100}%, #F1F5F9 100%)`
              }}
            />
          </div>

          {/* Quick Presets */}
          <div className="grid grid-cols-6 gap-1.5">
            {[0, 1, 3, 5, 10, 20].map(val => (
              <button
                key={val}
                type="button"
                onClick={() => setCount(val)}
                className={`h-8 min-w-0 truncate whitespace-nowrap rounded-full border px-1 text-[11px] font-medium transition-colors ${count === val ? 'border-rose-500 bg-rose-500 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'}`}
              >
                {val === 0 ? t('habits.cleanPreset', '0 (Clean)') : val}
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800" />

        {/* Section 2: Tobacco Chewed (Gutkha / Khaini / Paan) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 rounded-xl shrink-0 items-center justify-center bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400">
                <Flame className="h-5 w-5" />
              </div>
              <span className="text-sm font-semibold leading-snug text-slate-900 dark:text-slate-100">{t('habits.tobaccoChewed', '2. Tobacco Chewed (Gutkha / Khaini / Paan)')}</span>
            </div>
            <div className="flex shrink-0 items-baseline gap-1 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3 py-1 dark:border-amber-500/25 dark:bg-amber-500/10">
              <span className="text-2xl font-semibold tabular-nums text-amber-600 dark:text-amber-400">{chewingCount}</span>
              <span className="text-xs text-amber-700 dark:text-amber-300">{t('habits.pouches', 'pouches')}</span>
            </div>
          </div>

          <div className="relative py-1">
            <input 
              type="range" 
              min="0" 
              max="20" 
              value={chewingCount} 
              onChange={(e) => setChewingCount(parseInt(e.target.value) || 0)}
              className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full appearance-none cursor-pointer accent-amber-500 outline-none"
              style={{
                background: `linear-gradient(to right, #D97706 0%, #D97706 ${(chewingCount / 20) * 100}%, #F1F5F9 ${(chewingCount / 20) * 100}%, #F1F5F9 100%)`
              }}
            />
          </div>

          {/* Quick Presets */}
          <div className="grid grid-cols-6 gap-1.5">
            {[0, 1, 2, 4, 8, 12].map(val => (
              <button
                key={val}
                type="button"
                onClick={() => setChewingCount(val)}
                className={`h-8 min-w-0 truncate whitespace-nowrap rounded-full border px-1 text-[11px] font-medium transition-colors ${chewingCount === val ? 'border-amber-500 bg-amber-500 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'}`}
              >
                {val === 0 ? t('habits.cleanPreset', '0 (Clean)') : val}
              </button>
            ))}
          </div>
        </div>

        {/* Combined Daily Status */}
        <div className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${totalToday === 0 ? 'border-emerald-200/80 bg-emerald-50/70 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300' : 'border-rose-200/80 bg-rose-50/70 text-rose-800 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-300'}`}>
          <div className="flex min-w-0 items-center gap-2.5">
            {totalToday === 0 ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <ShieldAlert className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0" />
            )}
            <div className="min-w-0">
              <p className="text-sm font-semibold">
                {totalToday === 0 ? t('habits.smokeFreeDay', 'Smoke & Tobacco-Free Clean Day') : t('habits.totalTobaccoExposures', { count: totalToday }, `Total Tobacco Exposures: ${totalToday}`)}
              </p>
              <p className="text-xs opacity-80">
                {totalToday === 0 ? t('habits.scoreNoDamage', 'Score: 0 (No damage added)') : t('habits.scoreDamageAdded', 'Score: -1 (Damage flag added)')}
              </p>
            </div>
          </div>
          <span className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${totalToday === 0 ? 'bg-white text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-white text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'}`}>
            {totalToday === 0 ? t('habits.pts0', '0 pts') : t('habits.ptsMinus1', '-1 pt')}
          </span>
        </div>

        <button 
          onClick={handleLog}
          disabled={loading}
          className="flex h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-primary font-semibold text-white transition-colors hover:bg-primary-dark disabled:opacity-50 cursor-pointer"
        >
          {loading ? t('habits.saving', 'Saving...') : saveSuccess ? (
            <>
              <CheckCircle2 className="h-4 w-4" />
              {t('habits.loggedSuccessfully', 'Logged Successfully!')}
            </>
          ) : t('habits.logTobaccoHabitsToday', 'Log Tobacco Habits Today')}
        </button>
      </div>

      {/* 14-Day Trend Section */}
      <div className="mb-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {historyFilter === '365' ? t('habits.oneYearTrendTapering', '1-Year Tapering Trend') : historyFilter === '30' ? t('habits.thirtyDayTrendTapering', '30-Day Tapering Trend') : t('habits.sevenDayTrendTapering', '7-Day Tapering Trend')}
            </h3>
          </div>

          <div className="flex items-center gap-2">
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
            {tobaccoFreeDays > 0 && (
              <span className="whitespace-nowrap rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300">
                {t('habits.tobaccoFreeDaysCount', { count: tobaccoFreeDays }, `${tobaccoFreeDays} Tobacco-Free Days`)}
              </span>
            )}
          </div>
        </div>

        {/* Quick Stats Grid */}
        <div className="mb-4 grid grid-cols-3 gap-2">
          <div className="min-w-0 rounded-2xl border border-rose-200/80 bg-rose-50/70 p-3 dark:border-rose-500/25 dark:bg-rose-500/10">
            <span className="block truncate text-xs font-medium text-rose-700 dark:text-rose-300">{t('habits.totalLogged', 'Total Logged')}</span>
            <span className="mt-0.5 block truncate text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">{totalExposure14Days} <span className="text-xs font-normal text-slate-500 dark:text-slate-400">{t('habits.totalWord', 'total')}</span></span>
          </div>
          <div className="min-w-0 rounded-2xl border border-blue-200/80 bg-blue-50/70 p-3 dark:border-blue-500/25 dark:bg-blue-500/10">
            <span className="block truncate text-xs font-medium text-blue-700 dark:text-blue-300">{t('habits.dailyAvg', 'Daily Avg')}</span>
            <span className="mt-0.5 block truncate text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">{avgExposurePerDay} <span className="text-xs font-normal text-slate-500 dark:text-slate-400">/day</span></span>
          </div>
          <div className="min-w-0 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-3 dark:border-emerald-500/25 dark:bg-emerald-500/10">
            <span className="block truncate text-xs font-medium text-emerald-700 dark:text-emerald-300">{t('habits.daysTracked', 'Days Tracked')}</span>
            <span className="mt-0.5 block truncate text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">{history.length} <span className="text-xs font-normal text-slate-500 dark:text-slate-400">/14</span></span>
          </div>
        </div>

        {/* Modern Trend Chart Box */}
        <div className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:border-slate-800 dark:bg-slate-900">
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" opacity={0.6} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: '#94A3B8', fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={15}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#94A3B8', fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-slate-900 text-white p-2.5 rounded-xl text-xs shadow-lg border border-slate-800 font-sans space-y-1">
                          <p className="text-[11px] font-medium text-slate-400">{data.date}</p>
                          <p className="font-semibold text-rose-300">{data.total} {t('habits.totalExposuresWord', 'Total Exposures')}</p>
                          <div className="text-[11px] text-slate-300 flex gap-2">
                            <span>{t('habits.smokedLabel', 'Smoked')}: {data.sticks}</span>
                            <span>•</span>
                            <span>{t('habits.chewedLabel', 'Chewed')}: {data.chewing}</span>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  stroke="#F43F5E"
                  strokeWidth={2}
                  fillOpacity={0.12}
                  fill="#F43F5E"
                  dot={{ r: 4, fill: '#F43F5E', stroke: '#FFFFFF', strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: '#F43F5E', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* History List */}
        {history.length > 0 && (
          <div className="mt-4">
            <h3 className="mb-3 text-base font-semibold text-slate-900 dark:text-slate-100">
              {t('habits.recentLogs', 'Recent Logs')}
            </h3>
            <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              {history.map((h) => {
                const val = h.value || {};
                const sticks = val.cigarettesCount ?? (val.chewingCount === undefined ? (val.count ?? 0) : 0);
                const chewing = val.chewingCount ?? 0;
                const total = val.count ?? (sticks + chewing);
                const isClean = total === 0;

                return (
                  <div key={h.id || (h as any)._id} className="flex min-h-12 items-center gap-3 px-4 py-3">
                    <div className={isClean ? 'flex h-8 w-8 rounded-lg shrink-0 items-center justify-center bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400' : 'flex h-8 w-8 rounded-lg shrink-0 items-center justify-center bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400'}>
                      {isClean ? <CheckCircle2 className="h-4 w-4" /> : <Cigarette className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-800 dark:text-slate-200">
                        {isClean ? t('habits.zeroTobaccoClean', '0 tobacco (Clean day)') : `${sticks} smoked · ${chewing} chewed`}
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                        {new Date(h.timestamp || (h as any).createdAt).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' })} · {new Date(h.timestamp || (h as any).createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {isClean ? null : (
                        <span className="whitespace-nowrap rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                          Risk -1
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
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {history.some(h => (h.value?.count > 0 || (h.value?.cigarettesCount ?? 0) > 0 || (h.value?.chewingCount ?? 0) > 0)) && (
        <ConsultationBanner
          sourceModule="Smoking"
          reason="Smoking & Tobacco Cessation Consultation"
          triggerCondition="Logged active tobacco consumption (smoking / chewing)"
          riskLevel="High"
          recommendedSpecialty="Preventive Oncologist / De-addiction Specialist"
          title={t('tobaccoCessationSupport')}
          description="Tobacco in any form (smoking or chewing) significantly accelerates cellular oncogenesis. We offer specialized clinical support and tapering protocols to help you quit."
          colorTheme="rose"
          onBookAppointment={onBookAppointment!}
        />
      )}
    </div>
  );
};

