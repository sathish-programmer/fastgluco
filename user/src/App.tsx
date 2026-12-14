import React, { useState, useEffect, useCallback, useRef, Suspense, lazy } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ThemeProvider } from './context/ThemeContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { ConsultationProvider } from './context/ConsultationContext';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { triggerHaptic } from './utils/hapticHelper';

// Code-split heavy screens via React.lazy to drastically reduce initial bundle size & memory footprint
const NonCancerDashboard = lazy(() => import('./pages/NonCancerDashboard').then(m => ({ default: m.NonCancerDashboard })));
const Dashboard = lazy(() => import('./pages/Dashboard').then(m => ({ default: m.Dashboard })));
const Reports = lazy(() => import('./pages/Reports').then(m => ({ default: m.Reports })));
const FoodLog = lazy(() => import('./pages/FoodLog').then(m => ({ default: m.FoodLog })));
const RecommendedFoodsScreen = lazy(() => import('./screens/RecommendedFoodsScreen').then(m => ({ default: m.RecommendedFoodsScreen })));
const Analysis = lazy(() => import('./pages/Analysis').then(m => ({ default: m.Analysis })));
const Profile = lazy(() => import('./pages/Profile').then(m => ({ default: m.Profile })));
const Subscription = lazy(() => import('./pages/Subscription').then(m => ({ default: m.Subscription })));
const Legal = lazy(() => import('./pages/Legal').then(m => ({ default: m.Legal })));
const Educational = lazy(() => import('./pages/Educational').then(m => ({ default: m.Educational })));
const Coaching = lazy(() => import('./pages/Coaching').then(m => ({ default: m.Coaching })));
const BookAppointmentScreen = lazy(() => import('./screens/Appointment/BookAppointmentScreen').then(m => ({ default: m.BookAppointmentScreen })));
const ShopOrdersHistoryScreen = lazy(() => import('./screens/Shop/ShopOrdersHistoryScreen').then(m => ({ default: m.ShopOrdersHistoryScreen })));
const ShopScreen = lazy(() => import('./screens/Shop/ShopScreen').then(m => ({ default: m.ShopScreen })));
const ProductRatingScreen = lazy(() => import('./screens/Shop/ProductRatingScreen').then(m => ({ default: m.ProductRatingScreen })));
const HelpSupportModal = lazy(() => import('./components/HelpSupportModal').then(m => ({ default: m.HelpSupportModal })));

const ScreenSuspenseFallback: React.FC = () => (
  <div className="p-4 space-y-4 max-w-lg mx-auto w-full animate-pulse">
    <div className="h-24 bg-slate-100 dark:bg-slate-800 rounded-3xl w-full" />
    <div className="grid grid-cols-2 gap-3">
      <div className="h-28 bg-slate-100 dark:bg-slate-800 rounded-2xl" />
      <div className="h-28 bg-slate-100 dark:bg-slate-800 rounded-2xl" />
    </div>
    <div className="h-40 bg-slate-100 dark:bg-slate-800 rounded-3xl w-full" />
  </div>
);
import { Home, FileText, Utensils, Activity, UserCircle2, Heart, BookOpen, Calendar, Headphones, Bot, Stethoscope, Crown, ShieldCheck, WifiOff, X, ShoppingBag, Gift } from 'lucide-react';
import { AskMitoDrawer } from './components/AskMitoDrawer';
import { GlobalAICoachPopup } from './components/GlobalAICoachPopup';
import { NotificationBell } from './components/NotificationBell';
import { WelcomeOnboardingModal } from './components/WelcomeOnboardingModal';
import { TermsAndConditionsAcceptancePage, CURRENT_TERMS_VERSION } from './components/TermsAndConditionsAcceptancePage';
import { DeleteAccount } from './pages/DeleteAccount';
import { OfflineScreen } from './components/OfflineScreen';
import { ServerUnavailableScreen } from './components/ServerUnavailableScreen';
import { WhatsNewModal } from './components/WhatsNewModal';
import { ForceUpdateModal } from './components/ForceUpdateModal';
import { DailyMotivationModal } from './components/DailyMotivationModal';
import { MotivationService } from './services/motivationService';
import { telemetryService } from './services/telemetryService';
import { useVisiblePolling } from './hooks/useVisiblePolling';
import { initNotificationScheduler } from './utils/notificationScheduler';
import { apiFetch } from './utils/apiFetch';

