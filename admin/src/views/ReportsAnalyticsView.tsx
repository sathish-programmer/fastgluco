import React, { useState, useEffect } from 'react';
import {
  RefreshCw
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area, LineChart, Line } from 'recharts';
import type { AdminProfile } from '../context/AdminAuthContext';


export interface ReportsAnalyticsViewProps {
  apiUrl: string;
  token: string | null;
  admin: AdminProfile | null;
}

export const ReportsAnalyticsView: React.FC<ReportsAnalyticsViewProps> = ({ apiUrl, token, admin }) => {
  const [reportsAnalytics, setReportsAnalytics] = useState<any>(null);
  const [reportsAnalyticsLoading, setReportsAnalyticsLoading] = useState(false);
  const fetchReportsAnalytics = async () => {
    setReportsAnalyticsLoading(true);
    try {
      const res = await fetch(`${apiUrl}/admin/reports-analytics`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setReportsAnalytics(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setReportsAnalyticsLoading(false);
    }
  };
  // Fetch on entering this view (mirrors the shell's per-view fetch effect)
  useEffect(() => {
    if (token && admin && admin.role !== 'Doctor' && admin.role !== 'Vendor' && admin.role !== 'LabPartner') {
      fetchReportsAnalytics();
    }
  }, [token, admin]);

  return (
            <div className="space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                    System Reports & Analytics
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                      Live Realtime
                    </span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">Cross-platform clinical activity and store transaction streams from production database</p>
                </div>

                <button
                  onClick={fetchReportsAnalytics}
                  disabled={reportsAnalyticsLoading}
                  className="self-start md:self-auto flex items-center gap-2 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 shadow-sm transition-all"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${reportsAnalyticsLoading ? 'animate-spin text-primary' : ''}`} />
                  <span>{reportsAnalyticsLoading ? 'Updating...' : 'Refresh Live Data'}</span>
                </button>
              </div>

              {/* Quick Metrics Bar */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-soft">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">6-Month Revenue</span>
                  <p className="text-xl font-bold text-slate-800 mt-1">
                    ₹{(reportsAnalytics?.revenueTrends || []).reduce((acc: number, r: any) => acc + (r.revenue || 0), 0).toLocaleString('en-IN')}
                  </p>
                  <span className="text-[10px] text-slate-400">Delivered store orders</span>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-soft">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">6-Month Orders</span>
                  <p className="text-xl font-bold text-emerald-600 mt-1">
                    {(reportsAnalytics?.monthlyOrders || []).reduce((acc: number, r: any) => acc + (r.orders || 0), 0)}
                  </p>
                  <span className="text-[10px] text-slate-400">Total store purchases</span>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-soft">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">This Week Appointments</span>
                  <p className="text-xl font-bold text-indigo-600 mt-1">
                    {(reportsAnalytics?.weeklyAppointments || []).reduce((acc: number, a: any) => acc + (a.completed || 0) + (a.pending || 0), 0)}
                  </p>
                  <span className="text-[10px] text-slate-400">Completed & active consultations</span>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-soft">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Integrated Vendors</span>
                  <p className="text-xl font-bold text-purple-600 mt-1">
                    {(reportsAnalytics?.vendorEfficiency || []).length}
                  </p>
                  <span className="text-[10px] text-slate-400">Active fulfillment partners</span>
                </div>
              </div>

              {/* Graphs Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Chart 1: Revenue Trends */}
                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-soft">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-bold text-slate-700">Revenue Trends (Last 6 Months)</h3>
                    <span className="text-[11px] font-semibold text-slate-400">₹ Realtime</span>
                  </div>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={reportsAnalytics?.revenueTrends || []}>
                        <defs>
                          <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#2563EB" stopOpacity={0.8} />
                            <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <XAxis dataKey="month" stroke="#94A3B8" fontSize={11} />
                        <YAxis stroke="#94A3B8" fontSize={11} />
                        <Tooltip formatter={(val: any) => [`₹${val}`, 'Revenue']} />
                        <Area type="monotone" dataKey="revenue" stroke="#2563EB" fillOpacity={1} fill="url(#colorRevenue)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Chart 2: Orders Count */}
                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-soft">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-bold text-slate-700">Monthly Orders Volume</h3>
                    <span className="text-[11px] font-semibold text-slate-400">Realtime Count</span>
                  </div>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={reportsAnalytics?.monthlyOrders || []}>
                        <XAxis dataKey="month" stroke="#94A3B8" fontSize={11} />
                        <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} />
                        <Tooltip formatter={(val: any) => [val, 'Orders']} />
                        <Bar dataKey="orders" fill="#14B8A6" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Chart 3: Appointment Trends */}
                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-soft">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-bold text-slate-700">Weekly Appointment Status Trends</h3>
                    <span className="text-[11px] font-semibold text-slate-400">Current Week</span>
                  </div>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={reportsAnalytics?.weeklyAppointments || []}>
                        <XAxis dataKey="day" stroke="#94A3B8" fontSize={11} />
                        <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} />
                        <Tooltip />
                        <Line type="monotone" dataKey="completed" name="Completed" stroke="#10B981" strokeWidth={2} />
                        <Line type="monotone" dataKey="cancelled" name="Cancelled" stroke="#EF4444" strokeWidth={2} />
                        <Line type="monotone" dataKey="pending" name="Pending" stroke="#F59E0B" strokeWidth={2} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Chart 4: Vendor Performance */}
                <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-soft">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-bold text-slate-700">Partner Vendor Efficiency (%)</h3>
                    <span className="text-[11px] font-semibold text-slate-400">Live Partners</span>
                  </div>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={reportsAnalytics?.vendorEfficiency || []}>
                        <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} />
                        <YAxis stroke="#94A3B8" fontSize={11} domain={[0, 100]} />
                        <Tooltip formatter={(val: any) => [`${val}%`, 'Efficiency']} />
                        <Bar dataKey="efficiency" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>
  );
};
