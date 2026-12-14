import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Send, Loader2, Stethoscope, Clock, CheckCircle2, Plus, RefreshCw, MessageSquare, ChevronDown, User, ShieldCheck, CreditCard, AlertTriangle, UploadCloud, ArrowRight, Maximize2, ExternalLink, Download, Eye } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { loadRazorpay } from '../utils/loadRazorpay';
import { API_BASE_URL } from '../config/api';
import { apiFetch } from '../utils/apiFetch';
import HealthBandPattern from './ui/HealthBandPattern';

interface PatientQuery {
  _id: string;
  subject: string;
  category: string;
  question: string;
  status: 'pending' | 'answered';
  isPaid?: boolean;
  amountPaid?: number;
  isFreeQuotaUsed?: boolean;
  adminReply?: string;
  repliedBy?: string;
  repliedAt?: string;
  allowImageUpload?: boolean;
  patientImageUrl?: string;
  createdAt: string;
}

interface QuotaStatus {
  isSubscribed: boolean;
  planName: string;
  billingCycle: 'monthly' | 'yearly';
  totalFreeQuestions: number;
  freeQuestionsUsed: number;
  remainingFreeQuestions: number;
  questionFee: number;
  isSandbox: boolean;
  razorpayKeyId?: string;
  enableGlobalImageUpload?: boolean;
}

interface AskMitoDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateToTab?: (tab: string) => void;
}

const QUESTION_CATEGORIES = [
  'CGM & Glucose Reports',
  'Anti-Cancer Nutrition & Diet',
  'Circadian Fasting Protocol',
  'PCOS & Hormonal Health',
  'Hypertension & Blood Pressure',
  'Parkinson\'s & Motor Health',
  'Sleep & Recovery',
  'General Medical / App Query',
  'Others'
];

const LOCALE_MAP: Record<string, string> = {
  en: 'en-US',
  ta: 'ta-IN',
  te: 'te-IN',
  kn: 'kn-IN',
  hi: 'hi-IN'
};

