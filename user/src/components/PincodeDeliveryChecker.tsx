import React, { useState, useEffect } from 'react';
import { MapPin, Navigation, CheckCircle, XCircle, Clock, Truck, RefreshCw, X, Leaf, AlertCircle } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { getDeviceLocation, reverseGeocodeCoordsToPincode } from '../utils/geolocationHelper';
import { apiFetch } from '../utils/apiFetch';

interface PincodeCheckResult {
  serviceable: boolean;
  pincode?: string;
  localityName?: string;
  city?: string;
  state?: string;
  shippingFee: number;
  isFreeShipping?: boolean;
  freeShippingThreshold?: number;
  estimatedDeliveryDate?: string;
  estimatedDeliveryTime: string;
  courierPartner?: string;
  vendorName?: string;
  distanceKm?: number;
  isFallback?: boolean;
  message?: string;
}

interface PincodeDeliveryCheckerProps {
  apiUrl: string;
  token: string;
  onShippingFeeCalculated: (fee: number, isServiceable: boolean, pincode: string, deliveryTime: string, courier?: string, deliveryDate?: string) => void;
  className?: string;
  cartAmount?: number;
  vendorSlug?: string;
  address?: { line1?: string; city?: string; state?: string };
}

export const PincodeDeliveryChecker: React.FC<PincodeDeliveryCheckerProps> = ({
  apiUrl,
  token,
  onShippingFeeCalculated,
  className = '',
  cartAmount,
  vendorSlug,
  address
}) => {
  const { t, language } = useLanguage();
  const [pincode, setPincode] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [detectingGps, setDetectingGps] = useState<boolean>(false);
  const [gpsStatus, setGpsStatus] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [detectedLocality, setDetectedLocality] = useState<string>('');
  const [result, setResult] = useState<PincodeCheckResult | null>(null);

  // Auto check default saved pincode if available
  useEffect(() => {
    const savedPincode = localStorage.getItem('user_delivery_pincode');
    if (savedPincode) {
      setPincode(savedPincode);
      checkPincode(savedPincode);
    }
  }, [cartAmount, vendorSlug, address?.line1, address?.city, address?.state]);

  const checkPincode = async (codeToCheck: string, userLat?: number, userLon?: number, customCity?: string, customState?: string) => {
    const cleanCode = codeToCheck.trim();
    if (!cleanCode) return;

    setLoading(true);
    try {
      const res = await apiFetch(`${apiUrl}/shop/check-pincode`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          pincode: cleanCode,
          userLat,
          userLon,
          cartAmount,
          vendorSlug: vendorSlug || 'arivu-foods',
          address: address || (customCity ? { city: customCity, state: customState } : undefined)
        })
      });

      if (res.ok) {
        const data: PincodeCheckResult = await res.json();
        setResult(data);
        localStorage.setItem('user_delivery_pincode', cleanCode);
        onShippingFeeCalculated(
          data.shippingFee, 
          data.serviceable, 
          cleanCode, 
          data.estimatedDeliveryTime,
          data.courierPartner,
          data.estimatedDeliveryDate
        );
      }
    } catch (err) {
      console.error('Error checking pincode:', err);
    } finally {
      setLoading(false);
      setDetectingGps(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pincode.trim().length >= 6) {
      setGpsStatus(null);
      checkPincode(pincode.trim());
    }
  };

  const handleUseGpsLocation = async () => {
    setDetectingGps(true);
    setGpsStatus(null);
    try {
      const coords = await getDeviceLocation();
      if (!coords) {
        setGpsStatus({
          type: 'error',
          message: 'Unable to detect GPS coordinates. Please ensure device location is enabled, or type your 6-digit PIN code.'
        });
        return;
      }

      // Always pass the user's selected language (e.g. 'en') so locality names match the app language
      const geo = await reverseGeocodeCoordsToPincode(coords.lat, coords.lon, language || 'en');
      if (geo?.pincode && /^\d{6}$/.test(geo.pincode)) {
        setPincode(geo.pincode);
        const locName = geo.locality || geo.city || '';
        setDetectedLocality(locName);
        setGpsStatus({
          type: 'success',
          message: `GPS detected: ${locName ? `${locName}, ` : ''}${geo.pincode}`
        });
        await checkPincode(geo.pincode, coords.lat, coords.lon, geo.city || geo.locality, geo.state);
      } else {
        if (pincode && pincode.length === 6) {
          await checkPincode(pincode, coords.lat, coords.lon);
        } else {
          setGpsStatus({
            type: 'error',
            message: 'Coordinates acquired, but postal PIN code could not be mapped. Please enter your 6-digit PIN code.'
          });
        }
      }
    } catch (err: any) {
      console.warn('GPS location error:', err);
      setGpsStatus({
        type: 'error',
        message: 'Error detecting GPS location. Please enter your 6-digit pincode.'
      });
    } finally {
      setDetectingGps(false);
    }
  };

  return (
    <div className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 font-sans text-slate-800 dark:text-slate-100 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300 flex items-center justify-center shrink-0">
            <MapPin className="h-[18px] w-[18px]" />
          </div>
          <div className="min-w-0">
            <h4 className="text-[15px] font-semibold leading-tight text-slate-900 dark:text-white">
              {t('deliveryShippingPincode', 'Delivery & Shipping Pincode')}
            </h4>
            {loading ? (
              <span className="mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                <RefreshCw className="h-3 w-3 animate-spin" />
                {t('shopUi.checking', 'Checking…')}
              </span>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                {t('shopUi.checkDeliveryHint', 'Check delivery time & shipping to your area')}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={handleUseGpsLocation}
          disabled={detectingGps || loading}
          aria-label={t('useGpsLocation', 'Use GPS Location')}
          title={t('useGpsLocation', 'Use GPS Location')}
          className="shrink-0 h-9 w-9 justify-center sm:w-auto sm:px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-primary dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-500/10 flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors active:scale-95"
        >
          <Navigation className={`h-3.5 w-3.5 ${detectingGps ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">{detectingGps ? t('common.loading', 'Detecting...') : t('useGpsLocation', 'Use GPS Location')}</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="relative">
        <MapPin className="h-4 w-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          maxLength={6}
          placeholder={t('enterPincodePlaceholder', 'Enter 6-digit Delivery Pincode')}
          value={pincode}
          onChange={(e) => {
            setPincode(e.target.value.replace(/\D/g, ''));
            if (gpsStatus) setGpsStatus(null);
          }}
          className="w-full h-11 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl pl-10 pr-[104px] text-[14px] font-semibold tracking-[0.08em] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 placeholder:font-medium placeholder:tracking-normal placeholder:text-[13px] focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all tabular-nums"
        />
        <button
          type="submit"
          disabled={loading || pincode.trim().length < 6}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 h-8 min-w-[88px] px-3.5 bg-primary hover:bg-primary-dark text-white rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1.5 active:scale-95"
        >
          {loading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : t('checkButton', 'Check Now')}
        </button>
      </form>

      {/* Inline GPS Status Message */}
      {gpsStatus && (
        <div className={`text-xs font-medium pl-3 pr-1.5 py-1.5 rounded-xl flex items-center justify-between gap-2 ${
          gpsStatus.type === 'success'
            ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
            : 'bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300'
        }`}>
          <span className="flex items-center gap-1.5 min-w-0">
            {gpsStatus.type === 'success' ? <CheckCircle className="h-3.5 w-3.5 shrink-0" /> : <AlertCircle className="h-3.5 w-3.5 shrink-0" />}
            <span className="leading-snug">{gpsStatus.message}</span>
          </span>
          <button 
            type="button" 
            onClick={() => setGpsStatus(null)} 
            className="h-6 w-6 rounded-full flex items-center justify-center opacity-70 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10 shrink-0 cursor-pointer"
            aria-label={t('shopUi.dismiss', 'Dismiss')}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Results Box */}
      {result && (
        <div className={`pt-3 border-t border-slate-100 dark:border-slate-800 text-xs space-y-2 transition-all animate-in fade-in duration-200 ${
          !result.serviceable
            ? 'text-rose-700 dark:text-rose-300'
            : result.isFallback
            ? 'text-amber-800 dark:text-amber-200'
            : 'text-slate-700 dark:text-slate-200'
        }`}>
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5 min-w-0">
              {result.serviceable ? (
                <div className={`mt-0.5 flex items-center justify-center shrink-0 ${result.isFallback ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                  <CheckCircle className="h-4 w-4" />
                </div>
              ) : (
                <div className="mt-0.5 flex items-center justify-center shrink-0 text-rose-600 dark:text-rose-400">
                  <XCircle className="h-4 w-4" />
                </div>
              )}
              <div className="min-w-0">
                <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  !result.serviceable
                    ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300'
                    : result.isFallback
                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300'
                    : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
                }`}>
                  {!result.serviceable
                    ? t('shopUi.notServiceable', 'Not serviceable')
                    : t('shopUi.deliverable', 'Deliverable')}
                </span>
                <p className="mt-1 leading-snug font-semibold text-[13px] text-slate-900 dark:text-slate-100 break-words">
                  {result.serviceable
                    ? (() => {
                        const displayLocality = (result.localityName && !result.localityName.startsWith('Delivery Area'))
                          ? result.localityName
                          : (detectedLocality || result.city || '');
                        const statePart = result.state && result.state !== 'India' && !displayLocality.includes(result.state) ? `, ${result.state}` : '';
                        const pinPart = (result.pincode || pincode) ? ` (${result.pincode || pincode})` : '';
                        return displayLocality ? `${displayLocality}${statePart}${pinPart}` : `Serviceable Zone${pinPart}`;
                      })()
                    : (result.message || t('shop.deliveryUnavailable', 'Delivery Unavailable'))}
                </p>
              </div>
            </div>

            {result.serviceable && (
              <span className="text-xs font-semibold shrink-0 text-emerald-700 dark:text-emerald-300 text-right max-w-[45%]">
                {result.shippingFee === 0 ? t('shop.freeShipping', 'FREE Shipping') : `₹${result.shippingFee.toFixed(0)} (FREE above ₹499)`}
              </span>
            )}
          </div>

          {(result.estimatedDeliveryTime || result.courierPartner || (result.distanceKm !== undefined && result.distanceKm > 0)) && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
              {result.estimatedDeliveryTime ? (
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Clock className="h-3.5 w-3.5 text-amber-500" />
                  <span>{result.estimatedDeliveryTime}</span>
                </span>
              ) : null}

              {result.courierPartner ? (
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Truck className="h-3.5 w-3.5 text-emerald-500" />
                  <span>{result.courierPartner}</span>
                </span>
              ) : result.isFallback ? (
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Truck className="h-3.5 w-3.5 text-emerald-500" />
                  <span>{t('shop.standardCourier', 'Standard Courier')}</span>
                </span>
              ) : null}
            </div>
          )}

          {result.vendorName && result.serviceable && (
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Leaf className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
              <span>Fulfilled & direct dispatch by {result.vendorName}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
