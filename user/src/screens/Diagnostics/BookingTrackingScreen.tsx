import React, { useState, useEffect } from 'react';
import { ArrowLeft, TestTube2, Check } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { apiFetch } from '../../utils/apiFetch';

interface BookingTrackingScreenProps {
  bookingId: string;
  onBack: () => void;
  onViewReport: (bookingId: string) => void;
}

export const BookingTrackingScreen: React.FC<BookingTrackingScreenProps> = ({ bookingId, onBack, onViewReport }) => {
  const { apiUrl, token } = useAuth();
  const { t } = useLanguage();
  const [timelines, setTimelines] = useState<any[]>([]);
  const [booking, setBooking] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, [bookingId]);

  const fetchData = async () => {
    try {
      const [historyRes, timelineRes] = await Promise.all([
        apiFetch(`${apiUrl}/labs/booking/history`, { headers: { Authorization: `Bearer ${token}` } }),
        apiFetch(`${apiUrl}/labs/booking/${bookingId}/timeline`, { headers: { Authorization: `Bearer ${token}` } })
      ]);

      const historyData = await historyRes.json();
      const b = historyData.find((x: any) => x._id === bookingId);
      setBooking(b);
      
      const timelineData = await timelineRes.json();
      setTimelines(timelineData);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400 font-medium animate-pulse">{t('common.loading', 'Loading tracking details...')}</div>;
  if (!booking) return <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">{t('reportNotFound', 'Booking not found.')}</div>;

  const STATUS_STEPS = [
    { status: 'PENDING', label: t('bookingInitiated', 'Booking Initiated') },
    { status: 'CONFIRMED', label: t('confirmedByLab', 'Confirmed by Lab') },
    { status: 'SAMPLE_ASSIGNED', label: t('agentAssigned', 'Phlebotomist Assigned') },
    { status: 'SAMPLE_COLLECTED', label: t('sampleCollected', 'Sample Collected') },
    { status: 'IN_PROCESSING', label: t('processingInLab', 'Processing in Lab') },
    { status: 'REPORT_READY', label: t('reportGenerated', 'Report Generated') }
  ];

  const currentStatusIndex = STATUS_STEPS.findIndex(s => s.status === booking.status);

  return (
    <div className="pb-32 pt-4 px-4 max-w-5xl mx-auto bg-slate-50 dark:bg-slate-950 min-h-screen font-sans antialiased">
      <div className="flex items-center gap-3 mb-5">
        <button 
          onClick={onBack}
          aria-label={t('common.back', 'Back')}
          className="h-10 w-10 shrink-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{t('status', 'Tracking')}</span>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white leading-tight truncate">Booking #{booking._id.slice(-6).toUpperCase()}</h2>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/70 dark:border-slate-800 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] mb-4">
        <div className="flex justify-between items-start gap-3 mb-5">
          <div className="min-w-0">
            <h3 className="font-semibold text-base text-slate-900 dark:text-white">{booking.labTestId?.cancerScreeningTestId?.name || 'Screening Test'}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{booking.laboratoryId?.name}</p>
          </div>
          <div className="bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap shrink-0">
            {new Date(booking.preferredDate).toLocaleDateString()}
          </div>
        </div>

        <div className="relative pl-6 border-l-2 border-slate-100 dark:border-slate-800 ml-4 py-2 space-y-7">
          {STATUS_STEPS.map((step, idx) => {
            const isCompleted = currentStatusIndex >= idx;
            const timelineRecord = timelines.find(tItem => tItem.status === step.status);

            return (
              <div key={step.status} className="relative">
                <div className={`absolute -left-[35px] h-6 w-6 rounded-full flex items-center justify-center border-2 ${
                  isCompleted ? 'border-primary bg-primary' : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900'
                }`}>
                  {isCompleted && <Check className="h-3 w-3 text-white" />}
                </div>
                <div>
                  <h4 className={`font-medium text-sm ${isCompleted ? 'text-slate-900 dark:text-white' : 'text-slate-400 dark:text-slate-500'}`}>
                    {step.label}
                  </h4>
                  {timelineRecord && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {new Date(timelineRecord.createdAt).toLocaleString()}
                    </p>
                  )}
                  {timelineRecord?.note && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 bg-slate-50 dark:bg-slate-800 p-2 rounded-lg border border-slate-200/70 dark:border-slate-700">
                      {timelineRecord.note}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {booking.status === 'REPORT_READY' && (
        <div className="space-y-4">
          <div className="bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 p-4 rounded-2xl">
            <h4 className="font-semibold text-emerald-800 dark:text-emerald-300 text-sm mb-1 flex items-center gap-2">
              <Check className="h-4 w-4" /> {t('reportGenerated', 'Report is Ready!')}
            </h4>
            <p className="text-xs text-emerald-700 dark:text-emerald-400 leading-relaxed">
              {t('reportReadyCollection', 'Your test report has been finalized and is ready for download.')}
            </p>
          </div>
          <button 
            onClick={() => onViewReport(booking._id)}
            className="w-full h-12 bg-primary hover:bg-primary-dark text-white font-semibold rounded-xl transition-all flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <TestTube2 className="h-5 w-5" /> {t('viewLabReport', 'View Digital Report')}
          </button>
        </div>
      )}
    </div>
  );
};
