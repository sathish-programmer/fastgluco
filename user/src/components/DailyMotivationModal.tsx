import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Share2, Check, Flame, Heart, Sun } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface DailyMotivationModalProps {
  isOpen: boolean;
  dayNumber: number;
  message: string;
  onClose: () => void;
}

export const DailyMotivationModal: React.FC<DailyMotivationModalProps> = ({
  isOpen,
  dayNumber,
  message,
  onClose
}) => {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleShare = async () => {
    const shareText = `Mito Reboot • Day ${dayNumber} of 365\n\n"${message}"\n\nDaily healthy living with Mito Reboot.`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `Mito Reboot • Day ${dayNumber} Motivation`,
          text: shareText
        });
        return;
      } catch (err) {
        // Fallback to clipboard
      }
    }

    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(shareText);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (err) {
        console.warn('Clipboard write failed:', err);
      }
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 bg-slate-950/60"
        />

        {/* Modal Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.92, y: 20 }}
          transition={{ type: 'spring', damping: 25, stiffness: 320 }}
          className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl shadow-[0_12px_32px_-12px_rgba(15,23,42,0.35)] border border-slate-200/70 dark:border-slate-800 overflow-hidden z-10"
        >
          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 h-9 w-9 rounded-full bg-slate-100/80 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-400 transition-colors z-20 cursor-pointer"
            aria-label={t('common.close', 'Close')}
          >
            <X className="h-4 w-4" />
          </button>

          <div className="p-6 sm:p-8 space-y-6 relative z-10">
            {/* Header Badge */}
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200/60 dark:border-amber-800/50 text-amber-700 dark:text-amber-300">
                <Sun className="h-4 w-4 text-amber-500" />
                <span className="text-xs font-semibold whitespace-nowrap">
                  {t('motivation.dayTracker', { dayNumber }, `Day ${dayNumber} of 365`)}
                </span>
              </div>
            </div>

            {/* Central Inspiring Quote Card */}
            <div className="relative p-6 sm:p-7 rounded-2xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25">
              {/* Decorative quotation icon */}
              <div className="absolute -top-3 left-6 px-2 bg-white dark:bg-slate-900 text-amber-500 text-2xl font-serif leading-none select-none">
                “
              </div>

              <p className="text-base sm:text-lg font-semibold text-slate-800 dark:text-slate-100 leading-relaxed pt-1.5 pb-2 text-center sm:text-left">
                {message}
              </p>

              {/* Sub-label */}
              <div className="flex items-center justify-between pt-3 mt-3 border-t border-amber-200/60 dark:border-amber-500/20 text-[11px] font-medium text-slate-500 dark:text-slate-400 gap-3">
                <span className="flex items-center gap-1.5 min-w-0">
                  <Flame className="h-3.5 w-3.5 text-orange-500 shrink-0" />
                  <span className="truncate">{t('motivation.cellularDefense', 'Cellular Health & Mindset')}</span>
                </span>
                <span className="flex items-center gap-1 text-primary font-semibold whitespace-nowrap shrink-0">
                  <Heart className="h-3 w-3 fill-primary" />
                  <span>Mito Reboot</span>
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              {/* Share Button */}
              <button
                type="button"
                onClick={handleShare}
                className="flex items-center justify-center gap-2 h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold text-sm text-slate-700 dark:text-slate-200 whitespace-nowrap transition-all cursor-pointer active:scale-[0.98]"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-500" />
                    <span className="text-emerald-600 dark:text-emerald-400">{t('common.copied', 'Copied to Clipboard!')}</span>
                  </>
                ) : (
                  <>
                    <Share2 className="h-4 w-4 text-slate-400 dark:text-slate-500" />
                    <span>{t('motivation.shareQuote', 'Share Motivation')}</span>
                  </>
                )}
              </button>

              {/* Primary Acknowledge Button */}
              <button
                type="button"
                onClick={onClose}
                className="flex-1 flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-primary hover:bg-primary-dark text-white font-semibold text-sm whitespace-nowrap active:scale-[0.98] transition-all cursor-pointer"
              >
                <Sun className="h-4 w-4" />
                <span>{t('motivation.startMyDay', 'Start My Day')}</span>
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
