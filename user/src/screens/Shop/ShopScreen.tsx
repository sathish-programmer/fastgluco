import React, { useState, useEffect, useMemo, useRef } from 'react';
import { ArrowLeft, Search, SlidersHorizontal, AlertCircle, ShoppingCart, Package, MapPin, Plus, Minus, ChevronRight, ExternalLink, Check, X, Share2, Stethoscope, Truck, Tag, BookOpen, Star, LayoutGrid, Cherry, Salad, Leaf, Activity, Ribbon, Smile, CookingPot, Sprout, Brain, Flower, BadgeCheck , ArrowUpDown} from 'lucide-react';
import { BasketScreen } from './BasketScreen';
import { PincodeDeliveryChecker } from '../../components/PincodeDeliveryChecker';
import { ProductImageZoomShowcase } from '../../components/ProductImageZoomShowcase';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { sanitizeRichHtml } from '../../utils/sanitizeHtml';
import { apiFetch } from '../../utils/apiFetch';
import HealthBandPattern from '../../components/ui/HealthBandPattern';

interface ShopScreenProps {
  onBack?: () => void;
  onOpenOrders?: () => void;
  type?: 'Antioxidants' | 'SaferProducts' | string;
  defaultSearch?: string;
}

// Verified packaging & high-res book photography hosted on CDN
const VERIFIED_CLIENT_IMAGES: Record<string, string> = {
  'Multi Seed Dosa': 'https://res.cloudinary.com/dzexvqcnl/image/upload/v1739889943/squlpcnma8gkeojw5z7a.png',
  'Multi Seed Atta': 'https://res.cloudinary.com/dzexvqcnl/image/upload/v1739888457/xnjvdqb269yskfuxxc5h.png',
  'Coconut Flour': 'https://res.cloudinary.com/dzexvqcnl/image/upload/v1739890451/uthgww5i45nxxgr4prwk.png',
  'Dia Nutri Mix': 'https://res.cloudinary.com/dzexvqcnl/image/upload/v1775117318/x6va0pmgkbwk8nwnvpwo.jpg',
  'Energy Booster': 'https://res.cloudinary.com/dzexvqcnl/image/upload/v1775099153/w2ipxqvfu2r8sdiwhv8f.png',
  'Energy Booster Nutri Mix': 'https://res.cloudinary.com/dzexvqcnl/image/upload/v1775099153/w2ipxqvfu2r8sdiwhv8f.png',
  'Women Nutri Mix': 'https://res.cloudinary.com/dzexvqcnl/image/upload/v1775031738/nuxin2ynchkil57qucgc.jpg',
  'Women’s Health Nutri Mix': 'https://res.cloudinary.com/dzexvqcnl/image/upload/v1775031738/nuxin2ynchkil57qucgc.jpg',
  'Multi Seed Chakli': 'https://res.cloudinary.com/dzexvqcnl/image/upload/v1739891802/nmcwib3u8wjpjde7majb.png',
  'Mix Seed Dosa': 'https://res.cloudinary.com/dzexvqcnl/image/upload/v1739889943/squlpcnma8gkeojw5z7a.png',
  'Low-Carb Multi Seeds Atta': 'https://res.cloudinary.com/dzexvqcnl/image/upload/v1739888457/xnjvdqb269yskfuxxc5h.png',
  'The Antioxidant Save-Your-Life Cookbook': 'https://m.media-amazon.com/images/I/61i3mWj9I+L.jpg',
  'The Antioxidant Miracle: High-Performance Longevity': 'https://m.media-amazon.com/images/I/61i3mWj9I+L.jpg',
  'The Antioxidant Miracle': 'https://m.media-amazon.com/images/I/61i3mWj9I+L.jpg',
  'The Antioxidant Save-Your-Life Cookbook: 150 Nutritious High-Fiber, Low-Fat Recipes to Protect Yourself Against the Damaging Effects of Free Radicals (Jane Kinderlehrer Smart Food Series)': 'https://m.media-amazon.com/images/I/61i3mWj9I+L.jpg'
};

export const ProductImage: React.FC<{
  src?: string;
  apiUrl: string;
  className?: string;
  textClassName?: string;
  title?: string;
  category?: string;
}> = ({ src, apiUrl, className = "h-9 w-9 object-contain rounded-xl", textClassName = "text-3xl", title = "", category = "" }) => {
  const [error, setError] = useState(false);
  const { t } = useLanguage();

  // Filter out Amazon default placeholder icon (11Sa2OpQXzL.png is the grey box rotating arrow)
  const isAmazonPlaceholder = typeof src === 'string' && (src.includes('11Sa2OpQXzL') || src.includes('no-img') || src.includes('placeholder'));

  // Match against verified client image repository by exact or partial substring
  const matchedVerifiedImage = title
    ? (VERIFIED_CLIENT_IMAGES[title] ||
       Object.entries(VERIFIED_CLIENT_IMAGES).find(([k]) => title.toLowerCase().includes(k.toLowerCase()) || k.toLowerCase().includes(title.toLowerCase()))?.[1])
    : undefined;

  const resolvedSrc = (!isAmazonPlaceholder && src && src.trim() !== '') ? src : matchedVerifiedImage;

  if (resolvedSrc && !error) {
    const isEmoji = !resolvedSrc.startsWith('/') && !resolvedSrc.startsWith('http') && resolvedSrc.length <= 4;
    if (isEmoji) {
      return <span className={textClassName}>{resolvedSrc}</span>;
    }
    const baseUrl = apiUrl.endsWith('/api') ? apiUrl.slice(0, -4) : apiUrl;
    let fullUrl = resolvedSrc.startsWith('http') ? resolvedSrc : `${baseUrl}${resolvedSrc}`;
    if (fullUrl.includes('res.cloudinary.com') && fullUrl.includes('/image/upload/') && !fullUrl.includes('/image/upload/e_trim/')) {
      fullUrl = fullUrl.replace('/image/upload/', '/image/upload/e_trim/');
    }
    return (
      <img
        src={fullUrl}
        alt={title || t('productAlt', 'Product')}
        className={className}
        onError={() => setError(true)}
        loading="lazy"
        referrerPolicy="no-referrer"
      />
    );
  }

  // If Book category or book in title, render an elegant book cover card
  const isBook = (category && category.toLowerCase().includes('book')) || (title && title.toLowerCase().includes('book'));
  if (isBook) {
    return (
      <div className={`${className} bg-amber-50/60 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center p-3 relative overflow-hidden select-none`}>
        <div className="h-9 w-9 rounded-lg bg-amber-100/70 dark:bg-amber-500/10 flex items-center justify-center mb-1.5">
          <BookOpen className="h-5 w-5 text-amber-600 dark:text-amber-400" />
        </div>
        <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 text-center max-w-[120px] line-clamp-2 leading-tight">
          {title || 'Health Literature'}
        </span>
        <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400 mt-1">
          MitoReboot Library
        </span>
      </div>
    );
  }

  // Modern minimalist health & nutrition card placeholder
  const categoryLabel = category ? category.replace('MitoReboot ', '') : 'Functional Nutrition';

  return (
    <div className={`${className} bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center p-3 relative overflow-hidden select-none`}>
      <div className="h-9 w-9 rounded-lg bg-blue-50 text-primary dark:bg-blue-500/10 dark:text-blue-300 flex items-center justify-center mb-1.5">
        <BadgeCheck className="h-5 w-5" />
      </div>
      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 text-center max-w-[120px] truncate">
        {categoryLabel}
      </span>
      <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 mt-0.5">
        MitoReboot Verified
      </span>
    </div>
  );
};

export interface ShopItem {
  id: string;
  name: string;
  desc: string;
  price: number;
  image: string;
  category: string;
  subcategory?: string;
  brand?: string;
  images?: string[];
  shortDescription?: string;
  detailedDescription?: string;
  keyBenefits?: string[];
  healthBenefits?: string[];
  ingredients?: string[];
  usageInstructions?: string;
  suitableFor?: string;
  warnings?: string;
  storageInstructions?: string;
  doctorRecommended?: boolean;
  prescriptionRequired?: boolean;
  productTags?: string[];
  manufacturer?: string;
  countryOfOrigin?: string;
  productWeight?: string;
  sku?: string;
  variants?: { sku: string; name: string; price: number; stock: number }[];
  stock: number;
  discountPercent?: number;
  offerPrice?: number;
  regularPrice?: number;
  vendorId?: any;
  vendorSku?: string;
  buyOnAmazonUrl?: string;
  nutritionFacts?: Record<string, any>;
  allergens?: string[];
  fssaiNumber?: string;
}

// ---------- Presentation-only style tokens (shared design language) ----------
const SHOP_CARD = 'bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm';
const SHOP_INPUT = 'w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors';
const DETAIL_TAB_BASE = 'h-9 px-3.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap';
const DETAIL_TAB_ACTIVE = 'bg-white dark:bg-slate-900 text-primary dark:text-blue-300 shadow-sm';
const DETAIL_TAB_IDLE = 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100';

