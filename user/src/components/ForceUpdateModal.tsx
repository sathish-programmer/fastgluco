import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, AlertTriangle, ShieldCheck, RefreshCw } from 'lucide-react';
import { Browser } from '@capacitor/browser';

export interface ForceUpdateModalProps {
  isOpen: boolean;
  isMandatory: boolean;
  latestVersion: string;
  currentVersion: string;
  updateUrl: string;
  releaseNotes?: string;
  onDismiss?: () => void;
  onRetry?: () => void;
}

export const ForceUpdateModal: React.FC<ForceUpdateModalProps> = ({
  isOpen,
  isMandatory,
  latestVersion,
  currentVersion,
  updateUrl,
  releaseNotes,
  onDismiss,
  onRetry
}) => {
  const [isChecking, setIsChecking] = React.useState(false);

  if (!isOpen) return null;

  const handleOpenStore = async () => {
    try {
      if (updateUrl) {
        await Browser.open({ url: updateUrl });
      } else {
        window.open(updateUrl, '_system');
      }
    } catch {
      window.open(updateUrl, '_system');
    }
  };

  const handleRetry = async () => {
    if (onRetry) {
      setIsChecking(true);
      try {
        await onRetry();
      } finally {
        setTimeout(() => setIsChecking(false), 800);
      }
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70">
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.92, y: 20 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-7 w-full max-w-sm border border-slate-200/70 dark:border-slate-800 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.35)] text-center relative overflow-hidden"
        >
          {/* Icon Header */}
          <div className="mx-auto w-16 h-16 rounded-2xl bg-blue-50 dark:bg-blue-500/10 border border-blue-200/80 dark:border-blue-500/25 flex items-center justify-center mb-4 text-primary relative">
            <RefreshCw className={`w-8 h-8 text-primary ${isMandatory ? 'animate-spin' : ''}`} style={{ animationDuration: '6s' }} />
          </div>

          {/* Title */}
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-1.5">
            {isMandatory ? 'Update Required' : 'New Version Available'}
          </h3>

          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-4">
            {isMandatory ? (
              <>
                A critical update (<strong>v{latestVersion}</strong>) is required to continue using Mito_Reboot. This release includes essential improvements, clinical accuracy, and authentication fixes.
              </>
            ) : (
              <>
                A new version of Mito_Reboot (<strong>v{latestVersion}</strong>) is available with the latest improvements and bug fixes.
              </>
            )}
          </p>

          {/* Version Comparison Card */}
          <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3 mb-4 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between text-xs">
            <div className="text-left">
              <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">Current app</span>
              <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">v{currentVersion || 'Current'}</span>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            <div className="text-right">
              <span className="block text-[11px] font-medium text-emerald-600 dark:text-emerald-400">{isMandatory ? 'Required' : 'Latest'}</span>
              <span className="font-mono font-semibold text-primary dark:text-blue-400">v{latestVersion}</span>
            </div>
          </div>

          {/* Release Notes if provided */}
          {releaseNotes && (
            <div className="bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40 rounded-xl p-3 mb-5 text-xs text-slate-600 dark:text-slate-400 text-left">
              <p className="text-xs font-semibold text-blue-700 dark:text-blue-400 mb-1 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>What's in this update</span>
              </p>
              <ul className="space-y-1">
                {releaseNotes.split(/\r?\n/).map((line) => line.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean).slice(0, 4).map((line, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="mt-[7px] h-1 w-1 rounded-full bg-primary/60 shrink-0" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Action Buttons */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={handleOpenStore}
              className="w-full h-11 px-4 bg-primary hover:bg-primary-dark active:scale-[0.98] text-white rounded-xl font-semibold text-sm whitespace-nowrap transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Update app from store</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {onRetry && (
              <button
                type="button"
                onClick={handleRetry}
                disabled={isChecking}
                className="w-full h-11 px-4 bg-white hover:bg-slate-50 border border-slate-200 dark:bg-slate-800 dark:border-slate-700 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl font-semibold text-sm whitespace-nowrap transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`} />
                <span>{isChecking ? 'Checking version...' : "I've Updated • Re-check"}</span>
              </button>
            )}

            {!isMandatory && onDismiss && (
              <button
                type="button"
                onClick={onDismiss}
                className="w-full h-10 text-sm font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 transition-colors"
              >
                Maybe later
              </button>
            )}
          </div>

          {isMandatory && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-3 flex items-center justify-center gap-1">
              <AlertTriangle className="w-3 h-3 text-amber-500" />
              <span>You must update to continue using the application.</span>
            </p>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

