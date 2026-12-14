import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, AlertCircle, Loader2, Gift, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { ensureRazorpay } from '../../utils/loadRazorpay';
import { apiFetch } from '../../utils/apiFetch';

interface PaymentScreenProps {
  bookingData: any;
  testPrice: number;
  lab: any;
  testId: string;
  onBack: () => void;
  onSuccess: (bookingId: string) => void;
}

export const PaymentScreen: React.FC<PaymentScreenProps> = ({ bookingData, testPrice, lab, testId, onBack, onSuccess }) => {
  const { apiUrl, token } = useAuth();
  const { t } = useLanguage();
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [promoApplied, setPromoApplied] = useState(false);
  const [promoError, setPromoError] = useState('');
  const [showPromoPopup, setShowPromoPopup] = useState(true);

  const discountAmount = promoApplied ? (testPrice + (bookingData.collectionType === 'HOME' ? bookingData.homeCollectionFee : 0)) : 0;
  const totalAmount = Math.max(0, testPrice + (bookingData.collectionType === 'HOME' ? bookingData.homeCollectionFee : 0) - discountAmount);

  const applyPromo = () => {
    setPromoError('');
    if (promoCode.trim().toLowerCase() === 'free100') {
      setPromoApplied(true);
    } else {
      setPromoError('Invalid promo code.');
    }
  };

  const handlePay = async () => {
    setProcessing(true);
    setError('');
    try {
      // 1. Create booking in backend
      const res = await apiFetch(`${apiUrl}/labs/booking`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          laboratoryId: lab._id,
          labTestId: testId,
          isFreeBooking: promoApplied,
          ...bookingData
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create booking');

      if (totalAmount === 0 || !data.razorpayOrderId) {
        setProcessing(false);
        onSuccess(data.bookingId);
      } else {
        // Initialize Razorpay SDK
        const options = {
          key: data.razorpayKeyId,
          amount: data.amount * 100,
          currency: 'INR',
          name: 'HealthApp',
          description: 'Lab Test Booking',
          order_id: data.razorpayOrderId,
          handler: async function (response: any) {
            try {
              const verifyRes = await apiFetch(`${apiUrl}/labs/booking/verify-payment`, { timeoutMs: 180000,
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                  bookingId: data.bookingId,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature
                })
              });
              
              const verifyData = await verifyRes.json();
              if (!verifyRes.ok) throw new Error(verifyData.error || 'Payment verification failed');
              
              setProcessing(false);
              onSuccess(data.bookingId);
            } catch (err: any) {
              setError(err.message || 'Error verifying payment.');
              setProcessing(false);
            }
          },
          prefill: {
            name: bookingData.patientName,
            contact: bookingData.patientPhone
          },
          theme: {
            color: '#4f46e5'
          },
          modal: {
            ondismiss: function () {
              setProcessing(false);
            }
          }
        };

        await ensureRazorpay();
        const rzp = new (window as any).Razorpay(options);
        rzp.on('payment.failed', function (response: any) {
          setError(response.error.description || 'Payment failed.');
          setProcessing(false);
        });
        rzp.open();
      }
    } catch (err: any) {
      setError(err.message);
      setProcessing(false);
    }
  };

  return (
    <div className="pb-32 pt-4 px-4 max-w-5xl mx-auto bg-slate-50 dark:bg-slate-950 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100 transition-colors duration-300">
      <div className="flex items-center gap-3 mb-5">
        <button 
          onClick={onBack}
          disabled={processing}
          aria-label={t('common.back', 'Back')}
          className="h-10 w-10 shrink-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all disabled:opacity-50"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{t('diag.step3of3', 'Step 3 of 3')}</span>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white leading-tight">{t('diag.checkoutAndPay', 'Checkout & Pay')}</h2>
        </div>
      </div>

      {showPromoPopup && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/70 dark:border-slate-800 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] mb-4 relative animate-in fade-in slide-in-from-top-4 duration-300">
          <button onClick={() => setShowPromoPopup(false)} aria-label={t('common.close', 'Close')} className="absolute top-3 right-3 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 w-8 h-8 rounded-full flex items-center justify-center"><X className="h-4 w-4" /></button>
          <div className="flex items-start gap-3 pr-8 mb-3">
            <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-primary flex items-center justify-center shrink-0">
              <Gift className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h4 className="font-semibold text-base text-slate-900 dark:text-white">{t('diag.trialSpecialOffer', '🎁 Trial Special Offer')}</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">{t('diag.trialOfferDesc', 'Use the code free100 at checkout to book this test fully free for testing purposes!')}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <input 
              type="text" 
              placeholder={t('enterCodePlaceholder')} 
              value={promoCode} 
              onChange={e => setPromoCode(e.target.value)} 
              className="h-11 min-w-0 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 placeholder:text-slate-400 text-slate-800 dark:text-slate-100 rounded-xl px-3 text-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 flex-1"
            />
            <button onClick={applyPromo} className="h-11 bg-primary hover:bg-primary-dark text-white font-semibold px-4 rounded-xl text-sm whitespace-nowrap shrink-0 transition-all">{t('diag.apply', 'Apply')}</button>
          </div>
          {promoError && <p className="text-xs text-rose-600 dark:text-rose-400 font-medium mt-2">{promoError}</p>}
          {promoApplied && <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium mt-2">{t('diag.codeAppliedSuccess', '✓ Code applied! Booking fee discounted to 0.')}</p>}
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/70 dark:border-slate-800 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] mb-4">
        <h3 className="font-semibold text-slate-900 dark:text-white mb-4 text-base border-b border-slate-100 dark:border-slate-800 pb-3">{t('diag.bookingSummary', 'Booking Summary')}</h3>
        
        <div className="space-y-4 mb-6">
          <div className="flex justify-between items-start">
            <div>
              <p className="font-medium text-slate-800 dark:text-slate-200 text-sm">{t('diag.diagnosticCenter', 'Diagnostic Center')}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{lab.name}</p>
            </div>
            <span className="text-xs font-semibold bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-lg text-slate-700 dark:text-slate-300 whitespace-nowrap">₹{testPrice}</span>
          </div>

          <div className="flex justify-between items-start">
            <div>
              <p className="font-medium text-slate-800 dark:text-slate-200 text-sm">{t('diag.collectionMethod', 'Collection Method')}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{bookingData.collectionType === 'HOME' ? t('diag.homeVisit', 'Home Visit') : t('diag.labVisit', 'Lab Visit')}</p>
            </div>
            {bookingData.collectionType === 'HOME' && (
              <span className="text-xs font-semibold bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-lg text-slate-700 dark:text-slate-300 whitespace-nowrap">₹{bookingData.homeCollectionFee}</span>
            )}
          </div>

          {promoApplied && (
            <div className="flex justify-between items-start text-emerald-600 dark:text-emerald-400">
              <div>
                <p className="font-medium text-sm">{t('diag.promoCode', 'Promo Code (free100)')}</p>
                <p className="text-xs text-emerald-600 dark:text-emerald-400">{t('diag.discountApplied100', '100% discount applied')}</p>
              </div>
              <span className="text-xs font-semibold bg-emerald-50 dark:bg-emerald-500/10 px-2 py-1 rounded-lg whitespace-nowrap">-₹{discountAmount}</span>
            </div>
          )}

          <div className="flex justify-between items-start">
            <div>
              <p className="font-medium text-slate-800 dark:text-slate-200 text-sm">{t('diag.dateTime', 'Date & Time')}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{new Date(bookingData.preferredDate).toLocaleDateString()} {t('common.at', 'at')} {bookingData.preferredTime}</p>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-200 dark:border-slate-800 pt-4 flex justify-between items-center">
          <span className="font-semibold text-slate-800 dark:text-slate-100">{t('diag.totalToPay', 'Total to Pay')}</span>
          <span className="text-2xl font-semibold text-primary dark:text-blue-400">₹{totalAmount}</span>
        </div>
      </div>

      {totalAmount > 0 && (
        <div className="bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 rounded-2xl p-4 flex items-start gap-3 mb-4">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
          <div>
            <h4 className="font-semibold text-emerald-800 dark:text-emerald-300 text-sm">{t('diag.securePayment', 'Secure Payment')}</h4>
            <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1">{t('diag.paymentProcessedVia', 'Your payment is processed securely via Razorpay. HealthApp does not store your card details.')}</p>
          </div>
        </div>
      )}

      {error && (
        <div className="bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/25 rounded-2xl p-4 flex items-start gap-3 mb-4">
          <AlertCircle className="h-5 w-5 text-rose-600 mt-0.5 shrink-0" />
          <p className="text-xs text-rose-700 dark:text-rose-300 font-medium">{error}</p>
        </div>
      )}

      {/* Floating Bottom Bar */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shadow-[0_-6px_20px_-8px_rgba(15,23,42,0.15)] max-w-5xl mx-auto z-40">
        <button 
          onClick={handlePay}
          disabled={processing}
          className="w-full h-12 px-4 bg-primary hover:bg-primary-dark text-white font-semibold rounded-xl transition-all flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-60"
        >
          {processing ? (
            <><Loader2 className="h-5 w-5 animate-spin" /> {t('diag.processing', 'Processing...')}</>
          ) : totalAmount === 0 ? (
            t('diag.confirmBookingFree', 'Confirm Booking (Free)')
          ) : (
            t('diag.payViaRazorpay', { amount: totalAmount })
          )}
        </button>
      </div>
    </div>
  );
};
