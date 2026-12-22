import React from 'react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import {
  IndianRupee, Crown, Users, Stethoscope, Package, RefreshCw, TrendingUp, Plus, ArrowUpRight, ChevronRight,
  ShoppingCart, AlertTriangle, CalendarClock, FileText, Utensils, Activity, Receipt, KeyRound,
} from 'lucide-react';
import { PageHeader, Card, CardHeader, StatCard, Button, Badge, EmptyState, formatINR, formatNum } from '../components/ui/kit';

interface Props {
  stats: any;
  paymentStats: any;
  onNavigate: (view: string) => void;
  onRefresh: () => void;
}

const BAR_COLORS = ['bg-blue-500', 'bg-emerald-500', 'bg-amber-500', 'bg-violet-500', 'bg-sky-500', 'bg-rose-400'];

export const DashboardView: React.FC<Props> = ({ stats, paymentStats, onNavigate, onRefresh }) => {
  const loading = !stats;
  const period = stats?.revenuePeriod === 'all_time' ? 'All time' : 'This month';
  const gross = Number(stats?.totalGrossRevenue ?? stats?.revenue ?? 0);
  const collected = Number(stats?.totalAmountCollected ?? 0);
  const settled = stats?.settledToBank;
  const patients = Number(stats?.totalPatients ?? stats?.totalUsers ?? 0);
  const active7d = Number(stats?.activeUsers ?? 0);
  const engagement = patients > 0 ? Math.round((active7d / patients) * 100) : 0;
  const subscribers = stats?.activePaidSubscribers ?? paymentStats?.activeSubscribers;

  const timeline = (stats?.revenueTimeline || []).map((t: any) => ({
    date: t.date ? new Date(t.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '',
    gross: Number(t.gross || 0),
    net: Number(t.net || 0),
  }));

  const categories: Array<{ _id: string; count: number }> = (stats?.categoryBreakdown || []).filter((c: any) => (c.count || 0) > 0)
    .sort((a: any, b: any) => (b.count || 0) - (a.count || 0));
  const totalMeals = categories.reduce((a, c) => a + (c.count || 0), 0);

  const mix = [
    { label: 'Subscriptions', value: Number(stats?.subscriptionRevenue || 0), color: 'bg-blue-500' },
    { label: 'Health store', value: Number(stats?.shopRevenue || 0), color: 'bg-emerald-500' },
    { label: 'Consultations', value: Number(stats?.appointmentRevenue || 0), color: 'bg-amber-500' },
  ];
  const mixTotal = mix.reduce((a, m) => a + m.value, 0);

  const attention = [
    { label: 'Orders waiting for vendor routing', count: stats?.awaitingRoutingOrders, tone: 'amber' as const, view: 'store-orders', icon: <ShoppingCart /> },
    { label: 'Open orders (not yet delivered)', count: stats?.pendingOrders, tone: 'blue' as const, view: 'order-mgmt-orders', icon: <Package /> },
    { label: 'Low-stock products (5 or fewer)', count: stats?.lowStockProducts, tone: 'rose' as const, view: 'store-products', icon: <AlertTriangle /> },
    { label: "Today's consultations", count: stats?.todayAppointments, tone: 'emerald' as const, view: 'appointments-upcoming', icon: <CalendarClock /> },
  ];

  const value = (v: React.ReactNode) => (loading ? <span className="inline-block h-6 w-24 animate-pulse rounded bg-slate-100" /> : v);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Dashboard"
        description={`${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · Revenue figures: ${period.toLowerCase()}`}
        actions={
          <>
            <Button icon={<RefreshCw />} onClick={onRefresh}>Refresh</Button>
            <Button icon={<TrendingUp />} onClick={() => onNavigate('revenue-overview')}>Revenue analytics</Button>
            <Button variant="primary" icon={<Plus />} onClick={() => onNavigate('store-products')}>Add product</Button>
          </>
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard
          label={`Revenue · ${period.toLowerCase()}`}
          value={value(formatINR(gross))}
          icon={<IndianRupee />} tone="blue"
          rows={[
            { label: 'Collected', value: formatINR(collected) },
            { label: 'Settled to bank (est.)', value: settled === null || settled === undefined ? '—' : formatINR(settled) },
          ]}
          onClick={() => onNavigate('revenue-overview')}
        />
        <StatCard
          label="Active subscribers"
          value={value(subscribers === undefined ? '—' : formatNum(subscribers))}
          icon={<Crown />} tone="violet"
          rows={[
            { label: 'Paying users (ever)', value: stats?.totalPayingUsers === undefined ? '—' : formatNum(stats.totalPayingUsers) },
            { label: 'Revenue (all time)', value: formatINR(stats?.subscriptionRevenue) },
          ]}
          onClick={() => onNavigate('revenue-subscriptions')}
        />
        <StatCard
          label="Patients"
          value={value(formatNum(patients))}
          icon={<Users />} tone="sky"
          rows={[
            { label: 'Active (7 days)', value: formatNum(active7d) },
            { label: '7-day engagement', value: `${engagement}%` },
          ]}
          onClick={() => onNavigate('users')}
        />
        <StatCard
          label="Today's consultations"
          value={value(formatNum(stats?.todayAppointments))}
          icon={<Stethoscope />} tone="emerald"
          rows={[
            { label: 'Doctors', value: formatNum(stats?.totalDoctors) },
            { label: 'Newest doctor', value: stats?.recentDoctor?.name || '—' },
          ]}
          onClick={() => onNavigate('appointments-upcoming')}
        />
        <StatCard
          label="Open store orders"
          value={value(formatNum(stats?.pendingOrders))}
          icon={<Package />} tone="amber"
          rows={[
            { label: 'Delivered', value: formatNum(stats?.deliveredOrders) },
            { label: 'Active vendors', value: formatNum(stats?.activeVendors) },
          ]}
          onClick={() => onNavigate('order-mgmt-orders')}
        />
      </div>

      {/* Revenue trend + attention */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Revenue & collections"
            subtitle={`Subscriptions, health store and consultations · ${period.toLowerCase()}`}
            actions={<Button size="sm" variant="ghost" onClick={() => onNavigate('revenue-overview')}>Full report <ArrowUpRight /></Button>}
          />
          <div className="grid grid-cols-2 gap-4 px-4 pt-3 sm:grid-cols-4">
            {[
              { k: 'Gross billed', v: formatINR(gross) },
              { k: 'Collected', v: formatINR(collected) },
              { k: 'Settled to bank (est.)', v: settled === null || settled === undefined ? '—' : formatINR(settled) },
              { k: 'Payment attempts', v: formatNum(stats?.totalTransactions) },
            ].map(x => (
              <div key={x.k}>
                <p className="text-xs text-slate-500">{x.k}</p>
                <p className="text-[15px] font-semibold text-slate-900 tabular-nums">{loading ? '…' : x.v}</p>
              </div>
            ))}
          </div>
          <div className="h-64 px-2 pb-3 pt-2">
            {timeline.length > 1 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={timeline} margin={{ top: 10, right: 12, left: 4, bottom: 0 }}>
                  <defs>
                    <linearGradient id="dashGross" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2563EB" stopOpacity={0.16} />
                      <stop offset="100%" stopColor="#2563EB" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#F1F5F9" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} minTickGap={16} />
                  <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} width={56}
                    tickFormatter={(v) => v >= 100000 ? `₹${(v / 100000).toFixed(1)}L` : v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`} />
                  <Tooltip
                    contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12, boxShadow: '0 4px 12px rgba(15,23,42,.08)' }}
                    formatter={(v: any, name: any) => [formatINR(v), name === 'gross' ? 'Gross billed' : 'Net collected']}
                  />
                  <Area type="monotone" dataKey="gross" stroke="#2563EB" strokeWidth={2} fill="url(#dashGross)" />
                  <Area type="monotone" dataKey="net" stroke="#94A3B8" strokeWidth={1.5} strokeDasharray="4 4" fill="none" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState
                icon={<TrendingUp />}
                title={loading ? 'Loading revenue…' : 'Not enough revenue data to chart yet'}
                description={loading ? undefined : 'The trend appears once there are payments on at least two days in this period.'}
              />
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Needs attention" subtitle="Work waiting on the team" />
          <ul className="mt-2 divide-y divide-slate-100 px-2 pb-2">
            {attention.map(a => (
              <li key={a.label}>
                <button onClick={() => onNavigate(a.view)} className="group flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left hover:bg-slate-50">
                  <span className="text-slate-400 [&_svg]:h-4 [&_svg]:w-4">{a.icon}</span>
                  <span className="flex-1 text-[13px] text-slate-700">{a.label}</span>
                  {a.count === undefined || a.count === null
                    ? <span className="text-xs text-slate-400">—</span>
                    : <Badge tone={a.count > 0 ? a.tone : 'slate'}>{formatNum(a.count)}</Badge>}
                  <ChevronRight className="h-3.5 w-3.5 text-slate-300 group-hover:text-slate-500" />
                </button>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Activity, nutrition, revenue mix */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader title="Platform activity" subtitle="All-time records stored" />
          <div className="grid grid-cols-3 gap-3 px-4 py-4">
            {[
              { k: 'CGM reports', v: stats?.reportsUploaded, icon: <FileText />, chip: 'bg-blue-50 text-blue-600' },
              { k: 'Meal logs', v: stats?.foodLogs, icon: <Utensils />, chip: 'bg-emerald-50 text-emerald-600' },
              { k: 'Active (7d)', v: stats?.activeUsers, icon: <Activity />, chip: 'bg-violet-50 text-violet-600' },
            ].map(x => (
              <div key={x.k} className="rounded-lg border border-slate-100 p-3">
                <span className={`mb-2 flex h-7 w-7 items-center justify-center rounded-lg [&_svg]:h-4 [&_svg]:w-4 ${x.chip}`}>{x.icon}</span>
                <p className="text-lg font-semibold text-slate-900 tabular-nums">{loading ? '…' : formatNum(x.v)}</p>
                <p className="text-xs text-slate-500">{x.k}</p>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 border-t border-slate-100 px-4 py-3">
            <Button size="sm" icon={<Activity />} onClick={() => onNavigate('patient-activity')}>Patient activity</Button>
            <Button size="sm" icon={<KeyRound />} onClick={() => onNavigate('otp-logs')}>OTP & login logs</Button>
            <Button size="sm" icon={<Receipt />} onClick={() => onNavigate('revenue-transactions')}>Transactions</Button>
          </div>
        </Card>

        <Card>
          <CardHeader title="Meal logs by type" subtitle={totalMeals ? `${formatNum(totalMeals)} meals logged` : 'Across all patients'} />
          <div className="space-y-3 px-4 py-4">
            {categories.length === 0 && <EmptyState icon={<Utensils />} title={loading ? 'Loading…' : 'No meals logged yet'} className="py-6" />}
            {categories.slice(0, 6).map((c, i) => {
              const pct = totalMeals ? Math.round((c.count / totalMeals) * 100) : 0;
              return (
                <div key={c._id || i}>
                  <div className="flex justify-between text-[13px]">
                    <span className="text-slate-700">{c._id || 'Uncategorised'}</span>
                    <span className="tabular-nums text-slate-500">{formatNum(c.count)} · {pct}%</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full ${BAR_COLORS[i % BAR_COLORS.length]}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card>
          <CardHeader title="Revenue mix" subtitle="All-time collections by source" />
          <div className="px-4 py-4">
            {mixTotal > 0 ? (
              <>
                <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-100">
                  {mix.map(m => m.value > 0 && <div key={m.label} className={m.color} style={{ width: `${(m.value / mixTotal) * 100}%` }} title={m.label} />)}
                </div>
                <ul className="mt-4 space-y-2.5">
                  {mix.map(m => (
                    <li key={m.label} className="flex items-center justify-between text-[13px]">
                      <span className="flex items-center gap-2 text-slate-700"><span className={`h-2 w-2 rounded-sm ${m.color}`} />{m.label}</span>
                      <span className="tabular-nums text-slate-900">{formatINR(m.value)} <span className="text-slate-400">· {Math.round((m.value / mixTotal) * 100)}%</span></span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <EmptyState icon={<IndianRupee />} title={loading ? 'Loading…' : 'No collections yet'} className="py-6" />
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};
