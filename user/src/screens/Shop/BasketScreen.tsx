import React, { useState, useEffect } from 'react';
import { ArrowLeft, Minus, Plus, Trash2, ShieldCheck, Tag, Landmark, User, Mail, Phone, MapPin, Truck, CheckCircle, AlertCircle, RefreshCw, Lock, ShoppingBag, ChevronRight, Package, Stethoscope, Home, Receipt, BadgePercent , BadgeCheck} from 'lucide-react';
import { motion } from 'framer-motion';
import type { ShopItem } from './ShopScreen';
import { ProductImage } from './ShopScreen';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { HabitsService } from '../../services/habitsService';
import { ensureRazorpay } from '../../utils/loadRazorpay';
import { apiFetch } from '../../utils/apiFetch';
import HealthBandPattern from '../../components/ui/HealthBandPattern';

declare global {
  interface Window {
    Razorpay: any;
  }
}

// ── Presentational helpers (display only) ─────────────────────────────
const cardCls = 'bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm';
const labelCls = 'text-xs font-semibold text-slate-500 dark:text-slate-400 block';
const inputCls = 'w-full h-10 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary dark:focus:border-blue-500 transition';
const primaryBtnCls = 'h-12 rounded-2xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold active:scale-[0.99] transition cursor-pointer flex items-center justify-center gap-1.5';

