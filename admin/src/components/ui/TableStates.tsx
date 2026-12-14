import React from 'react';
import { Loader2 } from 'lucide-react';

interface RowProps {
  colSpan: number;
  text?: string;
}

/** Full-width placeholder row for a table body with no data. */
export const EmptyRow: React.FC<RowProps> = ({ colSpan, text = 'No records found.' }) => (
  <tr>
    <td colSpan={colSpan} className="px-4 py-8 text-center text-sm font-medium text-slate-400">
      {text}
    </td>
  </tr>
);

/** Full-width spinner row shown while a table's data is being fetched. */
export const LoadingRow: React.FC<RowProps> = ({ colSpan, text = 'Loading...' }) => (
  <tr>
    <td colSpan={colSpan} className="px-4 py-8 text-center">
      <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin text-primary" />
        {text}
      </span>
    </td>
  </tr>
);

/** Block-level spinner for sections that aren't tables. */
export const LoadingBlock: React.FC<{ text?: string }> = ({ text = 'Loading...' }) => (
  <div className="flex items-center justify-center py-12">
    <Loader2 className="h-5 w-5 animate-spin text-primary mr-2" />
    <span className="text-xs font-bold text-slate-600">{text}</span>
  </div>
);
