import React, { createContext, useContext, useState, useCallback } from 'react';
import { AlertCircle, CheckCircle, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info';

interface Toast {
  id: string;
  message: string;
  type: ToastType;
  durationMs: number;
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType, durationMs?: number) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((message: string, type: ToastType = 'success', durationMs: number = 4000) => {
    const id = Date.now().toString() + Math.random().toString(36).substr(2, 9);
    setToasts((prev) => {
      // Prevent duplicate identical toasts from stacking
      if (prev.some((t) => t.message === message)) {
        return prev;
      }
      // Limit to at most 3 visible toasts on screen
      const trimmed = prev.slice(-2);
      return [...trimmed, { id, message, type, durationMs }];
    });

    // Auto dismiss after duration
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, durationMs);
  }, []);

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      
      {/* Toast stack: sits below the notch / Dynamic Island via the safe-area inset */}
      <div
        className="fixed left-1/2 -translate-x-1/2 z-[9999] w-full max-w-sm px-3 flex flex-col gap-2 pointer-events-none"
        style={{ top: 'calc(env(safe-area-inset-top, 0px) + 8px)' }}
        role="status"
        aria-live="polite"
      >
        {toasts.map((toast) => {
          const tone = toast.type === 'success'
            ? { tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400', bar: 'bg-emerald-500', Icon: CheckCircle }
            : toast.type === 'error'
              ? { tile: 'bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400', bar: 'bg-red-500', Icon: AlertCircle }
              : { tile: 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400', bar: 'bg-blue-500', Icon: Info };
          const { Icon } = tone;
          return (
            <div
              key={toast.id}
              className="relative overflow-hidden flex items-center gap-2.5 pl-2 pr-1.5 py-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 shadow-[0_8px_24px_rgba(15,23,42,0.12)] pointer-events-auto animate-toast-in"
            >
              <span className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${tone.tile}`}>
                <Icon className="h-4 w-4" />
              </span>
              <p className="flex-1 min-w-0 text-[13px] font-semibold leading-snug text-slate-800 dark:text-slate-100">{toast.message}</p>
              <button
                onClick={() => removeToast(toast.id)}
                aria-label="Dismiss"
                className="h-7 w-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                <X className="h-3.5 w-3.5" />
              </button>
              <span
                className={`absolute left-0 bottom-0 h-0.5 ${tone.bar} opacity-60 animate-toast-timer`}
                style={{ animationDuration: `${toast.durationMs}ms` }}
              />
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (context === undefined) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};