const SectionTitle: React.FC<{
  icon: React.ElementType;
  title: React.ReactNode;
  hint?: React.ReactNode;
  tone?: string;
  right?: React.ReactNode;
}> = ({ icon: Icon, title, hint, tone = 'text-primary bg-blue-50 dark:text-blue-300 dark:bg-blue-500/10', right }) => (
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

interface BasketScreenProps {
  onBack: () => void;
  basket: { item: ShopItem; variantName?: string; qty: number }[];
  setBasket: React.Dispatch<React.SetStateAction<{ item: ShopItem; variantName?: string; qty: number }[]>>;
}

export const BasketScreen: React.FC<BasketScreenProps> = ({ onBack, basket, setBasket }) => {
  const { user, apiUrl, token, branding } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [ordered, setOrdered] = useState(false);
  const [placedOrderId, setPlacedOrderId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Customer Contact & Shipping Details
  const [patientName, setPatientName] = useState(user?.name || '');
  const [patientEmail, setPatientEmail] = useState(user?.email || '');
  const [patientPhone, setPatientPhone] = useState(user?.mobileNumber || '');
  
  const [line1, setLine1] = useState(user?.addressLine1 || '');
  const [city, setCity] = useState(user?.addressCity || '');
  const [state, setState] = useState(user?.addressState || '');
  const [postalCode, setPostalCode] = useState(user?.addressPinCode || localStorage.getItem('user_delivery_pincode') || '');
  const country = 'India';

  // Real-time postal resolution & delivery check states
  const [resolvingPincode, setResolvingPincode] = useState<boolean>(false);
  const [pincodeLocality, setPincodeLocality] = useState<string>('');
  const [pincodeStatusMessage, setPincodeStatusMessage] = useState<string>('');
  const [isPincodeServiceable, setIsPincodeServiceable] = useState<boolean>(true);
  const [deliveryEstimate, setDeliveryEstimate] = useState<string>('');
  const [deliveryCourier, setDeliveryCourier] = useState<string>('');
  const [deliveryDate, setDeliveryDate] = useState<string>('');

  // Pricing & Coupon states
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [gstAmount, setGstAmount] = useState(0);
  const [shippingFee, setShippingFee] = useState(0);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [availableCoupons, setAvailableCoupons] = useState<any[]>([]);

  // Dynamic Vendor Configuration states (GST, Shipping, Logistics)
  const [vendorFreeThreshold, setVendorFreeThreshold] = useState<number>(499);
  const [vendorShippingBelowThreshold, setVendorShippingBelowThreshold] = useState<number>(70);
  const [vendorShippingNote, setVendorShippingNote] = useState<string>('');
  const [vendorDisplayName, setVendorDisplayName] = useState<string>('');
  const [vendorGstPercentage, setVendorGstPercentage] = useState<number>(0);
  const [vendorGstInclusive, setVendorGstInclusive] = useState<boolean>(true);
  const [includedGstAmount, setIncludedGstAmount] = useState<number>(0);
  
  // Real-time Cart Stock Validation State
  const [stockValidation, setStockValidation] = useState<{
    valid: boolean;
    hasOutOfStock: boolean;
    hasInsufficient: boolean;
    items: Array<{
      productId: string;
      name: string;
      variantName: string | null;
      requestedQty: number;
      availableStock: number;
      isOutOfStock: boolean;
      isInsufficient: boolean;
      message: string | null;
    }>;
  } | null>(null);

  const validateCartStock = async () => {
    if (!basket.length) {
      setStockValidation(null);
      return;
    }
    try {
      const itemsPayload = basket.map(b => ({
        productId: b.item.id,
        name: b.item.name,
        variantName: b.variantName || null,
        qty: b.qty
      }));
      const res = await apiFetch(`${apiUrl}/shop/validate-cart`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ items: itemsPayload })
      });
      if (res.ok) {
        const data = await res.json();
        setStockValidation(data);
        if (data.hasOutOfStock) {
          const outNames = data.items.filter((i: any) => i.isOutOfStock).map((i: any) => i.name).join(', ');
          setError(`Insufficient stock for: ${outNames}. Please remove unavailable items to continue.`);
        } else if (data.hasInsufficient) {
          setError('Some items in your basket exceed current available inventory. Please adjust quantities.');
        } else {
          setError(prev => prev && prev.toLowerCase().includes('stock') ? null : prev);
        }
      }
    } catch (err) {
      console.error('Error validating cart stock:', err);
    }
  };

  useEffect(() => {
    validateCartStock();
  }, [basket.length, apiUrl, token]);

  const handleRemoveOutOfStockItems = () => {
    if (!stockValidation?.items) return;
    const outKeys = new Set(
      stockValidation.items.filter(i => i.isOutOfStock).map(i => `${i.productId}_${i.variantName || ''}`)
    );
    setBasket(prev => prev.filter(p => !outKeys.has(`${p.item.id}_${p.variantName || ''}`)));
    showToast(t('basket.removedOutOfStock', 'Removed out-of-stock items from your basket.'), 'info');
    setError(null);
  };

  const curr = '₹';
  
  // Calculate subtotal with variant prices
  const subtotal = basket.reduce((sum, p) => {
    let price = p.item.price;
    if (p.variantName && p.item.variants) {
      const v = p.item.variants.find(x => x.name === p.variantName);
      if (v) price = v.price;
    }
    return sum + (price * p.qty);
  }, 0);

  // Dynamically resolve active vendor from cart items
  const firstVendorObj = basket.find(b => typeof b.item.vendorId === 'object' && b.item.vendorId !== null)?.item.vendorId;
  const firstVendorIdStr = basket.find(b => typeof b.item.vendorId === 'string' && b.item.vendorId.trim() !== '')?.item.vendorId;
  const activeVendorId = (typeof firstVendorObj === 'object' && firstVendorObj?._id) ? firstVendorObj._id : firstVendorIdStr;
  const activeVendorSlug = (typeof firstVendorObj === 'object' && firstVendorObj?.slug) ? firstVendorObj.slug : (basket.some(b => b.item.brand === 'Arivu Foods' || b.item.vendorSku) ? 'arivu-foods' : undefined);

  // Exact deterministic total: Subtotal - Discount + (Exclusive GST if any) + Shipping
  const exclusiveGst = (!vendorGstInclusive && gstAmount > 0) ? gstAmount : 0;
  const finalTotal = Number((Math.max(0, subtotal - discountAmount + exclusiveGst) + (shippingFee || 0)).toFixed(2));

  // Real-time postal code resolution & vendor serviceability verification
  useEffect(() => {
    const cleanPin = (postalCode || '').trim().replace(/\D/g, '');
    if (cleanPin.length === 6) {
      setResolvingPincode(true);
      apiFetch(`${apiUrl}/shop/check-pincode`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          pincode: cleanPin,
          vendorId: activeVendorId,
          vendorSlug: activeVendorSlug,
          cartAmount: subtotal
        })
      })
      .then(res => res.json())
      .then(data => {
        setResolvingPincode(false);
        if (data.serviceable) {
          setIsPincodeServiceable(true);
          setShippingFee(data.shippingFee || 0);
          if (data.freeShippingThreshold !== undefined) setVendorFreeThreshold(data.freeShippingThreshold);
          if (data.shippingChargeBelowThreshold !== undefined) setVendorShippingBelowThreshold(data.shippingChargeBelowThreshold);
          if (data.carrierPartnerName) setDeliveryCourier(data.carrierPartnerName);
          if (data.shippingNote !== undefined) setVendorShippingNote(data.shippingNote);
          if (data.vendorName) setVendorDisplayName(data.vendorName);
          const resolvedCity = (data.city && data.city !== 'India') 
            ? data.city 
            : (data.localityName && data.localityName !== 'India') 
              ? data.localityName 
              : '';
          const resolvedState = (data.state && data.state !== 'India') ? data.state : '';
          const localityText = (data.localityName && data.localityName !== 'India') 
            ? data.localityName 
            : resolvedCity;

          setPincodeLocality(localityText || '');
          setPincodeStatusMessage(data.message || (localityText ? `Delivery available to ${localityText}` : `Delivery available to pincode ${cleanPin}`));
          if (resolvedCity) setCity(resolvedCity);
          if (resolvedState) setState(resolvedState);
          if (data.estimatedDeliveryTime) setDeliveryEstimate(data.estimatedDeliveryTime);
          if (data.courierPartner) setDeliveryCourier(data.courierPartner);
          if (data.estimatedDeliveryDate) setDeliveryDate(data.estimatedDeliveryDate);
          localStorage.setItem('user_delivery_pincode', cleanPin);
        } else {
          setIsPincodeServiceable(false);
          setPincodeLocality('');
          setPincodeStatusMessage(data.message || `Delivery is unavailable for pincode ${cleanPin}.`);
        }
      })
      .catch(err => {
        setResolvingPincode(false);
        console.error('Pincode check error:', err);
      });
    } else {
      setPincodeLocality('');
      setPincodeStatusMessage('');
      if (cleanPin.length > 0 && cleanPin.length < 6) {
        setIsPincodeServiceable(false);
      } else {
        setIsPincodeServiceable(true);
      }
    }
  }, [postalCode, apiUrl, token, subtotal, activeVendorId, activeVendorSlug]);

  // Fetch available coupons filtered specifically by active vendor
  useEffect(() => {
    const params = new URLSearchParams();
    if (activeVendorId) params.append('vendorId', activeVendorId);
    if (activeVendorSlug) params.append('vendorSlug', activeVendorSlug);
    const qs = params.toString() ? `?${params.toString()}` : '';

    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;

    apiFetch(`${apiUrl}/shop/coupons${qs}`, { headers })
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) {
          setAvailableCoupons(data);
        } else {
          setAvailableCoupons([]);
        }
      })
      .catch(err => {
        console.error('Error fetching coupons:', err);
        setAvailableCoupons([]);
      });
  }, [apiUrl, token, activeVendorId, activeVendorSlug]);

  useEffect(() => {
    if (branding?.enableExternalPayments === false) {
      onBack();
    }
  }, [branding?.enableExternalPayments, onBack]);

  // Recalculate price breakdown
  useEffect(() => {
    if (basket.length > 0) {
      calculateBreakdown(appliedCoupon || '');
    } else {
      setDiscountAmount(0);
      setGstAmount(0);
      setIncludedGstAmount(0);
      setShippingFee(0);
    }
  }, [basket, appliedCoupon, activeVendorId, activeVendorSlug]);

  const calculateBreakdown = async (code: string = '') => {
    try {
      const cleanPin = (postalCode || '').trim().replace(/\D/g, '');
      const res = await apiFetch(`${apiUrl}/shop/validate-coupon`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ 
          couponCode: code || 'NO_COUPON', 
          totalAmount: subtotal,
          pincode: cleanPin,
          vendorId: activeVendorId,
          vendorSlug: activeVendorSlug,
          cartItems: basket.map(b => ({
            productId: b.item.id,
            qty: b.qty,
            price: b.variantName ? (b.item.variants?.find(v => v.name === b.variantName)?.price ?? b.item.price) : b.item.price
          }))
        })
      });
      const data = await res.json();
      if (res.ok && data.valid) {
        setDiscountAmount(data.discountAmount || 0);
        setGstAmount(data.gstAmount || 0);
        if (data.includedGstAmount !== undefined) setIncludedGstAmount(data.includedGstAmount);
        if (data.gstPercentage !== undefined) setVendorGstPercentage(data.gstPercentage);
        if (data.gstInclusive !== undefined) setVendorGstInclusive(data.gstInclusive);
        if (data.freeShippingThreshold !== undefined) setVendorFreeThreshold(data.freeShippingThreshold);
        if (data.shippingChargeBelowThreshold !== undefined) setVendorShippingBelowThreshold(data.shippingChargeBelowThreshold);
        if (data.carrierPartnerName) setDeliveryCourier(data.carrierPartnerName);
        if (data.shippingNote !== undefined) setVendorShippingNote(data.shippingNote);
        if (data.vendorName) setVendorDisplayName(data.vendorName);
        if (data.shippingFee !== undefined) setShippingFee(data.shippingFee);
        if (code) {
          setAppliedCoupon(code);
        }
      } else if (code) {
        showToast(data.message || 'Invalid coupon', 'error');
        setCouponCode('');
        setAppliedCoupon(null);
        setDiscountAmount(0);
        calculateBreakdown('');
      } else {
        if (data.discountAmount !== undefined) {
          setDiscountAmount(data.discountAmount || 0);
        }
        if (data.gstAmount !== undefined) {
          setGstAmount(data.gstAmount || 0);
        }
        if (data.includedGstAmount !== undefined) setIncludedGstAmount(data.includedGstAmount);
        if (data.gstPercentage !== undefined) setVendorGstPercentage(data.gstPercentage);
        if (data.gstInclusive !== undefined) setVendorGstInclusive(data.gstInclusive);
        if (data.freeShippingThreshold !== undefined) setVendorFreeThreshold(data.freeShippingThreshold);
        if (data.shippingChargeBelowThreshold !== undefined) setVendorShippingBelowThreshold(data.shippingChargeBelowThreshold);
        if (data.carrierPartnerName) setDeliveryCourier(data.carrierPartnerName);
        if (data.shippingNote !== undefined) setVendorShippingNote(data.shippingNote);
        if (data.vendorName) setVendorDisplayName(data.vendorName);
        if (data.shippingFee !== undefined) setShippingFee(data.shippingFee);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleApplyCoupon = async () => {
    if (!couponCode) return;
    setValidatingCoupon(true);
    await calculateBreakdown(couponCode);
    setValidatingCoupon(false);
  };

  const updateQty = (id: string, variantName: string | undefined, delta: number) => {
    setBasket(prev => prev.map(p => {
      if (p.item.id === id && p.variantName === variantName) {
        const newQty = p.qty + delta;
        const stockItem = stockValidation?.items?.find(
          si => si.productId === id && (si.variantName || null) === (variantName || null)
        );
        let limitStock = stockItem ? stockItem.availableStock : p.item.stock;
        if (!stockItem && variantName && p.item.variants) {
          const v = p.item.variants.find(x => x.name === variantName);
          if (v) limitStock = v.stock;
        }

        if (delta > 0 && limitStock <= 0) {
          showToast(`${p.item.name} is currently out of stock.`, 'error');
          return p;
        }

        if (delta > 0 && newQty > limitStock) {
          showToast(`Only ${limitStock} units available for ${p.item.name}.`, 'info');
          return p;
        }

        return { ...p, qty: Math.max(0, newQty) };
      }
      return p;
    }).filter(p => p.qty > 0));
  };

  const handleCheckout = async () => {
    if (!user?.id || basket.length === 0) return;
    
    // Live stock verification check before initiating order
    if (stockValidation?.hasOutOfStock) {
      const outNames = stockValidation.items.filter(i => i.isOutOfStock).map(i => i.name).join(', ');
      setError(t('basket.cannotCheckoutOutOfStock', { items: outNames }, `Cannot checkout: ${outNames} is currently out of stock. Please remove unavailable items to continue.`));
      showToast(t('basket.removeOutOfStockToast', 'Please remove out-of-stock items before checkout.'), 'error');
      return;
    }

    if (stockValidation?.hasInsufficient) {
      setError(t('basket.exceedsStock', 'Some items in your basket exceed current stock. Please adjust quantities.'));
      showToast(t('basket.adjustQuantitiesToast', 'Please adjust item quantities to available stock.'), 'error');
      return;
    }

    // Address validation
    const cleanPin = postalCode.trim().replace(/\D/g, '');
    if (!patientName.trim() || !patientEmail.trim() || !patientPhone.trim() || !line1.trim() || !city.trim() || !state.trim() || cleanPin.length !== 6) {
      setError(t('basket.incompleteAddress', 'Please provide complete recipient and delivery address details.'));
      showToast(t('basket.completeAddressToast', 'Please complete all delivery address fields.'), 'info');
      return;
    }

    if (!isPincodeServiceable) {
      setError(t('basket.pincodeUnavailable', { pincode: cleanPin }, `Delivery is currently unavailable for pincode ${cleanPin}. Please use an alternative address.`));
      showToast(t('basket.notServiceableToast', 'Entered delivery address is not serviceable.'), 'error');
      return;
    }

    setLoading(true);
    setError(null);
    // While the Razorpay checkout is open (and during verification) the button stays
    // disabled; the checkout callbacks release it on success, failure or dismiss.
    let releaseLoadingInFinally = true;
    try {
      const items = basket.map(b => {
        let price = b.item.price;
        if (b.variantName && b.item.variants) {
          const v = b.item.variants.find(x => x.name === b.variantName);
          if (v) price = v.price;
        }
        return {
          productId: b.item.id,
          name: b.item.name,
          variantName: b.variantName || null,
          price,
          qty: b.qty
        };
      });

      const shippingAddress = { 
        line1: line1.trim(), 
        city: city.trim(), 
        state: state.trim(), 
        postalCode: cleanPin, 
        country: country.trim() || 'India' 
      };
      const billingAddress = shippingAddress;

      // Create order on backend
      const orderRes = await apiFetch(`${apiUrl}/shop/create-order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          items,
          totalAmount: finalTotal,
          couponCode: appliedCoupon,
          patientName: patientName.trim(),
          patientEmail: patientEmail.trim(),
          patientPhone: patientPhone.trim(),
          shippingAddress,
          billingAddress,
          vendorId: activeVendorId,
          vendorSlug: activeVendorSlug,
          pincode: cleanPin
        })
      });

      const orderData = await orderRes.json();
      if (!orderRes.ok) throw new Error(orderData.message || 'Failed to initialize order.');

      if (orderData.gateway === 'manual_bypass') {
        // Order is already confirmed: habit logging is best-effort and must not surface as an order error
        HabitsService.logHabit(apiUrl, token, 'ShopOrder', { basket, total: finalTotal }).catch(() => {});
        localStorage.removeItem('mitoreboot_health_cart');
        setBasket([]);
        setPlacedOrderId(orderData.vendorOrderId || orderData.displayOrderId || orderData.orderId);
        setOrdered(true);
        showToast(t('basket.orderConfirmedPreparing', { vendor: vendorDisplayName || t('basket.ourFulfillmentTeam', 'Our fulfillment team') }, `Order confirmed! ${vendorDisplayName || 'Our fulfillment team'} is preparing your shipment.`), 'success');
      } else if (orderData.gateway === 'razorpay') {
        const displayRef = orderData.vendorOrderId || orderData.displayOrderId || orderData.orderId.toString().slice(-6).toUpperCase();
        const options = {
          key: orderData.keyId,
          amount: orderData.amount,
          currency: orderData.currency,
          name: branding?.appName || 'Mito_Reboot Health Store',
          description: `Order #${displayRef}`,
          order_id: orderData.rzpOrderId,
          prefill: {
            name: patientName,
            email: patientEmail,
            contact: patientPhone
          },
          theme: {
            color: '#4f46e5'
          },
          handler: async (response: any) => {
            try {
              const verifyRes = await apiFetch(`${apiUrl}/shop/verify-payment`, { timeoutMs: 180000,
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                  orderId: orderData.orderId,
                  razorpayPaymentId: response.razorpay_payment_id,
                  razorpayOrderId: response.razorpay_order_id,
                  razorpaySignature: response.razorpay_signature,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_signature: response.razorpay_signature
                })
              });
              const verifyData = await verifyRes.json().catch(() => ({}));
              if (verifyRes.ok) {
                // Payment is verified: clear the basket first, then log the habit best-effort
                localStorage.removeItem('mitoreboot_health_cart');
                setBasket([]);
                setPlacedOrderId(verifyData.vendorOrderId || verifyData.displayOrderId || orderData.vendorOrderId || orderData.orderId);
                setOrdered(true);
                showToast(
                  t('basket.paymentSuccessForwarded', { vendor: vendorDisplayName || t('basket.ourFulfillmentPartner', 'our fulfillment partner') }, `Payment successful! Order forwarded to ${vendorDisplayName || 'our fulfillment partner'}.`),
                  'success'
                );
                HabitsService.logHabit(apiUrl, token, 'ShopOrder', { basket, total: finalTotal }).catch(() => {});
              } else {
                throw new Error(verifyData.message || t('basket.paymentVerificationFailed', 'Payment verification failed.'));
              }
            } catch (err: any) {
              setError(err.message || t('basket.paymentVerificationFailed', 'Payment verification failed.'));
              showToast(err.message || t('basket.paymentVerificationError', 'Payment verification error.'), 'error');
            } finally {
              setLoading(false);
            }
          },
          modal: {
            ondismiss: () => {
              setLoading(false);
            }
          }
        };

        await ensureRazorpay();
        const rzp = new window.Razorpay(options);
        rzp.on('payment.failed', (response: any) => {
          const reason = response?.error?.description || '';
          setError(t('basket.paymentFailedReason', { reason }, `Payment failed: ${reason}`));
          showToast(t('basket.paymentFailedReason', { reason }, `Payment failed: ${reason}`), 'error');
          setLoading(false);
        });
        rzp.open();
        releaseLoadingInFinally = false;
      }
    } catch (err: any) {
      setError(err.message || t('basket.failedToPlaceOrder', 'Failed to place order.'));
      showToast(err.message || t('basket.errorCreatingOrder', 'Error creating order.'), 'error');
    } finally {
      if (releaseLoadingInFinally) setLoading(false);
    }
  };

  return (
    <div className="shop-screen-container min-h-screen bg-slate-50 dark:bg-slate-950 font-sans antialiased text-slate-800 dark:text-slate-100 transition-colors duration-300">

      {/* Top bar */}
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
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 leading-none truncate">{t('basket.checkoutShipping', 'Checkout & Shipping')}</p>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white leading-tight mt-1 truncate">{t('basket.myHealthBasket', 'My Health Basket')}</h2>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold bg-blue-50 dark:bg-blue-500/15 text-primary dark:text-blue-300 shrink-0">
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>{t('basket.itemsCount', { count: basket.reduce((sum, b) => sum + b.qty, 0) }, `${basket.reduce((sum, b) => sum + b.qty, 0)} Items`)}</span>
          </span>
        </div>
      </div>

      <div className="pb-28 pt-3 px-4 max-w-2xl mx-auto">

      {ordered ? (
        /* Order Placed Success View */
        <div className="pt-4 space-y-5">
          <div className="text-center px-2">
            <motion.div
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18 }}
              className="mx-auto h-16 w-16 rounded-full bg-emerald-600 text-white dark:bg-emerald-500 flex items-center justify-center shadow-sm"
            >
              <CheckCircle className="h-8 w-8" />
            </motion.div>

            <div className="mt-4 space-y-2">
              <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                <Truck className="h-3 w-3" />
                {t('basket.directBrandDispatch', 'Direct Brand Dispatch')}
              </span>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white leading-tight">{t('basket.orderConfirmed', 'Order Confirmed!')}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 max-w-sm mx-auto leading-relaxed">
                {t('basket.receivedBy', { vendor: vendorDisplayName || t('basket.ourFulfillmentPartner', 'our fulfillment partner') }, `Your order has been received by ${vendorDisplayName || 'our fulfillment partner'} for precision packing and priority courier dispatch.`)}
              </p>
            </div>
          </div>

          <div className="relative overflow-hidden bg-blue-50 dark:bg-slate-900 text-slate-900 dark:text-white rounded-3xl p-4 border border-blue-100 dark:border-slate-800">
            <HealthBandPattern icon={BadgeCheck} className="!text-primary dark:!text-blue-400" />
            {placedOrderId && (
              <div className="relative pb-4">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">{t('basket.orderReferenceId', 'Order Reference ID')}</span>
                <span className="font-mono text-xl font-bold text-slate-900 dark:text-white tracking-tight block mt-1">#{placedOrderId.startsWith('MR-') ? placedOrderId : placedOrderId.slice(-8).toUpperCase()}</span>
              </div>
            )}
            <div className="relative rounded-2xl bg-white dark:bg-slate-800 border border-blue-100 dark:border-slate-700 px-4 divide-y divide-slate-100 dark:divide-slate-700 text-left">
              <div className="flex items-start justify-between gap-2.5 py-3">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">{t('basket.destination', 'Destination')}</span>
                <span className="text-sm font-semibold text-slate-900 dark:text-white text-right">{city}, {state} ({postalCode})</span>
              </div>
              <div className="flex items-start justify-between gap-2.5 py-3">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">{t('basket.recipient', 'Recipient')}</span>
                <span className="text-sm font-semibold text-slate-900 dark:text-white text-right">{patientName} ({patientPhone})</span>
              </div>
              <div className="flex items-center justify-between gap-2.5 py-3">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">{t('basket.estimatedDelivery', 'Estimated Delivery')}</span>
                <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold bg-primary text-white text-right">{deliveryDate || deliveryEstimate || t('basket.defaultDeliveryWindow', '3 - 5 Business Days')}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <button
              onClick={() => {
                const url = new URL(window.location.href);
                url.searchParams.set('tab', 'orders');
                window.history.replaceState({}, '', url.toString());
                window.dispatchEvent(new PopStateEvent('popstate'));
              }}
              className={`${primaryBtnCls} w-full`}
            >
              <span>{t('basket.viewOrderStatus', 'View Order Status')}</span>
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              onClick={onBack}
              className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold active:scale-[0.99] transition cursor-pointer"
            >
              {t('basket.continueShopping', 'Continue Shopping')}
            </button>
          </div>
        </div>
      ) : basket.length === 0 ? (
        /* Empty Basket View */
        <div className={`${cardCls} px-6 py-12 text-center`}>
          <div className="mx-auto h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300 flex items-center justify-center">
            <ShoppingBag className="h-7 w-7" />
          </div>
          <h3 className="mt-4 text-sm font-semibold text-slate-900 dark:text-white">{t('basket.emptyTitle', 'Your basket is empty')}</h3>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">{t('basket.emptySubtitle', { vendor: vendorDisplayName || t('basket.ourPartnerBrands', 'our partner brands') }, `Discover fresh, clinical-grade nutrition from ${vendorDisplayName || 'our partner brands'}.`)}</p>
          <button
            onClick={onBack}
            className={`${primaryBtnCls} mt-6 px-6 mx-auto`}
          >
            <span>{t('basket.exploreHealthStore', 'Explore Health Store')}</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      ) : (
        /* Main Checkout View */
        <div className="space-y-4">

            {/* "To pay" band (soft band under the white top bar) */}
            <section className="relative overflow-hidden bg-blue-50 dark:bg-slate-900 text-slate-900 dark:text-white -mx-4 -mt-3 px-4 pt-3 pb-14 rounded-b-[20px] border-b border-blue-100 dark:border-slate-800">
              <HealthBandPattern icon={ShoppingBag} className="!text-primary dark:!text-blue-400" />
              <div className="relative flex items-start justify-between gap-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{t('shopUi.toPay', 'To pay')}</p>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums tracking-tight leading-tight mt-1">{curr}{finalTotal.toFixed(2)}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t('shopUi.allTaxesIncluded', 'All taxes & delivery included')}</p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold bg-white dark:bg-slate-800 border border-blue-100 dark:border-slate-700 text-primary dark:text-blue-300 shrink-0">
                  <ShoppingBag className="h-3.5 w-3.5" />
                  <span>{t('basket.itemsCount', { count: basket.reduce((sum, b) => sum + b.qty, 0) }, `${basket.reduce((sum, b) => sum + b.qty, 0)} Items`)}</span>
                </span>
              </div>
              <div className="relative mt-4 rounded-2xl bg-white dark:bg-slate-800 border border-blue-100 dark:border-slate-700 grid grid-cols-2 divide-x divide-slate-100 dark:divide-slate-700 py-2.5">
                <div className="px-3 min-w-0">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{t('shopUi.cartSubtotal', 'Cart Subtotal')}</p>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">{curr}{subtotal.toFixed(2)}</p>
                </div>
                <div className="px-3 min-w-0">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{discountAmount > 0 ? t('shopUi.couponSavings', 'Coupon Savings') : t('shopUi.standardShipping', 'Standard Shipping')}</p>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white tabular-nums mt-0.5">{discountAmount > 0 ? `-${curr}${discountAmount.toFixed(2)}` : (shippingFee > 0 ? `+${curr}${shippingFee.toFixed(2)}` : t('shopUi.free', 'FREE'))}</p>
                </div>
              </div>
            </section>

            {/* Cards overlapping the band: alerts (when present) + basket items */}
            <div className="relative z-10 !-mt-10 space-y-4">
            {/* Out of Stock Alert Banner */}
            {stockValidation?.hasOutOfStock && (
              <div className="rounded-2xl border border-rose-200 dark:border-rose-500/20 bg-rose-50 dark:bg-rose-500/10 p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <span className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0 bg-white text-rose-600 dark:bg-slate-900 dark:text-rose-300">
                    <AlertCircle className="h-[18px] w-[18px]" />
                  </span>
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold text-rose-900 dark:text-rose-100 leading-tight">
                      {t('shopUi.outOfStockWarning', 'Out of Stock Warning')}
                    </h4>
                    <p className="text-xs text-rose-700 dark:text-rose-300 mt-1 leading-relaxed">
                      {(() => {
                        const outNames = stockValidation.items.filter(i => i.isOutOfStock).map(i => i.name).join(', ');
                        return t('shopUi.outOfStockMessage', { items: outNames }, `${outNames} is currently unavailable. Please remove it from your basket to proceed.`);
                      })()}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleRemoveOutOfStockItems}
                  className="w-full h-10 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold active:scale-[0.99] transition cursor-pointer flex items-center justify-center gap-2"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>{t('shopUi.removeSoldOutItems', 'Remove Sold Out Items')}</span>
                </button>
              </div>
            )}

            {/* Error Banner */}
            {error && !stockValidation?.hasOutOfStock && (
              <div className="rounded-xl border border-rose-200 dark:border-rose-500/20 bg-rose-50 dark:bg-rose-500/10 px-3.5 py-3 text-rose-800 dark:text-rose-300 flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                <span className="text-xs font-semibold leading-relaxed">{error}</span>
              </div>
            )}

            {/* Basket Items */}
            <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.18)] p-4">
              <SectionTitle
                icon={Package}
                tone="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"
                title={t('shopUi.selectedSupplies', 'Selected Health Supplies')}
                hint={basket.length === 1 ? t('shopUi.oneProduct', '1 Product') : t('shopUi.productsCount', { count: basket.length }, `${basket.length} Products`)}
              />

              <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                {basket.map((p, idx) => {
                  let price = p.item.price;
                  if (p.variantName && p.item.variants) {
                    const v = p.item.variants.find(x => x.name === p.variantName);
                    if (v) price = v.price;
                  }

                  const stockItem = stockValidation?.items?.find(
                    si => si.productId === p.item.id && (si.variantName || null) === (p.variantName || null)
                  );
                  const isItemOutOfStock = stockItem ? stockItem.isOutOfStock : (p.item.stock <= 0);
                  const isItemInsufficient = stockItem ? stockItem.isInsufficient : false;
                  const availableLimit = stockItem ? stockItem.availableStock : (p.item.stock ?? 999);

                  return (
                    <div
                      key={idx}
                      className={`flex gap-2.5 py-3.5 first:pt-2 last:pb-1 transition-colors ${
                        isItemOutOfStock
                          ? '-mx-2 px-2 my-1 rounded-xl bg-rose-50 dark:bg-rose-500/10'
                          : isItemInsufficient
                            ? '-mx-2 px-2 my-1 rounded-xl bg-amber-50 dark:bg-amber-500/10'
                            : ''
                      }`}
                    >
                      <div className="h-16 w-16 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-800 flex items-center justify-center overflow-hidden shrink-0 p-1.5 relative">
                        <ProductImage
                          src={p.item.image}
                          apiUrl={apiUrl}
                          title={p.item.name}
                          category={p.item.category}
                          className={`h-full w-full object-contain ${isItemOutOfStock ? 'opacity-40 grayscale' : ''}`}
                          textClassName="text-2xl"
                        />
                        {isItemOutOfStock && (
                          <div className="absolute inset-0 bg-rose-950/40 flex items-center justify-center p-0.5">
                            <span className="text-[11px] font-semibold text-white bg-rose-600 px-1.5 py-0.5 rounded-md text-center leading-none">
                              {t('shopUi.soldOut', 'Sold Out')}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">{p.item.brand || 'Arivu Foods'}</p>
                        <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2">{p.item.name}</h4>

                        {(p.variantName || isItemOutOfStock || isItemInsufficient) && (
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            {p.variantName && (
                              <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                {t('shopUi.packLabel', { pack: p.variantName }, `Pack: ${p.variantName}`)}
                              </span>
                            )}
                            {isItemOutOfStock ? (
                              <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                                <AlertCircle className="h-3 w-3" /> {t('shopUi.outOfStockZero', 'Out of Stock (0 left)')}
                              </span>
                            ) : isItemInsufficient ? (
                              <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                                <AlertCircle className="h-3 w-3" /> {t('shopUi.onlyLeft', { count: availableLimit }, `Only ${availableLimit} left`)}
                              </span>
                            ) : null}
                          </div>
                        )}

                        <div className="flex items-end justify-between gap-2 mt-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums leading-none">{curr}{(price * p.qty).toFixed(2)}</p>
                            {p.qty > 1 && (
                              <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500 tabular-nums mt-1">
                                {t('shopUi.eachPrice', { price: `${curr}${price.toFixed(2)}` }, `${curr}${price.toFixed(2)} each`)}
                              </p>
                            )}
                            {isItemOutOfStock && (
                              <button
                                type="button"
                                onClick={() => {
                                  setBasket(prev => prev.filter(x => !(x.item.id === p.item.id && x.variantName === p.variantName)));
                                  showToast(`Removed ${p.item.name} from basket`, 'info');
                                }}
                                className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 dark:text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                {t('shopUi.removeItem', 'Remove Item')}
                              </button>
                            )}
                          </div>

                          {/* Quantity Stepper */}
                          <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700 shrink-0">
                            <button
                              onClick={() => updateQty(p.item.id, p.variantName, -1)}
                              aria-label={p.qty === 1 ? t('shopUi.removeItem', 'Remove Item') : t('shopUi.decreaseQty', 'Decrease quantity')}
                              className="h-9 w-9 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center active:scale-95 transition cursor-pointer"
                            >
                              {p.qty === 1 ? <Trash2 className="h-4 w-4 text-rose-500" /> : <Minus className="h-4 w-4" />}
                            </button>
                            <span className={`w-8 text-center text-sm font-semibold tabular-nums ${isItemOutOfStock ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-slate-100'}`}>
                              {p.qty}
                            </span>
                            <button
                              onClick={() => updateQty(p.item.id, p.variantName, 1)}
                              disabled={isItemOutOfStock || p.qty >= availableLimit}
                              aria-label={t('shopUi.increaseQty', 'Increase quantity')}
                              className="h-9 w-9 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center active:scale-95 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
            </div>

            {/* Recipient & Delivery Address */}
            <section className={`${cardCls} p-4 space-y-3`}>
              <SectionTitle
                icon={MapPin}
                tone="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"
                title={t('basket.deliveryAddressTitle', 'Delivery Address & Recipient Info')}
                hint={t('basket.usedForCourier', 'Used for Courier Dispatch')}
              />

              <div className="grid grid-cols-2 gap-2.5">
                {/* Recipient Name */}
                <div className="col-span-2 sm:col-span-1 space-y-1.5">
                  <label className={labelCls}>{t('shopUi.recipientName', 'Recipient Full Name')}</label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                    <input
                      type="text"
                      placeholder="e.g. Sathish Kumar"
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
                      className={`${inputCls} pl-10 pr-3`}
                    />
                  </div>
                </div>

                {/* Contact Phone */}
                <div className="col-span-2 sm:col-span-1 space-y-1.5">
                  <label className={labelCls}>{t('shopUi.mobileNumber', 'Mobile Number')}</label>
                  <div className="relative">
                    <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                    <input
                      type="tel"
                      placeholder="+91 98765 43210"
                      value={patientPhone}
                      onChange={(e) => setPatientPhone(e.target.value)}
                      className={`${inputCls} pl-10 pr-3`}
                    />
                  </div>
                </div>

                {/* Email Address */}
                <div className="col-span-2 space-y-1.5">
                  <label className={labelCls}>{t('shopUi.emailForUpdates', 'Email Address (Order tracking & updates)')}</label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                    <input
                      type="email"
                      placeholder="name@example.com"
                      value={patientEmail}
                      onChange={(e) => setPatientEmail(e.target.value)}
                      className={`${inputCls} pl-10 pr-3`}
                    />
                  </div>
                </div>

                {/* Street Address */}
                <div className="col-span-2 space-y-1.5">
                  <label className={labelCls}>{t('shopUi.streetAddress', 'Street Address (House/Flat No., Building, Street)')}</label>
                  <div className="relative">
                    <Home className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                    <input
                      type="text"
                      placeholder="e.g. Flat 402, Green Avenue, 7th Cross"
                      value={line1}
                      onChange={(e) => setLine1(e.target.value)}
                      className={`${inputCls} pl-10 pr-3`}
                    />
                  </div>
                </div>

                {/* Postal Code with Real-Time Validation */}
                <div className="space-y-1.5">
                  <label className={labelCls}>{t('shopUi.postalPincode', 'Postal Pincode')}</label>
                  <div className="relative">
                    <Landmark className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                    <input
                      type="text"
                      maxLength={6}
                      placeholder="e.g. 560075"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, ''))}
                      className={`w-full h-10 rounded-xl bg-white dark:bg-slate-800 border pl-10 pr-3 text-sm font-semibold tabular-nums tracking-wide placeholder:font-medium placeholder:tracking-normal placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none transition ${
                        postalCode.length === 6
                          ? isPincodeServiceable
                            ? 'border-emerald-500 text-emerald-900 dark:text-emerald-300 focus:ring-2 focus:ring-emerald-500/20'
                            : 'border-rose-500 text-rose-900 dark:text-rose-300 focus:ring-2 focus:ring-rose-500/20'
                          : 'border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-primary/20 focus:border-primary dark:focus:border-blue-500'
                      }`}
                    />
                  </div>
                  {resolvingPincode ? (
                    <span className="text-[11px] text-primary dark:text-blue-400 font-semibold flex items-center gap-1">
                      <RefreshCw className="h-3 w-3 animate-spin" /> {t('shopUi.verifyingPincode', 'Verifying...')}
                    </span>
                  ) : (postalCode.length === 6 && isPincodeServiceable) ? (
                    <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                      <CheckCircle className="h-3 w-3" /> {t('shopUi.serviceable', 'Serviceable')}
                    </span>
                  ) : null}
                </div>

                {/* City */}
                <div className="space-y-1.5">
                  <label className={labelCls}>{t('shopUi.cityDistrict', 'City / District')}</label>
                  <input
                    type="text"
                    placeholder="e.g. Bangalore"
                    value={city === 'India' ? '' : city}
                    onChange={(e) => setCity(e.target.value)}
                    className={`${inputCls} px-3`}
                  />
                </div>

                {/* State */}
                <div className="space-y-1.5">
                  <label className={labelCls}>{t('shopUi.state', 'State')}</label>
                  <input
                    type="text"
                    placeholder="e.g. Karnataka"
                    value={state === 'India' ? '' : state}
                    onChange={(e) => setState(e.target.value)}
                    className={`${inputCls} px-3`}
                  />
                </div>

                {/* Country */}
                <div className="space-y-1.5">
                  <label className={labelCls}>{t('shopUi.country', 'Country')}</label>
                  <input
                    type="text"
                    value={country}
                    disabled
                    className="w-full h-10 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3 text-sm font-semibold text-slate-500 dark:text-slate-400 cursor-not-allowed"
                  />
                </div>
              </div>

              {/* Show warning alert only if 6-digit pincode is entered and unserviceable */}
              {postalCode.length === 6 && !isPincodeServiceable && (
                <div className="rounded-xl border border-rose-200 dark:border-rose-500/20 bg-rose-50 dark:bg-rose-500/10 p-3 text-rose-800 dark:text-rose-300 flex items-start gap-2.5">
                  <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="text-sm font-semibold block">{t('shopUi.deliveryUnavailable', 'Delivery Unavailable')}</span>
                    <p className="text-xs mt-0.5 leading-relaxed opacity-90">
                      {pincodeStatusMessage || t('shopUi.noDeliveryToPincode', 'We currently do not deliver to this pincode. Please try another address.')}
                    </p>
                  </div>
                </div>
              )}
            </section>

            {/* Promo Coupon */}
            {(availableCoupons.length > 0 || !!appliedCoupon || branding?.enableSaferFoodCoupons !== false) && (
              <section className={`${cardCls} p-4 space-y-3`}>
                <SectionTitle
                  icon={Tag}
                  tone="bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300"
                  title={t('shopUi.applyPromoCoupon', 'Apply Promo Coupon')}
                  hint={appliedCoupon ? t('shopUi.couponAppliedHint', { code: appliedCoupon }, `${appliedCoupon} applied to this order`) : undefined}
                  right={appliedCoupon ? (
                    <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300 shrink-0">
                      <CheckCircle className="h-3 w-3" /> {t('shopUi.applied', 'Applied')}
                    </span>
                  ) : undefined}
                />

                <div className="relative">
                  <BadgePercent className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Enter Coupon Code"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    disabled={!!appliedCoupon}
                    className={`${inputCls} pl-10 pr-28 font-semibold placeholder:normal-case placeholder:font-medium placeholder:tracking-normal disabled:opacity-70 ${appliedCoupon ? 'border-emerald-300 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300' : ''}`}
                  />
                  {!appliedCoupon ? (
                    <button
                      onClick={handleApplyCoupon}
                      disabled={validatingCoupon || !couponCode}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 h-8 px-4 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold transition disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                    >
                      {validatingCoupon && <RefreshCw className="h-3 w-3 animate-spin" />}
                      {validatingCoupon ? t('shopUi.checking', 'Checking...') : t('shopUi.apply', 'Apply')}
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        setCouponCode('');
                        setAppliedCoupon(null);
                        calculateBreakdown('');
                      }}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 h-8 px-3 rounded-lg bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-500/10 transition cursor-pointer"
                    >
                      {t('shopUi.remove', 'Remove')}
                    </button>
                  )}
                </div>

                {availableCoupons.length > 0 && !appliedCoupon && (
                  <div className="space-y-2">
                    <span className={labelCls}>{t('shopUi.availableCodes', 'Available codes')}</span>
                    <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 pb-0.5">
                      {availableCoupons.map(c => (
                        <button
                          key={c.code}
                          onClick={() => {
                            setCouponCode(c.code);
                            calculateBreakdown(c.code);
                          }}
                          className="shrink-0 flex items-center gap-2 rounded-xl border border-dashed border-amber-300 dark:border-amber-500/40 bg-white dark:bg-slate-900 pl-2 pr-3 py-1.5 text-left hover:bg-amber-50 dark:hover:bg-amber-500/10 active:scale-[0.98] transition cursor-pointer"
                        >
                          <span className="h-7 w-7 rounded-lg bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                            <Tag className="h-3.5 w-3.5" />
                          </span>
                          <span className="leading-tight">
                            <span className="block text-xs font-semibold tracking-wide text-slate-900 dark:text-slate-100">{c.code}</span>
                            <span className="block text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">{c.discountType === 'percentage' ? `${c.discountValue}% OFF` : `₹${c.discountValue} OFF`}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* Order Summary */}
            <section className={`${cardCls} p-4 space-y-3`}>
              <SectionTitle
                icon={Receipt}
                tone="bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300"
                title={t('shopUi.orderBreakdown', 'Order & Billing Breakdown')}
                right={
                  <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300 shrink-0">
                    {t('shopUi.directDispatch', 'Direct Dispatch')}
                  </span>
                }
              />

              {/* Delivery Assurance & Logistics Tile */}
              {(() => {
                const deliveryLocality = (city && city !== 'India')
                  ? `${city}${state && state !== 'India' ? `, ${state}` : ''}`
                  : (pincodeLocality && pincodeLocality !== 'India' && !pincodeLocality.toLowerCase().includes('delivery area'))
                    ? `${pincodeLocality}${state && state !== 'India' ? `, ${state}` : ''}`
                    : postalCode
                      ? `Pincode ${postalCode}${state && state !== 'India' ? `, ${state}` : ''}`
                      : 'Pan-India Express';

                const cleanTimeline = (deliveryEstimate || '3-5 Business Days')
                  .replace(/\(Pan-India Express\)/gi, '')
                  .trim();

                const freeDeliveryRemaining = Math.max(0, vendorFreeThreshold - subtotal);
                const progressPct = vendorFreeThreshold > 0
                  ? Math.min(100, Math.round((subtotal / vendorFreeThreshold) * 100))
                  : 100;

                return (
                  <div className="space-y-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-start gap-2.5">
                      <span className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300 flex items-center justify-center shrink-0">
                        <Truck className="h-[18px] w-[18px]" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 block truncate">
                          {t('shopUi.deliveringTo', { place: deliveryLocality }, `Delivering to ${deliveryLocality}`)}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 block mt-0.5">
                          {t('shopUi.estimatedTimeline', { timeline: cleanTimeline }, `Estimated ${cleanTimeline}`)}
                          {deliveryCourier && !cleanTimeline.toLowerCase().includes(deliveryCourier.toLowerCase()) ? <> {t('shopUi.viaCourier', { courier: deliveryCourier }, `via ${deliveryCourier}`)}</> : ''}
                        </span>
                      </div>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold shrink-0 ${
                        shippingFee === 0
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}>
                        {shippingFee === 0 ? t('shopUi.freeShipping', 'FREE Shipping') : t('shopUi.shippingFeePill', { amount: `₹${shippingFee.toFixed(0)}` }, `₹${shippingFee.toFixed(0)} Shipping`)}
                      </span>
                    </div>

                    {/* Free Shipping Milestone Meter */}
                    {vendorFreeThreshold > 0 && (
                      freeDeliveryRemaining > 0 ? (
                        <div>
                          <div className="flex justify-between items-center gap-2 text-[11px] font-semibold">
                            <span className="text-emerald-700 dark:text-emerald-300">
                              {t('shopUi.addMoreForFreeDelivery', { amount: `${curr}${freeDeliveryRemaining.toFixed(0)}` }, `Add ${curr}${freeDeliveryRemaining.toFixed(0)} more for FREE Delivery`)}
                            </span>
                            <span className="text-slate-400 dark:text-slate-500 tabular-nums">
                              {progressPct}%
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full mt-1.5 overflow-hidden">
                            <div
                              className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span>{t('shopUi.freeDeliveryUnlocked', 'Free delivery unlocked on this order!')}</span>
                        </div>
                      )
                    )}

                    {/* Clean Dispatch Note */}
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      {vendorShippingNote
                        ? vendorShippingNote
                        : vendorDisplayName
                          ? t('shopUi.dispatchNoteVendor', { vendor: vendorDisplayName }, `Dispatched directly from fresh certified stock by ${vendorDisplayName}. Tracking ID is issued upon dispatch.`)
                          : t('shopUi.dispatchNote', 'Dispatched directly from fresh certified stock. Tracking ID is issued upon dispatch.')}
                    </p>
                  </div>
                );
              })()}

              {/* Receipt lines */}
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between gap-2.5 text-slate-500 dark:text-slate-400">
                  <span>{t('shopUi.cartSubtotal', 'Cart Subtotal')}</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">{curr}{subtotal.toFixed(2)}</span>
                </div>

                {discountAmount > 0 && (
                  <div className="flex justify-between items-center gap-2.5 text-emerald-600 dark:text-emerald-400">
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span className="truncate">{t('shopUi.couponSavings', 'Coupon Savings')}</span>
                      {appliedCoupon ? (
                        <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-500/10 shrink-0">{appliedCoupon}</span>
                      ) : null}
                    </span>
                    <span className="font-semibold tabular-nums shrink-0">-{curr}{discountAmount.toFixed(2)}</span>
                  </div>
                )}

                {/* Dynamic Vendor GST */}
                {vendorGstPercentage > 0 && (
                  vendorGstInclusive ? (
                    includedGstAmount > 0 && (
                      <div className="flex justify-between gap-2.5 text-slate-500 dark:text-slate-400">
                        <span>{t('shopUi.gstIncludedInMrp', { percent: vendorGstPercentage }, `GST (${vendorGstPercentage}% Included in MRP)`)}</span>
                        <span className="font-semibold text-slate-700 dark:text-slate-300 tabular-nums shrink-0">{t('shopUi.includedAmount', { amount: `${curr}${includedGstAmount.toFixed(2)}` }, `Included (${curr}${includedGstAmount.toFixed(2)})`)}</span>
                      </div>
                    )
                  ) : (
                    gstAmount > 0 && (
                      <div className="flex justify-between gap-2.5 text-slate-500 dark:text-slate-400">
                        <span>{t('shopUi.gstExclusive', { percent: vendorGstPercentage }, `GST (${vendorGstPercentage}% Exclusive)`)}</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums shrink-0">+{curr}{gstAmount.toFixed(2)}</span>
                      </div>
                    )
                  )
                )}

                <div className="flex justify-between items-start gap-2.5 text-slate-500 dark:text-slate-400">
                  <div className="min-w-0">
                    <span>{t('shopUi.standardShipping', 'Standard Shipping')}</span>
                    <span className="text-[11px] text-slate-400 dark:text-slate-500 block leading-snug mt-0.5">
                      {shippingFee === 0
                        ? t('shopUi.freeThresholdReached', { amount: `₹${vendorFreeThreshold}` }, `Free delivery threshold reached (≥ ₹${vendorFreeThreshold})`)
                        : t('shopUi.freeAboveThreshold', { amount: `₹${vendorFreeThreshold}`, below: `₹${vendorShippingBelowThreshold}` }, `Free on orders above ₹${vendorFreeThreshold} (₹${vendorShippingBelowThreshold} below)`)}
                    </span>
                  </div>
                  {shippingFee > 0 ? (
                    <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums shrink-0">+{curr}{shippingFee.toFixed(2)}</span>
                  ) : (
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">{t('shopUi.free', 'FREE')}</span>
                  )}
                </div>

                <div className="border-t border-slate-100 dark:border-slate-800 !my-3.5" />

                <div className="flex justify-between items-end gap-2.5">
                  <div className="min-w-0">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white block">{t('shopUi.totalPayable', 'Total Payable')}</span>
                    <span className="text-[11px] text-slate-400 dark:text-slate-500 block">
                      {t('shopUi.allTaxesIncluded', 'All taxes & delivery included')}
                    </span>
                  </div>
                  <span className="text-xl font-semibold text-slate-900 dark:text-white tabular-nums tracking-tight shrink-0">
                    {curr}{finalTotal.toFixed(2)}
                  </span>
                </div>

                {discountAmount > 0 && (
                  <div className="rounded-xl bg-emerald-50 dark:bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                    <Tag className="h-3.5 w-3.5 shrink-0" />
                    <span>{t('shopUi.youSave', { amount: `${curr}${discountAmount.toFixed(2)}` }, `You're saving ${curr}${discountAmount.toFixed(2)} on this order`)}</span>
                  </div>
                )}
              </div>
            </section>

            {/* Trust Badges */}
            <div className={`${cardCls} grid grid-cols-3 divide-x divide-slate-100 dark:divide-slate-800 py-3`}>
              <div className="px-2 flex flex-col items-center text-center gap-1.5">
                <Stethoscope className="h-4 w-4 text-primary dark:text-blue-300" />
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 leading-tight">{t('shopUi.doctorFormulated', 'Doctor Formulated & Certified')}</span>
              </div>
              <div className="px-2 flex flex-col items-center text-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-primary dark:text-blue-300" />
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 leading-tight">{t('shopUi.genuineSupplies', '100% Genuine Supplies')}</span>
              </div>
              <div className="px-2 flex flex-col items-center text-center gap-1.5">
                <Lock className="h-4 w-4 text-primary dark:text-blue-300" />
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 leading-tight">{t('shopUi.encryptedSsl', 'Encrypted 256-Bit SSL')}</span>
              </div>
            </div>

            {/* Sticky Checkout Bar — sits above the bottom nav */}
            <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+74px)] z-20 pt-1">
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 pl-4 shadow-sm flex items-center gap-2.5">
                <div className="min-w-0 shrink-0">
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 leading-none">{t('shopUi.toPay', 'To pay')}</p>
                  <p className="text-base font-semibold text-slate-900 dark:text-white tabular-nums leading-tight mt-1">{curr}{finalTotal.toFixed(2)}</p>
                </div>
                <button
                  onClick={handleCheckout}
                  disabled={loading || !isPincodeServiceable || postalCode.length !== 6 || stockValidation?.hasOutOfStock}
                  className={`flex-1 min-w-0 h-12 px-3 rounded-2xl text-xs font-semibold leading-tight transition-all flex items-center justify-center gap-2 active:scale-[0.99] ${
                    stockValidation?.hasOutOfStock
                      ? 'bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20 cursor-not-allowed'
                      : 'bg-primary hover:bg-primary-dark text-white cursor-pointer disabled:bg-slate-300 dark:disabled:bg-slate-700 disabled:text-white/90 disabled:cursor-not-allowed'
                  }`}
                >
                  {loading ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin shrink-0" />
                      <span className="line-clamp-2 text-center">{t('basket.processingOrder', 'Processing Order Securely...')}</span>
                    </>
                  ) : stockValidation?.hasOutOfStock ? (
                    <>
                      <AlertCircle className="h-4 w-4 text-rose-500 shrink-0" />
                      <span className="line-clamp-2 text-center">{t('basket.resolveOutOfStock', 'Resolve Out of Stock Items to Checkout')}</span>
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4 shrink-0" />
                      <span className="line-clamp-2 text-center">{t('basket.confirmAndPay', { amount: `${curr}${finalTotal.toFixed(2)}` }, `Confirm Order & Pay ${curr}${finalTotal.toFixed(2)}`)}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

        </div>
      )}
      </div>
    </div>
  );
};
