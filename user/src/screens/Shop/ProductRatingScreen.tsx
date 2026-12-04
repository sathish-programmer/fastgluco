import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { Star, X, CheckCircle, ArrowLeft } from 'lucide-react';
import { ProductImage } from '../../screens/Shop/ShopScreen';
import { apiFetch } from '../../utils/apiFetch';

interface ProductRatingScreenProps {
  orderId: string;
  onBack: () => void;
  onComplete?: () => void;
}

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
      <div className="flex items-center justify-center min-h-screen bg-slate-50">
        <div className="animate-spin h-8 w-8 border-4 border-indigo-650 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-slate-50 p-6 text-center">
        <X className="h-12 w-12 text-rose-500 mb-4" />
        <h3 className="font-bold text-slate-800 text-lg">{t('shop.invalidReviewSession', 'Invalid Review Session')}</h3>
        <p className="text-xs text-slate-500 mt-1 max-w-sm">
          {t('shop.orderNotFoundForReview', 'We could not locate this order or it is not eligible for product feedback.')}
        </p>
        <button
          onClick={onBack}
          className="mt-6 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-6 py-3 rounded-2xl shadow-sm transition-all"
        >
          {t('shop.returnToDashboard', 'Return to Dashboard')}
        </button>
      </div>
    );
  }

  return (
    <div className="shop-screen-container pb-24 bg-slate-50 dark:bg-slate-950 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100 animate-in fade-in duration-300">
      
      {/* Sticky Header Banner */}
      <div 
        className="sticky top-0 z-50 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800/80 px-4 py-2.5 sm:py-3 shadow-xs"
      >
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button 
              onClick={onBack}
              className="h-10 px-4 bg-slate-100/90 dark:bg-slate-800/90 hover:bg-slate-200/90 dark:hover:bg-slate-700/90 border border-slate-200/60 dark:border-slate-700/60 rounded-2xl flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 transition-all cursor-pointer shadow-2xs shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{t('common.back', 'Back')}</span>
            </button>
            <div>
              <span className="text-[10px] font-black tracking-widest text-indigo-600 dark:text-indigo-400 uppercase block">
                {t('shop.storeTitle', 'MitoReboot Store')}
              </span>
              <h1 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100 leading-tight">
                {t('shop.rateYourProducts', 'Rate Your Products')}
              </h1>
            </div>
          </div>
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-800/50 shrink-0">
            {t('shop.feedbackBadge', 'Feedback')}
          </span>
        </div>
      </div>

      <div className="px-4 max-w-2xl mx-auto pt-4">

      {/* Main Card */}
      <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200/90 dark:border-slate-800 shadow-sm p-6 mb-6">
        <h2 className="text-xl font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
          ⭐ {t('shop.rateYourProducts', 'Rate Your Products')}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
          {t('shop.deliveredOrderFeedback', 'Rate your delivered items to help us improve clinical product recommendations.')}
        </p>

        <div className="bg-slate-50 dark:bg-slate-950 p-4 border border-slate-100 dark:border-slate-800 rounded-2xl mt-4 flex justify-between items-center text-xs font-bold text-slate-700 dark:text-slate-300">
          <span>{t('shop.orderId', 'Order ID:')} #{order.vendorOrderId || order._id.slice(-8).toUpperCase()}</span>
          <span>
            {(() => {
              const dateStr = new Date(order.deliveryDate || order.updatedAt).toLocaleDateString(activeLocale);
              return t('shop.deliveredDate', { date: dateStr }, `Delivered on ${dateStr}`);
            })()}
          </span>
        </div>
      </div>

      {/* Products list */}
      <div className="space-y-4">
        {order.products.map((p: any, idx: number) => {
          const pId = (p.productId && typeof p.productId === 'object' ? p.productId._id : p.productId) || p._id || p.name || `product_${idx}`;
          const pImage = (p.productId && typeof p.productId === 'object' ? p.productId.image : null) || p.image;
          const state = reviewsState[pId] || { rating: 5, comment: '', submitting: false, submitted: false };

          return (
            <div key={pId} className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-[2rem] p-5 shadow-sm space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 flex items-center justify-center overflow-hidden shrink-0">
                  <ProductImage src={pImage || '💊'} apiUrl={apiUrl} className="h-9 w-9 object-contain" textClassName="text-2xl" />
                </div>
                <div>
                  <h4 className="font-extrabold text-slate-900 dark:text-slate-100 text-xs leading-snug">{p.name}</h4>
                  {p.variantName && <span className="text-[10px] text-slate-400 block mt-0.5 font-bold">Pack: {p.variantName}</span>}
                </div>
              </div>

              {state.submitted ? (
                <div className="bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40 rounded-2xl p-4 flex items-center gap-3 animate-in fade-in duration-200">
                  <CheckCircle className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="text-xs font-bold">{t('shop.reviewSubmitted', 'Review submitted successfully! Pending moderator approval.')}</span>
                </div>
              ) : (
                <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {/* Stars input */}
                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">{t('shop.productRating', 'Product Rating')}</label>
                    <div className="flex items-center gap-2">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => {
                            setReviewsState(prev => ({
                              ...prev,
                              [pId]: { ...prev[pId], rating: star }
                            }));
                          }}
                          className="focus:outline-none transition-transform hover:scale-110 cursor-pointer"
                        >
                          <Star
                            className={`h-6 w-6 ${
                              star <= state.rating
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-slate-200 dark:text-slate-700'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Comment Textarea */}
                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">{t('shop.reviewComments', 'Review Comments')}</label>
                    <textarea
                      value={state.comment}
                      onChange={(e) => {
                        setReviewsState(prev => ({
                          ...prev,
                          [pId]: { ...prev[pId], comment: e.target.value }
                        }));
                      }}
                      placeholder={t('explainReviewPlaceholder', 'Tell us about your experience with this formulation...')}
                      rows={2}
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-indigo-400 font-medium"
                    />
                  </div>

                  {/* Submit button */}
                  <button
                    type="button"
                    disabled={state.submitting}
                    onClick={() => handleSubmitRating(pId)}
                    className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black rounded-2xl shadow-sm hover:shadow transition-all disabled:opacity-50 cursor-pointer"
                  >
                    {state.submitting ? t('common.submitting', 'Submitting...') : t('submitReview', 'Submit Review')}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      </div>

    </div>
  );
};
