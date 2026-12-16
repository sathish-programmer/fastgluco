import React, { useState, useEffect } from 'react';

import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { Check, X, CreditCard, Calendar, FileText, ArrowLeft, ArrowRight, AlertTriangle, Award, Percent, Download, ShieldCheck, Ticket, Loader2, CheckCircle2, AlertCircle, Clock, RefreshCw, Zap, Filter, RotateCcw, Receipt, ChevronDown, Lock, Crown, BadgeCheck, Info, Gift, Compass, BadgePercent, Tag } from 'lucide-react';
import { motion } from 'framer-motion';

import { Capacitor } from '@capacitor/core';
import { downloadFile } from '../utils/fileDownloader';
import { ensureRazorpay } from '../utils/loadRazorpay';
import { apiFetch } from '../utils/apiFetch';
import HealthBandPattern from '../components/ui/HealthBandPattern';

interface FeatureFlag {
  unlimitedReports: boolean;
  advancedAnalysis: boolean;
  premiumVideos: boolean;
  foodInsights: boolean;
  exportReports: boolean;
  notifications: boolean;
  foodScanner: boolean;
}

interface Plan {
  _id: string;
  name: string;
  code: string;
  description: string;
  monthlyPrice: number;
  yearlyPrice: number;
  originalMonthlyPrice?: number;
  originalYearlyPrice?: number;
  monthlyFreeQuestions?: number;
  yearlyFreeQuestions?: number;
  trialDays: number;
  trialHours?: number;
  badge?: 'Popular' | 'Recommended' | 'Best Value' | 'None';
  color?: string;
  features: FeatureFlag;
}

interface Invoice {
  _id: string;
  invoiceNumber: string;
  amount: number;
  taxAmount: number;
  totalAmount: number;
  billingName: string;
  billingEmail: string;
  createdAt: string;
  paymentTransactionId?: string;
  isRecurring?: boolean;
}

interface SubscriptionDetails {
  _id: string;
  planId: string;
  billingCycle: 'monthly' | 'yearly';
  status: 'active' | 'trialing' | 'cancelled' | 'expired';
  startDate: string;
  endDate: string;
  trialEndDate?: string;
  cancelAtPeriodEnd: boolean;
  autoPayEnabled?: boolean;
  mandateStatus?: 'none' | 'created' | 'authenticated' | 'active' | 'pending' | 'halted' | 'cancelled' | 'expired';
  razorpaySubscriptionId?: string;
  recurringAmount?: number;
  nextBillingDate?: string;
  lastBillingDate?: string;
  mandateDetails?: {
    method?: string;
    authType?: string;
    bank?: string;
    last4?: string;
    cardNetwork?: string;
  };
  lastPaymentStatus?: 'success' | 'failed' | 'pending';
  lastFailureReason?: string;
}

interface SubscriptionPageProps {
  onBack: () => void;
  onSuccess?: () => void;
  isBlocking?: boolean;
}

// ---- Presentation-only helpers (no business logic) ----
const cardCls = 'bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm';
const pillBase = 'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap';
const pillTone = {
  emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300',
  amber: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
  rose: 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300',
  indigo: 'bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300',
  blue: 'bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300',
  slate: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
};
const filterChipCls = (active: boolean) =>
  `h-9 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
    active
      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
  }`;
const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  transition: { delay, duration: 0.35 }
});
// Share of the current period still remaining (0-100), used only for the hero progress bar
const getRemainingPct = (start?: string, end?: string): number | null => {
  if (!start || !end) return null;
  const s = new Date(start).getTime();
  const e = new Date(end).getTime();
  if (isNaN(s) || isNaN(e) || e <= s) return null;
  return Math.min(100, Math.max(0, ((e - Date.now()) / (e - s)) * 100));
};