export const AskMitoDrawer: React.FC<AskMitoDrawerProps> = ({ isOpen, onClose }) => {
  const { token, user } = useAuth();
  const { language, t } = useLanguage();
  const activeLocale = LOCALE_MAP[language] || 'en-US';
  const apiUrl = API_BASE_URL;

  // State
  const [queries, setQueries] = useState<PatientQuery[]>([]);
  const [loadingQueries, setLoadingQueries] = useState<boolean>(false);
  const [showNewQuestionModal, setShowNewQuestionModal] = useState<boolean>(false);
  const [quotaStatus, setQuotaStatus] = useState<QuotaStatus | null>(null);
  
  // Form State
  const [newSubject, setNewSubject] = useState<string>('');
  const [newCategory, setNewCategory] = useState<string>('CGM & Glucose Reports');
  const [customCategory, setCustomCategory] = useState<string>('');
  const [newQuestion, setNewQuestion] = useState<string>('');
  const [patientImageUrl, setPatientImageUrl] = useState<string>('');
  const [imageUploading, setImageUploading] = useState<boolean>(false);
  const [submittingQuestion, setSubmittingQuestion] = useState<boolean>(false);
  const [submitSuccessMsg, setSubmitSuccessMsg] = useState<string | null>(null);
  const [questionError, setQuestionError] = useState<string | null>(null);
  const [viewingImage, setViewingImage] = useState<string | null>(null);

  // Helper to open images safely (including data URIs) without Chrome top-level block
  const openImageSafely = (imageUrl: string | null) => {
    if (!imageUrl) return;
    if (imageUrl.startsWith('data:')) {
      try {
        const arr = imageUrl.split(',');
        const mime = arr[0].match(/:(.*?);/)?.[1] || 'image/png';
        const bstr = atob(arr[1]);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        while (n--) {
          u8arr[n] = bstr.charCodeAt(n);
        }
        const blob = new Blob([u8arr], { type: mime });
        const blobUrl = URL.createObjectURL(blob);
        const win = window.open(blobUrl, '_blank', 'noopener,noreferrer');
        if (!win) {
          const a = document.createElement('a');
          a.href = blobUrl;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        }
        setTimeout(() => URL.revokeObjectURL(blobUrl), 120000);
        return;
      } catch (e) {
        console.error('Failed to convert data URL to blob:', e);
      }
    }
    window.open(imageUrl, '_blank', 'noopener,noreferrer');
  };

  // Helper to download diagnostic report safely
  const downloadImageSafely = (imageUrl: string | null, filename = 'diagnostic-report.png') => {
    if (!imageUrl) return;
    try {
      let downloadUrl = imageUrl;
      let cleanup = false;
      if (imageUrl.startsWith('data:')) {
        const arr = imageUrl.split(',');
        const mime = arr[0].match(/:(.*?);/)?.[1] || 'image/png';
        const bstr = atob(arr[1]);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        while (n--) {
          u8arr[n] = bstr.charCodeAt(n);
        }
        const blob = new Blob([u8arr], { type: mime });
        downloadUrl = URL.createObjectURL(blob);
        cleanup = true;
      }
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      if (cleanup) {
        setTimeout(() => URL.revokeObjectURL(downloadUrl), 60000);
      }
    } catch (e) {
      console.error('Error downloading image:', e);
    }
  };

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      alert(t('fileSizeExceedsLimit', 'File size exceeds 15MB limit.'));
      return;
    }

    setImageUploading(true);

    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 1600;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const compressed = canvas.toDataURL('image/jpeg', 0.82);
            setPatientImageUrl(compressed);
          } else {
            setPatientImageUrl(event.target?.result as string);
          }
          setImageUploading(false);
        };
        img.onerror = () => {
          setPatientImageUrl(event.target?.result as string);
          setImageUploading(false);
        };
        img.src = event.target?.result as string;
      };
      reader.onerror = () => {
        setImageUploading(false);
        alert(t('failedToReadImage', 'Failed to read file. Please try another image.'));
      };
      reader.readAsDataURL(file);
    } else {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPatientImageUrl(reader.result as string);
        setImageUploading(false);
      };
      reader.onerror = () => {
        setImageUploading(false);
        alert(t('failedToReadImage', 'Failed to read file. Please try another image.'));
      };
      reader.readAsDataURL(file);
    }
  };

  // Fetch Patient's Consultations
  const fetchMyQueries = async () => {
    if (!token) return;
    setLoadingQueries(true);
    try {
      const res = await apiFetch(`${apiUrl}/ask-mito/my-queries`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setQueries(data || []);
      }
    } catch (err) {
      console.error('Error fetching consultations:', err);
    } finally {
      setLoadingQueries(false);
    }
  };

  // Fetch Quota Status & Fee
  const fetchQuotaStatus = async () => {
    if (!token) return;
    try {
      const res = await apiFetch(`${apiUrl}/ask-mito/quota-status`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setQuotaStatus(data);
      }
    } catch (err) {
      console.error('Error fetching quota status:', err);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchMyQueries();
      fetchQuotaStatus();
    }
  }, [isOpen]);

  // Final Query Submitter (handles either free quota or verified payment details)
  const submitFinalQuery = async (paymentDetails?: any) => {
    if (!newSubject.trim() || !newQuestion.trim() || !token) return;

    const finalCategory = newCategory === 'Others' && customCategory.trim()
      ? `Other: ${customCategory.trim()}`
      : newCategory;

    setSubmittingQuestion(true);
    setSubmitSuccessMsg(null);
    try {
      const res = await apiFetch(`${apiUrl}/ask-mito/queries`, {
        timeoutMs: 180000, // AI / large-payload request: allow longer than the 20s default
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          subject: newSubject.trim(),
          category: finalCategory,
          question: newQuestion.trim(),
          userName: (user as any)?.name || 'Patient',
          userEmail: (user as any)?.email || '',
          patientImageUrl: patientImageUrl || undefined,
          paymentDetails,
          language: language || 'en'
        })
      });

      if (res.ok) {
        setNewSubject('');
        setCustomCategory('');
        setNewQuestion('');
        setPatientImageUrl('');
        setShowNewQuestionModal(false);
        setSubmitSuccessMsg('Submitted! Our clinical team will review and reply within 48 hours.');
        fetchMyQueries();
        fetchQuotaStatus();
        setTimeout(() => setSubmitSuccessMsg(null), 7000);
      } else {
        const data = await res.json();
        alert(data.message || 'Failed to submit question. Please try again.');
      }
    } catch (err) {
      console.error('Error submitting question:', err);
      alert(t('errorSubmittingQuestion'));
    } finally {
      setSubmittingQuestion(false);
    }
  };

  // Submit Question Handler (determines free quota vs ₹100 payment flow)
  const handleQuestionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubject.trim() || !newQuestion.trim() || !token) return;

    if (newCategory === 'Others' && !customCategory.trim()) {
      alert(t('specifyHealthCategory'));
      return;
    }

    // 1. If user has free question quota remaining on active subscription, submit immediately (₹0)
    if (quotaStatus && quotaStatus.remainingFreeQuestions > 0) {
      await submitFinalQuery();
      return;
    }

    // 2. Otherwise, initiate paid order for ₹100
    setSubmittingQuestion(true);
    try {
      const orderRes = await apiFetch(`${apiUrl}/ask-mito/create-order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });

      if (!orderRes.ok) {
        throw new Error('Failed to initiate consultation order.');
      }

      const orderData = await orderRes.json();

      if (orderData.gateway === 'razorpay' && (await loadRazorpay())) {
        const options = {
          key: orderData.keyId,
          amount: orderData.amount, // amount in paise from Razorpay order
          currency: orderData.currency || 'INR',
          name: 'Mito Reboot',
          description: 'Doctor Consultation Question (48h Reply SLA)',
          order_id: orderData.orderId,
          handler: async (response: any) => {
            await submitFinalQuery({
              gateway: 'razorpay',
              orderId: response.razorpay_order_id,
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature
            });
          },
          prefill: {
            name: (user as any)?.name || 'Patient',
            email: (user as any)?.email || '',
            contact: (user as any)?.phone || ''
          },
          theme: { color: '#2563EB' },
          retry: {
            enabled: true,
            max_count: 4
          },
          modal: {
            backdropclose: false,
            escape: false,
            handleback: false,
            ondismiss: () => {
              setSubmittingQuestion(false);
            }
          }
        };

        const rzp = new (window as any).Razorpay(options);
        rzp.on('payment.failed', (resp: any) => {
          console.warn('[AskMito] Razorpay payment failed event:', resp?.error);
          setQuestionError(resp?.error?.description || resp?.error?.reason || 'Payment could not be completed.');
          setSubmittingQuestion(false);
        });
        rzp.open();
      } else {
        // Mock gateway instant sandbox payment
        await submitFinalQuery({
          gateway: 'mock',
          orderId: orderData.orderId,
          paymentId: `mock_pay_${Date.now()}`
        });
      }
    } catch (err: any) {
      console.error('Payment error:', err);
      alert(err.message || 'Error initializing consultation payment.');
      setSubmittingQuestion(false);
    }
  };

  if (!isOpen) return null;

  const hasFreeQuota = (quotaStatus?.remainingFreeQuestions ?? 0) > 0;
  const questionFee = quotaStatus?.questionFee ?? 100;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/50 transition-opacity"
      />

      {/* Panel: full-height sheet on phones, centred dialog on larger screens */}
      <motion.div
        initial={{ y: '100%', opacity: 0.6 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: '100%', opacity: 0.6 }}
        transition={{ type: 'spring', damping: 30, stiffness: 320 }}
        className="relative w-full sm:max-w-lg h-[100dvh] max-h-[100dvh] sm:h-auto sm:max-h-[88dvh] bg-slate-50 dark:bg-slate-950 flex flex-col z-10 overflow-hidden font-sans sm:rounded-2xl sm:border sm:border-slate-200 sm:dark:border-slate-800 sm:shadow-xl"
      >
        {/* Header */}
        <div className="bg-white/95 dark:bg-slate-950/95 border-b border-slate-200/70 dark:border-slate-800 text-slate-900 dark:text-white px-4 pt-[max(env(safe-area-inset-top),14px)] pb-3 shrink-0 z-20">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-xl bg-primary text-white flex items-center justify-center shrink-0">
                <Stethoscope className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white leading-tight truncate">
                  {t('askMito.doctorConsultation', 'Ask Expert • Doctor Consultation')}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {t('askUi.subtitle', 'Certified specialists • Reply within 48h')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => {
                  fetchMyQueries();
                  fetchQuotaStatus();
                }}
                className="h-9 w-9 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 active:scale-95 flex items-center justify-center transition-colors cursor-pointer"
                title={t('common.refresh')}
                aria-label={t('common.refresh')}
              >
                <RefreshCw className={`h-4 w-4 ${loadingQueries ? 'animate-spin' : ''}`} />
              </button>
              <button
                onClick={onClose}
                className="h-9 w-9 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 active:scale-95 flex items-center justify-center transition-colors cursor-pointer"
                aria-label={t('close', 'Close')}
              >
                <X className="h-[18px] w-[18px]" />
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {/* Intro — blue band joined to the header (₹100 offer) + overlapping action card */}
          <div>
          <div className="relative overflow-hidden bg-blue-50 dark:bg-slate-900 text-slate-900 dark:text-white -mx-4 -mt-4 px-5 pt-3 pb-14 rounded-b-[20px] border-b border-blue-100 dark:border-slate-800">
            <HealthBandPattern className="!text-primary dark:!text-blue-400" />
            <div className="relative flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-white dark:bg-slate-800 border border-blue-100 dark:border-slate-700 text-primary dark:text-blue-300 px-2 py-0.5 rounded-full">
                  <ShieldCheck className="h-3 w-3" />
                  {t('askUi.clinicalSpecialist', 'Clinical specialist')}
                </span>
                <h4 className="text-lg font-bold text-slate-900 dark:text-white leading-snug mt-2.5">
                  {t('askUi.heroTitle', 'Ask expert your medical query at 100 rupees')}
                </h4>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  {t('askUi.heroDesc', 'Get certified medical specialists to review your CGMs, blood reports, symptoms & medications with detailed clinical advice.')}
                </p>
              </div>
              <div className="text-right shrink-0 rounded-2xl bg-white dark:bg-slate-800 border border-blue-100 dark:border-slate-700 px-3 py-2">
                <div className="text-2xl font-bold text-primary dark:text-blue-300 tabular-nums leading-none">₹100</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{t('askUi.perQuery', 'per query')}</div>
              </div>
            </div>
          </div>

            <div className="relative z-10 -mt-10 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-3.5 pl-4 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.18)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 min-w-0">
                <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
                <span className="truncate">{t('askUi.specialistsOnline', 'Specialists online • 48h SLA')}</span>
              </div>
              <button
                type="button"
                onClick={() => setShowNewQuestionModal(true)}
                className="h-10 px-4 shrink-0 whitespace-nowrap bg-primary hover:bg-primary-dark active:scale-95 text-white text-sm font-semibold rounded-xl transition-colors flex items-center gap-1 cursor-pointer"
              >
                <span>{t('askUi.askQueryNow', 'Ask now')}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Plan Quota or Per-Question Fee Banner */}
          {quotaStatus && (
            hasFreeQuota ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm rounded-2xl p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300 flex items-center justify-center shrink-0">
                    <Stethoscope size={18} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {t('askMito.freeQuestionsRemaining', { count: quotaStatus.remainingFreeQuestions }, `${quotaStatus.remainingFreeQuestions} Free Question${quotaStatus.remainingFreeQuestions > 1 ? 's' : ''} Remaining`)}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {t('askMito.includedSubscriptionSla', 'Included with your subscription • 48h Response SLA')}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-semibold px-2 py-0.5 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300 rounded-full shrink-0">
                  {t('common.free', 'FREE')}
                </span>
              </div>
            ) : (
              <div
                onClick={() => setShowNewQuestionModal(true)}
                className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm rounded-2xl p-3.5 flex items-center justify-between gap-3 cursor-pointer hover:border-blue-300 dark:hover:border-blue-700 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-9 w-9 rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300 flex items-center justify-center shrink-0">
                    <CreditCard size={18} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {t('askUi.feeBannerTitle', 'Pay only ₹100 per question')}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {t('askMito.verifiedClinicalReview', 'Verified Clinical Review within 48 hours')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowNewQuestionModal(true);
                  }}
                  className="h-8 px-3 text-xs font-semibold whitespace-nowrap border border-slate-200 dark:border-slate-700 text-primary dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-500/10 rounded-lg shrink-0 cursor-pointer active:scale-95 transition-colors"
                >
                  {t('askMito.askNow', 'Ask Now')}
                </button>
              </div>
            )
          )}

          {/* Success Banner */}
          {submitSuccessMsg && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-3.5 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-2xl text-emerald-800 dark:text-emerald-200 text-sm flex items-start gap-2.5"
            >
              <CheckCircle2 className="h-[18px] w-[18px] text-emerald-600 dark:text-emerald-400 shrink-0 mt-px" />
              <span className="leading-snug">{submitSuccessMsg}</span>
            </motion.div>
          )}

          {/* History heading */}
          <div className="flex items-center justify-between pt-1 px-1">
            <h4 className="text-[15px] font-semibold text-slate-900 dark:text-white">
              {t('askUi.yourQueries', 'Your queries')}
            </h4>
            {!loadingQueries && queries.length > 0 && (
              <span className="text-xs text-slate-500">
                {t('askUi.queryCount', { n: queries.length }, '{{n}} total')}
              </span>
            )}
          </div>

          {/* Loading Indicator */}
          {loadingQueries ? (
            <div className="py-20 text-center text-sm text-slate-500 flex flex-col items-center justify-center gap-2">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <span>{t('loadingConsultations')}</span>
            </div>
          ) : queries.length === 0 ? (
            /* Empty State */
            <div className="py-14 px-6 text-center bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm rounded-2xl">
              <div className="h-12 w-12 rounded-xl bg-cyan-50 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-300 flex items-center justify-center mx-auto mb-3">
                <MessageSquare className="h-6 w-6" />
              </div>
              <h4 className="text-[15px] font-semibold text-slate-900 dark:text-white">
                {t('askMito.noConsultationsYet', 'No Consultations Yet')}
              </h4>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed max-w-xs mx-auto">
                {t('askMito.emptyStateDesc', 'Have questions regarding your glucose spikes, lab reports, or diet? Tap the button below to get verified medical advice within 48 hours.')}
              </p>
            </div>
          ) : (
            /* Past queries */
            <div className="space-y-3">
              {queries.map(q => {
                const hasDoctorReply = Boolean(q.adminReply && q.adminReply.trim());
                const isAnswered = q.status?.toLowerCase() === 'answered' || hasDoctorReply;
                const createdDate = new Date(q.createdAt);
                const hoursElapsed = (Date.now() - createdDate.getTime()) / (1000 * 60 * 60);

                return (
                  <div
                    key={q._id}
                    className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden"
                  >
                    {/* Header Row: Subject, Category, Status */}
                    <div className="p-4 pb-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <h4 className="text-[15px] font-semibold text-slate-900 dark:text-white leading-snug">
                            {q.subject}
                          </h4>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {createdDate.toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' })} {t('common.at', 'at')} {createdDate.toLocaleTimeString(activeLocale, { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                        <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full shrink-0 inline-flex items-center gap-1.5 ${
                          isAnswered
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
                            : 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300'
                        }`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${isAnswered ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                          {isAnswered ? t('askMito.doctorReplied', 'Doctor Replied') : t('askMito.underReview', 'Under Review')}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap mt-2">
                        <span className="text-[11px] font-medium text-cyan-700 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-500/15 px-2 py-0.5 rounded-full">
                          {q.category}
                        </span>
                        {q.isFreeQuotaUsed ? (
                          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                            {t('askMito.freeQuotaBadge', 'Free Quota')}
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                            ₹{q.amountPaid || 100} {t('askMito.paidBadge', 'Paid')}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
                      {/* Patient question */}
                      <div className="p-4">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 mb-1.5">
                          <User className="h-3.5 w-3.5" />
                          <span>{t('askMito.yourInquiry', 'Your Inquiry')}</span>
                        </div>
                        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap break-words">
                          {q.question}
                        </p>
                        {q.patientImageUrl && (
                          <div className="mt-3">
                            <span className="text-xs text-slate-500 block mb-1.5">
                              {t('askMito.attachedDiagnosticReport', 'Attached Diagnostic Image / Report')}
                            </span>
                            <div
                              onClick={() => setViewingImage(q.patientImageUrl!)}
                              className="relative group inline-block cursor-pointer"
                              title={t('clickToPreview', 'Click to Preview Full Image')}
                            >
                              <img
                                src={q.patientImageUrl}
                                alt={t('attachedPatientReport', 'Attached Diagnostic Image')}
                                className="h-28 max-w-[220px] object-cover rounded-xl border border-slate-200 dark:border-slate-700"
                              />
                              <div className="absolute bottom-1.5 right-1.5 h-7 px-2 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 flex items-center gap-1 text-[11px] font-medium text-slate-700 dark:text-slate-200">
                                <Maximize2 className="h-3 w-3" />
                                <span>{t('preview', 'Click to Preview')}</span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Expert response */}
                      {hasDoctorReply ? (
                        <div className="p-4 bg-slate-50/60 dark:bg-slate-800/30">
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="h-7 w-7 rounded-lg bg-cyan-50 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-300 flex items-center justify-center shrink-0">
                                <Stethoscope className="h-3.5 w-3.5" />
                              </div>
                              <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                {q.repliedBy || t('askMito.clinicalTeamResponse', 'Clinical Team Response')}
                              </span>
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            </div>
                            {q.repliedAt && (
                              <span className="text-xs text-slate-500 shrink-0">
                                {new Date(q.repliedAt).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' })}
                              </span>
                            )}
                          </div>
                          <p className="text-[15px] text-slate-800 dark:text-slate-100 leading-7 whitespace-pre-wrap break-words border-l-2 border-cyan-500 pl-3">
                            {q.adminReply}
                          </p>
                        </div>
                      ) : isAnswered ? (
                        <div className="p-4 flex items-center gap-2.5 text-sm text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                          <span>{t('askMito.consultationResolved', 'Clinical consultation reviewed and resolved.')}</span>
                        </div>
                      ) : (
                        <div className="p-4 flex items-start gap-2.5 text-sm text-amber-700 dark:text-amber-300">
                          <Clock className="h-4 w-4 shrink-0 mt-0.5" />
                          <span className="leading-snug">
                            {hoursElapsed > 48
                              ? t('askMito.reviewInProgressPriority', 'Under priority clinical review. Our medical team is finalizing your response.')
                              : t('doctorReviewingParams', 'Doctor is reviewing your health parameters. Reply will appear here within 48 hours.')}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Docked bottom action */}
        <div className="px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)] bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shrink-0 z-20">
          <button
            onClick={() => setShowNewQuestionModal(true)}
            className="w-full h-11 bg-primary hover:bg-primary-dark active:scale-[0.98] text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>
              {hasFreeQuota ? t('askMito.askDoctorFreeWithPlan', 'Ask a Doctor (Free with Plan)') : t('askMito.askDoctorFee', { fee: questionFee, defaultValue: `Ask a Doctor (₹${questionFee})` })}
            </span>
          </button>
        </div>

        {/* Compose sheet */}
        <AnimatePresence>
          {showNewQuestionModal && (
            <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowNewQuestionModal(false)}
                className="absolute inset-0 bg-slate-950/50"
              />

              <motion.form
                initial={{ y: '100%', opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: '100%', opacity: 0 }}
                transition={{ type: 'spring', damping: 28, stiffness: 300 }}
                onSubmit={handleQuestionSubmit}
                className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-t-2xl sm:rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 z-10 max-h-[92dvh] sm:max-h-[88dvh] flex flex-col overflow-hidden"
              >
                {/* Sheet header */}
                <div className="shrink-0 px-5 pt-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-slate-200 dark:bg-slate-700 sm:hidden" />
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h4 className="text-[15px] font-semibold text-slate-900 dark:text-white">{t('askMito.doctor', 'Ask Doctor')}</h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{t('askUi.composeSubtitle', 'Ask expert your medical query at 100 rupees')}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowNewQuestionModal(false)}
                      className="h-9 w-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer shrink-0"
                      aria-label={t('close', 'Close')}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Sheet body */}
                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
                  {questionError && (
                    <div className="p-3 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 text-sm rounded-xl border border-rose-200 dark:border-rose-500/30 flex items-start justify-between gap-2">
                      <span className="leading-snug">{questionError}</span>
                      <button type="button" onClick={() => setQuestionError(null)} className="text-rose-500 hover:text-rose-700 shrink-0 mt-0.5">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Step 1: question */}
                  <section className="space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="h-6 w-6 rounded-full bg-primary text-white text-xs font-semibold flex items-center justify-center">1</span>
                      <h5 className="text-sm font-semibold text-slate-900 dark:text-white">{t('askUi.stepQuestion', 'Your question')}</h5>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                        {t('askMito.category', 'Category')}
                      </label>
                      <div className="relative">
                        <select
                          value={newCategory}
                          onChange={e => setNewCategory(e.target.value)}
                          className="w-full h-11 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 pr-9 text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-pointer appearance-none"
                        >
                          {QUESTION_CATEGORIES.map(c => {
                            let label = c;
                            if (c === 'CGM & Glucose Reports') label = t('askMito.catGlucose', c);
                            else if (c === 'Anti-Cancer Nutrition & Diet') label = t('askMito.catNutrition', c);
                            else if (c === 'Circadian Fasting Protocol') label = t('askMito.catFasting', c);
                            else if (c === 'PCOS & Hormonal Health') label = t('askMito.catPcos', c);
                            else if (c === 'Hypertension & Blood Pressure') label = t('askMito.catHtn', c);
                            else if (c === 'Parkinson\'s & Motor Health') label = t('askMito.catParkinson', c);
                            else if (c === 'Sleep & Recovery') label = t('askMito.catSleep', c);
                            else if (c === 'General Medical / App Query') label = t('askMito.catGeneral', c);
                            else if (c === 'Others') label = t('askMito.catOthers', c);
                            return <option key={c} value={c}>{label}</option>;
                          })}
                        </select>
                        <ChevronDown className="absolute right-3 top-3.5 h-4 w-4 text-slate-400 pointer-events-none" />
                      </div>
                    </div>

                    {newCategory === 'Others' && (
                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                          {t('askMito.specifyTopic', 'Specify Health Topic')}
                        </label>
                        <input
                          type="text"
                          value={customCategory}
                          onChange={e => setCustomCategory(e.target.value)}
                          placeholder={t('categoryPlaceholder')}
                          required={newCategory === 'Others'}
                          className="w-full h-11 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 text-sm text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                        {t('askMito.subjectTitle', 'Subject / Question Title')}
                      </label>
                      <input
                        type="text"
                        value={newSubject}
                        onChange={e => setNewSubject(e.target.value)}
                        placeholder={t('queryTitlePlaceholder')}
                        required
                        className="w-full h-11 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 text-sm text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                        {t('askMito.detailedSymptoms', 'Detailed Symptoms & Inquiry')}
                      </label>
                      <textarea
                        rows={5}
                        value={newQuestion}
                        onChange={e => setNewQuestion(e.target.value)}
                        placeholder={t('describeHealthQuestionPlaceholder')}
                        required
                        className="w-full min-h-[128px] resize-y bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-3 text-sm text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary leading-relaxed"
                      />
                      <p className="mt-1 text-[11px] text-slate-500 text-right tabular-nums">
                        {t('askUi.charCount', { n: newQuestion.length }, '{{n}} characters')}
                      </p>
                    </div>
                  </section>

                  {/* Step 2: attachments */}
                  <section className="space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="h-6 w-6 rounded-full bg-primary text-white text-xs font-semibold flex items-center justify-center">2</span>
                      <h5 className="text-sm font-semibold text-slate-900 dark:text-white">{t('askUi.stepAttachments', 'Attachments')}</h5>
                    </div>

                    {quotaStatus?.enableGlobalImageUpload === false ? (
                      <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 text-sm text-slate-500 flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-slate-400 shrink-0" />
                        <span>{t('imageAttachmentsDisabled')}</span>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                          {t('askMito.attachReportOptional', 'Attach Diagnostic Image / Lab Report (Optional)')}
                        </label>

                        {patientImageUrl ? (
                          <div className="flex items-center gap-3 p-2 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60">
                            <img
                              src={patientImageUrl}
                              alt="Uploaded preview"
                              className="h-12 w-12 object-cover rounded-lg border border-slate-200 dark:border-slate-700 shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{t('askUi.attachmentAdded', 'Report attached')}</p>
                              <p className="text-xs text-emerald-600 dark:text-emerald-400">{t('askUi.attachmentReady', 'Ready to send')}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setPatientImageUrl('')}
                              className="h-8 w-8 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 hover:text-rose-600 hover:border-rose-200 flex items-center justify-center shrink-0 transition-colors"
                              title={t('removeImage')}
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <label className="flex items-center justify-center gap-2 h-12 px-3.5 bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 hover:border-primary hover:bg-blue-50/50 dark:hover:bg-blue-500/5 rounded-xl cursor-pointer transition-colors text-sm font-medium text-slate-700 dark:text-slate-300">
                            {imageUploading ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                                <span>{t('processingImage')}</span>
                              </>
                            ) : (
                              <>
                                <UploadCloud className="h-4 w-4 text-primary" />
                                <span>{t('chooseDiagnosticImage')}</span>
                              </>
                            )}
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleImageFileChange}
                              className="hidden"
                              disabled={imageUploading}
                            />
                          </label>
                        )}

                        {/* Policy notice */}
                        <div className="p-3 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-xl flex items-start gap-2.5">
                          <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                          <div className="text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
                            <strong className="font-semibold text-amber-900 dark:text-amber-100 block mb-0.5">
                              {t('askMito.medicalImageNotice', 'Medical Image Guidelines & Compliance Notice:')}
                            </strong>
                            {t('askMito.medicalImageDesc', 'Only upload clear photos of lab reports, CGM glucose readings, food items, or relevant diagnostic charts.')}
                            <span className="text-rose-600 dark:text-rose-400 font-semibold block mt-1">
                              {t('askMito.strictlyNoExplicit', '🚫 Strictly NO nudity, explicit, offensive, or non-medical personal images. Violations result in immediate permanent account suspension.')}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </section>

                  {/* Step 3: payment summary */}
                  <section className="space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="h-6 w-6 rounded-full bg-primary text-white text-xs font-semibold flex items-center justify-center">3</span>
                      <h5 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {hasFreeQuota ? t('askUi.stepSubmit', 'Submit') : t('askUi.stepPay', 'Pay & submit')}
                      </h5>
                    </div>
                    {hasFreeQuota ? (
                      <div className="flex items-start gap-2.5 text-sm">
                        <ShieldCheck className="h-[18px] w-[18px] text-emerald-600 dark:text-emerald-400 shrink-0 mt-px" />
                        <div>
                          <span className="font-medium text-slate-900 dark:text-white block">
                            {t('askMito.includedFreeWithSub', 'Included Free with Subscription')}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            {t('askMito.freeQuestionsCycleLeft', { count: quotaStatus?.remainingFreeQuestions }, `${quotaStatus?.remainingFreeQuestions} free question(s) left in this cycle`)}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start gap-2.5 text-sm">
                        <CreditCard className="h-[18px] w-[18px] text-primary dark:text-blue-300 shrink-0 mt-px" />
                        <div>
                          <span className="font-medium text-slate-900 dark:text-white block">
                            {t('askMito.doctorConsultationFee', 'Doctor Consultation Fee')}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            {t('askMito.detailedReview48h', 'Detailed review by clinical team within 48h')}
                          </span>
                        </div>
                      </div>
                    )}
                  </section>
                </div>

                {/* Pinned footer: price summary + actions */}
                <div className="shrink-0 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)] space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-600 dark:text-slate-300">{t('askUi.totalPayable', 'Total payable')}</span>
                    {hasFreeQuota ? (
                      <span className="flex items-center gap-2">
                        <span className="text-xs text-slate-400 line-through tabular-nums">₹{questionFee}</span>
                        <span className="text-base font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">₹0</span>
                      </span>
                    ) : (
                      <span className="text-base font-semibold text-slate-900 dark:text-white tabular-nums">₹{questionFee}</span>
                    )}
                  </div>
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShowNewQuestionModal(false)}
                      className="h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      {t('common.cancel', 'Cancel')}
                    </button>
                    <button
                      type="submit"
                      disabled={submittingQuestion || !newSubject.trim() || !newQuestion.trim()}
                      className="flex-1 h-11 bg-primary hover:bg-primary-dark text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      {submittingQuestion ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                      <span>
                        {hasFreeQuota ? t('askMito.submitQuestionFree', 'Submit Question (Free)') : t('askMito.payAndSubmit', { fee: questionFee }, `Pay ₹${questionFee} & Submit`)}
                      </span>
                    </button>
                  </div>
                </div>
              </motion.form>
            </div>
          )}
        </AnimatePresence>

        {/* Image preview */}
        <AnimatePresence>
          {viewingImage && (
            <div className="fixed inset-0 bg-slate-950/90 flex items-center justify-center p-3 sm:p-5 pt-[max(env(safe-area-inset-top),12px)] pb-[max(env(safe-area-inset-bottom),12px)] z-[9999]">
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="relative max-w-3xl w-full flex flex-col items-center max-h-[92vh]"
              >
                <div className="w-full flex items-center justify-between gap-2 p-2.5 pl-3.5 bg-slate-900 border border-slate-800 rounded-xl mb-2.5 text-white">
                  <div className="flex items-center gap-2 text-sm font-medium min-w-0">
                    <Eye className="h-4 w-4 text-blue-300 shrink-0" />
                    <span className="truncate">{t('diagnosticImagePreview', 'Diagnostic Report Preview')}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => downloadImageSafely(viewingImage)}
                      className="h-9 px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                      title={t('downloadReport', 'Download Report')}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">{t('download', 'Download')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openImageSafely(viewingImage)}
                      className="h-9 px-3 bg-primary hover:bg-primary-dark text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                      title={t('openInNewWindow', 'Open Full Window')}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">{t('fullWindow', 'Full Window')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewingImage(null)}
                      className="h-9 w-9 text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-full flex items-center justify-center transition-colors cursor-pointer"
                      title={t('close', 'Close')}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-xl p-2 sm:p-3 overflow-hidden flex items-center justify-center max-h-[82vh] w-full">
                  <img
                    src={viewingImage}
                    alt="Patient Diagnostic Full View"
                    className="max-h-[76vh] max-w-full object-contain rounded-lg select-none"
                  />
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};
