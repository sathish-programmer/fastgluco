import React, { useEffect } from 'react';
import { X, Inbox } from 'lucide-react';

/*
 * Shared building blocks for the admin console.
 * White surfaces, 1px slate borders, one blue (#2563EB) for primary actions, blue-50 for selection.
 */

const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' ');

/* ---------- Page header ---------- */
export const PageHeader: React.FC<{
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}> = ({ title, description, icon, meta, actions, className }) => (
  <div className={cx('flex flex-col gap-3 md:flex-row md:items-end md:justify-between', className)}>
    <div className="flex min-w-0 items-start gap-3">
      {icon && (
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 [&_svg]:h-[18px] [&_svg]:w-[18px]">
          {icon}
        </span>
      )}
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">{title}</h1>
          {meta}
        </div>
        {description && <p className="mt-0.5 text-[13px] text-slate-500">{description}</p>}
      </div>
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

/* ---------- Card ---------- */
export const Card: React.FC<React.HTMLAttributes<HTMLDivElement> & { padded?: boolean }> = ({ padded = false, className, children, ...rest }) => (
  <div {...rest} className={cx('rounded-xl border border-slate-200 bg-white', padded && 'p-4', className)}>
    {children}
  </div>
);

export const CardHeader: React.FC<{ title: React.ReactNode; subtitle?: React.ReactNode; icon?: React.ReactNode; actions?: React.ReactNode; className?: string }> = ({ title, subtitle, icon, actions, className }) => (
  <div className={cx('flex items-start justify-between gap-3 px-4 pt-4', className)}>
    <div className="flex min-w-0 items-start gap-2.5">
      {icon && <span className="mt-0.5 text-slate-400 [&_svg]:h-4 [&_svg]:w-4">{icon}</span>}
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
      </div>
    </div>
    {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
  </div>
);

/* ---------- Stat card ---------- */
type Tone = 'blue' | 'emerald' | 'amber' | 'rose' | 'violet' | 'sky' | 'slate';
const chipTone: Record<Tone, string> = {
  blue: 'bg-blue-50 text-blue-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  rose: 'bg-rose-50 text-rose-600',
  violet: 'bg-violet-50 text-violet-600',
  sky: 'bg-sky-50 text-sky-600',
  slate: 'bg-slate-100 text-slate-600',
};

export const StatCard: React.FC<{
  label: React.ReactNode;
  value: React.ReactNode;
  icon?: React.ReactNode;
  tone?: Tone;
  hint?: React.ReactNode;
  rows?: Array<{ label: React.ReactNode; value: React.ReactNode }>;
  footer?: React.ReactNode;
  onClick?: () => void;
  className?: string;
}> = ({ label, value, icon, tone = 'blue', hint, rows, footer, onClick, className }) => (
  <div
    onClick={onClick}
    className={cx(
      'flex flex-col rounded-xl border border-slate-200 bg-white p-4',
      onClick && 'cursor-pointer transition hover:border-blue-200 hover:bg-blue-50/30',
      className
    )}
  >
    <div className="flex items-start justify-between gap-2">
      <span className="text-xs font-medium text-slate-500">{label}</span>
      {icon && <span className={cx('flex h-7 w-7 shrink-0 items-center justify-center rounded-lg [&_svg]:h-4 [&_svg]:w-4', chipTone[tone])}>{icon}</span>}
    </div>
    <div className="mt-1 text-[22px] font-semibold leading-tight tracking-tight text-slate-900 tabular-nums">{value}</div>
    {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    {rows && rows.length > 0 && (
      <dl className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-xs">
        {rows.map((r, i) => (
          <div key={i} className="flex min-w-0 items-center justify-between gap-2">
            <dt className="truncate text-slate-500">{r.label}</dt>
            <dd className="shrink-0 font-medium text-slate-800 tabular-nums">{r.value}</dd>
          </div>
        ))}
      </dl>
    )}
    {footer && <div className="mt-3 text-xs">{footer}</div>}
  </div>
);

/* ---------- Badge ---------- */
const badgeTone: Record<Tone, string> = {
  blue: 'bg-blue-50 text-blue-700 ring-blue-600/10',
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-600/10',
  amber: 'bg-amber-50 text-amber-700 ring-amber-600/15',
  rose: 'bg-rose-50 text-rose-700 ring-rose-600/10',
  violet: 'bg-violet-50 text-violet-700 ring-violet-600/10',
  sky: 'bg-sky-50 text-sky-700 ring-sky-600/10',
  slate: 'bg-slate-100 text-slate-600 ring-slate-500/10',
};

export const Badge: React.FC<{ tone?: Tone; dot?: boolean; className?: string; children: React.ReactNode; title?: string }> = ({ tone = 'slate', dot, className, children, title }) => (
  <span title={title} className={cx('inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-[11.5px] font-medium ring-1 ring-inset', badgeTone[tone], className)}>
    {dot && <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />}
    {children}
  </span>
);

/** Maps the many status strings used across orders, appointments and payments to one badge tone. */
export const statusTone = (status?: string | null): Tone => {
  const s = (status || '').toLowerCase();
  if (['delivered', 'completed', 'success', 'paid', 'active', 'confirmed', 'resolved', 'approved', 'settled', 'captured'].some(k => s.includes(k))) return 'emerald';
  if (['cancel', 'fail', 'reject', 'blocked', 'refund', 'expired', 'error', 'deleted'].some(k => s.includes(k))) return 'rose';
  if (['pending', 'trial', 'await', 'hold', 'review', 'open', 'requested'].some(k => s.includes(k))) return 'amber';
  if (['shipped', 'processing', 'transit', 'progress', 'dispatched', 'scheduled'].some(k => s.includes(k))) return 'blue';
  return 'slate';
};

/* ---------- Buttons ---------- */
type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
const btnVariant: Record<BtnVariant, string> = {
  primary: 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700 hover:border-blue-700',
  secondary: 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300',
  ghost: 'bg-transparent text-slate-600 border-transparent hover:bg-slate-100',
  danger: 'bg-white text-rose-600 border-rose-200 hover:bg-rose-50',
};

export const Button: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'md'; icon?: React.ReactNode }> = ({
  variant = 'secondary', size = 'md', icon, className, children, type = 'button', ...rest
}) => (
  <button
    type={type}
    {...rest}
    className={cx(
      'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border font-medium transition disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:h-3.5 [&_svg]:w-3.5',
      size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8 px-3 text-[12.5px]',
      btnVariant[variant],
      className
    )}
  >
    {icon}
    {children}
  </button>
);

/* ---------- Segmented tabs (page sub-navigation) ---------- */
export const Tabs: React.FC<{
  items: Array<{ id: string; label: React.ReactNode; icon?: React.ReactNode; count?: number }>;
  active: string;
  onChange: (id: string) => void;
  className?: string;
}> = ({ items, active, onChange, className }) => (
  <div className={cx('no-scrollbar flex gap-5 overflow-x-auto border-b border-slate-200', className)}>
    {items.map(it => {
      const on = it.id === active;
      return (
        <button
          key={it.id}
          type="button"
          onClick={() => onChange(it.id)}
          className={cx(
            '-mb-px flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 pb-2.5 pt-1 text-[13px] font-medium transition [&_svg]:h-3.5 [&_svg]:w-3.5',
            on ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500 hover:text-slate-800'
          )}
        >
          {it.icon}
          {it.label}
          {typeof it.count === 'number' && (
            <span className={cx('rounded-full px-1.5 text-[11px]', on ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-600')}>{it.count}</span>
          )}
        </button>
      );
    })}
  </div>
);

/* ---------- Empty state ---------- */
export const EmptyState: React.FC<{ title?: string; description?: React.ReactNode; icon?: React.ReactNode; action?: React.ReactNode; className?: string }> = ({
  title = 'Nothing here yet', description, icon, action, className,
}) => (
  <div className={cx('flex flex-col items-center justify-center px-6 py-10 text-center', className)}>
    <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400 [&_svg]:h-5 [&_svg]:w-5">{icon || <Inbox />}</span>
    <p className="text-sm font-medium text-slate-700">{title}</p>
    {description && <p className="mt-1 max-w-sm text-xs text-slate-500">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

/* ---------- Form field ---------- */
export const Field: React.FC<{ label: React.ReactNode; hint?: React.ReactNode; children: React.ReactNode; className?: string }> = ({ label, hint, children, className }) => (
  <label className={cx('block', className)}>
    <span className="ui-label">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-[11px] text-slate-400">{hint}</span>}
  </label>
);

/* ---------- Modal ---------- */
export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: React.ReactNode;
}> = ({ open, onClose, title, description, footer, size = 'md', children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  const width = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }[size];
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 p-4" onMouseDown={onClose}>
      <div className={cx('flex max-h-[90vh] w-full flex-col rounded-xl border border-slate-200 bg-white shadow-xl', width)} onMouseDown={e => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-[15px] font-semibold text-slate-900">{title}</h2>
            {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
          </div>
          <button type="button" onClick={onClose} className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="admin-scroll flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
};

/* ---------- Helpers ---------- */
export const formatINR = (n: number | null | undefined, opts: { decimals?: number } = {}) => {
  const v = Number(n || 0);
  return `₹${v.toLocaleString('en-IN', { minimumFractionDigits: opts.decimals ?? 0, maximumFractionDigits: opts.decimals ?? 0 })}`;
};
export const formatNum = (n: number | null | undefined) => Number(n || 0).toLocaleString('en-IN');

/** Old account records still carry the app's former name; always show the current brand. */
export const brandName = (name?: string | null) => (name || '').replace(/fast\s*gluco/gi, 'Mito_Reboot');
