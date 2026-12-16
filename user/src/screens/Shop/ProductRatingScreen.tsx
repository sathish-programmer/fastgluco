import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { Star, X, CheckCircle, ArrowLeft, Package, Send, Loader2 } from 'lucide-react';
import { ProductImage } from '../../screens/Shop/ShopScreen';
import { apiFetch } from '../../utils/apiFetch';
import HealthBandPattern from '../../components/ui/HealthBandPattern';

interface ProductRatingScreenProps {
  orderId: string;
  onBack: () => void;
  onComplete?: () => void;
}

// ── Presentational helpers (display only) ─────────────────────────────
const cardCls = 'bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm';
const STAR_LABELS: Record<number, [string, string]> = {
  1: ['shopUi.ratingPoor', 'Poor'],
  2: ['shopUi.ratingFair', 'Fair'],
  3: ['shopUi.ratingGood', 'Good'],
  4: ['shopUi.ratingVeryGood', 'Very good'],
  5: ['shopUi.ratingExcellent', 'Excellent'],
};

const LOCALE_MAP: Record<string, string> = {
  en: 'en-US',
  ta: 'ta-IN',
  te: 'te-IN',
  kn: 'kn-IN',
  hi: 'hi-IN'
};

export const ProductRatingScreen: React.FC<ProductRatingScreenProps> = ({ orderId, onBack, onComplete }) => {
  const { token, apiUrl } = useAuth();
  const { t, language } = useLanguage();
  const activeLocale = LOCALE_MAP[language] || 'en-US';
  const { showToast } = useToast();
  
  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState<any | null>(null);
  
  // Rating states per product index/ID
  // Key: productId, Value: { rating: number, comment: string, submitted: boolean }
  const [reviewsState, setReviewsState] = useState<{ [key: string]: { rating: number, comment: string, submitting: boolean, submitted: boolean } }>({});

  useEffect(() => {
    const fetchOrderDetails = async () => {
      try {
        const res = await apiFetch(`${apiUrl}/patient/orders`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const allOrders = await res.json();
          const targetOrder = allOrders.find((o: any) => o._id === orderId);
          if (targetOrder) {
            setOrder(targetOrder);
            
            // Initialize rating states
            const initial: any = {};
            targetOrder.products.forEach((p: any) => {
              const pId = (p.productId && typeof p.productId === 'object' ? p.productId._id : p.productId) || p._id || p.name;
              initial[pId] = { rating: 5, comment: '', submitting: false, submitted: false };
            });
            setReviewsState(initial);
          } else {
            showToast('Order details could not be found.', 'error');
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchOrderDetails();
  }, [orderId, apiUrl, token]);

  const handleSubmitRating = async (productId: string) => {
    const state = reviewsState[productId];
    if (!state || state.submitting || state.submitted) return;

    // Update submitting state
    setReviewsState(prev => ({
      ...prev,
      [productId]: { ...prev[productId], submitting: true }
    }));

    try {
      const res = await apiFetch(`${apiUrl}/shop/reviews`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          orderId,
          productId,
          rating: state.rating,
          comment: state.comment
        })
      });

      if (res.ok) {
        showToast(t('shop.reviewSubmitted', 'Review submitted successfully!'), 'success');
        setReviewsState(prev => ({
          ...prev,
          [productId]: { ...prev[productId], submitting: false, submitted: true }
        }));
        onComplete?.();
      } else {
        const errData = await res.json();
        showToast(errData.message || t('common.error', 'Failed to submit review.'), 'error');
        setReviewsState(prev => ({
          ...prev,
          [productId]: { ...prev[productId], submitting: false }
        }));
      }
    } catch (err) {
      console.error(err);
      showToast(t('common.error', 'Error connecting to review server.'), 'error');
      setReviewsState(prev => ({
        ...prev,
        [productId]: { ...prev[productId], submitting: false }
      }));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50 dark:bg-slate-950">
        <div className="animate-spin h-8 w-8 border-[3px] border-primary dark:border-blue-400 border-t-transparent dark:border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 px-4 pt-16 pb-28">
        <div className={`${cardCls} max-w-md mx-auto px-6 py-10 text-center`}>
          <span className="mx-auto h-16 w-16 rounded-2xl bg-rose-50 text-rose-500 dark:bg-rose-500/10 dark:text-rose-300 flex items-center justify-center">
            <X className="h-8 w-8" />
          </span>
          <h3 className="mt-4 font-semibold text-slate-900 dark:text-white text-sm">{t('shop.invalidReviewSession', 'Invalid Review Session')}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
            {t('shop.orderNotFoundForReview', 'We could not locate this order or it is not eligible for product feedback.')}
          </p>
          <button
            onClick={onBack}
            className="mt-6 w-full h-12 rounded-2xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold active:scale-[0.99] transition cursor-pointer"
          >
            {t('shop.returnToDashboard', 'Return to Dashboard')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="shop-screen-container min-h-screen bg-slate-50 dark:bg-slate-950 font-sans antialiased text-slate-800 dark:text-slate-100 animate-in fade-in duration-300">
      
      {/* Sticky Header */}
      <div className="sticky top-0 z-30 bg-white/95 dark:bg-slate-950/95 border-b border-slate-200/70 dark:border-slate-800 text-slate-900 dark:text-white">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center gap-2.5">
          <button 
            onClick={onBack}
            aria-label={t('common.back', 'Back')}
            className="h-9 w-9 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 flex items-center justify-center active:scale-95 transition cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 leading-none truncate">
              {t('shop.storeTitle', 'MitoReboot Store')}
            </p>
            <h1 className="text-sm font-semibold text-slate-900 dark:text-white leading-tight mt-1 truncate">
              {t('shop.rateYourProducts', 'Rate Your Products')}
            </h1>
          </div>
          <span className="rounded-full px-2.5 py-1 text-[11px] font-semibold bg-blue-50 dark:bg-blue-500/15 text-primary dark:text-blue-300 shrink-0">
            {t('shop.feedbackBadge', 'Feedback')}
          </span>
        </div>
      </div>

      <div className="pb-28 pt-3 px-4 max-w-2xl mx-auto space-y-3">

      {/* Order header band (soft band under the white header) */}
      <section className="relative overflow-hidden bg-blue-50 dark:bg-slate-900 text-slate-900 dark:text-white -mx-4 -mt-3 px-4 pt-3 pb-14 rounded-b-[20px] border-b border-blue-100 dark:border-slate-800">
        <HealthBandPattern icon={Star} className="!text-primary dark:!text-blue-400" />
        <div className="relative flex items-start gap-2.5">
          <span className="h-10 w-11 rounded-2xl flex items-center justify-center shrink-0 bg-primary text-white">
            <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white leading-tight">
              {t('shop.rateYourProducts', 'Rate Your Products')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-snug">
              {t('shop.deliveredOrderFeedback', 'Rate your delivered items to help us improve clinical product recommendations.')}
            </p>
          </div>
        </div>
      </section>

      {/* Order id / delivered date card overlapping the band */}
      <div className="relative z-10 !-mt-10 rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.18)] px-4 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <span className="h-7 w-7 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <Package className="h-3.5 w-3.5" />
            </span>
            {t('shop.orderId', 'Order ID:')} <span className="font-mono">#{order.vendorOrderId || order._id.slice(-8).toUpperCase()}</span>
          </span>
          <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
            <CheckCircle className="h-3 w-3" />
            {(() => {
              const dateStr = new Date(order.deliveryDate || order.updatedAt).toLocaleDateString(activeLocale);
              return t('shop.deliveredDate', { date: dateStr }, `Delivered on ${dateStr}`);
            })()}
          </span>
      </div>

      {/* Products list */}
      <div className="space-y-4">
        {order.products.map((p: any, idx: number) => {
          const pId = (p.productId && typeof p.productId === 'object' ? p.productId._id : p.productId) || p._id || p.name || `product_${idx}`;
          const pImage = (p.productId && typeof p.productId === 'object' ? p.productId.image : null) || p.image;
          const state = reviewsState[pId] || { rating: 5, comment: '', submitting: false, submitted: false };

          return (
            <section key={pId} className={`${cardCls} p-4 space-y-3`}>
              <div className="flex items-center gap-2.5">
                <div className="h-16 w-16 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-800 flex items-center justify-center overflow-hidden shrink-0 p-1.5">
                  <ProductImage src={pImage || '💊'} apiUrl={apiUrl} className="h-full w-full object-contain" textClassName="text-2xl" />
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2">{p.name}</h4>
                  {p.variantName && (
                    <span className="inline-block mt-1 rounded-full px-2 py-0.5 text-[11px] font-semibold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {t('shopUi.packLabel', { pack: p.variantName }, `Pack: ${p.variantName}`)}
                    </span>
                  )}
                </div>
              </div>

              {state.submitted ? (
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 p-3 flex items-center gap-2.5 animate-in fade-in duration-200">
                  <span className="h-9 w-9 rounded-xl bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                    <CheckCircle className="h-[18px] w-[18px]" />
                  </span>
                  <span className="text-sm font-semibold leading-snug">{t('shop.reviewSubmitted', 'Review submitted successfully! Pending moderator approval.')}</span>
                </div>
              ) : (
                <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                  {/* Stars input */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('shop.productRating', 'Product Rating')}</label>
                      <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                        {STAR_LABELS[state.rating] ? t(STAR_LABELS[state.rating][0], STAR_LABELS[state.rating][1]) : `${state.rating}/5`}
                      </span>
                    </div>
                    <div className="flex items-center justify-between px-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          aria-label={t('shopUi.rateStars', { count: star }, `${star} stars`)}
                          onClick={() => {
                            setReviewsState(prev => ({
                              ...prev,
                              [pId]: { ...prev[pId], rating: star }
                            }));
                          }}
                          className="h-10 w-10 rounded-xl flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50 transition-transform hover:scale-110 active:scale-90 cursor-pointer"
                        >
                          <Star
                            className={`h-8 w-8 transition-colors ${
                              star <= state.rating
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-slate-300 dark:text-slate-600'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Comment Textarea */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">{t('shop.reviewComments', 'Review Comments')}</label>
                    <textarea
                      value={state.comment}
                      onChange={(e) => {
                        setReviewsState(prev => ({
                          ...prev,
                          [pId]: { ...prev[pId], comment: e.target.value }
                        }));
                      }}
                      placeholder={t('explainReviewPlaceholder', 'Tell us about your experience with this formulation...')}
                      rows={3}
                      className="w-full rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 py-3 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary dark:focus:border-blue-500 transition"
                    />
                  </div>

                  {/* Submit button */}
                  <button
                    type="button"
                    disabled={state.submitting}
                    onClick={() => handleSubmitRating(pId)}
                    className="w-full h-12 rounded-2xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold active:scale-[0.99] transition disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                  >
                    {state.submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    {state.submitting ? t('common.submitting', 'Submitting...') : t('submitReview', 'Submit Review')}
                  </button>
                </div>
              )}
            </section>
          );
        })}
      </div>
      </div>

    </div>
  );
};
