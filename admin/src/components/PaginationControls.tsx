import React from 'react';

export interface PageState {
  total: number;
  page: number;
  limit: number;
  pages: number;
}

interface Props {
  pagination: PageState;
  loading?: boolean;
  noun: string;
  onPageChange: (page: number) => void;
}

/** Same look as the Users table pagination bar. */
export const PaginationControls: React.FC<Props> = ({ pagination, loading = false, noun, onPageChange }) => {
  const pages = Math.max(1, pagination.pages);
  const btn = 'bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all';
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-soft flex flex-col sm:flex-row items-center justify-between gap-3">
      <div className="text-xs font-bold text-slate-500">
        {pagination.total > 0 ? (
          <span>
            Showing <span className="text-slate-800">{(pagination.page - 1) * pagination.limit + 1}</span> to{' '}
            <span className="text-slate-800">{Math.min(pagination.page * pagination.limit, pagination.total)}</span> of{' '}
            <span className="text-primary font-black">{pagination.total}</span> {noun}
          </span>
        ) : (
          <span>Total: 0 {noun}</span>
        )}
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        <button disabled={pagination.page <= 1 || loading} onClick={() => onPageChange(1)} className={`px-2.5 py-1.5 ${btn}`} title="First Page">
          &laquo; First
        </button>
        <button disabled={pagination.page <= 1 || loading} onClick={() => onPageChange(pagination.page - 1)} className={`px-3 py-1.5 ${btn}`}>
          &lsaquo; Prev
        </button>
        <div className="px-3 py-1.5 bg-primary/10 border border-primary/20 rounded-lg text-xs font-black text-primary">
          Page {pagination.page} of {pages}
        </div>
        <button disabled={pagination.page >= pages || loading} onClick={() => onPageChange(pagination.page + 1)} className={`px-3 py-1.5 ${btn}`}>
          Next &rsaquo;
        </button>
        <button disabled={pagination.page >= pages || loading} onClick={() => onPageChange(pages)} className={`px-2.5 py-1.5 ${btn}`} title="Last Page">
          Last &raquo;
        </button>
      </div>
    </div>
  );
};

export default PaginationControls;