const ShopSectionTitle: React.FC<{ icon: React.ElementType; title: string; hint?: string; tone?: string }> = ({
  icon: Icon,
  title,
  hint,
  tone = 'text-primary bg-blue-50 dark:text-blue-300 dark:bg-blue-500/10'
}) => (
  <div className="flex items-center gap-2.5 mb-4 min-w-0">
    <span className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${tone}`}>
      <Icon className="h-[18px] w-[18px]" />
    </span>
    <div className="min-w-0">
      <h3 className="text-sm font-semibold text-slate-900 dark:text-white leading-tight">{title}</h3>
      {hint && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">{hint}</p>}
    </div>
  </div>
);

export const ShopScreen: React.FC<ShopScreenProps> = ({ onBack, onOpenOrders, type, defaultSearch }) => {
  const { t } = useLanguage();
  const { apiUrl, token, user, branding } = useAuth();
  const { showToast } = useToast();
  const curr = '₹';

  const [basket, setBasket] = useState<{ item: ShopItem; variantName?: string; qty: number }[]>(() => {
    try {
      const saved = localStorage.getItem('mitoreboot_health_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('mitoreboot_health_cart', JSON.stringify(basket));
    } catch (err) {
      console.error('Error saving cart:', err);
    }
  }, [basket]);

  const [showBasket, setShowBasket] = useState(false);
  const [products, setProducts] = useState<ShopItem[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters state
  const [search, setSearch] = useState(defaultSearch || '');
  const [selectedCategory, setSelectedCategory] = useState<string>(() => {
    if (!type || type === 'All') return 'All';
    if (type.toLowerCase() === 'saferproducts' || type.toLowerCase() === 'safer products') {
      return 'Environment safe products';
    }
    return type;
  });
  const [selectedBrand, setSelectedBrand] = useState<string>('All');
  const [minPrice, setMinPrice] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [onlyDoctorRecommended, setOnlyDoctorRecommended] = useState(false);
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [sortBy, setSortBy] = useState('newest');
  const [showFiltersPanel, setShowFiltersPanel] = useState(false);
  const [showSortSheet, setShowSortSheet] = useState(false);
  const [filterTab, setFilterTab] = useState<'price' | 'discount' | 'brand' | 'availability' | 'seller'>('price');
  const [priceBand, setPriceBand] = useState<string>('');
  const [minDiscount, setMinDiscount] = useState<number>(0);
  const [sellerFilter, setSellerFilter] = useState<'all' | 'mito' | 'amazon'>('all');
  const [bookSubcategory, setBookSubcategory] = useState<string>('All');
  const [showClinicalInfo, setShowClinicalInfo] = useState<boolean>(false);

  // Dynamic Partner Storefronts State
  const [storefronts, setStorefronts] = useState<Array<{
    _id: string;
    brandName: string;
    category: string;
    badge: string;
    title: string;
    description: string;
    storeUrl: string;
    shortlink?: string;
    highlights: string[];
    isActive: boolean;
  }>>([]);

  // Delivery Pincode Bar state
  const [userDeliveryPincode, setUserDeliveryPincode] = useState<string>(() => localStorage.getItem('user_delivery_pincode') || user?.addressPinCode || '560001');
  const [deliveryLocality, setDeliveryLocality] = useState<string>('');
  const [deliveryEstimate, setDeliveryEstimate] = useState<string>('');
  const [deliveryDate, setDeliveryDate] = useState<string>('');
  const [deliveryCourier, setDeliveryCourier] = useState<string>('');
  const [deliveryFee, setDeliveryFee] = useState<number>(0);
  const [isDeliveryServiceable, setIsDeliveryServiceable] = useState<boolean | null>(null);
  const [isEditingPincode, setIsEditingPincode] = useState<boolean>(false);
  const [tempPincodeInput, setTempPincodeInput] = useState<string>('');
  const [checkingPincode, setCheckingPincode] = useState<boolean>(false);
  const [availableStoreCoupons, setAvailableStoreCoupons] = useState<any[]>([]);

  // Fetch active store coupons for promo highlights
  useEffect(() => {
    apiFetch(`${apiUrl}/shop/coupons`, { auth: false })
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) setAvailableStoreCoupons(data);
      })
      .catch(err => console.error('Error fetching store coupons:', err));
  }, [apiUrl]);

  // Selected Product Detail View state
  const [selectedProduct, setSelectedProduct] = useState<ShopItem | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<any>(null);
  const [productReviews, setProductReviews] = useState<any[]>([]);
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  // Tab selection inside product detail view
  const [activeDetailTab, setActiveDetailTab] = useState<'overview' | 'benefits' | 'ingredients' | 'usage' | 'nutrition'>('overview');

  // Sync profile pincode if not manually overridden in localStorage
  useEffect(() => {
    if (!localStorage.getItem('user_delivery_pincode') && user?.addressPinCode) {
      setUserDeliveryPincode(user.addressPinCode);
    }
  }, [user?.addressPinCode]);

  const handleApplyPincode = async (codeToApply?: string, userLat?: number, userLon?: number) => {
    const code = (codeToApply || tempPincodeInput || userDeliveryPincode).toString().trim().replace(/\D/g, '');
    if (!code || code.length < 6) {
      showToast('Please enter a valid 6-digit pincode.', 'error');
      return;
    }

    setCheckingPincode(true);
    try {
      const res = await apiFetch(`${apiUrl}/shop/check-pincode`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          pincode: code,
          userLat,
          userLon,
          vendorSlug: 'arivu-foods',
          address: {
            line1: user?.addressLine1,
            city: user?.addressCity,
            state: user?.addressState
          }
        })
      });

      if (res.ok) {
        const data = await res.json();
        setUserDeliveryPincode(code);
        localStorage.setItem('user_delivery_pincode', code);
        setIsDeliveryServiceable(data.serviceable);
        setDeliveryFee(data.shippingFee || 0);
        setDeliveryEstimate(data.estimatedDeliveryTime || '');
        setDeliveryDate(data.estimatedDeliveryDate || '');
        setDeliveryCourier(data.courierPartner || '');
        setDeliveryLocality(data.localityName || data.city || '');
        setIsEditingPincode(false);
        showToast(data.message || `Delivery location updated to ${code}`, data.serviceable ? 'success' : 'info');
      }
    } catch (err) {
      console.error('Error applying pincode:', err);
      showToast('Network error checking pincode.', 'error');
    } finally {
      setCheckingPincode(false);
    }
  };

  useEffect(() => {
    if (userDeliveryPincode) {
      apiFetch(`${apiUrl}/shop/check-pincode`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          pincode: userDeliveryPincode,
          vendorSlug: 'arivu-foods',
          address: {
            line1: user?.addressLine1,
            city: user?.addressCity,
            state: user?.addressState
          }
        })
      })
        .then(res => res.json())
        .then(data => {
          setIsDeliveryServiceable(data.serviceable);
          setDeliveryFee(data.shippingFee || 0);
          setDeliveryEstimate(data.estimatedDeliveryTime || '');
          setDeliveryDate(data.estimatedDeliveryDate || '');
          setDeliveryCourier(data.courierPartner || '');
          setDeliveryLocality(data.localityName || data.city || '');
        })
        .catch(console.error);
    }
  }, [apiUrl, token, userDeliveryPincode, user]);

  useEffect(() => {
    if (selectedProduct && selectedProduct.id && selectedProduct.id !== 'undefined') {
      apiFetch(`${apiUrl}/shop/products/${selectedProduct.id}/reviews`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
        .then(res => res.ok ? res.json() : [])
        .then(data => setProductReviews(Array.isArray(data) ? data : []))
        .catch(err => console.error(err));
    } else {
      setProductReviews([]);
    }
  }, [selectedProduct, apiUrl, token]);

  useEffect(() => {
    fetchCategories();
    fetchStorefronts();
    fetchProducts();
  }, [selectedCategory, onlyDoctorRecommended, onlyAvailable, bookSubcategory]);

  // Real-time debounced backend search when typing (skips the first run: the filter effect above already loads products on mount)
  const searchEffectReadyRef = useRef(false);
  useEffect(() => {
    if (!searchEffectReadyRef.current) {
      searchEffectReadyRef.current = true;
      return;
    }
    const handler = setTimeout(() => {
      fetchProducts();
    }, 300);
    return () => clearTimeout(handler);
  }, [search]);

  // Load product details if product query param is in URL or changes via popstate
  useEffect(() => {
    const loadProductFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const prodId = params.get('product');
      if (prodId) {
        apiFetch(`${apiUrl}/shop/products/${prodId}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        })
          .then(r => r.ok ? r.json() : null)
          .then(data => {
            if (data) {
              const p = data.product || data;
              if (p && (p._id || p.id)) {
                const item: ShopItem = {
                  id: p._id || p.id,
                  name: p.name || 'Product',
                  desc: p.description || p.desc || '',
                  price: p.price || 0,
                  image: p.image || '',
                  category: p.category || 'General',
                  subcategory: p.subcategory,
                  brand: p.brand || '',
                  images: p.images || [],
                  shortDescription: p.shortDescription || '',
                  detailedDescription: p.detailedDescription || '',
                  keyBenefits: p.keyBenefits || [],
                  healthBenefits: p.healthBenefits || [],
                  ingredients: p.ingredients || [],
                  usageInstructions: p.usageInstructions || '',
                  suitableFor: p.suitableFor || '',
                  warnings: p.warnings || '',
                  storageInstructions: p.storageInstructions || '',
                  doctorRecommended: p.doctorRecommended || false,
                  prescriptionRequired: p.prescriptionRequired || false,
                  variants: p.variants || [],
                  stock: p.stock ?? 10,
                  discountPercent: p.discountPercent || 0,
                  offerPrice: p.offerPrice || 0,
                  regularPrice: p.regularPrice || p.price || 0,
                  vendorId: p.vendorId,
                  vendorSku: p.vendorSku,
                  buyOnAmazonUrl: p.buyOnAmazonUrl,
                  nutritionFacts: p.nutritionFacts,
                  allergens: p.allergens,
                  fssaiNumber: p.fssaiNumber
                };
                setSelectedProduct(item);
                if (item.variants && item.variants.length > 0) {
                  setSelectedVariant(item.variants[0]);
                } else {
                  setSelectedVariant(null);
                }
              }
            }
          })
          .catch(console.error);
      }
    };

    loadProductFromUrl();
    window.addEventListener('popstate', loadProductFromUrl);
    return () => window.removeEventListener('popstate', loadProductFromUrl);
  }, [apiUrl, token]);

  useEffect(() => {
    if (!type || type === 'All') {
      setSelectedCategory('All');
    } else if (type.toLowerCase() === 'saferproducts' || type.toLowerCase() === 'safer products') {
      setSelectedCategory('Environment safe products');
    } else {
      setSelectedCategory(type);
    }
  }, [type]);

  const fetchCategories = async () => {
    try {
      const res = await apiFetch(`${apiUrl}/shop/categories`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setCategories(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchStorefronts = async () => {
    try {
      const res = await apiFetch(`${apiUrl}/shop/storefronts`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setStorefronts(data);
      }
    } catch (e) {
      console.error('Error fetching storefronts:', e);
    }
  };

  const fetchProducts = async () => {
    setLoading(true);
    try {
      let url = `${apiUrl}/shop/products?sortBy=newest`;
      if (selectedCategory !== 'All') {
        url += `&category=${encodeURIComponent(selectedCategory)}`;
      }
      if (selectedCategory === 'Books' && bookSubcategory !== 'All') {
        url += `&subcategory=${encodeURIComponent(bookSubcategory)}`;
      }
      if (onlyDoctorRecommended) {
        url += `&doctorRecommended=true`;
      }
      if (onlyAvailable) {
        url += `&available=true`;
      }
      if (search) {
        url += `&search=${encodeURIComponent(search)}`;
      }
      url += `&_t=${Date.now()}`;

      const res = await apiFetch(url, {
        headers: { 'Authorization': `Bearer ${token}` },
        cache: 'no-store'
      });
      if (res.ok) {
        const data = await res.json();
        const mapped = data.map((d: any) => ({
          id: d._id,
          name: d.name,
          desc: d.description,
          price: d.price,
          image: d.image,
          category: d.category,
          subcategory: d.subcategory,
          brand: d.brand,
          images: d.images,
          shortDescription: d.shortDescription,
          detailedDescription: d.detailedDescription,
          keyBenefits: d.keyBenefits,
          healthBenefits: d.healthBenefits,
          ingredients: d.ingredients,
          usageInstructions: d.usageInstructions,
          suitableFor: d.suitableFor,
          warnings: d.warnings,
          storageInstructions: d.storageInstructions,
          doctorRecommended: d.doctorRecommended,
          prescriptionRequired: d.prescriptionRequired,
          variants: d.variants,
          stock: d.stock,
          discountPercent: d.discountPercent,
          offerPrice: d.offerPrice,
          regularPrice: d.regularPrice,
          vendorId: d.vendorId,
          vendorSku: d.vendorSku,
          buyOnAmazonUrl: d.buyOnAmazonUrl,
          nutritionFacts: d.nutritionFacts,
          allergens: d.allergens,
          fssaiNumber: d.fssaiNumber
        }));
        setProducts(mapped);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchProducts();
  };

  const addToBasket = (item: ShopItem, variantName?: string) => {
    let limitStock = Number(item.stock ?? 0);

    if (variantName && item.variants && item.variants.length > 0) {
      const v = item.variants.find(x => x.name === variantName);
      limitStock = v ? Number(v.stock ?? 0) : 0;
    } else if (!variantName && item.variants && item.variants.length > 0) {
      limitStock = item.variants.reduce((acc, v) => acc + Number(v.stock ?? 0), 0);
    }

    if (limitStock <= 0) {
      showToast(`${item.name}${variantName ? ` (${variantName})` : ''} is currently out of stock.`, 'error');
      return;
    }

    setBasket(prev => {
      const existing = prev.find(p => p.item.id === item.id && p.variantName === variantName);
      if (existing) {
        if (existing.qty >= limitStock) {
          showToast(`Cannot add more. Limit of ${limitStock} items in stock reached.`, 'info');
          return prev;
        }
        return prev.map(p => (p.item.id === item.id && p.variantName === variantName) ? { ...p, qty: p.qty + 1 } : p);
      }
      return [...prev, { item, variantName, qty: 1 }];
    });

    showToast(`${item.name}${variantName ? ` (${variantName})` : ''} added to basket`, 'success');
  };

  // Dynamic + Curated category chips with clean visual icons
  const categoryList = useMemo(() => {
    const defaultChips = [
      { id: 'All', label: 'All Products', icon: LayoutGrid, tint: 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400' },
      { id: 'Books', label: 'Books', icon: BookOpen, tint: 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400' },
      { id: 'Antioxidants', label: 'Antioxidants', icon: Cherry, tint: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400' },
      { id: 'Pesticide free food', label: 'Clean Food', icon: Salad, tint: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400' },
      { id: 'Arivu in nutrition', label: 'Nutrition', icon: Leaf, tint: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400' },
      { id: 'Glucose monitoring', label: 'Glucose Monitors', icon: Activity, tint: 'bg-pink-50 text-pink-600 dark:bg-pink-500/15 dark:text-pink-400' },
      { id: 'Cancer support wig', label: 'Cancer Care & Wigs', icon: Ribbon, tint: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400' },
      { id: 'Dental health', label: 'Dental Care', icon: Smile, tint: 'bg-cyan-50 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-400' },
      { id: 'Safe kitchen', label: 'Safe Kitchen', icon: CookingPot, tint: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400' },
      { id: 'Environment safe products', label: 'Safe Living', icon: Sprout, tint: 'bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400' },
    ];
    const extra = categories
      .map(c => typeof c === 'string' ? c : c?.name)
      .filter((name): name is string => Boolean(name && !defaultChips.some(d => d.id === name)))
      .map(name => ({ id: name, label: name, icon: Tag, tint: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' }));
    return [...defaultChips, ...extra];
  }, [categories]);

  // Our own products (not Amazon links): only these use our delivery/pincode
  const hasOwnProducts = useMemo(() => products.some(p => !p.buyOnAmazonUrl), [products]);

  // Instant real-time multi-word client-side filter with smart fallback
  const searchedProducts = useMemo(() => {
    let list = products;
    if (selectedCategory === 'Books' && bookSubcategory !== 'All') {
      list = list.filter((item) => item.subcategory === bookSubcategory);
    }
    if (!search.trim()) return list;
    const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);

    // 1. Strict multi-word matching (all terms match)
    const strict = list.filter((item) => {
      const searchable = `${item.name} ${item.desc || ''} ${item.shortDescription || ''} ${item.brand || ''} ${item.category || ''} ${item.subcategory || ''} ${item.variants?.map((v) => v.name).join(' ') || ''}`.toLowerCase();
      return terms.every((term) => searchable.includes(term));
    });

    if (strict.length > 0) return strict;

    // 2. Intelligent semantic fallback: if strict returns 0, match any significant search term (>= 3 chars)
    const significantTerms = terms.filter((t) => t.length >= 3);
    if (significantTerms.length === 0) return [];

    return list.filter((item) => {
      const searchable = `${item.name} ${item.desc || ''} ${item.shortDescription || ''} ${item.brand || ''} ${item.category || ''} ${item.subcategory || ''} ${item.variants?.map((v) => v.name).join(' ') || ''}`.toLowerCase();
      return significantTerms.some((term) => searchable.includes(term));
    });
  }, [products, search, selectedCategory, bookSubcategory]);

  // Sale price shown on the card (first variant, after discount) — used for price filters and sorting
  const cardPrice = (item: ShopItem) => {
    let base = Number(item.price || item.regularPrice || 0);
    if (item.variants && item.variants.length > 0) base = Number(item.variants[0].price || 0);
    const d = Number(item.discountPercent || 0);
    return d > 0 ? base * (1 - d / 100) : base;
  };

  const PRICE_BANDS: Record<string, [number, number]> = {
    u250: [0, 250],
    '250-500': [250, 500],
    '500-1000': [500, 1000],
    '1000+': [1000, Infinity],
  };

  const displayedProducts = useMemo(() => {
    const min = minPrice ? Number(minPrice) : null;
    const max = maxPrice ? Number(maxPrice) : null;
    const band = priceBand ? PRICE_BANDS[priceBand] : null;
    const list = searchedProducts.filter((item) => {
      const price = cardPrice(item);
      if (band && (price < band[0] || price >= band[1])) return false;
      if (min !== null && !Number.isNaN(min) && price < min) return false;
      if (max !== null && !Number.isNaN(max) && price > max) return false;
      if (minDiscount > 0 && Number(item.discountPercent || 0) < minDiscount) return false;
      if (selectedBrand !== 'All' && item.brand !== selectedBrand) return false;
      if (sellerFilter === 'amazon' && !item.buyOnAmazonUrl) return false;
      if (sellerFilter === 'mito' && item.buyOnAmazonUrl) return false;
      return true;
    });
    if (sortBy === 'newest') return list; // Featured: keep the store's own order
    const sorted = [...list];
    const time = (it: any) => (it.createdAt ? new Date(it.createdAt).getTime() : 0);
    sorted.sort((a, b) => {
      switch (sortBy) {
        case 'price_asc': return cardPrice(a) - cardPrice(b);
        case 'price_desc': return cardPrice(b) - cardPrice(a);
        case 'discount': return Number(b.discountPercent || 0) - Number(a.discountPercent || 0);
        case 'latest': return time(b) - time(a);
        case 'name_az': return (a.name || '').localeCompare(b.name || '');
        default: return 0;
      }
    });
    return sorted;
  }, [searchedProducts, priceBand, minPrice, maxPrice, minDiscount, selectedBrand, sellerFilter, sortBy]);

  const SORT_OPTIONS = [
    { id: 'newest', label: t('shopUi.sortFeatured', 'Featured') },
    { id: 'price_asc', label: t('shopUi.sortPriceLowHigh', 'Price: Low-High') },
    { id: 'price_desc', label: t('shopUi.sortPriceHighLow', 'Price: High-Low') },
    { id: 'discount', label: t('shopUi.sortDiscount', 'Biggest discount') },
    { id: 'latest', label: t('shopUi.sortNewest', 'Newest first') },
    { id: 'name_az', label: t('shopUi.sortNameAz', 'Name: A to Z') },
  ];
  const SORT_SHORT: Record<string, string> = {
    newest: t('shopUi.sortFeatured', 'Featured'),
    price_asc: t('shopUi.sortShortPriceUp', 'Price ↑'),
    price_desc: t('shopUi.sortShortPriceDown', 'Price ↓'),
    discount: t('shopUi.sortShortDiscount', 'Discount'),
    latest: t('shopUi.sortShortNewest', 'Newest'),
    name_az: t('shopUi.sortShortAz', 'A–Z'),
  };
  const currentSortLabel = SORT_SHORT[sortBy] || SORT_SHORT.newest;

  const priceBandLabel = (id: string) => ({
    u250: t('shopUi.priceUnder', { amount: `${curr}250` }, 'Under {{amount}}'),
    '250-500': `${curr}250 – ${curr}500`,
    '500-1000': `${curr}500 – ${curr}1000`,
    '1000+': t('shopUi.priceAbove', { amount: `${curr}1000` }, 'Above {{amount}}'),
  } as Record<string, string>)[id] || id;

  // Active filter chips (shown under the sort row, each removable)
  const activeFilterChips: { key: string; label: string; clear: () => void }[] = [
    ...(priceBand ? [{ key: 'band', label: priceBandLabel(priceBand), clear: () => setPriceBand('') }] : []),
    ...(minPrice || maxPrice ? [{ key: 'range', label: `${minPrice ? curr + minPrice : curr + '0'} – ${maxPrice ? curr + maxPrice : '∞'}`, clear: () => { setMinPrice(''); setMaxPrice(''); } }] : []),
    ...(minDiscount > 0 ? [{ key: 'disc', label: t('shopUi.discountOrMore', { percent: minDiscount }, '{{percent}}% off or more'), clear: () => setMinDiscount(0) }] : []),
    ...(selectedBrand !== 'All' ? [{ key: 'brand', label: selectedBrand, clear: () => setSelectedBrand('All') }] : []),
    ...(sellerFilter !== 'all' ? [{ key: 'seller', label: sellerFilter === 'amazon' ? t('shopUi.sellerAmazon', 'Buy on Amazon') : t('shopUi.sellerMito', 'Delivered by MitoReboot'), clear: () => setSellerFilter('all') }] : []),
    ...(onlyAvailable ? [{ key: 'stock', label: t('shopUi.inStock', 'In Stock'), clear: () => setOnlyAvailable(false) }] : []),
    ...(onlyDoctorRecommended ? [{ key: 'dr', label: t('shopUi.drFormulated', 'Dr. Formulated'), clear: () => setOnlyDoctorRecommended(false) }] : []),
  ];
  const sheetFilterCount = activeFilterChips.filter((c) => c.key !== 'stock' && c.key !== 'dr').length + (onlyAvailable ? 1 : 0) + (onlyDoctorRecommended ? 1 : 0);
  const clearAllFilters = () => {
    setPriceBand(''); setMinPrice(''); setMaxPrice(''); setMinDiscount(0);
    setSelectedBrand('All'); setSellerFilter('all'); setOnlyAvailable(false); setOnlyDoctorRecommended(false);
  };

  const updateItemQty = (itemId: string, delta: number, variantName?: string) => {
    setBasket(prev => {
      const existing = prev.find(p => p.item.id === itemId && p.variantName === variantName);
      if (!existing) return prev;
      const newQty = existing.qty + delta;
      if (newQty <= 0) {
        return prev.filter(p => !(p.item.id === itemId && p.variantName === variantName));
      }
      return prev.map(p => (p.item.id === itemId && p.variantName === variantName) ? { ...p, qty: newQty } : p);
    });
  };

  const getItemQtyInCart = (itemId: string, variantName?: string) => {
    const found = basket.find(p => p.item.id === itemId && p.variantName === variantName);
    return found ? found.qty : 0;
  };

  const totalItems = basket.reduce((sum, item) => sum + item.qty, 0);

  const getProductPrices = (item: ShopItem, variantName?: string) => {
    if (!item) {
      return { regularPrice: 0, finalPrice: 0, discountPercent: 0 };
    }
    let basePrice = Number(item.price || item.regularPrice || 0);
    if (variantName && item.variants) {
      const v = item.variants.find(x => x.name === variantName);
      if (v) basePrice = Number(v.price || 0);
    } else if (!variantName && item.variants && item.variants.length > 0) {
      basePrice = Number(item.variants[0].price || 0);
    }

    const discountPercent = Number(item.discountPercent || 0);
    const finalPrice = discountPercent > 0 ? basePrice * (1 - discountPercent / 100) : basePrice;
    return {
      regularPrice: basePrice,
      finalPrice: Number((finalPrice || 0).toFixed(2)),
      discountPercent
    };
  };

  const distinctBrands = Array.from(new Set(products.map(p => p.brand).filter(Boolean))) as string[];

  const scrollToScreenTop = () => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    const mainEl = document.querySelector('main');
    if (mainEl) mainEl.scrollTop = 0;
    const scrollables = document.querySelectorAll('.overflow-y-auto, .overflow-y-scroll, .shop-screen-container');
    scrollables.forEach(el => {
      el.scrollTop = 0;
    });
  };

  const openProductDetails = (item: ShopItem) => {
    if (item.buyOnAmazonUrl) {
      window.open(item.buyOnAmazonUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    setSelectedProduct(item);
    setActiveImageIndex(0);
    setActiveDetailTab('overview');
    window.history.pushState({}, '', `?product=${item.id}`);
    if (item.variants && item.variants.length > 0) {
      setSelectedVariant(item.variants[0]);
    } else {
      setSelectedVariant(null);
    }
    scrollToScreenTop();
  };

  // Ensure product details always starts scrolled to the very top
  useEffect(() => {
    if (selectedProduct) {
      scrollToScreenTop();
      const raf = requestAnimationFrame(() => {
        scrollToScreenTop();
      });
      const timer = setTimeout(() => {
        scrollToScreenTop();
      }, 50);
      return () => {
        cancelAnimationFrame(raf);
        clearTimeout(timer);
      };
    }
  }, [selectedProduct]);

  const closeProductDetails = () => {
    setSelectedProduct(null);
    if (window.location.search.includes('product=')) {
      const url = new URL(window.location.href);
      url.searchParams.delete('product');
      window.history.replaceState({}, '', url.pathname + url.search);
    }
  };

  // Hardware back button / popstate handling
  useEffect(() => {
    const handleBackButtonEvent = (e: Event) => {
      if (showBasket) {
        e.preventDefault();
        if ('stopImmediatePropagation' in e) e.stopImmediatePropagation();
        setShowBasket(false);
        return;
      }
      if (selectedProduct) {
        e.preventDefault();
        if ('stopImmediatePropagation' in e) e.stopImmediatePropagation();
        closeProductDetails();
        return;
      }
    };

    (window as any).shopSubViewActive = !!(showBasket || selectedProduct);
    window.addEventListener('appBackButton', handleBackButtonEvent);
    window.addEventListener('popstate', handleBackButtonEvent);
    return () => {
      (window as any).shopSubViewActive = false;
      window.removeEventListener('appBackButton', handleBackButtonEvent);
      window.removeEventListener('popstate', handleBackButtonEvent);
    };
  }, [showBasket, selectedProduct]);

  if (showBasket) {
    return <BasketScreen onBack={() => setShowBasket(false)} basket={basket} setBasket={setBasket} />;
  }

  // ==========================================
  // PRODUCT DETAILS PAGE VIEW (Only for internal vendor products like Arivu Foods)
  // ==========================================
  if (selectedProduct && !selectedProduct.buyOnAmazonUrl) {
    const currentStock = selectedVariant
      ? Number(selectedVariant.stock ?? 0)
      : (selectedProduct.variants && selectedProduct.variants.length > 0)
        ? selectedProduct.variants.reduce((acc, v) => acc + (Number(v.stock) || 0), 0)
        : Number(selectedProduct.stock ?? 0);
    const isOutOfStock = currentStock <= 0;
    const { regularPrice, finalPrice, discountPercent } = getProductPrices(selectedProduct, selectedVariant?.name);

    const allGalleryImages = Array.from(new Set([
      selectedProduct.image,
      ...(selectedProduct.images || [])
    ])).filter(img => img && !img.startsWith('💊') && img.length > 4);

    const activeImageSrc = allGalleryImages.length > 0
      ? (allGalleryImages[activeImageIndex] || allGalleryImages[0])
      : selectedProduct.image;

    const savingsAmount = regularPrice - finalPrice;
    const avgRating = productReviews.length > 0
      ? (productReviews.reduce((sum, r) => sum + r.rating, 0) / productReviews.length).toFixed(1)
      : null;

    return (
      <div className="shop-screen-container min-h-screen bg-slate-50 dark:bg-slate-950 font-sans antialiased text-slate-800 dark:text-slate-100 transition-colors duration-300 pb-[calc(env(safe-area-inset-bottom)+176px)] md:pb-28">

        {/* Sticky Header Bar */}
        <div className="sticky top-0 z-30 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-5xl mx-auto px-4 py-2.5 flex items-center justify-between gap-2.5">
            <button
              onClick={closeProductDetails}
              aria-label={t('shop.backToStore', 'Back to Store')}
              className="h-10 min-w-[40px] px-2.5 sm:px-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center justify-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-95 transition-all cursor-pointer shrink-0"
            >
              <ArrowLeft className="h-[18px] w-[18px]" />
              <span className="hidden sm:inline">{t('shop.backToStore', 'Back to Store')}</span>
            </button>

            <div className="min-w-0 flex-1 px-1">
              <span className="text-[11px] font-semibold text-primary dark:text-blue-300 block truncate leading-tight">
                {selectedProduct.category}
              </span>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate leading-tight">
                {selectedProduct.name}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => {
                  const url = `${window.location.origin}${window.location.pathname}?product=${selectedProduct.id}`;
                  navigator.clipboard.writeText(url);
                  showToast('Product link copied to clipboard!', 'success');
                }}
                className="h-10 min-w-[40px] px-2.5 sm:px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 rounded-xl flex items-center justify-center gap-1.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-95 transition-all cursor-pointer"
                title={t('shopUi.shareProductLink', 'Share product link')}
                aria-label={t('shopUi.shareProductLink', 'Share product link')}
              >
                <Share2 className="h-4 w-4 text-primary dark:text-blue-300" />
                <span className="hidden sm:inline">{t('shopUi.share', 'Share')}</span>
              </button>

              {branding.enableExternalPayments !== false && (
                <button
                  onClick={() => setShowBasket(true)}
                  aria-label={t('shopUi.basket', 'Basket')}
                  className="relative h-10 min-w-[40px] px-2.5 sm:px-3.5 bg-primary hover:bg-primary-dark text-white rounded-xl flex items-center justify-center gap-2 text-xs font-bold active:scale-95 transition-all cursor-pointer"
                >
                  <ShoppingCart className="h-[18px] w-[18px]" />
                  <span className="hidden sm:inline">{t('shopUi.basket', 'Basket')}</span>
                  {totalItems > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-rose-500 text-white text-[11px] font-bold leading-5 text-center ring-2 ring-white dark:ring-slate-900">
                      {totalItems}
                    </span>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="px-4 max-w-5xl mx-auto pt-3 space-y-3">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">

            {/* Left Column: Image Showcase */}
            <div className={`${SHOP_CARD} lg:col-span-5 p-3 sm:p-4 flex flex-col items-center lg:sticky lg:top-20`}>
              <ProductImageZoomShowcase
                activeImageSrc={activeImageSrc}
                allGalleryImages={allGalleryImages}
                activeImageIndex={activeImageIndex}
                onSelectImageIndex={setActiveImageIndex}
                apiUrl={apiUrl}
                productName={selectedProduct.name}
                category={selectedProduct.category}
                discountPercent={discountPercent}
                verifiedImagesMap={VERIFIED_CLIENT_IMAGES}
              />
            </div>

            {/* Right Column: Information, Pricing, & Controls */}
            <div className="lg:col-span-7 flex flex-col gap-4">
              <div className={`${SHOP_CARD} p-4 sm:p-4`}>
                {/* Brand & Category Navigation Pill */}
                <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
                  <span className="text-[11px] font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-500/10 px-2 py-0.5 rounded-md">
                    {selectedProduct.brand || 'MitoReboot Nutrition'}
                  </span>
                  {selectedProduct.category && (
                    <>
                      <span className="text-slate-300 dark:text-slate-700">•</span>
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {selectedProduct.category}
                      </span>
                    </>
                  )}
                  {selectedProduct.subcategory && (
                    <>
                      <span className="text-slate-300 dark:text-slate-700">•</span>
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {selectedProduct.subcategory}
                      </span>
                    </>
                  )}
                  {selectedProduct.doctorRecommended && !selectedProduct.buyOnAmazonUrl && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 rounded-full">
                      <Stethoscope className="h-3 w-3" /> {t('shopUi.doctorFormulated', 'Doctor Formulated')}
                    </span>
                  )}
                </div>

                {/* Product Name */}
                <h1 className="text-base sm:text-xl font-semibold text-slate-900 dark:text-white leading-tight">
                  {selectedProduct.name}
                </h1>

                {/* Reviews & Verification Snippet (Only show if real reviews exist from API) */}
                {productReviews.length > 0 ? (
                  <div className="flex items-center flex-wrap gap-2 mt-2.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-500/15 px-2 py-0.5">
                      <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-400" />
                      <span className="text-xs font-bold text-amber-700 dark:text-amber-300">{avgRating}</span>
                    </span>
                    <div className="flex items-center text-amber-400 text-xs">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <span key={i} className={i < Math.round(Number(avgRating)) ? 'opacity-100' : 'opacity-20'}>★</span>
                      ))}
                    </div>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      ({productReviews.length} {productReviews.length === 1 ? t('shopUi.review', 'review') : t('shopUi.reviews', 'reviews')})
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 rounded-full">
                      <Check className="h-3 w-3 stroke-[3]" /> {t('shopUi.verifiedClinicalGrade', 'Verified Clinical Grade')}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center flex-wrap gap-2 mt-2.5">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 rounded-full">
                      <Check className="h-3 w-3 stroke-[3]" /> {t('shopUi.verifiedClinicalGrade', 'Verified Clinical Grade')}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">{t('shopUi.genuinePartnerBatch', '100% Genuine Partner Batch')}</span>
                  </div>
                )}

                {/* Real Dynamic Key Feature Chips from Partner API */}
                {selectedProduct.keyBenefits && selectedProduct.keyBenefits.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-3.5">
                    {selectedProduct.keyBenefits.map((feature: string, idx: number) => (
                      <span key={idx} className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-full">
                        <Check className="h-3 w-3 text-emerald-500 stroke-[3] shrink-0" />
                        {feature}
                      </span>
                    ))}
                  </div>
                )}

                {/* Concise 1-2 sentence lead (full description in Overview tab) */}
                {selectedProduct.shortDescription && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 leading-relaxed line-clamp-2">
                    {selectedProduct.shortDescription.replace(/<[^>]*>/g, '')}
                  </p>
                )}
              </div>

              {/* Clean Modern Price & Purchase Box */}
              <div className={`${SHOP_CARD} overflow-hidden`}>
                {/* Price and Stock row */}
                <div className="bg-blue-50 dark:bg-slate-900 border-b border-blue-100 dark:border-slate-800 text-slate-900 dark:text-white p-4 sm:p-4 flex items-start justify-between flex-wrap gap-2">
                  <div className="min-w-0">
                    <div className="flex items-baseline flex-wrap gap-x-2.5 gap-y-1">
                      <span className="text-2xl font-bold text-slate-900 dark:text-white leading-none tabular-nums">
                        {curr}{finalPrice.toFixed(0)}
                      </span>
                      {discountPercent > 0 && (
                        <span className="text-sm text-slate-400 line-through font-medium">
                          {curr}{regularPrice.toFixed(0)}
                        </span>
                      )}
                      {discountPercent > 0 && (
                        <span className="bg-emerald-500 text-white font-semibold text-[11px] px-2 py-0.5 rounded-full">
                          {t('shopUi.saveAmountPercent', { amount: `${curr}${savingsAmount.toFixed(0)}`, percent: discountPercent }, 'Save {{amount}} ({{percent}}% OFF)')}
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-500 dark:text-slate-400 block mt-2">
                      {t('shopUi.taxesDispatchNote', { brand: selectedProduct.brand || 'Partner' }, 'Inclusive of all taxes • Freshly milled & dispatched by {{brand}}')}
                    </span>

                    {/* Applicable Coupon Offer Pill */}
                    {(() => {
                      const matchingCoupon = availableStoreCoupons.find(c =>
                        (c.isGlobal || c.brand === selectedProduct.brand) && c.code !== 'FREE100'
                      );
                      if (!matchingCoupon) return null;
                      return (
                        <div className="mt-3 inline-flex items-center gap-1.5 px-2.5 py-1 bg-white dark:bg-slate-800 border border-dashed border-emerald-300 rounded-lg text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          <Tag className="h-3.5 w-3.5" />
                          <span>{t('shopUi.specialOfferUseCode', 'Special Offer: Use code')} <span className="font-mono font-bold">{matchingCoupon.code}</span></span>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Stock Indicator */}
                  <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white border border-slate-200 dark:bg-slate-800 dark:border-slate-700 ${
                    isOutOfStock
                      ? 'text-rose-700'
                      : 'text-emerald-700'
                  }`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${isOutOfStock ? 'bg-rose-500' : 'bg-emerald-500'}`} />
                    <span>{isOutOfStock ? t('shopUi.soldOut', 'Sold Out') : t('shopUi.inStockReadyToShip', 'In Stock • Ready to Ship')}</span>
                  </span>
                </div>

                <div className="p-4 sm:p-4 space-y-3 empty:hidden">
                {/* Pack / Variant Selector */}
                {selectedProduct.variants && selectedProduct.variants.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('shopUi.selectWeightPack', 'Select Weight / Pack')}</span>
                      {selectedVariant && (
                        <span className="text-xs font-semibold text-primary dark:text-blue-300">{selectedVariant.name}</span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {selectedProduct.variants.map((v, idx) => {
                        const isSelected = selectedVariant?.sku === v.sku;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setSelectedVariant(v)}
                            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-left border transition-all cursor-pointer flex items-center gap-2 active:scale-95 ${
                              isSelected
                                ? 'bg-blue-50 dark:bg-blue-500/10 border-primary dark:border-blue-400 text-primary dark:text-blue-200'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
                            }`}
                          >
                            {isSelected && <Check className="h-3.5 w-3.5 stroke-[3] shrink-0" />}
                            <span className="flex flex-col leading-tight">
                              <span className="text-xs font-bold">{v.name}</span>
                              <span className="text-[11px] font-medium opacity-80">{curr}{v.price.toFixed(0)}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Immediate Action Buttons (Add to Cart & Buy Now) — all widths; phones also get the sticky bar below */}
                {branding.enableExternalPayments !== false && (
                  <div className="flex flex-row gap-2.5 sm:gap-2.5">
                    {selectedProduct.buyOnAmazonUrl ? (
                      <a
                        href={selectedProduct.buyOnAmazonUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 h-10 bg-amber-400 hover:bg-amber-500 text-slate-950 rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                      >
                        <span>{t('shopUi.buyOnAmazon', 'Buy on Amazon')}</span>
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    ) : isOutOfStock ? (
                      <div className="flex-1 h-10 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 rounded-xl text-sm font-semibold flex items-center justify-center gap-2">
                        <AlertCircle className="h-4 w-4" />
                        <span>{t('shopUi.currentlyOutOfStock', 'Currently Out of Stock')}</span>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => addToBasket(selectedProduct, selectedVariant?.name)}
                          className="flex-1 h-12 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                        >
                          <ShoppingCart className="h-4 w-4" />
                          <span>{t('shop.addToOrderBasket', 'Add to Cart')}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            addToBasket(selectedProduct, selectedVariant?.name);
                            setShowBasket(true);
                          }}
                          className="flex-1 h-12 bg-primary hover:bg-primary-dark text-white rounded-2xl text-sm font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                        >
                          <span>{t('shopUi.buyNow', 'Buy Now')}</span>
                        </button>
                      </>
                    )}
                  </div>
                )}
                </div>
              </div>

              {/* Delivery Pincode Checker */}
              <PincodeDeliveryChecker
                apiUrl={apiUrl}
                token={token}
                cartAmount={finalPrice}
                vendorSlug={selectedProduct.brand === 'Arivu Foods' || selectedProduct.vendorSku ? 'arivu-foods' : undefined}
                onShippingFeeCalculated={(fee, serviceable, code, estimate, courier, date) => {
                  setUserDeliveryPincode(code);
                  setIsDeliveryServiceable(serviceable);
                  setDeliveryFee(fee);
                  setDeliveryEstimate(estimate);
                  if (courier) setDeliveryCourier(courier);
                  if (date) setDeliveryDate(date);
                }}
              />

              {/* Structured Information Tabs */}
              <div className={`${SHOP_CARD} p-3 sm:p-4 space-y-3`}>
                <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl gap-1 overflow-x-auto no-scrollbar scrollbar-none">
                  <button
                    onClick={() => setActiveDetailTab('overview')}
                    className={`${DETAIL_TAB_BASE} ${activeDetailTab === 'overview' ? DETAIL_TAB_ACTIVE : DETAIL_TAB_IDLE}`}
                  >
                    {t('shopUi.tabOverview', 'Overview')}
                  </button>
                  {selectedProduct.keyBenefits && selectedProduct.keyBenefits.length > 0 && (
                    <button
                      onClick={() => setActiveDetailTab('benefits')}
                      className={`${DETAIL_TAB_BASE} ${activeDetailTab === 'benefits' ? DETAIL_TAB_ACTIVE : DETAIL_TAB_IDLE}`}
                    >
                      {t('shopUi.tabKeyBenefits', 'Key Benefits')}
                    </button>
                  )}
                  {selectedProduct.ingredients && selectedProduct.ingredients.length > 0 && (
                    <button
                      onClick={() => setActiveDetailTab('ingredients')}
                      className={`${DETAIL_TAB_BASE} ${activeDetailTab === 'ingredients' ? DETAIL_TAB_ACTIVE : DETAIL_TAB_IDLE}`}
                    >
                      {t('shopUi.tabIngredients', 'Ingredients')}
                    </button>
                  )}
                  {selectedProduct.usageInstructions && (
                    <button
                      onClick={() => setActiveDetailTab('usage')}
                      className={`${DETAIL_TAB_BASE} ${activeDetailTab === 'usage' ? DETAIL_TAB_ACTIVE : DETAIL_TAB_IDLE}`}
                    >
                      {t('shopUi.tabUsage', 'Usage & Directions')}
                    </button>
                  )}
                  {selectedProduct.nutritionFacts && Object.keys(selectedProduct.nutritionFacts).length > 0 && (
                    <button
                      onClick={() => setActiveDetailTab('nutrition')}
                      className={`${DETAIL_TAB_BASE} ${activeDetailTab === 'nutrition' ? DETAIL_TAB_ACTIVE : DETAIL_TAB_IDLE}`}
                    >
                      {t('shopUi.tabNutrition', 'Nutrition Facts')}
                    </button>
                  )}
                </div>

                {/* Tab Content Display */}
                <div className="px-1 pb-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {activeDetailTab === 'overview' && (
                    selectedProduct.detailedDescription ? (
                      <div
                        className="space-y-2 [&_p]:mb-2 [&_strong]:font-bold [&_strong]:text-slate-800 dark:[&_strong]:text-slate-100 [&_ul]:list-disc [&_ul]:ml-4 [&_ol]:list-decimal [&_ol]:ml-4"
                        dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(selectedProduct.detailedDescription) }}
                      />
                    ) : selectedProduct.shortDescription ? (
                      <div
                        className="space-y-2 leading-relaxed"
                        dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(selectedProduct.shortDescription) }}
                      />
                    ) : (
                      <p>{selectedProduct.desc || 'High quality therapeutic grade health formulation curated by clinical nutritionists.'}</p>
                    )
                  )}

                  {activeDetailTab === 'benefits' && selectedProduct.keyBenefits && (
                    <ul className="space-y-2.5">
                      {selectedProduct.keyBenefits.map((b, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="h-5 w-5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 flex items-center justify-center shrink-0 mt-px">
                            <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-300 stroke-[3]" />
                          </span>
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {activeDetailTab === 'ingredients' && selectedProduct.ingredients && (
                    <div className="space-y-2">
                      <p className="font-medium text-slate-700 dark:text-slate-200">
                        {selectedProduct.ingredients.join(', ')}
                      </p>
                      {selectedProduct.allergens && selectedProduct.allergens.length > 0 && (
                        <div className="p-3 bg-amber-50 dark:bg-amber-500/10 rounded-xl text-amber-800 dark:text-amber-200 mt-2 flex items-start gap-2">
                          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                          <span><strong>{t('shopUi.allergens', 'Allergens')}:</strong> {selectedProduct.allergens.join(', ')}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {activeDetailTab === 'usage' && selectedProduct.usageInstructions && (
                    <div className="space-y-2">
                      <p>{selectedProduct.usageInstructions}</p>
                      {selectedProduct.warnings && (
                        <div className="p-3 bg-rose-50 dark:bg-rose-500/10 rounded-xl text-rose-700 dark:text-rose-200 mt-2 flex items-start gap-2">
                          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                          <span><strong>{t('shopUi.precautions', 'Precautions')}:</strong> {selectedProduct.warnings}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {activeDetailTab === 'nutrition' && selectedProduct.nutritionFacts && (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {Object.entries(selectedProduct.nutritionFacts).map(([k, val]) => (
                        <div key={k} className="py-2 flex items-center justify-between gap-2.5">
                          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium capitalize">{k.replace(/([A-Z])/g, ' $1')}</span>
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{String(val)}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* FSSAI License Footer */}
                  {selectedProduct.fssaiNumber && (
                    <div className="flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-3 mt-4">
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('shopUi.fssaiLicense', 'FSSAI License')}</span>
                      <span className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200">{selectedProduct.fssaiNumber}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Customer Reviews Section */}
          <div className={`${SHOP_CARD} p-4 sm:p-5`}>
            <ShopSectionTitle
              icon={Star}
                            title={t('shopUi.reviewsTitle', 'Patient Reviews & Clinical Experience')}
              hint={t('shopUi.reviewsHint', { name: selectedProduct.name }, 'Verified patient feedback for {{name}}')}
            />

            {productReviews.length === 0 ? (
              <div className="text-center py-6 px-4">
                <span className="h-9 w-9 rounded-lg bg-amber-50 dark:bg-amber-500/10 flex items-center justify-center mx-auto mb-2.5">
                  <Star className="h-5 w-5 text-amber-500" />
                </span>
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{t('shop.noReviewsYet', 'No approved reviews yet')}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{t('shopUi.reviewAfterDelivery', 'Purchased this item? You can submit your feedback after order delivery!')}</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {productReviews.map((r, rIdx) => (
                  <div key={r._id || rIdx} className={`${rIdx > 0 ? 'pt-4' : ''} pb-4 last:pb-0 space-y-2`}>
                    <div className="flex justify-between items-start gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="h-9 w-9 rounded-full bg-blue-50 text-primary dark:bg-blue-500/10 dark:text-blue-300 text-sm font-semibold flex items-center justify-center shrink-0">
                          {String(r.patientName || 'V').trim().charAt(0).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 block truncate">{r.patientName || 'Verified Patient'}</span>
                          <div className="flex items-center gap-2">
                            <span className="flex items-center text-amber-400 text-xs">
                              {Array.from({ length: 5 }).map((_, i) => (
                                <span key={i} className={i < r.rating ? 'opacity-100' : 'opacity-20'}>★</span>
                              ))}
                            </span>
                            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 rounded-full">
                              {t('shopUi.verifiedPurchase', 'Verified Purchase')}
                            </span>
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] text-slate-400 font-medium shrink-0">
                        {new Date(r.createdAt || Date.now()).toLocaleDateString()}
                      </span>
                    </div>

                    {r.comment && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        "{r.comment}"
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Mobile Sticky Bottom Buy Bar (sits above the app's bottom navigation) */}
        <div className="fixed left-0 right-0 bottom-[calc(env(safe-area-inset-bottom)+74px)] z-40 px-3 md:hidden">
          <div className="max-w-2xl mx-auto bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-md p-2 pl-3.5 flex items-center justify-between gap-2.5">
            <div className="min-w-0 shrink-0">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block leading-tight">{t('shopUi.totalPrice', 'Total Price')}</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                  {curr}{finalPrice.toFixed(0)}
                </span>
                {discountPercent > 0 && (
                  <span className="text-[11px] text-slate-400 line-through font-medium">
                    {curr}{regularPrice.toFixed(0)}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 flex-1 min-w-0 justify-end">
              {branding.enableExternalPayments === false && !selectedProduct.buyOnAmazonUrl ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 text-right leading-snug">
                  {t('shopUi.orderingUnavailable', 'Online ordering is currently unavailable')}
                </p>
              ) : selectedProduct.buyOnAmazonUrl ? (
                <a
                  href={selectedProduct.buyOnAmazonUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 h-10 bg-amber-400 hover:bg-amber-500 text-slate-950 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-transform"
                >
                  <span>{t('shopUi.amazon', 'Amazon')}</span>
                  <ExternalLink className="h-4 w-4" />
                </a>
              ) : isOutOfStock ? (
                <div className="flex-1 h-10 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5">
                  <AlertCircle className="h-4 w-4" />
                  <span>{t('shopUi.outOfStock', 'Out of Stock')}</span>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => addToBasket(selectedProduct, selectedVariant?.name)}
                    aria-label={t('shop.addToOrderBasket', 'Add to Cart')}
                    className="flex-1 min-w-0 h-10 px-2 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-all"
                  >
                    <ShoppingCart className="h-4 w-4 shrink-0" />
                    <span className="truncate">{t('shop.addToOrderBasket', 'Add to Cart')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      addToBasket(selectedProduct, selectedVariant?.name);
                      setShowBasket(true);
                    }}
                    className="flex-1 min-w-0 h-10 px-2 bg-primary hover:bg-primary-dark text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-all"
                  >
                    <span className="truncate">{t('shopUi.buyNow', 'Buy Now')}</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

      </div>
    );
  }

  // ==========================================
  // MAIN STORE CATALOG & PRODUCT LIST VIEW
  // ==========================================
  return (
    <div className="shop-screen-container pb-28 bg-slate-50 dark:bg-slate-950 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100 transition-colors duration-300">

      {/* Sticky Shop Header + Search */}
      <div className="sticky top-0 z-30 bg-white/95 dark:bg-slate-950/95 border-b border-slate-200/70 dark:border-slate-800 text-slate-900 dark:text-white">
        <div className="max-w-5xl mx-auto px-4 pt-3 pb-3 space-y-3">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              {onBack && (
                <button
                  onClick={onBack}
                  aria-label={t('shopUi.back', 'Back')}
                  className="h-9 w-9 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 rounded-xl flex items-center justify-center active:scale-95 transition-all cursor-pointer shrink-0"
                >
                  <ArrowLeft className="h-[18px] w-[18px]" />
                </button>
              )}
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-900 dark:text-white leading-tight truncate">
                  {t('shop.healthStore', 'Health Store')}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {t('shopUi.headerHint', 'Foods, books & everyday essentials')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {onOpenOrders && (
                <button
                  onClick={onOpenOrders}
                  className="h-10 min-w-[40px] px-3 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 rounded-xl flex items-center justify-center gap-1.5 text-xs font-semibold active:scale-95 transition-all cursor-pointer"
                  title={t('shopUi.viewOrderHistory', 'View My Order History')}
                  aria-label={t('shopUi.myOrders', 'My Orders')}
                >
                  <Package className="h-[18px] w-[18px]" />
                  <span className="sm:hidden">{t('shopUi.orders', 'Orders')}</span>
                  <span className="hidden sm:inline">{t('shopUi.myOrders', 'My Orders')}</span>
                </button>
              )}

              {branding.enableExternalPayments !== false && (
                <button
                  onClick={() => setShowBasket(true)}
                  aria-label={t('shop.cart', 'Cart')}
                  className="relative h-10 min-w-[40px] px-2.5 sm:px-3.5 bg-primary hover:bg-primary-dark text-white rounded-xl flex items-center justify-center gap-2 text-xs font-bold active:scale-95 transition-all cursor-pointer"
                >
                  <ShoppingCart className="h-[18px] w-[18px]" />
                  <span className="hidden sm:inline">{t('shop.cart', 'Cart')}</span>
                  {totalItems > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-rose-500 text-white text-[11px] font-bold leading-5 text-center ring-2 ring-white dark:ring-slate-950">
                      {totalItems}
                    </span>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Search + Filters shortcut */}
          <div className="flex items-center gap-2">
            <form onSubmit={handleSearchSubmit} className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-[18px] w-[18px] text-slate-400 pointer-events-none" />
              <input
                type="text"
                placeholder={t('shopUi.searchPlaceholder', 'Search products, books, supplements...')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full h-10 pl-10 pr-10 bg-slate-100 dark:bg-slate-900 border border-transparent dark:border-slate-800 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-blue-200 focus:ring-2 focus:ring-primary/20 transition-all"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    fetchProducts();
                  }}
                  aria-label={t('shopUi.clearSearch', 'Clear Search')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300 hover:text-slate-700 flex items-center justify-center cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </form>

            <button
              type="button"
              onClick={() => setShowFiltersPanel(!showFiltersPanel)}
              aria-label={t('shopUi.filters', 'Filters')}
              className={`relative h-10 min-w-[44px] px-3 border rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap cursor-pointer active:scale-95 ${
                showFiltersPanel || sheetFilterCount > 0
                  ? 'bg-blue-50 border-blue-200 text-primary dark:bg-blue-500/15 dark:border-blue-500/30 dark:text-blue-300'
                  : 'bg-slate-100 border-transparent text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <SlidersHorizontal className="h-[18px] w-[18px]" />
              <span className="hidden sm:inline">{t('shopUi.filters', 'Filters')}</span>
              {sheetFilterCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-slate-900">{sheetFilterCount}</span>
              )}
            </button>
          </div>
        </div>
      </div>

      <div className="px-4 max-w-5xl mx-auto pt-3 space-y-3">

        {/* Store band: curated-by-care-team (soft band under the white sticky header) */}
        <div className={`relative overflow-hidden bg-blue-50 dark:bg-slate-900 text-slate-900 dark:text-white -mx-4 -mt-3 px-4 pt-2 rounded-b-[20px] border-b border-blue-100 dark:border-slate-800 ${hasOwnProducts ? 'pb-14' : 'pb-6'}`}>
          <HealthBandPattern icon={Leaf} className="!text-primary dark:!text-blue-400" />
          <div className="relative flex items-start gap-2.5">
            <span className="h-9 w-9 rounded-2xl bg-primary text-white flex items-center justify-center shrink-0">
              <Stethoscope className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-base font-bold text-slate-900 dark:text-white leading-tight">{t('shop.curatedByCareTeam', 'Curated by our care team')}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-snug">{t('shopUi.heroHint', 'Picked to fit a healthy lifestyle')}</p>
            </div>
            <button
              type="button"
              onClick={() => setShowClinicalInfo(!showClinicalInfo)}
              className="h-8 px-2.5 rounded-full bg-white dark:bg-slate-800 border border-blue-100 dark:border-slate-700 hover:bg-blue-100/60 dark:hover:bg-slate-700 text-xs font-semibold text-primary dark:text-blue-300 shrink-0 cursor-pointer flex items-center gap-1 transition-colors"
            >
              {showClinicalInfo ? t('shopUi.lessInfo', 'Less info') : t('shopUi.howWePick', 'How we pick')}
              <ChevronRight className={`h-3.5 w-3.5 transition-transform ${showClinicalInfo ? '-rotate-90' : 'rotate-90'}`} />
            </button>
          </div>

          {/* Collapsible Clinical Info Panel */}
          {showClinicalInfo && (
            <div className="relative mt-4 rounded-2xl bg-white dark:bg-slate-800 border border-blue-100 dark:border-slate-700 p-3.5 space-y-2">
              <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                Our team picks foods, books and everyday items that fit a healthy lifestyle. Products marked <strong>Dr. Formulated</strong> are made with our doctors.
                Items marked <strong>Amazon</strong> are partner products sold and delivered by Amazon; they are suggestions, not medical advice.
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                As an Amazon Associate, MitoReboot earns from qualifying purchases. This doesn't change the price you pay.
              </p>
            </div>
          )}

        </div>

        {/* Delivery card overlapping the band: only relevant for our own products (Amazon handles its own delivery) */}
        {hasOwnProducts && (
            <div className="relative z-10 !-mt-10 rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-3.5 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.18)]">
              <div className="flex items-center gap-2.5">
                <span className="h-9 w-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <MapPin className="h-[18px] w-[18px]" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate leading-snug">
                    {t('shopUi.deliverTo', 'Deliver to')}{' '}
                    <strong className="text-slate-900 dark:text-white font-mono font-bold">{userDeliveryPincode}</strong>{' '}
                    {deliveryLocality ? `(${deliveryLocality})` : ''}
                  </p>
                  <div className="flex items-center gap-1.5 flex-wrap text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
                      <Truck className="h-3.5 w-3.5" />
                      {isDeliveryServiceable === false ? (
                        <span className="text-rose-600 dark:text-rose-300">{t('shopUi.unserviceable', 'Unserviceable')}</span>
                      ) : deliveryFee === 0 ? (
                        <span>{t('shopUi.freeDeliveryOver', 'FREE Delivery (Orders > ₹499)')}</span>
                      ) : (
                        <span>{t('shopUi.freeDeliveryAbove', 'Free delivery above ₹499 (₹70 below)')}</span>
                      )}
                    </span>
                    <span className="text-slate-300 dark:text-slate-600 hidden sm:inline">•</span>
                    <span className="font-medium text-slate-500 dark:text-slate-400 hidden sm:inline">
                      {deliveryDate ? `Expected by ${deliveryDate}` : (deliveryEstimate || '2-3 Business Days')}
                    </span>
                    {deliveryCourier && (
                      <>
                        <span className="text-slate-300 dark:text-slate-600 hidden md:inline">•</span>
                        <span className="hidden md:inline">via {deliveryCourier}</span>
                      </>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsEditingPincode(!isEditingPincode)}
                  className="h-9 px-3 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-primary dark:text-blue-200 text-xs font-semibold hover:bg-blue-100 dark:hover:bg-blue-500/25 cursor-pointer shrink-0 transition-colors active:scale-95"
                >
                  {isEditingPincode ? t('shopUi.cancel', 'Cancel') : t('shopUi.change', 'Change')}
                </button>
              </div>

              {/* Inline Pincode Input if Editing */}
              {isEditingPincode && (
                <div className="flex items-center gap-2 mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <input
                    type="text"
                    maxLength={6}
                    placeholder={t('shopUi.pincodePlaceholder', '6-digit pincode')}
                    value={tempPincodeInput}
                    onChange={(e) => setTempPincodeInput(e.target.value.replace(/\D/g, ''))}
                    inputMode="numeric"
                    className="flex-1 min-w-0 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono font-semibold text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => handleApplyPincode()}
                    disabled={checkingPincode || tempPincodeInput.length < 6}
                    className="h-10 px-4 bg-primary hover:bg-primary-dark text-white rounded-xl text-sm font-semibold transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                  >
                    {checkingPincode ? t('shopUi.checking', 'Checking...') : t('shopUi.apply', 'Apply')}
                  </button>
                </div>
              )}
            </div>
        )}

        {/* Horizontal Category Chips */}
        <div className="-mx-4 px-4 flex gap-2 overflow-x-auto no-scrollbar pb-1 scrollbar-none">
          {categoryList.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            const CatIcon = cat.icon;
            return (
              <button
                key={cat.id}
                onClick={() => {
                  setSelectedCategory(cat.id);
                  if (cat.id !== 'Books') setBookSubcategory('All');
                }}
                className={`h-9 flex items-center gap-1.5 pl-1.5 pr-3 rounded-full text-xs font-medium border transition-all duration-200 whitespace-nowrap cursor-pointer active:scale-95 ${
                  isSelected
                    ? 'bg-primary text-white border-primary'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <span className={`h-6 w-6 rounded-full flex items-center justify-center shrink-0 ${isSelected ? 'bg-white/20 text-white' : cat.tint}`}><CatIcon className="h-3.5 w-3.5" /></span>
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Quick filter toggles + sort */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar scrollbar-none -mx-4 px-4">
          <button
            type="button"
            onClick={() => setOnlyDoctorRecommended(!onlyDoctorRecommended)}
            className={`h-9 px-3 rounded-full text-xs font-semibold border transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer active:scale-95 shrink-0 ${
              onlyDoctorRecommended
                ? 'bg-emerald-600 border-emerald-600 text-white'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-emerald-300'
            }`}
          >
            {onlyDoctorRecommended ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : <Stethoscope className="h-3.5 w-3.5" />}
            <span>{t('shopUi.drFormulated', 'Dr. Formulated')}</span>
          </button>

          <button
            type="button"
            onClick={() => setOnlyAvailable(!onlyAvailable)}
            className={`h-9 px-3 rounded-full text-xs font-semibold border transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer active:scale-95 shrink-0 ${
              onlyAvailable
                ? 'bg-primary border-primary text-white'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-300'
            }`}
          >
            {onlyAvailable ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : <Package className="h-3.5 w-3.5" />}
            <span>{t('shopUi.inStock', 'In Stock')}</span>
          </button>

          <div className="ml-auto shrink-0">
            <button
              type="button"
              onClick={() => setShowSortSheet(true)}
              aria-label={t('shopUi.sortBy', 'Sort by')}
              className={`h-9 pl-3 pr-3 rounded-full border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer active:scale-95 ${
                sortBy !== 'newest'
                  ? 'bg-blue-50 border-blue-200 text-primary dark:bg-blue-500/15 dark:border-blue-500/30 dark:text-blue-300'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
              <span className="max-w-[120px] truncate">{currentSortLabel}</span>
            </button>
          </div>
        </div>

        {/* Active filter chips (each removable) */}
        {activeFilterChips.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scrollbar-none -mx-4 px-4">
            {activeFilterChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.clear}
                className="h-8 pl-3 pr-2 rounded-full bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-500/30 text-primary dark:text-blue-300 text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer active:scale-95"
              >
                <span>{chip.label}</span>
                <X className="h-3.5 w-3.5" />
              </button>
            ))}
            <button
              type="button"
              onClick={clearAllFilters}
              className="h-8 px-3 rounded-full text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {t('shopUi.clearAll', 'Clear all')}
            </button>
          </div>
        )}

        {/* Sort sheet */}
        {showSortSheet && (
          <div className="fixed inset-0 z-[90] flex items-end justify-center" role="dialog" aria-modal="true" aria-label={t('shopUi.sortBy', 'Sort by')}>
            <button type="button" aria-label={t('common.close', 'Close')} className="absolute inset-0 bg-slate-900/40" onClick={() => setShowSortSheet(false)} />
            <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl pt-2 pb-[calc(env(safe-area-inset-bottom)+16px)] shadow-2xl">
              <div className="mx-auto h-1 w-10 rounded-full bg-slate-200 dark:bg-slate-700 mb-2" />
              <div className="flex items-center justify-between px-5 py-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{t('shopUi.sortBy', 'Sort by')}</h3>
                <button type="button" onClick={() => setShowSortSheet(false)} aria-label={t('common.close', 'Close')} className="h-8 w-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center cursor-pointer"><X className="h-4 w-4" /></button>
              </div>
              <div className="px-2">
                {SORT_OPTIONS.map((opt) => {
                  const on = sortBy === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => { setSortBy(opt.id); setShowSortSheet(false); }}
                      className={`w-full flex items-center justify-between px-3 py-3 rounded-xl text-sm cursor-pointer ${on ? 'text-primary dark:text-blue-300 font-semibold bg-blue-50/60 dark:bg-blue-500/10' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'}`}
                    >
                      <span>{opt.label}</span>
                      <span className={`h-[18px] w-[18px] rounded-full border-2 flex items-center justify-center ${on ? 'border-primary' : 'border-slate-300 dark:border-slate-600'}`}>
                        {on && <span className="h-2 w-2 rounded-full bg-primary" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Filter sheet (side tabs, like big shopping apps) */}
        {showFiltersPanel && (() => {
          const chipCls = (on: boolean) => `h-9 px-3 rounded-full border text-xs font-semibold cursor-pointer active:scale-95 transition-colors ${on ? 'bg-blue-50 border-blue-300 text-primary dark:bg-blue-500/15 dark:border-blue-500/40 dark:text-blue-300' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'}`;
          const optRow = (on: boolean, label: string, onClick: () => void, key: string) => (
            <button key={key} type="button" onClick={onClick} className="w-full flex items-center justify-between gap-2 py-2.5 text-left text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
              <span className={`min-w-0 truncate ${on ? 'font-semibold text-primary dark:text-blue-300' : ''}`}>{label}</span>
              <span className={`h-[18px] w-[18px] shrink-0 rounded-md border-2 flex items-center justify-center ${on ? 'bg-primary border-primary text-white' : 'border-slate-300 dark:border-slate-600'}`}>{on && <Check className="h-3 w-3 stroke-[3]" />}</span>
            </button>
          );
          const tabs: { id: typeof filterTab; label: string; active: boolean }[] = [
            { id: 'price', label: t('shopUi.price', 'Price'), active: !!(priceBand || minPrice || maxPrice) },
            { id: 'discount', label: t('shopUi.discount', 'Discount'), active: minDiscount > 0 },
            { id: 'brand', label: t('shopUi.brand', 'Brand'), active: selectedBrand !== 'All' },
            { id: 'availability', label: t('shopUi.availability', 'Availability'), active: onlyAvailable || onlyDoctorRecommended },
            { id: 'seller', label: t('shopUi.seller', 'Seller'), active: sellerFilter !== 'all' },
          ];
          return (
            <div className="fixed inset-0 z-[90] flex items-end justify-center" role="dialog" aria-modal="true" aria-label={t('shopUi.filters', 'Filters')}>
              <button type="button" aria-label={t('common.close', 'Close')} className="absolute inset-0 bg-slate-900/40" onClick={() => setShowFiltersPanel(false)} />
              <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl pt-2 shadow-2xl flex flex-col max-h-[85vh]">
                <div className="mx-auto h-1 w-10 rounded-full bg-slate-200 dark:bg-slate-700 mb-2" />
                <div className="flex items-center justify-between px-5 py-2 border-b border-slate-100 dark:border-slate-800">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{t('shopUi.filters', 'Filters')}</h3>
                  <button type="button" onClick={() => setShowFiltersPanel(false)} aria-label={t('common.close', 'Close')} className="h-8 w-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center cursor-pointer"><X className="h-4 w-4" /></button>
                </div>
                <div className="flex h-[52vh] min-h-[300px]">
                  <div className="w-[38%] bg-slate-50 dark:bg-slate-950/40 overflow-y-auto">
                    {tabs.map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFilterTab(tab.id)}
                        className={`w-full text-left px-3.5 py-3.5 text-[13px] border-l-[3px] flex items-center justify-between gap-1 cursor-pointer ${filterTab === tab.id ? 'bg-white dark:bg-slate-900 border-primary text-primary dark:text-blue-300 font-semibold' : 'border-transparent text-slate-600 dark:text-slate-300'}`}
                      >
                        <span className="truncate">{tab.label}</span>
                        {tab.active && <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />}
                      </button>
                    ))}
                  </div>
                  <div className="flex-1 overflow-y-auto px-4 py-3">
                    {filterTab === 'price' && (
                      <div>
                        <div className="flex flex-wrap gap-2">
                          {Object.keys(PRICE_BANDS).map((id) => (
                            <button key={id} type="button" className={chipCls(priceBand === id)} onClick={() => { setPriceBand(priceBand === id ? '' : id); setMinPrice(''); setMaxPrice(''); }}>{priceBandLabel(id)}</button>
                          ))}
                        </div>
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-4 mb-1.5">{t('shopUi.customRange', { curr }, 'Custom range ({{curr}})')}</p>
                        <div className="flex items-center gap-2">
                          <input type="number" inputMode="numeric" min={0} placeholder={t('shopUi.min', 'Min')} value={minPrice} onChange={(e) => { setMinPrice(e.target.value); setPriceBand(''); }} className={`${SHOP_INPUT} font-mono`} />
                          <span className="text-slate-400 font-semibold">–</span>
                          <input type="number" inputMode="numeric" min={0} placeholder={t('shopUi.max', 'Max')} value={maxPrice} onChange={(e) => { setMaxPrice(e.target.value); setPriceBand(''); }} className={`${SHOP_INPUT} font-mono`} />
                        </div>
                      </div>
                    )}
                    {filterTab === 'discount' && (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {[10, 25, 40].map((d) => optRow(minDiscount === d, t('shopUi.discountOrMore', { percent: d }, '{{percent}}% off or more'), () => setMinDiscount(minDiscount === d ? 0 : d), `d${d}`))}
                      </div>
                    )}
                    {filterTab === 'brand' && (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {distinctBrands.length === 0 && <p className="text-sm text-slate-500 py-2">{t('shopUi.noBrands', 'No brands to filter yet.')}</p>}
                        {distinctBrands.map((b) => optRow(selectedBrand === b, b, () => setSelectedBrand(selectedBrand === b ? 'All' : b), `b-${b}`))}
                      </div>
                    )}
                    {filterTab === 'availability' && (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {optRow(onlyAvailable, t('shopUi.inStockOnly', 'In stock only'), () => setOnlyAvailable(!onlyAvailable), 'stock')}
                        {optRow(onlyDoctorRecommended, t('shopUi.drFormulated', 'Dr. Formulated'), () => setOnlyDoctorRecommended(!onlyDoctorRecommended), 'dr')}
                      </div>
                    )}
                    {filterTab === 'seller' && (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {optRow(sellerFilter === 'mito', t('shopUi.sellerMito', 'Delivered by MitoReboot'), () => setSellerFilter(sellerFilter === 'mito' ? 'all' : 'mito'), 'mito')}
                        {optRow(sellerFilter === 'amazon', t('shopUi.sellerAmazon', 'Buy on Amazon'), () => setSellerFilter(sellerFilter === 'amazon' ? 'all' : 'amazon'), 'amazon')}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex gap-2.5 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+14px)] border-t border-slate-100 dark:border-slate-800">
                  <button type="button" onClick={clearAllFilters} className="flex-1 h-11 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer active:scale-95">{t('shopUi.clearAll', 'Clear all')}</button>
                  <button type="button" onClick={() => setShowFiltersPanel(false)} className="flex-[1.4] h-11 rounded-xl bg-primary text-white text-sm font-semibold cursor-pointer active:scale-95">
                    {loading ? t('shopUi.showResultsLoading', 'Show results') : t('shopUi.showNResults', { count: displayedProducts.length }, 'Show {{count}} results')}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Books Sub-Collections Selector (When Books category is selected) */}
        {selectedCategory === 'Books' && (
          <div className={`${SHOP_CARD} p-3.5`}>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="h-9 w-9 rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300 flex items-center justify-center shrink-0">
                  <BookOpen className="h-[18px] w-[18px]" />
                </span>
                <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {t('shopUi.curatedBookCollections', 'Curated Book Collections')}
                </span>
              </div>
              <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                {displayedProducts.length} {displayedProducts.length === 1 ? t('shopUi.book', 'book') : t('shopUi.books', 'books')}
              </span>
            </div>
            <div className="flex gap-2 overflow-x-auto no-scrollbar scrollbar-none">
              {[
                { id: 'All', label: 'All Books', icon: BookOpen, tint: 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400' },
                { id: 'Books for elderly memory', label: 'Elderly Memory', icon: Brain, tint: 'bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400' },
                { id: 'Books for women health', label: 'Women\'s Health', icon: Flower, tint: 'bg-pink-50 text-pink-600 dark:bg-pink-500/15 dark:text-pink-400' },
                { id: 'Books on natural antioxidant food', label: 'Antioxidant Foods', icon: Salad, tint: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400' },
              ].map((sub) => {
                const isSubSelected = bookSubcategory === sub.id;
                const SubIcon = sub.icon;
                return (
                  <button
                    key={sub.id}
                    onClick={() => setBookSubcategory(sub.id)}
                    className={`h-9 flex items-center gap-1.5 pl-1.5 pr-3 rounded-full text-xs font-semibold border transition-all whitespace-nowrap cursor-pointer active:scale-95 ${
                      isSubSelected
                        ? 'bg-primary border-primary text-white'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <span className={`h-6 w-6 rounded-full flex items-center justify-center shrink-0 ${isSubSelected ? 'bg-white/20 text-white' : sub.tint}`}><SubIcon className="h-3.5 w-3.5" /></span>
                    <span>{sub.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Phalada Pure & Sure Organic Superstore Showcase */}
        {(selectedCategory === 'All' || selectedCategory === 'Pesticide free food') && (() => {
          const defaultPhalada = {
            _id: 'default-phalada',
            brandName: 'Phalada Pure & Sure',
            category: 'Pesticide free food',
            badge: 'Organic partner brand',
            title: 'Phalada Pure & Sure Organic Superstore Collection',
            description: 'Organic staples, cold-pressed oils, ghee, spices and millets, sold and delivered by Amazon.',
            storeUrl: 'https://www.amazon.in/s?k=phalada+pure+and+sure&crid=25GK89M1EQDPP&sprefix=phalada+pure+and+sur%2Caps%2C269&linkCode=ll2&tag=mitoreboot-21&linkId=b892246ba32b385014dffd9c2ea460b4&ref_=as_li_ss_tl',
            highlights: ['USDA Organic', 'Cold-Pressed Oils', 'Low-GI Millets', '100% Raw Honey'],
            isActive: true
          };

          const found = storefronts.find(s => s.isActive && (s.brandName?.toLowerCase().includes('phalada') || s.category === 'Pesticide free food'));
          // Admin-written copy sometimes addresses the store owner ("your affiliate storefront"); fall back to user-facing text
          const adminWorded = (txt?: string) => !txt || /your (affiliate|storefront)|affiliate storefront/i.test(txt);
          const matched = found
            ? {
                ...found,
                description: adminWorded(found.description) ? defaultPhalada.description : found.description,
                badge: !found.badge || /100%\s*certified/i.test(found.badge) ? defaultPhalada.badge : found.badge
              }
            : defaultPhalada;

          return (
            <div className={`${SHOP_CARD} p-4 sm:p-4`}>
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="space-y-2.5 max-w-2xl min-w-0">
                  {/* Badges Row */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 px-2 py-0.5 rounded-full text-[11px] font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      <span>{matched.badge}</span>
                    </span>
                    <span className="inline-flex items-center bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-full text-[11px] font-semibold">
                      {t('shopUi.pesticideFreeFood', 'Pesticide free food')}
                    </span>
                  </div>

                  {/* Title & Description */}
                  <h3 className="text-sm sm:text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                    {matched.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {matched.description}
                  </p>

                  {/* Highlights chips */}
                  {matched.highlights && matched.highlights.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {matched.highlights.map((h, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 pr-2 text-xs font-medium"
                        >
                          <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400 stroke-[3] shrink-0" />
                          <span>{h}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Amazon Action CTA */}
                <div className="shrink-0 w-full md:w-auto flex flex-col items-stretch md:items-end gap-1.5">
                  <a
                    href={matched.storeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full md:w-auto h-10 px-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm rounded-xl transition-all flex items-center justify-center gap-2 active:scale-[0.98] cursor-pointer"
                  >
                    <span className="truncate">{t('shopUi.shopBrandOnAmazon', { brand: matched.brandName || 'Phalada Pure & Sure' }, 'Shop {{brand}} on Amazon')}</span>
                    <ExternalLink className="h-4 w-4 stroke-[2.5] shrink-0" />
                  </a>
                  <p className="text-center md:text-right text-[11px] text-slate-500 dark:text-slate-400">
                    {t('shopUi.amazonCommissionNote', 'Opens Amazon. We may earn a small commission.')}
                  </p>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Product Cards Grid (2 cols mobile, 3 tablet, 4 desktop) */}
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5" aria-busy="true">
            <p className="sr-only">{t('shop.refreshingProducts', 'Loading products...')}</p>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className={`${SHOP_CARD} p-2.5 animate-pulse`}>
                <div className="aspect-square rounded-xl bg-slate-100 dark:bg-slate-800" />
                <div className="h-3 w-1/2 rounded-full bg-slate-100 dark:bg-slate-800 mt-3" />
                <div className="h-3.5 w-5/6 rounded-full bg-slate-100 dark:bg-slate-800 mt-2" />
                <div className="h-9 rounded-xl bg-slate-100 dark:bg-slate-800 mt-3" />
              </div>
            ))}
          </div>
        ) : displayedProducts.length === 0 ? (
          <div className={`${SHOP_CARD} text-center py-12 px-6 space-y-3`}>
            <span className="h-10 w-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto">
              <Search className="h-6 w-6 text-slate-400" />
            </span>
            <h3 className="font-semibold text-slate-900 dark:text-white text-sm">
              {search.trim() ? t('shopUi.noProductsMatching', { query: search }, 'No products matching "{{query}}"') : t('shop.noItemsAvailable', 'No products found')}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
              {search.trim() ? t('shopUi.searchTip', 'Try checking for typos or searching for a broader term like "atta", "mix", or "snacks".') : t('shop.tryResettingFilters', 'Try selecting a different category or clearing search.')}
            </p>
            <button
              onClick={() => {
                setSelectedCategory('All');
                setSelectedBrand('All');
                setSearch('');
                setOnlyDoctorRecommended(false);
                setOnlyAvailable(false);
              }}
              className="h-10 px-4 bg-primary hover:bg-primary-dark text-white text-sm font-semibold rounded-xl transition-all cursor-pointer active:scale-[0.98]"
            >
              {search.trim() ? t('shopUi.clearSearchAndReset', 'Clear Search & Reset') : t('shopUi.resetFilters', 'Reset Filters')}
            </button>
          </div>
        ) : (
          <div>
            {search.trim() && (
              <div className="mb-3 flex items-center justify-between gap-2.5 bg-blue-50 dark:bg-blue-500/10 px-3.5 py-2.5 rounded-xl">
                <span className="text-xs text-slate-600 dark:text-slate-300 min-w-0 truncate">
                  {t('shopUi.showingResults', { count: displayedProducts.length }, 'Showing {{count}}')} {displayedProducts.length === 1 ? t('shopUi.product', 'product') : t('shopUi.products', 'products')} {t('shopUi.forQuery', 'for')} "<span className="font-bold text-slate-900 dark:text-white">{search}</span>"
                </span>
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="text-xs font-bold text-primary dark:text-blue-300 hover:underline cursor-pointer shrink-0"
                >
                  {t('shopUi.clearSearch', 'Clear Search')}
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
              {displayedProducts.map(item => {
                const { regularPrice, finalPrice, discountPercent } = getProductPrices(item);
                const itemTotalStock = (item.variants && item.variants.length > 0)
                  ? item.variants.reduce((acc, v) => acc + (Number(v.stock) || 0), 0)
                  : (Number(item.stock) || 0);
                const isOutOfStock = itemTotalStock <= 0;
                const isAmazon = Boolean(item.buyOnAmazonUrl);
                const variantCount = item.variants ? item.variants.length : 0;
                const singleVariantName = variantCount === 1 && item.variants ? item.variants[0].name : undefined;
                const itemQty = getItemQtyInCart(item.id, singleVariantName);

                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      if (isAmazon) {
                        window.open(item.buyOnAmazonUrl, '_blank', 'noopener,noreferrer');
                      } else {
                        openProductDetails(item);
                      }
                    }}
                    className={`${SHOP_CARD} p-2.5 flex flex-col transition-all duration-200 hover:border-slate-300 dark:hover:border-slate-700 active:scale-[0.99] group relative cursor-pointer`}
                  >
                    {/* Square image area */}
                    <div className={`w-full aspect-square rounded-xl mb-3 flex items-center justify-center overflow-hidden relative p-2 ${isAmazon ? 'bg-amber-50/60 dark:bg-amber-500/5' : 'bg-slate-50 dark:bg-slate-800/50'}`}>
                      {/* Badge Overlays */}
                      {isAmazon ? null : isOutOfStock ? (
                        <span className="absolute top-2 left-2 z-10 bg-rose-50 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200 text-[11px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1">
                          <span className="h-1.5 w-1.5 rounded-full bg-rose-500"></span>
                          {t('shopUi.soldOut', 'Sold Out')}
                        </span>
                      ) : discountPercent > 0 ? (
                        <span className="absolute top-2 left-2 z-10 bg-emerald-600 text-white text-[11px] font-semibold px-2 py-0.5 rounded-md">
                          {t('shopUi.percentOff', { percent: discountPercent }, '{{percent}}% OFF')}
                        </span>
                      ) : null}

                      {item.doctorRecommended && !isAmazon && (
                        <span
                          className="absolute top-2 right-2 z-10 h-7 w-7 rounded-full bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-300 flex items-center justify-center border border-slate-200 dark:border-slate-700"
                          title={t('shopUi.drFormulated', 'Dr. Formulated')}
                          aria-label={t('shopUi.drFormulated', 'Dr. Formulated')}
                        >
                          <Stethoscope className="h-3.5 w-3.5" />
                        </span>
                      )}

                      <ProductImage
                        src={item.image}
                        apiUrl={apiUrl}
                        title={item.name}
                        category={item.category}
                        className={`h-full w-full object-contain rounded-xl transition-transform duration-300 group-hover:scale-105 ${isOutOfStock && !isAmazon ? 'opacity-50 grayscale' : ''}`}
                        textClassName="text-4xl"
                      />
                    </div>

                    {/* Brand & Category Label */}
                    <div className="flex items-center gap-1 min-w-0 mb-1">
                      {isAmazon && (
                        <span className="text-[11px] font-semibold px-1.5 py-px rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 shrink-0">
                          {t('shopUi.amazon', 'Amazon')}
                        </span>
                      )}
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                        {item.brand || item.category}
                      </span>
                    </div>

                    {/* Product Name */}
                    <h3 className="font-semibold text-slate-900 dark:text-white text-xs leading-snug line-clamp-2 min-h-[36px]">
                      {item.name ? item.name.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"') : ''}
                    </h3>

                    {singleVariantName && !isAmazon && (
                      <span className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                        {singleVariantName}
                      </span>
                    )}

                    {item.subcategory && (
                      <span className="mt-1.5 self-start text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 truncate max-w-full">
                        {item.subcategory.replace('Books for ', '').replace('Books on ', '')}
                      </span>
                    )}

                    {/* Pricing & ADD Action */}
                    <div className="mt-auto pt-2.5">
                      {isAmazon ? (
                        <div className="w-full h-9 px-2 whitespace-nowrap bg-amber-400 group-hover:bg-amber-300 text-slate-950 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-1.5">
                          <span>{t('shopUi.viewOnAmazon', 'View on Amazon')}</span>
                          <ExternalLink className="h-3.5 w-3.5 stroke-[2.5] shrink-0" />
                        </div>
                      ) : (
                        <>
                          <div className="min-w-0 mb-2">
                            <div className="flex items-baseline gap-1.5 flex-wrap">
                              <span className="font-bold text-slate-900 dark:text-white text-sm leading-none tabular-nums">
                                {curr}{finalPrice.toFixed(0)}
                              </span>
                              {discountPercent > 0 && (
                                <span className="text-[11px] text-slate-400 line-through font-medium">
                                  {curr}{regularPrice.toFixed(0)}
                                </span>
                              )}
                            </div>
                            {variantCount > 1 ? (
                              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block mt-1 truncate">
                                {item.variants?.length} {item.variants && item.variants.length > 1 ? t('shopUi.options', 'options') : t('shopUi.option', 'option')}
                              </span>
                            ) : discountPercent > 0 ? (
                              <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 block mt-1 truncate">
                                {t('shopUi.saveAmount', { amount: `${curr}${(regularPrice - finalPrice).toFixed(0)}` }, 'Save {{amount}}')}
                              </span>
                            ) : null}
                          </div>

                          {/* Action Button (always renders something) */}
                          {isOutOfStock ? (
                            <span className="h-9 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/10 rounded-xl flex items-center justify-center">
                              {t('shopUi.soldOut', 'Sold Out')}
                            </span>
                          ) : branding.enableExternalPayments === false ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openProductDetails(item);
                              }}
                              className="w-full h-9 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-all flex items-center justify-center gap-0.5 active:scale-95 cursor-pointer"
                            >
                              <span>{t('shopUi.viewDetails', 'View details')}</span>
                              <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                          ) : variantCount > 1 ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openProductDetails(item);
                              }}
                              className="w-full h-9 text-xs font-semibold text-white bg-primary hover:bg-primary-dark rounded-xl transition-all flex items-center justify-center gap-0.5 active:scale-95 cursor-pointer"
                            >
                              <span>{t('shopUi.selectPack', 'Select pack')}</span>
                              <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                          ) : itemQty > 0 ? (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="w-full h-9 flex items-center justify-between bg-primary text-white rounded-xl p-0.5"
                            >
                              <button
                                type="button"
                                onClick={() => updateItemQty(item.id, -1, singleVariantName)}
                                aria-label={t('shopUi.decreaseQty', 'Decrease quantity')}
                                className="h-8 w-8 flex items-center justify-center hover:bg-white/15 rounded-md cursor-pointer"
                              >
                                <Minus className="h-3.5 w-3.5 stroke-[2.5]" />
                              </button>
                              <span className="text-sm font-semibold tabular-nums">{itemQty}</span>
                              <button
                                type="button"
                                onClick={() => updateItemQty(item.id, 1, singleVariantName)}
                                aria-label={t('shopUi.increaseQty', 'Increase quantity')}
                                className="h-8 w-8 flex items-center justify-center hover:bg-white/15 rounded-md cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  addToBasket(item, singleVariantName);
                                }}
                                aria-label={t('shop.addToOrderBasket', 'Add to Cart')}
                                title={t('shop.addToOrderBasket', 'Add to Cart')}
                                className="h-9 w-9 shrink-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-primary dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-500/10 flex items-center justify-center transition-all active:scale-95 cursor-pointer"
                              >
                                <ShoppingCart className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  addToBasket(item, singleVariantName);
                                  setShowBasket(true);
                                }}
                                className="flex-1 min-w-0 h-9 px-2 text-xs font-semibold text-white bg-primary hover:bg-primary-dark rounded-xl transition-all flex items-center justify-center active:scale-95 cursor-pointer"
                              >
                                <span className="truncate">{t('shopUi.buyNow', 'Buy Now')}</span>
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

      </div>

    </div>
  );
};