const MainAppContent: React.FC = () => {
  const { isAuthenticated, isLoading, token, apiUrl, logout, branding, user, activeMode, isOnline, refreshProfile } = useAuth();
  const { t } = useLanguage();
  // Theme toggle moved to Profile settings

  // Parse route and orderId from URL (supports https://app.mitoreboot.in/orders/:id and ?tab=orders)
  const getRouteInfoFromLocation = (): { tab: string; orderId: string | null } => {
    if (typeof window === 'undefined') return { tab: 'Home', orderId: null };
    const pathname = window.location.pathname || '';
    const params = new URLSearchParams(window.location.search);

    // 1. Pathname-based deep links like /orders/:id or /orders
    const orderPathMatch = pathname.match(/^\/orders?(?:\/([a-zA-Z0-9_-]+))?/i);
    if (orderPathMatch) {
      const matchedOrderId = orderPathMatch[1] || params.get('orderId') || params.get('id') || null;
      return { tab: 'Shop Orders', orderId: matchedOrderId };
    }

    // 2. Query param based deep links
    const tabParam = params.get('tab');
    if (tabParam) {
      const lower = tabParam.toLowerCase();
      if (lower === 'shop') return { tab: 'Shop', orderId: null };
      if (lower === 'orders' || lower === 'shop-orders') {
        return { tab: 'Shop Orders', orderId: params.get('orderId') || params.get('id') || null };
      }
      if (lower === 'profile') return { tab: 'Profile', orderId: null };
      if (lower === 'foodlog' || lower === 'food-log') return { tab: 'Food Log', orderId: null };
      if (lower === 'reports') return { tab: 'Reports', orderId: null };
      if (lower === 'analysis') return { tab: 'Analysis', orderId: null };
      if (lower === 'educational' || lower === 'learn') return { tab: 'Educational', orderId: null };
      if (lower === 'book-appointment' || lower === 'appointment') return { tab: 'Book Appointment', orderId: null };
    }

    if (params.get('orderId')) {
      return { tab: 'Shop Orders', orderId: params.get('orderId') };
    }

    if (params.get('product') || params.get('shop') || pathname.startsWith('/shop')) {
      return { tab: 'Shop', orderId: null };
    }

    return { tab: 'Home', orderId: null };
  };

  const initialRoute = getRouteInfoFromLocation();
  const [activeTab, _setActiveTab] = useState<string>(initialRoute.tab);
  // True while Home is showing an embedded shop view (e.g. "Recommended products"), so the Shop tab is highlighted.
  const [homeShopOpen, setHomeShopOpen] = useState(false);
  useEffect(() => {
    const onHomeShop = (e: Event) => setHomeShopOpen(!!(e as CustomEvent).detail);
    window.addEventListener('homeShopView', onHomeShop);
    return () => window.removeEventListener('homeShopView', onHomeShop);
  }, []);
  const [targetOrderId, setTargetOrderId] = useState<string | null>(initialRoute.orderId);
  const [navigationHistory, setNavigationHistory] = useState<string[]>([initialRoute.tab]);

  const syncUrlWithTab = (nextTab: string, specificOrderId?: string | null) => {
    try {
      const url = new URL(window.location.href);
      if (nextTab === 'Shop') {
        url.searchParams.set('tab', 'shop');
        if (url.pathname.startsWith('/orders')) url.pathname = '/';
      } else if (nextTab === 'Shop Orders') {
        const orderIdToUse = specificOrderId !== undefined ? specificOrderId : targetOrderId;
        if (orderIdToUse) {
          url.pathname = `/orders/${orderIdToUse}`;
          url.searchParams.delete('tab');
        } else {
          url.pathname = '/orders';
          url.searchParams.delete('tab');
        }
      } else if (nextTab === 'Home') {
        url.pathname = '/';
        url.searchParams.delete('tab');
        url.searchParams.delete('shop');
        url.searchParams.delete('product');
        url.searchParams.delete('category');
      } else {
        if (url.pathname.startsWith('/orders')) url.pathname = '/';
        url.searchParams.set('tab', nextTab.toLowerCase().replace(/\s+/g, '-'));
      }
      window.history.replaceState({ tab: nextTab }, document.title, url.pathname + url.search + url.hash);
    } catch (err) {
      console.error('Failed to sync URL with tab:', err);
    }
  };

  const setActiveTab = (tab: string | ((prev: string) => string), specificOrderId?: string | null) => {
    triggerHaptic('selection');
    const nextTab = typeof tab === 'function' ? tab(activeTab) : tab;
    _setActiveTab(nextTab);
    if (nextTab === 'Home') {
      window.dispatchEvent(new CustomEvent('navigateToHomeDashboard'));
    }
    if (specificOrderId !== undefined) {
      setTargetOrderId(specificOrderId);
    }
    syncUrlWithTab(nextTab, specificOrderId);
    setNavigationHistory(prev => {
      if (prev[prev.length - 1] === nextTab) return prev;
      return [...prev, nextTab];
    });
  };

  // On-screen back arrow: return to the screen the user came from (same rule as the hardware back button).
  const goBackOrHome = () => {
    triggerHaptic('selection');
    const hist = navigationHistoryRef.current;
    const prev = hist.length > 1 ? hist[hist.length - 2] : 'Home';
    const next = prev && prev !== activeTabRef.current ? prev : 'Home';
    setNavigationHistory(hist.length > 1 ? hist.slice(0, -1) : ['Home']);
    _setActiveTab(next);
    syncUrlWithTab(next);
    if (next === 'Home') window.dispatchEvent(new CustomEvent('navigateToHomeDashboard'));
  };

  useEffect(() => {
    const handlePopState = () => {
      const routeInfo = getRouteInfoFromLocation();
      _setActiveTab(routeInfo.tab);
      if (routeInfo.orderId) {
        setTargetOrderId(routeInfo.orderId);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Native App Deep Linking Listener (Capacitor for iOS & Android)
  useEffect(() => {
    let isMounted = true;
    import('@capacitor/app').then(({ App: CapApp }) => {
      const handleDeepLinkUrl = (rawUrl: string) => {
        if (!isMounted || !rawUrl) return;
        try {
          const parsed = new URL(rawUrl);
          const path = parsed.pathname || '';
          const orderMatch = path.match(/\/orders?(?:\/([a-zA-Z0-9_-]+))?/i);
          let id: string | null = null;

          if (orderMatch && orderMatch[1]) {
            id = orderMatch[1];
          } else if (parsed.host === 'orders') {
            const cleanPath = path.replace(/^\/+/, '');
            id = cleanPath || parsed.searchParams.get('orderId') || parsed.searchParams.get('id');
          } else {
            id = parsed.searchParams.get('orderId') || parsed.searchParams.get('id');
          }

          if (id) {
            setTargetOrderId(id);
            setActiveTab('Shop Orders', id);
          } else if (rawUrl.includes('orders')) {
            setActiveTab('Shop Orders');
          }
        } catch (err) {
          console.error('Error handling native deep link:', err);
        }
      };

      // 1. Handle app opened from closed/cold state
      CapApp.getLaunchUrl().then((launchUrl) => {
        if (launchUrl?.url) {
          handleDeepLinkUrl(launchUrl.url);
        }
      }).catch(() => {});

      // 2. Handle app opened from background
      CapApp.addListener('appUrlOpen', (event) => {
        if (event?.url) {
          handleDeepLinkUrl(event.url);
        }
      });
    }).catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  const [resetToken, setResetToken] = useState<string | null>(null);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(false);
  const [rateOrderId, setRateOrderId] = useState<string | null>(null);
  const [showCancerCGMDashboard, setShowCancerCGMDashboardState] = useState<boolean>(() => {
    return localStorage.getItem('mito_show_cgm_dashboard') === 'true';
  });

  const setShowCancerCGMDashboard = (show: boolean) => {
    localStorage.setItem('mito_show_cgm_dashboard', show ? 'true' : 'false');
    setShowCancerCGMDashboardState(show);
  };
  const [showHelpModal, setShowHelpModal] = useState<boolean>(false);
  const [showAskMitoDrawer, setShowAskMitoDrawer] = useState<boolean>(false);
  const [showWhatsNew, setShowWhatsNew] = useState<boolean>(false);
  const [showDailyMotivation, setShowDailyMotivation] = useState<boolean>(false);
  const [dailyMotivationData, setDailyMotivationData] = useState<{ dayNumber: number; message: string }>({ dayNumber: 1, message: '' });
  const [inAppReminder, setInAppReminder] = useState<{ title: string; body: string; type?: string } | null>(null);
  const [showExitToast, setShowExitToast] = useState<boolean>(false);

  const [versionCheckData, setVersionCheckData] = useState<{
    isOpen: boolean;
    isMandatory: boolean;
    latestVersion: string;
    currentVersion: string;
    updateUrl: string;
    releaseNotes?: string;
  }>({
    isOpen: false,
    isMandatory: false,
    latestVersion: '',
    currentVersion: '',
    updateUrl: '',
    releaseNotes: ''
  });

  // App Version & Force Update Check
  const checkAppVersion = React.useCallback(async (forceFresh = false) => {
    try {
      const res = await telemetryService.checkVersion(apiUrl, forceFresh);
      if (res && (res.isUpdateRequired || res.isUpdateAvailable)) {
        setVersionCheckData({
          isOpen: true,
          isMandatory: !!res.isUpdateRequired,
          latestVersion: res.latestReleasedVersion || res.recommendedVersion || '',
          currentVersion: res.clientVersion || '',
          updateUrl: res.updateUrl || '',
          releaseNotes: res.releaseNotes || ''
        });
      } else if (res && !res.isUpdateRequired) {
        setVersionCheckData((prev) => ({ ...prev, isOpen: false, isMandatory: false }));
      }
    } catch (err) {
      console.warn('[VersionCheck] Background check failed:', err);
    }
  }, [apiUrl]);

  useEffect(() => {
    checkAppVersion();

    // Re-check when user switches back to app (e.g. from Google Play Store / App Store)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkAppVersion(true);
      }
    };

    // Global event listener triggered by 403 update responses across all services
    const handleUpdateRequired = (e: any) => {
      const data = e.detail;
      setVersionCheckData((prev) => ({
        isOpen: true,
        isMandatory: true,
        latestVersion: data.latestVersion || data.minSupportedVersion || prev.latestVersion,
        currentVersion: data.clientVersion || prev.currentVersion,
        updateUrl: data.updateUrl || prev.updateUrl,
        releaseNotes: data.releaseNotes || prev.releaseNotes
      }));
    };

    window.addEventListener('app_update_required', handleUpdateRequired);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('app_update_required', handleUpdateRequired);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [checkAppVersion]);

  // Daily Motivation: check if viewed today on app launch / login
  useEffect(() => {
    if (!isAuthenticated || !user?.id) return;

    let isMounted = true;
    const checkDailyMotivation = async () => {
      const todayStr = new Date().toDateString();
      const lastViewed = localStorage.getItem('mito_last_daily_motivation_viewed_date');

      // If user hasn't viewed today's motivation yet, show popup and notify backend to suppress push notification
      if (lastViewed !== todayStr) {
        const data = await MotivationService.getTodayMotivation(apiUrl, token);
        if (isMounted && !data.hasViewedToday) {
          setDailyMotivationData({ dayNumber: data.dayNumber, message: data.message });
          setShowDailyMotivation(true);
          // Mark viewed on backend immediately to suppress today's push notification
          MotivationService.markMotivationViewed(apiUrl, token);
        }
      }
    };

    const timer = setTimeout(checkDailyMotivation, 1200);
    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [isAuthenticated, user?.id]);

  useEffect(() => {
    const handleTriggered = (e: any) => {
      setInAppReminder(e.detail);
    };
    const handleOpenAskMito = () => setShowAskMitoDrawer(true);
    const handleOpenWhatsNew = () => setShowWhatsNew(true);
    window.addEventListener('mito_reminder_triggered', handleTriggered);
    window.addEventListener('open_ask_mito', handleOpenAskMito);
    window.addEventListener('open_whats_new', handleOpenWhatsNew);
    return () => {
      window.removeEventListener('mito_reminder_triggered', handleTriggered);
      window.removeEventListener('open_ask_mito', handleOpenAskMito);
      window.removeEventListener('open_whats_new', handleOpenWhatsNew);
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tokenParam = params.get('token');
    if (tokenParam) {
      setResetToken(tokenParam);
      // Remove query parameter from browser address bar silently
      window.history.replaceState({}, document.title, window.location.pathname);
    }
    const rateOrderParam = params.get('rateOrder');
    if (rateOrderParam) {
      setRateOrderId(rateOrderParam);
      setActiveTab('RateProduct');
    }
    // Initialize & verify background notification scheduler
    initNotificationScheduler();
  }, []);

  // Sync tab with URL on authentication and trigger onboarding modal for new users upon successful authentication
  useEffect(() => {
    if (isAuthenticated) {
      const routeInfo = getRouteInfoFromLocation();
      const urlTab = routeInfo.tab;
      if (routeInfo.orderId) setTargetOrderId(routeInfo.orderId);
      _setActiveTab(urlTab);
      setNavigationHistory([urlTab]);
      const params = new URLSearchParams(window.location.search);
      const isViewingSharedProduct = !!params.get('product');
      const completed = localStorage.getItem('mito_welcome_onboarding_completed') || localStorage.getItem('fastgluco_onboarding_completed');
      if (!completed && !isViewingSharedProduct && urlTab === 'Home') {
        setShowOnboarding(true);
      }
    }
  }, [isAuthenticated]);

  // Listen to subScreenChange events to track header visibility
  const [isSubScreenActive, setIsSubScreenActive] = useState<boolean>(false);
  useEffect(() => {
    const handleSubScreen = (e: any) => {
      setIsSubScreenActive(!!e.detail);
    };
    const handleNav = (e: any) => {
      if (e.detail) setActiveTab(e.detail);
    };
    const handleFCMNav = (e: any) => {
      const { route, notificationType } = e.detail || {};
      if (route === 'Appointments' || (notificationType && notificationType.startsWith('Appointment'))) {
        setActiveTab('Book Appointment');
      } else if (route === 'Shop Orders' || route === 'Orders' || (notificationType && notificationType.startsWith('Order'))) {
        setActiveTab('Shop Orders');
      } else if (route === 'Food Log') {
        setActiveTab('Food Log');
      } else if (route === 'Reports') {
        setActiveTab('Reports');
      } else if (route === 'DailyMotivation' || notificationType === 'DailyMotivation') {
        const data = (e.detail && e.detail.data) || {};
        const day = data.dayNumber ? parseInt(data.dayNumber, 10) : undefined;
        const msg = data.message;
        if (day && msg) {
          setDailyMotivationData({ dayNumber: day, message: msg });
          setShowDailyMotivation(true);
          MotivationService.markMotivationViewed(apiUrl, token);
        } else {
          MotivationService.getTodayMotivation(apiUrl, token).then((res) => {
            setDailyMotivationData({ dayNumber: res.dayNumber, message: res.message });
            setShowDailyMotivation(true);
            MotivationService.markMotivationViewed(apiUrl, token);
          });
        }
      }
    };
    window.addEventListener('subScreenChange', handleSubScreen);
    window.addEventListener('navigateToTab', handleNav);
    window.addEventListener('fcm_navigate_to_route', handleFCMNav);

    // Process any pending FCM navigation stored from cold-launch notification tap
    try {
      const pendingNav = sessionStorage.getItem('pending_fcm_nav');
      if (pendingNav) {
        sessionStorage.removeItem('pending_fcm_nav');
        const parsed = JSON.parse(pendingNav);
        setTimeout(() => handleFCMNav({ detail: parsed }), 200);
      }
    } catch (e) {
      console.warn('Error reading pending FCM navigation:', e);
    }

    return () => {
      window.removeEventListener('subScreenChange', handleSubScreen);
      window.removeEventListener('navigateToTab', handleNav);
      window.removeEventListener('fcm_navigate_to_route', handleFCMNav);
    };
  }, []);

  // Scroll to top when active tab or sub-screen changes
  useEffect(() => {
    const mainEl = document.querySelector('main');
    if (mainEl) {
      mainEl.scrollTop = 0;
    }
    window.scrollTo(0, 0);
  }, [activeTab, isSubScreenActive, showCancerCGMDashboard]);

  // Double-back-to-exit tracking
  const lastBackPressTimeRef = useRef<number>(0);
  const exitResetTimerRef = useRef<any>(null);

  // Synchronized refs to avoid re-attaching listener or encountering stale closures
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;

  const navigationHistoryRef = useRef(navigationHistory);
  navigationHistoryRef.current = navigationHistory;

  const showCancerCGMDashboardRef = useRef(showCancerCGMDashboard);
  showCancerCGMDashboardRef.current = showCancerCGMDashboard;

  const showWhatsNewRef = useRef(showWhatsNew);
  showWhatsNewRef.current = showWhatsNew;

  const showAskMitoDrawerRef = useRef(showAskMitoDrawer);
  showAskMitoDrawerRef.current = showAskMitoDrawer;

  const showHelpModalRef = useRef(showHelpModal);
  showHelpModalRef.current = showHelpModal;

  const showOnboardingRef = useRef(showOnboarding);
  showOnboardingRef.current = showOnboarding;

  const showDailyMotivationRef = useRef(showDailyMotivation);
  showDailyMotivationRef.current = showDailyMotivation;

  // Reset back press timer when user navigates to a different tab
  useEffect(() => {
    setIsSubScreenActive(false);
    lastBackPressTimeRef.current = 0;
    if (exitResetTimerRef.current) {
      clearTimeout(exitResetTimerRef.current);
      exitResetTimerRef.current = null;
    }
  }, [activeTab]);

  // Listen to Android hardware back button & system edge gesture for stack-based navigation & double-back-to-exit
  useEffect(() => {
    let active = true;
    let listener: any = null;

    const setupBackButton = async () => {
      try {
        const { App } = await import('@capacitor/app');
        if (!active) return;

        const handle = await App.addListener('backButton', () => {
          if (!active) return;

          // 1. If any modal or drawer is open, dismiss it first
          if (showDailyMotivationRef.current) {
            setShowDailyMotivation(false);
            return;
          }
          if (showWhatsNewRef.current) {
            setShowWhatsNew(false);
            return;
          }
          if (showAskMitoDrawerRef.current) {
            setShowAskMitoDrawer(false);
            return;
          }
          if (showHelpModalRef.current) {
            setShowHelpModal(false);
            return;
          }
          if (showOnboardingRef.current) {
            setShowOnboarding(false);
            return;
          }

          // 2. If Profile subview (e.g. Account, Notifications, Security settings) is active
          if (activeTabRef.current === 'Profile' && (window as any).profileSubViewActive) {
            window.dispatchEvent(new CustomEvent('appBackButton'));
            return;
          }

          // 3. If Shop subview (e.g. Product Details modal or Basket) is active
          if (activeTabRef.current === 'Shop' && (window as any).shopSubViewActive) {
            window.dispatchEvent(new CustomEvent('appBackButton'));
            return;
          }

          // 4. If Shop Orders subview (e.g. Dedicated Order Details) is active
          if (activeTabRef.current === 'Shop Orders' && (window as any).ordersSubViewActive) {
            window.dispatchEvent(new CustomEvent('appBackButton'));
            return;
          }

          // 5. If Cancer CGM dashboard sub-view is active on Home
          if (activeTabRef.current === 'Home' && showCancerCGMDashboardRef.current) {
            setShowCancerCGMDashboard(false);
            return;
          }

          // 6. If a sub-screen on the Home dashboard is active (e.g. water/activity loggers)
          if (activeTabRef.current === 'Home' && (window as any).activeSubScreen) {
            window.dispatchEvent(new CustomEvent('appBackButton'));
            return;
          }

          // 7. Dispatch a cancelable appBackButton event in case any other active component intercepts it
          const customBackEvent = new CustomEvent('appBackButton', { cancelable: true });
          window.dispatchEvent(customBackEvent);
          if (customBackEvent.defaultPrevented) {
            return;
          }

          const currentTab = activeTabRef.current;
          const currentHistory = navigationHistoryRef.current;

          // 8. If on any screen other than Home, navigate back to previous screen
          if (currentTab !== 'Home') {
            lastBackPressTimeRef.current = 0;
            if (exitResetTimerRef.current) {
              clearTimeout(exitResetTimerRef.current);
              exitResetTimerRef.current = null;
            }

            if (currentHistory.length > 1) {
              const newHistory = [...currentHistory];
              newHistory.pop(); // Remove the current screen
              const previousTab = newHistory[newHistory.length - 1];
              setNavigationHistory(newHistory);
              _setActiveTab(previousTab);
              syncUrlWithTab(previousTab);
            } else {
              // If history has no prior screens, return to root Home dashboard
              setNavigationHistory(['Home']);
              _setActiveTab('Home');
              syncUrlWithTab('Home');
              window.dispatchEvent(new CustomEvent('navigateToHomeDashboard'));
            }
            return;
          }

          // 9. If currently on Home, but history has residual entries
          if (currentHistory.length > 1) {
            const newHistory = [...currentHistory];
            newHistory.pop();
            const previousTab = newHistory[newHistory.length - 1];
            setNavigationHistory(newHistory);
            _setActiveTab(previousTab);
            syncUrlWithTab(previousTab);
            return;
          }

          // 10. We are at the root Main Screen (Home):
          // Double-back-to-exit pattern
          const now = Date.now();
          if (now - lastBackPressTimeRef.current <= 2000) {
            // Second back press within 2 seconds: close the app
            lastBackPressTimeRef.current = 0;
            if (exitResetTimerRef.current) {
              clearTimeout(exitResetTimerRef.current);
              exitResetTimerRef.current = null;
            }
            App.exitApp();
          } else {
            // First back press: prompt user with Instagram-style bottom snackbar
            lastBackPressTimeRef.current = now;
            setShowExitToast(true);

            if (exitResetTimerRef.current) {
              clearTimeout(exitResetTimerRef.current);
            }
            exitResetTimerRef.current = setTimeout(() => {
              lastBackPressTimeRef.current = 0;
              setShowExitToast(false);
            }, 2000);
          }
        });

        if (!active) {
          handle.remove();
        } else {
          listener = handle;
        }
      } catch (err) {
        // Not in Capacitor environment
      }
    };

    setupBackButton();

    return () => {
      active = false;
      if (listener) {
        listener.remove();
      }
      if (exitResetTimerRef.current) {
        clearTimeout(exitResetTimerRef.current);
        exitResetTimerRef.current = null;
      }
    };
  }, []);


  const [isSubscribed, setIsSubscribed] = useState<boolean | null>(() => {
    // Optimistically initialize from cached subscription state to prevent flicker
    const cached = localStorage.getItem('mito_cached_is_subscribed');
    return cached === 'true' ? true : (cached === 'false' ? false : null);
  });
  const [checkingSub, setCheckingSub] = useState<boolean>(false);
  const [serverUnavailableError, setServerUnavailableError] = useState<{ message?: string } | null>(null);
  const [basicPlan, setBasicPlan] = useState<string>('Basic');
  const [planFeatures, setPlanFeatures] = useState<any>(null);
  const [trialEndingHours, setTrialEndingHours] = useState<number | null>(null);
  const [showTrialEndingAlert, setShowTrialEndingAlert] = useState<boolean>(true);
  const subExpiryRef = useRef<number | null>(null);

  const checkSubscription = useCallback(async (silent: boolean = false) => {
    if (!isAuthenticated || !token) {
      setIsSubscribed(null);
      subExpiryRef.current = null;
      if (!silent) setCheckingSub(false);
      return;
    }
    if (!silent) setCheckingSub(true);
    try {
      // apiFetch: timeout + GET retries; a 401 is transparently refreshed & retried once
      const response = await apiFetch(`${apiUrl}/subscriptions/current`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        setServerUnavailableError(null);
        const data = await response.json();
        const isAppleReviewer = user?.email === 'review@mitoreboot.in' || (user?.email && user.email.endsWith('@apple.com'));
        const sub = data.subscription;
        const now = new Date();

        const hasActive = isAppleReviewer || (sub && (
          (sub.status === 'active' && new Date(sub.endDate) > now) ||
          (sub.status === 'trialing' && sub.trialEndDate && new Date(sub.trialEndDate) > now)
        ));

        // Track exact expiration timestamp in ref for real-time live blocking
        if (hasActive && sub && !isAppleReviewer) {
          const expiry = (sub.status === 'trialing' && sub.trialEndDate)
            ? new Date(sub.trialEndDate).getTime()
            : new Date(sub.endDate).getTime();
          subExpiryRef.current = expiry;
        } else if (!isAppleReviewer) {
          subExpiryRef.current = null;
        }

        // Check if free trial is active and expiring within 24 hours
        if (sub && sub.status === 'trialing' && sub.trialEndDate) {
          const msLeft = new Date(sub.trialEndDate).getTime() - now.getTime();
          if (msLeft > 0 && msLeft <= 24 * 60 * 60 * 1000) {
            setTrialEndingHours(Math.max(1, Math.ceil(msLeft / (1000 * 60 * 60))));
          } else {
            setTrialEndingHours(null);
          }
        } else {
          setTrialEndingHours(null);
        }

        if (isAppleReviewer) {
          setIsSubscribed(true);
          localStorage.setItem('mito_cached_is_subscribed', 'true');
          setBasicPlan(data.plan?.name || 'Premium Plan');
          setPlanFeatures(data.plan?.features || {
            unlimitedReports: true,
            advancedAnalysis: true,
            premiumVideos: true,
            foodInsights: true,
            exportReports: true,
            notifications: true,
            aiCoaching: true,
            foodScanner: true
          });
        } else if (hasActive) {
          setIsSubscribed(true);
          localStorage.setItem('mito_cached_is_subscribed', 'true');
          setBasicPlan(data.plan?.name || 'Premium Plan');
          setPlanFeatures(data.plan?.features || null);
        } else {
          // STRICT ACCESS CONTROL: User has neither an active subscription nor an active trial confirmed by server.
          setIsSubscribed(false);
          localStorage.setItem('mito_cached_is_subscribed', 'false');
          setBasicPlan('Expired');
          setPlanFeatures(null);
        }
      } else if (response.status >= 500) {
        // Server Error (500, 502 Bad Gateway, 503 Service Unavailable, 504 Gateway Timeout)
        console.warn(`Server returned ${response.status}. Retaining offline session or showing Server Down screen.`);
        const isAppleReviewer = user?.email === 'review@mitoreboot.in' || (user?.email && user.email.endsWith('@apple.com'));
        if (isAppleReviewer) {
          setIsSubscribed(true);
        } else {
          const cachedActive = localStorage.getItem('mito_cached_is_subscribed') === 'true';
          if (cachedActive) {
            // Keep user logged in and active; do not kick to subscription purchase screen
            setIsSubscribed(true);
            setServerUnavailableError(null);
          } else {
            // Show dedicated Server Unavailable screen instead of confusing subscription paywall
            setServerUnavailableError({
              message: `Our application servers returned temporary status ${response.status}. Please reconnect shortly.`
            });
          }
        }
      } else {
        // 401 (refresh already attempted by apiFetch; if the session is truly dead AuthContext logs out),
        // 403, 404 etc. are NOT an explicit "no active subscription" answer from the server
        // (that is a 200 with `subscription: null`, handled above). Never downgrade a cached
        // paying user to the paywall on these.
        console.warn(`Subscription check returned ${response.status}. Keeping cached subscription state.`);
        const isAppleReviewer = user?.email === 'review@mitoreboot.in' || (user?.email && user.email.endsWith('@apple.com'));
        const cachedActive = localStorage.getItem('mito_cached_is_subscribed') === 'true';
        if (isAppleReviewer || cachedActive) {
          setIsSubscribed(true);
        } else {
          setIsSubscribed(false);
          setBasicPlan('Expired');
          setPlanFeatures(null);
        }
      }
    } catch (err: any) {
      console.error('Subscription check connection error:', err);
      const isAppleReviewer = user?.email === 'review@mitoreboot.in' || (user?.email && user.email.endsWith('@apple.com'));
      if (isAppleReviewer) {
        setIsSubscribed(true);
      } else {
        const cachedActive = localStorage.getItem('mito_cached_is_subscribed') === 'true';
        if (cachedActive) {
          // Retain active subscription locally during transient network outages
          setIsSubscribed(true);
          setServerUnavailableError(null);
        } else {
          // Show dedicated Server Unavailable screen instead of confusing subscription paywall
          setServerUnavailableError({
            message: 'Unable to connect to the server (connection refused or network offline). Please check your internet connection.'
          });
        }
      }
    } finally {
      if (!silent) setCheckingSub(false);
    }
  }, [isAuthenticated, token, apiUrl, user?.email]);

  useEffect(() => {
    checkSubscription();
    const handleOnline = () => {
      checkSubscription();
    };
    const handleSubUpdate = () => {
      checkSubscription();
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('subscription-updated', handleSubUpdate);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('subscription-updated', handleSubUpdate);
    };
  }, [checkSubscription]);

  // Re-check subscription when onboarding is completed or profile vitals initialized
  useEffect(() => {
    if (isAuthenticated && user?.name && isSubscribed === false) {
      checkSubscription();
    }
  }, [isAuthenticated, user?.name, user?.termsAccepted, isSubscribed, checkSubscription]);

  // Active real-time subscription & trial expiration monitor
  const isAppleReviewerUser = user?.email === 'review@mitoreboot.in' || (user?.email && user.email.endsWith('@apple.com'));
  const liveSubMonitorEnabled = !!(isAuthenticated && isSubscribed === true && !isAppleReviewerUser);

  const evaluateRealtimeExpiration = useCallback(() => {
    if (subExpiryRef.current && Date.now() >= subExpiryRef.current) {
      console.warn('[Live Gating] Subscription/Trial reached zero in real-time. Immediately locking access to subscription screen.');
      setIsSubscribed(false);
      setBasicPlan('Expired');
      setPlanFeatures(null);
      subExpiryRef.current = null;
    }
  }, []);

  // Cheap local (no network) expiry check every 2s for instant cutoff without a page refresh.
  // Paused while hidden/backgrounded; runs immediately (and on resume) so an expiry that
  // passed while the app was asleep locks access as soon as the user returns.
  useVisiblePolling(evaluateRealtimeExpiration, 2000, liveSubMonitorEnabled);

  // Background sync with server every 120s while visible (detects admin-side actions,
  // cancellations, additions). Also re-syncs immediately whenever the app returns to the
  // foreground (e.g. after completing payment in an external browser/app).
  useVisiblePolling(() => checkSubscription(true), 120000, liveSubMonitorEnabled, { immediate: false });

  // Precision timer targeting the exact expiration millisecond
  useEffect(() => {
    if (!liveSubMonitorEnabled) return;
    let precisionTimer: ReturnType<typeof setTimeout> | null = null;
    if (subExpiryRef.current) {
      const msLeft = subExpiryRef.current - Date.now();
      if (msLeft > 0 && msLeft < 24 * 60 * 60 * 1000) {
        precisionTimer = setTimeout(evaluateRealtimeExpiration, msLeft);
      }
    }
    return () => {
      if (precisionTimer) clearTimeout(precisionTimer);
    };
  }, [liveSubMonitorEnabled, checkSubscription, evaluateRealtimeExpiration]);

  // Razorpay checkout.js is now loaded on demand right before checkout opens (see utils/loadRazorpay).

  // PRIORITY 1: Mandatory App Version Update Gate
  // When force update is required by admin, block ALL usage and display dedicated Update screen
  if (versionCheckData.isOpen && versionCheckData.isMandatory) {
    return (
      <ForceUpdateModal
        isOpen={true}
        isMandatory={true}
        latestVersion={versionCheckData.latestVersion}
        currentVersion={versionCheckData.currentVersion}
        updateUrl={versionCheckData.updateUrl}
        releaseNotes={versionCheckData.releaseNotes}
        onRetry={async () => {
          await checkAppVersion(true);
        }}
      />
    );
  }

  // If completely offline and no authenticated session, show modern OfflineScreen
  if (!isOnline && !isAuthenticated) {
    return (
      <OfflineScreen
        onRetry={refreshProfile}
        appName={branding.appName}
        logoUrl={branding.appLogoUrl}
      />
    );
  }

  if (!isAuthenticated) {
    return (
      <Login 
        resetToken={resetToken}
        onClearResetToken={() => setResetToken(null)}
      />
    );
  }

  if (isLoading || checkingSub) {
    const logoSrc = branding.appLogoUrl 
      ? (branding.appLogoUrl.startsWith('http') ? branding.appLogoUrl : `${apiUrl.endsWith('/api') ? apiUrl.slice(0, -4) : apiUrl}${branding.appLogoUrl.startsWith('/') ? '' : '/'}${branding.appLogoUrl}`)
      : '/icon-192.png';
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-slate-950">
        <div className="flex flex-col items-center space-y-4">
          <img
            src={logoSrc}
            alt={t('logoAlt')}
            width={128}
            height={128}
            className="h-32 w-32 object-contain rounded-[28px] bg-white shadow-[0_10px_30px_-10px_rgba(15,23,42,0.25)] ring-1 ring-slate-200/70 dark:ring-slate-700"
          />
          <div className="flex flex-col items-center gap-1 pt-2">
            <span className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">{branding.appName}</span>
            <span className="text-xs text-slate-500 dark:text-slate-400">{branding.appTagline}</span>
          </div>
          <div className="mt-3 h-1 w-24 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div className="h-full w-1/3 rounded-full bg-primary animate-[splashbar_1.2s_ease-in-out_infinite]" />
          </div>
        </div>
      </div>
    );
  }

  // If offline on fresh install with token but no cached user details yet, show OfflineScreen instead of confusing Register
  if (!isOnline && isAuthenticated && !user?.name) {
    return (
      <OfflineScreen
        onRetry={refreshProfile}
        appName={branding.appName}
        logoUrl={branding.appLogoUrl}
      />
    );
  }

  if (isAuthenticated && !user?.name) {
    return <Register onNavigateToLogin={logout} />;
  }

  const hasAcceptedTerms = user?.termsAccepted === true && user?.acceptedTermsVersion === CURRENT_TERMS_VERSION;
  if (isAuthenticated && !hasAcceptedTerms) {
    return <TermsAndConditionsAcceptancePage />;
  }

  // Dedicated Screen for Server Outages / Connection Refused errors
  if (serverUnavailableError && isSubscribed !== true) {
    return (
      <ServerUnavailableScreen
        onRetry={async () => {
          setServerUnavailableError(null);
          await checkSubscription();
          refreshProfile();
        }}
        onContactSupport={() => setShowHelpModal(true)}
        onLogout={logout}
        appName={branding.appName}
        logoUrl={branding.appLogoUrl}
        errorMessage={serverUnavailableError.message}
      />
    );
  }

  if (isSubscribed === false) {
    return (
      <Subscription
        onBack={logout}
        onSuccess={() => {
          setIsSubscribed(true);
          checkSubscription();
        }}
        isBlocking={true}
      />
    );
  }

  return (
    <div className="bg-slate-50 dark:bg-slate-950 h-full flex flex-col justify-between relative transition-colors duration-300">
      {/* Offline Status Sticky Banner */}
      {!isOnline && (
        <div className="bg-amber-500/95 text-amber-950 dark:bg-amber-900/95 dark:text-amber-100 text-[11.5px] font-semibold px-3 pt-[max(0.5rem,calc(env(safe-area-inset-top,0px)+6px))] pb-2 text-center flex items-center justify-center gap-1.5 sticky top-0 z-50 transition-all shadow-xs">
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>{t('network.offlineBanner', 'You are currently offline. Changes will sync once reconnected.')}</span>
        </div>
      )}

      {/* Free Trial Ending Soon Top Banner Alert */}
      {trialEndingHours !== null && showTrialEndingAlert && (
        <div className="bg-amber-500 text-white text-xs font-semibold px-3.5 py-2.5 flex items-center justify-between sticky top-0 z-50 shadow-md">
          <div className="flex items-center gap-2 min-w-0">
            <Gift className="h-4 w-4 shrink-0 text-amber-200 animate-pulse" />
            <span className="truncate">
              Your 48-Hour Free Trial ends in {trialEndingHours} hours! Upgrade now to keep unlimited access.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setActiveTab('Subscription')}
              className="px-2.5 py-1 bg-white text-amber-900 rounded-lg text-[11px] font-semibold hover:bg-amber-50 transition shadow-2xs cursor-pointer"
            >
              Upgrade Now
            </button>
            <button
              onClick={() => setShowTrialEndingAlert(false)}
              className="text-white/80 hover:text-white p-0.5 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <WelcomeOnboardingModal
        isOpen={showOnboarding}
        onClose={() => {
          localStorage.setItem('mito_welcome_onboarding_completed', 'true');
          localStorage.setItem('fastgluco_onboarding_completed', 'true');
          setShowOnboarding(false);
        }}
      />

      <WhatsNewModal
        isOpen={showWhatsNew}
        suppress={versionCheckData.isOpen}
        onClose={() => setShowWhatsNew(false)}
        onExploreFeature={(featureKey) => {
          if (featureKey === 'motivation') {
            MotivationService.getTodayMotivation(apiUrl, token).then((res) => {
              setDailyMotivationData({ dayNumber: res.dayNumber, message: res.message });
              setShowDailyMotivation(true);
              MotivationService.markMotivationViewed(apiUrl, token);
            }).catch(() => {
              setShowDailyMotivation(true);
            });
          } else if (featureKey === 'kitchen') {
            window.dispatchEvent(new CustomEvent('navigateToHabitScreen', { detail: 'Kitchen' }));
          } else if (featureKey === 'checkin') {
            window.dispatchEvent(new CustomEvent('openDailyCheckinChatbot'));
          } else if (featureKey === 'screening') {
            window.dispatchEvent(new CustomEvent('openSymptomCheckin'));
          } else if (featureKey === 'cancer_care') {
            setActiveTab('Home');
          } else if (featureKey === 'breath') {
            window.dispatchEvent(new CustomEvent('navigateToHabitScreen', { detail: 'Breath' }));
          } else if (featureKey === 'environmental') {
            window.dispatchEvent(new CustomEvent('navigateToHabitScreen', { detail: 'Environmental' }));
          } else if (featureKey === 'shop') {
            setActiveTab('Shop');
          } else if (featureKey === 'notif_prefs') {
            setActiveTab('Profile');
          } else if (featureKey === 'signed_links') {
            setActiveTab('Reports');
          } else if (featureKey === 'care_sync' || featureKey === 'auth_polish') {
            setActiveTab('Home');
          }
        }}
      />

      <ForceUpdateModal
        isOpen={versionCheckData.isOpen}
        isMandatory={versionCheckData.isMandatory}
        latestVersion={versionCheckData.latestVersion}
        currentVersion={versionCheckData.currentVersion}
        updateUrl={versionCheckData.updateUrl}
        releaseNotes={versionCheckData.releaseNotes}
        onDismiss={() => setVersionCheckData((prev) => ({ ...prev, isOpen: false }))}
      />

      <DailyMotivationModal
        isOpen={showDailyMotivation}
        dayNumber={dailyMotivationData.dayNumber}
        message={dailyMotivationData.message}
        onClose={() => {
          setShowDailyMotivation(false);
          MotivationService.markMotivationViewed(apiUrl, token);
        }}
      />
      {/* Dynamic Header with safe area padding for mobile notches */}
      {!isSubScreenActive && (
        <header className={`sticky top-0 z-40 bg-white/80 dark:bg-slate-950/80 backdrop-blur-xl border-b border-slate-200/60 dark:border-slate-800/70 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] ${
          !isOnline ? 'pt-3' : 'pt-[calc(env(safe-area-inset-top,0px)+10px)]'
        } pb-2.5 w-full transition-all duration-300`}>
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-2">
            {/* Brand Identity */}
            <div className="flex items-center gap-2 min-w-0">
              <div className="relative shrink-0">
                <div className="h-9 w-9 min-[400px]:h-10 min-[400px]:w-10 rounded-[14px] bg-primary shadow-[0_4px_12px_-4px_rgba(37,99,235,0.45)] flex items-center justify-center overflow-hidden">
                {branding.appLogoUrl ? (
                  <img
                    src={branding.appLogoUrl.startsWith('http') ? branding.appLogoUrl : `${apiUrl.endsWith('/api') ? apiUrl.slice(0, -4) : apiUrl}${branding.appLogoUrl.startsWith('/') ? '' : '/'}${branding.appLogoUrl}`}
                    alt={branding.appName}
                    className="h-6 w-6 object-contain"
                  />
                ) : (
                  <Heart className="h-5 w-5 fill-white text-white" />
                )}
                </div>
              </div>
              <div className="flex flex-col justify-center min-w-0 gap-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[16px] min-[400px]:text-[17px] font-semibold text-slate-900 dark:text-white tracking-tight leading-none whitespace-nowrap">
                    {branding.appName || 'Mito_Reboot'}
                  </span>
                  {branding.enableSubscriptions !== false && (
                    <button
                      onClick={() => setActiveTab('Subscription')}
                      className={`sm:hidden shrink-0 h-[18px] w-[18px] rounded-full flex items-center justify-center cursor-pointer active:scale-90 transition-transform ${
                        /premium|pro/i.test(basicPlan)
                          ? 'bg-amber-400'
                          : 'bg-emerald-500'
                      }`}
                      title={t('viewUpgradePlanTitle')}
                      aria-label={basicPlan}
                    >
                      {/premium|pro/i.test(basicPlan) ? (
                        <Crown className="h-[11px] w-[11px] fill-white text-white" />
                      ) : (
                        <ShieldCheck className="h-[11px] w-[11px] text-white" />
                      )}
                    </button>
                  )}
                  {branding.enableSubscriptions !== false && (
                    <button
                      onClick={() => setActiveTab('Subscription')}
                      className={`hidden sm:inline-flex shrink-0 text-[11px] font-semibold h-5 px-2 rounded-full items-center gap-1 leading-none cursor-pointer active:scale-95 transition-all ${
                        /premium|pro/i.test(basicPlan)
                          ? 'bg-amber-400 text-amber-950'
                          : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                      }`}
                      title={t('viewUpgradePlanTitle')}
                    >
                      {/premium|pro/i.test(basicPlan) ? (
                        <Crown className="h-3 w-3 fill-amber-950/80 text-amber-950 shrink-0" />
                      ) : (
                        <ShieldCheck className="h-3 w-3 shrink-0" />
                      )}
                      <span className="whitespace-nowrap">{basicPlan.replace(/\s*plan\s*/i, '').trim()}</span>
                    </button>
                  )}
                </div>
                {branding.appTagline && (
                  <span className="text-[11px] min-[380px]:text-[11px] min-[400px]:text-[11px] tracking-tight text-slate-500 dark:text-slate-400 font-medium leading-none truncate max-w-[200px] sm:max-w-[280px]">
                    {branding.appTagline}
                  </span>
                )}
              </div>
            </div>

            {/* Quick Action Cluster */}
            <div className="flex items-center gap-1 min-[400px]:gap-1.5 shrink-0">
              {/* Ask Mito Button */}
              <button
                onClick={() => setShowAskMitoDrawer(true)}
                className="h-9 min-[380px]:h-10 px-1.5 min-[380px]:px-2 min-[400px]:px-2.5 bg-primary hover:bg-primary-dark active:scale-95 text-white rounded-2xl transition-all flex items-center gap-1.5 shadow-[0_6px_16px_-4px_rgba(37,99,235,0.55)] cursor-pointer shrink-0"
                title="Ask expert your medical query at 100 rupees"
              >
                <Stethoscope className="h-3.5 w-3.5 min-[400px]:h-4 min-[400px]:w-4 text-white shrink-0" />
                <span className="flex flex-col items-start leading-none text-left">
                  <span className="text-[11px] min-[380px]:text-[12px] font-bold tracking-tight whitespace-nowrap">{t('nav.askMito', 'Ask Expert')}</span>
                  <span className="text-[11px] font-semibold text-blue-100 mt-0.5">₹100</span>
                </span>
              </button>

              {/* Support / Help */}
              <button
                onClick={() => setShowHelpModal(true)}
                className="h-[34px] w-[34px] min-[380px]:h-9 min-[380px]:w-9 min-[400px]:h-[38px] min-[400px]:w-[38px] text-slate-700 hover:text-slate-900 dark:text-slate-200 dark:hover:text-white rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 transition-all cursor-pointer shrink-0 flex items-center justify-center active:scale-95"
                title={t('modals.helpSupport', 'Help & Support')}
                aria-label={t('modals.helpSupport', 'Help & Support')}
              >
                <Headphones className="h-5 w-5 stroke-[2]" />
              </button>

              {/* Notification Bell */}
              <NotificationBell />
            </div>
          </div>
        </header>
      )}

      {/* Main Tab Screen Content Area */}
      <main className="flex-1 overflow-y-auto w-full">
        <Suspense fallback={<ScreenSuspenseFallback />}>
          {activeTab === 'Home' && (
            (activeMode === 'TREATMENT')
              ? (showCancerCGMDashboard 
                  ? <Dashboard onNavigateToTab={setActiveTab} onBackToTugOfWar={() => setShowCancerCGMDashboard(false)} />
                  : <NonCancerDashboard onNavigateToTab={setActiveTab} onGoToCGMDashboard={() => setShowCancerCGMDashboard(true)} />
                )
              : <NonCancerDashboard onNavigateToTab={setActiveTab} />
          )}
          {activeTab === 'Reports' && <Reports features={planFeatures} />}
          {activeTab === 'Food Log' && <FoodLog features={planFeatures} onNavigateToTab={setActiveTab} />}
          {activeTab === 'Recommended Foods' && <RecommendedFoodsScreen onBack={() => setActiveTab('Food Log')} />}
          {activeTab === 'Analysis' && <Analysis features={planFeatures} />}
          {activeTab === 'Profile' && <Profile onNavigateToTab={setActiveTab} />}
          {activeTab === 'Subscription' && (
            <Subscription 
              onBack={goBackOrHome} 
              onSuccess={() => {
                checkSubscription();
                setActiveTab('Home');
              }}
              isBlocking={false}
            />
          )}
          {activeTab === 'Educational' && <Educational />}
          {activeTab === 'Coaching' && <Coaching features={planFeatures} />}
          {activeTab === 'Book Appointment' && <BookAppointmentScreen />}
          {activeTab === 'Shop' && (
            <ShopScreen 
              onBack={goBackOrHome} 
              onOpenOrders={() => setActiveTab('Shop Orders')} 
            />
          )}
          {activeTab === 'Shop Orders' && (
            <ShopOrdersHistoryScreen 
              initialOrderId={targetOrderId || undefined}
              onBack={() => {
                setTargetOrderId(null);
                goBackOrHome();
              }}
              onRateOrder={(orderId) => {
                setRateOrderId(orderId);
                setActiveTab('RateProduct');
              }} 
            />
          )}
          {activeTab === 'RateProduct' && rateOrderId && (
            <ProductRatingScreen orderId={rateOrderId} onBack={() => {
              const url = new URL(window.location.href);
              url.searchParams.delete('rateOrder');
              window.history.replaceState({}, document.title, url.pathname + url.search);
              setRateOrderId(null);
              setActiveTab('Home');
            }} />
          )}
          {['Terms of Service', 'Privacy Policy', 'Data Deletion', 'Disclaimer', 'Refund Policy', 'Contact Us'].includes(activeTab) && (
            <Legal type={activeTab as any} onBack={goBackOrHome} />
          )}
        </Suspense>
      </main>

      <GlobalAICoachPopup />

      {/* Accessability-first Bottom Tab Navigation Menu with safe area padding */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white dark:bg-slate-900 border-t border-slate-200/80 dark:border-slate-800 z-10 pt-1.5 pb-[calc(env(safe-area-inset-bottom)+6px)] shadow-[0_-4px_14px_-8px_rgba(15,23,42,0.08)] dark:shadow-none transition-colors duration-300">
        <div className="max-w-5xl mx-auto flex justify-around items-center">

          {/* Home Tab */}
          <button
            onClick={() => {
              setActiveTab('Home');
              window.dispatchEvent(new CustomEvent('navigateToHomeDashboard'));
            }}
            className={`flex-1 flex flex-col items-center gap-0.5 text-center transition-colors ${(activeTab === 'Home' && !homeShopOpen) ? 'text-primary dark:text-blue-400' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
          aria-current={(activeTab === 'Home' && !homeShopOpen) ? 'page' : undefined}
          >
            <span className="flex items-center justify-center h-8 w-14">
              <Home className="h-[22px] w-[22px]" strokeWidth={(activeTab === 'Home' && !homeShopOpen) ? 2.2 : 1.8} />
            </span>
            <span className={`text-[11px] leading-tight ${(activeTab === 'Home' && !homeShopOpen) ? 'font-semibold' : 'font-medium'}`}>{t('nav.home')}</span>
          </button>

          {/* Reports Tab */}
          {(activeMode === 'TREATMENT') && (
            <button
              onClick={() => setActiveTab('Reports')}
              className={`flex-1 flex flex-col items-center gap-0.5 text-center transition-colors ${activeTab === 'Reports' ? 'text-primary dark:text-blue-400' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
            aria-current={activeTab === 'Reports' ? 'page' : undefined}
            >
              <span className="flex items-center justify-center h-8 w-14">
                <FileText className="h-[22px] w-[22px]" strokeWidth={activeTab === 'Reports' ? 2.2 : 1.8} />
              </span>
              <span className={`text-[11px] leading-tight ${activeTab === 'Reports' ? 'font-semibold' : 'font-medium'}`}>{t('nav.reports')}</span>
            </button>
          )}

          {/* Food Log Tab */}
          {(activeMode === 'TREATMENT') && (
            <button
              onClick={() => setActiveTab('Food Log')}
              className={`flex-1 flex flex-col items-center gap-0.5 text-center transition-colors ${activeTab === 'Food Log' ? 'text-primary dark:text-blue-400' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
            aria-current={activeTab === 'Food Log' ? 'page' : undefined}
            >
              <span className="flex items-center justify-center h-8 w-14">
                <Utensils className="h-[22px] w-[22px]" strokeWidth={activeTab === 'Food Log' ? 2.2 : 1.8} />
              </span>
              <span className={`text-[11px] leading-tight ${activeTab === 'Food Log' ? 'font-semibold' : 'font-medium'}`}>{t('nav.foodLog')}</span>
            </button>
          )}

          {/* Analysis Tab */}
          {(activeMode === 'TREATMENT') && (
            <button
              onClick={() => setActiveTab('Analysis')}
              className={`flex-1 flex flex-col items-center gap-0.5 text-center transition-colors ${activeTab === 'Analysis' ? 'text-primary dark:text-blue-400' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
            aria-current={activeTab === 'Analysis' ? 'page' : undefined}
            >
              <span className="flex items-center justify-center h-8 w-14">
                <Activity className="h-[22px] w-[22px]" strokeWidth={activeTab === 'Analysis' ? 2.2 : 1.8} />
              </span>
              <span className={`text-[11px] leading-tight ${activeTab === 'Analysis' ? 'font-semibold' : 'font-medium'}`}>{t('nav.analysis')}</span>
            </button>
          )}

          {/* Educational Tab for Prevention Users */}
          {(activeMode !== 'TREATMENT') && (
            <button
              onClick={() => setActiveTab('Educational')}
              className={`flex-1 flex flex-col items-center gap-0.5 text-center transition-colors ${activeTab === 'Educational' ? 'text-primary dark:text-blue-400' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
            aria-current={activeTab === 'Educational' ? 'page' : undefined}
            >
              <span className="flex items-center justify-center h-8 w-14">
                <BookOpen className="h-[22px] w-[22px]" strokeWidth={activeTab === 'Educational' ? 2.2 : 1.8} />
              </span>
              <span className={`text-[11px] leading-tight ${activeTab === 'Educational' ? 'font-semibold' : 'font-medium'}`}>{t('nav.learn')}</span>
            </button>
          )}

          {/* Book Appointment Tab */}
          {(activeMode !== 'TREATMENT') && (
            <button
              onClick={() => setActiveTab('Book Appointment')}
              className={`flex-1 flex flex-col items-center gap-0.5 text-center transition-colors ${activeTab === 'Book Appointment' ? 'text-primary dark:text-blue-400' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
            aria-current={activeTab === 'Book Appointment' ? 'page' : undefined}
            >
              <span className="flex items-center justify-center h-8 w-14">
                <Calendar className="h-[22px] w-[22px]" strokeWidth={activeTab === 'Book Appointment' ? 2.2 : 1.8} />
              </span>
              <span className={`text-[11px] leading-tight ${activeTab === 'Book Appointment' ? 'font-semibold' : 'font-medium'}`}>{t('nav.bookAppt')}</span>
            </button>
          )}

          {/* Shop Tab — Non-treatment patients */}
          {(activeMode !== 'TREATMENT') && (
            <button
              onClick={() => setActiveTab('Shop')}
              className={`flex-1 flex flex-col items-center gap-0.5 text-center transition-colors ${(activeTab === 'Shop' || (activeTab === 'Home' && homeShopOpen)) ? 'text-primary dark:text-blue-400' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
            aria-current={(activeTab === 'Shop' || (activeTab === 'Home' && homeShopOpen)) ? 'page' : undefined}
            >
              <span className="flex items-center justify-center h-8 w-14">
                <ShoppingBag className="h-[22px] w-[22px]" strokeWidth={(activeTab === 'Shop' || (activeTab === 'Home' && homeShopOpen)) ? 2.2 : 1.8} />
              </span>
              <span className={`text-[11px] leading-tight ${(activeTab === 'Shop' || (activeTab === 'Home' && homeShopOpen)) ? 'font-semibold' : 'font-medium'}`}>{t('nav.shop', 'Shop')}</span>
            </button>
          )}

          {/* Profile Tab */}
          <button
            onClick={() => setActiveTab('Profile')}
            className={`flex-1 flex flex-col items-center gap-0.5 text-center transition-colors ${activeTab === 'Profile' ? 'text-primary dark:text-blue-400' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
          aria-current={activeTab === 'Profile' ? 'page' : undefined}
          >
            <span className="flex items-center justify-center h-8 w-14">
              <UserCircle2 className="h-[22px] w-[22px]" strokeWidth={activeTab === 'Profile' ? 2.2 : 1.8} />
            </span>
            <span className={`text-[11px] leading-tight ${activeTab === 'Profile' ? 'font-semibold' : 'font-medium'}`}>{t('nav.profile')}</span>
          </button>
        </div>
      </nav>

      {/* Floating In-App Reminder Alert Card (Dynamic Light & Dark Theme) */}
      {inAppReminder && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[999] max-w-md w-[92%] bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-white p-3.5 rounded-2xl shadow-[0_12px_36px_rgba(0,0,0,0.12)] dark:shadow-2xl border border-blue-200/80 dark:border-blue-500/40 flex items-center gap-3 animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="h-10 w-10 rounded-xl bg-primary flex items-center justify-center shrink-0">
            <Bot className="h-5 w-5 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="text-xs font-semibold text-slate-900 dark:text-white leading-tight">{inAppReminder.title}</h4>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate mt-0.5">{inAppReminder.body}</p>
          </div>
          <button
            onClick={() => {
              const type = inAppReminder.type;
              setInAppReminder(null);
              if (type === 'REPORT_UPLOAD') {
                setActiveTab('Reports');
              } else if (type === 'FASTING') {
                setActiveTab('Home');
              } else if (type === 'SYMPTOM_CHECKIN') {
                setActiveTab('Home');
                setTimeout(() => window.dispatchEvent(new CustomEvent('openSymptomCheckin')), 100);
              } else {
                window.dispatchEvent(new CustomEvent('openDailyCheckinChatbot'));
              }
            }}
            className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shrink-0 cursor-pointer shadow-xs hover:shadow-md transition-all"
          >
            {inAppReminder.type === 'REPORT_UPLOAD'
              ? 'Upload'
              : inAppReminder.type === 'FASTING'
                ? 'Fasting'
                : inAppReminder.type === 'SYMPTOM_CHECKIN'
                  ? t('symptomCheck.screenNow', 'Screen Now')
                  : 'Check in'}
          </button>
          <button
            onClick={() => setInAppReminder(null)}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-white text-xs p-1 cursor-pointer transition-colors"
          >
            ✕
          </button>
        </div>
      )}

      {/* Help & Support Modal */}
      <HelpSupportModal
        isOpen={showHelpModal}
        onClose={() => setShowHelpModal(false)}
      />

      {/* Global Ask Mito / Doctor Consultation Drawer */}
      <AskMitoDrawer
        isOpen={showAskMitoDrawer}
        onClose={() => setShowAskMitoDrawer(false)}
        onNavigateToTab={setActiveTab}
      />

      {/* Instagram-Style "Tap again to exit" Bottom Snackbar */}
      {showExitToast && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[999999] px-6 py-3 rounded-2xl bg-[#1e2329]/95 dark:bg-[#1e2329]/95 border border-white/10 shadow-2xl pointer-events-none select-none flex items-center justify-center animate-in fade-in slide-in-from-bottom-2 duration-150">
          <span className="text-white text-xs font-semibold tracking-wide">
            Tap again to exit
          </span>
        </div>
      )}
    </div>
  );
};

export default function App() {
  const path = window.location.pathname.toLowerCase();
  
  // Public static routes that bypass authentication completely
  if (path === '/delete-account') {
    return <DeleteAccount />;
  }

  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <ConsultationProvider>
            <ToastProvider>
              <MainAppContent />
            </ToastProvider>
          </ConsultationProvider>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
