import React, { useState, useEffect } from 'react';

import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  Check,
  X,
  CreditCard,
  Calendar,
  FileText,
  ArrowLeft,
  ArrowRight,
  AlertTriangle,
  Award,
  Percent,
  Sparkles,
  Download,
  ShieldCheck,
  Ticket,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Clock,
  RefreshCw,
  Zap,
  Filter,
  RotateCcw,
  Receipt,
  ChevronDown
} from 'lucide-react';

import { Capacitor } from '@capacitor/core';
import { downloadFile } from '../utils/fileDownloader';
import { ensureRazorpay } from '../utils/loadRazorpay';
import { apiFetch } from '../utils/apiFetch';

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
        <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded-full border border-rose-200/60 dark:border-rose-900/40">
          Expired
        </span>
      );
    }
    const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
    const days = Math.floor(totalHours / 24);
    if (days >= 2) {
      return (
        <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-200/60 dark:border-emerald-900/40">
          in {days}d
        </span>
      );
    }
    if (totalHours >= 1) {
      const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
      return (
        <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-full border border-amber-200/60 dark:border-amber-900/40">
          in {totalHours}h {mins}m
        </span>
      );
    }
    const mins = Math.max(1, Math.floor(diffMs / (1000 * 60)));
    return (
      <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded-full border border-rose-200/60 dark:border-rose-900/40 animate-pulse">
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
      if (!orderRes.ok) throw new Error(orderData.message || 'Failed to initialize order.');

      if (orderData.gateway === 'free') {
        setSuccessMsg(`Congratulations! Your promo subscription to ${orderData.planName} has been successfully activated.`);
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
        if (!verifyRes.ok) throw new Error(verifyData.message || 'Mock payment verification failed.');

        setSuccessMsg(`Congratulations! Your subscription to ${orderData.planName} has been successfully activated.`);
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
              if (!verifyRes.ok) throw new Error(verifyData.message || 'Payment verification failed.');

              setSuccessMsg(`Congratulations! Your payment has been verified and your subscription to ${orderData.planName} is now active.`);
              await fetchData();
              window.dispatchEvent(new CustomEvent('subscription-updated'));
              if (onSuccess) onSuccess();
            } catch (err: any) {
              setError(err.message || 'Error verifying Razorpay payment signature.');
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
      <ul className="space-y-2 my-4 text-xs font-semibold text-slate-600 dark:text-slate-300">
        {featureLabels.map((f) => {
          const hasFeature = f.alwaysIncluded ? true : !!(features as any)[f.key];
          const isHighlighted = f.highlight;
          return (
            <li key={f.key} className="flex items-start gap-2.5 py-0.5">
              {hasFeature ? (
                <Check className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
              ) : (
                <X className="h-4 w-4 text-slate-300 dark:text-slate-600 shrink-0 mt-0.5" />
              )}
              <div className="flex-1 flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                <span className={`text-xs leading-snug ${
                  hasFeature
                    ? isHighlighted
                      ? 'font-bold text-indigo-700 dark:text-indigo-300'
                      : 'text-slate-700 dark:text-slate-200 font-medium'
                    : 'text-slate-400 dark:text-slate-500 line-through'
                }`}>
                  {f.label}
                </span>
                {isHighlighted && hasFeature && (
                  <span className="text-[8px] bg-indigo-600 text-white px-2 py-0.5 rounded-full uppercase tracking-wider font-black shrink-0 shadow-2xs">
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
      <div className="min-h-full bg-slate-50 dark:bg-slate-950 flex flex-col pt-12 pb-24 px-6 md:px-10 lg:px-16">
        <div className="w-full max-w-3xl mx-auto flex-1 flex flex-col justify-center items-center space-y-2">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-bold">{t('sub.fetchingPlans', 'Fetching plans and billing data...')}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-32 px-4 sm:px-6 md:px-10 lg:px-16 max-w-3xl mx-auto bg-slate-50 dark:bg-slate-950 min-h-full h-full overflow-y-auto w-full">
      {/* Sleek Sticky Header */}
      <div 
        className={`sticky top-0 z-40 bg-slate-50/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 -mx-4 sm:-mx-6 md:-mx-10 lg:-mx-16 px-4 sm:px-6 md:px-10 lg:px-16 pb-3 ${isBlocking ? 'mb-6' : 'mb-4'} shadow-xs flex items-center justify-between`}
        style={isBlocking ? { paddingTop: 'calc(env(safe-area-inset-top, 24px) + 12px)' } : { paddingTop: '12px' }}
      >
        <div className="flex items-center space-x-3">
          {!isBlocking && (
            <button 
              onClick={onBack} 
              className="p-2 text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all shadow-2xs cursor-pointer"
              title={t('goBackTitle')}
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          <div>
            <h1 className="font-black text-slate-900 dark:text-slate-100 text-lg sm:text-xl tracking-tight leading-tight">
              Subscription & Plans
            </h1>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
              Manage your membership & clinical features
            </p>
          </div>
        </div>
        <div className="flex items-center space-x-2">
          {isTrialActive && (
            <button
              onClick={() => {
                if (onSuccess) onSuccess();
                else if (onBack) onBack();
              }}
              className="text-xs font-black text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 rounded-full border border-emerald-200 dark:border-emerald-800/60 transition-all cursor-pointer shadow-xs active:scale-95"
            >
              <span>Explore App</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          {isBlocking && (
            <button
              onClick={onBack}
              className="text-xs font-extrabold text-rose-600 hover:text-rose-700 flex items-center space-x-1 px-3.5 py-1.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300 rounded-full border border-rose-200 dark:border-rose-800/50 transition-all cursor-pointer shadow-xs"
            >
              <span>{t('signOutAction')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Dynamic Top Banner: Trial Active Welcome vs. Full Access Locked */}
      {isTrialActive ? (
        <div className="mb-6 p-6 rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-blue-900 text-white shadow-xl relative overflow-hidden border border-indigo-500/30">
          {/* Ambient Glow */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-[11px] font-black uppercase tracking-wider text-emerald-300">
                <Sparkles className="w-3.5 h-3.5 text-emerald-300 animate-pulse" />
                <span>48-Hour Free Trial Active</span>
              </div>
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-emerald-200 border border-emerald-400/20 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>{liveTrialText || `${trialHoursRemaining}h remaining`}</span>
              </span>
            </div>

            <h2 className="text-lg sm:text-xl font-black tracking-tight leading-snug">
              Welcome to {branding.appName}! You&apos;re on Free Trial
            </h2>

            <p className="text-xs sm:text-sm text-slate-200 mt-2 leading-relaxed">
              You currently have full, complimentary access to explore all premium features—CGM spike analysis, meal logs, food scanner, and doctor consultations.
            </p>

            <div className="mt-3.5 p-3.5 rounded-2xl bg-amber-500/10 border border-amber-400/20 text-amber-200 text-xs leading-relaxed flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Important: </span>
                Once your 48-hour trial ends, you will need an active subscription plan to continue accessing the app. You can subscribe to an annual plan below anytime to keep uninterrupted access.
              </div>
            </div>

            {/* Action Buttons */}
            <div className="mt-5 flex flex-col sm:flex-row gap-3">
              <button
                onClick={() => {
                  if (onSuccess) onSuccess();
                  else if (onBack) onBack();
                }}
                className="flex-1 py-3.5 px-5 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-600 hover:to-teal-600 text-white text-xs sm:text-sm font-black rounded-2xl shadow-lg hover:shadow-xl active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-amber-200" />
                <span>Explore App Now (Free Access)</span>
                <ArrowRight className="w-4 h-4 ml-0.5" />
              </button>
            </div>
          </div>
        </div>
      ) : isBlocking ? (
        <div className="mb-5 p-5 rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-primary text-white shadow-lg relative overflow-hidden border border-indigo-800/40">
          <div className="relative z-10">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-[11px] font-black uppercase tracking-wider mb-2.5 text-amber-300">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Full Access Locked</span>
            </div>
            <h2 className="text-base sm:text-lg font-black tracking-tight leading-snug">
              Unlock Unlimited {branding.appName} Access
            </h2>
            <p className="text-xs text-indigo-100/90 mt-1 leading-relaxed">
              Your free trial has ended. Subscribe or apply a promo coupon below to access your daily habits, CGM reports, and food scanner.
            </p>
          </div>
        </div>
      ) : null}

      {error && (
        <div className="mb-4 p-3.5 bg-red-50 dark:bg-red-950/30 text-rose-700 dark:text-rose-300 text-xs font-semibold rounded-2xl border border-red-200 dark:border-red-800/50 flex items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center space-x-2 min-w-0">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-500" />
            <span className="truncate">{error}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchData()}
            disabled={loading}
            className="px-3 py-1 bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-slate-700 text-[11px] font-bold rounded-lg border border-red-200 dark:border-red-800 transition-all shrink-0 cursor-pointer shadow-2xs flex items-center gap-1"
          >
            {loading && <Loader2 className="w-3 h-3 animate-spin" />}
            <span>Retry</span>
          </button>
        </div>
      )}

      {successMsg && (
        <div className="mb-4 p-3.5 bg-green-50 text-green-700 text-xs font-semibold rounded-2xl border border-green-100 flex items-start space-x-2">
          <ShieldCheck className="h-4 w-4 shrink-0 text-green-600 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Active Subscription Banner */}
      {activeSub && activePlanDetails ? (
        <div className="relative overflow-hidden bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-soft mb-6">
          {/* Subtle Ambient Accent */}
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 rounded-full blur-2xl pointer-events-none"></div>

          <div className="flex justify-between items-start mb-3 relative z-10">
            <div>
              <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full border ${
                activeSub.status === 'trialing'
                  ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60'
                  : 'text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800 border-slate-200/60 dark:border-slate-700'
              }`}>
                {activeSub.status === 'trialing' ? '✨ 48-Hour Free Trial Active' : t('sub.yourCurrentTier', 'Your Current Tier')}
              </span>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100 mt-2 flex items-center gap-2">
                <span style={{ color: activePlanDetails.color }}>{activePlanDetails.name}</span>
                {activeSub.status === 'trialing' && (
                  <span className="text-[9.5px] font-bold bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-700/60 px-2 py-0.5 rounded-md leading-none self-center">
                    {t('sub.freeTrial', 'Free Trial')}
                  </span>
                )}
              </h3>
            </div>
            <div className="text-right">
              {activeSub.status === 'trialing' ? (
                <>
                  <span className="text-xl font-black text-emerald-600 dark:text-emerald-400">
                    ₹0
                  </span>
                  <span className="text-[10px] text-emerald-700 dark:text-emerald-300 font-extrabold block">
                    Free (48 Hours)
                  </span>
                </>
              ) : (
                <>
                  <span className="text-lg font-black text-slate-900 dark:text-slate-100">
                    ₹{activeSub.billingCycle === 'yearly' ? activePlanDetails.yearlyPrice : activePlanDetails.monthlyPrice}
                  </span>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 font-bold block">
                    / {activeSub.billingCycle === 'yearly' ? 'year' : 'month'}
                  </span>
                </>
              )}
            </div>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium leading-relaxed mb-4">
            {activeSub.status === 'trialing'
              ? `You are currently in your 48-Hour Free Trial period with complimentary access to ${activePlanDetails.name} features. No payment was charged. You may explore the app freely, or subscribe below to keep uninterrupted access once your trial ends.`
              : activePlanDetails.description}
          </p>

          <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs font-semibold text-slate-600 dark:text-slate-400">
              <span className="flex items-center space-x-1.5 shrink-0">
                <Calendar className="h-4 w-4 text-slate-400 dark:text-slate-500" />
                <span>{t('startDateLabel', 'Start Date')}</span>
              </span>
              <span className="text-slate-800 dark:text-slate-100 font-bold whitespace-nowrap">
                {formatSubscriptionDateTime(activeSub.startDate)}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
              <span className="flex items-center space-x-1.5 shrink-0">
                <Clock className="h-4 w-4 text-slate-400 dark:text-slate-500" />
                <span>{activeSub.status === 'trialing' ? t('sub.trialExpiry', 'Trial Expiry') : activeSub.cancelAtPeriodEnd ? t('sub.expiryDate', 'Expiry Date') : t('sub.renewalDate', 'Renewal Date')}</span>
              </span>
              <div className="flex flex-wrap items-center sm:justify-end gap-1.5">
                <span className="text-slate-800 dark:text-slate-100 font-bold whitespace-nowrap">
                  {formatSubscriptionDateTime(activeSub.status === 'trialing' && activeSub.trialEndDate ? activeSub.trialEndDate : activeSub.endDate)}
                </span>
                {getRemainingTimeBadge(activeSub.status === 'trialing' && activeSub.trialEndDate ? activeSub.trialEndDate : activeSub.endDate)}
              </div>
            </div>

            {/* Existing Subscriber AutoPay Management Card */}
            {activeSub.status !== 'trialing' && (
              <div className="mt-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-750">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <RefreshCw className="w-4 h-4 text-primary" />
                    <span className="text-xs font-black text-slate-800 dark:text-slate-100">
                      AutoPay & Recurring Renewal
                    </span>
                  </div>
                  <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full flex items-center gap-1.5 ${
                    activeSub.autoPayEnabled
                      ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300/60 dark:border-emerald-800'
                      : 'bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                  }`}>
                    {activeSub.autoPayEnabled && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />}
                    <span>{activeSub.autoPayEnabled ? 'AutoPay ON' : 'AutoPay OFF'}</span>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] mb-3">
                  <div className="p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 flex items-center justify-between sm:block">
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold block">Recurring Amount</span>
                    <span className="font-extrabold text-slate-800 dark:text-slate-200 text-xs whitespace-nowrap">
                      ₹{(activeSub.recurringAmount || (activeSub.billingCycle === 'yearly' ? activePlanDetails.yearlyPrice : activePlanDetails.monthlyPrice)).toFixed(2)}
                      <span className="text-[10px] font-normal text-slate-400 ml-1">/ {activeSub.billingCycle === 'yearly' ? 'year' : 'month'}</span>
                    </span>
                  </div>

                  <div className="p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 flex items-center justify-between sm:block">
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold block">Next Deduction</span>
                    <span className="font-extrabold text-slate-800 dark:text-slate-200 text-xs whitespace-nowrap">
                      {activeSub.autoPayEnabled
                        ? formatShortDate(activeSub.nextBillingDate || activeSub.endDate)
                        : 'None (Manual)'}
                    </span>
                  </div>
                </div>

                {activeSub.mandateDetails && (
                  <div className="mb-3 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between px-1">
                    <span>Payment Method:</span>
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      {activeSub.mandateDetails.authType || activeSub.mandateDetails.method || 'Card / UPI'} {activeSub.mandateDetails.last4 ? `(ending ${activeSub.mandateDetails.last4})` : ''}
                    </span>
                  </div>
                )}

                {activeSub.lastPaymentStatus === 'failed' && (
                  <div className="mb-3 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <span className="font-bold block">Last AutoPay charge failed</span>
                      <span className="text-[10px] text-rose-600/90 dark:text-rose-400 truncate block">
                        {activeSub.lastFailureReason || 'Card declined or mandate expired.'}
                      </span>
                    </div>
                  </div>
                )}

                {activeSub.autoPayEnabled ? (
                  <button
                    onClick={() => setShowDisableAutoPayModal(true)}
                    disabled={autoPayActionLoading}
                    className="w-full py-2.5 px-3 bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-950/20 text-rose-600 dark:text-rose-400 border border-slate-200 dark:border-slate-700 hover:border-rose-300 dark:hover:border-rose-800 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    {autoPayActionLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <X className="w-3.5 h-3.5" />}
                    <span>Turn Off AutoPay</span>
                  </button>
                ) : (
                  <button
                    onClick={() => setShowEnableAutoPayModal(true)}
                    disabled={autoPayActionLoading}
                    className="w-full py-2.5 px-3 bg-primary hover:bg-primary-dark text-white rounded-xl text-xs font-bold transition-all cursor-pointer shadow-sm flex items-center justify-center gap-1.5"
                  >
                    {autoPayActionLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                    <span>Enable AutoPay (Recurring Renewal)</span>
                  </button>
                )}
              </div>
            )}

            {activeSub.cancelAtPeriodEnd ? (
              <div className="space-y-2.5 pt-2">
                <div className="p-3 bg-amber-50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300 text-xs font-bold rounded-2xl border border-amber-200/80 dark:border-amber-900/40 flex items-start space-x-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-500 mt-0.5" />
                  <div>
                    <span className="font-extrabold block">Subscription Cancelled</span>
                    <span className="font-medium text-[11px] block mt-0.5">
                      Auto-renewal is turned off. Your premium features remain active until {formatSubscriptionDateTime(activeSub.status === 'trialing' && activeSub.trialEndDate ? activeSub.trialEndDate : activeSub.endDate)}.
                    </span>
                  </div>
                </div>
                <button
                  onClick={handleReactivateSubscription}
                  disabled={actionLoading}
                  className="w-full bg-primary hover:bg-primary-dark text-white text-xs font-bold py-3 rounded-2xl transition-all shadow-sm cursor-pointer"
                >
                  {actionLoading ? t('common.processing', 'Processing...') : 'Reactivate Subscription'}
                </button>
              </div>
            ) : (
              <div className="pt-2 space-y-2">
                {activeSub.status === 'trialing' && (
                  <button
                    onClick={() => {
                      if (onSuccess) onSuccess();
                      else if (onBack) onBack();
                    }}
                    className="w-full bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-600 hover:to-teal-600 text-white text-xs sm:text-sm font-black py-3 rounded-2xl transition-all shadow-md hover:shadow-lg active:scale-[0.99] cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Sparkles className="w-4 h-4 text-amber-200" />
                    <span>Explore App Now (Trial Active)</span>
                    <ArrowRight className="w-4 h-4 ml-0.5" />
                  </button>
                )}
                <button
                  onClick={() => setShowCancelConfirmModal(true)}
                  disabled={actionLoading}
                  className="w-full bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 dark:hover:bg-rose-900/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 text-xs font-bold py-2.5 rounded-2xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{actionLoading ? 'Processing...' : (activeSub.status === 'trialing' ? 'Cancel Free Trial' : 'Cancel Subscription')}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          {cancelledSub && (
            <div className="mb-6 p-4 bg-rose-50 dark:bg-rose-950/20 text-rose-900 dark:text-rose-200 rounded-3xl border border-rose-200/80 dark:border-rose-900/40 flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-rose-800 dark:text-rose-300">Subscription Cancelled</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 bg-rose-200/60 dark:bg-rose-900/50 text-rose-800 dark:text-rose-200 rounded-full">Inactive</span>
                </div>
                <p className="text-xs font-medium mt-1 text-rose-700/90 dark:text-rose-300/80">
                  Your subscription has been cancelled and access is deactivated. Choose a plan below or apply a promo coupon code to reactivate your access.
                </p>
                <div className="mt-3">
                  <button
                    onClick={handleReactivateSubscription}
                    disabled={actionLoading}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    {actionLoading ? 'Processing...' : 'Reactivate Subscription'}
                  </button>
                </div>
              </div>
            </div>
          )}
          <div className="bg-primary/5 border border-primary/10 dark:bg-primary/10 dark:border-primary/20 rounded-3xl p-5 mb-6 text-center">
            <Sparkles className="h-8 w-8 text-primary mx-auto mb-2 animate-bounce" />
            <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-100">Unlock Full {branding.appName} Access</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-1">
              Choose a premium tier to upload CGM reports, calculate insights, and receive spike alerts.
            </p>
          </div>
        </>
      )}

      {/* Modern Cancel Auto-Renewal Modal */}
      {showCancelConfirmModal && activeSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-md animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 w-full max-w-sm border border-slate-150 dark:border-slate-800 shadow-2xl animate-scaleIn text-slate-800 dark:text-slate-100 text-center">
            <div className="mx-auto w-12 h-12 bg-rose-50 dark:bg-rose-950/30 text-rose-500 rounded-2xl flex items-center justify-center mb-3">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h3 className="text-base font-black text-slate-900 dark:text-slate-100 mb-1">
              {activeSub.status === 'trialing' ? 'Cancel Free Trial?' : 'Cancel Subscription?'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold leading-relaxed mb-5">
              {activeSub.status === 'trialing'
                ? 'Your free trial auto-renewal will be cancelled and you will not be billed. You will retain access until the 48-hour trial period finishes.'
                : `Your subscription auto-renewal will be turned off immediately. You will retain full access until ${formatShortDate(activeSub.endDate)}. After this date, you will not be charged again.`
              }
            </p>
            <div className="flex space-x-3">
              <button
                type="button"
                onClick={() => setShowCancelConfirmModal(false)}
                className="flex-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-extrabold py-3 rounded-2xl transition-all"
              >
                Keep Active
              </button>
              <button
                type="button"
                onClick={confirmCancelAutoRenew}
                className="flex-1 bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold py-3 rounded-2xl transition-all shadow-md shadow-rose-600/20"
              >
                Confirm Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pricing Cards Listing */}
      <div className="mb-8">
        {/* Modern Section Header for Subscription Plans */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h4 className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
              <span>{t('sub.membershipPlans', 'Mito_Reboot Membership Plans')}</span>
            </h4>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium mt-0.5">
              Choose your plan and select AutoPay for uninterrupted health tracking
            </p>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/60 self-start sm:self-auto shadow-2xs">
            <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            <span className="text-[11px] font-black text-indigo-700 dark:text-indigo-300">
              {(() => {
                const best = plans.reduce((m, p) => Math.max(m, getYearlyDiscountPct(p)), 0);
                return best > 0 ? `Save up to ${best}% with Annual Billing` : 'Annual billing available';
              })()}
            </span>
          </div>
        </div>

        {/* Billing Cycle Switcher Tabs */}
        <div className="flex bg-slate-100 dark:bg-slate-850 p-1 rounded-2xl mb-5 max-w-xs border border-slate-200/80 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setBillingCycle('monthly')}
            className={`flex-1 py-2 text-xs font-black rounded-xl transition-all ${
              billingCycle === 'monthly'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setBillingCycle('yearly')}
            className={`flex-1 py-2 text-xs font-black rounded-xl transition-all flex items-center justify-center gap-1.5 ${
              billingCycle === 'yearly'
                ? 'bg-primary text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <span>Annual</span>
            <span className={`text-[9px] px-1.5 py-0.2 rounded-full font-bold ${
              billingCycle === 'yearly' ? 'bg-white/20 text-white' : 'bg-indigo-100 text-indigo-700'
            }`}>
              Best Value
            </span>
          </button>
        </div>

        {/* Coupon Input Area */}
        {branding.enableSubscriptionCoupons && !isIOSAppStoreBlocked && (
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 shadow-soft mb-6 transition-all">
            <div className="flex items-center justify-between mb-2">
              <label className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <Ticket className="w-3.5 h-3.5 text-primary" />
                <span>{t('sub.haveCoupon', 'Have a promo coupon code?')}</span>
              </label>
              {appliedCoupon && (
                <span className="text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 rounded-full border border-emerald-500/20">
                  Applied: {appliedCoupon.code}
                </span>
              )}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder={t('enterPromoCodePlaceholder', 'e.g. SAVE20, FREE100')}
                value={couponCode}
                onChange={(e) => {
                  setCouponCode(e.target.value.toUpperCase());
                  if (couponError) setCouponError(null);
                }}
                disabled={couponLoading || !!appliedCoupon}
                className="flex-1 px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 bg-slate-50 dark:bg-slate-800/60 uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary focus:bg-white dark:focus:bg-slate-900 disabled:opacity-60 transition-all"
              />
              {appliedCoupon ? (
                <button
                  type="button"
                  onClick={() => {
                    setAppliedCoupon(null);
                    setCouponCode('');
                    setCouponSuccess(null);
                  }}
                  className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-extrabold px-4 py-2.5 rounded-xl transition-all border border-slate-200 dark:border-slate-700"
                >
                  Clear
                </button>
              ) : (
                <button
                  type="button"
                  id="apply-coupon-btn"
                  onClick={handleApplyCoupon}
                  disabled={couponLoading || !couponCode.trim()}
                  className="bg-primary hover:bg-primary-dark disabled:opacity-50 text-white text-xs font-black px-5 py-2.5 rounded-xl transition-all shadow-md shadow-primary/20 flex items-center gap-1.5 shrink-0"
                >
                  {couponLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{couponLoading ? 'Checking...' : 'Apply'}</span>
                </button>
              )}
            </div>
            {couponError && (
              <div className="mt-2.5 flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200/60 dark:border-rose-900/40 text-rose-700 dark:text-rose-400 text-xs font-semibold">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-500" />
                <span>{couponError}</span>
              </div>
            )}
            {couponSuccess && (
              <div className="mt-2.5 flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-900/40 text-emerald-700 dark:text-emerald-400 text-xs font-semibold">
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
            const color = plan.color || '#4F46E5';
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
              <div
                key={plan._id}
                className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-soft transition-all hover:border-slate-300 dark:hover:border-slate-700 relative"
              >
                {/* Accent line */}
                <div className="h-1.5 w-full bg-gradient-to-r from-indigo-500 via-primary to-indigo-600"></div>

                <div className="p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-2 flex-wrap mb-1.5">
                    <h4 className="text-lg sm:text-xl font-black tracking-tight" style={{ color: color }}>
                      {plan.name}
                    </h4>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full text-white bg-indigo-600 shadow-xs">
                        {plan.badge || (billingCycle === 'yearly' ? 'Best Value' : 'Flexible')}
                      </span>
                      {!activeSub && (
                        <span className="text-[10px] font-black px-2.5 py-0.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 rounded-full flex items-center gap-1">
                          <Sparkles className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                          <span>{planTrialHours} Hours Free Trial</span>
                        </span>
                      )}
                      {hasOriginalPrice && (
                        <span className="text-[10px] font-black px-2.5 py-0.5 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60 rounded-full flex items-center gap-1">
                          <Percent className="h-3 w-3" />
                          <span>{discountPct}% OFF</span>
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium leading-relaxed mb-4">
                    {plan.description}
                  </p>

                  {/* Price breakdown: Base, GST, Total */}
                  <div className="mb-4 text-xs font-semibold text-slate-600 dark:text-slate-400 space-y-1.5 bg-slate-50/80 dark:bg-slate-800/50 p-3.5 rounded-2xl border border-slate-200/60 dark:border-slate-800">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 bg-gradient-to-r from-amber-500/10 via-amber-400/10 to-orange-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300 p-2.5 rounded-xl text-xs font-bold mb-2">
                      <span className="flex items-center gap-1.5 shrink-0">
                        <Sparkles className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                        <span>{billingCycle === 'yearly' ? `Annual Deal (Save ${discountPct}%)` : 'Monthly Flexible Billing'}</span>
                      </span>
                      <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                        {hasOriginalPrice && (
                          <span className="line-through text-slate-400 text-xs font-medium whitespace-nowrap">{currencySymbol}{origPrice}</span>
                        )}
                        <span className="text-amber-600 dark:text-amber-400 font-black text-sm whitespace-nowrap">
                          {currencySymbol}{price} <span className="text-xs font-semibold text-amber-500">/ {cycleText}</span>
                        </span>
                      </div>
                    </div>

                    {discount > 0 ? (
                      <>
                        <div className="flex justify-between">
                          <span>{subscriptionGstInclusive ? t('sub.planPriceInclTax', 'Plan Price (Incl. Tax)') : t('basePlanPriceLabel', 'Base Plan Price:')}</span>
                          <span className="text-slate-800 dark:text-slate-200 font-extrabold flex items-center gap-1.5">
                            {hasOriginalPrice && (
                              <span className="line-through text-slate-400 text-[11px] font-normal">{currencySymbol}{origPrice}</span>
                            )}
                            <span>{currencySymbol}{price.toFixed(2)}</span>
                          </span>
                        </div>
                        <div className="flex justify-between text-rose-500 text-[10px] font-bold">
                          <span>Coupon Discount ({appliedCoupon?.code}):</span>
                          <span>-{currencySymbol}{discount.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-[11px]">
                          <span>{t('sub.taxableBasePrice', 'Taxable Base Price')}:</span>
                          <span className="text-slate-800 dark:text-slate-200 font-bold">{currencySymbol}{taxableBase.toFixed(2)}</span>
                        </div>
                      </>
                    ) : (
                      <div className="flex justify-between">
                        <span>{subscriptionGstInclusive ? t('basePlanPriceExclLabel', 'Base Plan Price (Excl. Tax)') : t('basePlanPriceLabel', 'Base Plan Price')}</span>
                        <span className="text-slate-800 dark:text-slate-200 font-extrabold flex items-center gap-1.5">
                          {hasOriginalPrice && (
                            <span className="line-through text-slate-400 text-[11px] font-normal">{currencySymbol}{origPrice}</span>
                          )}
                          <span>{currencySymbol}{taxableBase.toFixed(2)}</span>
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-[11px]">
                      <span>GST ({gstPercentage}%{subscriptionGstInclusive ? ' Included' : ''}):</span>
                      <span className="text-slate-800 dark:text-slate-200 font-bold">{currencySymbol}{gstAmount.toFixed(2)}</span>
                    </div>
                    <div className="border-t border-slate-200/60 dark:border-slate-750/50 my-1"></div>
                    <div className="flex justify-between font-black text-slate-900 dark:text-slate-100 text-sm">
                      <span className="flex items-baseline space-x-0.5">
                        <span>Total Price</span>
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 font-bold ml-1">/ {cycleText}</span>
                      </span>
                      <span className="text-primary font-black">{currencySymbol}{totalToPay.toFixed(2)}</span>
                    </div>
                    {!activeSub && <div className="pt-1 flex items-center justify-between">
                      <span className="text-[10px] font-extrabold text-blue-700 dark:text-blue-300 bg-blue-50/90 dark:bg-blue-900/30 border border-blue-200/80 dark:border-blue-800/40 px-2.5 py-0.5 rounded-full flex items-center gap-1.5">
                        <Sparkles className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                        <span>Free for {planTrialHours} hours • Then {currencySymbol}{price} / {cycleText}</span>
                      </span>
                    </div>}
                  </div>

                  {/* Feature Checklist */}
                  <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
                    {renderFeatureList(plan.features, plan)}
                  </div>

                  {/* AutoPay Opt-in Card (During Purchase) */}
                  {!isActivePlan && !isIOSAppStoreBlocked && (
                    <div className="my-4 p-4 rounded-2xl bg-gradient-to-r from-blue-50/70 via-indigo-50/50 to-blue-50/70 dark:from-slate-800/80 dark:via-indigo-950/30 dark:to-slate-800/80 border border-blue-200/80 dark:border-indigo-800/50 transition-all">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <RefreshCw className={`w-4 h-4 ${enableAutoPay ? 'text-primary' : 'text-slate-400'}`} />
                            <span className="text-xs font-black text-slate-800 dark:text-slate-100">
                              Enable AutoPay (Recurring Deduction)
                            </span>
                            <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
                              Recommended
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
                            {enableAutoPay
                              ? `Recurring automatic deduction of ₹${totalToPay.toFixed(2)} every ${cycleText}. Uninterrupted CGM reports, food insights & consultations.`
                              : 'One-time manual payment without recurring mandate authorization.'}
                          </p>
                          <div className="mt-2 text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 font-semibold">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>Powered by Razorpay eMandate • Turn off anytime in 1 click</span>
                          </div>
                        </div>

                        {/* Toggle Switch */}
                        <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-1">
                          <input
                            type="checkbox"
                            checked={enableAutoPay}
                            onChange={(e) => setEnableAutoPay(e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                        </label>
                      </div>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="mt-4 space-y-2">
                    {isActivePlan ? (
                      <div className="text-center py-3 text-xs text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 rounded-2xl border border-emerald-200 dark:border-emerald-900/40 font-extrabold flex items-center justify-center space-x-1.5 shadow-xs">
                        <Check className="h-4 w-4 text-emerald-500" />
                        <span>Active {activeSub?.billingCycle === 'yearly' ? 'Annual' : 'Monthly'} Subscription</span>
                      </div>
                    ) : isTrialActive ? (
                      <div className="space-y-2">
                        <div className="p-3 bg-amber-50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300 text-xs font-bold rounded-2xl border border-amber-200/70 dark:border-amber-900/30 flex items-center justify-between">
                          <span className="flex items-center gap-1.5">
                            <Sparkles className="h-4 w-4 text-amber-500 shrink-0" />
                            <span>Free Trial Active ({liveTrialText || `${trialHoursRemaining}h remaining`})</span>
                          </span>
                          <span className="text-[10px] font-extrabold bg-amber-200/60 dark:bg-amber-900/60 px-2 py-0.5 rounded-md">
                            48h SLA
                          </span>
                        </div>
                        <button
                          onClick={() => handleSubscribe(plan._id)}
                          disabled={actionLoading}
                          className="w-full text-white font-extrabold py-3.5 px-4 rounded-2xl shadow-md hover:shadow-lg active:scale-[0.99] flex items-center justify-center space-x-2 transition-all disabled:opacity-50 cursor-pointer bg-primary hover:bg-primary-dark"
                        >
                          {enableAutoPay ? <RefreshCw className="h-4.5 w-4.5" /> : <CreditCard className="h-4.5 w-4.5" />}
                          <span className="text-xs sm:text-sm font-black tracking-wide">
                            {totalToPay <= 0
                              ? `🎁 Activate Free Membership`
                              : enableAutoPay
                                ? `Upgrade with AutoPay (${currencySymbol}${totalToPay.toFixed(2)}/${cycleShort})`
                                : `Upgrade Now (${currencySymbol}${totalToPay.toFixed(2)}/${cycleShort})`}
                          </span>
                        </button>
                      </div>
                    ) : isIOSAppStoreBlocked ? (
                      <div className="text-center py-3 text-xs text-slate-500 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 font-bold px-2">
                        <span>{t('sub.iosIapSoon', 'In-App Purchases coming soon to iOS')}</span>
                      </div>
                    ) : canStartTrial ? (
                      <div className="space-y-2">
                        <button
                          onClick={handleStartTrial}
                          disabled={trialLoading || actionLoading}
                          className="w-full bg-gradient-to-r from-primary via-indigo-600 to-primary hover:from-primary-dark hover:to-indigo-700 text-white font-extrabold py-3.5 px-4 rounded-2xl shadow-lg hover:shadow-xl active:scale-[0.99] flex items-center justify-center space-x-2 transition-all disabled:opacity-50 cursor-pointer"
                        >
                          {trialLoading ? (
                            <Loader2 className="h-4.5 w-4.5 animate-spin" />
                          ) : (
                            <Sparkles className="h-4.5 w-4.5 text-amber-300 animate-pulse" />
                          )}
                          <span className="text-xs sm:text-sm font-black tracking-wide">
                            {trialLoading ? 'Activating Free Trial...' : `Start ${planTrialHours}-Hour Free Trial (No Card Needed)`}
                          </span>
                        </button>

                        <button
                          onClick={() => handleSubscribe(plan._id)}
                          disabled={actionLoading || trialLoading}
                          className="w-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-extrabold py-3 px-4 rounded-2xl transition-all cursor-pointer flex items-center justify-center space-x-2 text-xs border border-slate-200/80 dark:border-slate-700"
                        >
                          {enableAutoPay ? <RefreshCw className="h-4 w-4" /> : <CreditCard className="h-4 w-4" />}
                          <span>{enableAutoPay ? `Subscribe with AutoPay (${currencySymbol}${totalToPay.toFixed(2)}/${cycleShort})` : `Subscribe Once (${currencySymbol}${totalToPay.toFixed(2)}/${cycleShort})`}</span>
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {hasUsedTrial && (
                          <div className="p-2.5 bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 text-xs font-semibold rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center gap-1.5">
                            <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
                            <span>Your {planTrialHours}-hour free trial has ended. Subscribe to unlock all features.</span>
                          </div>
                        )}
                        <button
                          onClick={() => handleSubscribe(plan._id)}
                          disabled={actionLoading}
                          className="w-full text-white font-extrabold py-3.5 px-4 rounded-2xl shadow-md hover:shadow-lg active:scale-[0.99] flex items-center justify-center space-x-2 transition-all disabled:opacity-50 cursor-pointer"
                          style={{ backgroundColor: color }}
                        >
                          {enableAutoPay ? <RefreshCw className="h-4.5 w-4.5" /> : <CreditCard className="h-4.5 w-4.5" />}
                          <span className="text-xs sm:text-sm font-black tracking-wide">
                            {enableAutoPay
                              ? `Subscribe with AutoPay (${currencySymbol}${totalToPay.toFixed(2)} / ${cycleText})`
                              : `Pay Once (${currencySymbol}${totalToPay.toFixed(2)} / ${cycleText})`}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Invoice & Payment History Directory */}
      {(invoices.length > 0 || transactions.length > 0) && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-200/80 dark:border-slate-800 shadow-soft space-y-5">
          {/* Section Header & Date Range Filter */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h4 className="text-xs font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
                <Receipt className="h-4 w-4 text-primary" />
                <span>{t('sub.billingInvoiceHistory', 'Billing & Payment History')}</span>
              </h4>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Download tax invoices and review all transaction receipts
              </p>
            </div>

            {/* Date Preset Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setBillingDateFilter('ALL')}
                className={`px-2.5 py-1 rounded-xl text-[10px] font-black transition-all cursor-pointer ${
                  billingDateFilter === 'ALL'
                    ? 'bg-primary text-white shadow-2xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                All Time
              </button>
              <button
                type="button"
                onClick={() => setBillingDateFilter('30D')}
                className={`px-2.5 py-1 rounded-xl text-[10px] font-black transition-all cursor-pointer ${
                  billingDateFilter === '30D'
                    ? 'bg-primary text-white shadow-2xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                30 Days
              </button>
              <button
                type="button"
                onClick={() => setBillingDateFilter('90D')}
                className={`px-2.5 py-1 rounded-xl text-[10px] font-black transition-all cursor-pointer ${
                  billingDateFilter === '90D'
                    ? 'bg-primary text-white shadow-2xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                90 Days
              </button>
              <button
                type="button"
                onClick={() => setBillingDateFilter('CUSTOM')}
                className={`px-2.5 py-1 rounded-xl text-[10px] font-black flex items-center gap-1 transition-all cursor-pointer ${
                  billingDateFilter === 'CUSTOM'
                    ? 'bg-primary text-white shadow-2xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                <Filter className="w-2.5 h-2.5" />
                Custom
              </button>
            </div>
          </div>

          {/* Custom Date Range Picker inputs (only shown when CUSTOM preset selected) */}
          {billingDateFilter === 'CUSTOM' && (
            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/60 dark:border-slate-700 flex flex-wrap items-center gap-3 text-xs">
              <span className="font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1 text-[11px]">
                <Calendar className="w-3.5 h-3.5 text-primary" /> Filter Range:
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-slate-400 font-semibold">From:</span>
                <input
                  type="date"
                  value={billingStartDate}
                  onChange={(e) => setBillingStartDate(e.target.value)}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-slate-800 dark:text-slate-100 text-[11px] font-bold focus:outline-none focus:border-primary"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-slate-400 font-semibold">To:</span>
                <input
                  type="date"
                  value={billingEndDate}
                  onChange={(e) => setBillingEndDate(e.target.value)}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-slate-800 dark:text-slate-100 text-[11px] font-bold focus:outline-none focus:border-primary"
                />
              </div>
              {(billingStartDate || billingEndDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setBillingStartDate('');
                    setBillingEndDate('');
                  }}
                  className="text-[10px] font-bold text-rose-600 hover:underline ml-auto flex items-center gap-1"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                  Clear Dates
                </button>
              )}
            </div>
          )}

          {/* Invoices List */}
          {invoices.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-black text-slate-400 dark:text-slate-500 tracking-wider">
                  Tax Invoices ({filteredInvoices.length})
                </span>
                <span className="text-[10px] text-slate-400 font-medium">
                  Showing {Math.min(invoiceDisplayLimit, filteredInvoices.length)} of {filteredInvoices.length}
                </span>
              </div>

              {filteredInvoices.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                  No invoices found for the selected date range.
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredInvoices.slice(0, invoiceDisplayLimit).map((inv) => (
                    <div
                      key={inv._id}
                      className="p-3 bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100/80 dark:hover:bg-slate-800 rounded-2xl border border-slate-200/60 dark:border-slate-800/80 transition-all flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="p-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/60 dark:border-slate-700/60 text-primary shrink-0">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-slate-800 dark:text-slate-100 truncate block">
                              {inv.invoiceNumber}
                            </span>
                            {inv.isRecurring && (
                              <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 shrink-0">
                                AutoPay
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium block mt-0.5">
                            {new Date(inv.createdAt).toLocaleDateString(activeLocale, {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric'
                            })}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="font-black text-slate-900 dark:text-slate-100 text-xs sm:text-sm">
                          ₹{inv.totalAmount.toFixed(2)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedInvoice(inv)}
                          className="p-2 bg-white dark:bg-slate-900 hover:bg-primary hover:text-white dark:hover:bg-primary text-slate-600 dark:text-slate-300 rounded-xl border border-slate-200 dark:border-slate-700 transition-all cursor-pointer shadow-2xs"
                          title="View / Download Invoice"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}

                  {/* Load More Invoices Button */}
                  {filteredInvoices.length > invoiceDisplayLimit && (
                    <button
                      type="button"
                      onClick={() => setInvoiceDisplayLimit((prev) => prev + 5)}
                      className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer mt-1"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                      <span>Load More Invoices ({filteredInvoices.length - invoiceDisplayLimit} remaining)</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Transactions List */}
          {transactions.length > 0 && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-black text-slate-400 dark:text-slate-500 tracking-wider">
                  Payment Transactions ({filteredTransactions.length})
                </span>
                <span className="text-[10px] text-slate-400 font-medium">
                  Showing {Math.min(transactionDisplayLimit, filteredTransactions.length)} of {filteredTransactions.length}
                </span>
              </div>

              {filteredTransactions.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                  No payment transactions found for the selected date range.
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredTransactions.slice(0, transactionDisplayLimit).map((tx) => (
                    <div
                      key={tx._id}
                      className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between gap-3 text-xs border border-slate-200/60 dark:border-slate-800/60"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-black text-slate-800 dark:text-slate-200 text-xs sm:text-sm">
                            ₹{tx.amount}
                          </span>
                          {tx.isRecurring && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60">
                              AutoPay
                            </span>
                          )}
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider ${
                            tx.status === 'success'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                              : tx.status === 'failed'
                              ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60'
                              : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60'
                          }`}>
                            {tx.status}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 font-mono truncate block">
                          {tx.gatewayPaymentId || tx._id}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400 font-semibold shrink-0">
                        {new Date(tx.createdAt).toLocaleDateString(activeLocale, {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric'
                        })}
                      </span>
                    </div>
                  ))}

                  {/* Load More Transactions Button */}
                  {filteredTransactions.length > transactionDisplayLimit && (
                    <button
                      type="button"
                      onClick={() => setTransactionDisplayLimit((prev) => prev + 5)}
                      className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer mt-1"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                      <span>Load More Transactions ({filteredTransactions.length - transactionDisplayLimit} remaining)</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Invoice Modal Details */}
      {selectedInvoice && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl border border-slate-100 dark:border-slate-800 overflow-hidden relative animate-fade-in">
            <div className="flex justify-between items-center pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
              <span className="text-xs font-black text-slate-800 dark:text-slate-100 flex items-center space-x-1">
                <FileText className="h-4 w-4 text-primary" />
                <span>{t('sub.invoiceDetails', 'Invoice Details')}</span>
              </span>
              <button
                onClick={() => setSelectedInvoice(null)}
                className="text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-full cursor-pointer"
              >
                {t('common.close', 'Close')}
              </button>
            </div>

            <div className="space-y-2 mb-6 text-xs text-slate-500 dark:text-slate-400 font-semibold">
              <div className="flex justify-between">
                <span>{t('sub.invoiceNumber', 'Invoice Number:')}</span>
                <span className="text-slate-800 dark:text-slate-100 font-bold">{selectedInvoice.invoiceNumber}</span>
              </div>
              <div className="flex justify-between">
                <span>{t('sub.paymentReference', 'Payment Reference:')}</span>
                <span className="text-slate-850 dark:text-slate-200 font-mono text-[10px]">{selectedInvoice.paymentTransactionId || t('sub.promoCodeManual', 'Promo Code / Manual')}</span>
              </div>
              <div className="flex justify-between">
                <span>{t('sub.billingDate', 'Billing Date:')}</span>
                <span className="text-slate-800 dark:text-slate-100 font-bold">{formatShortDate(selectedInvoice.createdAt)}</span>
              </div>
              <div className="flex justify-between">
                <span>{t('sub.billingName', 'Billing Name:')}</span>
                <span className="text-slate-800 dark:text-slate-100 font-bold">{selectedInvoice.billingName}</span>
              </div>
              <div className="flex justify-between">
                <span>{t('sub.billingEmail', 'Billing Email:')}</span>
                <span className="text-slate-800 dark:text-slate-100 font-bold">{selectedInvoice.billingEmail}</span>
              </div>
              <div className="border-t border-slate-200/60 dark:border-slate-800/60 my-2"></div>
              <div className="flex justify-between">
                <span>{t('sub.baseAmountTaxable', 'Base Amount (Taxable):')}</span>
                <span className="text-slate-800 dark:text-slate-100 font-bold">₹{selectedInvoice.amount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="flex items-center space-x-1">
                  <Percent className="h-3 w-3 text-slate-400" />
                  <span>GST ({Math.round((selectedInvoice.taxAmount / (selectedInvoice.amount || 1)) * 100)}%):</span>
                </span>
                <span className="text-slate-800 dark:text-slate-100 font-bold">₹{selectedInvoice.taxAmount.toFixed(2)}</span>
              </div>
              <div className="border-t border-slate-200 dark:border-slate-800 my-2"></div>
              <div className="flex justify-between text-sm font-extrabold text-slate-800 dark:text-slate-100">
                <span>{t('shop.totalPaid', 'Total Paid')}:</span>
                <span className="text-primary font-black">₹{selectedInvoice.totalAmount.toFixed(2)}</span>
              </div>
            </div>

            <div className="mb-4">
              <button
                onClick={() => handleDownloadPDF(selectedInvoice._id, selectedInvoice.invoiceNumber)}
                disabled={actionLoading}
                className="w-full bg-primary hover:bg-primary-dark text-white text-xs font-bold py-2.5 rounded-xl transition-all shadow-sm flex items-center justify-center space-x-1.5 disabled:opacity-50 cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>{actionLoading ? t('sub.generatingPdf', 'Generating PDF...') : t('diag.downloadInvoicePdf', 'Download Invoice PDF')}</span>
              </button>
            </div>

            <div className="bg-blue-50 border border-blue-100 p-3 rounded-2xl flex items-center space-x-2 text-[10px] font-bold text-blue-800">
              <Award className="h-4.5 w-4.5 text-blue-600 shrink-0" />
              <span>Thank you for choosing {branding.appName}. Keep tracking to live anti-gravity health!</span>
            </div>
          </div>
        </div>
      )}
      {showTrialPopup && !activeSub && canStartTrial && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-6 max-w-sm w-full border border-slate-100 dark:border-slate-800 shadow-2xl relative overflow-hidden transition-all duration-300">
            {/* Background design elements */}
            <div className="absolute -top-10 -right-10 w-32 h-32 bg-primary/10 rounded-full blur-2xl" />
            <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl" />
            
            <button 
              onClick={() => setShowTrialPopup(false)}
              className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="text-center pt-4">
              <div className="inline-flex items-center justify-center p-4 bg-primary/10 text-primary rounded-[2rem] mb-4 shadow-soft">
                <Sparkles className="h-8 w-8 text-primary animate-pulse" />
              </div>
              
              <h3 className="text-lg font-black text-slate-800 dark:text-slate-100 tracking-tight leading-tight">
                Claim {primaryTrialHours}-Hour Free Trial!
              </h3>
              
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 font-medium leading-relaxed">
                Enjoy complete access to CGM reports, glucose spike analysis, AI food scanner, and coaching. Free for {primaryTrialHours} hours, then ₹{primaryPlanPrice.toLocaleString('en-IN')}/year{primaryOrigPrice > primaryPlanPrice ? ` (slashed from ₹${primaryOrigPrice.toLocaleString('en-IN')})` : ''}. No credit card required!
              </p>

              <div className="mt-6 space-y-2">
                <button
                  onClick={handleStartTrial}
                  disabled={trialLoading}
                  className="w-full bg-gradient-to-r from-primary to-indigo-600 hover:from-primary-dark hover:to-indigo-700 text-white font-extrabold py-3.5 px-4 rounded-2xl shadow-soft transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] text-xs flex items-center justify-center space-x-2"
                >
                  {trialLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4 text-amber-300" />
                  )}
                  <span>{trialLoading ? 'Activating Trial...' : `Start ${primaryTrialHours}-Hour Free Trial`}</span>
                </button>
                
                <button
                  onClick={() => setShowTrialPopup(false)}
                  className="w-full bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold py-2.5 px-4 rounded-2xl transition-all duration-200 text-xs"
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
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl p-6 shadow-2xl border border-slate-100 dark:border-slate-800 relative">
            <div className="flex justify-between items-center pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
              <div className="flex items-center space-x-2">
                <div className="p-2 rounded-xl bg-primary/10 text-primary">
                  <Zap className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-800 dark:text-slate-100">
                    Enable AutoPay (Recurring Renewal)
                  </h3>
                  <p className="text-[11px] text-slate-400 font-medium">Automatic hassle-free subscription renewal</p>
                </div>
              </div>
              <button
                onClick={() => setShowEnableAutoPayModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 mb-5 text-xs">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 space-y-2 border border-slate-100 dark:border-slate-800">
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">Plan:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">{activePlanDetails.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">Billing Period:</span>
                  <span className="font-bold capitalize text-slate-800 dark:text-slate-100">{activeSub.billingCycle}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">Recurring Amount:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">
                    ₹{(activeSub.recurringAmount || (activeSub.billingCycle === 'yearly' ? activePlanDetails.yearlyPrice : activePlanDetails.monthlyPrice)).toFixed(2)} / {activeSub.billingCycle === 'yearly' ? 'year' : 'month'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">First Auto-Debit Date:</span>
                  <span className="font-bold text-primary">
                    {formatSubscriptionDateTime(activeSub.endDate)}
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40 text-[11px] text-indigo-900 dark:text-indigo-200 leading-relaxed space-y-1.5">
                <div className="font-bold flex items-center gap-1 text-indigo-700 dark:text-indigo-300">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>No Double Charge Guarantee</span>
                </div>
                <p>
                  Your card/mandate will be verified and authorized securely via Razorpay. Your current paid access remains valid until <strong>{formatSubscriptionDateTime(activeSub.endDate)}</strong>. The first recurring renewal charge will take place on this date.
                </p>
                <p className="text-[10px] text-indigo-600/80 dark:text-indigo-400">
                  You can disable AutoPay anytime from this page before the renewal date with no cancellation fees.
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
                className="w-full bg-primary hover:bg-primary-dark text-white font-extrabold py-3 px-4 rounded-2xl transition-all shadow-sm text-xs flex items-center justify-center space-x-2 cursor-pointer"
              >
                {autoPayActionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                <span>Authorize AutoPay Mandate</span>
              </button>
              <button
                onClick={() => setShowEnableAutoPayModal(false)}
                className="w-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold py-2.5 px-4 rounded-2xl transition-all text-xs cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Disable AutoPay Confirmation Modal */}
      {showDisableAutoPayModal && activeSub && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl p-6 shadow-2xl border border-slate-100 dark:border-slate-800 relative">
            <div className="flex justify-between items-center pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
              <div className="flex items-center space-x-2">
                <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-800 dark:text-slate-100">
                    Disable AutoPay?
                  </h3>
                  <p className="text-[11px] text-slate-400 font-medium">Turn off automatic renewals</p>
                </div>
              </div>
              <button
                onClick={() => setShowDisableAutoPayModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 mb-5 text-xs text-slate-600 dark:text-slate-300">
              <p className="leading-relaxed">
                Are you sure you want to turn off AutoPay? We will immediately cancel the recurring deduction mandate with Razorpay.
              </p>

              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/40 text-emerald-900 dark:text-emerald-200 text-[11px] leading-relaxed space-y-1">
                <div className="font-bold flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>Your Current Paid Period Remains Protected</span>
                </div>
                <p>
                  Your current subscription will remain fully active with all features until <strong>{formatSubscriptionDateTime(activeSub.endDate)}</strong>. Disabling AutoPay will not cancel or shorten your active period.
                </p>
              </div>

              <p className="text-[11px] text-slate-400">
                After this date, your subscription will not renew automatically and you can manually renew anytime.
              </p>
            </div>

            <div className="space-y-2">
              <button
                onClick={handleDisableAutoPay}
                disabled={autoPayActionLoading}
                className="w-full bg-rose-600 hover:bg-rose-700 text-white font-extrabold py-3 px-4 rounded-2xl transition-all shadow-sm text-xs flex items-center justify-center space-x-2 cursor-pointer"
              >
                {autoPayActionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4" />}
                <span>Yes, Turn Off AutoPay</span>
              </button>
              <button
                onClick={() => setShowDisableAutoPayModal(false)}
                className="w-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold py-2.5 px-4 rounded-2xl transition-all text-xs cursor-pointer"
              >
                Keep AutoPay Active
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
