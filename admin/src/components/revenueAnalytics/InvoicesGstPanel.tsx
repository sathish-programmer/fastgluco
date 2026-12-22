import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, FileArchive, FileSpreadsheet, Loader2, Search, ChevronLeft, ChevronRight, Receipt } from 'lucide-react';
import { EmptyRow, LoadingRow } from '../ui/TableStates';

interface InvoiceRow {
  type: 'subscription' | 'shop' | 'consultation';
  id: string;
  invoiceNumber: string;
  date: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  description: string;
  placeOfSupply: string;
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  gst: number;
  total: number;
  status: string;
  paymentRef: string;
}

interface Summary {
  count: number;
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  gst: number;
  total: number;
  byType: Record<string, { count: number; total: number; gst: number }>;
}

interface Props {
  baseApi: string;
  downloadFile: (path: string, filename: string, key?: string) => Promise<void>;
  downloading: string | null;
  token: string;
}

const inr = (n: number) => `₹${(Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const currentMonthIst = () => {
  const d = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};

const shiftMonth = (month: string, delta: number) => {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};

const monthLabel = (month: string) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
};

const typeChip: Record<string, string> = {
  subscription: 'bg-blue-50 text-blue-700 border-blue-100',
  shop: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  consultation: 'bg-violet-50 text-violet-700 border-violet-100'
};
const typeLabel: Record<string, string> = { subscription: 'Subscription', shop: 'Shop', consultation: 'Consultation' };

export const InvoicesGstPanel: React.FC<Props> = ({ baseApi, downloadFile, downloading, token }) => {
  const [month, setMonth] = useState<string>(currentMonthIst());
  const [type, setType] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<InvoiceRow[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${baseApi}/admin/invoices?month=${month}`, { headers: { Authorization: `Bearer ${token}` } });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message || `HTTP ${res.status}`);
      setRows(json.invoices || []);
      setSummary(json.summary || null);
    } catch (e: any) {
      setError(e?.message || 'Could not load invoices.');
      setRows([]);
      setSummary(null);
    } finally {
      setLoading(false);
    }
  }, [baseApi, month, token]);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(r =>
      (type === 'all' || r.type === type) &&
      (!q || [r.invoiceNumber, r.customerName, r.customerEmail, r.customerPhone, r.paymentRef].some(v => (v || '').toLowerCase().includes(q)))
    );
  }, [rows, type, search]);

  const rowDownload = (r: InvoiceRow) => {
    const path = r.type === 'subscription'
      ? `/admin/invoices/${r.id}/download`
      : r.type === 'shop'
        ? `/shop/orders/${r.id}/invoice`
        : `/appointments/${r.id}/invoice`;
    return downloadFile(path, `${r.invoiceNumber}.pdf`, `inv-${r.id}`);
  };

  const isFutureMonth = month >= currentMonthIst();

  return (
    <div className="space-y-4">
      {/* Header: month picker + bulk exports */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Receipt className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900">Monthly Invoices &amp; GST</h3>
            <p className="text-[11px] text-slate-500">Every invoice issued in the month (India time). Download one, or the whole month for GST filing.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-slate-200 overflow-hidden">
            <button onClick={() => setMonth(m => shiftMonth(m, -1))} className="px-2 py-2 hover:bg-slate-50 text-slate-600" title="Previous month">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="month"
              value={month}
              max={currentMonthIst()}
              onChange={e => e.target.value && setMonth(e.target.value)}
              className="px-2 py-1.5 text-xs font-bold text-slate-800 border-x border-slate-200 focus:outline-none"
            />
            <button
              onClick={() => setMonth(m => shiftMonth(m, 1))}
              disabled={isFutureMonth}
              className="px-2 py-2 hover:bg-slate-50 text-slate-600 disabled:opacity-30"
              title="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <button
            onClick={() => downloadFile(`/admin/invoices/gst-register.csv?month=${month}`, `GST-Register-${month}.csv`, 'gst-csv')}
            disabled={!!downloading || loading || !rows.length}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            {downloading === 'gst-csv' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />}
            GST Register (Excel/CSV)
          </button>
          <button
            onClick={() => downloadFile(`/admin/invoices/bulk.zip?month=${month}`, `Invoices-${month}.zip`, 'zip')}
            disabled={!!downloading || loading || !rows.length}
            className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-bold text-white inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            {downloading === 'zip' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileArchive className="w-3.5 h-3.5" />}
            Download All PDFs (ZIP)
          </button>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: `Invoices · ${monthLabel(month)}`, value: summary ? String(summary.count) : '—' },
          { label: 'Taxable value', value: summary ? inr(summary.taxable) : '—' },
          { label: 'CGST + SGST', value: summary ? inr(summary.cgst + summary.sgst) : '—' },
          { label: 'IGST', value: summary ? inr(summary.igst) : '—' },
          { label: 'Invoice total (incl. GST)', value: summary ? inr(summary.total) : '—', strong: true }
        ].map(card => (
          <div key={card.label} className="bg-white rounded-2xl border border-slate-200 px-4 py-3">
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-400 truncate">{card.label}</div>
            <div className={`mt-1 text-base font-black ${card.strong ? 'text-blue-700' : 'text-slate-900'}`}>{card.value}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 flex flex-col md:flex-row gap-2 md:items-center">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search invoice no, customer, email, phone, payment ID"
            className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-blue-500"
          />
        </div>
        <div className="flex gap-1.5">
          {['all', 'subscription', 'shop', 'consultation'].map(t => (
            <button
              key={t}
              onClick={() => setType(t)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-all ${type === t ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}
            >
              {t === 'all' ? 'All' : typeLabel[t]}
              {t !== 'all' && summary?.byType?.[t] ? ` (${summary.byType[t].count})` : ''}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="text-left font-bold py-3 px-4">Invoice</th>
                <th className="text-left font-bold py-3 px-4">Customer</th>
                <th className="text-left font-bold py-3 px-4">Item</th>
                <th className="text-right font-bold py-3 px-4">Taxable</th>
                <th className="text-right font-bold py-3 px-4">GST</th>
                <th className="text-right font-bold py-3 px-4">Total</th>
                <th className="text-right font-bold py-3 px-4">PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <LoadingRow colSpan={7} />
              ) : error ? (
                <tr><td colSpan={7} className="py-10 text-center text-rose-600 font-semibold">{error}</td></tr>
              ) : visible.length === 0 ? (
                <EmptyRow colSpan={7} text={rows.length ? 'No invoices match this filter.' : `No invoices issued in ${monthLabel(month)}.`} />
              ) : (
                visible.map(r => (
                  <tr key={`${r.type}-${r.id}`} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4">
                      <div className="font-mono font-bold text-slate-900">{r.invoiceNumber}</div>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span className={`px-1.5 py-0.5 rounded border text-[11px] font-bold ${typeChip[r.type]}`}>{typeLabel[r.type]}</span>
                        <span className="text-[11px] text-slate-400">
                          {new Date(r.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })}
                        </span>
                        {r.status !== 'paid' && (
                          <span className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 text-[11px] font-bold uppercase">{r.status.replace('_', ' ')}</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-800">{r.customerName || '—'}</div>
                      <div className="text-[11px] text-slate-400">{r.customerEmail || r.customerPhone || '—'}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-[260px] truncate" title={r.description}>{r.description}</td>
                    <td className="py-3 px-4 text-right font-semibold text-slate-600">{inr(r.taxable)}</td>
                    <td className="py-3 px-4 text-right font-semibold text-slate-600" title={r.igst ? `IGST ${inr(r.igst)}` : `CGST ${inr(r.cgst)} + SGST ${inr(r.sgst)}`}>
                      {inr(r.gst)}
                      <div className="text-[11px] text-slate-400 font-medium">{r.gst ? (r.igst ? 'IGST' : 'CGST+SGST') : 'Exempt'}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-black text-slate-900">{inr(r.total)}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => rowDownload(r)}
                        disabled={downloading === `inv-${r.id}`}
                        className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold rounded-lg text-[11px] inline-flex items-center gap-1 disabled:opacity-60"
                      >
                        {downloading === `inv-${r.id}` ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                        PDF
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {!loading && !error && visible.length > 0 && type === 'all' && !search && summary && (
              <tfoot className="bg-slate-50 font-black text-slate-900">
                <tr>
                  <td className="py-3 px-4" colSpan={3}>Total · {summary.count} invoices</td>
                  <td className="py-3 px-4 text-right">{inr(summary.taxable)}</td>
                  <td className="py-3 px-4 text-right">{inr(summary.gst)}</td>
                  <td className="py-3 px-4 text-right text-blue-700">{inr(summary.total)}</td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
      <p className="text-[11px] text-slate-400 px-1">
        Only payments that actually went through are listed: pending, failed and removed test payments are left out. Free ₹0 plans are not invoices for GST.
        Consultations are shown as GST-exempt healthcare services.
      </p>
    </div>
  );
};
