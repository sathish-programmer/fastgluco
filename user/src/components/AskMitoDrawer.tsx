import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, Send, Loader2,
  Stethoscope, Clock, CheckCircle2, Plus, RefreshCw,
  MessageSquare, ChevronDown, Sparkles, User, ShieldCheck, CreditCard,
  AlertTriangle, UploadCloud, ArrowRight, Maximize2, ExternalLink, Download, Eye
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { loadRazorpay } from '../utils/loadRazorpay';
import { API_BASE_URL } from '../config/api';
import { apiFetch } from '../utils/apiFetch';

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
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm transition-all"
      />

      {/* Drawer Container */}
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 30, stiffness: 320 }}
        className="relative w-full max-w-md bg-[#F8FAFC] dark:bg-[#0B1120] h-[100dvh] max-h-[100dvh] shadow-2xl flex flex-col z-10 overflow-hidden font-sans border-l border-slate-200/80 dark:border-slate-800"
      >
        {/* ========================================================================= */}
        {/* ULTRA-CLEAN MODERN TELEHEALTH TOP BAR                                     */}
        {/* ========================================================================= */}
        <div className="bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-xl px-5 pt-[max(env(safe-area-inset-top),16px)] pb-3.5 border-b border-slate-100 dark:border-slate-800 shrink-0 z-20 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="h-10 w-10 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
                  <Stethoscope className="h-5 w-5" />
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-emerald-500 border-2 border-white dark:border-[#0F172A]" />
              </div>

              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white leading-tight flex items-center gap-1.5">
                  <span>{t('askMito.doctorConsultation', 'Ask Expert • Doctor Consultation')}</span>
                </h3>
                <div className="text-[11px] text-blue-600 dark:text-blue-400 font-extrabold mt-0.5 flex items-center gap-1">
                  <Sparkles className="h-3 w-3 text-amber-500 fill-amber-500 shrink-0" />
                  <span>Ask expert your medical query at 100 rupees</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => {
                  fetchMyQueries();
                  fetchQuotaStatus();
                }}
                className="h-8.5 w-8.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 flex items-center justify-center text-slate-600 dark:text-slate-300 transition-all cursor-pointer"
                title={t('common.refresh')}
              >
                <RefreshCw className="h-4 w-4" />
              </button>
              <button 
                onClick={onClose} 
                className="h-8.5 w-8.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 flex items-center justify-center text-slate-600 dark:text-slate-300 transition-all cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* TIMELINE CONSULTATIONS STREAM                                             */}
        {/* ========================================================================= */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {/* Ask Expert Modern Hero Card */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-700 p-4 text-white shadow-xl shadow-blue-500/20 border border-white/20">
            <div className="absolute -right-6 -bottom-6 w-28 h-28 bg-white/10 rounded-full blur-xl pointer-events-none" />
            <div className="relative z-10 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-2xl bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center shrink-0 shadow-xs">
                  <Stethoscope className="h-5 w-5 text-amber-300" />
                </div>
                <div>
                  <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black uppercase tracking-wider mb-1.5 shadow-xs">
                    <Sparkles className="h-2.5 w-2.5 fill-current" />
                    <span>Clinical Specialist</span>
                  </div>
                  <h4 className="text-sm sm:text-base font-black tracking-tight leading-snug">
                    Ask expert your medical query at 100 rupees
                  </h4>
                  <p className="text-[11px] text-blue-100 font-medium mt-1 leading-relaxed">
                    Get certified medical specialists to review your CGMs, blood reports, symptoms & medications with detailed clinical advice.
                  </p>
                </div>
              </div>
              <div className="flex flex-col items-center justify-center px-2.5 py-1.5 rounded-xl bg-white/20 backdrop-blur-md border border-white/30 text-center shrink-0">
                <span className="text-sm font-black text-amber-300 font-mono">₹100</span>
                <span className="text-[8px] uppercase font-bold text-white/90 tracking-wider">Per query</span>
              </div>
            </div>

            <div className="mt-3.5 pt-3 border-t border-white/15 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[10.5px] text-blue-100 font-semibold">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Specialists online • 48h SLA</span>
              </div>
              <button
                type="button"
                onClick={() => setShowNewQuestionModal(true)}
                className="px-3 py-1.5 bg-white text-blue-700 hover:bg-blue-50 active:scale-95 text-xs font-black rounded-xl shadow-xs transition-all flex items-center gap-1 cursor-pointer"
              >
                <span>Ask Query Now</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          </div>

          {/* Plan Quota or Per-Question Fee Banner */}
          {quotaStatus && (
            hasFreeQuota ? (
              <div className="bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/40 border border-emerald-200 dark:border-emerald-800/80 rounded-2xl p-3 flex items-center justify-between shadow-xs">
                <div className="flex items-center gap-2.5">
                  <div className="h-7 w-7 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-[11.5px] font-black text-emerald-900 dark:text-emerald-200">
                      {t('askMito.freeQuestionsRemaining', { count: quotaStatus.remainingFreeQuestions }, `${quotaStatus.remainingFreeQuestions} Free Question${quotaStatus.remainingFreeQuestions > 1 ? 's' : ''} Remaining`)}
                    </p>
                    <p className="text-[10px] text-emerald-700/80 dark:text-emerald-400/80 font-semibold">
                      {t('askMito.includedSubscriptionSla', 'Included with your subscription • 48h Response SLA')}
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 bg-emerald-600 text-white rounded-md shrink-0">
                  {t('common.free', 'FREE')}
                </span>
              </div>
            ) : (
              <div 
                onClick={() => setShowNewQuestionModal(true)}
                className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/40 dark:to-indigo-950/40 border border-blue-200 dark:border-blue-800/80 rounded-2xl p-3 flex items-center justify-between shadow-xs cursor-pointer hover:border-blue-300 dark:hover:border-blue-700 transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <div className="h-7 w-7 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <CreditCard className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-[11.5px] font-black text-blue-950 dark:text-blue-200">
                      Ask expert your medical query at 100 rupees
                    </p>
                    <p className="text-[10px] text-blue-700/80 dark:text-blue-400/80 font-semibold">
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
                  className="text-[10.5px] font-black px-2.5 py-1 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-lg shadow-xs shrink-0 cursor-pointer active:scale-95 transition-all"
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
              className="p-3.5 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-2xl text-emerald-900 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2.5 shadow-xs"
            >
              <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600 shrink-0" />
              <span className="leading-snug">{submitSuccessMsg}</span>
            </motion.div>
          )}

          {/* Loading Indicator */}
          {loadingQueries ? (
            <div className="py-24 text-center text-xs font-semibold text-slate-400 flex flex-col items-center justify-center gap-2">
              <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
              <span>{t('loadingConsultations')}</span>
            </div>
          ) : queries.length === 0 ? (
            /* Empty State */
            <div className="py-20 px-6 text-center">
              <div className="h-16 w-16 rounded-3xl bg-white dark:bg-slate-800/80 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto mb-4 border border-slate-200/80 dark:border-slate-700 shadow-sm">
                <MessageSquare className="h-8 w-8" />
              </div>
              <h4 className="text-base font-black text-slate-900 dark:text-white">
                {t('askMito.noConsultationsYet', 'No Consultations Yet')}
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed max-w-xs mx-auto">
                {t('askMito.emptyStateDesc', 'Have questions regarding your glucose spikes, lab reports, or diet? Tap the button below to get verified medical advice within 48 hours.')}
              </p>
            </div>
          ) : (
            /* Modern Conversational Thread Cards */
            <div className="space-y-4">
              {queries.map(q => {
                const hasDoctorReply = Boolean(q.adminReply && q.adminReply.trim());
                const isAnswered = q.status?.toLowerCase() === 'answered' || hasDoctorReply;
                const createdDate = new Date(q.createdAt);
                const hoursElapsed = (Date.now() - createdDate.getTime()) / (1000 * 60 * 60);

                return (
                  <div 
                    key={q._id}
                    className="bg-white dark:bg-[#111A2E] rounded-3xl p-5 border border-slate-200/90 dark:border-slate-800 shadow-sm space-y-4"
                  >
                    {/* Header Row: Subject, Category Pill & Status Tag */}
                    <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800/80 pb-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/80 px-2.5 py-0.5 rounded-xl">
                            {q.category}
                          </span>
                          {q.isFreeQuotaUsed ? (
                            <span className="text-[9px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800">
                              ✨ {t('askMito.freeQuotaBadge', 'Free Quota')}
                            </span>
                          ) : (
                            <span className="text-[9px] font-black uppercase tracking-wider text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-800">
                              💳 ₹{q.amountPaid || 100} {t('askMito.paidBadge', 'Paid')}
                            </span>
                          )}
                        </div>
                        <h4 className="text-base font-extrabold text-slate-900 dark:text-white leading-snug pt-1">
                          {q.subject}
                        </h4>
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                          {createdDate.toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' })} {t('common.at', 'at')} {createdDate.toLocaleTimeString(activeLocale, { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>

                      <span className={`text-[10.5px] font-bold px-3 py-1 rounded-full border shrink-0 flex items-center gap-1.5 ${
                        isAnswered
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                          : 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                      }`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${isAnswered ? 'bg-emerald-500' : 'bg-amber-500 animate-ping'}`} />
                        {isAnswered ? t('askMito.doctorReplied', 'Doctor Replied') : t('askMito.underReview', 'Under Review')}
                      </span>
                    </div>

                    {/* Patient Question Bubble */}
                    <div className="flex items-start gap-2.5">
                      <div className="h-7 w-7 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 shrink-0 mt-0.5">
                        <User className="h-4 w-4" />
                      </div>
                      <div className="flex-1 bg-slate-50 dark:bg-slate-800/80 p-3.5 rounded-2xl rounded-tl-sm border border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                          {t('askMito.yourInquiry', 'Your Inquiry')}
                        </span>
                        <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 font-medium leading-relaxed whitespace-pre-wrap">
                          {q.question}
                        </p>
                        {q.patientImageUrl && (
                          <div className="mt-2.5 pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                              {t('askMito.attachedDiagnosticReport', 'Attached Diagnostic Image / Report')}
                            </span>
                            <div 
                              onClick={() => setViewingImage(q.patientImageUrl!)}
                              className="relative group inline-block cursor-pointer mt-1"
                              title={t('clickToPreview', 'Click to Preview Full Image')}
                            >
                              <img 
                                src={q.patientImageUrl} 
                                alt={t('attachedPatientReport', 'Attached Diagnostic Image')} 
                                className="h-36 max-w-xs object-cover rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs group-hover:brightness-95 transition-all" 
                              />
                              <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity rounded-xl flex items-center justify-center gap-1.5 text-white font-bold text-xs">
                                <Maximize2 className="h-4 w-4" />
                                <span>{t('preview', 'Click to Preview')}</span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Doctor Clinical Response */}
                    {hasDoctorReply ? (
                      <div className="flex items-start gap-2.5 pt-1">
                        <div className="h-7 w-7 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-600 text-white flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                          <Stethoscope className="h-4 w-4" />
                        </div>
                        <div className="flex-1 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 p-4 rounded-2xl rounded-tl-sm space-y-2">
                          <div className="flex items-center justify-between border-b border-emerald-500/15 dark:border-emerald-800/40 pb-1.5">
                            <div className="flex items-center gap-1.5">
                              <span className="font-extrabold text-emerald-950 dark:text-emerald-200 text-xs">
                                {q.repliedBy || t('askMito.clinicalTeamResponse', 'Clinical Team Response')}
                              </span>
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                            </div>
                            {q.repliedAt && (
                              <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold">
                                {new Date(q.repliedAt).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' })}
                              </span>
                            )}
                          </div>
                          <p className="text-xs sm:text-sm text-emerald-950 dark:text-emerald-100 font-medium leading-relaxed whitespace-pre-wrap">
                            {q.adminReply}
                          </p>
                        </div>
                      </div>
                    ) : isAnswered ? (
                      <div className="flex items-center gap-2.5 text-xs text-emerald-800 dark:text-emerald-300 font-semibold bg-emerald-50/80 dark:bg-emerald-950/30 p-3.5 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/50">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                        <span>{t('askMito.consultationResolved', 'Clinical consultation reviewed and resolved.')}</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3 text-xs text-amber-800 dark:text-amber-300 font-semibold bg-amber-50/80 dark:bg-amber-950/30 p-3.5 rounded-2xl border border-amber-200/80 dark:border-amber-900/50">
                        <Clock className="h-4 w-4 text-amber-600 shrink-0" />
                        <span>
                          {hoursElapsed > 48
                            ? t('askMito.reviewInProgressPriority', 'Under priority clinical review. Our medical team is finalizing your response.')
                            : t('doctorReviewingParams', 'Doctor is reviewing your health parameters. Reply will appear here within 48 hours.')}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ========================================================================= */}
        {/* DOCKED BOTTOM ACTION BUTTON                                               */}
        {/* ========================================================================= */}
        <div className="p-4 bg-white dark:bg-[#0F172A] border-t border-slate-200/80 dark:border-slate-800 shrink-0 z-20 shadow-lg">
          <button
            onClick={() => setShowNewQuestionModal(true)}
            className="w-full h-12 bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:opacity-95 active:scale-[0.98] text-white rounded-2xl text-xs font-black shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2 cursor-pointer transition-all"
          >
            <Plus className="h-4 w-4" />
            <span>
              {hasFreeQuota ? t('askMito.askDoctorFreeWithPlan', 'Ask a Doctor (Free with Plan)') : t('askMito.askDoctorFee', { fee: questionFee, defaultValue: `Ask a Doctor (₹${questionFee})` })}
            </span>
          </button>
        </div>

        {/* ========================================================================= */}
        {/* SLIDE-UP CONSULTATION SUBMISSION MODAL                                    */}
        {/* ========================================================================= */}
        <AnimatePresence>
          {showNewQuestionModal && (
            <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowNewQuestionModal(false)}
                className="absolute inset-0 bg-slate-950/70 backdrop-blur-xs"
              />

              <motion.form
                initial={{ y: '100%', opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: '100%', opacity: 0 }}
                transition={{ type: 'spring', damping: 28, stiffness: 300 }}
                onSubmit={handleQuestionSubmit}
                className="relative w-full max-w-md bg-white dark:bg-[#0F172A] rounded-t-3xl sm:rounded-3xl p-6 space-y-4 shadow-2xl border border-slate-200 dark:border-slate-800 z-10 max-h-[85vh] overflow-y-auto"
              >
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-2xl bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                      <Sparkles className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="text-base font-black text-slate-900 dark:text-white">{t('askMito.doctor', 'Ask Doctor')}</h4>
                      <p className="text-xs text-blue-600 dark:text-blue-400 font-extrabold">Ask expert your medical query at 100 rupees</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowNewQuestionModal(false)}
                    className="h-8 w-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {questionError && (
                  <div className="p-3 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-xs font-semibold rounded-2xl border border-red-200 dark:border-red-800 flex items-center justify-between">
                    <span>{questionError}</span>
                    <button type="button" onClick={() => setQuestionError(null)} className="text-red-500 hover:text-red-700">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {/* Quota & Pricing Summary Card */}
                {hasFreeQuota ? (
                  <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-4.5 w-4.5 text-emerald-600 dark:text-emerald-400" />
                      <div>
                        <span className="font-bold text-emerald-950 dark:text-emerald-200 block">
                          {t('askMito.includedFreeWithSub', 'Included Free with Subscription')}
                        </span>
                        <span className="text-[11px] text-emerald-700 dark:text-emerald-400">
                          {t('askMito.freeQuestionsCycleLeft', { count: quotaStatus?.remainingFreeQuestions }, `${quotaStatus?.remainingFreeQuestions} free question(s) left in this cycle`)}
                        </span>
                      </div>
                    </div>
                    <span className="text-xs font-black px-2.5 py-1 bg-emerald-600 text-white rounded-lg">
                      ₹0
                    </span>
                  </div>
                ) : (
                  <div className="p-3.5 bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-2xl flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-blue-950 dark:text-blue-200 block">
                        {t('askMito.doctorConsultationFee', 'Doctor Consultation Fee')}
                      </span>
                      <span className="text-[11px] text-blue-700 dark:text-blue-400">
                        {t('askMito.detailedReview48h', 'Detailed review by clinical team within 48h')}
                      </span>
                    </div>
                    <span className="text-sm font-black text-blue-700 dark:text-blue-300">
                      ₹{questionFee}
                    </span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                    {t('askMito.category', 'Category')}
                  </label>
                  <div className="relative">
                    <select
                      value={newCategory}
                      onChange={e => setNewCategory(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl px-4 py-3 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer appearance-none pr-9"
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
                    <ChevronDown className="absolute right-3.5 top-3.5 h-4 w-4 text-slate-400 pointer-events-none" />
                  </div>
                </div>

                {newCategory === 'Others' && (
                  <div>
                    <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                      {t('askMito.specifyTopic', 'Specify Health Topic')}
                    </label>
                    <input
                      type="text"
                      value={customCategory}
                      onChange={e => setCustomCategory(e.target.value)}
                      placeholder={t('categoryPlaceholder')}
                      required={newCategory === 'Others'}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-blue-200 dark:border-blue-800 rounded-2xl px-4 py-3 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                    {t('askMito.subjectTitle', 'Subject / Question Title')}
                  </label>
                  <input
                    type="text"
                    value={newSubject}
                    onChange={e => setNewSubject(e.target.value)}
                    placeholder={t('queryTitlePlaceholder')}
                    required
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl px-4 py-3 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                    {t('askMito.detailedSymptoms', 'Detailed Symptoms & Inquiry')}
                  </label>
                  <textarea
                    rows={4}
                    value={newQuestion}
                    onChange={e => setNewQuestion(e.target.value)}
                    placeholder={t('describeHealthQuestionPlaceholder')}
                    required
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-3.5 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 leading-relaxed"
                  />
                </div>

                {/* Image Attachment & Policy Warning Section */}
                {quotaStatus?.enableGlobalImageUpload === false ? (
                  <div className="p-3 bg-slate-100 dark:bg-slate-800/60 rounded-2xl border border-slate-200/80 dark:border-slate-700 text-xs text-slate-500 font-medium flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-slate-400 shrink-0" />
                    <span>{t('imageAttachmentsDisabled')}</span>
                  </div>
                ) : (
                  <div className="space-y-2.5 pt-1">
                    <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      {t('askMito.attachReportOptional', 'Attach Diagnostic Image / Lab Report (Optional)')}
                    </label>

                    {/* Strict Policy & Guidelines Callout */}
                    <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 rounded-2xl flex items-start gap-2.5 text-xs">
                      <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <div className="text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed font-medium">
                        <strong className="font-bold text-amber-950 dark:text-amber-100 block mb-0.5">
                          {t('askMito.medicalImageNotice', 'Medical Image Guidelines & Compliance Notice:')}
                        </strong>
                        {t('askMito.medicalImageDesc', 'Only upload clear photos of lab reports, CGM glucose readings, food items, or relevant diagnostic charts.')}
                        <span className="text-rose-600 dark:text-rose-400 font-extrabold block mt-1">
                          {t('askMito.strictlyNoExplicit', '🚫 Strictly NO nudity, explicit, offensive, or non-medical personal images. Violations result in immediate permanent account suspension.')}
                        </span>
                      </div>
                    </div>

                    {patientImageUrl ? (
                      <div className="relative inline-block mt-2">
                        <img 
                          src={patientImageUrl} 
                          alt="Uploaded preview" 
                          className="h-28 w-auto object-cover rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setPatientImageUrl('')}
                          className="absolute -top-2 -right-2 p-1.5 bg-rose-600 text-white rounded-full hover:bg-rose-700 shadow-sm"
                          title={t('removeImage')}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <label className="flex items-center justify-center gap-2 p-3.5 bg-slate-50 dark:bg-slate-800/80 border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-blue-500 rounded-2xl cursor-pointer transition-colors text-xs font-bold text-slate-600 dark:text-slate-300">
                        {imageUploading ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                            <span>{t('processingImage')}</span>
                          </>
                        ) : (
                          <>
                            <UploadCloud className="h-4 w-4 text-blue-600" />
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
                  </div>
                )}

                <div className="pt-2 flex gap-3">
                  <button
                    type="button"
                    onClick={() => setShowNewQuestionModal(false)}
                    className="flex-1 py-3 text-xs font-bold text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 rounded-2xl hover:bg-slate-200 transition-colors cursor-pointer"
                  >
                    {t('common.cancel', 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={submittingQuestion || !newSubject.trim() || !newQuestion.trim()}
                    className="flex-1 py-3 bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 text-white rounded-2xl text-xs font-black shadow-md shadow-blue-500/20 flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50 transition-all cursor-pointer"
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
              </motion.form>
            </div>
          )}
        </AnimatePresence>

        {/* ========================================================================= */}
        {/* FULLSCREEN LIGHTBOX IMAGE PREVIEW MODAL                                   */}
        {/* ========================================================================= */}
        <AnimatePresence>
          {viewingImage && (
            <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 z-[9999] animate-in fade-in duration-200">
              <motion.div 
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="relative max-w-3xl w-full flex flex-col items-center max-h-[92vh]"
              >
                {/* Top Control Bar */}
                <div className="w-full flex items-center justify-between p-3 bg-slate-900/95 border border-slate-800 rounded-2xl mb-2.5 text-white shadow-2xl">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <Eye className="h-4 w-4 text-blue-400" />
                    <span>{t('diagnosticImagePreview', 'Diagnostic Report Preview')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => downloadImageSafely(viewingImage)}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
                      title={t('downloadReport', 'Download Report')}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">{t('download', 'Download')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openImageSafely(viewingImage)}
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
                      title={t('openInNewWindow', 'Open Full Window')}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">{t('fullWindow', 'Full Window')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewingImage(null)}
                      className="p-1.5 text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
                      title={t('close', 'Close')}
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                </div>

                {/* Image Content Container */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-2 sm:p-3 overflow-hidden shadow-2xl flex items-center justify-center max-h-[82vh] w-full">
                  <img 
                    src={viewingImage} 
                    alt="Patient Diagnostic Full View" 
                    className="max-h-[76vh] max-w-full object-contain rounded-xl select-none"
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
