import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Flame, Check, ChevronRight, X, Trophy, Shield, Clock } from 'lucide-react';
import { triggerHaptic } from '../utils/hapticHelper';
import { useLanguage } from '../context/LanguageContext';

/** Local calendar day (YYYY-MM-DD). toISOString() is UTC, which put early-morning IST logs on the previous day. */
const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

interface HabitStreakBadgeProps {
  habits: any[];
}

export const HabitStreakBadge: React.FC<HabitStreakBadgeProps> = ({ habits }) => {
  const { t } = useLanguage();
  const [showModal, setShowModal] = useState(false);

  // Collect unique logged dates (YYYY-MM-DD)
  const loggedDates = useMemo(() => {
    const dates = new Set<string>();
    if (habits && habits.length > 0) {
      habits.forEach(h => {
        const ts = h.timestamp || h.createdAt;
        if (ts) {
          const d = dayKey(new Date(ts));
          dates.add(d);
        }
      });
    }
    return dates;
  }, [habits]);

  // Calculate consecutive streak
  const streak = useMemo(() => {
    if (loggedDates.size === 0) return 0;

    const now = new Date();
    let currentStreak = 0;

    const todayStr = dayKey(now);
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = dayKey(yesterday);

    let checkDate = new Date(now);
    if (!loggedDates.has(todayStr)) {
      if (loggedDates.has(yesterdayStr)) {
        checkDate = yesterday;
      } else {
        return 0;
      }
    }

    while (true) {
      const dateStr = dayKey(checkDate);
      if (loggedDates.has(dateStr)) {
        currentStreak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }

    return currentStreak;
  }, [loggedDates]);

  // Calculate current week days (Mon -> Sun)
  const weekDays = useMemo(() => {
    const now = new Date();
    const currentDayOfWeek = (now.getDay() + 6) % 7; // 0 = Mon, 6 = Sun
    const monday = new Date(now);
    monday.setDate(now.getDate() - currentDayOfWeek);

    const days = [];
    const dayLabels = [
      t('streak.day_mon', 'M'),
      t('streak.day_tue', 'T'),
      t('streak.day_wed', 'W'),
      t('streak.day_thu', 'T'),
      t('streak.day_fri', 'F'),
      t('streak.day_sat', 'S'),
      t('streak.day_sun', 'S')
    ];
    const fullDayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const dateStr = dayKey(d);
      const isToday = i === currentDayOfWeek;
      const isPast = i < currentDayOfWeek;
      const isLogged = loggedDates.has(dateStr);

      days.push({
        key: dateStr,
        label: dayLabels[i],
        fullLabel: fullDayLabels[i],
        dayNum: d.getDate(),
        isToday,
        isPast,
        isLogged
      });
    }

    return days;
  }, [loggedDates]);

  const isTodayLogged = useMemo(() => {
    return loggedDates.has(dayKey(new Date()));
  }, [loggedDates]);

  // Longest run of consecutive logged days, and days logged this month
  const { bestStreak, monthCount } = useMemo(() => {
    const sorted = Array.from(loggedDates).sort();
    let best = 0;
    let run = 0;
    let prev: Date | null = null;
    sorted.forEach((k) => {
      const [y, m, dd] = k.split('-').map(Number);
      const cur = new Date(y, m - 1, dd);
      run = prev && Math.round((cur.getTime() - prev.getTime()) / 86400000) === 1 ? run + 1 : 1;
      best = Math.max(best, run);
      prev = cur;
    });
    const monthPrefix = dayKey(new Date()).slice(0, 7);
    return { bestStreak: Math.max(best, streak), monthCount: sorted.filter((k) => k.startsWith(monthPrefix)).length };
  }, [loggedDates, streak]);

  // Time left until local midnight, for the "streak at risk" state
  const timeLeftLabel = useMemo(() => {
    const now = new Date();
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    const mins = Math.max(0, Math.round((midnight.getTime() - now.getTime()) / 60000));
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  }, [showModal]);

  const handleOpenModal = () => {
    triggerHaptic('light');
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
  };

  // Next milestone calculation
  const nextMilestone = streak < 3 ? 3 : streak < 7 ? 7 : streak < 14 ? 14 : streak < 30 ? 30 : streak + 10;
  const daysToNext = nextMilestone - streak;

  return (
    <>
      {/* Modern High-End Streak Pill */}
      <button
        type="button"
        onClick={handleOpenModal}
        className="group relative flex items-center gap-2 px-2.5 py-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md hover:border-orange-300 dark:hover:border-orange-500/40 transition-all cursor-pointer active:scale-95 text-left"
        title={t('streak.viewStreakTitle', 'View consistency streak details')}
      >
        {/* Glowing Fiery Icon */}
        <div className="relative flex items-center justify-center shrink-0">
          <div
            className={`relative w-7 h-7 rounded-xl flex items-center justify-center transition-transform group-hover:scale-105 ${
              streak > 0
                ? 'bg-orange-500 text-white'
                : 'bg-orange-50 dark:bg-orange-500/10 text-orange-400 dark:text-orange-300'
            }`}
          >
            {streak > 0 ? (
              <Flame className="w-4 h-4 text-white fill-white" />
            ) : (
              <Flame className="w-4 h-4" />
            )}
          </div>
        </div>

        {/* Counter & 7-Day Mini Dots */}
        <div className="flex flex-col min-w-0 pr-0.5">
          <div className="flex items-center gap-1 leading-none">
            <span className="text-sm font-bold text-slate-900 dark:text-white">
              {streak}
            </span>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {streak === 1 ? t('streak.day', 'Day') : t('streak.days', 'Days')}
            </span>
            {isTodayLogged && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 ring-2 ring-emerald-500/30 ml-0.5 shrink-0" title={t('streak.loggedToday', 'Logged today')} />
            )}
          </div>

          {/* 7-Day Micro Strip */}
          <div className="flex items-center gap-1 mt-1">
            {weekDays.map(day => (
              <span
                key={day.key}
                className={`w-1 h-1 rounded-full transition-all ${
                  day.isLogged
                    ? 'bg-orange-500 scale-125'
                    : day.isToday
                      ? 'bg-orange-400/50 ring-1 ring-orange-500 animate-pulse'
                      : 'bg-slate-200 dark:bg-slate-700'
                }`}
              />
            ))}
          </div>
        </div>

        <ChevronRight className="w-3 h-3 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200 group-hover:translate-x-0.5 transition-all shrink-0 ml-0.5" />
      </button>

      {/* Streak sheet */}
      {showModal && typeof document !== 'undefined' && createPortal(
        (() => {
          const atRisk = streak > 0 && !isTodayLogged;
          const tone = isTodayLogged
            ? { hero: 'bg-orange-50 dark:bg-orange-500/10', text: 'text-orange-800 dark:text-orange-200', tile: 'bg-orange-500 text-white' }
            : atRisk
              ? { hero: 'bg-rose-50 dark:bg-rose-500/10', text: 'text-rose-800 dark:text-rose-200', tile: 'bg-white dark:bg-slate-900 border-2 border-rose-300 dark:border-rose-500/50 text-rose-500' }
              : { hero: 'bg-slate-50 dark:bg-slate-800/60', text: 'text-slate-700 dark:text-slate-200', tile: 'bg-white dark:bg-slate-900 border-2 border-orange-200 dark:border-orange-500/40 text-orange-500' };
          const statusLine = isTodayLogged
            ? t('streak.safeToday', 'Streak safe for today')
            : atRisk
              ? t('streak.endsAtMidnight', { time: timeLeftLabel }, 'Ends at midnight · {{time}} left')
              : t('streak.startToday', 'Log a habit today to start a streak');
          return (
            <div className="fixed inset-0 z-[99999] flex items-end sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true" aria-label={t('streak.consistencyStreak', 'Consistency Streak')}>
              <button type="button" aria-label={t('common.close', 'Close')} onClick={handleCloseModal} className="absolute inset-0 bg-slate-900/50 cursor-default" />
              <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-100 dark:border-slate-800 flex flex-col max-h-[88vh] overflow-y-auto px-5 pt-2 pb-[calc(env(safe-area-inset-bottom)+20px)] sm:pb-5 animate-toast-in sm:animate-none">
                <div className="sm:hidden mx-auto h-1 w-10 rounded-full bg-slate-200 dark:bg-slate-700 mb-3" />
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{t('streak.consistencyStreak', 'Consistency Streak')}</h3>
                  <button type="button" onClick={handleCloseModal} aria-label={t('common.close', 'Close')} className="h-9 w-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer active:scale-95">
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Hero */}
                <div className={`rounded-2xl p-4 flex items-center gap-4 ${tone.hero}`}>
                  <div className={`h-16 w-16 rounded-2xl flex items-center justify-center shrink-0 ${tone.tile}`}>
                    <Flame className={`w-9 h-9 ${isTodayLogged ? 'fill-white' : ''}`} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-4xl font-bold text-slate-900 dark:text-white tabular-nums leading-none">{streak}</span>
                      <span className={`text-sm font-semibold ${tone.text}`}>{streak === 1 ? t('streak.day', 'Day') : t('streak.days', 'Days')}</span>
                    </div>
                    <p className={`text-[13px] font-medium mt-1.5 flex items-center gap-1 ${tone.text}`}>
                      {atRisk && <Clock className="w-3.5 h-3.5 shrink-0" />}
                      <span>{statusLine}</span>
                    </p>
                  </div>
                </div>

                {/* This week */}
                <div className="mt-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('streak.thisWeek', 'This Week')}</span>
                    <span className="text-xs font-semibold text-orange-600 dark:text-orange-400">
                      {t('streak.daysActive', { count: weekDays.filter(d => d.isLogged).length }, `${weekDays.filter(d => d.isLogged).length} / 7 Days Active`)}
                    </span>
                  </div>
                  <div className="grid grid-cols-7 gap-1">
                    {weekDays.map(day => {
                      const missedToday = day.isToday && !day.isLogged;
                      return (
                        <div key={day.key} className="flex flex-col items-center gap-1">
                          <span className={`text-[11px] font-semibold ${day.isToday ? 'text-slate-900 dark:text-white' : 'text-slate-400 dark:text-slate-500'}`}>{day.label}</span>
                          <span
                            className={`h-9 w-9 rounded-full flex items-center justify-center text-xs font-semibold ${
                              day.isLogged
                                ? `bg-orange-500 text-white ${day.isToday ? 'ring-4 ring-orange-200 dark:ring-orange-500/30' : ''}`
                                : missedToday
                                  ? atRisk ? 'border-2 border-rose-400 text-rose-500' : 'border-2 border-orange-400 text-orange-500'
                                  : day.isPast
                                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                                    : 'border-[1.5px] border-dashed border-slate-300 dark:border-slate-600 text-slate-400'
                            }`}
                            title={day.fullLabel}
                          >
                            {day.isLogged ? (day.isToday ? <Flame className="w-4 h-4 fill-white" /> : <Check className="w-4 h-4 stroke-[3]" />) : day.dayNum}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Milestone */}
                <div className="mt-5">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                      <Trophy className="w-4 h-4 text-amber-500" />
                      {t('streak.nextBadge', { count: nextMilestone }, 'Next: {{count}}-day badge')}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">{t('streak.toGo', { count: daysToNext }, '{{count}} to go')}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 mt-2 overflow-hidden">
                    <div className="h-full rounded-full bg-orange-500 transition-all duration-500" style={{ width: `${Math.min(100, Math.max(4, (streak / nextMilestone) * 100))}%` }} />
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300">{t('streak.best', { count: bestStreak }, 'Best: {{count}} days')}</span>
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300">{t('streak.thisMonth', { count: monthCount }, 'This month: {{count}}')}</span>
                  </div>
                </div>

                {/* Note */}
                <p className="mt-4 text-xs text-slate-500 dark:text-slate-400 flex items-start gap-2 leading-relaxed">
                  <Shield className="w-4 h-4 text-emerald-500 shrink-0 mt-px" />
                  <span>
                    {isTodayLogged
                      ? t('streak.scienceNote', 'Consistent fasting, movement & stillness stimulate mitochondrial autophagy and DNA repair enzymes.')
                      : t('streak.howToKeep', 'Log any one habit today (fasting, walk, meditation, diet or toxin check) to keep your streak.')}
                  </span>
                </p>

                {/* Action */}
                <button
                  type="button"
                  onClick={() => {
                    handleCloseModal();
                    if (!isTodayLogged) setTimeout(() => window.dispatchEvent(new CustomEvent('openDailyCheckinChatbot')), 150);
                  }}
                  className={`mt-5 w-full h-12 rounded-2xl font-semibold text-sm text-white active:scale-[0.98] transition-all cursor-pointer ${isTodayLogged ? 'bg-primary hover:bg-blue-700' : 'bg-orange-500 hover:bg-orange-600'}`}
                >
                  {isTodayLogged ? t('common.done', 'Done') : t('streak.logHabitNow', 'Log a habit now')}
                </button>
              </div>
            </div>
          );
        })(),
        document.body
      )}
    </>
  );
};
