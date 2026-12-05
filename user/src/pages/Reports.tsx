import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { triggerHealthInsightNotification } from '../utils/notificationScheduler';
import { 
  FileUp, 
  History, 
  RefreshCw, 
  CheckCircle2, 
  XCircle, 
  AlertCircle,
  Loader2, 
  FileText,
  CreditCard,
  DownloadCloud,
  Lock,
  Trash2,
  Calendar,
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { motion } from 'framer-motion';
import { apiFetch } from '../utils/apiFetch';

interface ReportsProps {
  onNavigateToTab?: (tab: string) => void;
  features?: any;
}

import { Capacitor } from '@capacitor/core';
import { downloadFile } from '../utils/fileDownloader';

export const Reports: React.FC<ReportsProps> = ({ onNavigateToTab, features }) => {
  const { token, apiUrl, branding } = useAuth();
  const { t } = useLanguage();
  const isIOSAppStoreBlocked = Capacitor.getPlatform() === 'ios' && !branding.enableIOSExternalPayments;
  const { showToast } = useToast();
  
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [reprocessingId, setReprocessingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [downloadingReportId, setDownloadingReportId] = useState<string | null>(null);
  const [isGeneratingUserReport, setIsGeneratingUserReport] = useState<boolean>(false);
  const [showUpgradePrompt, setShowUpgradePrompt] = useState(false);
  const [exportRange, setExportRange] = useState<string>('week');
  const [exportCustomFrom, setExportCustomFrom] = useState<string>('');
  const [exportCustomTo, setExportCustomTo] = useState<string>('');
  const getTodayStr = () => new Date().toISOString().split('T')[0];

  useEffect(() => {
    fetchHistory();
  }, [token]);

  // Auto-poll history if any report is currently processing in background
  useEffect(() => {
    const hasProcessing = history.some((r: any) => r.status === 'Processing');
    if (hasProcessing && token) {
      const interval = setInterval(async () => {
        try {
          const res = await apiFetch(`${apiUrl}/reports`, {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (res.ok) {
            const newHistory = await res.json();
            // Check if any report completed processing in this poll cycle
            history.forEach(oldReport => {
              if (oldReport.status === 'Processing') {
                const updated = newHistory.find((n: any) => n._id === oldReport._id);
                if (updated && updated.status === 'Processed') {
                  const count = updated.parsedReadingsCount || 0;
                  const hasSummary = !!(
                    updated.pdfSummaryAverageGlucose != null ||
                    updated.pdfSummaryTimeInRange != null ||
                    updated.glucoseVariability != null ||
                    (updated.dailySummaries && updated.dailySummaries.length > 0) ||
                    (updated.hourlyPatternSummaries && updated.hourlyPatternSummaries.length > 0)
                  );

                  let msgText = '';
                  if (count > 0) {
                    msgText = `Successfully loaded ${count} glucose readings from "${updated.fileName}".`;
                  } else if (hasSummary) {
                    msgText = `Successfully imported LibreView AGP pattern & summary metrics from "${updated.fileName}".`;
                  } else {
                    msgText = `Successfully processed "${updated.fileName}".`;
                  }

                  showToast(msgText, 'success');
                  setMessage({ text: msgText, isError: false });
                } else if (updated && updated.status === 'Failed') {
                  showToast(`Report processing failed: ${updated.errorMessage || 'Parsing error'}`, 'error');
                  setMessage({ text: `Failed: ${updated.errorMessage || 'Parsing error'}`, isError: true });
                }
              }
            });
            setHistory(newHistory);
          }
        } catch (_) {}
      }, 3000);
      return () => clearInterval(interval);
    }
  }, [history, token]);

  const fetchHistory = async () => {
    if (!token) return;
    try {
      const response = await apiFetch(`${apiUrl}/reports`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.status === 402 || response.status === 403) {
        setShowUpgradePrompt(true);
        return;
      }
      if (response.ok) {
        const data = await response.json();
        setHistory(data);
        const todayStr = new Date().toDateString();
        if (Array.isArray(data) && data.length > 0) {
          localStorage.setItem('mito_has_cgm_reports', 'true');
          const hasTodayReport = data.some((r: any) => new Date(r.createdAt || r.uploadedAt || 0).toDateString() === todayStr);
          if (hasTodayReport) {
            localStorage.setItem('mito_last_report_upload_date', todayStr);
          }
        } else {
          localStorage.removeItem('mito_has_cgm_reports');
        }
        setShowUpgradePrompt(false);
      }
    } catch (err) {
      console.error('Error fetching upload history:', err);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0]);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !token) return;

    setUploading(true);
    setMessage(null);

    const formData = new FormData();
    formData.append('report', file);

    try {
      const response = await apiFetch(`${apiUrl}/reports/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      if (response.status === 402 || response.status === 403) {
        setShowUpgradePrompt(true);
        setUploading(false);
        return;
      }

      const data = await response.json();

      if (response.ok) {
        const pointReadingsCount = data.readingsCount || 0;
        const reportObj = data.report || {};
        const hasSummaryData = !!(
          reportObj.pdfSummaryAverageGlucose != null ||
          reportObj.pdfSummaryTimeInRange != null ||
          reportObj.glucoseVariability != null ||
          (reportObj.dailySummaries && reportObj.dailySummaries.length > 0) ||
          (reportObj.hourlyPatternSummaries && reportObj.hourlyPatternSummaries.length > 0)
        );

        let msgText = '';
        if (pointReadingsCount > 0) {
          msgText = `Successfully loaded ${pointReadingsCount} glucose readings from "${file.name}".`;
        } else if (hasSummaryData) {
          msgText = `Successfully imported LibreView AGP pattern & summary metrics from "${file.name}".`;
        } else {
          msgText = `Successfully processed "${file.name}".`;
        }
        
        showToast(msgText, 'success');
        setMessage({ text: msgText, isError: false });
        localStorage.setItem('mito_last_report_upload_date', new Date().toDateString());

        // If glucose is elevated in the parsed report, fire priority actionable dietary insight notification
        const avgG = reportObj.pdfSummaryAverageGlucose || reportObj.averageGlucose || (reportObj.summary && reportObj.summary.averageGlucose);
        if (avgG && avgG > 135) {
          triggerHealthInsightNotification({
            category: 'GLUCOSE_SPIKE',
            metricValue: Math.round(avgG)
          });
        }

        setFile(null);
        // Clear input element
        const fileInput = document.getElementById('report-input') as HTMLInputElement;
        if (fileInput) fileInput.value = '';
        fetchHistory();
      } else {
        throw new Error(data.message || data.error || 'Failed to parse file.');
      }
    } catch (err: any) {
      showToast(err.message || 'Error occurred during parsing.', 'error');
      setMessage({ text: err.message || 'Error occurred during parsing.', isError: true });
    } finally {
      setUploading(false);
    }
  };

  const handleReprocess = async (reportId: string) => {
    if (!token) return;
    setReprocessingId(reportId);
    try {
      const response = await apiFetch(`${apiUrl}/reports/${reportId}/reprocess`, {
        timeoutMs: 180000, // AI / large-payload request: allow longer than the 20s default
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      const data = await response.json();
      if (response.ok) {
        showToast('Report reprocessing started.', 'success');
        fetchHistory();
      } else {
        showToast(data.message || 'Reprocessing failed.', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Error reprocessing report.', 'error');
    } finally {
      setReprocessingId(null);
    }
  };

  const [reportToDelete, setReportToDelete] = useState<{ id: string; name: string } | null>(null);

  const confirmDeleteReport = async () => {
    if (!token || !reportToDelete) return;
    const reportId = reportToDelete.id;
    setDeletingId(reportId);
    setReportToDelete(null);
    try {
      const response = await apiFetch(`${apiUrl}/reports/${reportId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        showToast('Report deleted successfully.', 'success');
        setHistory(prev => prev.filter(r => r._id !== reportId));
      } else {
        const data = await response.json();
        showToast(data.message || 'Delete failed.', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Error deleting report.', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const handleDownloadReport = async (reportId: string, originalFileName?: string) => {
    if (!token || downloadingReportId) return;
    setDownloadingReportId(reportId);
    try {
      const filename = originalFileName || `Report-${reportId}.pdf`;
      const downloadUrl = `${apiUrl}/reports/${reportId}/download`;
      await downloadFile({
        url: downloadUrl,
        filename,
        token
      });
      showToast('Report downloaded successfully.', 'success');
    } catch (err: any) {
      console.error('Error downloading report:', err);
      showToast(err.message || 'Error downloading file.', 'error');
    } finally {
      setDownloadingReportId(null);
    }
  };

  const handleDownloadUserReport = async (explicitRange?: string) => {
    if (!token || isGeneratingUserReport) return;
    setIsGeneratingUserReport(true);
    showToast('Generating report PDF. Please wait...', 'info');

    const effectiveRange = explicitRange || exportRange;
    try {
      const safeAppName = (branding?.appName || 'MitoReboot').replace(/[^a-z0-9]/gi, '_');
      let rangeParam = effectiveRange;
      if (effectiveRange === 'custom' && exportCustomFrom && exportCustomTo) {
        rangeParam = `custom&startDate=${exportCustomFrom}&endDate=${exportCustomTo}`;
      }
      const filename = `${safeAppName}_Health_Report-${effectiveRange}-${new Date().toISOString().split('T')[0]}.pdf`;
      const downloadUrl = `${apiUrl}/reports/user-pdf?range=${rangeParam}&filename=${encodeURIComponent(filename)}`;
      
      await downloadFile({
        url: downloadUrl,
        filename,
        token
      });
      showToast('Report PDF downloaded successfully.', 'success');
    } catch (err: any) {
      console.error('Error generating report PDF:', err);
      showToast(err.message || 'Error generating report.', 'error');
    } finally {
      setIsGeneratingUserReport(false);
    }
  };

  if (showUpgradePrompt) {
    return (
      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="pb-24 pt-12 px-6 max-w-5xl mx-auto bg-white dark:bg-slate-950 min-h-[80vh] flex flex-col items-center justify-center text-center"
      >
        <div className="h-16 w-16 bg-blue-50 dark:bg-indigo-900/30 text-primary dark:text-indigo-400 rounded-full flex items-center justify-center mb-4 shadow-soft">
          <CreditCard className="h-8 w-8" />
        </div>
        <h3 className="text-lg font-bold text-slate-800 dark:text-slate-200">{isIOSAppStoreBlocked ? t('reports.featureUnavailable', 'Feature Unavailable') : t('reports.premiumFeatureLocked', 'Premium Feature Locked')}</h3>
        <p className="text-xs text-slate-400 dark:text-slate-500 font-semibold max-w-xs mt-2 mb-6">
          {isIOSAppStoreBlocked
            ? t('reports.featureUnavailableIOS', 'This feature is currently unavailable on iOS.')
            : t('reports.cgmPlanRequired', 'CGM Report Upload requires an active Basic or Premium Plan. Unlock unlimited uploads, analysis, and custom alerts.')
          }
        </p>
        {!isIOSAppStoreBlocked && (
          <button
            onClick={() => {
              if (onNavigateToTab) {
                onNavigateToTab('Subscription');
              }
            }}
            className="bg-primary hover:bg-primary/95 dark:bg-indigo-600 dark:hover:bg-indigo-700 text-white font-bold px-6 py-3 rounded-2xl shadow-soft transition-all"
          >
            {t('reports.viewSubscriptionPlans', 'View Subscription Plans')}
          </button>
        )}
      </motion.div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="pb-36 pt-4 px-4 max-w-5xl mx-auto bg-slate-50/70 dark:bg-slate-950/70 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100"
    >
      <motion.div 
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1, duration: 0.4 }}
        className="mb-6 flex items-center justify-between"
      >
        <div>
          <h2 className="text-xl font-bold text-slate-850 dark:text-slate-100">{t('reports.title')}</h2>
          <p className="text-xs text-slate-400 dark:text-slate-500 font-semibold mt-1">
            {t('reports.uploadHint')}
          </p>
        </div>
        <button
          onClick={fetchHistory}
          className="p-2 bg-white dark:bg-slate-900 border border-slate-150 dark:border-slate-800 rounded-2xl transition-all text-slate-500 shadow-sm hover:bg-slate-50"
          title={t('common.refresh')}
        >
          <RefreshCw className="h-4 w-4" />
        </button>
      </motion.div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.4 }}
        className="bg-white dark:bg-slate-900 shadow-[0_12px_24px_rgba(0,0,0,0.02)] rounded-3xl p-5 mb-8 border border-slate-100 dark:border-slate-800 relative"
      >
        {!features?.unlimitedReports && (
          <div className="absolute inset-0 z-10 bg-white/70 dark:bg-slate-900/80 backdrop-blur-[1.5px] rounded-3xl flex flex-col items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl shadow-[0_12px_30px_rgba(0,0,0,0.05)] text-center max-w-xs border border-slate-100 dark:border-slate-700/80">
              <Lock className="h-7 w-7 text-amber-500 mx-auto mb-2" />
              <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-1">{isIOSAppStoreBlocked ? t('reports.featureUnavailable', 'Feature Unavailable') : t('reports.premiumFeature', 'Premium Feature')}</h4>
              <p className="text-xs text-slate-450 dark:text-slate-400 font-semibold mb-3">
                {isIOSAppStoreBlocked ? t('reports.featureUnavailableIOS', 'This feature is currently unavailable on iOS.') : t('reports.upgradePlanToImport', 'Upgrade to a premium plan to import new CGM reports.')}
              </p>
              {!isIOSAppStoreBlocked && (
                <button
                  type="button"
                  onClick={() => setShowUpgradePrompt(true)}
                  className="bg-primary hover:bg-primary/95 text-white text-xs font-bold px-4 py-2.5 rounded-2xl shadow-soft transition-all"
                >
                  {t('reports.upgradePlanBtn', 'Upgrade Plan')}
                </button>
              )}
            </div>
          </div>
        )}
        <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-3">{t('reports.uploadCgmData')}</h3>
        
        <form onSubmit={handleUploadSubmit} className="space-y-4">
          <div className="relative group cursor-pointer border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-2xl bg-slate-50/50 dark:bg-slate-800/50 p-6 transition-all hover:bg-slate-100/50 dark:hover:bg-slate-800 hover:border-primary/50 text-center flex flex-col items-center justify-center">
            <input
              id="report-input"
              type="file"
              accept=".csv,.pdf"
              onChange={handleFileChange}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              disabled={uploading}
            />
            <div className="flex flex-col items-center">
              <FileUp className="h-8 w-8 text-primary dark:text-primary-light mb-2.5" />
              {file ? (
                <div className="text-sm font-semibold text-slate-700 dark:text-slate-200 max-w-xs truncate">
                  {file.name}
                </div>
              ) : (
                <>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{t('reports.dragAndDrop')}</span>
                  <span className="text-[10px] text-slate-400 font-semibold mt-1">Supports CSV & PDF exports</span>
                </>
              )}
            </div>
          </div>

          {message && (
            <div className={`p-4 text-xs font-semibold rounded-2xl border flex items-start gap-3 shadow-xs transition-all ${
              message.isError 
                ? 'bg-rose-50/90 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200/80 dark:border-rose-800/50' 
                : 'bg-emerald-50/90 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/50'
            }`}>
              <div className={`p-1.5 rounded-xl shrink-0 ${message.isError ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400' : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'}`}>
                {message.isError ? <AlertCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
              </div>
              <div className="flex-1 pt-0.5 leading-relaxed">
                {message.text}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={!file || uploading}
            className="w-full bg-primary hover:bg-primary/95 dark:bg-primary-dark text-white font-bold text-xs py-3 rounded-2xl transition-all shadow-soft flex items-center justify-center disabled:opacity-50 cursor-pointer"
          >
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                {t('common.loading')}
              </>
            ) : (
              t('reports.uploadCgmData')
            )}
          </button>
        </form>
      </motion.div>


      {/* ── 1-Page Doctor & Clinical Consultation PDF Export ── */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25, duration: 0.4 }}
        className="bg-gradient-to-br from-blue-50 to-indigo-50/60 dark:from-slate-900 dark:to-indigo-950/30 p-5 rounded-3xl border border-blue-200/80 dark:border-indigo-900/50 shadow-sm mb-6"
      >
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-black uppercase tracking-wider text-blue-700 dark:text-blue-400 bg-blue-100 dark:bg-blue-900/50 px-2.5 py-0.5 rounded-full flex items-center gap-1">
            <Sparkles className="h-3 w-3 fill-current" />
            {t('reports.clinicalExport', 'Clinical Export')}
          </span>
          <span className="text-[10px] font-bold text-slate-400">{t('reports.onePagePdf', '1-Page PDF')}</span>
        </div>
        <h3 className="text-sm font-black text-slate-900 dark:text-slate-100 tracking-tight mb-1">
          {t('reports.doctorSummaryTitle', 'Doctor & Dietician Consultation Summary')}
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mb-4 leading-relaxed">
          {t('reports.doctorSummaryDesc', 'One-click clinical overview combining 14-day Time-in-Range (TIR), average blood glucose, and daily habit defense adherence.')}
        </p>
        <button
          onClick={() => {
            setExportRange('week');
            handleDownloadUserReport('week');
          }}
          disabled={isGeneratingUserReport}
          className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-black py-3 px-4 rounded-2xl shadow-md shadow-blue-600/20 transition-all flex items-center justify-center gap-2 active:scale-98 cursor-pointer"
        >
          {isGeneratingUserReport ? (
            <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
          ) : (
            <FileText className="h-4 w-4" />
          )}
          <span>{isGeneratingUserReport ? t('sub.generatingPdf', 'Generating PDF...') : t('reports.exportDoctorSummaryPdf', 'Export 1-Page Doctor Summary PDF')}</span>
          {!isGeneratingUserReport && <ArrowRight className="h-3.5 w-3.5" />}
        </button>
      </motion.div>

      {/* Export Custom PDF Report Card */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.4 }}
        className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-[0_12px_24px_rgba(0,0,0,0.02)] mb-6"
      >
        <h3 className="text-[10px] font-bold text-slate-450 dark:text-slate-400 uppercase tracking-wider mb-2 flex items-center space-x-1.5">
          <DownloadCloud className="h-4 w-4 text-primary dark:text-primary-light" />
          <span>{t('reports.exportCustomPdf', 'Export Custom Health Summary PDF')}</span>
        </h3>
        <p className="text-xs text-slate-400 font-semibold mb-4">
          {t('reports.exportCustomDesc', 'Generate a comprehensive PDF report with your matched food and glucose trends over custom date ranges.')}
        </p>
        {/* Quick range pills */}
        <div className="flex flex-wrap gap-2 mb-3">
          {[
            { label: t('reports.todayPill', 'Today'), value: 'day' },
            { label: t('reports.last7Days', 'Last 7 Days'), value: 'week' },
            { label: t('reports.last30Days', 'Last 30 Days'), value: 'month' },
            { label: t('reports.allTime', 'All Time'), value: 'all' },
            { label: t('reports.custom', 'Custom'), value: 'custom' },
          ].map(({ label, value }) => (
            <button
              key={value}
              type="button"
              onClick={() => { setExportRange(value); if (value !== 'custom') { setExportCustomFrom(''); setExportCustomTo(''); } }}
              className={`px-3 py-1.5 rounded-xl text-[10px] font-bold border transition-all ${
                exportRange === value
                  ? 'bg-primary text-white border-primary shadow-sm'
                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-primary hover:text-primary'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Custom date range */}
        {exportRange === 'custom' && (
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 mb-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-2.5">
            <div className="flex items-center gap-1.5 flex-1 min-w-[120px]">
              <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0">{t('reports.from', 'From')}</span>
              <input
                type="date"
                value={exportCustomFrom}
                max={exportCustomTo || getTodayStr()}
                onChange={(e) => setExportCustomFrom(e.target.value)}
                className="text-xs font-bold text-slate-600 dark:text-slate-300 bg-transparent focus:outline-none border-none cursor-pointer flex-1 min-w-0"
              />
            </div>
            <div className="flex items-center gap-1.5 flex-1 min-w-[120px]">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0">{t('reports.to', 'To')}</span>
              <input
                type="date"
                value={exportCustomTo}
                min={exportCustomFrom}
                max={getTodayStr()}
                onChange={(e) => setExportCustomTo(e.target.value)}
                className="text-xs font-bold text-slate-600 dark:text-slate-300 bg-transparent focus:outline-none border-none cursor-pointer flex-1 min-w-0"
              />
            </div>
          </div>
        )}

        <button
          onClick={() => handleDownloadUserReport()}
          disabled={isGeneratingUserReport}
          className="w-full bg-primary hover:bg-primary/95 dark:bg-primary-dark disabled:opacity-50 text-white text-xs font-bold px-5 py-2.5 rounded-2xl shadow-soft transition-all flex items-center justify-center gap-1.5 cursor-pointer"
        >
          {isGeneratingUserReport ? (
            <div className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-white border-t-transparent" />
          ) : (
            <FileText className="h-3.5 w-3.5" />
          )}
          <span>{isGeneratingUserReport ? t('sub.generatingPdf', 'Generating PDF...') : t('reports.downloadPdf', 'Download PDF')}</span>
        </button>
      </motion.div>

      {/* Upload History list */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4, duration: 0.4 }}
      >
        <div className="flex items-center space-x-2 mb-4">
          <History className="h-4 w-4 text-slate-400" />
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">{t('reports.reportHistory', 'Report History')}</h3>
        </div>

        <div className="space-y-3.5">
          {history.length === 0 ? (
            <div className="text-center p-8 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl text-xs font-semibold text-slate-400 shadow-[0_12px_24px_rgba(0,0,0,0.02)]">
              {t('reports.noReportsYet', 'No reports uploaded yet.')}
            </div>
          ) : (
            history.map((report) => (
              <motion.div 
                key={report._id} 
                whileHover={{ scale: 1.01 }}
                className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-[0_12px_24px_rgba(0,0,0,0.02)] flex items-center justify-between transition-all hover:shadow-md"
              >
                <div className="flex items-start space-x-3.5 max-w-[70%]">
                  <div className="p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl mt-0.5 shrink-0">
                    <FileText className="h-5 w-5 text-primary dark:text-primary-light" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate max-w-[180px] sm:max-w-xs" title={report.fileName}>
                      {report.fileName}
                    </h4>
                    <span className="text-[9px] font-semibold text-slate-400 dark:text-slate-500 block mt-0.5">
                      {new Date(report.updatedAt || report.createdAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                    </span>
                    <div className="flex items-center space-x-1.5 mt-1.5">
                      {report.status === 'Processed' && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          {report.parsedReadingsCount > 0 ? (
                            <span className="text-[9px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 px-2.5 py-0.5 rounded-full">
                              <CheckCircle2 className="h-3 w-3 mr-1 shrink-0 text-emerald-500 dark:text-emerald-400" />
                              {report.parsedReadingsCount} {t('reports.readingsCount', 'readings')}
                            </span>
                          ) : (
                            <span className="text-[9px] font-bold text-blue-600 dark:text-blue-400 flex items-center bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-800 px-2.5 py-0.5 rounded-full">
                              <CheckCircle2 className="h-3 w-3 mr-1 shrink-0 text-blue-500 dark:text-blue-400" />
                              {report.hourlyPatternSummaries && report.hourlyPatternSummaries.length > 0
                                ? `${report.hourlyPatternSummaries.length} ${t('reports.medianPoints', 'median points')}`
                                : report.dailySummaries && report.dailySummaries.length > 0
                                  ? `${report.dailySummaries.length} ${t('reports.dailySummariesCount', 'daily summaries')}`
                                  : t('reports.agpSummaryData', 'AGP Summary Data')}
                            </span>
                          )}
                          {report.detectedReportType && (
                            <span className="text-[8px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                              {report.detectedReportType === 'LIBRE_WEBSITE_AGP_DAILY_LOG' ? t('reports.libreViewPdf', 'LibreView PDF') : t('reports.scannedDailyLog', 'Scanned Daily Log')}
                            </span>
                          )}
                        </div>
                      )}
                      {report.status === 'Processing' && (
                        <span className="text-[9px] font-bold text-primary dark:text-primary-light flex items-center bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 px-2.5 py-0.5 rounded-full">
                          <Loader2 className="h-3 w-3 mr-1 shrink-0 animate-spin" />
                          {t('reports.processing', 'Processing')}
                        </span>
                      )}
                      {report.status === 'Failed' && (
                        <span className="text-[9px] font-bold text-rose-600 dark:text-rose-400 flex items-center bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 px-2.5 py-0.5 rounded-full" title={report.errorMessage}>
                          <XCircle className="h-3 w-3 mr-1 shrink-0 text-rose-500 dark:text-rose-400" />
                          {t('reports.failed', 'Failed')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="text-right flex items-center space-x-1 shrink-0">
                  {features?.exportReports && (
                    <button
                      onClick={() => handleDownloadReport(report._id, report.fileName)}
                      disabled={downloadingReportId === report._id}
                      className="p-2 rounded-xl text-slate-400 dark:text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-primary dark:hover:text-primary-light transition-all disabled:opacity-50 cursor-pointer"
                      title={t('downloadOriginalReport')}
                    >
                      {downloadingReportId === report._id ? (
                        <Loader2 className="h-4 w-4 animate-spin text-primary" />
                      ) : (
                        <DownloadCloud className="h-4 w-4" />
                      )}
                    </button>
                  )}
                  <button
                    onClick={() => handleReprocess(report._id)}
                    disabled={reprocessingId === report._id || report.status === 'Processing'}
                    className="p-2 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-all text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 disabled:opacity-50 shrink-0"
                    title={t('reprocessReport')}
                  >
                    <RefreshCw className={`h-4 w-4 ${reprocessingId === report._id ? 'animate-spin' : ''}`} />
                  </button>
                  <button
                    onClick={() => setReportToDelete({ id: report._id, name: report.fileName })}
                    disabled={deletingId === report._id}
                    className="p-2 hover:bg-rose-50 dark:hover:bg-rose-900/30 rounded-xl transition-all text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 disabled:opacity-50 shrink-0"
                    title={t('deleteReportAction')}
                  >
                    {deletingId === report._id
                      ? <Loader2 className="h-4 w-4 animate-spin" />
                      : <Trash2 className="h-4 w-4" />}
                  </button>
                </div>
              </motion.div>
            ))
          )}
        </div>
      </motion.div>

      {/* Modern Premium Delete Confirmation Modal */}
      {reportToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 w-full max-w-sm border border-slate-150 dark:border-slate-800 shadow-2xl animate-scaleIn text-slate-800 dark:text-slate-100 text-center">
            <div className="mx-auto w-12 h-12 bg-rose-50 dark:bg-rose-950/30 text-rose-500 rounded-2xl flex items-center justify-center mb-3">
              <Trash2 className="h-6 w-6" />
            </div>
            <h3 className="text-base font-black text-slate-900 dark:text-slate-100 mb-1">{t('reports.deleteReportConfirmTitle', 'Delete Report?')}</h3>
            <p className="text-xs text-slate-400 font-semibold leading-relaxed mb-5">
              {t('reports.deleteReportConfirmDesc', 'Are you sure you want to delete {{name}}? This action cannot be undone.').replace('{{name}}', reportToDelete.name)}
            </p>
            <div className="flex space-x-3">
              <button
                type="button"
                onClick={() => setReportToDelete(null)}
                className="flex-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-extrabold py-3 rounded-2xl transition-all"
              >
                {t('common.cancel', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={confirmDeleteReport}
                className="flex-1 bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold py-3 rounded-2xl transition-all shadow-md shadow-rose-600/20"
              >
                {t('reports.yesDelete', 'Yes, Delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
};
