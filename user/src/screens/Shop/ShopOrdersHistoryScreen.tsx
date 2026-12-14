import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { 
  ArrowLeft, Package, Truck, Download, Calendar, Star, Beaker, FileText, 
  HelpCircle, ExternalLink, Copy, Check, ChevronRight, Clock, X, MapPin, ShoppingBag, Home, Building2
} from 'lucide-react';
import { motion } from 'framer-motion';
import { orderCardCls, orderSecondaryBtnCls } from '../../components/shop/orders/OrderUi';
import { ProductImage } from './ShopScreen';
import { downloadFile } from '../../utils/fileDownloader';
import { ShopOrderDetailView } from './ShopOrderDetailView';
import { apiFetch } from '../../utils/apiFetch';
import HealthBandPattern from '../../components/ui/HealthBandPattern';

interface ShopOrdersHistoryScreenProps {
  onBack?: () => void;
  onRateOrder?: (orderId: string) => void;
  initialOrderId?: string;
}

export const ShopOrdersHistoryScreen: React.FC<ShopOrdersHistoryScreenProps> = ({ onBack, onRateOrder, initialOrderId }) => {
  const { t, language } = useLanguage();

  const LOCALE_MAP: Record<string, string> = {
    en: 'en-US',
    ta: 'ta-IN',
    te: 'te-IN',
    kn: 'kn-IN',
    hi: 'hi-IN'
  };
  const activeLocale = LOCALE_MAP[language] || 'en-US';

  const { apiUrl, token, user } = useAuth();
  const { showToast } = useToast();
  const [orders, setOrders] = useState<any[]>([]);
  const [labBookings, setLabBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [userReviews, setUserReviews] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'products' | 'tests'>('products');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'delivered' | 'cancelled'>('all');

  // Selected Order for Full Dedicated Detail View
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);

  const [showSupportModal, setShowSupportModal] = useState(false);
  const [supportForm, setSupportForm] = useState({ name: '', email: '', question: '', relatedId: '', type: 'GENERAL' });
  const [submittingSupport, setSubmittingSupport] = useState(false);
  const [refreshingOrderId, setRefreshingOrderId] = useState<string | null>(null);
  const [downloadingShopInvoiceId, setDownloadingShopInvoiceId] = useState<string | null>(null);
  const [downloadingLabInvoiceId, setDownloadingLabInvoiceId] = useState<string | null>(null);
  const [downloadingLabReportId, setDownloadingLabReportId] = useState<string | null>(null);
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);

  useEffect(() => {
    (window as any).ordersSubViewActive = !!(selectedOrder || showSupportModal);
    const handleBack = (e: Event) => {
      if (showSupportModal) {
        e.preventDefault();
        if ('stopImmediatePropagation' in e) e.stopImmediatePropagation();
        setShowSupportModal(false);
        return;
      }
      if (selectedOrder) {
        e.preventDefault();
        if ('stopImmediatePropagation' in e) e.stopImmediatePropagation();
        setSelectedOrder(null);
        return;
      }
    };
    window.addEventListener('appBackButton', handleBack);
    return () => {
      (window as any).ordersSubViewActive = false;
      window.removeEventListener('appBackButton', handleBack);
    };
  }, [selectedOrder, showSupportModal]);

  const handleCopyOrderId = (e: React.MouseEvent, orderId: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(orderId);
    setCopiedOrderId(orderId);
    showToast(t('copiedToClipboard', 'Order ID copied to clipboard'), 'info');
    setTimeout(() => setCopiedOrderId(null), 2000);
  };

  const handleRefreshTracking = async (orderId: string) => {
    setRefreshingOrderId(orderId);
    try {
      const res = await apiFetch(`${apiUrl}/patient/orders/${orderId}/track`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setOrders(prev => prev.map(o => o._id === orderId ? {
          ...o,
          deliveryStatus: data.deliveryStatus,
          vendorOrderStatus: data.vendorOrderStatus,
          vendorStatusMessage: data.vendorStatusMessage,
          estimatedDeliveryDate: data.estimatedDeliveryDate,
          trackingDetails: data.trackingNumber ? {
            courierName: data.courierName,
            trackingId: data.trackingNumber,
            trackingUrl: data.trackingUrl
          } : o.trackingDetails,
          orderTimeline: data.orderTimeline || o.orderTimeline
        } : o));

        if (selectedOrder && selectedOrder._id === orderId) {
          setSelectedOrder((prev: any) => prev ? {
            ...prev,
            deliveryStatus: data.deliveryStatus,
            vendorOrderStatus: data.vendorOrderStatus,
            vendorStatusMessage: data.vendorStatusMessage,
            estimatedDeliveryDate: data.estimatedDeliveryDate,
            trackingDetails: data.trackingNumber ? {
              courierName: data.courierName,
              trackingId: data.trackingNumber,
              trackingUrl: data.trackingUrl
            } : prev.trackingDetails,
            orderTimeline: data.orderTimeline || prev.orderTimeline
          } : prev);
        }

        showToast('Live tracking status updated.', 'success');
      } else {
        showToast('Live tracking is being updated by courier partner.', 'info');
      }
    } catch (e) {
      console.error(e);
      showToast('Could not reach logistics tracking API.', 'error');
    } finally {
      setRefreshingOrderId(null);
    }
  };

  useEffect(() => {
    if (activeTab === 'products') {
      fetchOrders();
      fetchUserReviews();
    } else {
      fetchLabBookings();
    }
  }, [activeTab]);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await apiFetch(`${apiUrl}/patient/orders`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];
      setOrders(list);

      if (initialOrderId) {
        let found = list.find((o: any) => o._id === initialOrderId || o.vendorOrderId === initialOrderId);
        if (!found) {
          try {
            const singleRes = await apiFetch(`${apiUrl}/patient/orders/${initialOrderId}`, {
              headers: { 'Authorization': `Bearer ${token}` }
            });
            if (singleRes.ok) {
              const singleOrder = await singleRes.json();
              found = singleOrder;
              setOrders(prev => [singleOrder, ...prev.filter(o => o._id !== singleOrder._id)]);
            }
          } catch (err) {
            console.error('Error fetching single order by direct ID:', err);
          }
        }
        if (found) {
          setSelectedOrder(found);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialOrderId && orders.length > 0) {
      const found = orders.find((o: any) => o._id === initialOrderId || o.vendorOrderId === initialOrderId);
      if (found) {
        setSelectedOrder(found);
      }
    }
  }, [initialOrderId, orders]);

  const fetchLabBookings = async () => {
    setLoading(true);
    try {
      const res = await apiFetch(`${apiUrl}/labs/booking/history`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      setLabBookings(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchUserReviews = async () => {
    try {
      const res = await apiFetch(`${apiUrl}/patient/reviews`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setUserReviews(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case 'delivered':
        return {
          label: t('shop.statusDelivered', 'Delivered'),
          color: 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/40',
          dot: 'bg-emerald-500'
        };
      case 'shipped':
      case 'in_transit':
        return {
          label: t('shop.statusShipped', 'In Transit / Shipped'),
          color: 'bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-100 dark:border-blue-500/20',
          dot: 'bg-blue-500 animate-pulse'
        };
      case 'out_for_delivery':
      case 'out for delivery':
        return {
          label: 'Out for Delivery',
          color: 'bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-100 dark:border-blue-500/20',
          dot: 'bg-blue-500 animate-pulse'
        };
      case 'packed':
        return {
          label: t('shop.stepPacked', 'Packed & Ready'),
          color: 'bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-100 dark:border-blue-500/20',
          dot: 'bg-blue-500'
        };
      case 'accepted':
      case 'processing':
        return {
          label: t('shop.stepAccepted', 'Order Confirmed'),
          color: 'bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-100 dark:border-blue-500/20',
          dot: 'bg-blue-500'
        };
      case 'assigned':
        return {
          label: t('shop.stepPreparing', 'Preparing for Dispatch'),
          color: 'bg-amber-50 dark:bg-amber-950/20 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800/40',
          dot: 'bg-amber-500'
        };
      case 'cancelled':
        return {
          label: 'Cancelled',
          color: 'bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800/40',
          dot: 'bg-rose-500'
        };
      default:
        return {
          label: t('shop.stepOrderPlaced', 'Order Placed'),
          color: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
          dot: 'bg-slate-400'
        };
    }
  };

  const handleDownloadShopInvoice = async (orderId: string, invoiceUrl?: string) => {
    if (downloadingShopInvoiceId) return;
    setDownloadingShopInvoiceId(orderId);
    try {
      const url = invoiceUrl 
        ? (invoiceUrl.startsWith('http') ? invoiceUrl : `${apiUrl.replace(/\/api$/, '')}${invoiceUrl}`)
        : `${apiUrl}/shop/orders/${orderId}/invoice`;
      await downloadFile({
        url,
        filename: `Invoice-Order-${orderId.slice(-6).toUpperCase()}.pdf`,
        token
      });
      showToast('Tax invoice downloaded successfully.', 'success');
    } catch (err: any) {
      console.error('Error downloading shop invoice:', err);
      showToast(err.message || 'Failed to download invoice.', 'error');
    } finally {
      setDownloadingShopInvoiceId(null);
    }
  };

  const handleDownloadLabInvoice = async (bookingId: string) => {
    if (downloadingLabInvoiceId) return;
    setDownloadingLabInvoiceId(bookingId);
    try {
      const url = `${apiUrl}/labs/booking/${bookingId}/invoice`;
      await downloadFile({
        url,
        filename: `Invoice-Lab-${bookingId.slice(-6).toUpperCase()}.pdf`,
        token
      });
      showToast('Lab invoice downloaded successfully.', 'success');
    } catch (err: any) {
      console.error('Error downloading lab invoice:', err);
      showToast(err.message || 'Failed to download lab invoice.', 'error');
    } finally {
      setDownloadingLabInvoiceId(null);
    }
  };

  const handleDownloadReport = async (bookingId: string) => {
    if (downloadingLabReportId) return;
    setDownloadingLabReportId(bookingId);
    try {
      const res = await apiFetch(`${apiUrl}/labs/booking/${bookingId}/report`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (res.ok) {
        const report = await res.json();
        if (report && report.pdfUrl) {
          const downloadUrl = report.pdfUrl.startsWith('http') ? report.pdfUrl : `${apiUrl.replace(/\/api$/, '')}${report.pdfUrl}`;
          await downloadFile({
            url: downloadUrl,
            filename: `Lab-Report-${bookingId.slice(-6).toUpperCase()}.pdf`,
            token
          });
          showToast('Lab report downloaded successfully.', 'success');
        } else {
          showToast('Report file not found. It might be available for physical pickup.', 'error');
        }
      } else {
        const data = await res.json().catch(() => null);
        showToast(data?.message || data?.error || 'Failed to fetch report.', 'error');
      }
    } catch (e: any) {
      console.error('Error downloading lab report:', e);
      showToast(e.message || 'An error occurred while fetching the report.', 'error');
    } finally {
      setDownloadingLabReportId(null);
    }
  };

  const handleSupportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supportForm.name || !supportForm.email || !supportForm.question) {
      showToast('Please fill in all required fields.', 'error');
      return;
    }
    setSubmittingSupport(true);
    try {
      const res = await apiFetch(`${apiUrl}/support`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(supportForm)
      });
      if (res.ok) {
        showToast('Support ticket submitted successfully!', 'success');
        setShowSupportModal(false);
      } else {
        showToast('Failed to submit support ticket.', 'error');
      }
    } catch (e) {
      console.error(e);
      showToast('An error occurred while submitting support ticket.', 'error');
    } finally {
      setSubmittingSupport(false);
    }
  };

  const handleReorder = (products: any[]) => {
    try {
      const currentCart = JSON.parse(localStorage.getItem('mitoreboot_health_cart') || '[]');
      const newCart = [...currentCart];
      products.forEach((p: any) => {
        const pId = p.productId?._id || p.productId || p.name;
        const existingIdx = newCart.findIndex(x => x.item.id === pId && x.variantName === p.variantName);
        if (existingIdx > -1) {
          newCart[existingIdx].qty += p.qty;
        } else {
          newCart.push({
            item: {
              id: pId,
              name: p.name,
              price: p.price,
              image: p.productId?.image || p.image,
              category: p.productId?.category || 'Functional Nutrition',
              stock: 99
            },
            variantName: p.variantName,
            qty: p.qty
          });
        }
      });
      localStorage.setItem('mitoreboot_health_cart', JSON.stringify(newCart));
      showToast('Order items added to your basket!', 'success');
    } catch (err) {
      console.error(err);
    }
  };

  const renderSupportModal = () => {
    if (!showSupportModal) return null;
    const fieldCls = 'w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors';
    const labelCls = 'block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5';
    return (
      <div className="fixed inset-0 bg-slate-900/60 dark:bg-slate-950/80 z-50 flex items-end sm:items-center justify-center sm:p-4">
        <div className="bg-white dark:bg-slate-900 rounded-t-2xl sm:rounded-2xl w-full max-w-md shadow-xl overflow-hidden flex flex-col border border-slate-200 dark:border-slate-800 animate-in fade-in slide-in-from-bottom-4 duration-200 max-h-[92vh] overflow-y-auto pb-[env(safe-area-inset-bottom,0px)]">
          <div className="sm:hidden flex justify-center pt-2.5">
            <span className="h-1.5 w-10 rounded-full bg-slate-200 dark:bg-slate-700" />
          </div>
          <div className="px-5 pt-4 pb-3 flex justify-between items-start gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="h-9 w-9 rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300 flex items-center justify-center shrink-0">
                <HelpCircle className="h-[18px] w-[18px]" />
              </span>
              <div className="min-w-0">
                <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white leading-tight">Support & Helpdesk</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">We respond within 24 hours.</p>
              </div>
            </div>
            <button 
              onClick={() => setShowSupportModal(false)}
              aria-label={t('shopUi.close', 'Close')}
              className="h-9 w-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          
          <form onSubmit={handleSupportSubmit} className="px-5 pb-5 pt-1 space-y-4">
            <div>
              <label className={labelCls}>Your Name</label>
              <input 
                type="text" 
                required
                placeholder="Enter full name"
                value={supportForm.name}
                onChange={(e) => setSupportForm(prev => ({ ...prev, name: e.target.value }))}
                className={fieldCls}
              />
            </div>

            <div>
              <label className={labelCls}>Your Email</label>
              <input 
                type="email" 
                required
                placeholder="name@example.com"
                value={supportForm.email}
                onChange={(e) => setSupportForm(prev => ({ ...prev, email: e.target.value }))}
                className={fieldCls}
              />
            </div>

            <div>
              <label className={labelCls}>How can we assist you?</label>
              <textarea 
                required
                rows={3}
                placeholder="Tell us what you need help with regarding this order..."
                value={supportForm.question}
                onChange={(e) => setSupportForm(prev => ({ ...prev, question: e.target.value }))}
                className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={submittingSupport}
              className="w-full h-12 rounded-2xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold transition-colors active:scale-[0.99] cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {submittingSupport && <span className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />}
              {submittingSupport ? 'Submitting Ticket...' : 'Submit Support Request'}
            </button>
          </form>
        </div>
      </div>
    );
  };

  // If user selected an order, render the dedicated Order Detailed View page
  if (selectedOrder) {
    return (
      <>
        <ShopOrderDetailView
          order={selectedOrder}
          onBack={() => setSelectedOrder(null)}
          onRateOrder={onRateOrder}
          onReorder={handleReorder}
          onRefreshTracking={handleRefreshTracking}
          isRefreshingTracking={refreshingOrderId === selectedOrder._id}
          onDownloadInvoice={handleDownloadShopInvoice}
          isDownloadingInvoice={downloadingShopInvoiceId === selectedOrder._id}
          onOpenSupport={(orderId) => {
            const displayId = selectedOrder.vendorOrderId || orderId.slice(-6).toUpperCase();
            setSupportForm({ 
              name: user?.name || '', 
              email: user?.email || '', 
              question: `Hi, I need assistance regarding Order #${displayId}. `, 
              relatedId: orderId, 
              type: 'PRODUCT' 
            });
            setShowSupportModal(true);
          }}
          hasRated={userReviews.some(r => r.orderId === selectedOrder._id)}
        />
        {renderSupportModal()}
      </>
    );
  }

  // Filter orders based on statusFilter
  const filteredOrders = orders.filter(o => {
    if (statusFilter === 'all') return true;
    if (statusFilter === 'delivered') return o.deliveryStatus === 'delivered';
    if (statusFilter === 'cancelled') return o.deliveryStatus === 'cancelled';
    if (statusFilter === 'active') return o.deliveryStatus !== 'delivered' && o.deliveryStatus !== 'cancelled';
    return true;
  });

  return (
    <div className="shop-screen-container pb-28 bg-slate-50 dark:bg-slate-950 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100 transition-colors duration-300">
      
      {/* Sticky Header */}
      <div 
        className="sticky top-0 z-30 bg-white/95 dark:bg-slate-950/95 border-b border-slate-200/70 dark:border-slate-800 text-slate-900 dark:text-white px-4 py-2.5"
      >
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          {onBack && (
            <button 
              onClick={onBack} 
              aria-label={t('shopUi.back', 'Back')}
              className="h-10 w-10 shrink-0 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 flex items-center justify-center transition-colors cursor-pointer active:scale-95"
            >
              <ArrowLeft className="h-[18px] w-[18px]" />
            </button>
          )}
          <div className="min-w-0 flex-1">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block leading-none">
              {t('shop.storeTitle', 'MitoReboot Store')}
            </span>
            <h2 className="text-[17px] font-semibold text-slate-900 dark:text-white leading-tight mt-0.5 truncate">
              {t('shop.myOrdersHistory', 'Order History')}
            </h2>
          </div>
          <span className="h-9 w-9 shrink-0 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-primary dark:text-blue-300 flex items-center justify-center">
            <ShoppingBag className="h-[18px] w-[18px]" />
          </span>
        </div>
      </div>

      <div className="pt-3 px-4 max-w-2xl mx-auto space-y-4">

        {/* My Orders band (soft band under the white header) */}
        <section className="relative overflow-hidden bg-blue-50 dark:bg-slate-900 text-slate-900 dark:text-white -mx-4 -mt-3 px-5 pt-3 pb-14 rounded-b-[20px] border-b border-blue-100 dark:border-slate-800">
          <HealthBandPattern className="!text-primary dark:!text-blue-400" />
          <div className="relative flex items-center gap-3">
            <span className="h-11 w-11 rounded-2xl bg-primary text-white flex items-center justify-center shrink-0">
              <ShoppingBag className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="text-xl font-bold text-slate-900 dark:text-white leading-tight truncate">{t('shopUi.myOrders', 'My Orders')}</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">{t('shop.storeTitle', 'MitoReboot Store')}</p>
            </div>
          </div>
        </section>

        {/* Order counts card overlapping the band */}
        <section className="relative z-10 !-mt-10 rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.18)] p-3 grid grid-cols-3 gap-2">
            {[
              { key: 'all', label: t('shopUi.filterAll', 'All'), value: orders.length },
              { key: 'active', label: t('shopUi.filterActive', 'In progress'), value: orders.filter(o => o.deliveryStatus !== 'delivered' && o.deliveryStatus !== 'cancelled').length },
              { key: 'delivered', label: t('shopUi.filterDelivered', 'Delivered'), value: orders.filter(o => o.deliveryStatus === 'delivered').length },
            ].map(stat => (
              <div
                key={stat.key}
                className={`rounded-2xl px-2 py-2.5 text-center min-w-0 ${
                  stat.key === 'delivered'
                    ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : stat.key === 'active'
                      ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      : 'bg-blue-50 dark:bg-blue-500/15 text-primary dark:text-blue-300'
                }`}
              >
                <p className="text-lg font-semibold tabular-nums leading-tight">{stat.value}</p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate mt-0.5">{stat.label}</p>
              </div>
            ))}
        </section>

        {/* Tab Switcher: Products vs Lab Tests */}
        <div className="grid grid-cols-2 gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
          {([
            { id: 'products' as const, icon: Package, label: t('shop.productsTab', 'Product Orders'), count: orders.length },
            { id: 'tests' as const, icon: Beaker, label: t('shop.testsTab', 'Lab Tests'), count: labBookings.length },
          ]).map(tab => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`relative h-10 rounded-lg text-[13px] font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer ${
                  isActive
                    ? 'text-slate-900 dark:text-white'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="ordersTabPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-lg bg-white dark:bg-slate-900 shadow-sm"
                  />
                )}
                <span className="relative flex items-center gap-2 min-w-0">
                  <tab.icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-primary dark:text-blue-300' : ''}`} />
                  <span className="truncate">{tab.label}</span>
                  <span className={`min-w-[22px] h-5 px-1.5 rounded-full text-[11px] font-semibold flex items-center justify-center tabular-nums ${
                    isActive ? 'bg-blue-50 text-primary dark:bg-blue-500/10 dark:text-blue-300' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }`}>
                    {tab.count}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Sub-filter chips for Products */}
        {activeTab === 'products' && orders.length > 0 && (
          <div className="-mx-4 px-4 flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {[
              { id: 'all', label: t('shopUi.filterAll', 'All'), count: orders.length },
              { id: 'active', label: t('shopUi.filterActive', 'In progress'), count: orders.filter(o => o.deliveryStatus !== 'delivered' && o.deliveryStatus !== 'cancelled').length },
              { id: 'delivered', label: t('shopUi.filterDelivered', 'Delivered'), count: orders.filter(o => o.deliveryStatus === 'delivered').length },
              { id: 'cancelled', label: t('shopUi.filterCancelled', 'Cancelled'), count: orders.filter(o => o.deliveryStatus === 'cancelled').length },
            ].map(f => (
              <button
                key={f.id}
                onClick={() => setStatusFilter(f.id as any)}
                className={`h-9 pl-3.5 pr-2 rounded-full text-xs font-semibold transition-all duration-200 whitespace-nowrap cursor-pointer flex items-center gap-1.5 shrink-0 border ${
                  statusFilter === f.id
                    ? 'bg-primary text-white border-primary'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <span>{f.label}</span>
                <span className={`min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-semibold flex items-center justify-center tabular-nums ${
                  statusFilter === f.id
                    ? 'bg-white/20'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}>
                  {f.count}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Loading State */}
        {loading ? (
          <div className="space-y-3" aria-busy="true">
            <p className="sr-only">{t('shop.loadingHistory', 'Loading order history...')}</p>
            {[0, 1, 2].map(i => (
              <div key={i} className={`${orderCardCls} p-4 animate-pulse`}>
                <div className="flex items-center gap-3">
                  <div className="h-14 w-14 rounded-xl bg-slate-100 dark:bg-slate-800" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 w-2/5 rounded-full bg-slate-100 dark:bg-slate-800" />
                    <div className="h-3 w-3/5 rounded-full bg-slate-100 dark:bg-slate-800" />
                  </div>
                  <div className="h-5 w-16 rounded-full bg-slate-100 dark:bg-slate-800" />
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-between">
                  <div className="h-5 w-20 rounded-full bg-slate-100 dark:bg-slate-800" />
                  <div className="h-8 w-24 rounded-xl bg-slate-100 dark:bg-slate-800" />
                </div>
              </div>
            ))}
          </div>
        ) : activeTab === 'products' ? (
          filteredOrders.length === 0 ? (
            <div className={`${orderCardCls} px-6 py-12 text-center`}>
              <div className="mx-auto h-14 w-14 rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300 flex items-center justify-center">
                <Package className="h-7 w-7" />
              </div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white mt-4">
                {statusFilter === 'all' ? t('shop.noOrdersYet', 'No orders placed yet') : 'No orders in this status'}
              </h3>
              <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1.5 max-w-xs mx-auto leading-relaxed">
                {t('shop.firstOrderHelp', 'Browse our medical store for certified supplements, diagnostic tests, and health kits.')}
              </p>
              {onBack && statusFilter === 'all' && (
                <button
                  onClick={onBack}
                  className="mt-5 h-11 px-5 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold transition-colors active:scale-[0.98] inline-flex items-center gap-2 cursor-pointer"
                >
                  <ShoppingBag className="h-4 w-4" />
                  Explore Store
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredOrders.map((order, orderIdx) => {
                const currencySymbol = '₹';
                const hasRated = userReviews.some(r => r.orderId === order._id);
                const isDelivered = order.deliveryStatus === 'delivered';
                const isFullyRefunded = (order.totalRefundedAmount || 0) >= order.totalAmount && order.totalAmount > 0;
                const statusMeta = (order.deliveryStatus === 'cancelled' || (isFullyRefunded && !isDelivered))
                  ? {
                      label: isFullyRefunded ? 'Cancelled & Refunded' : 'Cancelled',
                      color: 'bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800/40',
                      dot: 'bg-rose-500'
                    }
                  : getStatusBadge(order.deliveryStatus);
                const formattedDate = new Date(order.createdAt || order.updatedAt || Date.now()).toLocaleDateString(activeLocale, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric'
                });
                // Display-only helpers
                const itemCount = (order.products || []).reduce((sum: number, p: any) => sum + (Number(p.qty) || 0), 0);
                const productNames = (order.products || []).map((p: any) => p.name).filter(Boolean).join(', ');

                return (
                  <motion.div 
                    key={order._id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: Math.min(orderIdx, 6) * 0.04 }}
                    onClick={() => setSelectedOrder(order)}
                    className={`${orderCardCls} p-4 cursor-pointer group transition-all hover:border-slate-300 dark:hover:border-slate-700 active:scale-[0.995]`}
                  >
                    {/* Top Row: thumbnails, order id, date, status */}
                    <div className="flex items-start gap-3">
                      {/* Product thumbnail collage (up to 4) */}
                      <div className="relative h-16 w-16 shrink-0 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-800 overflow-hidden">
                        <div className={`h-full w-full grid gap-0.5 p-1 ${(order.products?.length || 0) > 1 ? 'grid-cols-2 grid-rows-2' : 'grid-cols-1'}`}>
                          {order.products?.slice(0, 4).map((p: any, pIdx: number) => (
                            <div
                              key={pIdx}
                              className="rounded-md bg-white dark:bg-slate-900 flex items-center justify-center overflow-hidden min-h-0 min-w-0"
                              title={`${p.name} · Qty: ${p.qty}${p.variantName ? ` • ${p.variantName}` : ''}`}
                            >
                              <ProductImage 
                                src={p.productId?.image || p.image} 
                                apiUrl={apiUrl} 
                                title={p.name} 
                                className="h-full w-full object-contain" 
                                textClassName={(order.products?.length || 0) > 1 ? 'text-[11px]' : 'text-lg'} 
                              />
                            </div>
                          ))}
                        </div>

                        {order.products && order.products.length > 4 && (
                          <span className="absolute bottom-0.5 right-0.5 h-5 min-w-[20px] px-1 rounded-full bg-slate-900 dark:bg-white text-[11px] font-semibold text-white dark:text-slate-900 flex items-center justify-center">
                            +{order.products.length - 4}
                          </span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1 min-w-0">
                            <span className="text-[15px] font-semibold text-slate-900 dark:text-white truncate tabular-nums">
                              #{order.vendorOrderId || order._id.slice(-8).toUpperCase()}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => handleCopyOrderId(e, order.vendorOrderId || order._id)}
                              className="h-7 w-7 shrink-0 flex items-center justify-center text-slate-400 hover:text-primary rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              title="Copy Order ID"
                              aria-label="Copy Order ID"
                            >
                              {copiedOrderId === (order.vendorOrderId || order._id) ? (
                                <Check className="h-3.5 w-3.5 text-emerald-500" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                          <ChevronRight className="h-5 w-5 text-slate-300 dark:text-slate-600 shrink-0 mt-0.5 group-hover:translate-x-0.5 transition-transform" />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 mt-0.5">
                          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                            Ordered on {formattedDate}
                          </span>
                          <span className="text-slate-300 dark:text-slate-600 text-xs">•</span>
                          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                            {t('shopUi.itemsCount', { count: itemCount }, '{{count}} items')}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                          {/* Status Badge */}
                          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusMeta.color}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dot}`} />
                            <span>{statusMeta.label}</span>
                          </span>

                          {/* Payment Pill */}
                          {isFullyRefunded ? (
                            <span className="inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700">
                              Refunded
                            </span>
                          ) : (order.totalRefundedAmount || 0) > 0 ? (
                            <span className="inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700">
                              Partial Refund
                            </span>
                          ) : (
                            <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                              order.status === 'completed'
                                ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/20'
                                : 'bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-500/20'
                            }`}>
                              {order.status === 'completed' ? '✓ Paid Online' : 'Payment Pending'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Product names + recipient */}
                    {(productNames || order.shippingAddress || order.vendorOrderId) && (
                      <div className="mt-3 space-y-1">
                        {productNames && (
                          <p className="text-[13px] font-medium text-slate-700 dark:text-slate-200 leading-snug line-clamp-2">
                            {productNames}
                          </p>
                        )}
                        {/* Recipient Snippet */}
                        {order.shippingAddress && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 min-w-0">
                            <MapPin className="h-3 w-3 shrink-0" />
                            <span className="truncate">
                              Deliver to <span className="font-semibold text-slate-600 dark:text-slate-300">{order.patientName || 'Recipient'} ({order.shippingAddress.postalCode})</span>
                            </span>
                          </p>
                        )}
                        {order.vendorOrderId && (
                          <p className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
                            Ref: #{order._id.slice(-6).toUpperCase()}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Bottom Row: Total Amount & Actions */}
                    <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                          {t('shopUi.orderTotal', 'Order total')}
                        </span>
                        <span className="text-base font-semibold text-slate-900 dark:text-white leading-tight tabular-nums">
                          {currencySymbol}{order.totalAmount.toFixed(2)}
                        </span>
                      </div>

                      {/* Primary View Order Details Button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedOrder(order);
                        }}
                        className="h-11 px-4 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer active:scale-[0.98] shrink-0"
                      >
                        <span>{t('shopUi.viewDetails', 'View details')}</span>
                        <ChevronRight className="h-3.5 w-3.5 stroke-[2.5]" />
                      </button>
                    </div>

                    {/* Secondary actions */}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                        {/* Rate Products Button (Delivered Only) */}
                        {isDelivered && !hasRated && onRateOrder && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRateOrder(order._id);
                            }}
                            className={orderSecondaryBtnCls}
                          >
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                            <span>Rate Products</span>
                          </button>
                        )}

                        {/* INVOICE PDF: STRICTLY ONLY SHOWN WHEN ORDER IS DELIVERED */}
                        {isDelivered && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDownloadShopInvoice(order._id, order.invoiceUrl);
                            }}
                            disabled={downloadingShopInvoiceId === order._id}
                            className={orderSecondaryBtnCls}
                            title="Download official tax invoice"
                          >
                            {downloadingShopInvoiceId === order._id ? (
                              <div className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-primary border-t-transparent" />
                            ) : (
                              <Download className="h-3.5 w-3.5 text-primary dark:text-blue-300" />
                            )}
                            <span>{downloadingShopInvoiceId === order._id ? 'Generating...' : 'Invoice PDF'}</span>
                          </button>
                        )}

                        {/* Track external link if available */}
                        {order.trackingDetails?.trackingUrl && (
                          <a
                            href={order.trackingDetails.trackingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-primary dark:text-blue-300 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                          >
                            <Truck className="h-3.5 w-3.5" />
                            <span>Track Package</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSupportForm({ name: '', email: '', question: '', relatedId: order._id, type: 'PRODUCT' });
                            setShowSupportModal(true);
                          }}
                          className={`${orderSecondaryBtnCls} text-slate-500 dark:text-slate-400`}
                        >
                          <HelpCircle className="h-3.5 w-3.5" />
                          <span>Help</span>
                        </button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )
        ) : (
          /* Lab Test Bookings */
          labBookings.length === 0 ? (
            <div className={`${orderCardCls} px-6 py-12 text-center`}>
              <div className="mx-auto h-14 w-14 rounded-2xl bg-cyan-50 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-300 flex items-center justify-center">
                <Beaker className="h-7 w-7" />
              </div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white mt-4">{t('shop.noTestHistory', 'No test history')}</h3>
              <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1.5">{t('shop.bookTestHelp', 'Book a lab test to see your history here.')}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {labBookings.map((booking: any) => {
                const reportReady = booking.status === 'REPORT_READY' || booking.status === 'COMPLETED';
                return (
                  <div key={booking._id} className={`${orderCardCls} p-4`}>
                    <div className="flex items-start gap-3">
                      <span className="h-9 w-9 rounded-xl bg-cyan-50 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-300 flex items-center justify-center shrink-0">
                        <Beaker className="h-[18px] w-[18px]" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-semibold text-slate-900 dark:text-white text-[15px] leading-snug line-clamp-2">
                            {booking.labTestId?.cancerScreeningTestId?.name || booking.labTestId?.name || 'Diagnostic Health Test'}
                          </h4>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-1">
                          <span className="text-[11px] text-slate-400 dark:text-slate-500 font-semibold">{t('shop.bookingId', 'Booking ID')}</span>
                          <span className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-300">#{booking._id.slice(-8).toUpperCase()}</span>
                        </div>
                        <span className={`inline-flex items-center gap-1.5 mt-2 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                          reportReady ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/20' : 'bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-500/20'
                        }`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${reportReady ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                          {t('common.status', 'Status')}: {booking.status === 'COMPLETED' ? 'Completed' : booking.status === 'CONFIRMED' ? 'Confirmed' : booking.status.replace('_', ' ')}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-2">
                      <div className="min-w-0">
                        <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 flex items-center gap-1">
                          <Calendar className="h-3 w-3" /> {booking.preferredTime}
                        </span>
                        <span className="text-[13px] font-semibold text-slate-700 dark:text-slate-200 block mt-0.5 truncate">
                          {new Date(booking.preferredDate).toLocaleDateString(activeLocale, { year: 'numeric', month: 'short', day: 'numeric' })}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 flex items-center gap-1">
                          {booking.collectionType === 'HOME' ? <Home className="h-3 w-3" /> : <Building2 className="h-3 w-3" />} Collection
                        </span>
                        <span className="text-[13px] font-semibold text-slate-700 dark:text-slate-200 block mt-0.5 truncate">
                          {booking.collectionType === 'HOME' ? 'Home Collection' : 'Lab Visit'}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                      <div>
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">Total Paid</span>
                        <span className="text-base font-semibold text-slate-900 dark:text-white leading-tight tabular-nums">₹{booking.totalAmount.toFixed(2)}</span>
                      </div>
                      {reportReady ? (
                        <button 
                          onClick={() => handleDownloadReport(booking._id)}
                          disabled={downloadingLabReportId === booking._id}
                          className="h-11 px-4 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer active:scale-[0.98]"
                        >
                          {downloadingLabReportId === booking._id ? (
                            <span className="h-3.5 w-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                          ) : (
                            <FileText className="h-3.5 w-3.5" />
                          )}
                          <span>Download Report</span>
                        </button>
                      ) : (
                        <span className="h-8 px-3 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5" /> Awaiting Report
                        </span>
                      )}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button 
                        onClick={() => {
                          setSupportForm({ name: '', email: '', question: '', relatedId: booking._id, type: 'LAB_TEST' });
                          setShowSupportModal(true);
                        }}
                        className={orderSecondaryBtnCls}
                      >
                        <HelpCircle className="h-3.5 w-3.5 text-slate-500" /> Need Help?
                      </button>

                      {/* Lab invoice */}
                      <button
                        onClick={() => handleDownloadLabInvoice(booking._id)}
                        disabled={downloadingLabInvoiceId === booking._id}
                        className={orderSecondaryBtnCls}
                      >
                        {downloadingLabInvoiceId === booking._id ? (
                          <div className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-primary border-t-transparent" />
                        ) : (
                          <FileText className="h-3.5 w-3.5 text-primary dark:text-blue-300" />
                        )}
                        <span>Invoice</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        )}

      </div>

      {/* Support Ticket Modal */}
      {renderSupportModal()}

    </div>
  );
};