const SectionTitle: React.FC<{
  icon: React.ElementType;
  title: React.ReactNode;
  hint?: React.ReactNode;
  tone?: string;
  right?: React.ReactNode;
}> = ({ icon: Icon, title, hint, tone = 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300', right }) => (
  <div className="flex items-center gap-2.5">
    <span className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${tone}`}>
      <Icon className="h-[18px] w-[18px]" />
    </span>
    <div className="min-w-0 flex-1">
      <h3 className="text-sm font-semibold text-slate-900 dark:text-white leading-tight">{title}</h3>
      {hint && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">{hint}</p>}
    </div>
    {right}
  </div>
);

const LOCALE_MAP: Record<string, string> = {
  en: 'en-US',
  ta: 'ta-IN',
  te: 'te-IN',
  kn: 'kn-IN',
  hi: 'hi-IN'
};

export const Subscription: React.FC<SubscriptionPageProps> = ({ onBack, onSuccess, isBlocking = false }) => {
  const { user, token, apiUrl, branding } = useAuth();
  const { t, language } = useLanguage();
  // Renders a translated sentence containing a {{date}} placeholder with the date in bold
  const withBoldDate = (text: string, date: string) => {
    const [before, after = ''] = text.split('{{date}}');
    return <>{before}<strong>{date}</strong>{after}</>;
  };
  const activeLocale = LOCALE_MAP[language] || 'en-US';
  const isIOSAppStoreBlocked = Capacitor.getPlatform() === 'ios' && !branding.enableIOSExternalPayments;

  const [plans, setPlans] = useState<Plan[]>([]);
  const [activeSub, setActiveSub] = useState<SubscriptionDetails | null>(null);
  const [activePlanDetails, setActivePlanDetails] = useState<Plan | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('yearly');
  const [enableAutoPay, setEnableAutoPay] = useState<boolean>(true);
  const [showEnableAutoPayModal, setShowEnableAutoPayModal] = useState<boolean>(false);
  const [showDisableAutoPayModal, setShowDisableAutoPayModal] = useState<boolean>(false);
  const [autoPayActionLoading, setAutoPayActionLoading] = useState<boolean>(false);
  const [gstPercentage, setGstPercentage] = useState<number>(18);
  const [subscriptionGstInclusive, setSubscriptionGstInclusive] = useState<boolean>(true);

  const [loading, setLoading] = useState<boolean>(true);
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [trialLoading, setTrialLoading] = useState<boolean>(false);
  const [canStartTrial, setCanStartTrial] = useState<boolean>(false);
  const [hasUsedTrial, setHasUsedTrial] = useState<boolean>(false);
  const [trialHoursRemaining, setTrialHoursRemaining] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);

  // Coupon promo state
  const [couponCode, setCouponCode] = useState<string>('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountType: 'percentage' | 'fixed';
    discountValue: number;
  } | null>(null);
  const [cancelledSub, setCancelledSub] = useState<any>(null);
  const [couponLoading, setCouponLoading] = useState<boolean>(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponSuccess, setCouponSuccess] = useState<string | null>(null);
  const [showTrialPopup, setShowTrialPopup] = useState<boolean>(false);
  const [liveTrialText, setLiveTrialText] = useState<string>('');

  // Billing history filter & pagination state
  const [billingDateFilter, setBillingDateFilter] = useState<'ALL' | '30D' | '90D' | 'CUSTOM'>('ALL');
  const [billingStartDate, setBillingStartDate] = useState<string>('');
  const [billingEndDate, setBillingEndDate] = useState<string>('');
  const [invoiceDisplayLimit, setInvoiceDisplayLimit] = useState<number>(5);
  const [transactionDisplayLimit, setTransactionDisplayLimit] = useState<number>(5);

  const isTrialActive = Boolean(
    activeSub &&
    activeSub.status === 'trialing' &&
    activeSub.trialEndDate &&
    new Date(activeSub.trialEndDate).getTime() > Date.now()
  );

  useEffect(() => {
    const updateCountdown = () => {
      if (activeSub && activeSub.status === 'trialing' && activeSub.trialEndDate) {
        const diffMs = new Date(activeSub.trialEndDate).getTime() - Date.now();
        if (diffMs > 0) {
          const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
          const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
          if (totalHours >= 24) {
            setLiveTrialText(`${totalHours}h remaining`);
          } else if (totalHours >= 1) {
            setLiveTrialText(`${totalHours}h ${mins}m remaining`);
          } else {
            setLiveTrialText(`${Math.max(1, mins)}m remaining`);
          }
        } else {
          setLiveTrialText('Trial Expired');
        }
      } else {
        setLiveTrialText('');
      }
    };

    updateCountdown();
    const timer = setInterval(updateCountdown, 10000);
    return () => clearInterval(timer);
  }, [activeSub]);

  const formatShortDate = (dateVal: string | Date | undefined) => {
    if (!dateVal) return 'N/A';
    const d = new Date(dateVal);
    return isNaN(d.getTime()) ? 'N/A' : d.toLocaleDateString(activeLocale, { day: 'numeric', month: 'short', year: 'numeric' });
  };

  // Same "original price" fallback the plan cards use, so the headline % always matches the cards
  const getYearlyDiscountPct = (plan: Plan) => {
    const price = plan.yearlyPrice;
    const orig = plan.originalYearlyPrice || (price > 0 ? Math.round(price * 3.5) : 3500);
    return orig > price ? Math.round(((orig - price) / orig) * 100) : 0;
  };

  const formatSubscriptionDateTime = (dateVal: string | Date | undefined) => {
    if (!dateVal) return 'N/A';
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return 'N/A';
    const dateStr = d.toLocaleDateString(activeLocale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
    const timeStr = d.toLocaleTimeString(activeLocale, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }).replace(/\s+/g, '\u00A0');
    return `${dateStr}\u00A0at\u00A0${timeStr}`;
  };

  const getRemainingTimeBadge = (dateVal: string | Date | undefined) => {
    if (!dateVal) return null;
    const diffMs = new Date(dateVal).getTime() - Date.now();
    if (diffMs <= 0) {
      return (
        <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
          Expired
        </span>
      );
    }
    const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
    const days = Math.floor(totalHours / 24);
    if (days >= 2) {
      return (
        <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
          in {days}d
        </span>
      );
    }
    if (totalHours >= 1) {
      const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
      return (
        <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
          in {totalHours}h {mins}m
        </span>
      );
    }
    const mins = Math.max(1, Math.floor(diffMs / (1000 * 60)));
    return (
      <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300 animate-pulse">
        in {mins}m
      </span>
    );
  };

  // Dynamic primary plan calculation from backend/admin (no hardcoded prices)
  const primaryPlan = plans.length > 0 ? plans[0] : activePlanDetails;
  const primaryPlanPrice = primaryPlan?.yearlyPrice ?? 999;
  const primaryOrigPrice = primaryPlan?.originalYearlyPrice && primaryPlan.originalYearlyPrice > primaryPlanPrice
    ? primaryPlan.originalYearlyPrice
    : (primaryPlanPrice > 0 ? Math.round(primaryPlanPrice * 3.5) : 3500);
  const primaryTrialHours = primaryPlan?.trialHours || (primaryPlan?.trialDays ? primaryPlan.trialDays * 24 : 48);

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    setCouponLoading(true);
    setCouponError(null);
    setCouponSuccess(null);
    try {
      const res = await apiFetch(`${apiUrl}/subscriptions/validate-coupon`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'X-Platform': Capacitor.getPlatform()
        },
        body: JSON.stringify({ couponCode: couponCode.trim() })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Coupon validation failed.');
      }
      setAppliedCoupon({
        code: data.couponCode,
        discountType: data.discountType,
        discountValue: data.discountValue
      });
      setCouponSuccess(`Coupon code '${data.couponCode}' applied successfully!`);
    } catch (err: any) {
      setCouponError(err.message || 'Error validating coupon.');
      setAppliedCoupon(null);
    } finally {
      setCouponLoading(false);
    }
  };

  // Fetch plans and current subscription status
  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      // 1. Fetch Plans
      const plansRes = await apiFetch(`${apiUrl}/subscriptions/plans`, { auth: false });
      if (!plansRes.ok) throw new Error('Failed to load subscription plans.');
      const plansData = await plansRes.json();
      setPlans(plansData);

      // 2. Fetch User Subscription Info
      if (token) {
        const subRes = await apiFetch(`${apiUrl}/subscriptions/current`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (subRes.ok) {
          const subData = await subRes.json();
          setActiveSub(subData.subscription);
          setActivePlanDetails(subData.plan);
          setCancelledSub(subData.cancelledSubscription || null);
          setInvoices(subData.invoices || []);
          setTransactions(subData.transactions || []);
          if (subData.gstPercentage !== undefined) {
            setGstPercentage(subData.gstPercentage);
          }
          if (subData.subscriptionGstInclusive !== undefined) {
            setSubscriptionGstInclusive(subData.subscriptionGstInclusive);
          }
          setCanStartTrial(!!subData.canStartTrial);
          setHasUsedTrial(!!subData.hasUsedTrial);
          setTrialHoursRemaining(subData.trialHoursRemaining || 0);

          // Show popup if the user can start a trial and does not have an active subscription
          const hasActive = subData.subscription && (
            (subData.subscription.status === 'active' && new Date(subData.subscription.endDate) > new Date()) ||
            (subData.subscription.status === 'trialing' && subData.subscription.trialEndDate && new Date(subData.subscription.trialEndDate) > new Date())
          );
          if (!hasActive && subData.canStartTrial) {
            setShowTrialPopup(true);
          }
          if (hasActive && isBlocking) {
            window.dispatchEvent(new CustomEvent('subscription-updated'));
          }
        }
      }
    } catch (err: any) {
      const msg = err.message || '';
      if (msg.includes('Failed to fetch') || msg.includes('NetworkError') || !navigator.onLine) {
        setError('Unable to load subscription details. Please check your internet connection.');
      } else {
        setError(msg || 'An error occurred loading subscription details.');
      }
    } finally {
      setLoading(false);
    }
  };

  // Filtered invoices and transactions based on date range
  const filteredInvoices = React.useMemo(() => {
    let list = invoices;
    const now = new Date();
    if (billingDateFilter === '30D') {
      const past30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      list = list.filter((inv) => new Date(inv.createdAt) >= past30);
    } else if (billingDateFilter === '90D') {
      const past90 = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      list = list.filter((inv) => new Date(inv.createdAt) >= past90);
    } else if (billingDateFilter === 'CUSTOM') {
      if (billingStartDate) {
        const start = new Date(billingStartDate);
        start.setHours(0, 0, 0, 0); // local midnight (a bare YYYY-MM-DD parses as 05:30 IST)
        list = list.filter((inv) => new Date(inv.createdAt) >= start);
      }
      if (billingEndDate) {
        const end = new Date(billingEndDate);
        end.setHours(23, 59, 59, 999);
        list = list.filter((inv) => new Date(inv.createdAt) <= end);
      }
    }
    return list;
  }, [invoices, billingDateFilter, billingStartDate, billingEndDate]);

  const filteredTransactions = React.useMemo(() => {
    let list = transactions;
    const now = new Date();
    if (billingDateFilter === '30D') {
      const past30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      list = list.filter((tx) => new Date(tx.createdAt) >= past30);
    } else if (billingDateFilter === '90D') {
      const past90 = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      list = list.filter((tx) => new Date(tx.createdAt) >= past90);
    } else if (billingDateFilter === 'CUSTOM') {
      if (billingStartDate) {
        const start = new Date(billingStartDate);
        start.setHours(0, 0, 0, 0); // local midnight (a bare YYYY-MM-DD parses as 05:30 IST)
        list = list.filter((tx) => new Date(tx.createdAt) >= start);
      }
      if (billingEndDate) {
        const end = new Date(billingEndDate);
        end.setHours(23, 59, 59, 999);
        list = list.filter((tx) => new Date(tx.createdAt) <= end);
      }
    }
    return list;
  }, [transactions, billingDateFilter, billingStartDate, billingEndDate]);

  const handleStartTrial = async () => {
    setTrialLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiFetch(`${apiUrl}/subscriptions/start-trial`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'X-Platform': Capacitor.getPlatform()
        }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to start free trial.');
      setSuccessMsg(data.message || `Congratulations! Your ${primaryTrialHours}-hour free trial has been activated.`);
      setShowTrialPopup(false);
      await fetchData();
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setError(err.message || 'Error starting free trial.');
    } finally {
      setTrialLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const handleOnline = () => {
      fetchData();
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [apiUrl, token]);

  const [showCancelConfirmModal, setShowCancelConfirmModal] = useState<boolean>(false);

  const confirmCancelAutoRenew = async () => {
    setShowCancelConfirmModal(false);
    setActionLoading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await apiFetch(`${apiUrl}/subscriptions/cancel`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to cancel subscription.');

      setSuccessMsg(data.message || 'Subscription has been cancelled. Access has been deactivated.');
      await fetchData();
      window.dispatchEvent(new CustomEvent('subscription-updated'));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleReactivateSubscription = async () => {
    setActionLoading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await apiFetch(`${apiUrl}/subscriptions/reactivate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to reactivate subscription.');

      setSuccessMsg(data.message || 'Subscription reactivated successfully!');
      await fetchData();
      window.dispatchEvent(new CustomEvent('subscription-updated'));
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDownloadPDF = async (invoiceId: string, invoiceNumber: string) => {
    setError(null);
    setSuccessMsg(null);
    setActionLoading(true);

    try {
      await downloadFile({
        url: `${apiUrl}/subscriptions/invoices/${invoiceId}/download`,
        filename: `Invoice-${invoiceNumber}.pdf`,
        token
      });
      setSuccessMsg('Invoice PDF downloaded successfully.');
    } catch (err: any) {
      console.error('Error downloading invoice PDF:', err);
      setError(err.message || 'Error downloading invoice PDF.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSubscribe = async (planId: string) => {
    setActionLoading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      // 1. Create order
      const orderRes = await apiFetch(`${apiUrl}/subscriptions/create-order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'X-Platform': Capacitor.getPlatform()
        },
        body: JSON.stringify({
          planId,
          billingCycle,
          enableAutoPay,
          couponCode: appliedCoupon ? appliedCoupon.code : undefined
        })
      });

      const orderData = await orderRes.json();
      if (!orderRes.ok) throw new Error(orderData.message || t('subPay.failedToInitOrder', 'Failed to initialize order.'));

      if (orderData.gateway === 'free') {
        setSuccessMsg(t('subPay.promoActivated', { plan: orderData.planName }, `Congratulations! Your promo subscription to ${orderData.planName} has been successfully activated.`));
        setAppliedCoupon(null);
        setCouponCode('');
        setCouponSuccess(null);
        setActionLoading(false);
        await fetchData();
        window.dispatchEvent(new CustomEvent('subscription-updated'));
        if (onSuccess) onSuccess();
        return;
      } else if (orderData.gateway === 'mock') {
        // Handle mock payment verification immediately
        const verifyRes = await apiFetch(`${apiUrl}/subscriptions/mock-verify`, { timeoutMs: 180000,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            'X-Platform': Capacitor.getPlatform()
          },
          body: JSON.stringify({ 
            orderId: orderData.orderId,
            subscriptionId: orderData.subscriptionId
          })
        });
        const verifyData = await verifyRes.json();
        if (!verifyRes.ok) throw new Error(verifyData.message || t('subPay.mockVerifyFailed', 'Mock payment verification failed.'));

        setSuccessMsg(t('subPay.subscriptionActivated', { plan: orderData.planName }, `Congratulations! Your subscription to ${orderData.planName} has been successfully activated.`));
        setActionLoading(false);
        await fetchData();
        window.dispatchEvent(new CustomEvent('subscription-updated'));
        if (onSuccess) onSuccess();
        return;
      } else if (orderData.gateway === 'razorpay') {
        // Handle real Razorpay Checkout modal
        const options: any = {
          key: orderData.keyId,
          name: branding.appName,
          description: orderData.subscriptionMode
            ? `AutoPay Subscription to ${orderData.planName}`
            : `Subscription to ${orderData.planName}`,
          handler: async (response: any) => {
            setActionLoading(true);
            try {
              const verifyRes = await apiFetch(`${apiUrl}/subscriptions/verify-payment`, { timeoutMs: 180000,
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${token}`,
                  'X-Platform': Capacitor.getPlatform()
                },
                body: JSON.stringify({
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_subscription_id: response.razorpay_subscription_id,
                  razorpay_signature: response.razorpay_signature
                })
              });
              const verifyData = await verifyRes.json();
              if (!verifyRes.ok) throw new Error(verifyData.message || t('subPay.paymentVerifyFailed', 'Payment verification failed.'));

              setSuccessMsg(t('subPay.paymentVerifiedActive', { plan: orderData.planName }, `Congratulations! Your payment has been verified and your subscription to ${orderData.planName} is now active.`));
              await fetchData();
              window.dispatchEvent(new CustomEvent('subscription-updated'));
              if (onSuccess) onSuccess();
            } catch (err: any) {
              setError(err.message || t('subPay.paymentVerifyError', 'Error verifying Razorpay payment signature.'));
            } finally {
              setActionLoading(false);
            }
          },
          prefill: {
            name: user?.name || '',
            email: user?.email || ''
          },
          theme: {
            color: '#2563EB'
          },
          retry: {
            enabled: true,
            max_count: 4
          },
          modal: {
            backdropclose: false,
            escape: false,
            handleback: false,
            ondismiss: () => {
              setActionLoading(false);
            }
          }
        };

        if (orderData.subscriptionMode && orderData.subscriptionId) {
          options.subscription_id = orderData.subscriptionId;
        } else {
          options.amount = orderData.amount;
          options.currency = orderData.currency;
          options.order_id = orderData.orderId;
        }

        await ensureRazorpay();
        const rzp = new (window as any).Razorpay(options);
        rzp.on('payment.failed', (resp: any) => {
          console.warn('[Razorpay] Payment failed event:', resp?.error);
          setError(resp?.error?.description || resp?.error?.reason || 'Payment could not be completed.');
          setActionLoading(false);
        });
        rzp.open();
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred during payment checkout.');
      setActionLoading(false);
    }
  };

  const handleEnableAutoPay = async () => {
    setAutoPayActionLoading(true);
    setError(null);
    setSuccessMsg(null);
    setShowEnableAutoPayModal(false);

    try {
      const res = await apiFetch(`${apiUrl}/subscriptions/autopay/setup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'X-Platform': Capacitor.getPlatform()
        }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to setup AutoPay mandate.');

      if (data.gateway === 'mock') {
        const verifyRes = await apiFetch(`${apiUrl}/subscriptions/autopay/mock-verify-mandate`, { timeoutMs: 180000,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ subscriptionId: data.subscriptionId })
        });
        const verifyData = await verifyRes.json();
        if (!verifyRes.ok) throw new Error(verifyData.message || 'Failed to verify mock mandate.');
        setSuccessMsg(verifyData.message || 'AutoPay has been successfully enabled!');
        await fetchData();
        window.dispatchEvent(new CustomEvent('subscription-updated'));
        return;
      }

      if (data.gateway === 'razorpay') {
        const options = {
          key: data.keyId,
          subscription_id: data.subscriptionId,
          name: branding.appName,
          description: `AutoPay Mandate Authorization - ${data.planName}`,
          handler: async (response: any) => {
            setAutoPayActionLoading(true);
            try {
              const verifyRes = await apiFetch(`${apiUrl}/subscriptions/autopay/verify-mandate`, { timeoutMs: 180000,
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${token}`,
                  'X-Platform': Capacitor.getPlatform()
                },
                body: JSON.stringify({
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_subscription_id: response.razorpay_subscription_id,
                  razorpay_signature: response.razorpay_signature
                })
              });
              const verifyData = await verifyRes.json();
              if (!verifyRes.ok) throw new Error(verifyData.message || 'Mandate verification failed.');
              setSuccessMsg(verifyData.message || 'AutoPay mandate successfully authorized and active!');
              await fetchData();
              window.dispatchEvent(new CustomEvent('subscription-updated'));
            } catch (vErr: any) {
              setError(vErr.message || 'Error verifying AutoPay mandate.');
            } finally {
              setAutoPayActionLoading(false);
            }
          },
          prefill: {
            name: user?.name || '',
            email: user?.email || ''
          },
          theme: { color: '#2563EB' },
          modal: {
            ondismiss: () => {
              setAutoPayActionLoading(false);
            }
          }
        };

        await ensureRazorpay();
        const rzp = new (window as any).Razorpay(options);
        rzp.on('payment.failed', (resp: any) => {
          setError(resp?.error?.description || 'Mandate authorization failed.');
          setAutoPayActionLoading(false);
        });
        rzp.open();
      }
    } catch (err: any) {
      setError(err.message || 'Error setting up AutoPay.');
    } finally {
      setAutoPayActionLoading(false);
    }
  };

  const handleDisableAutoPay = async () => {
    setAutoPayActionLoading(true);
    setError(null);
    setSuccessMsg(null);
    setShowDisableAutoPayModal(false);

    try {
      const res = await apiFetch(`${apiUrl}/subscriptions/autopay/cancel`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ reason: 'User disabled AutoPay from subscription page' })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to disable AutoPay.');
      setSuccessMsg(data.message || 'AutoPay has been disabled. Your active subscription remains valid until its expiry date.');
      await fetchData();
      window.dispatchEvent(new CustomEvent('subscription-updated'));
    } catch (err: any) {
      setError(err.message || 'Error disabling AutoPay.');
    } finally {
      setAutoPayActionLoading(false);
    }
  };

  const renderFeatureList = (features: FeatureFlag, plan?: Plan) => {
    const includedQuestions = billingCycle === 'yearly'
      ? (plan?.yearlyFreeQuestions ?? 10)
      : (plan?.monthlyFreeQuestions ?? 1);

    const featureLabels = [
      { 
        key: 'doctorQuestions', 
        label: `${includedQuestions} free question${includedQuestions > 1 ? 's' : ''} to our doctors per ${billingCycle === 'yearly' ? 'year' : 'month'} (reply within 48 hours)`,
        highlight: true,
        alwaysIncluded: true
      },
      { key: 'unlimitedReports', label: 'Unlimited Abbott CGM Report Uploads' },
      { key: 'advancedAnalysis', label: 'Advanced Spikes & Glucose Analysis' },
      { key: 'foodInsights', label: 'Top Safe / Moderate / Avoid Food Insights' },
      { key: 'exportReports', label: 'Export Comprehensive PDF Reports' },
      { key: 'premiumVideos', label: 'Premium Educational Guides & Videos' },
      { key: 'notifications', label: 'Custom Meal Reminders & Spikes Alerts' },
      { key: 'foodScanner', label: 'Food Scanner & Macros Estimation', highlight: true }
    ];

    return (
      <ul className="space-y-2.5 mt-2.5">
        {featureLabels.map((f) => {
          const hasFeature = f.alwaysIncluded ? true : !!(features as any)[f.key];
          const isHighlighted = f.highlight;
          return (
            <li key={f.key} className="flex items-start gap-2.5">
              {hasFeature ? (
                <span className="h-5 w-5 rounded-full flex items-center justify-center shrink-0 mt-px bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
              ) : (
                <span className="h-5 w-5 rounded-full flex items-center justify-center shrink-0 mt-px bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                  <X className="h-3 w-3" strokeWidth={3} />
                </span>
              )}
              <div className="flex-1 flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                <span className={`text-xs leading-snug ${
                  hasFeature
                    ? isHighlighted
                      ? 'font-semibold text-blue-700 dark:text-blue-300'
                      : 'text-slate-700 dark:text-slate-200 font-medium'
                    : 'text-slate-400 dark:text-slate-500 line-through'
                }`}>
                  {f.label}
                </span>
                {isHighlighted && hasFeature && (
                  <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium shrink-0 bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">
                    {t('sub.included', 'Included')}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    );
  };

  if (loading) {
    return (
      <div className="min-h-full bg-slate-50 dark:bg-slate-950 flex flex-col pt-12 pb-24 px-4">
        <div className="w-full max-w-2xl mx-auto flex-1 flex flex-col justify-center items-center gap-2.5">
          <div className="h-12 w-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-center">
            <Loader2 className="h-6 w-6 text-primary animate-spin" />
          </div>
          <span className="text-sm text-slate-500 dark:text-slate-400 font-medium">{t('sub.fetchingPlans', 'Fetching plans and billing data...')}</span>
        </div>
      </div>
    );
  }

  // Display-only: which date the current-plan hero counts down to, and how much of the period remains
  const heroEndDate = activeSub
    ? (activeSub.status === 'trialing' && activeSub.trialEndDate ? activeSub.trialEndDate : activeSub.endDate)
    : undefined;
  const heroRemainingPct = activeSub ? getRemainingPct(activeSub.startDate, heroEndDate) : null;

  return (
    <div className="pb-28 px-4 max-w-2xl mx-auto bg-slate-50 dark:bg-slate-950 min-h-full h-full overflow-y-auto w-full font-sans antialiased text-slate-800 dark:text-slate-100">
      {/* Sticky Header */}
      <div
        className="sticky top-0 z-30 bg-white/95 dark:bg-slate-950/95 border-b border-slate-200/70 dark:border-slate-800 text-slate-900 dark:text-white -mx-4 px-4 pb-3 flex items-center justify-between gap-2.5"
        style={isBlocking ? { paddingTop: 'calc(env(safe-area-inset-top, 24px) + 12px)' } : { paddingTop: '12px' }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {!isBlocking && (
            <button
              onClick={onBack}
              className="h-9 w-9 shrink-0 rounded-xl flex items-center justify-center bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
              title={t('goBackTitle')}
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="text-base font-semibold leading-tight text-slate-900 dark:text-white truncate">
              Subscription & Plans
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              Manage your membership & clinical features
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isTrialActive && (
            <button
              onClick={() => {
                if (onSuccess) onSuccess();
                else if (onBack) onBack();
              }}
              className="h-9 px-3 rounded-full text-xs font-semibold flex items-center gap-1.5 bg-emerald-50 text-emerald-700 border border-emerald-100 hover:bg-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/20 transition-colors cursor-pointer"
            >
              <span>Explore App</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          {isBlocking && (
            <button
              onClick={onBack}
              className="h-9 px-3.5 rounded-full text-xs font-semibold flex items-center bg-rose-50 text-rose-600 border border-rose-100 hover:bg-rose-100 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/20 transition-colors cursor-pointer"
            >
              <span>{t('signOutAction')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Active Subscription Hero + Management */}
      {activeSub && activePlanDetails ? (
        <>
          <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="relative overflow-hidden bg-blue-50 dark:bg-slate-900 text-slate-900 dark:text-white -mx-4 px-4 pt-3 pb-14 rounded-b-[20px] border-b border-blue-100 dark:border-slate-800">
            <HealthBandPattern icon={Crown} className="!text-primary dark:!text-blue-400" />
            <div className="relative flex items-start justify-between gap-2.5">
              <div className="min-w-0">
                <span className={`${pillBase} bg-white dark:bg-slate-800 border border-blue-100 dark:border-slate-700 text-primary dark:text-blue-300`}>
                  {activeSub.status === 'trialing' ? <Gift className="h-3 w-3" /> : <Crown className="h-3 w-3" />}
                  <span>{activeSub.status === 'trialing' ? '48-Hour Free Trial Active' : t('sub.yourCurrentTier', 'Your Current Tier')}</span>
                </span>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white leading-tight mt-2 break-words">
                  {activePlanDetails.name}
                </h2>
                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  {activeSub.status === 'trialing' && (
                    <span className={`${pillBase} bg-amber-50 text-amber-700 border border-amber-100 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/20`}>
                      {t('sub.freeTrial', 'Free Trial')}
                    </span>
                  )}
                  {activeSub.status === 'active' && !activeSub.cancelAtPeriodEnd && (
                    <span className={`${pillBase} bg-emerald-50 text-emerald-700 border border-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/20`}>
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      {t('subscriptionUi.statusActive', 'Active')}
                    </span>
                  )}
                  {activeSub.cancelAtPeriodEnd && (
                    <span className={`${pillBase} bg-rose-50 text-rose-700 border border-rose-100 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/20`}>
                      {t('subscriptionUi.statusCancelled', 'Cancelled')}
                    </span>
                  )}
                  {activeSub.status !== 'trialing' && (
                    <span className={`${pillBase} bg-white dark:bg-slate-800 border border-blue-100 dark:border-slate-700 text-primary dark:text-blue-300`}>
                      <RefreshCw className="h-3 w-3" />
                      {activeSub.autoPayEnabled ? 'AutoPay ON' : 'AutoPay OFF'}
                    </span>
                  )}
                </div>
              </div>
              <div className="text-right shrink-0">
                {activeSub.status === 'trialing' ? (
                  <>
                    <p className="text-2xl font-bold text-slate-900 dark:text-white leading-none tabular-nums">₹0</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Free (48 Hours)</p>
                  </>
                ) : (
                  <>
                    <p className="text-2xl font-bold text-slate-900 dark:text-white leading-none tabular-nums">
                      ₹{activeSub.billingCycle === 'yearly' ? activePlanDetails.yearlyPrice : activePlanDetails.monthlyPrice}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      / {activeSub.billingCycle === 'yearly' ? 'year' : 'month'}
                    </p>
                  </>
                )}
              </div>
            </div>

          </motion.section>

          {/* Overlapping plan details card */}
          <motion.section {...fadeUp(0.08)} className="relative z-10 -mt-10 mb-4 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.18)]">
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {activeSub.status === 'trialing'
                ? `You are currently in your 48-Hour Free Trial period with complimentary access to ${activePlanDetails.name} features. No payment was charged. You may explore the app freely, or subscribe below to keep uninterrupted access once your trial ends.`
                : activePlanDetails.description}
            </p>

            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              <div className="flex items-center justify-between gap-2.5 py-3">
                <span className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 shrink-0">
                  <Calendar className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  <span>{t('startDateLabel', 'Start Date')}</span>
                </span>
                <span className="text-xs font-medium text-slate-900 dark:text-white text-right">
                  {formatSubscriptionDateTime(activeSub.startDate)}
                </span>
              </div>
              <div className="pt-3">
                <div className="flex items-center justify-between gap-2.5">
                  <span className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 shrink-0">
                    <Clock className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                    <span>{activeSub.status === 'trialing' ? t('sub.trialExpiry', 'Trial Expiry') : activeSub.cancelAtPeriodEnd ? t('sub.expiryDate', 'Expiry Date') : t('sub.renewalDate', 'Renewal Date')}</span>
                  </span>
                  <span className="text-xs font-medium text-slate-900 dark:text-white text-right">
                    {formatSubscriptionDateTime(activeSub.status === 'trialing' && activeSub.trialEndDate ? activeSub.trialEndDate : activeSub.endDate)}
                  </span>
                </div>
                <div className="mt-2.5 flex items-center gap-2.5">
                  {heroRemainingPct !== null && (
                    <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full rounded-full bg-primary dark:bg-blue-500 transition-all" style={{ width: `${heroRemainingPct}%` }} />
                    </div>
                  )}
                  <span className={heroRemainingPct !== null ? 'shrink-0' : 'ml-auto'}>
                    {getRemainingTimeBadge(activeSub.status === 'trialing' && activeSub.trialEndDate ? activeSub.trialEndDate : activeSub.endDate)}
                  </span>
                </div>
              </div>
            </div>
          </motion.section>
        </>
      ) : (
        <>
          <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="relative overflow-hidden bg-blue-50 dark:bg-slate-900 text-slate-900 dark:text-white -mx-4 px-4 pt-3 pb-14 rounded-b-[20px] border-b border-blue-100 dark:border-slate-800">
            <HealthBandPattern icon={Crown} className="!text-primary dark:!text-blue-400" />
            <div className="relative flex items-start gap-2.5">
              <span className="h-9 w-9 rounded-xl bg-primary text-white flex items-center justify-center shrink-0">
                <Crown className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h3 className="text-xl font-bold text-slate-900 dark:text-white leading-tight">Unlock Full {branding.appName} Access</h3>
              </div>
            </div>
          </motion.section>
          <motion.section {...fadeUp(0.08)} className="relative z-10 -mt-10 mb-4 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.18)] flex items-start gap-2.5">
            <span className="h-9 w-9 rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-300 flex items-center justify-center shrink-0">
              <Info className="h-4 w-4" />
            </span>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Choose a premium tier to upload CGM reports, calculate insights, and receive spike alerts.
            </p>
          </motion.section>
        </>
      )}

      {/* Dynamic Top Banner: Trial Active Welcome vs. Full Access Locked */}
      {isTrialActive ? (
        <motion.section {...fadeUp(0.02)} className={`${cardCls} mb-4 p-4`}>
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className={`${pillBase} ${pillTone.emerald}`}>
                <Gift className="w-3.5 h-3.5" />
                <span>48-Hour Free Trial Active</span>
              </span>
              <span className={`${pillBase} ${pillTone.slate}`}>
                <Clock className="w-3.5 h-3.5" />
                <span>{liveTrialText || `${trialHoursRemaining}h remaining`}</span>
              </span>
            </div>

            <h2 className="text-sm font-semibold leading-snug text-slate-900 dark:text-white">
              Welcome to {branding.appName}! You&apos;re on Free Trial
            </h2>

            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
              You currently have full, complimentary access to explore all premium features—CGM spike analysis, meal logs, food scanner, and doctor consultations.
            </p>

            <div className="mt-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-200 text-xs leading-relaxed flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Important: </span>
                Once your 48-hour trial ends, you will need an active subscription plan to continue accessing the app. You can subscribe to an annual plan below anytime to keep uninterrupted access.
              </div>
            </div>

            {/* Action Buttons */}
            <div className="mt-4">
              <button
                onClick={() => {
                  if (onSuccess) onSuccess();
                  else if (onBack) onBack();
                }}
                className="w-full min-h-[42px] py-3 px-4 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Compass className="w-4 h-4" />
                <span>Explore App Now (Free Access)</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </motion.section>
      ) : isBlocking ? (
        <motion.section {...fadeUp(0.02)} className="mb-4 rounded-2xl p-4 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 flex items-start gap-2.5">
          <span className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0 bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
            <Lock className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
              {t('subPay.fullAccessLocked', 'Full Access Locked')}
            </p>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white leading-snug mt-0.5">
              {t('subPay.unlockUnlimited', { app: branding.appName }, `Unlock Unlimited ${branding.appName} Access`)}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
              {t('subPay.trialEnded', 'Your free trial has ended. Subscribe or apply a promo coupon below to access your daily habits, CGM reports, and food scanner.')}
            </p>
          </div>
        </motion.section>
      ) : null}

      {error && (
        <div className="mb-4 p-3.5 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 text-sm font-medium rounded-xl border border-rose-200 dark:border-rose-500/25 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-500" />
            <span className="truncate">{error}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchData()}
            disabled={loading}
            className="h-8 px-3 bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-slate-800 text-xs font-semibold rounded-lg ring-1 ring-rose-200 dark:ring-rose-500/30 transition shrink-0 cursor-pointer flex items-center gap-1"
          >
            {loading && <Loader2 className="w-3 h-3 animate-spin" />}
            <span>Retry</span>
          </button>
        </div>
      )}

      {successMsg && (
        <div className="mb-4 p-3.5 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 text-sm font-medium rounded-xl border border-emerald-200 dark:border-emerald-500/25 flex items-start gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Subscription management (below the hero band) */}
      {activeSub && activePlanDetails ? (
        <>
          {/* Existing Subscriber AutoPay Management Card */}
          {activeSub.status !== 'trialing' && (
            <motion.section {...fadeUp(0.1)} className={`${cardCls} p-4 mb-4`}>
              <SectionTitle
                icon={RefreshCw}
                title="AutoPay & Recurring Renewal"
                right={
                  <span className={`${pillBase} shrink-0 ${activeSub.autoPayEnabled ? pillTone.emerald : pillTone.slate}`}>
                    {activeSub.autoPayEnabled && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />}
                    <span>{activeSub.autoPayEnabled ? 'AutoPay ON' : 'AutoPay OFF'}</span>
                  </span>
                }
              />

              <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                <div className="flex items-center justify-between gap-2.5 py-3">
                  <span className="text-xs text-slate-500 dark:text-slate-400">Recurring Amount</span>
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap tabular-nums">
                    ₹{(activeSub.recurringAmount || (activeSub.billingCycle === 'yearly' ? activePlanDetails.yearlyPrice : activePlanDetails.monthlyPrice)).toFixed(2)}
                    <span className="text-xs font-medium text-slate-400 ml-1">/ {activeSub.billingCycle === 'yearly' ? 'year' : 'month'}</span>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2.5 py-3">
                  <span className="text-xs text-slate-500 dark:text-slate-400">Next Deduction</span>
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {activeSub.autoPayEnabled
                      ? formatShortDate(activeSub.nextBillingDate || activeSub.endDate)
                      : 'None (Manual)'}
                  </span>
                </div>
                {activeSub.mandateDetails && (
                  <div className="flex items-center justify-between gap-2.5 py-3">
                    <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">Payment Method</span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 text-right flex items-center gap-1.5 min-w-0">
                      <CreditCard className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">
                        {activeSub.mandateDetails.authType || activeSub.mandateDetails.method || 'Card / UPI'} {activeSub.mandateDetails.last4 ? `(ending ${activeSub.mandateDetails.last4})` : ''}
                      </span>
                    </span>
                  </div>
                )}
              </div>

              {activeSub.lastPaymentStatus === 'failed' && (
                <div className="mt-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <span className="text-sm font-semibold block">{t('subPay.lastAutopayFailed', 'Last AutoPay charge failed')}</span>
                    <span className="text-xs text-rose-600/90 dark:text-rose-400 block mt-0.5 break-words">
                      {activeSub.lastFailureReason || t('subPay.cardDeclined', 'Card declined or mandate expired.')}
                    </span>
                  </div>
                </div>
              )}

              <div className="mt-4">
                {activeSub.autoPayEnabled ? (
                  <button
                    onClick={() => setShowDisableAutoPayModal(true)}
                    disabled={autoPayActionLoading}
                    className="w-full h-10 px-4 rounded-xl bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-slate-200 dark:border-slate-700 hover:border-rose-200 dark:hover:border-rose-500/30 text-sm font-semibold transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    {autoPayActionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4" />}
                    <span>Turn Off AutoPay</span>
                  </button>
                ) : (
                  <button
                    onClick={() => setShowEnableAutoPayModal(true)}
                    disabled={autoPayActionLoading}
                    className="w-full h-10 px-4 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    {autoPayActionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                    <span>Enable AutoPay (Recurring Renewal)</span>
                  </button>
                )}
              </div>
            </motion.section>
          )}

          {activeSub.cancelAtPeriodEnd ? (
            <motion.section {...fadeUp(0.12)} className={`${cardCls} p-4 mb-6 space-y-3`}>
              <div className="flex items-start gap-2.5">
                <span className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0 bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300">
                  <AlertTriangle className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white leading-tight">Subscription Cancelled</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    Auto-renewal is turned off. Your premium features remain active until {formatSubscriptionDateTime(activeSub.status === 'trialing' && activeSub.trialEndDate ? activeSub.trialEndDate : activeSub.endDate)}.
                  </p>
                </div>
              </div>
              <button
                onClick={handleReactivateSubscription}
                disabled={actionLoading}
                className="w-full h-10 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                {actionLoading ? t('common.processing', 'Processing...') : 'Reactivate Subscription'}
              </button>
            </motion.section>
          ) : (
            <div className="mb-6 space-y-2.5">
              {activeSub.status === 'trialing' && (
                <button
                  onClick={() => {
                    if (onSuccess) onSuccess();
                    else if (onBack) onBack();
                  }}
                  className="w-full min-h-[42px] py-3 px-4 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  <Compass className="w-4 h-4" />
                  <span>Explore App Now (Trial Active)</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
              <button
                onClick={() => setShowCancelConfirmModal(true)}
                disabled={actionLoading}
                className="w-full h-10 rounded-xl bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-slate-200 dark:border-slate-700 text-sm font-semibold transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                <X className="w-4 h-4" />
                <span>{actionLoading ? 'Processing...' : (activeSub.status === 'trialing' ? 'Cancel Free Trial' : 'Cancel Subscription')}</span>
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          {cancelledSub && (
            <motion.section {...fadeUp(0.04)} className="mb-4 p-4 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 flex items-start gap-2.5">
              <span className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0 bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300">
                <AlertTriangle className="h-4 w-4" />
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-rose-900 dark:text-rose-200 leading-tight">Subscription Cancelled</span>
                  <span className={`${pillBase} ${pillTone.rose} shrink-0`}>Inactive</span>
                </div>
                <p className="text-xs mt-1 leading-relaxed text-rose-800/90 dark:text-rose-300/90">
                  Your subscription has been cancelled and access is deactivated. Choose a plan below or apply a promo coupon code to reactivate your access.
                </p>
                <button
                  onClick={handleReactivateSubscription}
                  disabled={actionLoading}
                  className="mt-3 h-10 px-4 bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                >
                  {actionLoading ? 'Processing...' : 'Reactivate Subscription'}
                </button>
              </div>
            </motion.section>
          )}
        </>
      )}

      {/* Modern Cancel Auto-Renewal Modal */}
      {showCancelConfirmModal && activeSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 w-full max-w-sm border border-slate-200 dark:border-slate-800 shadow-lg animate-scaleIn text-slate-800 dark:text-slate-100 text-center">
            <div className="mx-auto w-10 h-10 bg-rose-50 dark:bg-rose-500/10 text-rose-600 rounded-xl flex items-center justify-center mb-3">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1.5">
              {activeSub.status === 'trialing' ? 'Cancel Free Trial?' : 'Cancel Subscription?'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-5">
              {activeSub.status === 'trialing'
                ? 'Your free trial auto-renewal will be cancelled and you will not be billed. You will retain access until the 48-hour trial period finishes.'
                : `Your subscription auto-renewal will be turned off immediately. You will retain full access until ${formatShortDate(activeSub.endDate)}. After this date, you will not be charged again.`
              }
            </p>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowCancelConfirmModal(false)}
                className="flex-1 h-10 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold rounded-xl transition-colors"
              >
                Keep Active
              </button>
              <button
                type="button"
                onClick={confirmCancelAutoRenew}
                className="flex-1 h-10 bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold rounded-xl transition-colors"
              >
                Confirm Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pricing Cards Listing */}
      <section className="mb-6">
        {/* Section Header for Subscription Plans */}
        <div className="mb-3">
          <SectionTitle
            icon={Crown}
            title={t('sub.membershipPlans', 'Mito_Reboot Membership Plans')}
            hint="Choose your plan and select AutoPay for uninterrupted health tracking"
          />
        </div>

        {/* Billing Cycle Segmented Control */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 mb-2.5">
          <button
            type="button"
            onClick={() => setBillingCycle('monthly')}
            className={`h-10 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              billingCycle === 'monthly'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setBillingCycle('yearly')}
            className={`h-10 rounded-lg text-sm font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
              billingCycle === 'yearly'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <span>Annual</span>
            <span className={`${pillBase} ${pillTone.emerald}`}>
              Best Value
            </span>
          </button>
        </div>

        <div className="flex justify-center mb-4">
          <span className={`${pillBase} ${pillTone.indigo} text-xs py-1 px-3`}>
            <BadgePercent className="w-3.5 h-3.5" />
            <span>
              {(() => {
                const best = plans.reduce((m, p) => Math.max(m, getYearlyDiscountPct(p)), 0);
                return best > 0 ? `Save up to ${best}% with Annual Billing` : 'Annual billing available';
              })()}
            </span>
          </span>
        </div>

        {/* Coupon Input Area */}
        {branding.enableSubscriptionCoupons && !isIOSAppStoreBlocked && (
          <div className={`${cardCls} p-4 mb-4`}>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0 bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300">
                  <Ticket className="h-4 w-4" />
                </span>
                <label className="text-sm font-semibold text-slate-800 dark:text-slate-100 leading-snug">
                  {t('sub.haveCoupon', 'Have a promo coupon code?')}
                </label>
              </div>
              {appliedCoupon && (
                <span className={`${pillBase} ${pillTone.emerald} shrink-0`}>
                  <CheckCircle2 className="w-3 h-3" />
                  Applied: {appliedCoupon.code}
                </span>
              )}
            </div>
            <div className="relative">
              <input
                type="text"
                placeholder={t('enterPromoCodePlaceholder', 'e.g. SAVE20, FREE100')}
                value={couponCode}
                onChange={(e) => {
                  setCouponCode(e.target.value.toUpperCase());
                  if (couponError) setCouponError(null);
                }}
                disabled={couponLoading || !!appliedCoupon}
                className="w-full h-10 pl-3.5 pr-28 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-800 dark:text-slate-100 placeholder:normal-case placeholder:tracking-normal placeholder:font-medium placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary focus:bg-white dark:focus:bg-slate-800 disabled:opacity-60 transition-colors"
              />
              {appliedCoupon ? (
                <button
                  type="button"
                  onClick={() => {
                    setAppliedCoupon(null);
                    setCouponCode('');
                    setCouponSuccess(null);
                  }}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 h-8 px-3.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold ring-1 ring-slate-200 dark:ring-slate-700 transition"
                >
                  Clear
                </button>
              ) : (
                <button
                  type="button"
                  id="apply-coupon-btn"
                  onClick={handleApplyCoupon}
                  disabled={couponLoading || !couponCode.trim()}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 h-8 px-4 rounded-lg bg-primary hover:bg-primary-dark disabled:opacity-50 text-white text-xs font-semibold transition-colors flex items-center gap-1.5"
                >
                  {couponLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{couponLoading ? 'Checking...' : 'Apply'}</span>
                </button>
              )}
            </div>
            {couponError && (
              <div className="mt-2.5 flex items-center gap-2 px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs font-medium">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-500" />
                <span>{couponError}</span>
              </div>
            )}
            {couponSuccess && (
              <div className="mt-2.5 flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                <span>{couponSuccess}</span>
              </div>
            )}
          </div>
        )}

        <div className="space-y-4">
          {plans.map((plan) => {
            const isTrialActive = activeSub && activeSub.status === 'trialing' && activeSub.trialEndDate && new Date(activeSub.trialEndDate) > new Date();
            const isPaidActive = activeSub && activeSub.status === 'active' && new Date(activeSub.endDate) > new Date();
            const isActivePlan = isPaidActive;
            const price = billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
            const currencySymbol = '₹';
            const cycleText = billingCycle === 'yearly' ? 'year' : 'month';
            const cycleShort = billingCycle === 'yearly' ? 'yr' : 'mo';

            // Calculate coupon discount
            let discount = 0;
            if (appliedCoupon) {
              if (appliedCoupon.discountType === 'percentage') {
                discount = parseFloat(((price * appliedCoupon.discountValue) / 100).toFixed(2));
              } else {
                discount = appliedCoupon.discountValue;
              }
              if (discount > price) {
                discount = price;
              }
            }
            const finalPrice = parseFloat((price - discount).toFixed(2));
            const origPrice = billingCycle === 'yearly'
              ? (plan.originalYearlyPrice || (price > 0 ? Math.round(price * 3.5) : 3500))
              : (plan.originalMonthlyPrice || (price > 0 ? Math.round(price * 1.5) : 350));
            const hasOriginalPrice = origPrice > price;
            const discountPct = hasOriginalPrice ? Math.round(((origPrice - price) / origPrice) * 100) : 0;
            const planTrialHours = plan.trialHours || (plan.trialDays ? plan.trialDays * 24 : 48);

            // GST and total calculation
            const effectivePrice = discount > 0 ? finalPrice : price;
            let taxableBase = effectivePrice;
            let gstAmount = 0;
            let totalToPay = effectivePrice;

            if (subscriptionGstInclusive) {
              totalToPay = effectivePrice;
              taxableBase = gstPercentage > 0
                ? parseFloat((totalToPay / (1 + gstPercentage / 100)).toFixed(2))
                : totalToPay;
              gstAmount = parseFloat((totalToPay - taxableBase).toFixed(2));
            } else {
              taxableBase = effectivePrice;
              gstAmount = parseFloat(((taxableBase * gstPercentage) / 100).toFixed(2));
              totalToPay = parseFloat((taxableBase + gstAmount).toFixed(2));
            }

            return (
              <motion.div
                key={plan._id}
                {...fadeUp(0.08)}
                className={`${cardCls} overflow-hidden relative transition-shadow ${
                  isActivePlan ? 'ring-2 ring-emerald-500/60 dark:ring-emerald-400/50' : ''
                }`}
              >

                <div className="p-4">
                  {/* Plan name + badge */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0">
                      <h4
                        className="text-base font-semibold leading-tight text-slate-900 dark:text-white"
                        style={plan.color && plan.color.toLowerCase() !== '#4f46e5' ? { color: plan.color } : undefined}
                      >
                        {plan.name}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                        {plan.description}
                      </p>
                    </div>
                    <span className={`${pillBase} shrink-0 ${pillTone.blue}`}>
                      {plan.badge || (billingCycle === 'yearly' ? 'Best Value' : 'Flexible')}
                    </span>
                  </div>

                  {/* Price headline */}
                  <div className="mt-4 flex items-end justify-between gap-2.5">
                    <div className="min-w-0">
                      {hasOriginalPrice && (
                        <span className="block text-xs font-medium text-slate-400 line-through">{currencySymbol}{origPrice}</span>
                      )}
                      <div className="flex items-baseline gap-1">
                        <span className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white tabular-nums">{currencySymbol}{price}</span>
                        <span className="text-sm font-medium text-slate-500 dark:text-slate-400">/ {cycleText}</span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      {hasOriginalPrice && (
                        <span className={`${pillBase} ${pillTone.rose}`}>
                          <Percent className="h-3 w-3" />
                          <span>{discountPct}% OFF</span>
                        </span>
                      )}
                      {!activeSub && (
                        <span className={`${pillBase} ${pillTone.emerald}`}>
                          <Gift className="h-3 w-3" />
                          <span>{planTrialHours} Hours Free Trial</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Deal strip */}
                  <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-300">
                    <Tag className="h-3.5 w-3.5 shrink-0" />
                    <span>{billingCycle === 'yearly' ? `Annual Deal (Save ${discountPct}%)` : 'Monthly Flexible Billing'}</span>
                  </div>

                  {/* Price breakdown receipt: Base, Coupon, GST, Total */}
                  <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 space-y-2">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mb-1">
                      <Receipt className="h-3.5 w-3.5" />
                      {t('subscriptionUi.priceBreakdown', 'Price breakdown')}
                    </p>
                    {discount > 0 ? (
                      <>
                        <div className="flex items-center justify-between gap-2.5">
                          <span>{subscriptionGstInclusive ? t('sub.planPriceInclTax', 'Plan Price (Incl. Tax)') : t('basePlanPriceLabel', 'Base Plan Price:')}</span>
                          <span className="text-slate-800 dark:text-slate-200 font-semibold flex items-center gap-1.5 tabular-nums">
                            {hasOriginalPrice && (
                              <span className="line-through text-slate-400 text-xs font-normal">{currencySymbol}{origPrice}</span>
                            )}
                            <span>{currencySymbol}{price.toFixed(2)}</span>
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                          <span className="flex items-center gap-1.5 min-w-0">
                            <Ticket className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">Coupon Discount ({appliedCoupon?.code}):</span>
                          </span>
                          <span className="tabular-nums shrink-0">-{currencySymbol}{discount.toFixed(2)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2.5">
                          <span>{t('sub.taxableBasePrice', 'Taxable Base Price')}:</span>
                          <span className="text-slate-800 dark:text-slate-200 font-semibold tabular-nums">{currencySymbol}{taxableBase.toFixed(2)}</span>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center justify-between gap-2.5">
                        <span>{subscriptionGstInclusive ? t('basePlanPriceExclLabel', 'Base Plan Price (Excl. Tax)') : t('basePlanPriceLabel', 'Base Plan Price')}</span>
                        <span className="text-slate-800 dark:text-slate-200 font-semibold flex items-center gap-1.5 tabular-nums">
                          {hasOriginalPrice && (
                            <span className="line-through text-slate-400 text-xs font-normal">{currencySymbol}{origPrice}</span>
                          )}
                          <span>{currencySymbol}{taxableBase.toFixed(2)}</span>
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2.5">
                      <span>GST ({gstPercentage}%{subscriptionGstInclusive ? ' Included' : ''}):</span>
                      <span className="text-slate-800 dark:text-slate-200 font-semibold tabular-nums">{currencySymbol}{gstAmount.toFixed(2)}</span>
                    </div>
                    <div className="border-t border-dashed border-slate-300 dark:border-slate-700 !my-3" />
                    <div className="flex items-center justify-between gap-2.5">
                      <span className="flex items-baseline gap-1">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">Total Price</span>
                        <span className="text-xs font-medium text-slate-400 dark:text-slate-500">/ {cycleText}</span>
                      </span>
                      <span className="text-base font-semibold text-primary dark:text-blue-400 tabular-nums">{currencySymbol}{totalToPay.toFixed(2)}</span>
                    </div>
                    {!activeSub && <div className="pt-1">
                      <span className={`${pillBase} ${pillTone.blue}`}>
                        <Gift className="w-3 h-3" />
                        <span>Free for {planTrialHours} hours • Then {currencySymbol}{price} / {cycleText}</span>
                      </span>
                    </div>}
                  </div>

                  {/* Feature Checklist */}
                  <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {t('subscriptionUi.whatsIncluded', "What's included")}
                    </p>
                    {renderFeatureList(plan.features, plan)}
                  </div>

                  {/* AutoPay Opt-in Card (During Purchase) */}
                  {!isActivePlan && !isIOSAppStoreBlocked && (
                    <div className={`mt-4 p-3.5 rounded-xl transition-colors ${
                      enableAutoPay
                        ? 'bg-blue-50 dark:bg-blue-500/10'
                        : 'bg-slate-50 dark:bg-slate-800/50'
                    }`}>
                      <div className="flex items-start gap-2.5">
                        <span className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                          enableAutoPay
                            ? 'bg-white text-primary dark:bg-slate-900 dark:text-blue-300'
                            : 'bg-white text-slate-400 dark:bg-slate-900 dark:text-slate-500'
                        }`}>
                          <RefreshCw className="w-4 h-4" />
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 leading-snug">
                              Enable AutoPay (Recurring Deduction)
                            </span>
                            <span className={`${pillBase} ${pillTone.emerald}`}>
                              Recommended
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                            {enableAutoPay
                              ? `Recurring automatic deduction of ₹${totalToPay.toFixed(2)} every ${cycleText}. Uninterrupted CGM reports, food insights & consultations.`
                              : 'One-time manual payment without recurring mandate authorization.'}
                          </p>
                          <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 font-medium">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <span>Powered by Razorpay eMandate • Turn off anytime in 1 click</span>
                          </div>
                        </div>

                        {/* Toggle Switch */}
                        <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-1.5">
                          <input
                            type="checkbox"
                            checked={enableAutoPay}
                            onChange={(e) => setEnableAutoPay(e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all after:shadow-sm peer-checked:bg-primary transition-colors"></div>
                        </label>
                      </div>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="mt-4 space-y-2">
                    {isActivePlan ? (
                      <div className="min-h-[40px] py-2.5 px-4 text-sm text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 rounded-xl font-semibold flex items-center justify-center gap-2">
                        <BadgeCheck className="h-4 w-4 text-emerald-500" />
                        <span>Active {activeSub?.billingCycle === 'yearly' ? 'Annual' : 'Monthly'} Subscription</span>
                      </div>
                    ) : isTrialActive ? (
                      <div className="space-y-2">
                        <div className="p-3 bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 text-xs font-medium rounded-xl flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 min-w-0">
                            <Gift className="h-4 w-4 text-amber-500 shrink-0" />
                            <span>Free Trial Active ({liveTrialText || `${trialHoursRemaining}h remaining`})</span>
                          </span>
                          <span className={`${pillBase} bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-300 shrink-0`}>
                            48h SLA
                          </span>
                        </div>
                        <button
                          onClick={() => handleSubscribe(plan._id)}
                          disabled={actionLoading}
                          className="w-full min-h-[40px] py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          {enableAutoPay ? <RefreshCw className="h-4 w-4 shrink-0" /> : <CreditCard className="h-4 w-4 shrink-0" />}
                          <span>
                            {totalToPay <= 0
                              ? `🎁 Activate Free Membership`
                              : enableAutoPay
                                ? `Upgrade with AutoPay (${currencySymbol}${totalToPay.toFixed(2)}/${cycleShort})`
                                : `Upgrade Now (${currencySymbol}${totalToPay.toFixed(2)}/${cycleShort})`}
                          </span>
                        </button>
                      </div>
                    ) : isIOSAppStoreBlocked ? (
                      <div className="min-h-[40px] py-2.5 px-4 text-sm text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 rounded-xl font-medium flex items-center justify-center text-center">
                        <span>{t('sub.iosIapSoon', 'In-App Purchases coming soon to iOS')}</span>
                      </div>
                    ) : canStartTrial ? (
                      <div className="space-y-2">
                        <button
                          onClick={handleStartTrial}
                          disabled={trialLoading || actionLoading}
                          className="w-full min-h-[40px] py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          {trialLoading ? (
                            <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                          ) : (
                            <Gift className="h-4 w-4 shrink-0" />
                          )}
                          <span>
                            {trialLoading ? 'Activating Free Trial...' : `Start ${planTrialHours}-Hour Free Trial (No Card Needed)`}
                          </span>
                        </button>

                        <button
                          onClick={() => handleSubscribe(plan._id)}
                          disabled={actionLoading || trialLoading}
                          className="w-full min-h-[40px] py-2.5 px-4 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold border border-slate-200 dark:border-slate-700 transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                        >
                          {enableAutoPay ? <RefreshCw className="h-4 w-4 shrink-0" /> : <CreditCard className="h-4 w-4 shrink-0" />}
                          <span>{enableAutoPay ? `Subscribe with AutoPay (${currencySymbol}${totalToPay.toFixed(2)}/${cycleShort})` : `Subscribe Once (${currencySymbol}${totalToPay.toFixed(2)}/${cycleShort})`}</span>
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {hasUsedTrial && (
                          <div className="p-3 bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-200 text-xs font-medium rounded-xl flex items-start gap-2">
                            <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
                            <span>Your {planTrialHours}-hour free trial has ended. Subscribe to unlock all features.</span>
                          </div>
                        )}
                        <button
                          onClick={() => handleSubscribe(plan._id)}
                          disabled={actionLoading}
                          className="w-full min-h-[40px] py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          {enableAutoPay ? <RefreshCw className="h-4 w-4 shrink-0" /> : <CreditCard className="h-4 w-4 shrink-0" />}
                          <span>
                            {enableAutoPay
                              ? `Subscribe with AutoPay (${currencySymbol}${totalToPay.toFixed(2)} / ${cycleText})`
                              : `Pay Once (${currencySymbol}${totalToPay.toFixed(2)} / ${cycleText})`}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Trust row (reuses claims already present on this page) */}
        {!isIOSAppStoreBlocked && plans.length > 0 && (
          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="flex flex-col items-center text-center gap-1.5 px-1">
              <span className="h-9 w-9 rounded-xl flex items-center justify-center bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-tight">
                {t('subscriptionUi.trustSecure', 'Secure Razorpay checkout')}
              </span>
            </div>
            <div className="flex flex-col items-center text-center gap-1.5 px-1">
              <span className="h-9 w-9 rounded-xl flex items-center justify-center bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300">
                <RefreshCw className="h-4 w-4" />
              </span>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-tight">
                {t('subscriptionUi.trustAutopay', 'Turn off AutoPay anytime')}
              </span>
            </div>
            <div className="flex flex-col items-center text-center gap-1.5 px-1">
              <span className="h-9 w-9 rounded-xl flex items-center justify-center bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
                <FileText className="h-4 w-4" />
              </span>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-tight">
                {t('subscriptionUi.trustInvoice', 'GST tax invoice for every payment')}
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Invoice & Payment History Directory */}
      {(invoices.length > 0 || transactions.length > 0) && (
        <motion.section {...fadeUp(0.1)} className={`${cardCls} p-4 mb-4 space-y-3`}>
          <SectionTitle
            icon={Receipt}
            title={t('sub.billingInvoiceHistory', 'Billing & Payment History')}
            hint="Download tax invoices and review all transaction receipts"
          />

          {/* Date Preset Filter (segmented) */}
          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setBillingDateFilter('ALL')}
              className={filterChipCls(billingDateFilter === 'ALL')}
            >
              All Time
            </button>
            <button
              type="button"
              onClick={() => setBillingDateFilter('30D')}
              className={filterChipCls(billingDateFilter === '30D')}
            >
              30 Days
            </button>
            <button
              type="button"
              onClick={() => setBillingDateFilter('90D')}
              className={filterChipCls(billingDateFilter === '90D')}
            >
              90 Days
            </button>
            <button
              type="button"
              onClick={() => setBillingDateFilter('CUSTOM')}
              className={`${filterChipCls(billingDateFilter === 'CUSTOM')} flex items-center justify-center gap-1`}
            >
              <Filter className="w-3 h-3" />
              Custom
            </button>
          </div>

          {/* Custom Date Range Picker inputs (only shown when CUSTOM preset selected) */}
          {billingDateFilter === 'CUSTOM' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-primary" /> Filter Range:
                </span>
                {(billingStartDate || billingEndDate) && (
                  <button
                    type="button"
                    onClick={() => {
                      setBillingStartDate('');
                      setBillingEndDate('');
                    }}
                    className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Clear Dates
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="min-w-0">
                  <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">From:</span>
                  <input
                    type="date"
                    value={billingStartDate}
                    onChange={(e) => setBillingStartDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                </div>
                <div className="min-w-0">
                  <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">To:</span>
                  <input
                    type="date"
                    value={billingEndDate}
                    onChange={(e) => setBillingEndDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Invoices List */}
          {invoices.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Tax Invoices ({filteredInvoices.length})
                </span>
                <span className="text-[11px] text-slate-400 dark:text-slate-500">
                  Showing {Math.min(invoiceDisplayLimit, filteredInvoices.length)} of {filteredInvoices.length}
                </span>
              </div>

              {filteredInvoices.length === 0 ? (
                <div className="py-6 px-4 text-center text-xs text-slate-400 bg-slate-50 dark:bg-slate-800/40 rounded-xl">
                  No invoices found for the selected date range.
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredInvoices.slice(0, invoiceDisplayLimit).map((inv) => (
                      <div
                        key={inv._id}
                        className="flex items-center gap-2.5 py-3"
                      >
                        <span className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0 bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
                          <FileText className="w-4 h-4" />
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                              {inv.invoiceNumber}
                            </span>
                            {inv.isRecurring && (
                              <span className={`${pillBase} ${pillTone.emerald} shrink-0`}>
                                AutoPay
                              </span>
                            )}
                          </div>
                          <span className="text-xs text-slate-500 dark:text-slate-400 block mt-0.5">
                            {new Date(inv.createdAt).toLocaleDateString(activeLocale, {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric'
                            })}
                          </span>
                        </div>
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums shrink-0">
                          ₹{inv.totalAmount.toFixed(2)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedInvoice(inv)}
                          className="h-9 w-9 shrink-0 rounded-lg flex items-center justify-center border border-slate-200 dark:border-slate-700 text-primary dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-500/10 transition-colors cursor-pointer"
                          title="View / Download Invoice"
                          aria-label="View / Download Invoice"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Load More Invoices Button */}
                  {filteredInvoices.length > invoiceDisplayLimit && (
                    <button
                      type="button"
                      onClick={() => setInvoiceDisplayLimit((prev) => prev + 5)}
                      className="w-full h-10 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ChevronDown className="w-4 h-4" />
                      <span>Load More Invoices ({filteredInvoices.length - invoiceDisplayLimit} remaining)</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Transactions List */}
          {transactions.length > 0 && (
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Payment Transactions ({filteredTransactions.length})
                </span>
                <span className="text-[11px] text-slate-400 dark:text-slate-500">
                  Showing {Math.min(transactionDisplayLimit, filteredTransactions.length)} of {filteredTransactions.length}
                </span>
              </div>

              {filteredTransactions.length === 0 ? (
                <div className="py-6 px-4 text-center text-xs text-slate-400 bg-slate-50 dark:bg-slate-800/40 rounded-xl">
                  No payment transactions found for the selected date range.
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredTransactions.slice(0, transactionDisplayLimit).map((tx) => (
                      <div
                        key={tx._id}
                        className="flex items-center gap-2.5 py-3"
                      >
                        <span className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                          tx.status === 'success'
                            ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300'
                            : tx.status === 'failed'
                            ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300'
                            : 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300'
                        }`}>
                          <CreditCard className="w-4 h-4" />
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                              ₹{tx.amount}
                            </span>
                            {tx.isRecurring && (
                              <span className={`${pillBase} ${pillTone.indigo}`}>
                                AutoPay
                              </span>
                            )}
                            <span className={`${pillBase} capitalize ${
                              tx.status === 'success'
                                ? pillTone.emerald
                                : tx.status === 'failed'
                                ? pillTone.rose
                                : pillTone.amber
                            }`}>
                              {tx.status}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono truncate block mt-0.5">
                            {tx.gatewayPaymentId || tx._id}
                          </span>
                        </div>
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-medium shrink-0">
                          {new Date(tx.createdAt).toLocaleDateString(activeLocale, {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric'
                          })}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Load More Transactions Button */}
                  {filteredTransactions.length > transactionDisplayLimit && (
                    <button
                      type="button"
                      onClick={() => setTransactionDisplayLimit((prev) => prev + 5)}
                      className="w-full h-10 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ChevronDown className="w-4 h-4" />
                      <span>Load More Transactions ({filteredTransactions.length - transactionDisplayLimit} remaining)</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </motion.section>
      )}

      {/* Invoice Modal Details */}
      {selectedInvoice && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-end sm:items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-2xl p-4 shadow-lg border border-slate-200 dark:border-slate-800 overflow-hidden relative animate-fade-in">
            <div className="flex justify-between items-center gap-2.5 mb-4">
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0 bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300">
                  <FileText className="h-4 w-4" />
                </span>
                <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">{t('sub.invoiceDetails', 'Invoice Details')}</span>
              </span>
              <button
                onClick={() => setSelectedInvoice(null)}
                className="h-8 px-3 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700 rounded-lg cursor-pointer shrink-0"
              >
                {t('common.close', 'Close')}
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3.5 space-y-2.5 mb-4 text-xs text-slate-500 dark:text-slate-400">
              <div className="flex justify-between gap-2.5">
                <span className="shrink-0">{t('sub.invoiceNumber', 'Invoice Number:')}</span>
                <span className="text-slate-800 dark:text-slate-100 font-semibold text-right break-all">{selectedInvoice.invoiceNumber}</span>
              </div>
              <div className="flex justify-between gap-2.5">
                <span className="shrink-0">{t('sub.paymentReference', 'Payment Reference:')}</span>
                <span className="text-slate-800 dark:text-slate-200 font-mono text-[11px] text-right break-all">{selectedInvoice.paymentTransactionId || t('sub.promoCodeManual', 'Promo Code / Manual')}</span>
              </div>
              <div className="flex justify-between gap-2.5">
                <span className="shrink-0">{t('sub.billingDate', 'Billing Date:')}</span>
                <span className="text-slate-800 dark:text-slate-100 font-semibold text-right">{formatShortDate(selectedInvoice.createdAt)}</span>
              </div>
              <div className="flex justify-between gap-2.5">
                <span className="shrink-0">{t('sub.billingName', 'Billing Name:')}</span>
                <span className="text-slate-800 dark:text-slate-100 font-semibold text-right break-words">{selectedInvoice.billingName}</span>
              </div>
              <div className="flex justify-between gap-2.5">
                <span className="shrink-0">{t('sub.billingEmail', 'Billing Email:')}</span>
                <span className="text-slate-800 dark:text-slate-100 font-semibold text-right break-all">{selectedInvoice.billingEmail}</span>
              </div>
              <div className="border-t border-dashed border-slate-300 dark:border-slate-700 !my-3"></div>
              <div className="flex justify-between gap-2.5">
                <span>{t('sub.baseAmountTaxable', 'Base Amount (Taxable):')}</span>
                <span className="text-slate-800 dark:text-slate-100 font-semibold tabular-nums">₹{selectedInvoice.amount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between gap-2.5">
                <span className="flex items-center gap-1">
                  <Percent className="h-3 w-3 text-slate-400" />
                  <span>GST ({Math.round((selectedInvoice.taxAmount / (selectedInvoice.amount || 1)) * 100)}%):</span>
                </span>
                <span className="text-slate-800 dark:text-slate-100 font-semibold tabular-nums">₹{selectedInvoice.taxAmount.toFixed(2)}</span>
              </div>
              <div className="border-t border-dashed border-slate-300 dark:border-slate-700 !my-3"></div>
              <div className="flex justify-between items-center gap-2.5">
                <span className="text-sm font-semibold text-slate-900 dark:text-white">{t('shop.totalPaid', 'Total Paid')}:</span>
                <span className="text-base text-primary dark:text-blue-400 font-semibold tabular-nums">₹{selectedInvoice.totalAmount.toFixed(2)}</span>
              </div>
            </div>

            <div className="mb-3">
              <button
                onClick={() => handleDownloadPDF(selectedInvoice._id, selectedInvoice.invoiceNumber)}
                disabled={actionLoading}
                className="w-full h-10 bg-primary hover:bg-primary-dark text-white text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>{actionLoading ? t('sub.generatingPdf', 'Generating PDF...') : t('diag.downloadInvoicePdf', 'Download Invoice PDF')}</span>
              </button>
            </div>

            <div className="bg-blue-50 dark:bg-blue-500/10 p-3 rounded-xl flex items-center gap-2 text-[11px] font-medium text-blue-800 dark:text-blue-200">
              <Award className="h-4 w-4 text-blue-600 dark:text-blue-300 shrink-0" />
              <span>Thank you for choosing {branding.appName}. Keep tracking to live anti-gravity health!</span>
            </div>
          </div>
        </div>
      )}
      {showTrialPopup && !activeSub && canStartTrial && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 p-4 animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 max-w-sm w-full border border-slate-200 dark:border-slate-800 shadow-lg relative overflow-hidden">

            <button
              onClick={() => setShowTrialPopup(false)}
              className="absolute top-4 right-4 h-8 w-8 rounded-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 transition-colors z-10"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative text-center pt-4">
              <div className="inline-flex items-center justify-center h-12 w-12 rounded-2xl bg-blue-50 dark:bg-blue-500/10 text-primary dark:text-blue-300 mb-4">
                <Gift className="h-7 w-7" />
              </div>

              <h3 className="text-base font-semibold text-slate-900 dark:text-white leading-tight">
                Claim {primaryTrialHours}-Hour Free Trial!
              </h3>

              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                Enjoy complete access to CGM reports, glucose spike analysis, AI food scanner, and coaching. Free for {primaryTrialHours} hours, then ₹{primaryPlanPrice.toLocaleString('en-IN')}/year{primaryOrigPrice > primaryPlanPrice ? ` (slashed from ₹${primaryOrigPrice.toLocaleString('en-IN')})` : ''}. No credit card required!
              </p>

              <div className="mt-6 space-y-2">
                <button
                  onClick={handleStartTrial}
                  disabled={trialLoading}
                  className="w-full h-10 bg-primary hover:bg-primary-dark text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {trialLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Gift className="w-4 h-4" />
                  )}
                  <span>{trialLoading ? 'Activating Trial...' : `Start ${primaryTrialHours}-Hour Free Trial`}</span>
                </button>

                <button
                  onClick={() => setShowTrialPopup(false)}
                  className="w-full h-10 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold rounded-xl transition-colors"
                >
                  Explore Membership Details
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Enable AutoPay Confirmation Modal */}
      {showEnableAutoPayModal && activeSub && activePlanDetails && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl p-4 shadow-lg border border-slate-200 dark:border-slate-800 relative">
            <div className="flex justify-between items-start gap-2.5 mb-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0 bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300">
                  <Zap className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white leading-tight">
                    {t('subPay.enableAutopayTitle', 'Enable AutoPay (Recurring Renewal)')}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t('subPay.enableAutopaySubtitle', 'Automatic hassle-free subscription renewal')}</p>
                </div>
              </div>
              <button
                onClick={() => setShowEnableAutoPayModal(false)}
                className="h-8 w-8 shrink-0 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 mb-5">
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800 text-xs">
                <div className="flex justify-between gap-2.5 py-2.5">
                  <span className="text-slate-500 dark:text-slate-400">{t('subPay.planLabel', 'Plan:')}</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100 text-right">{activePlanDetails.name}</span>
                </div>
                <div className="flex justify-between gap-2.5 py-2.5">
                  <span className="text-slate-500 dark:text-slate-400">{t('subPay.billingPeriod', 'Billing Period:')}</span>
                  <span className="font-semibold capitalize text-slate-800 dark:text-slate-100">{activeSub.billingCycle}</span>
                </div>
                <div className="flex justify-between gap-2.5 py-2.5">
                  <span className="text-slate-500 dark:text-slate-400">{t('subPay.recurringAmount', 'Recurring Amount:')}</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100 text-right tabular-nums">
                    ₹{(activeSub.recurringAmount || (activeSub.billingCycle === 'yearly' ? activePlanDetails.yearlyPrice : activePlanDetails.monthlyPrice)).toFixed(2)} / {activeSub.billingCycle === 'yearly' ? t('subPay.perYear', 'year') : t('subPay.perMonth', 'month')}
                  </span>
                </div>
                <div className="flex justify-between gap-2.5 py-2.5">
                  <span className="text-slate-500 dark:text-slate-400">{t('subPay.firstAutoDebit', 'First Auto-Debit Date:')}</span>
                  <span className="font-semibold text-primary dark:text-blue-400 text-right">
                    {formatSubscriptionDateTime(activeSub.endDate)}
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-xs text-slate-700 dark:text-slate-200 leading-relaxed space-y-1.5">
                <div className="font-semibold text-sm flex items-center gap-1.5 text-blue-700 dark:text-blue-300">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>{t('subPay.noDoubleCharge', 'No Double Charge Guarantee')}</span>
                </div>
                <p>
                  {withBoldDate(t('subPay.noDoubleChargeBody', 'Your card/mandate will be verified and authorized securely via Razorpay. Your current paid access remains valid until {{date}}. The first recurring renewal charge will take place on this date.'), formatSubscriptionDateTime(activeSub.endDate))}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t('subPay.disableAnytime', 'You can disable AutoPay anytime from this page before the renewal date with no cancellation fees.')}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <button
                onClick={() => {
                  setShowEnableAutoPayModal(false);
                  handleEnableAutoPay();
                }}
                disabled={autoPayActionLoading}
                className="w-full h-10 bg-primary hover:bg-primary-dark text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                {autoPayActionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                <span>{t('subPay.authorizeMandate', 'Authorize AutoPay Mandate')}</span>
              </button>
              <button
                onClick={() => setShowEnableAutoPayModal(false)}
                className="w-full h-10 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold rounded-xl transition-colors cursor-pointer"
              >
                {t('common.cancel', 'Cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Disable AutoPay Confirmation Modal */}
      {showDisableAutoPayModal && activeSub && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl p-4 shadow-lg border border-slate-200 dark:border-slate-800 relative">
            <div className="flex justify-between items-start gap-2.5 mb-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0 bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
                  <AlertTriangle className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white leading-tight">
                    {t('subPay.disableAutopayTitle', 'Disable AutoPay?')}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t('subPay.disableAutopaySubtitle', 'Turn off automatic renewals')}</p>
                </div>
              </div>
              <button
                onClick={() => setShowDisableAutoPayModal(false)}
                className="h-8 w-8 shrink-0 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 mb-5 text-xs text-slate-600 dark:text-slate-300">
              <p className="leading-relaxed">
                {t('subPay.disableConfirm', 'Are you sure you want to turn off AutoPay? We will immediately cancel the recurring deduction mandate with Razorpay.')}
              </p>

              <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-900 dark:text-emerald-200 text-xs leading-relaxed space-y-1">
                <div className="font-semibold text-sm flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{t('subPay.periodProtected', 'Your Current Paid Period Remains Protected')}</span>
                </div>
                <p>
                  {withBoldDate(t('subPay.periodProtectedBody', 'Your current subscription will remain fully active with all features until {{date}}. Disabling AutoPay will not cancel or shorten your active period.'), formatSubscriptionDateTime(activeSub.endDate))}
                </p>
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t('subPay.afterDateNoRenew', 'After this date, your subscription will not renew automatically and you can manually renew anytime.')}
              </p>
            </div>

            <div className="space-y-2">
              <button
                onClick={handleDisableAutoPay}
                disabled={autoPayActionLoading}
                className="w-full h-10 bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                {autoPayActionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4" />}
                <span>{t('subPay.yesTurnOff', 'Yes, Turn Off AutoPay')}</span>
              </button>
              <button
                onClick={() => setShowDisableAutoPayModal(false)}
                className="w-full h-10 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold rounded-xl transition-colors cursor-pointer"
              >
                {t('subPay.keepActive', 'Keep AutoPay Active')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
