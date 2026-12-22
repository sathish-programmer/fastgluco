import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell, CalendarClock, MessageCircleQuestion, Globe, LifeBuoy, Package, ShoppingBag, Star, FlaskConical, PackageSearch, AlertTriangle, CheckCheck,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';

type AlertKind = 'appointment' | 'lab_booking' | 'ask_expert' | 'support_ticket' | 'website_enquiry' | 'product_question' | 'order_query' | 'shop_order' | 'feedback';

interface AlertItem {
  id: string;
  kind: AlertKind;
  title: string;
  detail: string;
  actor: { name: string; email?: string; phone?: string };
  createdAt: string;
  view: string;
  unread: boolean;
}

const kindStyle: Record<AlertKind, { icon: React.ReactNode; chip: string; label: string }> = {
  appointment: { icon: <CalendarClock />, chip: 'bg-emerald-50 text-emerald-600', label: 'Appointments' },
  lab_booking: { icon: <FlaskConical />, chip: 'bg-teal-50 text-teal-600', label: 'Lab bookings' },
  ask_expert: { icon: <MessageCircleQuestion />, chip: 'bg-violet-50 text-violet-600', label: 'Ask Expert' },
  support_ticket: { icon: <LifeBuoy />, chip: 'bg-blue-50 text-blue-600', label: 'Support' },
  website_enquiry: { icon: <Globe />, chip: 'bg-sky-50 text-sky-600', label: 'Website' },
  product_question: { icon: <PackageSearch />, chip: 'bg-amber-50 text-amber-600', label: 'Product questions' },
  order_query: { icon: <Package />, chip: 'bg-amber-50 text-amber-600', label: 'Order queries' },
  shop_order: { icon: <ShoppingBag />, chip: 'bg-orange-50 text-orange-600', label: 'Orders' },
  feedback: { icon: <Star />, chip: 'bg-pink-50 text-pink-600', label: 'Feedback' },
};

const FILTERS: Array<{ id: 'all' | 'unread' | 'requests'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'requests', label: 'Questions' },
];
const REQUEST_KINDS: AlertKind[] = ['ask_expert', 'support_ticket', 'website_enquiry', 'product_question', 'order_query'];

const timeAgo = (iso: string) => {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};
const fullTime = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

const POLL_MS = 30000;

