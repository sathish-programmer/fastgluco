import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, AlertTriangle, CheckCircle2, RefreshCw, Download } from 'lucide-react';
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

  // Up to three short points from the release notes (lines, bullets or sentences)
  const notePoints = (releaseNotes || '')
    .split(/\r?\n|•|·|;|\.\s+(?=[A-Z])/)
    .map((x) => x.replace(/^[\s\-*–\d.)]+/, '').trim())
    .filter((x) => x.length > 2)
    .slice(0, 3);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true" aria-label={isMandatory ? 'Update required' : 'Update available'}>
        <div className="absolute inset-0 bg-slate-900/60" onClick={!isMandatory && onDismiss ? onDismiss : undefined} />
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+20px)] sm:pb-5 border border-slate-100 dark:border-slate-800 shadow-2xl"
        >
          <div className="sm:hidden mx-auto h-1 w-10 rounded-full bg-slate-200 dark:bg-slate-700 mb-4" />

          {/* App + versions */}
          <div className="flex items-center gap-3.5">
            <img src="/icon-256.webp" alt="" className="h-14 w-14 rounded-2xl border border-slate-100 dark:border-slate-800 shrink-0 object-cover" />
            <div className="min-w-0">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
                {isMandatory ? 'Update required' : 'Update available'}
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 font-mono">
                <span>v{currentVersion || '—'}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                <span className="font-semibold text-primary dark:text-blue-300">v{latestVersion}</span>
              </p>
            </div>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mt-4">
            {isMandatory
              ? 'This version of Mito_Reboot is no longer supported. Update to keep using the app.'
              : 'A new version of Mito_Reboot is ready with improvements and fixes.'}
          </p>

          {notePoints.length > 0 && (
            <div className="mt-4">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">What's in it</p>
              <ul className="space-y-2">
                {notePoints.map((pt, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-200">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span className="line-clamp-2">{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Actions */}
          <div className="mt-6 space-y-1.5">
            <button
              type="button"
              onClick={handleOpenStore}
              className="w-full h-12 rounded-2xl bg-primary hover:bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Update now</span>
            </button>

            {onRetry && isMandatory && (
              <button
                type="button"
                onClick={handleRetry}
                disabled={isChecking}
                className="w-full h-11 rounded-2xl text-sm font-semibold text-slate-600 dark:text-slate-300 flex items-center justify-center gap-2 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60"
              >
                <RefreshCw className={`w-4 h-4 ${isChecking ? 'animate-spin' : ''}`} />
                <span>{isChecking ? 'Checking…' : "I've updated, check again"}</span>
              </button>
            )}

            {!isMandatory && onDismiss && (
              <button
                type="button"
                onClick={onDismiss}
                className="w-full h-11 rounded-2xl text-sm font-semibold text-slate-500 dark:text-slate-400 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Later
              </button>
            )}
          </div>

          {isMandatory && (
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-2 flex items-center justify-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
              <span>Required to continue using the app</span>
            </p>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
