import React, { useState, useEffect, useRef } from 'react';
import { useVisiblePolling } from '../hooks/useVisiblePolling';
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
  ArrowRight,
  Upload,
  Download,
  FileBarChart
} from 'lucide-react';
import { motion } from 'framer-motion';
import { apiFetch } from '../utils/apiFetch';

interface ReportsProps {
  onNavigateToTab?: (tab: string) => void;
  features?: any;
}

import { Capacitor } from '@capacitor/core';
import { downloadFile } from '../utils/fileDownloader';
import { toLocalDateStr } from '../utils/localDate';

// Client-side upload limit and processing-poll tuning
const MAX_REPORT_UPLOAD_BYTES = 15 * 1024 * 1024;
const POLL_INITIAL_MS = 3000;
const POLL_MAX_MS = 30000;
const POLL_BACKOFF_FACTOR = 1.5;
const POLL_MAX_DURATION_MS = 10 * 60 * 1000;

export const Reports: React.FC<ReportsProps> = ({ onNavigateToTab, features }) => {
  const { token, apiUrl, branding } = useAuth();
  const { t } = useLanguage();
  const isIOSAppStoreBlocked = Capacitor.getPlatform() === 'ios' && !branding.enableIOSExternalPayments;
  const { showToast } = useToast();
  
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState(false);
  const [reprocessingId, setReprocessingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [downloadingReportId, setDownloadingReportId] = useState<string | null>(null);
  const [isGeneratingUserReport, setIsGeneratingUserReport] = useState<boolean>(false);
  const [showUpgradePrompt, setShowUpgradePrompt] = useState(false);
  const [exportRange, setExportRange] = useState<string>('week');
  const [exportCustomFrom, setExportCustomFrom] = useState<string>('');
  const [exportCustomTo, setExportCustomTo] = useState<string>('');
  const getTodayStr = () => toLocalDateStr();

  useEffect(() => {
    fetchHistory();
  }, [token]);

  // Auto-poll history while any report is processing in the background. Polling pauses when
  // the app is hidden, backs off from 3s to 30s, and gives up after 10 minutes.
  const processingKey = history
    .filter((r: any) => r.status === 'Processing')
    .map((r: any) => r._id)
    .join(',');
  const [pollIntervalMs, setPollIntervalMs] = useState<number>(POLL_INITIAL_MS);
  const [pollTimedOut, setPollTimedOut] = useState<boolean>(false);
  const pollStartedAtRef = useRef<number>(0);

  useEffect(() => {
    // New set of processing reports: restart the polling window
    pollStartedAtRef.current = Date.now();
    setPollIntervalMs(POLL_INITIAL_MS);
    setPollTimedOut(false);
  }, [processingKey]);

  const pollProcessingReports = async () => {
    if (!token) return;
    if (Date.now() - pollStartedAtRef.current > POLL_MAX_DURATION_MS) {
      setPollTimedOut(true);
      return;
    }
    setPollIntervalMs((prev) => Math.min(Math.round(prev * POLL_BACKOFF_FACTOR), POLL_MAX_MS));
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
                    msgText = t('reportsUpload.loadedReadings', { count, file: updated.fileName }, `Successfully loaded ${count} glucose readings from "${updated.fileName}".`);
                  } else if (hasSummary) {
                    msgText = t('reportsUpload.importedAgp', { file: updated.fileName }, `Successfully imported LibreView AGP pattern & summary metrics from "${updated.fileName}".`);
                  } else {
                    msgText = t('reportsUpload.processed', { file: updated.fileName }, `Successfully processed "${updated.fileName}".`);
                  }

                  showToast(msgText, 'success');
                  setMessage({ text: msgText, isError: false });
                } else if (updated && updated.status === 'Failed') {
                  const reason = updated.errorMessage || t('reportsUpload.parsingError', 'Parsing error');
                  showToast(t('reportsUpload.processingFailedToast', { reason }, `Report processing failed: ${reason}`), 'error');
                  setMessage({ text: t('reportsUpload.failedPrefix', { reason }, `Failed: ${reason}`), isError: true });
                }
              }
            });
            setHistory(newHistory);
          }
        } catch (_) {}
  };

  useVisiblePolling(
    pollProcessingReports,
    pollIntervalMs,
    !!processingKey && !!token && !pollTimedOut,
    { immediate: false }
  );

  const fetchHistory = async () => {
    if (!token) {
      setHistoryLoading(false);
      return;
    }
    setHistoryLoading(true);
    setHistoryError(false);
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
      } else {
        setHistoryError(true);
      }
    } catch (err) {
      console.error('Error fetching upload history:', err);
      setHistoryError(true);
    } finally {
      setHistoryLoading(false);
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

    if (file.size > MAX_REPORT_UPLOAD_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      const maxMb = MAX_REPORT_UPLOAD_BYTES / (1024 * 1024);
      const text = t('reportsUpload.fileTooLarge', { size: sizeMb, max: maxMb }, `This file is too large (${sizeMb} MB). Please upload a report smaller than ${maxMb} MB.`);
      showToast(text, 'error');
      setMessage({ text, isError: true });
      return;
    }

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

      // Proxies can answer with HTML (e.g. 413 Request Entity Too Large): never let JSON parsing mask the status
      const data = await response.json().catch(() => null);

      if (response.ok && data) {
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
          msgText = t('reportsUpload.loadedReadings', { count: pointReadingsCount, file: file.name }, `Successfully loaded ${pointReadingsCount} glucose readings from "${file.name}".`);
        } else if (hasSummaryData) {
          msgText = t('reportsUpload.importedAgp', { file: file.name }, `Successfully imported LibreView AGP pattern & summary metrics from "${file.name}".`);
        } else {
          msgText = t('reportsUpload.processed', { file: file.name }, `Successfully processed "${file.name}".`);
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
      } else if (response.status === 413) {
        const maxMb = MAX_REPORT_UPLOAD_BYTES / (1024 * 1024);
        const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
        throw new Error(data?.message || t('reportsUpload.fileTooLarge', { size: sizeMb, max: maxMb }, `This file is too large (${sizeMb} MB). Please upload a report smaller than ${maxMb} MB.`));
      } else if (!data) {
        throw new Error(t('reportsUpload.uploadFailedStatus', { status: response.status }, `Upload failed (error ${response.status}). Please try again.`));
      } else {
        throw new Error(data.message || data.error || t('reportsUpload.failedToParse', 'Failed to parse file.'));
      }
    } catch (err: any) {
      const errText = err.message || t('reportsUpload.errorDuringParsing', 'Error occurred during parsing.');
      showToast(errText, 'error');
      setMessage({ text: errText, isError: true });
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

  const cardCls = 'bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/70 dark:border-slate-800 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)]';
  const processedCount = history.filter((r: any) => r.status === 'Processed').length;
  const processingCount = history.filter((r: any) => r.status === 'Processing').length;
  const failedCount = history.filter((r: any) => r.status === 'Failed').length;

  if (showUpgradePrompt) {
    return (
      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="pb-24 pt-12 px-6 max-w-5xl mx-auto bg-slate-50 dark:bg-slate-950 min-h-[80vh] flex flex-col items-center justify-center text-center"
      >
        <div className={`${cardCls} p-5 w-full max-w-sm flex flex-col items-center`}>
          <div className="h-10 w-10 bg-blue-50 dark:bg-blue-500/15 text-primary dark:text-blue-300 rounded-xl flex items-center justify-center mb-4">
            <CreditCard className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{isIOSAppStoreBlocked ? t('reports.featureUnavailable', 'Feature Unavailable') : t('reports.premiumFeatureLocked', 'Premium Feature Locked')}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-xs mt-1.5 mb-5">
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
              className="w-full h-10 px-4 bg-primary hover:bg-primary-dark text-white text-sm font-semibold rounded-xl transition-colors whitespace-nowrap truncate"
            >
              {t('reports.viewSubscriptionPlans', 'View Subscription Plans')}
            </button>
          )}
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="pb-36 pt-4 px-4 max-w-5xl mx-auto bg-slate-50 dark:bg-slate-950 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100"
    >
      {/* Page header */}
      <motion.div 
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1, duration: 0.4 }}
        className="mb-5 flex items-start justify-between gap-2.5"
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-primary dark:text-blue-300 flex items-center justify-center shrink-0">
            <FileText className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 leading-tight">{t('reports.title')}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              {t('reports.uploadHint')}
            </p>
          </div>
        </div>
        <button
          onClick={fetchHistory}
          className="h-9 w-9 shrink-0 flex items-center justify-center bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl transition-colors text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          title={t('common.refresh')}
        >
          <RefreshCw className="h-4 w-4" />
        </button>
      </motion.div>

      {/* Summary tiles */}
      <div className="grid grid-cols-3 gap-2.5 mb-5">
        <div className="rounded-2xl border p-3 bg-blue-50/70 border-blue-200/80 dark:bg-blue-500/10 dark:border-blue-500/25">
          <p className="text-xs font-medium text-blue-700 dark:text-blue-300 truncate">{t('reports.summaryTotal', 'Reports')}</p>
          <p className="text-2xl font-semibold text-slate-900 dark:text-slate-100 mt-1 leading-none">{history.length}</p>
        </div>
        <div className="rounded-2xl border p-3 bg-emerald-50/70 border-emerald-200/80 dark:bg-emerald-500/10 dark:border-emerald-500/25">
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300 truncate">{t('reports.summaryProcessed', 'Processed')}</p>
          <p className="text-2xl font-semibold text-slate-900 dark:text-slate-100 mt-1 leading-none">{processedCount}</p>
        </div>
        <div className={`rounded-2xl border p-3 ${failedCount > 0 ? 'bg-rose-50/70 border-rose-200/80 dark:bg-rose-500/10 dark:border-rose-500/25' : 'bg-amber-50/70 border-amber-200/80 dark:bg-amber-500/10 dark:border-amber-500/25'}`}>
          <p className={`text-xs font-medium truncate ${failedCount > 0 ? 'text-rose-700 dark:text-rose-300' : 'text-amber-700 dark:text-amber-300'}`}>
            {failedCount > 0 ? t('reports.failed', 'Failed') : t('reports.processing', 'Processing')}
          </p>
          <p className="text-2xl font-semibold text-slate-900 dark:text-slate-100 mt-1 leading-none">{failedCount > 0 ? failedCount : processingCount}</p>
        </div>
      </div>

      {/* Upload card */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.4 }}
        className={`${cardCls} p-4 mb-5 relative overflow-hidden`}
      >
        {!features?.unlimitedReports && (
          <div className="absolute inset-0 z-10 bg-white/90 dark:bg-slate-900/95 rounded-2xl flex flex-col items-center justify-center p-4">
            <div className="text-center max-w-xs flex flex-col items-center">
              <div className="h-9 w-9 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center mb-2.5">
                <Lock className="h-5 w-5" />
              </div>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">{isIOSAppStoreBlocked ? t('reports.featureUnavailable', 'Feature Unavailable') : t('reports.premiumFeature', 'Premium Feature')}</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-3">
                {isIOSAppStoreBlocked ? t('reports.featureUnavailableIOS', 'This feature is currently unavailable on iOS.') : t('reports.upgradePlanToImport', 'Upgrade to a premium plan to import new CGM reports.')}
              </p>
              {!isIOSAppStoreBlocked && (
                <button
                  type="button"
                  onClick={() => setShowUpgradePrompt(true)}
                  className="h-10 px-4 bg-primary hover:bg-primary-dark text-white text-sm font-semibold rounded-xl transition-colors whitespace-nowrap"
                >
                  {t('reports.upgradePlanBtn', 'Upgrade Plan')}
                </button>
              )}
            </div>
          </div>
        )}
        <div className="flex items-center gap-2.5 mb-3">
          <div className="h-9 w-9 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-primary dark:text-blue-300 flex items-center justify-center shrink-0">
            <Upload className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{t('reports.uploadCgmData')}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t('reports.supportsCsvPdf', 'Supports CSV & PDF exports')}</p>
          </div>
        </div>
        
        <form onSubmit={handleUploadSubmit} className="space-y-3">
          <div className="relative cursor-pointer border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800/50 px-4 py-6 transition-colors hover:bg-blue-50/50 dark:hover:bg-slate-800 hover:border-primary/50 text-center flex flex-col items-center justify-center">
            <input
              id="report-input"
              type="file"
              accept=".csv,.pdf"
              onChange={handleFileChange}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              disabled={uploading}
            />
            <div className="flex flex-col items-center min-w-0 w-full">
              <div className="h-9 w-9 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700 text-primary dark:text-blue-300 flex items-center justify-center mb-2.5">
                <FileUp className="h-5 w-5" />
              </div>
              {file ? (
                <div className="text-sm font-medium text-slate-800 dark:text-slate-200 max-w-full truncate">
                  {file.name}
                </div>
              ) : (
                <>
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{t('reports.dragAndDrop')}</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">{t('reports.supportsCsvPdf', 'Supports CSV & PDF exports')}</span>
                </>
              )}
            </div>
          </div>

          {message && (
            <div className={`p-3 text-xs rounded-xl border flex items-start gap-2.5 ${
              message.isError 
                ? 'bg-rose-50/70 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-200/80 dark:border-rose-500/25' 
                : 'bg-emerald-50/70 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-500/25'
            }`}>
              <div className="shrink-0 pt-0.5">
                {message.isError ? <AlertCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
              </div>
              <div className="flex-1 leading-relaxed min-w-0 break-words">
                {message.text}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={!file || uploading}
            className="w-full h-10 px-4 bg-primary hover:bg-primary-dark text-white font-semibold text-sm rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                <span className="truncate">{t('common.loading')}</span>
              </>
            ) : (
              <>
                <Upload className="h-4 w-4 shrink-0" />
                <span className="truncate">{t('reports.uploadCgmData')}</span>
              </>
            )}
          </button>
        </form>
      </motion.div>


      {/* ── 1-Page Doctor & Clinical Consultation PDF Export ── */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25, duration: 0.4 }}
        className={`${cardCls} p-4 mb-5`}
      >
        <div className="flex items-start gap-2.5 mb-3">
          <div className="h-9 w-9 rounded-xl bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 flex items-center justify-center shrink-0">
            <FileBarChart className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap mb-1">
              <span className="text-[11px] font-medium text-cyan-700 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-500/15 px-2 py-0.5 rounded-full whitespace-nowrap">
                {t('reports.clinicalExport', 'Clinical Export')}
              </span>
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full whitespace-nowrap">{t('reports.onePagePdf', '1-Page PDF')}</span>
            </div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
              {t('reports.doctorSummaryTitle', 'Doctor & Dietician Consultation Summary')}
            </h3>
          </div>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">
          {t('reports.doctorSummaryDesc', 'One-click clinical overview combining 14-day Time-in-Range (TIR), average blood glucose, and daily habit defense adherence.')}
        </p>
        <button
          onClick={() => {
            setExportRange('week');
            handleDownloadUserReport('week');
          }}
          disabled={isGeneratingUserReport}
          className="w-full h-10 px-4 bg-primary hover:bg-primary-dark disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap min-w-0"
        >
          {isGeneratingUserReport ? (
            <Loader2 className="h-4 w-4 animate-spin shrink-0" />
          ) : (
            <Download className="h-4 w-4 shrink-0" />
          )}
          <span className="truncate">{isGeneratingUserReport ? t('sub.generatingPdf', 'Generating PDF...') : t('reports.exportDoctorSummaryPdf', 'Export 1-Page Doctor Summary PDF')}</span>
          {!isGeneratingUserReport && <ArrowRight className="h-4 w-4 shrink-0" />}
        </button>
      </motion.div>

      {/* Export Custom PDF Report Card */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.4 }}
        className={`${cardCls} p-4 mb-5`}
      >
        <div className="flex items-start gap-2.5 mb-3">
          <div className="h-9 w-9 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-primary dark:text-blue-300 flex items-center justify-center shrink-0">
            <DownloadCloud className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">{t('reports.exportCustomPdf', 'Export Custom Health Summary PDF')}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
              {t('reports.exportCustomDesc', 'Generate a comprehensive PDF report with your matched food and glucose trends over custom date ranges.')}
            </p>
          </div>
        </div>
        {/* Range segmented control */}
        <div className="-mx-1 px-1 overflow-x-auto mb-3">
          <div className="inline-flex min-w-full p-1 gap-1 rounded-xl bg-slate-100 dark:bg-slate-800">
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
                className={`flex-1 h-8 px-2.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  exportRange === value
                    ? 'bg-white dark:bg-slate-900 text-primary dark:text-blue-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Custom date range */}
        {exportRange === 'custom' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
            <label className="flex items-center gap-2 h-10 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl min-w-0">
              <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">{t('reports.from', 'From')}</span>
              <input
                type="date"
                value={exportCustomFrom}
                max={exportCustomTo || getTodayStr()}
                onChange={(e) => setExportCustomFrom(e.target.value)}
                className="text-xs text-slate-800 dark:text-slate-200 bg-transparent focus:outline-none border-none cursor-pointer flex-1 min-w-0"
              />
            </label>
            <label className="flex items-center gap-2 h-10 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl min-w-0">
              <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">{t('reports.to', 'To')}</span>
              <input
                type="date"
                value={exportCustomTo}
                min={exportCustomFrom}
                max={getTodayStr()}
                onChange={(e) => setExportCustomTo(e.target.value)}
                className="text-xs text-slate-800 dark:text-slate-200 bg-transparent focus:outline-none border-none cursor-pointer flex-1 min-w-0"
              />
            </label>
          </div>
        )}

        <button
          onClick={() => handleDownloadUserReport()}
          disabled={isGeneratingUserReport}
          className="w-full h-10 px-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 text-slate-800 dark:text-slate-100 text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
        >
          {isGeneratingUserReport ? (
            <Loader2 className="h-4 w-4 animate-spin shrink-0 text-primary" />
          ) : (
            <Download className="h-4 w-4 shrink-0 text-primary dark:text-blue-300" />
          )}
          <span className="truncate">{isGeneratingUserReport ? t('sub.generatingPdf', 'Generating PDF...') : t('reports.downloadPdf', 'Download PDF')}</span>
        </button>
      </motion.div>

      {/* Upload History list */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4, duration: 0.4 }}
      >
        <div className="flex items-end justify-between gap-2 mb-3 px-0.5">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t('reports.reportHistory', 'Report History')}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t('reports.historyCaption', 'Your uploaded CGM files')}</p>
          </div>
          <History className="h-4 w-4 text-slate-400 shrink-0 mb-0.5" />
        </div>

        {history.length === 0 && historyLoading ? (
          <div className={`${cardCls} divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden`} aria-busy="true">
            {[0, 1, 2].map(i => (
              <div key={i} className="flex items-center gap-2.5 px-4 py-3 min-h-[3.5rem] animate-pulse">
                <div className="h-9 w-9 rounded-xl bg-slate-100 dark:bg-slate-800 shrink-0" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="h-3 w-2/3 rounded bg-slate-100 dark:bg-slate-800" />
                  <div className="h-2.5 w-1/3 rounded bg-slate-100 dark:bg-slate-800" />
                </div>
              </div>
            ))}
          </div>
        ) : history.length === 0 && historyError ? (
          <div className={`${cardCls} p-5 flex flex-col items-center text-center`}>
            <div className="h-10 w-10 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 flex items-center justify-center mb-3">
              <AlertCircle className="h-6 w-6" />
            </div>
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              {t('reports.historyLoadFailed', "Couldn't load your reports.")}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">{t('reports.historyLoadFailedCaption', 'Check your connection and try again.')}</p>
            <button
              type="button"
              onClick={fetchHistory}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <RefreshCw className="h-4 w-4" />
              {t('common.retry', 'Retry')}
            </button>
          </div>
        ) : history.length === 0 ? (
          <div className={`${cardCls} p-5 flex flex-col items-center text-center`}>
            <div className="h-10 w-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center mb-3">
              <FileText className="h-6 w-6" />
            </div>
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              {t('reports.noReportsYet', 'No reports uploaded yet.')}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">{t('reports.emptyCaption', 'Upload a CSV or PDF export from your CGM app to see it here.')}</p>
          </div>
        ) : (
          <div className={`${cardCls} divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden`}>
            {history.map((report) => {
              const isPdf = /\.pdf$/i.test(report.fileName || '');
              return (
              <motion.div 
                key={report._id} 
                className="flex items-center gap-2.5 px-4 py-3 min-h-[3.5rem]"
              >
                <div className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${isPdf ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300' : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'}`}>
                  <FileText className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate" title={report.fileName}>
                    {report.fileName}
                  </h4>
                  <span className="text-xs text-slate-500 dark:text-slate-400 block mt-0.5 truncate">
                    {new Date(report.updatedAt || report.createdAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    {report.status === 'Processed' && (
                      <>
                        {report.parsedReadingsCount > 0 ? (
                          <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 inline-flex items-center bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 rounded-full whitespace-nowrap">
                            <CheckCircle2 className="h-3 w-3 mr-1 shrink-0" />
                            {report.parsedReadingsCount} {t('reports.readingsCount', 'readings')}
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium text-blue-700 dark:text-blue-300 inline-flex items-center bg-blue-50 dark:bg-blue-500/15 px-2 py-0.5 rounded-full whitespace-nowrap">
                            <CheckCircle2 className="h-3 w-3 mr-1 shrink-0" />
                            {report.hourlyPatternSummaries && report.hourlyPatternSummaries.length > 0
                              ? `${report.hourlyPatternSummaries.length} ${t('reports.medianPoints', 'median points')}`
                              : report.dailySummaries && report.dailySummaries.length > 0
                                ? `${report.dailySummaries.length} ${t('reports.dailySummariesCount', 'daily summaries')}`
                                : t('reports.agpSummaryData', 'AGP Summary Data')}
                          </span>
                        )}
                        {report.detectedReportType && (
                          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full whitespace-nowrap">
                            {report.detectedReportType === 'LIBRE_WEBSITE_AGP_DAILY_LOG' ? t('reports.libreViewPdf', 'LibreView PDF') : t('reports.scannedDailyLog', 'Scanned Daily Log')}
                          </span>
                        )}
                      </>
                    )}
                    {report.status === 'Processing' && (
                      <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300 inline-flex items-center bg-amber-50 dark:bg-amber-500/15 px-2 py-0.5 rounded-full whitespace-nowrap">
                        <Loader2 className="h-3 w-3 mr-1 shrink-0 animate-spin" />
                        {t('reports.processing', 'Processing')}
                      </span>
                    )}
                    {report.status === 'Failed' && (
                      <span className="text-[11px] font-medium text-rose-700 dark:text-rose-300 inline-flex items-center bg-rose-50 dark:bg-rose-500/15 px-2 py-0.5 rounded-full whitespace-nowrap" title={report.errorMessage}>
                        <XCircle className="h-3 w-3 mr-1 shrink-0" />
                        {t('reports.failed', 'Failed')}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center shrink-0 -mr-1.5">
                  {features?.exportReports && (
                    <button
                      onClick={() => handleDownloadReport(report._id, report.fileName)}
                      disabled={downloadingReportId === report._id}
                      className="h-9 w-9 flex items-center justify-center rounded-lg text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-primary dark:hover:text-blue-300 transition-colors disabled:opacity-50 cursor-pointer"
                      title={t('downloadOriginalReport')}
                    >
                      {downloadingReportId === report._id ? (
                        <Loader2 className="h-4 w-4 animate-spin text-primary" />
                      ) : (
                        <Download className="h-4 w-4" />
                      )}
                    </button>
                  )}
                  <button
                    onClick={() => handleReprocess(report._id)}
                    disabled={reprocessingId === report._id || report.status === 'Processing'}
                    className="h-9 w-9 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 disabled:opacity-50 shrink-0"
                    title={t('reprocessReport')}
                  >
                    <RefreshCw className={`h-4 w-4 ${reprocessingId === report._id ? 'animate-spin' : ''}`} />
                  </button>
                  <button
                    onClick={() => setReportToDelete({ id: report._id, name: report.fileName })}
                    disabled={deletingId === report._id}
                    className="h-9 w-9 flex items-center justify-center hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-lg transition-colors text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-300 disabled:opacity-50 shrink-0"
                    title={t('deleteReportAction')}
                  >
                    {deletingId === report._id
                      ? <Loader2 className="h-4 w-4 animate-spin" />
                      : <Trash2 className="h-4 w-4" />}
                  </button>
                </div>
              </motion.div>
              );
            })}
          </div>
        )}
      </motion.div>

      {/* Delete Confirmation Modal */}
      {reportToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 w-full max-w-sm border border-slate-200/70 dark:border-slate-800 shadow-xl animate-scaleIn text-slate-800 dark:text-slate-100 text-center">
            <div className="mx-auto h-10 w-10 bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 rounded-xl flex items-center justify-center mb-3">
              <Trash2 className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">{t('reports.deleteReportConfirmTitle', 'Delete Report?')}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-5 break-words">
              {t('reports.deleteReportConfirmDesc', 'Are you sure you want to delete {{name}}? This action cannot be undone.').replace('{{name}}', reportToDelete.name)}
            </p>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setReportToDelete(null)}
                className="flex-1 min-w-0 h-10 px-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold rounded-xl transition-colors whitespace-nowrap truncate"
              >
                {t('common.cancel', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={confirmDeleteReport}
                className="flex-1 min-w-0 h-10 px-3 bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold rounded-xl transition-colors whitespace-nowrap truncate"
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
