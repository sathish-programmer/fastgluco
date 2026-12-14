import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Flame, CheckCircle2, ChevronRight, X, Trophy, ShieldCheck } from 'lucide-react';
import { triggerHaptic } from '../utils/hapticHelper';
import { useLanguage } from '../context/LanguageContext';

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
          const d = new Date(ts).toISOString().split('T')[0];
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

    const todayStr = now.toISOString().split('T')[0];
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split('T')[0];

    let checkDate = new Date(now);
    if (!loggedDates.has(todayStr)) {
      if (loggedDates.has(yesterdayStr)) {
        checkDate = yesterday;
      } else {
        return 0;
      }
    }

    while (true) {
      const dateStr = checkDate.toISOString().split('T')[0];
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
      const dateStr = d.toISOString().split('T')[0];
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
    const todayStr = new Date().toISOString().split('T')[0];
    return loggedDates.has(todayStr);
  }, [loggedDates]);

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
      {/* Streak pill */}
      <button
        type="button"
        onClick={handleOpenModal}
        className="group flex items-center gap-2 pl-1 pr-2 py-1 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-[0_2px_8px_-4px_rgba(15,23,42,0.12)] hover:border-orange-200 dark:hover:border-orange-500/30 transition-colors cursor-pointer active:scale-95 text-left"
        title={t('streak.viewStreakTitle', 'View consistency streak details')}
      >
        <div
          className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
            streak > 0
              ? 'bg-orange-50 dark:bg-orange-500/15 text-orange-500'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500'
          }`}
        >
          {streak > 0 ? (
            <Flame className="w-4 h-4 text-orange-500 fill-orange-500" />
          ) : (
            <Flame className="w-4 h-4" />
          )}
        </div>

        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-1 leading-none">
            <span className="text-xs font-semibold text-slate-900 dark:text-white">
              {streak} <span className="lowercase">{streak === 1 ? t('streak.day', 'Day') : t('streak.days', 'Days')}</span>
            </span>
            {isTodayLogged && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" title={t('streak.loggedToday', 'Logged today')} />
            )}
          </div>

          <div className="flex items-center gap-0.5 mt-1">
            {weekDays.map(day => (
              <span
                key={day.key}
                className={`w-1 h-1 rounded-full ${
                  day.isLogged
                    ? 'bg-orange-500'
                    : day.isToday
                      ? 'bg-orange-200 dark:bg-orange-500/40'
                      : 'bg-slate-200 dark:bg-slate-700'
                }`}
              />
            ))}
          </div>
        </div>

        <ChevronRight className="w-3 h-3 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200 transition-colors shrink-0" />
      </button>

      {/* Streak bottom sheet / modal */}
      {showModal && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200">
          {/* Backdrop */}
          <div
            onClick={handleCloseModal}
            className="fixed inset-0 bg-slate-950/50 transition-opacity"
          />

          {/* Sheet */}
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${streak} ${streak === 1 ? t('streak.day', 'Day') : t('streak.days', 'Days')} ${t('streak.consistencyStreak', 'Consistency Streak')}`}
            className="relative w-full max-w-sm sm:max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-[0_-8px_30px_-12px_rgba(15,23,42,0.25)] border border-slate-200/70 dark:border-slate-800 z-10 overflow-y-auto flex flex-col max-h-[85vh] px-5 pt-3 pb-5 animate-in slide-in-from-bottom duration-300"
          >
            {/* Grab handle */}
            <div className="mx-auto w-10 h-1 rounded-full bg-slate-200 dark:bg-slate-700 mb-2 sm:hidden" />

            {/* Close button */}
            <button
              type="button"
              onClick={handleCloseModal}
              aria-label={t('common.close', 'Close')}
              className="absolute top-3 right-3 w-9 h-9 flex items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Hero */}
            <div className="text-center pt-4 pb-5">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-orange-500 flex items-center justify-center mb-3">
                <Flame className="w-7 h-7 text-white fill-white" />
              </div>
              <div className="flex items-baseline justify-center gap-2">
                <span className="text-4xl font-bold text-slate-900 dark:text-white leading-none tabular-nums">{streak}</span>
                <h3 className="text-[22px] font-bold text-slate-900 dark:text-white leading-tight">
                  {t('streak.dayStreak', 'day streak')}
                </h3>
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 max-w-xs mx-auto leading-relaxed">
                {isTodayLogged
                  ? t('streak.streakActiveDesc', "Outstanding! You've logged your habits today. Cellular repair defenses are fully active.")
                  : t('streak.streakPendingDesc', "Keep your flame alive! Complete your daily habit check-in before midnight.")}
              </p>
            </div>

            {/* This week */}
            <div className="mb-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {t('streak.thisWeek', 'This Week')}
                </span>
                <span className="text-xs font-semibold text-orange-600 dark:text-orange-400">
                  {t('streak.daysActive', { count: weekDays.filter(d => d.isLogged).length }, `${weekDays.filter(d => d.isLogged).length} / 7 Days Active`)}
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {weekDays.map(day => (
                  <div
                    key={day.key}
                    className={`flex flex-col items-center py-2 rounded-xl ${
                      day.isLogged
                        ? 'bg-orange-500 text-white'
                        : day.isToday
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-orange-300 dark:border-orange-500/50'
                          : 'bg-slate-50 dark:bg-slate-800/60 text-slate-400 dark:text-slate-500'
                    } ${day.isToday ? 'ring-2 ring-orange-200 dark:ring-orange-500/30' : ''}`}
                  >
                    <span className="text-[11px] font-medium opacity-80">{day.label}</span>
                    <span className="text-xs font-semibold mt-0.5 tabular-nums">{day.dayNum}</span>
                    <div className="mt-1 h-3 flex items-center justify-center">
                      {day.isLogged ? (
                        <CheckCircle2 className="w-3 h-3 text-white" />
                      ) : day.isToday ? (
                        <span className="w-1.5 h-1.5 rounded-full bg-orange-500 block" />
                      ) : (
                        <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-600 block" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Milestones */}
            <div className="space-y-2 mb-5">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                {t('streak.cellularMilestones', 'Cellular Milestones')}
              </span>

              <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-500/15 text-orange-500 flex items-center justify-center shrink-0">
                  <Trophy className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {t('streak.nextMilestone', { count: nextMilestone }, `Next Milestone: ${nextMilestone} Days`)}
                    </span>
                    <span className="text-xs font-semibold text-orange-600 dark:text-orange-400 shrink-0">
                      {t('streak.daysToGo', { count: daysToNext }, `${daysToNext} days to go`)}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-orange-100 dark:bg-orange-500/15 rounded-full mt-2 overflow-hidden">
                    <div
                      className="h-full bg-orange-500 rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, Math.max(10, (streak / nextMilestone) * 100))}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Science note */}
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-100 dark:border-emerald-500/20 text-[13px] leading-snug text-emerald-900 dark:text-emerald-200 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  {t('streak.scienceNote', 'Consistent fasting, movement & stillness stimulate mitochondrial autophagy and DNA repair enzymes.')}
                </span>
              </div>
            </div>

            {/* Action button */}
            <button
              type="button"
              onClick={handleCloseModal}
              className="w-full h-12 rounded-2xl font-semibold text-sm bg-primary hover:bg-primary-dark text-white active:scale-[0.98] transition-colors cursor-pointer"
            >
              {t('streak.continueHabitLog', 'Continue Habit Log')}
            </button>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};
