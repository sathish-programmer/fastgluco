import React, { useState } from 'react';
import { 
  ArrowLeft, Package, Truck, Download, Star, HelpCircle, 
  RefreshCw, ExternalLink, MapPin, Copy, Check, Clock, ShieldCheck, 
  Receipt, AlertCircle, RotateCcw, X, AlertTriangle, MessageSquare, Phone, Leaf, CalendarDays
} from 'lucide-react';
import { motion } from 'framer-motion';
import { ProductImage } from './ShopScreen';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiFetch } from '../../utils/apiFetch';
import { orderCardCls, orderSecondaryBtnCls, OrderSectionTitle } from '../../components/shop/orders/OrderUi';
import HealthBandPattern from '../../components/ui/HealthBandPattern';

interface ShopOrderDetailViewProps {
  order: any;
  onBack: () => void;
  onRateOrder?: (orderId: string) => void;
  onReorder?: (products: any[]) => void;
  onRefreshTracking?: (orderId: string) => Promise<void>;
  isRefreshingTracking?: boolean;
  onDownloadInvoice?: (orderId: string, invoiceUrl?: string) => Promise<void>;
  isDownloadingInvoice?: boolean;
  onOpenSupport?: (orderId: string) => void;
  hasRated?: boolean;
}

export const ShopOrderDetailView: React.FC<ShopOrderDetailViewProps> = ({
  order: initialOrder,
  onBack,
  onRateOrder,
  onReorder,
  onRefreshTracking,
  isRefreshingTracking = false,
  onDownloadInvoice,
  isDownloadingInvoice = false,
  onOpenSupport,
  hasRated = false,
}) => {
  const { t, language } = useLanguage();
  const { apiUrl, token } = useAuth();
  const { showToast } = useToast();
  const [order, setOrder] = useState(initialOrder);

  const LOCALE_MAP: Record<string, string> = {
    en: 'en-US',
    ta: 'ta-IN',
    te: 'te-IN',
    kn: 'kn-IN',
    hi: 'hi-IN'
  };
  const activeLocale = LOCALE_MAP[language] || 'en-US';

  const [copiedOrderId, setCopiedOrderId] = useState(false);
  const [copiedTrackingId, setCopiedTrackingId] = useState(false);

  // Cancellation / Return Request Modal State
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelType, setCancelType] = useState<'cancellation' | 'return' | 'refund'>(
    order.deliveryStatus === 'delivered' ? 'return' : 'cancellation'
  );
  const [cancelReasonPreset, setCancelReasonPreset] = useState('');
  const [cancelReasonText, setCancelReasonText] = useState('');
  const [submittingCancel, setSubmittingCancel] = useState(false);

  const handleSubmitCancelRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalReason = [cancelReasonPreset, cancelReasonText].filter(Boolean).join(' - ').trim();
    if (!finalReason) {
      showToast('Please select or write a reason for this request.', 'error');
      return;
    }
    setSubmittingCancel(true);
    try {
      const res = await apiFetch(`${apiUrl}/shop/orders/${order._id}/cancel-request`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          type: cancelType,
          reason: finalReason
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(data.message || 'Your request has been submitted.', 'success');
        if (data.order) {
          setOrder(data.order);
        }
        setShowCancelModal(false);
      } else {
        showToast(data.message || 'Failed to submit request.', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Error submitting request.', 'error');
    } finally {
      setSubmittingCancel(false);
    }
  };

  const handleCopyOrderId = () => {
    navigator.clipboard.writeText(order.vendorOrderId || order._id);
    setCopiedOrderId(true);
    showToast(t('copiedToClipboard', 'Order ID copied to clipboard'), 'info');
    setTimeout(() => setCopiedOrderId(false), 2000);
  };

  const handleCopyTracking = (trackingId: string) => {
    navigator.clipboard.writeText(trackingId);
    setCopiedTrackingId(true);
    showToast(t('copiedToClipboard', 'Tracking ID copied to clipboard'), 'info');
    setTimeout(() => setCopiedTrackingId(false), 2000);
  };

  const currencySymbol = '₹';
  const isDelivered = order.deliveryStatus === 'delivered';
  const isFullyRefunded = (order.totalRefundedAmount || 0) >= order.totalAmount && order.totalAmount > 0;
  const isCancelled = order.deliveryStatus === 'cancelled' || (isFullyRefunded && !isDelivered);

  // Delivery status styling
  const getDeliveryStatusMeta = (status?: string) => {
    switch (status) {
      case 'delivered':
        return {
          label: t('shop.statusDelivered', 'Delivered'),
          color: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
          dot: 'bg-emerald-500',
          icon: ShieldCheck,
          desc: order.deliveryDate 
            ? `Delivered on ${new Date(order.deliveryDate).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric', year: 'numeric' })}`
            : 'Order safely delivered to recipient'
        };
      case 'shipped':
      case 'in_transit':
        return {
          label: t('shop.statusShipped', 'In Transit / Shipped'),
          color: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
          dot: 'bg-blue-500 animate-pulse',
          icon: Truck,
          desc: order.estimatedDeliveryDate 
            ? `Estimated delivery by ${new Date(order.estimatedDeliveryDate).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' })}`
            : 'Package is on the way via courier'
        };
      case 'out_for_delivery':
      case 'out for delivery':
        return {
          label: 'Out for Delivery',
          color: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
          dot: 'bg-blue-500 animate-pulse',
          icon: Truck,
          desc: 'Courier agent is arriving at your address today'
        };
      case 'packed':
        return {
          label: t('shop.stepPacked', 'Packed & Ready'),
          color: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
          dot: 'bg-blue-500',
          icon: Package,
          desc: 'Items packed securely and awaiting courier pickup'
        };
      case 'accepted':
      case 'processing':
        return {
          label: t('shop.stepAccepted', 'Order Confirmed'),
          color: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
          dot: 'bg-blue-500',
          icon: Package,
          desc: 'Order confirmed and scheduled for packing'
        };
      case 'assigned':
        return {
          label: 'Processing',
          color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
          dot: 'bg-amber-500',
          icon: Clock,
          desc: 'Items are being prepared for dispatch'
        };
      case 'cancelled':
        return {
          label: isFullyRefunded ? 'Cancelled & Refunded' : 'Cancelled',
          color: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20',
          dot: 'bg-rose-500',
          icon: AlertCircle,
          desc: isFullyRefunded 
            ? `Order cancelled. Full refund of ${currencySymbol}${order.totalRefundedAmount || order.totalAmount} processed.` 
            : 'This order was cancelled and refunded'
        };
      default:
        return {
          label: t('shop.stepOrderPlaced', 'Order Placed'),
          color: 'bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/20',
          dot: 'bg-slate-500',
          icon: Clock,
          desc: 'Order received and being processed'
        };
    }
  };

  const statusMeta = isCancelled 
    ? getDeliveryStatusMeta('cancelled') 
    : getDeliveryStatusMeta(order.deliveryStatus);

  // Fulfillment timeline steps (user-friendly customer language)
  const steps = [
    { key: 'placed', label: t('shop.stepOrderPlaced', 'Order Placed'), stepNum: 1 },
    { key: 'assigned', label: 'Processing', stepNum: 2 },
    { key: 'accepted', label: 'Confirmed', stepNum: 3 },
    { key: 'packed', label: t('shop.stepPacked', 'Packed & Ready'), stepNum: 4 },
    { key: 'shipped', label: t('shop.stepShipped', 'In Transit / Shipped'), stepNum: 5 },
    { key: 'delivered', label: t('shop.stepDelivered', 'Delivered'), stepNum: 6 }
  ];

  const statusRank: Record<string, number> = {
    pending: 0,
    assigned: 1,
    accepted: 2,
    processing: 2,
    packed: 3,
    shipped: 4,
    out_for_delivery: 4,
    delivered: 5
  };

  const currentStepIndex = statusRank[order.deliveryStatus || 'pending'] ?? 0;

  // Calculation helpers
  const itemsSubtotal = (order.products || []).reduce((sum: number, p: any) => sum + (p.price * p.qty), 0);
  const totalAmount = order.totalAmount ?? itemsSubtotal;
  const deliveryFee = order.shippingFee ?? 0;
  const discountAmount = order.discountAmount ?? 0;


  // Display-only helpers
  const fadeUp = (delay = 0) => ({
    initial: { opacity: 0, y: 10 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.3, delay }
  });
  const heroTone = isCancelled
    ? { bg: 'bg-rose-50 dark:bg-slate-900 border-b border-rose-100 dark:border-slate-800', shadow: '', icon: 'text-rose-600 dark:text-rose-400', sub: 'text-slate-500 dark:text-slate-400', tile: 'bg-rose-600 text-white', pattern: '!text-rose-600 dark:!text-rose-400', pill: 'border-rose-100 text-rose-700 dark:text-rose-300', dot: 'bg-rose-500' }
    : isDelivered
    ? { bg: 'bg-emerald-50 dark:bg-slate-900 border-b border-emerald-100 dark:border-slate-800', shadow: '', icon: 'text-emerald-600 dark:text-emerald-400', sub: 'text-slate-500 dark:text-slate-400', tile: 'bg-emerald-600 text-white', pattern: '!text-emerald-600 dark:!text-emerald-400', pill: 'border-emerald-100 text-emerald-700 dark:text-emerald-300', dot: 'bg-emerald-500' }
    : { bg: 'bg-blue-50 dark:bg-slate-900 border-b border-blue-100 dark:border-slate-800', shadow: '', icon: 'text-primary dark:text-blue-300', sub: 'text-slate-500 dark:text-slate-400', tile: 'bg-primary text-white', pattern: '!text-primary dark:!text-blue-400', pill: 'border-blue-100 text-primary dark:text-blue-300', dot: 'bg-primary' };
  const totalQty = (order.products || []).reduce((sum: number, p: any) => sum + (Number(p.qty) || 0), 0);

  return (
    <div className="shop-screen-container pb-28 bg-slate-50 dark:bg-slate-950 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100 transition-colors duration-300">
      
      {/* Sticky Header */}
      <div 
        className={`sticky top-0 z-30 bg-white/95 dark:bg-slate-950/95 border-b border-slate-200/70 dark:border-slate-800 text-slate-900 dark:text-white px-4 py-2.5`}
      >
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          <button 
            onClick={onBack}
            aria-label={t('shopUi.backToOrders', 'Back to orders')}
            className="h-10 w-10 shrink-0 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 flex items-center justify-center transition-colors cursor-pointer active:scale-95"
          >
            <ArrowLeft className="h-[18px] w-[18px]" />
          </button>
          <div className="min-w-0 flex-1">
            <span className={`text-[11px] font-semibold block leading-none text-slate-500 dark:text-slate-400`}>
              {t('shop.storeTitle', 'MitoReboot Store')}
            </span>
            <h1 className="text-[17px] font-semibold text-slate-900 dark:text-white leading-tight mt-0.5 truncate">
              Order Details
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenSupport && (
              <button
                onClick={() => onOpenSupport(order._id)}
                aria-label="Need Help?"
                className="h-10 px-3 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <HelpCircle className="h-4 w-4" />
                <span className="hidden sm:inline">Need Help?</span>
              </button>
            )}

            {isDelivered && onDownloadInvoice && (
              <button
                onClick={() => onDownloadInvoice(order._id, order.invoiceUrl)}
                disabled={isDownloadingInvoice}
                aria-label="Invoice PDF"
                className={`h-10 px-3 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 ${heroTone.icon} text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50`}
              >
                {isDownloadingInvoice ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-current border-t-transparent" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                <span className="hidden min-[400px]:inline">Invoice PDF</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="pt-3 px-4 max-w-2xl mx-auto space-y-4">

        {/* Order Overview band (soft status tint, under the white header) */}
        <motion.section {...fadeUp(0)} className={`relative overflow-hidden ${heroTone.bg} text-slate-900 dark:text-white -mx-4 -mt-3 px-5 pt-3 pb-14 rounded-b-[20px]`}>
          <HealthBandPattern className={heroTone.pattern} />
          <div className="relative flex items-start gap-3">
            <span className={`h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 ${heroTone.tile}`}>
              <statusMeta.icon className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold bg-white dark:bg-slate-800 border dark:border-slate-700 ${heroTone.pill}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${heroTone.dot}`} />
                {t('shopUi.orderStatus', 'Order status')}
              </span>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white leading-tight mt-1.5">{statusMeta.label}</h2>
              <p className={`text-sm mt-0.5 leading-snug ${heroTone.sub}`}>{statusMeta.desc}</p>
            </div>
          </div>
        </motion.section>

        {/* Order id / date / totals card overlapping the band */}
        <div className="relative z-10 !-mt-10 rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.18)] p-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-xs block text-slate-500 dark:text-slate-400">
                  {t('shop.orderId', 'Order ID')}
                </span>
                <span className="text-[15px] font-semibold font-mono text-slate-900 dark:text-white block truncate">
                  #{order.vendorOrderId || order._id}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyOrderId}
                className="h-9 w-9 shrink-0 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center transition-colors"
                title="Copy Order ID"
                aria-label="Copy Order ID"
              >
                {copiedOrderId ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="h-3 w-3" />
                Placed on {new Date(order.createdAt || order.updatedAt || Date.now()).toLocaleDateString(activeLocale, {
                  weekday: 'short',
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                })}
              </span>
              {order.vendorOrderId && (
                <span className="font-mono">
                  · Mito Ref: #{order._id.slice(-8).toUpperCase()}
                </span>
              )}
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              <Package className="h-3 w-3" />
              {t('shopUi.itemsCount', { count: totalQty }, '{{count}} items')}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 dark:bg-blue-500/15 px-2.5 py-1 text-[11px] font-semibold text-primary dark:text-blue-300 tabular-nums">
              <Receipt className="h-3 w-3" />
              {currencySymbol}{totalAmount.toFixed(2)}
            </span>
            {/* Payment Badge */}
            {isFullyRefunded ? (
              <span className="inline-flex items-center rounded-full bg-emerald-50 dark:bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                ✓ Refunded ({currencySymbol}{order.totalRefundedAmount || order.totalAmount})
              </span>
            ) : (order.totalRefundedAmount || 0) > 0 ? (
              <span className="inline-flex items-center rounded-full bg-amber-50 dark:bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                Partially Refunded ({currencySymbol}{order.totalRefundedAmount})
              </span>
            ) : (
              <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                order.status === 'completed'
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
              }`}>
                {order.status === 'completed' ? '✓ Paid Online' : 'Payment Pending'}
              </span>
            )}
          </div>
        </div>

        {/* Cancellation / Return Request Status Banner */}
        {order.cancellationRequest && order.cancellationRequest.requestedAt && order.cancellationRequest.type && order.cancellationRequest.status ? (
          <motion.div {...fadeUp(0.05)} className={`p-4 rounded-2xl border text-xs space-y-2 ${
            order.cancellationRequest.status === 'APPROVED'
              ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20 text-emerald-900 dark:text-emerald-200'
              : order.cancellationRequest.status === 'REJECTED'
              ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20 text-rose-900 dark:text-rose-200'
              : 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20 text-amber-900 dark:text-amber-200'
          }`}>
            <div className="flex items-start gap-3">
              <span className="h-9 w-9 rounded-xl bg-white dark:bg-slate-900 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-[18px] w-[18px] text-amber-600 dark:text-amber-400" />
              </span>
              <div className="min-w-0 flex-1">
                <span className="text-[13px] font-semibold block leading-snug">
                  {order.cancellationRequest.type === 'cancellation' ? 'Order Cancellation' : order.cancellationRequest.type === 'return' ? 'Order Return' : 'Refund'} Request: {order.cancellationRequest.status}
                </span>
                <span className="text-[11px] font-semibold opacity-75 block mt-0.5">
                  Requested on {new Date(order.cancellationRequest.requestedAt).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' })}
                </span>
              </div>
            </div>
            <p className="text-xs leading-relaxed opacity-90">
              Reason: "{order.cancellationRequest.reason}"
            </p>
            {order.cancellationRequest.adminNotes && (
              <p className="text-xs font-semibold pt-2 border-t border-black/5 dark:border-white/10">
                Update: {order.cancellationRequest.adminNotes}
              </p>
            )}
            {order.cancellationRequest.status === 'PENDING' && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300 font-medium leading-relaxed">
                Our customer care team is reviewing your request. For eligible orders, refunds are issued directly to your original payment method.
              </p>
            )}
          </motion.div>
        ) : !isCancelled ? (
          <motion.div {...fadeUp(0.05)} className={`${orderCardCls} p-3.5 flex items-center justify-between gap-3`}>
            <div className="flex items-center gap-3 min-w-0">
              <span className="h-9 w-9 rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300 flex items-center justify-center shrink-0">
                <RotateCcw className="h-[18px] w-[18px]" />
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium leading-snug">
                {isDelivered ? 'Need to return or request a refund for this order?' : 'Need to cancel this order?'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setCancelType(isDelivered ? 'return' : 'cancellation');
                setCancelReasonPreset('');
                setCancelReasonText('');
                setShowCancelModal(true);
              }}
              className={`${orderSecondaryBtnCls} shrink-0 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-500/30`}
            >
              {isDelivered ? 'Request Return / Refund' : 'Request Cancellation'}
            </button>
          </motion.div>
        ) : null}

        {/* Visual Fulfillment Timeline Card */}
        {!isCancelled && (
          <motion.section {...fadeUp(0.1)} className={`${orderCardCls} p-4 sm:p-5 space-y-4`}>
            <OrderSectionTitle
              icon={Truck}
              tone="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"
              title="Delivery Progress Timeline"
              hint="Logistics Tracking"
              right={onRefreshTracking && (
                <button
                  type="button"
                  onClick={() => onRefreshTracking(order._id)}
                  disabled={isRefreshingTracking}
                  className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                  title="Refresh live courier tracking status"
                >
                  <RefreshCw className={`h-3.5 w-3.5 text-primary dark:text-blue-300 ${isRefreshingTracking ? 'animate-spin' : ''}`} />
                  <span>{isRefreshingTracking ? 'Syncing...' : 'Live Sync'}</span>
                </button>
              )}
            />

            {/* Vertical Stepper */}
            <ol className="relative">
              {steps.map((step, idx) => {
                const isCompleted = currentStepIndex >= idx;
                const isCurrent = currentStepIndex === idx;
                const isLast = idx === steps.length - 1;
                const lineFilled = currentStepIndex > idx;

                return (
                  <li key={step.key} className="relative flex gap-3 pb-4 last:pb-0">
                    {!isLast && (
                      <span
                        aria-hidden
                        className={`absolute left-[15px] top-8 bottom-0 w-0.5 rounded-full ${
                          lineFilled ? 'bg-primary' : 'bg-slate-200 dark:bg-slate-800'
                        }`}
                      />
                    )}
                    <div className={`relative z-10 h-8 w-8 shrink-0 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 ${
                      isCurrent
                        ? 'bg-primary text-white ring-4 ring-blue-100 dark:ring-blue-500/20'
                        : isCompleted
                        ? 'bg-primary text-white'
                        : 'bg-white dark:bg-slate-900 text-slate-400 border-2 border-slate-200 dark:border-slate-700'
                    }`}>
                      {isCurrent && isLast ? (
                        <Check className="h-4 w-4 stroke-[3]" />
                      ) : isCurrent ? (
                        <span className="h-2.5 w-2.5 rounded-full bg-white animate-pulse" />
                      ) : isCompleted ? (
                        <Check className="h-4 w-4 stroke-[3]" />
                      ) : (
                        step.stepNum
                      )}
                    </div>
                    <div className="min-w-0 flex-1 pt-1">
                      <div className="flex items-center gap-2">
                        <span className={`text-sm leading-tight ${
                          isCurrent
                            ? 'font-semibold text-slate-900 dark:text-white'
                            : isCompleted
                            ? 'font-semibold text-slate-700 dark:text-slate-200'
                            : 'font-medium text-slate-400 dark:text-slate-500'
                        }`}>
                          {step.label}
                        </span>
                        {isCurrent && (
                          <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold bg-blue-50 text-primary dark:bg-blue-500/10 dark:text-blue-300">
                            {t('shopUi.current', 'Current')}
                          </span>
                        )}
                      </div>
                      {isCurrent && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">{statusMeta.desc}</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>

            {/* Courier & Tracking Details Box matching Arivu schema */}
            {order.trackingDetails?.trackingId ? (
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300 flex items-center justify-center shrink-0">
                    <Truck className="h-[18px] w-[18px]" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
                      Shipment & Tracking Information
                    </span>
                    <span className="text-[13px] font-semibold text-slate-900 dark:text-white block truncate">
                      {order.vendorId?.name || 'Arivu Foods'} Direct Dispatch
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-x-3 gap-y-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                  <div className="min-w-0">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold block">
                      Order Status:
                    </span>
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400 text-xs mt-0.5 block truncate">
                      {statusMeta.label}
                    </span>
                  </div>

                  <div className="min-w-0">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold block">
                      Logistics Provider:
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100 text-xs mt-0.5 block truncate">
                      {order.trackingDetails.courierName || 'Logistics Provider Assigned'}
                    </span>
                  </div>

                  <div className="col-span-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold block">
                      Tracking ID:
                    </span>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 text-[13px] break-all">
                        {order.trackingDetails.trackingId}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyTracking(order.trackingDetails.trackingId)}
                        className="h-8 w-8 shrink-0 flex items-center justify-center text-slate-400 hover:text-primary rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        title="Copy tracking ID"
                        aria-label="Copy tracking ID"
                      >
                        {copiedTrackingId ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>

                {order.trackingDetails.trackingUrl && (
                  <a
                    href={order.trackingDetails.trackingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-12 w-full rounded-2xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors active:scale-[0.99]"
                  >
                    <span>Track Shipment: [Track Order]</span>
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}

                {/* Tracking Note / Status Note entered by admin during fulfilment */}
                {(() => {
                  const latestTrackingNote = order.trackingDetails?.trackingNotes || (
                    order.orderTimeline && Array.isArray(order.orderTimeline)
                      ? [...order.orderTimeline].reverse().find((t: any) => t.comment && !t.comment.includes('Internal Note'))?.comment?.replace(/^Fulfilment updated to [^:]+:\s*/i, '').replace(/^Fulfilment updated to [^\.]+\.\s*/i, '')
                      : ''
                  );
                  if (!latestTrackingNote) return null;
                  return (
                    <div className="flex items-start gap-2.5">
                      <div className="h-9 w-9 rounded-xl bg-amber-50 dark:bg-amber-500/15 flex items-center justify-center shrink-0">
                        <MessageSquare className="h-[18px] w-[18px] text-amber-600 dark:text-amber-300" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
                          Fulfilment & Tracking Note
                        </span>
                        <p className="text-[13px] font-semibold text-slate-800 dark:text-slate-100 mt-0.5 leading-snug">
                          {latestTrackingNote}
                        </p>
                      </div>
                    </div>
                  );
                })()}
              </div>
            ) : null}

            {/* Customer-Facing Tracking Timeline & Updates Log */}
            {order.orderTimeline && order.orderTimeline.length > 0 && (() => {
              const publicTimeline = order.orderTimeline.filter((t: any) => t.status !== 'internal_note' && (!t.comment || !t.comment.includes('Internal Note')));
              if (publicTimeline.length === 0) return null;
              return (
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-primary dark:text-blue-300" />
                    <span className="text-[13px] font-semibold text-slate-800 dark:text-slate-200">
                      Tracking Updates & Dispatch History
                    </span>
                  </div>
                  <div className="relative ml-1.5 pl-5 space-y-3.5 before:absolute before:left-[4px] before:top-1.5 before:bottom-1.5 before:w-0.5 before:rounded-full before:bg-slate-200 dark:before:bg-slate-800">
                    {[...publicTimeline].reverse().map((item: any, idx: number) => {
                      const dateStr = item.timestamp ? new Date(item.timestamp).toLocaleString(activeLocale, {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      }) : '';
                      return (
                        <div key={item._id || idx} className="relative">
                          <span className={`absolute -left-5 top-1 h-2.5 w-2.5 rounded-full ring-4 ring-white dark:ring-slate-900 ${idx === 0 ? 'bg-primary' : 'bg-slate-300 dark:bg-slate-600'}`} />
                          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                            <span className={`text-[13px] font-semibold capitalize ${idx === 0 ? 'text-slate-900 dark:text-slate-100' : 'text-slate-700 dark:text-slate-300'}`}>
                              {item.status?.replace(/_/g, ' ')}
                            </span>
                            <span className="text-[11px] text-slate-400 font-medium">{dateStr}</span>
                          </div>
                          {item.comment && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                              {item.comment}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </motion.section>
        )}

        {isCancelled && (
          <motion.section {...fadeUp(0.1)} className={`${orderCardCls} p-4 sm:p-5 space-y-4`}>
            <OrderSectionTitle
              icon={AlertCircle}
              tone="bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"
              title={isFullyRefunded ? 'Order Cancelled & Fully Refunded' : 'Order Cancelled'}
              hint="Fulfilment Status"
            />

            <div className="text-xs space-y-1">
              <p className="font-semibold text-[13px] text-rose-900 dark:text-rose-200 leading-snug">
                {isFullyRefunded 
                  ? `This order was cancelled and a full refund of ${currencySymbol}${order.totalRefundedAmount || order.totalAmount} was processed.`
                  : 'This order was cancelled. Dispatch and shipping have been halted.'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Dispatch and shipping have been halted. All funds have been returned to your original payment method.
              </p>
            </div>

            {/* Tracking updates history log */}
            {order.orderTimeline && order.orderTimeline.length > 0 && (() => {
              const publicTimeline = order.orderTimeline.filter((t: any) => t.status !== 'internal_note' && (!t.comment || !t.comment.includes('Internal Note')));
              if (publicTimeline.length === 0) return null;
              return (
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-rose-500 dark:text-rose-400" />
                    <span className="text-[13px] font-semibold text-slate-800 dark:text-slate-200">
                      Tracking Updates & Dispatch History
                    </span>
                  </div>
                  <div className="relative ml-1.5 pl-5 space-y-3.5 before:absolute before:left-[4px] before:top-1.5 before:bottom-1.5 before:w-0.5 before:rounded-full before:bg-rose-100 dark:before:bg-rose-500/20">
                    {[...publicTimeline].reverse().map((item: any, idx: number) => {
                      const dateStr = item.timestamp ? new Date(item.timestamp).toLocaleString(activeLocale, {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      }) : '';
                      return (
                        <div key={idx} className="relative text-xs">
                          <span className={`absolute -left-5 top-1 h-2.5 w-2.5 rounded-full ring-4 ring-white dark:ring-slate-900 ${idx === 0 ? 'bg-rose-500' : 'bg-rose-200 dark:bg-rose-500/40'}`} />
                          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                            <span className="text-[13px] font-semibold text-slate-800 dark:text-slate-200 capitalize">
                              {item.status?.replace(/_/g, ' ')}
                            </span>
                            <span className="text-[11px] text-slate-400 font-medium">{dateStr}</span>
                          </div>
                          {item.comment && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                              {item.comment}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </motion.section>
        )}

        {/* Ordered Items Full Details Table / Cards */}
        <motion.section {...fadeUp(0.15)} className={`${orderCardCls} p-4 sm:p-5`}>
          <OrderSectionTitle
            icon={Package}
            tone="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"
            title="Supplies & Nutrition"
            hint={`Items (${order.products?.length || 0})`}
            right={onReorder && (
              <button
                type="button"
                onClick={() => onReorder(order.products)}
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                title="Buy Entire Order Again"
              >
                <RotateCcw className="h-3.5 w-3.5 text-primary dark:text-blue-300" />
                <span className="hidden min-[400px]:inline">Buy Entire Order Again</span>
                <span className="min-[400px]:hidden">{t('shopUi.buyAgain', 'Buy again')}</span>
              </button>
            )}
          />

          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {order.products?.map((p: any, idx: number) => {
              const pImage = p.productId?.image || p.image;
              const unitPrice = p.price || 0;
              const itemTotal = unitPrice * p.qty;

              return (
                <div key={idx} className="py-3 first:pt-1 last:pb-0 flex items-start gap-3">
                  <div className="h-16 w-16 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-800 flex items-center justify-center overflow-hidden shrink-0 p-1.5">
                    <ProductImage 
                      src={pImage} 
                      apiUrl={apiUrl} 
                      title={p.name} 
                      className="h-full w-full object-contain" 
                      textClassName="text-2xl" 
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-semibold text-slate-900 dark:text-slate-100 text-sm leading-snug line-clamp-2">
                        {p.name}
                      </h4>
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums shrink-0">
                        {currencySymbol}{itemTotal.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs">
                      {p.variantName && (
                        <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-full text-[11px] font-semibold">
                          Pack: {p.variantName}
                        </span>
                      )}
                      <span className="text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                        {currencySymbol}{unitPrice.toFixed(2)} × {p.qty}
                      </span>
                    </div>

                    {isDelivered && onRateOrder && (
                      <button
                        type="button"
                        onClick={() => onRateOrder(order._id)}
                        className="mt-2 h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                      >
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        <span>{hasRated ? 'Rated' : 'Rate'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </motion.section>

        {/* 2-Column Details: Shipping Destination & Payment Summary */}
        <div className="grid grid-cols-1 gap-4">

          {/* Delivery & Destination Address Card */}
          <motion.section {...fadeUp(0.2)} className={`${orderCardCls} p-4 sm:p-5 space-y-3`}>
            <OrderSectionTitle
              icon={MapPin}
              tone="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"
              title="Delivery Destination"
              hint="Shipping Details"
            />

            {order.shippingAddress ? (
              <div className="space-y-2.5 text-xs">
                {order.patientName && (
                  <div>
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">Recipient</span>
                    <p className="font-semibold text-slate-900 dark:text-slate-100 text-sm mt-0.5">
                      {order.patientName}
                    </p>
                    {order.patientPhone && (
                      <p className="text-slate-500 dark:text-slate-400 font-mono text-xs mt-0.5 flex items-center gap-1">
                        <Phone className="h-3 w-3" /> {order.patientPhone}
                      </p>
                    )}
                  </div>
                )}

                <div className={order.patientName ? 'pt-2.5 border-t border-slate-100 dark:border-slate-800' : ''}>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">Address</span>
                  <p className="text-[13px] text-slate-700 dark:text-slate-300 font-medium leading-relaxed mt-0.5">
                    {order.shippingAddress.line1}
                  </p>
                  <p className="text-[13px] text-slate-700 dark:text-slate-300 font-medium">
                    {order.shippingAddress.city ? `${order.shippingAddress.city}, ` : ''}
                    {order.shippingAddress.state} - <span className="font-mono font-semibold text-slate-900 dark:text-white">{order.shippingAddress.postalCode}</span>
                  </p>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px] font-semibold">
                    {order.shippingAddress.country || 'India'}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic">No delivery address recorded.</p>
            )}

            {/* Fulfillment Partner Note */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2.5">
              <span className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300 flex items-center justify-center shrink-0">
                <Leaf className="h-[18px] w-[18px]" />
              </span>
              <div className="min-w-0 flex-1">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block truncate">
                  Dispatched from {order.vendorId?.name || 'Arivu Foods'}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-medium leading-snug">
                  100% genuine clinical-grade wellness packaging
                </span>
              </div>
              <span className="hidden min-[400px]:inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 px-2 py-0.5 rounded-full shrink-0">
                <ShieldCheck className="h-3 w-3" />
                Verified Brand Partner
              </span>
            </div>
          </motion.section>

          {/* Payment & Price Summary Card */}
          <motion.section {...fadeUp(0.25)} className={`${orderCardCls} p-4 sm:p-5 space-y-4`}>
            <OrderSectionTitle
              icon={Receipt}
              tone="bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300"
              title="Payment Breakdown"
              hint="Billing Summary"
            />

            <div className="space-y-2.5 text-[13px]">
              <div className="flex justify-between text-slate-600 dark:text-slate-400 font-medium">
                <span>Items Subtotal</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                  {currencySymbol}{itemsSubtotal.toFixed(2)}
                </span>
              </div>

              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-medium">
                  <span>Coupon Discount</span>
                  <span className="font-semibold tabular-nums">
                    -{currencySymbol}{discountAmount.toFixed(2)}
                  </span>
                </div>
              )}

              <div className="flex justify-between text-slate-600 dark:text-slate-400 font-medium">
                <span>Shipping & Delivery</span>
                <span className={`font-semibold tabular-nums ${deliveryFee > 0 ? 'text-slate-800 dark:text-slate-200' : 'text-emerald-600 dark:text-emerald-400'}`}>
                  {deliveryFee > 0 ? `${currencySymbol}${deliveryFee.toFixed(2)}` : 'FREE'}
                </span>
              </div>

              <div className="flex justify-between text-slate-400 dark:text-slate-500 text-xs">
                <span>Estimated Taxes (GST Included)</span>
                <span>Included</span>
              </div>

              <div className="border-t border-slate-100 dark:border-slate-800" />

              <div className="flex justify-between items-end gap-3">
                <div>
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 block">
                    Total Amount Paid
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                    Paid via Razorpay / Online
                  </span>
                </div>
                <span className="text-xl font-semibold text-slate-900 dark:text-white tabular-nums leading-none">
                  {currencySymbol}{totalAmount.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Invoice Section Inside Card */}
            <div>
              {isDelivered ? (
                onDownloadInvoice && (
                  <button
                    type="button"
                    onClick={() => onDownloadInvoice(order._id, order.invoiceUrl)}
                    disabled={isDownloadingInvoice}
                    className="w-full h-12 rounded-2xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors active:scale-[0.99] cursor-pointer disabled:opacity-50"
                  >
                    {isDownloadingInvoice ? (
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                    ) : (
                      <Download className="h-4 w-4" />
                    )}
                    <span>Download Official Tax Invoice (PDF)</span>
                  </button>
                )
              ) : (
                <div className="p-3 bg-amber-50 dark:bg-amber-500/10 rounded-xl flex items-start gap-3 text-xs text-amber-800 dark:text-amber-300">
                  <span className="h-9 w-9 rounded-xl bg-white dark:bg-slate-900 flex items-center justify-center shrink-0">
                    <Clock className="h-[18px] w-[18px] text-amber-600 dark:text-amber-400" />
                  </span>
                  <div className="min-w-0">
                    <span className="text-[13px] font-semibold block">Tax Invoice upon Delivery</span>
                    <p className="text-xs text-amber-700/90 dark:text-amber-400/90 leading-relaxed mt-0.5">
                      Your official GST tax invoice will be generated and available for download right here once this shipment is marked Delivered.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </motion.section>

        </div>

      </div>

      {/* Customer Cancellation / Return / Refund Modal */}
      {showCancelModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-2xl sm:rounded-2xl w-full max-w-md shadow-xl overflow-hidden max-h-[92vh] overflow-y-auto pb-[env(safe-area-inset-bottom,0px)] animate-in fade-in slide-in-from-bottom-4 duration-200">
            <div className="sm:hidden flex justify-center pt-2.5">
              <span className="h-1.5 w-10 rounded-full bg-slate-200 dark:bg-slate-700" />
            </div>
            <div className="px-5 pt-4 pb-3 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="h-9 w-9 rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300 flex items-center justify-center shrink-0">
                  <AlertCircle className="h-[18px] w-[18px]" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white leading-tight">
                    {cancelType === 'cancellation' ? 'Request Order Cancellation' : cancelType === 'return' ? 'Request Return' : 'Request Refund'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5 truncate">Order #{order.vendorOrderId || order._id.slice(-8).toUpperCase()}</p>
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => setShowCancelModal(false)}
                aria-label={t('shopUi.close', 'Close')}
                className="h-9 w-9 shrink-0 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitCancelRequest} className="px-5 pb-5 pt-1 space-y-4 text-xs">
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                  Request Type
                </label>
                <div className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                  {(['cancellation', 'return', 'refund'] as const).map(type => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setCancelType(type)}
                      className={`h-9 px-2 rounded-lg text-xs font-semibold capitalize transition ${
                        cancelType === type
                          ? 'bg-white dark:bg-slate-900 text-primary dark:text-blue-300 shadow-sm'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                  Reason for Request
                </label>
                <select
                  value={cancelReasonPreset}
                  onChange={(e) => setCancelReasonPreset(e.target.value)}
                  className="w-full h-11 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 text-sm text-slate-900 dark:text-slate-100 font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-pointer"
                >
                  <option value="">-- Select a reason --</option>
                  <option value="Ordered by mistake">Ordered by mistake</option>
                  <option value="Need to change delivery address">Need to change delivery address</option>
                  <option value="Found alternative / cheaper product">Found alternative / cheaper product</option>
                  <option value="Expected delivery takes too long">Expected delivery takes too long</option>
                  <option value="Product arrived damaged or defective">Product arrived damaged or defective</option>
                  <option value="Incorrect item or quantity received">Incorrect item or quantity received</option>
                  <option value="Quality concerns or allergic sensitivity">Quality concerns or allergic sensitivity</option>
                  <option value="Other reason">Other reason</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                  Additional Details
                </label>
                <textarea
                  rows={3}
                  value={cancelReasonText}
                  onChange={(e) => setCancelReasonText(e.target.value)}
                  placeholder="Please provide any additional comments or context for our team..."
                  className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none"
                />
              </div>

              <div className="bg-blue-50 dark:bg-blue-500/10 p-3 rounded-xl text-xs text-slate-600 dark:text-slate-300 leading-relaxed flex gap-2">
                <ShieldCheck className="h-4 w-4 text-primary dark:text-blue-300 shrink-0 mt-0.5" />
                <span>Requests are reviewed by our fulfillment team. Where eligible, refunds are credited back through our payment gateway to your original payment method.</span>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCancelModal(false)}
                  className="flex-1 h-11 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-xl text-sm font-semibold transition"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={submittingCancel || (!cancelReasonPreset && !cancelReasonText.trim())}
                  className="flex-1 h-11 bg-primary hover:bg-primary-dark text-white rounded-xl text-sm font-semibold transition disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {submittingCancel && <span className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />}
                  {submittingCancel ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
