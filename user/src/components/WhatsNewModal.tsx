import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ChevronLeft, Moon, ListChecks, HeartPulse, Dumbbell } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export const CURRENT_APP_VERSION = 'v6.4.9';

interface WhatsNewModalProps {
  isOpen?: boolean;
  /** Hold the popup (e.g. while the app-update prompt is showing); it appears once released. */
  suppress?: boolean;
  onClose?: () => void;
  onExploreFeature?: (featureKey: string) => void;
}

export const WhatsNewModal: React.FC<WhatsNewModalProps> = ({
  isOpen = false,
  suppress = false,
  onClose,
  onExploreFeature
}) => {
  const { branding } = useAuth();
  const { t } = useLanguage();
  const [shouldShow, setShouldShow] = useState(false);
  const [page, setPage] = useState(0);

  useEffect(() => {
    setPage(0);
    if (isOpen) {
      setShouldShow(true);
      return;
    }

    const lastSeenVersion = localStorage.getItem('mito_last_seen_version');
    if (lastSeenVersion !== CURRENT_APP_VERSION) {
      setShouldShow(true);
    }
  }, [isOpen]);

  const handleDismiss = () => {
    localStorage.setItem('mito_last_seen_version', CURRENT_APP_VERSION);
    setShouldShow(false);
    if (onClose) onClose();
  };

  if (suppress) return null;
  if (!isOpen && !shouldShow) return null;

  // v6.4.9 Release Features
  const features = [
    {
      key: 'fasting_fix_649',
      badge: 'FASTING',
      badgeColor: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
      title: t('whatsNew.fasting649.title', 'Fasting Tracker Fixed'),
      description: t('whatsNew.fasting649.desc', 'Every fast you log now saves and shows in your history with its hours. Start and end times default to now, and the time fields fit neatly on every phone.'),
      icon: Moon, tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
      bg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
    },
    {
      key: 'logging_fix_649',
      badge: 'DAILY LOGS',
      badgeColor: 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/30',
      title: t('whatsNew.logging649.title', 'Reliable Daily Logging'),
      description: t('whatsNew.logging649.desc', 'Habits, symptom check-ins and chat answers now save and appear correctly in history, even late at night. Dates start on today, and you will see a clear message if a save fails.'),
      icon: ListChecks, tile: 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400',
      bg: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
    },
    {
      key: 'programmes_fix_649',
      badge: 'PROGRAMMES',
      badgeColor: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30',
      title: t('whatsNew.programmes649.title', 'Programme Data Saved Instantly'),
      description: t('whatsNew.programmes649.desc', 'BP readings, period dates and medicines are saved to your account the moment you add or remove them, so they stay in sync across devices. Medicine ticks reset each day.'),
      icon: HeartPulse, tile: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400',
      bg: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
    },
    {
      key: 'activity_history_649',
      badge: 'ACTIVITY',
      badgeColor: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30',
      title: t('whatsNew.activity649.title', 'Activity History on Home'),
      description: t('whatsNew.activity649.desc', 'See the workouts you have logged for the day, week or month right on your Home screen, with total minutes, and remove any entry added by mistake.'),
      icon: Dumbbell, tile: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
      bg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
    }
  ];

  const total = features.length;
  const current = features[Math.min(page, total - 1)];
  const isLast = page >= total - 1;
  const CurrentIcon = current.icon;

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true" aria-label={`${t('whatsNew.title', 'What’s New in')} ${branding.appName || 'Mito_Reboot'}`}>
      <button type="button" aria-label={t('common.close', 'Close')} onClick={handleDismiss} className="absolute inset-0 bg-slate-900/55 cursor-default" />
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-100 dark:border-slate-800 px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+20px)] sm:pb-5"
      >
        <div className="sm:hidden mx-auto h-1 w-10 rounded-full bg-slate-200 dark:bg-slate-700 mb-3" />
        {/* Top row */}
        <div className="flex items-center justify-between gap-2">
          <span className="px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-500/15 text-primary dark:text-blue-300 text-xs font-semibold">
            {t('whatsNew.badge', 'What’s new')} · {CURRENT_APP_VERSION}
          </span>
          {isLast ? (
            <button type="button" onClick={handleDismiss} aria-label={t('common.close', 'Close')} className="h-9 w-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer active:scale-95">
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button type="button" onClick={handleDismiss} className="h-9 px-3 rounded-full text-sm font-semibold text-slate-500 dark:text-slate-400 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
              {t('whatsNew.skip', 'Skip')}
            </button>
          )}
        </div>

        {/* One feature, focused */}
        <AnimatePresence mode="wait">
          <motion.div
            key={current.key}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.2 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.2}
            onDragEnd={(_e, info) => {
              if (info.offset.x < -60 && !isLast) setPage((p) => p + 1);
              else if (info.offset.x > 60 && page > 0) setPage((p) => p - 1);
            }}
            className="mt-4 touch-pan-y"
          >
            <div className={`h-40 rounded-3xl flex items-center justify-center ${current.tile}`}>
              <CurrentIcon className="h-16 w-16" strokeWidth={1.6} />
            </div>
            <h3 className="mt-5 text-xl font-bold text-slate-900 dark:text-white tracking-tight leading-snug">{current.title}</h3>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 leading-relaxed min-h-[60px]">{current.description}</p>
          </motion.div>
        </AnimatePresence>

        {/* Pager dots */}
        <div className="flex items-center justify-center gap-1.5 mt-4" role="tablist">
          {features.map((f, i) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={i === page}
              aria-label={`${i + 1} / ${total}`}
              onClick={() => setPage(i)}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${i === page ? 'w-5 bg-primary' : 'w-1.5 bg-slate-300 dark:bg-slate-600'}`}
            />
          ))}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2.5 mt-5">
          {page > 0 && (
            <button type="button" onClick={() => setPage((p) => p - 1)} aria-label={t('common.back', 'Back')} className="h-12 w-12 rounded-2xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0 cursor-pointer active:scale-95">
              <ChevronLeft className="h-5 w-5" />
            </button>
          )}
          {isLast && onExploreFeature && (
            <button
              type="button"
              onClick={() => { handleDismiss(); onExploreFeature(current.key); }}
              className="flex-1 h-12 rounded-2xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer active:scale-[0.98]"
            >
              {t('whatsNew.tryIt', 'Try it')}
            </button>
          )}
          <button
            type="button"
            onClick={() => (isLast ? handleDismiss() : setPage((p) => p + 1))}
            className="flex-[1.4] h-12 rounded-2xl bg-primary hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer active:scale-[0.98] transition-colors"
          >
            {isLast ? t('whatsNew.gotIt', 'Got it') : t('common.next', 'Next')}
          </button>
        </div>
      </motion.div>
    </div>
  );
};