export const AdminNotificationBell: React.FC<{
  apiUrl: string;
  token: string | null;
  stats: any;
  onNavigate: (view: string) => void;
}> = ({ apiUrl, token, stats, onNavigate }) => {
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AlertItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unread' | 'requests'>('all');
  const seenIds = useRef<Set<string> | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${apiUrl}/admin/alerts?limit=40`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      const list: AlertItem[] = Array.isArray(data.items) ? data.items : [];
      // Toast anything that arrived since the last poll (not on the first load)
      if (seenIds.current) {
        const fresh = list.filter(i => !seenIds.current!.has(i.id));
        if (fresh.length === 1) showToast(`${fresh[0].title} from ${fresh[0].actor?.name || 'someone'}`, 'info');
        else if (fresh.length > 1) showToast(`${fresh.length} new alerts: ${fresh.slice(0, 2).map(f => f.title).join(', ')}${fresh.length > 2 ? '…' : ''}`, 'info');
      }
      seenIds.current = new Set(list.map(i => i.id));
      setItems(list);
      setUnread(Number(data.unread || 0));
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoaded(true);
    }
  }, [apiUrl, token, showToast]);

  useEffect(() => {
    load();
    const t = setInterval(() => { if (document.visibilityState === 'visible') load(); }, POLL_MS);
    return () => clearInterval(t);
  }, [load]);

  const markAllSeen = async () => {
    setUnread(0);
    setItems(prev => prev.map(i => ({ ...i, unread: false })));
    try {
      await fetch(`${apiUrl}/admin/alerts/seen`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
    } catch { /* badge already cleared locally; next poll re-syncs */ }
  };

  const shown = items.filter(i => filter === 'all' ? true : filter === 'unread' ? i.unread : REQUEST_KINDS.includes(i.kind));
  const systemAlerts: Array<{ text: string; view: string }> = [];
  if (stats?.awaitingRoutingOrders > 0) systemAlerts.push({ text: `${stats.awaitingRoutingOrders} order${stats.awaitingRoutingOrders !== 1 ? 's' : ''} waiting for vendor routing`, view: 'store-orders' });
  if (stats?.lowStockProducts > 0) systemAlerts.push({ text: `${stats.lowStockProducts} product${stats.lowStockProducts !== 1 ? 's' : ''} with 5 or fewer units in stock`, view: 'store-products' });
  const badge = unread + (failed ? systemAlerts.length : 0);

  return (
    <div className="relative">
      <button
        onClick={() => { setOpen(o => !o); if (!open) load(); }}
        className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-700"
        aria-label={`Alerts${badge ? `, ${badge} unread` : ''}`}
        title="Alerts"
      >
        <Bell className="h-4 w-4" />
        {badge > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold text-white ring-2 ring-white">
            {badge > 99 ? '99+' : badge}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-50 mt-2 flex max-h-[min(640px,calc(100vh-80px))] w-[400px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">Alerts</p>
                <p className="text-xs text-slate-500">{unread > 0 ? `${unread}${unread >= 99 ? '+' : ''} new since you last checked` : 'You are all caught up'}</p>
              </div>
              {unread > 0 && (
                <button onClick={markAllSeen} className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50">
                  <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                </button>
              )}
            </div>

            <div className="flex gap-1 border-b border-slate-100 px-3 py-2">
              {FILTERS.map(f => (
                <button
                  key={f.id}
                  onClick={() => setFilter(f.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${filter === f.id ? 'bg-blue-50 text-blue-700' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-700'}`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="admin-scroll flex-1 overflow-y-auto">
              {systemAlerts.length > 0 && (
                <div className="border-b border-slate-100 bg-amber-50/40 px-4 py-2 space-y-1">
                  {systemAlerts.map((a, i) => (
                    <button key={i} onClick={() => { onNavigate(a.view); setOpen(false); }} className="flex w-full items-center gap-2 text-left text-xs text-amber-800 hover:underline">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-500" /> {a.text}
                    </button>
                  ))}
                </div>
              )}

              {!loaded && <p className="px-4 py-8 text-center text-xs text-slate-400">Loading alerts…</p>}
              {loaded && failed && items.length === 0 && (
                <p className="px-4 py-8 text-center text-xs text-slate-500">Alerts could not be loaded. The server may need the latest backend update.</p>
              )}
              {loaded && !failed && shown.length === 0 && (
                <p className="px-4 py-8 text-center text-xs text-slate-500">{filter === 'unread' ? 'No unread alerts.' : 'No alerts yet.'}</p>
              )}

              <ul className="divide-y divide-slate-100">
                {shown.map(item => {
                  const st = kindStyle[item.kind] || kindStyle.support_ticket;
                  return (
                    <li key={item.id}>
                      <button
                        onClick={() => { onNavigate(item.view); setOpen(false); }}
                        className={`flex w-full gap-3 px-4 py-3 text-left transition hover:bg-slate-50 ${item.unread ? 'bg-blue-50/40' : ''}`}
                      >
                        <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg [&_svg]:h-4 [&_svg]:w-4 ${st.chip}`}>{st.icon}</span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-2">
                            <span className="truncate text-[13px] font-semibold text-slate-900">{item.title}</span>
                            <span className="shrink-0 text-[11px] text-slate-400" title={fullTime(item.createdAt)}>{timeAgo(item.createdAt)}</span>
                          </span>
                          <span className="block truncate text-xs text-slate-700">
                            <span className="font-medium">{item.actor?.name}</span>
                            {(item.actor?.phone || item.actor?.email) && <span className="text-slate-400"> · {item.actor.phone || item.actor.email}</span>}
                          </span>
                          {item.detail && <span className="mt-0.5 line-clamp-2 block text-xs text-slate-500">{item.detail}</span>}
                          <span className="mt-1 block text-[11px] text-slate-400">{fullTime(item.createdAt)}</span>
                        </span>
                        {item.unread && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-blue-600" aria-label="Unread" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
