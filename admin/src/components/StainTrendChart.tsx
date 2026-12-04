import React, { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { useAdminAuth } from '../context/AdminAuthContext';

export const StainTrendChart: React.FC<{ patientId: string }> = ({ patientId }) => {
  const { token, apiUrl } = useAdminAuth();
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchTrend = async () => {
      setLoading(true);
      try {
        const res = await fetch(`${apiUrl}/admin/patients/${patientId}/activity`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const resData = await res.json();
          const stainLogs = (resData.timeline || [])
            .filter((t: any) => t.type === 'TOBACCO_STAIN')
            .map((t: any) => ({
              date: new Date(t.date).toLocaleDateString([], { month: 'short', day: 'numeric' }),
              score: t.score
            }))
            .reverse();
          setData(stainLogs);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    fetchTrend();
  }, [patientId, token, apiUrl]);

  if (loading) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 shadow-soft p-5 text-center flex justify-center items-center h-40">
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
      </div>
    );
  }

  if (data.length === 0) {
    return null;
  }

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-soft p-5">
      <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">Score Discoloration Trend</span>
      <div className="h-40 mt-3">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data}>
            <XAxis dataKey="date" tick={{ fontSize: 8 }} />
            <YAxis domain={[0, 100]} tick={{ fontSize: 8 }} />
            <Tooltip />
            <Area type="monotone" dataKey="score" stroke="#2563EB" fillOpacity={0.2} fill="#3b82f6" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
