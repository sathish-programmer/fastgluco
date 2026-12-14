import React from 'react';

/** Shared card surface used across the Shop order screens. */
export const orderCardCls =
  'bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm';

/** Base classes for compact secondary action buttons. */
export const orderSecondaryBtnCls =
  'h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98] cursor-pointer disabled:opacity-50';

export const OrderSectionTitle: React.FC<{
  icon: React.ElementType;
  title: React.ReactNode;
  hint?: React.ReactNode;
  tone?: string;
  right?: React.ReactNode;
}> = ({ icon: Icon, title, hint, tone = 'text-primary bg-blue-50 dark:text-blue-300 dark:bg-blue-500/10', right }) => (
  <div className="flex items-center gap-3">
    <span className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${tone}`}>
      <Icon className="h-[18px] w-[18px]" />
    </span>
    <div className="min-w-0 flex-1">
      <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white leading-tight">{title}</h3>
      {hint && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">{hint}</p>}
    </div>
    {right}
  </div>
);
