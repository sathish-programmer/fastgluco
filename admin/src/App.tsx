import React, { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';

import { AdminAuthProvider, useAdminAuth } from './context/AdminAuthContext';
import { useToast } from './context/ToastContext';
import { toPaymentConfigPayload, isMaskedSecret, canManageSensitiveActions } from './utils/paymentConfig';
import { PaginationControls } from './components/PaginationControls';
import { useDebouncedValue } from './utils/useDebouncedValue';
import { downloadWithAuth } from './utils/authDownload';
import { getCategoryStyle } from './utils/stainCategory';
import { StainTrendChart } from './components/StainTrendChart';
import type { AdminNavCatalogItem } from './types/adminNav';
import { ADMIN_NAV_PAGES, renderSearchNavIcon } from './constants/adminNavPages';
import {
  Users,
  Utensils,
  ShieldAlert,
  Search,
  Plus,
  Trash2,
  Calendar,
  Send,
  Loader2,
  CheckCircle,
  Activity,
  UserCheck,
  UserX,
  CreditCard,
  DollarSign,
  Percent,
  Award,
  FileText,
  MessageSquare,
  Eye,
  EyeOff,
  Bot,
  ShoppingCart,
  BarChart3,
  Bell,
  Sparkles,
  History,
  Smartphone,
  Stethoscope,
  RefreshCw,
  Package,
  Crown,
  Clock,
  AlertTriangle,
  Mail,
  X,
  Filter,
  Download,
  Receipt,
  TrendingUp,
  Layers,
  ArrowUpRight,
  RotateCcw,
  Compass,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import {
  BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer,
  AreaChart, Area
} from 'recharts';

// Code-split heavy admin sub-portals to dramatically speed up dashboard initialization
const AdminShippingPincodeConfig = React.lazy(() => import('./components/AdminShippingPincodeConfig').then(m => ({ default: m.AdminShippingPincodeConfig })));
const AdminShopProducts = React.lazy(() => import('./components/AdminShopProducts').then(m => ({ default: m.AdminShopProducts })));
const AdminCancerTests = React.lazy(() => import('./components/AdminCancerTests').then(m => ({ default: m.AdminCancerTests })));
const AdminIndianCancers = React.lazy(() => import('./components/AdminIndianCancers').then(m => ({ default: m.AdminIndianCancers })));
const AdminExtDashboard = React.lazy(() => import('./components/AdminExtDashboard').then(m => ({ default: m.AdminExtDashboard })));
const DoctorPortal = React.lazy(() => import('./components/DoctorPortal').then(m => ({ default: m.DoctorPortal })));
const VendorPortal = React.lazy(() => import('./components/VendorPortal').then(m => ({ default: m.VendorPortal })));
const AdminVendorManagement = React.lazy(() => import('./components/AdminVendorManagement').then(m => ({ default: m.AdminVendorManagement })));
const AdminAmazonVendor = React.lazy(() => import('./components/AdminAmazonVendor').then(m => ({ default: m.AdminAmazonVendor })));
const AdminShopReports = React.lazy(() => import('./components/AdminShopReports').then(m => ({ default: m.AdminShopReports })));
const ConsultationAnalytics = React.lazy(() => import('./components/ConsultationAnalytics').then(m => ({ default: m.ConsultationAnalytics })));
const AdminLabs = React.lazy(() => import('./components/AdminLabs').then(m => ({ default: m.AdminLabs })));
const LabPortal = React.lazy(() => import('./components/LabPortal').then(m => ({ default: m.LabPortal })));
const SupportPortal = React.lazy(() => import('./components/SupportPortal').then(m => ({ default: m.SupportPortal })));
const AdminDailyLoggingWorkflows = React.lazy(() => import('./components/AdminDailyLoggingWorkflows').then(m => ({ default: m.AdminDailyLoggingWorkflows })));
const AdminAskMitoTopics = React.lazy(() => import('./components/AdminAskMitoTopics').then(m => ({ default: m.AdminAskMitoTopics })));
const AdminUserFeedback = React.lazy(() => import('./components/AdminUserFeedback').then(m => ({ default: m.AdminUserFeedback })));
const AdminAppHealth = React.lazy(() => import('./components/AdminAppHealth').then(m => ({ default: m.AdminAppHealth })));
const AdminOtpLogs = React.lazy(() => import('./components/AdminOtpLogs').then(m => ({ default: m.AdminOtpLogs })));
const AdminSentEmails = React.lazy(() => import('./components/AdminSentEmails').then(m => ({ default: m.AdminSentEmails })));
const OrderManagementHub = React.lazy(() => import('./components/orderManagement/OrderManagementHub').then(m => ({ default: m.OrderManagementHub })));
const RevenueAnalyticsHub = React.lazy(() => import('./components/revenueAnalytics/RevenueAnalyticsHub').then(m => ({ default: m.RevenueAnalyticsHub })));
// Tab views extracted from this file (each owns its tab-local state and fetch logic)
const FoodLibraryView = React.lazy(() => import('./views/FoodLibraryView').then(m => ({ default: m.FoodLibraryView })));
const RecommendedFoodsView = React.lazy(() => import('./views/RecommendedFoodsView').then(m => ({ default: m.RecommendedFoodsView })));
const VideosView = React.lazy(() => import('./views/VideosView').then(m => ({ default: m.VideosView })));
const GuidesView = React.lazy(() => import('./views/GuidesView').then(m => ({ default: m.GuidesView })));
const NotificationsView = React.lazy(() => import('./views/NotificationsView').then(m => ({ default: m.NotificationsView })));
const FaqsView = React.lazy(() => import('./views/FaqsView').then(m => ({ default: m.FaqsView })));
const HealthInsightsView = React.lazy(() => import('./views/HealthInsightsView').then(m => ({ default: m.HealthInsightsView })));
const LegalDocumentsView = React.lazy(() => import('./views/LegalDocumentsView').then(m => ({ default: m.LegalDocumentsView })));
const ReportsAnalyticsView = React.lazy(() => import('./views/ReportsAnalyticsView').then(m => ({ default: m.ReportsAnalyticsView })));
const CouponsView = React.lazy(() => import('./views/CouponsView').then(m => ({ default: m.CouponsView })));
const PlansView = React.lazy(() => import('./views/PlansView').then(m => ({ default: m.PlansView })));
const FoundersView = React.lazy(() => import('./views/FoundersView').then(m => ({ default: m.FoundersView })));
const AiCoachSettingsView = React.lazy(() => import('./views/AiCoachSettingsView').then(m => ({ default: m.AiCoachSettingsView })));
import { AdminSidebar } from './components/AdminSidebar';





const AdminPanelContent: React.FC = () => {
  const { admin, token, isAuthenticated, login, register, logout, error, clearError, apiUrl } = useAdminAuth();
  const { showToast } = useToast();
  // Delete user, payment settings, refunds and "open portal as doctor" are SuperAdmin/Admin only
  const canManageSensitive = canManageSensitiveActions(admin?.role);

  // Surface failed API calls instead of failing silently (deduped so polling can't spam toasts)
  const lastErrorToastRef = useRef<{ msg: string; at: number }>({ msg: '', at: 0 });
  const toastErrorOnce = (msg: string) => {
    const now = Date.now();
    if (lastErrorToastRef.current.msg === msg && now - lastErrorToastRef.current.at < 10000) return;
    lastErrorToastRef.current = { msg, at: now };
    showToast(msg, 'error');
  };
  const reportApiError = async (res: Response, fallback: string, opts: { quiet403?: boolean } = {}) => {
    if (res.status === 401) return; // session expiry is handled by the auth interceptor (logout + message)
    let data: any = null;
    try { data = await res.clone().json(); } catch { /* non-JSON body */ }
    if (res.status === 403) {
      if (data?.tokenExpired === true || /token|authentication required/i.test(data?.message || '')) return;
      if (opts.quiet403) return;
      toastErrorOnce("You don't have permission for this action");
      return;
    }
    toastErrorOnce(data?.message ? `${fallback}: ${data.message}` : `${fallback} (HTTP ${res.status})`);
  };
  const reportNetworkError = (e: unknown, fallback: string) => {
    console.error(e);
    toastErrorOnce(`${fallback}: network error, please check your connection and try again.`);
  };

  // Login form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Registration form state
  const [isRegistering, setIsRegistering] = useState(false);
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regRole, setRegRole] = useState<'Admin' | 'Editor' | 'Doctor'>('Admin');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  // Password visibility states
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirmPassword, setShowRegConfirmPassword] = useState(false);

  // Helper to normalize view alias/sub-paths into actual render views and subpaths
  const resolveActiveView = (view: string): { baseView: string; subPath?: string } => {
    if (!view) return { baseView: 'dashboard' };
    const clean = view.replace(/^#\/?/, '').split('?')[0];
    const parts = clean.split('/');
    const rawBase = parts[0]?.trim() || 'dashboard';
    const sub = parts[1]?.trim();

    // Alias fallbacks for backward-compatibility and deep links
    if (rawBase === 'gateway-config' || rawBase === 'settings') {
      return { baseView: 'payments' };
    }
    if (rawBase === 'invoices') {
      return { baseView: 'revenue-transactions' };
    }
    if (rawBase === 'database-backup') {
      return { baseView: 'app-health', subPath: 'telemetry' };
    }
    if (rawBase === 'store-overview') {
      return { baseView: 'order-mgmt-overview' };
    }
    if (rawBase === 'shipping-pincodes') {
      return { baseView: 'store-products' };
    }
    if (rawBase === 'support') {
      return { baseView: 'tickets' };
    }
    if (rawBase === 'cancer-tests') {
      return { baseView: 'screening-tests' };
    }
    if (rawBase === 'lab-portal') {
      return { baseView: 'partner-labs' };
    }
    if (rawBase === 'vendor-portal') {
      return { baseView: 'vendors-management' };
    }
    if (rawBase === 'ask-mito-topics') {
      return { baseView: 'ask-mito-workflows' };
    }
    if (rawBase === 'daily-logging-workflows') {
      return { baseView: 'daily-workflows' };
    }

    return { baseView: rawBase, subPath: sub };
  };

  // Helper to extract initial route/view from URL (supports hash like #app-health or #app-health/crashes, or pathname)
  const getInitialAdminView = (): string => {
    try {
      if (typeof window === 'undefined') return 'dashboard';
      const hash = window.location.hash.replace(/^#\/?/, '').split('?')[0];
      const { baseView } = resolveActiveView(hash);
      if (baseView && baseView.trim() !== '') {
        return baseView.trim();
      }
      const path = window.location.pathname.replace(/^\//, '').split('/')[0];
      if (path && path !== 'admin' && path !== 'index.html' && path !== '') {
        return resolveActiveView(path).baseView;
      }
    } catch {
      // fallback
    }
    return 'dashboard';
  };

  // Active view: 'dashboard' | 'users' | 'foods' | 'videos' | 'guides' | 'notifications' | 'app-health'
  const [activeView, setActiveView] = useState<string>(() => getInitialAdminView());
  const [pendingEdits, setPendingEdits] = useState<any[]>([]);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [openGroups, setOpenGroups] = useState<{ [key: string]: boolean }>({
    dashboard: true,
    users: true,
    dental: true,
    appointments: true,
    diagnostics: true,
    store: true,
    revenueAnalytics: true,
    orderSupport: true,
    reports: true,
    telemetry: true,
    settings: true
  });

  const toggleGroup = (group: string) => {
    setOpenGroups(prev => ({ ...prev, [group]: !prev[group] }));
  };

  const [allAppointments, setAllAppointments] = useState<any[]>([]);
  const [appointmentsLoading, setAppointmentsLoading] = useState(false);
  const [apptPagination, setApptPagination] = useState({ total: 0, page: 1, limit: 25, pages: 1 });
  const [calendarTab, setCalendarTab] = useState<'month' | 'week' | 'day'>('month');
  const [calendarCurrentDate, setCalendarCurrentDate] = useState<Date>(new Date());

  const handleCalendarNav = (direction: 'prev' | 'next' | 'today') => {
    if (direction === 'today') {
      setCalendarCurrentDate(new Date());
      return;
    }
    const d = new Date(calendarCurrentDate);
    const step = direction === 'next' ? 1 : -1;
    if (calendarTab === 'month') {
      d.setMonth(d.getMonth() + step);
    } else if (calendarTab === 'week') {
      d.setDate(d.getDate() + (step * 7));
    } else {
      d.setDate(d.getDate() + step);
    }
    setCalendarCurrentDate(d);
  };

  const calendarMonthDays = useMemo(() => {
    const year = calendarCurrentDate.getFullYear();
    const month = calendarCurrentDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay(); // 0 is Sun
    const totalDays = new Date(year, month + 1, 0).getDate();
    const days: { dayNum: number; dateStr: string; isCurrentMonth: boolean }[] = [];
    
    // Previous month padding
    const prevMonthDays = new Date(year, month, 0).getDate();
    for (let i = firstDay - 1; i >= 0; i--) {
      const pDay = prevMonthDays - i;
      const prevMonth = month === 0 ? 11 : month - 1;
      const prevYear = month === 0 ? year - 1 : year;
      const dateStr = `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}-${String(pDay).padStart(2, '0')}`;
      days.push({ dayNum: pDay, dateStr, isCurrentMonth: false });
    }
    
    // Current month days
    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      days.push({ dayNum: d, dateStr, isCurrentMonth: true });
    }
    
    // Next month padding to fill complete weeks
    const remaining = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      const nextMonth = month === 11 ? 0 : month + 1;
      const nextYear = month === 11 ? year + 1 : year;
      const dateStr = `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
      days.push({ dayNum: i, dateStr, isCurrentMonth: false });
    }
    
    return days;
  }, [calendarCurrentDate]);

  const calendarWeekDays = useMemo(() => {
    const curr = new Date(calendarCurrentDate);
    const dayOfWeek = curr.getDay();
    const diff = (dayOfWeek === 0 ? -6 : 1) - dayOfWeek; // Monday
    const monday = new Date(curr);
    monday.setDate(curr.getDate() + diff);

    return Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' });
      return { dateStr, label, isToday: d.toDateString() === new Date().toDateString() };
    });
  }, [calendarCurrentDate]);

  const calendarDayStr = useMemo(() => {
    const y = calendarCurrentDate.getFullYear();
    const m = String(calendarCurrentDate.getMonth() + 1).padStart(2, '0');
    const d = String(calendarCurrentDate.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, [calendarCurrentDate]);
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [globalSearchResults, setGlobalSearchResults] = useState<any>(null);
  const [globalSearchLoading, setGlobalSearchLoading] = useState(false);
  const [showGlobalSearchModal, setShowGlobalSearchModal] = useState(false);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [showNotificationCenter, setShowNotificationCenter] = useState(false);
  const [globalSearchCategory, setGlobalSearchCategory] = useState<'all' | 'pages' | 'patients' | 'doctors' | 'products' | 'orders' | 'appointments'>('all');

  const matchedNavPages = useMemo(() => {
    const query = globalSearchQuery.trim().toLowerCase();
    if (!query) return [];
    return ADMIN_NAV_PAGES.filter(p =>
      p.title.toLowerCase().includes(query) ||
      p.subtitle.toLowerCase().includes(query) ||
      p.category.toLowerCase().includes(query) ||
      p.keywords.some(k => k.toLowerCase().includes(query))
    );
  }, [globalSearchQuery]);

  const popularNavPages = useMemo(() => {
    return [
      ADMIN_NAV_PAGES.find(p => p.id === 'app-health-versions')!,
      ADMIN_NAV_PAGES.find(p => p.id === 'revenue-overview')!,
      ADMIN_NAV_PAGES.find(p => p.id === 'users')!,
      ADMIN_NAV_PAGES.find(p => p.id === 'doctors-management')!,
      ADMIN_NAV_PAGES.find(p => p.id === 'store-products')!,
      ADMIN_NAV_PAGES.find(p => p.id === 'appointments-calendar')!,
    ].filter(Boolean);
  }, []);

  const handleSelectPatientFromSearch = (patient: any) => {
    setShowGlobalSearchModal(false);
    setGlobalSearchQuery('');
    fetchUserActivity(patient._id);
  };

  const handleFilterPatientInUsersTable = (patient: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setShowGlobalSearchModal(false);
    setGlobalSearchQuery('');
    setActiveView('users');
    setSearchQuery(patient.name || patient.email || patient.mobileNumber || '');
    fetchUsers(1, userPageSize, userSubFilter, patient.name || patient.email || patient.mobileNumber || '');
  };

  const handleSelectDoctorFromSearch = (_doctor: any) => {
    setShowGlobalSearchModal(false);
    setGlobalSearchQuery('');
    setActiveView('doctors-management');
    fetchActiveDoctors();
  };

  const handleSelectProductFromSearch = (_product: any) => {
    setShowGlobalSearchModal(false);
    setGlobalSearchQuery('');
    setActiveView('store-products');
  };

  const handleSelectOrderFromSearch = (_order: any) => {
    setShowGlobalSearchModal(false);
    setGlobalSearchQuery('');
    setActiveView('store-orders');
  };

  const handleSelectAppointmentFromSearch = (_appointment: any) => {
    setShowGlobalSearchModal(false);
    setGlobalSearchQuery('');
    setActiveView('appointments-upcoming');
  };

  const handleSelectNavPage = (navItem: AdminNavCatalogItem) => {
    setShowGlobalSearchModal(false);
    setGlobalSearchQuery('');
    setActiveView(navItem.view);
  };


  useEffect(() => {
    if (!globalSearchQuery.trim()) {
      setGlobalSearchResults(null);
      return;
    }
    const delay = setTimeout(async () => {
      setGlobalSearchLoading(true);
      try {
        const res = await fetch(`${apiUrl}/admin/global-search?q=${encodeURIComponent(globalSearchQuery)}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          setGlobalSearchResults(await res.json());
        }
      } catch (e) {
        console.error(e);
      } finally {
        setGlobalSearchLoading(false);
      }
    }, 300);
    return () => clearTimeout(delay);
  }, [globalSearchQuery]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setShowGlobalSearchModal(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);



  // API Data states
  const [stats, setStats] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearchQuery = useDebouncedValue(searchQuery, 300);
  // One AbortController per list so a newer request cancels the stale one
  const abortControllersRef = useRef<Record<string, AbortController>>({});
  const nextAbortSignal = (key: string) => {
    abortControllersRef.current[key]?.abort();
    const controller = new AbortController();
    abortControllersRef.current[key] = controller;
    return controller.signal;
  };
  const isAbortError = (e: any) => e?.name === 'AbortError';
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10, pages: 1 });
  const [userPageSize, setUserPageSize] = useState<number>(10);
  const [userSubFilter, setUserSubFilter] = useState<string>('all');
  const [usersLoading, setUsersLoading] = useState<boolean>(false);
  const [isLiveSyncEnabled, setIsLiveSyncEnabled] = useState<boolean>(true);
  const [subModalUser, setSubModalUser] = useState<any | null>(null);
  const [subModalMode, setSubModalMode] = useState<'manage' | 'grant' | 'cancel' | 'coupon'>('grant');
  const [subGrantPlanId, setSubGrantPlanId] = useState<string>('');
  const [subGrantDurationDays, setSubGrantDurationDays] = useState<number>(365);
  const [subGrantCustomDate, setSubGrantCustomDate] = useState<string>('');
  const [subGrantKind, setSubGrantKind] = useState<'paid' | 'trial'>('paid');
  const [subGrantNote, setSubGrantNote] = useState<string>('');
  const [couponCodeInput, setCouponCodeInput] = useState<string>('');
  const [couponDiscountType, setCouponDiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [couponDiscountValue, setCouponDiscountValue] = useState<number>(100);
  const [couponExpiryPreset, setCouponExpiryPreset] = useState<string>('30d');
  const [couponCustomExpiryDate, setCouponCustomExpiryDate] = useState<string>('');
  const [couponMessage, setCouponMessage] = useState<string>('');
  const [couponActionLoading, setCouponActionLoading] = useState<boolean>(false);
  const [subCancelImmediate, setSubCancelImmediate] = useState<boolean>(false);
  const [subCancelReason, setSubCancelReason] = useState<string>('');
  const [subActionLoading, setSubActionLoading] = useState<boolean>(false);

  // Tobacco Stain Reviews & Patient Activity states
  const [stainReviews, setStainReviews] = useState<any[]>([]);
  const [stainReviewsLoading, setStainReviewsLoading] = useState(false);
  const [selectedStainReview, setSelectedStainReview] = useState<any | null>(null);
  const [stainFilter, setStainFilter] = useState<'all' | 'pending' | 'reviewed'>('all');
  const [activeDoctors, setActiveDoctors] = useState<any[]>([]);
  const [doctorPortalSession, setDoctorPortalSession] = useState<{ id: string; name: string; token: string } | null>(null);

  const handleLaunchDoctorPortal = async (doctor: any) => {
    if (!canManageSensitive) {
      showToast("You don't have permission for this action", 'error');
      return;
    }
    try {
      const docId = doctor._id || doctor.id;
      if (!activeDoctors || activeDoctors.length === 0) {
        try {
          const docsRes = await fetch(`${apiUrl}/admin/doctors`, {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (docsRes.ok) {
            setActiveDoctors(await docsRes.json());
          }
        } catch (e) { }
      }
      const res = await fetch(`${apiUrl}/admin/doctors/${docId}/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || 'Failed to switch to Doctor Dashboard');
        return;
      }
      setDoctorPortalSession({
        id: docId,
        name: data.doctor?.name || doctor.name || 'Doctor',
        token: data.token
      });
    } catch (err: any) {
      console.error('Error switching to doctor portal:', err);
      alert('Network error switching to Doctor Dashboard');
    }
  };

  const handleSwitchDoctor = async (docId: string) => {
    if (!canManageSensitive) {
      showToast("You don't have permission for this action", 'error');
      return;
    }
    try {
      const res = await fetch(`${apiUrl}/admin/doctors/${docId}/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || 'Failed to switch doctor');
        return;
      }
      const matchedDoc = activeDoctors.find((d: any) => d._id === docId);
      setDoctorPortalSession({
        id: docId,
        name: data.doctor?.name || matchedDoc?.name || 'Doctor',
        token: data.token
      });
    } catch (err: any) {
      console.error('Error switching doctor:', err);
      alert('Network error switching doctor');
    }
  };
  const [labs, setLabs] = useState<any[]>([]);

  const [patients, setPatients] = useState<any[]>([]);
  const [patientsLoading, setPatientsLoading] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<any | null>(null);
  const [patientTimeline, setPatientTimeline] = useState<any[]>([]);
  const [patientTimelineLoading, setPatientTimelineLoading] = useState(false);
  const [patientSearch, setPatientSearch] = useState('');
  const debouncedPatientSearch = useDebouncedValue(patientSearch, 300);
  const [patientStatusFilter, setPatientStatusFilter] = useState('all');
  const [patientPagination, setPatientPagination] = useState({ total: 0, page: 1, limit: 25, pages: 1 });

  // Recommendation form state
  const [recommendationText, setRecommendationText] = useState('');
  const [notificationChannels, setNotificationChannels] = useState<{ email: boolean; sms: boolean; push: boolean }>({
    email: false,
    sms: false,
    push: false
  });
  const [recommendationSending, setRecommendationSending] = useState(false);

  // Sync activeView with browser history back/forward and hash changes
  useEffect(() => {
    const handlePopState = (e: PopStateEvent) => {
      if (e.state && e.state.view) {
        setActiveView(e.state.view);
        if (e.state.selectedPatientId === null) {
          setSelectedPatient(null);
        }
        if (e.state.selectedStainReviewId === null) {
          setSelectedStainReview(null);
        }
      } else {
        const hash = window.location.hash.replace(/^#\/?/, '').split('?')[0];
        const { baseView } = resolveActiveView(hash);
        if (baseView && baseView !== activeView) {
          setActiveView(baseView);
        }
      }
    };

    const handleHashChange = () => {
      const hash = window.location.hash.replace(/^#\/?/, '').split('?')[0];
      const { baseView } = resolveActiveView(hash);
      if (baseView && baseView !== activeView) {
        setActiveView(baseView);
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handleHashChange);

    // Ensure current hash reflects activeView on initial load without blowing away subpaths
    const currentHash = window.location.hash.replace(/^#\/?/, '').split('?')[0];
    const { baseView: currentBase } = resolveActiveView(currentHash);
    if (!currentBase) {
      window.history.replaceState(
        { view: activeView, selectedPatientId: selectedPatient?._id || null, selectedStainReviewId: selectedStainReview?._id || null },
        '',
        `#${activeView}`
      );
    }

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, [activeView, selectedPatient, selectedStainReview]);

  // Synchronize URL hash whenever activeView changes
  useEffect(() => {
    const currentHash = window.location.hash.replace(/^#\/?/, '').split('?')[0];
    const { baseView: currentBase } = resolveActiveView(currentHash);
    if (currentBase !== activeView) {
      const subPath = currentHash.includes('/') ? currentHash.slice(currentHash.indexOf('/')) : '';
      const targetHash = subPath ? `#${activeView}${subPath}` : `#${activeView}`;
      window.history.pushState(
        { view: activeView, selectedPatientId: selectedPatient?._id || null, selectedStainReviewId: selectedStainReview?._id || null },
        '',
        targetHash
      );
    }
  }, [activeView, selectedPatient, selectedStainReview]);

  const navigateToView = (viewName: string) => {
    const { baseView, subPath } = resolveActiveView(viewName);
    setActiveView(baseView);
    setSelectedPatient(null);
    setSelectedStainReview(null);
    const targetHash = subPath ? `#${baseView}/${subPath}` : `#${baseView}`;
    window.history.pushState({ view: baseView, selectedPatientId: null, selectedStainReviewId: null }, '', targetHash);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  };





  const [tickets, setTickets] = useState<any[]>([]);
  const [ticketPagination, setTicketPagination] = useState({ total: 0, page: 1, limit: 20, pages: 1 });
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<any | null>(null);
  const [ticketAnswer, setTicketAnswer] = useState('');







  // User activity modal states
  const [selectedUserActivity, setSelectedUserActivity] = useState<any>(null);
  const [showUserModal, setShowUserModal] = useState<boolean>(false);
  const [userModalTab, setUserModalTab] = useState<'feed' | 'overview' | 'food' | 'glucose' | 'reports' | 'coaching' | 'notify' | 'habits' | 'subscription' | 'appointments' | 'orders' | 'telemetry' | 'support'>('feed');
  const [activityCategoryFilter, setActivityCategoryFilter] = useState<string>('all');
  const [activityFilterSearch, setActivityFilterSearch] = useState<string>('');
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [coachingSessions, setCoachingSessions] = useState<any[]>([]);
  const [userModalNotify, setUserModalNotify] = useState({ title: '', body: '' });

  // Subscription & Payment states
  const [plans, setPlans] = useState<any[]>([]);


  const [paymentConfig, setPaymentConfig] = useState<any>(null);
  // Last config as returned by the API (used to send Razorpay fields unchanged for Editors)
  const loadedPaymentConfigRef = useRef<any>(null);
  const [savingPaymentConfig, setSavingPaymentConfig] = useState(false);
  const [paymentStats, setPaymentStats] = useState<any>(null);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [txPagination, setTxPagination] = useState({ total: 0, page: 1, limit: 10, pages: 1 });
  const [selectedTx, setSelectedTx] = useState<any>(null);
  const [refundAmount, setRefundAmount] = useState('');
  const [showOverrideModal, setShowOverrideModal] = useState(false);
  const [selectedSubId, setSelectedSubId] = useState('');
  const [overrideForm, setOverrideForm] = useState({
    action: 'cancel' as 'cancel' | 'extend' | 'change-plan',
    days: 30,
    planId: '',
    billingCycle: 'monthly' as 'monthly' | 'yearly'
  });
  const [paymentTab, setPaymentTab] = useState<'billing' | 'common' | 'transactions' | 'branding'>('billing');
  const [uploadingLogo, setUploadingLogo] = useState(false);

  // Fetch data depending on active view
  useEffect(() => {
    if (isAuthenticated && admin && admin.role !== 'Doctor' && admin.role !== 'Vendor' && admin.role !== 'LabPartner') {
      if (activeView === 'dashboard') { fetchStats(); fetchPaymentStats(); }
      if (activeView === 'users') fetchUsers(1);
      if (activeView === 'pendingEdits') fetchPendingEdits();
      if (activeView === 'tickets') fetchTickets(1);
      if (activeView === 'payments') {
        fetchPaymentConfig();
        fetchPaymentStats();
        fetchTransactions(1);
        fetchPlans();
      }
      if (activeView === 'aicoach') {
        fetchPaymentConfig();
      }
      // foods, recFoods, videos, guides, faqs, plans, coupons, legal, app-user-terms, healthInsights,
      // founders and reports-analytics fetch their own data on mount (see src/views/)
      if (activeView.startsWith('appointments-') || activeView === 'appointments-list') {
        fetchAdminAppointments(1);
      }
    }
  }, [isAuthenticated, admin, activeView, debouncedSearchQuery]);

  // Calendar: refetch only the visible date range when navigating
  useEffect(() => {
    if (isAuthenticated && admin && activeView === 'appointments-calendar') {
      fetchAdminAppointments(1);
    }
  }, [calendarCurrentDate]);

  useEffect(() => {
    if (isAuthenticated && admin && admin.role !== 'Doctor' && admin.role !== 'Vendor' && admin.role !== 'LabPartner') {
      fetchPaymentConfig();
      fetchTickets();
      fetchStainReviews();
    }
  }, [isAuthenticated, admin]);

  // Periodic Live Telemetry & Auto-Refresh Sync (every 30 seconds when enabled)
  useEffect(() => {
    if (!isLiveSyncEnabled || !isAuthenticated || !admin) return;

    const interval = setInterval(() => {
      if (activeView === 'users') {
        fetchUsers(pagination.page, userPageSize, userSubFilter, searchQuery);
      } else if (activeView === 'dashboard') {
        fetchStats();
      } else if (activeView.startsWith('appointments-')) {
        fetchAdminAppointments(apptPagination.page);
      }
    }, 30000);

    return () => clearInterval(interval);
  }, [isLiveSyncEnabled, isAuthenticated, admin, activeView, pagination.page, userPageSize, userSubFilter, debouncedSearchQuery, apptPagination.page]);

  useEffect(() => {
    if (isAuthenticated && admin && (admin.role === 'SuperAdmin' || admin.role === 'Admin' || admin.role === 'Doctor' || admin.role === 'Editor')) {
      if (activeView === 'stain-reviews') {
        fetchStainReviews();
      }
    }
  }, [isAuthenticated, admin, activeView]);

  // Patient directory: server-side search (debounced) + status filter + pagination
  useEffect(() => {
    if (isAuthenticated && admin && (admin.role === 'SuperAdmin' || admin.role === 'Admin' || admin.role === 'Doctor' || admin.role === 'Editor')) {
      if (activeView === 'patient-activity') {
        fetchPatients(1);
      }
    }
  }, [isAuthenticated, admin, activeView, debouncedPatientSearch, patientStatusFilter]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    setLoggingIn(true);
    await login(email, password);
    setLoggingIn(false);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    if (regPassword !== regConfirmPassword) {
      setValidationError('Passwords do not match.');
      return;
    }
    setLoggingIn(true);
    const success = await register(regName, regEmail, regRole, regPassword);
    setLoggingIn(false);
    if (success) {
      setRegName('');
      setRegEmail('');
      setRegPassword('');
      setRegConfirmPassword('');
      setIsRegistering(false);
    }
  };

  // --- API OPERATIONS ---

  const fetchStainReviews = async () => {
    setStainReviewsLoading(true);
    try {
      const res = await fetch(`${apiUrl}/admin/stain-reviews`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) await reportApiError(res, 'Failed to load stain reviews');
      if (res.ok) {
        setStainReviews(await res.json());
      }
      fetchActiveDoctors();
      fetchLabs();
    } catch (e) {
      reportNetworkError(e, 'Failed to load stain reviews');
    } finally {
      setStainReviewsLoading(false);
    }
  };

  const fetchActiveDoctors = async () => {
    try {
      const res = await fetch(`${apiUrl}/admin/doctors`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) await reportApiError(res, 'Failed to load doctors', { quiet403: true });
      if (res.ok) {
        setActiveDoctors(await res.json());
      }
    } catch (e) {
      reportNetworkError(e, 'Failed to load doctors');
    }
  };

  const fetchLabs = async () => {
    try {
      const res = await fetch(`${apiUrl}/labs/admin/labs`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) await reportApiError(res, 'Failed to load labs', { quiet403: true });
      if (res.ok) {
        setLabs(await res.json());
      }
    } catch (e) {
      reportNetworkError(e, 'Failed to load labs');
    }
  };

  const assignDoctorToReview = async (logId: string, doctorId: string) => {
    try {
      const res = await fetch(`${apiUrl}/admin/stain-reviews/${logId}/assign`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ doctorId })
      });
      if (res.ok) {
        alert('Doctor assigned successfully!');
        fetchStainReviews();
      } else {
        const err = await res.json();
        alert(err.message || 'Failed to assign doctor.');
      }
    } catch (e) {
      console.error('Error assigning doctor:', e);
      alert('Error communicating with server.');
    }
  };

  const fetchPatients = async (page: number = patientPagination.page) => {
    const signal = nextAbortSignal('patients');
    setPatientsLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(patientPagination.limit) });
      if (debouncedPatientSearch.trim()) params.set('search', debouncedPatientSearch.trim());
      if (patientStatusFilter !== 'all') params.set('status', patientStatusFilter);
      const res = await fetch(`${apiUrl}/admin/patients?${params.toString()}`, {
        headers: { 'Authorization': `Bearer ${token}` },
        signal
      });
      if (!res.ok) await reportApiError(res, 'Failed to load patients');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          // Older backend without pagination support
          setPatients(data);
          setPatientPagination(prev => ({ ...prev, total: data.length, page: 1, pages: 1, limit: Math.max(prev.limit, data.length) }));
        } else {
          setPatients(data.items || []);
          setPatientPagination({ total: data.total ?? 0, page: data.page ?? page, limit: data.limit ?? patientPagination.limit, pages: data.pages ?? 1 });
        }
      }
    } catch (e) {
      if (isAbortError(e)) return;
      reportNetworkError(e, 'Failed to load patients');
    } finally {
      if (!signal.aborted) setPatientsLoading(false);
    }
  };

  const fetchPatientTimeline = async (patientId: string) => {
    setPatientTimelineLoading(true);
    try {
      const res = await fetch(`${apiUrl}/admin/patients/${patientId}/activity`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) await reportApiError(res, 'Failed to load patient timeline');
      if (res.ok) {
        const data = await res.json();
        setSelectedPatient(data.patient);
        setPatientTimeline(data.timeline);
      }
    } catch (e) {
      reportNetworkError(e, 'Failed to load patient timeline');
    } finally {
      setPatientTimelineLoading(false);
    }
  };

  const submitRecommendation = async (logId: string) => {
    if (!recommendationText.trim()) {
      alert('Please enter a recommendation.');
      return;
    }
    const channels = Object.keys(notificationChannels).filter(k => (notificationChannels as any)[k]);
    if (channels.length === 0) {
      alert('Please select at least one delivery channel (Email, SMS, or Push).');
      return;
    }

    setRecommendationSending(true);
    try {
      const res = await fetch(`${apiUrl}/admin/stain-reviews/${logId}/recommendation`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          recommendationText,
          channels
        })
      });

      if (res.ok) {
        alert('Recommendation sent successfully!');
        setRecommendationText('');
        setNotificationChannels({ email: false, sms: false, push: false });
        setSelectedStainReview(null);
        fetchStainReviews();
      } else {
        const data = await res.json();
        alert(`Error: ${data.message}`);
      }
    } catch (e) {
      console.error(e);
      alert('Failed to send recommendation.');
    } finally {
      setRecommendationSending(false);
    }
  };

  const fetchAdminAppointments = async (page: number = apptPagination.page) => {
    const signal = nextAbortSignal('appointments');
    setAppointmentsLoading(true);
    try {
      const params = new URLSearchParams();
      const isCalendar = activeView === 'appointments-calendar';
      if (isCalendar) {
        // Calendar needs every appointment in the visible range (month grid / week / day), not a page
        const dates = [...calendarMonthDays.map(d => d.dateStr), ...calendarWeekDays.map(d => d.dateStr), calendarDayStr].sort();
        params.set('dateFrom', dates[0]);
        params.set('dateTo', dates[dates.length - 1]);
      } else {
        const viewType = activeView.replace('appointments-', '');
        const statusByView: Record<string, string> = { upcoming: 'pending,confirmed', completed: 'completed', cancelled: 'cancelled' };
        params.set('page', String(page));
        params.set('limit', String(apptPagination.limit));
        if (statusByView[viewType]) params.set('status', statusByView[viewType]);
      }
      const res = await fetch(`${apiUrl}/admin/appointments?${params.toString()}`, {
        headers: { 'Authorization': `Bearer ${token}` },
        signal
      });
      if (!res.ok) await reportApiError(res, 'Failed to load appointments');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setAllAppointments(data);
          setApptPagination(prev => ({ ...prev, total: data.length, page: 1, pages: 1 }));
        } else {
          setAllAppointments(data.items || []);
          setApptPagination({ total: data.total ?? 0, page: data.page ?? page, limit: data.limit ?? apptPagination.limit, pages: data.pages ?? 1 });
        }
      }
    } catch (e) {
      if (isAbortError(e)) return;
      reportNetworkError(e, 'Failed to load appointments');
    } finally {
      if (!signal.aborted) setAppointmentsLoading(false);
    }
  };

  const [csvExporting, setCsvExporting] = useState<string | null>(null);
  const exportCsvFromServer = async (key: string, path: string, fallbackName: string) => {
    setCsvExporting(key);
    try {
      await downloadWithAuth(`${apiUrl}${path}`, token, fallbackName);
    } catch (e: any) {
      console.error(e);
      alert(e?.message || 'Failed to export CSV.');
    } finally {
      setCsvExporting(null);
    }
  };

  const fetchStats = async () => {
    try {
      const res = await fetch(`${apiUrl}/admin/stats`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) await reportApiError(res, 'Failed to load dashboard stats');
      if (res.ok) setStats(await res.json());
    } catch (e) {
      reportNetworkError(e, 'Failed to load dashboard stats');
    }
  };


  const fetchUsers = async (
    page: number = pagination.page,
    limit: number = userPageSize,
    subStatus: string = userSubFilter,
    q: string = searchQuery
  ) => {
    const signal = nextAbortSignal('users');
    try {
      setUsersLoading(true);
      const res = await fetch(`${apiUrl}/admin/users?page=${page}&limit=${limit}&q=${encodeURIComponent(q)}&subStatus=${subStatus}`, {
        headers: { 'Authorization': `Bearer ${token}` },
        signal
      });
      if (!res.ok) await reportApiError(res, 'Failed to load users');
      if (res.ok) {
        const data = await res.json();
        setUsers(data.users || []);
        const pag = data.pagination || data;
        setPagination({
          total: pag.total ?? 0,
          page: pag.page ?? page,
          limit: pag.limit ?? limit,
          pages: pag.pages ?? 1
        });
      }
    } catch (e) {
      if (isAbortError(e)) return;
      reportNetworkError(e, 'Failed to load users');
    } finally {
      if (!signal.aborted) setUsersLoading(false);
    }
  };

  const handleAdminCancelSubscription = async (userId: string, immediate: boolean = false, reason: string = '') => {
    if (!canManageSensitive) {
      showToast("You don't have permission for this action", 'error');
      return;
    }
    const confirmPrompt = immediate
      ? 'Are you sure you want to CANCEL this subscription IMMEDIATELY? Access will be revoked right now.'
      : 'Cancel auto-renewal? User access will remain active until their billing period ends.';
    if (!confirm(confirmPrompt)) return;

    setSubActionLoading(true);
    try {
      const res = await fetch(`${apiUrl}/admin/users/${userId}/subscription/cancel`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ immediate, reason })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to cancel subscription.');
      alert(data.message || 'Subscription cancelled successfully.');
      setSubModalUser(null);
      fetchUsers(pagination.page, userPageSize, userSubFilter);
      if (selectedUserActivity && selectedUserActivity.user?._id === userId) {
        fetchUserActivity(userId);
      }
    } catch (err: any) {
      alert(err.message || 'Error cancelling subscription.');
    } finally {
      setSubActionLoading(false);
    }
  };

  const handleAdminGrantSubscription = async (userId: string) => {
    if (!canManageSensitive) {
      showToast("You don't have permission for this action", 'error');
      return;
    }
    if (subGrantDurationDays === -1 && !subGrantCustomDate) {
      alert('Please select a custom end date and time.');
      return;
    }
    setSubActionLoading(true);
    try {
      const res = await fetch(`${apiUrl}/admin/users/${userId}/subscription/add`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          planId: subGrantPlanId || undefined,
          durationDays: subGrantDurationDays === -1 ? undefined : subGrantDurationDays,
          customEndDate: subGrantDurationDays === -1 ? new Date(subGrantCustomDate).toISOString() : undefined,
          type: subGrantKind,
          note: subGrantNote
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to grant subscription.');
      alert(data.message || 'Subscription granted successfully!');
      setSubModalUser(null);
      fetchUsers(pagination.page, userPageSize, userSubFilter);
      if (selectedUserActivity && selectedUserActivity.user?._id === userId) {
        fetchUserActivity(userId);
      }
    } catch (err: any) {
      alert(err.message || 'Error granting subscription.');
    } finally {
      setSubActionLoading(false);
    }
  };

  const handleAdminSendCoupon = async (userId: string) => {
    if (!canManageSensitive) {
      showToast("You don't have permission for this action", 'error');
      return;
    }
    if (!subModalUser?.email) {
      alert('This user does not have an email address to receive the coupon voucher.');
      return;
    }
    setCouponActionLoading(true);
    try {
      let expiryDate: string | undefined = undefined;
      if (couponExpiryPreset === '7d') {
        expiryDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      } else if (couponExpiryPreset === '14d') {
        expiryDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
      } else if (couponExpiryPreset === '30d') {
        expiryDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      } else if (couponExpiryPreset === 'custom') {
        if (!couponCustomExpiryDate) {
          alert('Please pick a custom expiration date & time.');
          setCouponActionLoading(false);
          return;
        }
        expiryDate = new Date(couponCustomExpiryDate).toISOString();
      }

      const res = await fetch(`${apiUrl}/admin/users/${userId}/subscription/send-coupon`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          code: couponCodeInput.trim().toUpperCase() || undefined,
          discountType: couponDiscountType,
          discountValue: couponDiscountValue,
          expiryDate,
          message: couponMessage.trim() || undefined
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to send coupon email.');
      alert(data.message || 'Coupon voucher successfully generated and emailed to user!');
      setSubModalUser(null);
    } catch (err: any) {
      alert(err.message || 'Error sending coupon.');
    } finally {
      setCouponActionLoading(false);
    }
  };

  const handleToggleUserBlock = async (userId: string, currentBlockStatus: boolean) => {
    let reason = '';
    if (!currentBlockStatus) {
      // Prompt for reason only when blocking the user
      const promptReason = prompt('Please enter the reason for blocking this user account:');
      if (promptReason === null) return; // Cancel if prompt is cancelled
      reason = promptReason.trim();
      if (!reason) {
        alert('A block reason is required.');
        return;
      }
    }

    try {
      const response = await fetch(`${apiUrl}/admin/users/${userId}/block`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ isBlocked: !currentBlockStatus, reason })
      });
      if (response.ok) {
        fetchUsers(pagination.page);
      } else {
        await reportApiError(response, 'Failed to update block status');
      }
    } catch (e) {
      reportNetworkError(e, 'Failed to update block status');
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!canManageSensitive) {
      showToast("You don't have permission for this action", 'error');
      return;
    }
    if (!confirm('Are you sure you want to permanently delete this user and all their food logs, reports, and notifications? This action cannot be undone.')) return;
    try {
      const response = await fetch(`${apiUrl}/admin/users/${userId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (response.ok) {
        alert('User account deleted successfully.');
        fetchUsers(pagination.page);
      } else if (response.status === 403) {
        await reportApiError(response, 'Error deleting user');
      } else {
        const err = await response.json().catch(() => ({}));
        alert(err.message || 'Error deleting user.');
      }
    } catch (e) {
      reportNetworkError(e, 'Error deleting user');
    }
  };

  const handleRestoreUser = async (userId: string, userName?: string) => {
    if (!canManageSensitive) {
      showToast("You don't have permission for this action", 'error');
      return;
    }
    if (!confirm(`Are you sure you want to restore the account for ${userName || 'this patient'}? This will revoke the 30-day deletion quarantine and allow them to log in immediately.`)) return;
    try {
      const response = await fetch(`${apiUrl}/admin/users/${userId}/restore`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (response.ok) {
        alert('User account successfully restored! The user has been emailed and can now log in.');
        fetchUsers(pagination.page);
      } else {
        const err = await response.json();
        alert(err.message || 'Error restoring user.');
      }
    } catch (e) {
      reportNetworkError(e, 'Error restoring user');
      alert('Error connecting to server.');
    }
  };

  const handleSearchUsers = (q: string = searchQuery, filter: string = userSubFilter, limit: number = userPageSize) => {
    fetchUsers(1, limit, filter, q);
  };

  const fetchPendingEdits = async () => {
    try {
      const res = await fetch(`${apiUrl}/admin/profile-edits`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) await reportApiError(res, 'Failed to load pending profile edits');
      if (res.ok) {
        const data = await res.json();
        setPendingEdits(data);
      }
    } catch (e) {
      reportNetworkError(e, 'Failed to load pending profile edits');
    }
  };

  const handleApproveEdit = async (userId: string) => {
    if (!confirm('Are you sure you want to approve these changes? They will overwrite the user\'s current profile.')) return;
    try {
      const response = await fetch(`${apiUrl}/admin/profile-edits/${userId}/approve`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        alert('Edits approved successfully.');
        fetchPendingEdits();
      } else {
        const err = await response.json();
        alert(err.message || 'Error approving edits.');
      }
    } catch (e) {
      reportNetworkError(e, 'Error approving edits');
    }
  };

  const handleRejectEdit = async (userId: string) => {
    if (!confirm('Are you sure you want to reject these changes? The user will be notified via email.')) return;
    try {
      const response = await fetch(`${apiUrl}/admin/profile-edits/${userId}/reject`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        alert('Edits rejected successfully.');
        fetchPendingEdits();
      } else {
        const err = await response.json();
        alert(err.message || 'Error rejecting edits.');
      }
    } catch (e) {
      reportNetworkError(e, 'Error rejecting edits');
    }
  };

  const fetchUserActivity = async (userId: string, defaultTab: 'feed' | 'overview' | 'food' | 'glucose' | 'reports' | 'coaching' | 'notify' | 'habits' | 'subscription' | 'appointments' | 'orders' | 'telemetry' | 'support' = 'feed') => {
    try {
      setUserModalTab(defaultTab);
      setSelectedUserActivity(null);
      setCoachingSessions([]);
      setActivityCategoryFilter('all');
      setActivityFilterSearch('');
      setExpandedLogId(null);
      setActiveView('patient-details');
      const res = await fetch(`${apiUrl}/admin/users/${userId}/activity`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) await reportApiError(res, 'Failed to load user activity');
      if (res.ok) {
        const data = await res.json();
        setSelectedUserActivity(data);
        setUserModalNotify({
          title: 'Glucose & Food Alert',
          body: `Hi ${data.user.name || 'Patient'}, please check your glucose readings. Let's make sure we log our meals today to avoid any blood sugar spikes!`
        });
      }
      const coachRes = await fetch(`${apiUrl}/admin/users/${userId}/coaching`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (coachRes.ok) {
        const coachData = await coachRes.json();
        setCoachingSessions(coachData);
      }
    } catch (e) {
      reportNetworkError(e, 'Failed to load user activity');
    }
  };

  const handleSendUserDirectNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserActivity?.user?._id) return;
    try {
      const response = await fetch(`${apiUrl}/admin/notifications/send`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          userId: selectedUserActivity.user._id,
          title: userModalNotify.title,
          body: userModalNotify.body
        })
      });
      if (response.ok) {
        alert('Alert push notification dispatched successfully!');
      } else {
        alert('Failed to dispatch alert push notification.');
      }
    } catch (e) {
      console.error(e);
      alert('Error dispatching alert notification.');
    }
  };

  const handleDownloadInvoicePdf = async (invId: string, invoiceNumber?: string) => {
    try {
      const endpoint = `${apiUrl.endsWith('/api') ? apiUrl : apiUrl + '/api'}/subscriptions/invoices/${invId}/download?token=${token}`;
      const res = await fetch(endpoint, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (!res.ok) {
        const errorJson = await res.json().catch(() => ({}));
        alert(errorJson.message || `Failed to download invoice (HTTP ${res.status}).`);
        return;
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Invoice-${invoiceNumber || invId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error('Invoice download error:', err);
      window.open(`${apiUrl.endsWith('/api') ? apiUrl : apiUrl + '/api'}/subscriptions/invoices/${invId}/download?token=${token}`, '_blank');
    }
  };




























  // --- TICKETS API ---
  const fetchTickets = async (page: number = ticketPagination.page) => {
    const signal = nextAbortSignal('tickets');
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(ticketPagination.limit) });
      const res = await fetch(`${apiUrl}/admin/support/tickets?${params.toString()}`, { headers: { 'Authorization': `Bearer ${token}` }, signal });
      if (!res.ok) await reportApiError(res, 'Failed to load support tickets');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setTickets(data);
          setTicketPagination(prev => ({ ...prev, total: data.length, page: 1, pages: 1 }));
        } else {
          setTickets(data.items || []);
          setTicketPagination({ total: data.total ?? 0, page: data.page ?? page, limit: data.limit ?? ticketPagination.limit, pages: data.pages ?? 1 });
        }
      }
    } catch (e) {
      if (isAbortError(e)) return;
      reportNetworkError(e, 'Failed to load support tickets');
    }
  };

  const handleTicketAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket) return;
    try {
      const res = await fetch(`${apiUrl}/admin/support/tickets/${selectedTicket._id}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ answer: ticketAnswer })
      });
      if (res.ok) {
        alert('Answer sent to user via email.');
        setShowTicketModal(false);
        setSelectedTicket(null);
        setTicketAnswer('');
        fetchTickets();
      } else {
        const data = await res.json();
        alert(data.message || 'Error sending answer.');
      }
    } catch (e) { reportNetworkError(e, 'Error sending answer'); }
  };

  // --- SUBSCRIPTIONS & PAYMENTS API OPERATIONS ---

  const fetchPlans = async () => {
    try {
      const res = await fetch(`${apiUrl}/admin/payments/plans`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) await reportApiError(res, 'Failed to load plans');
      if (res.ok) setPlans(await res.json());
    } catch (e) {
      reportNetworkError(e, 'Failed to load plans');
    }
  };

  const fetchPaymentConfig = async () => {
    try {
      const res = await fetch(`${apiUrl}/admin/payments/config`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) await reportApiError(res, 'Failed to load settings');
      if (res.ok) {
        const cfg = await res.json();
        loadedPaymentConfigRef.current = cfg;
        setPaymentConfig(cfg);
      }
    } catch (e) {
      reportNetworkError(e, 'Failed to load settings');
    }
  };

  const fetchPaymentStats = async () => {
    try {
      const res = await fetch(`${apiUrl}/admin/payments/dashboard`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) await reportApiError(res, 'Failed to load payment stats');
      if (res.ok) setPaymentStats(await res.json());
    } catch (e) {
      reportNetworkError(e, 'Failed to load payment stats');
    }
  };

  const fetchTransactions = async (pageNumber = 1) => {
    try {
      const res = await fetch(`${apiUrl}/admin/payments/transactions?q=${encodeURIComponent(searchQuery)}&page=${pageNumber}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) await reportApiError(res, 'Failed to load transactions');
      if (res.ok) {
        const data = await res.json();
        setTransactions(data.transactions);
        setTxPagination(data.pagination);
      }
    } catch (e) {
      reportNetworkError(e, 'Failed to load transactions');
    }
  };







  const handleConfigSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPaymentConfig(true);
    try {
      const response = await fetch(`${apiUrl}/admin/payments/config`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        // Editors can't change Razorpay fields: send them exactly as loaded (secrets as '' = keep)
        body: JSON.stringify(toPaymentConfigPayload(paymentConfig, canManageSensitive ? undefined : loadedPaymentConfigRef.current))
      });

      if (response.ok) {
        alert('Payment configurations updated successfully.');
        fetchPaymentConfig();
      } else if (response.status === 403) {
        await reportApiError(response, 'Failed to save settings');
      } else {
        const data = await response.json().catch(() => ({}));
        alert(data.message || 'Failed to save settings.');
      }
    } catch (e) {
      reportNetworkError(e, 'Failed to save settings');
    } finally {
      setSavingPaymentConfig(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    const formData = new FormData();
    formData.append('logo', file);

    setUploadingLogo(true);
    try {
      const response = await fetch(`${apiUrl}/admin/branding/upload-logo`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });
      const data = await response.json();
      if (response.ok) {
        setPaymentConfig({ ...paymentConfig, appLogoUrl: data.logoUrl });
        alert('Logo uploaded successfully! Click Save Settings to apply changes.');
      } else {
        alert(data.message || 'Logo upload failed.');
      }
    } catch (err) {
      console.error(err);
      alert('Error uploading logo.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleRefundSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTx) return;
    if (!canManageSensitive) {
      showToast("You don't have permission for this action", 'error');
      return;
    }
    const partialAmount = refundAmount ? parseFloat(refundAmount) : NaN;
    if (refundAmount && (!Number.isFinite(partialAmount) || partialAmount <= 0)) {
      alert('Please enter a valid refund amount, or leave it blank for a full refund.');
      return;
    }
    const txLabel = selectedTx.gatewayOrderId || selectedTx._id;
    const originalAmount = Number(selectedTx.amount);
    const isFullRefund = !refundAmount || (Number.isFinite(originalAmount) && partialAmount >= originalAmount);
    const amountLabel = isFullRefund
      ? `a FULL refund of ₹${refundAmount ? partialAmount : selectedTx.amount}`
      : `a PARTIAL refund of ₹${partialAmount} (original amount ₹${selectedTx.amount})`;
    if (!window.confirm(`Issue ${amountLabel} for transaction ${txLabel}?\n\nThis sends money back to the customer and cannot be undone.`)) return;
    try {
      const response = await fetch(`${apiUrl}/admin/payments/transactions/${selectedTx._id}/refund`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ amount: refundAmount ? parseFloat(refundAmount) : undefined })
      });

      const data = await response.json();
      if (response.ok) {
        alert('Refund processed successfully.');
        setSelectedTx(null);
        fetchTransactions(txPagination.page);
        fetchPaymentStats();
      } else {
        if (response.status === 403) await reportApiError(response, 'Failed to process refund');
        else alert(data.message || 'Failed to process refund.');
      }
    } catch (e) {
      reportNetworkError(e, 'Failed to process refund');
    }
  };

  const handleOverrideSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageSensitive) {
      showToast("You don't have permission for this action", 'error');
      return;
    }
    if (!selectedSubId) return;
    try {
      let endpoint = '';
      let payload = {};

      if (overrideForm.action === 'cancel') {
        endpoint = `${apiUrl}/admin/payments/subscriptions/${selectedSubId}/cancel`;
      } else if (overrideForm.action === 'extend') {
        endpoint = `${apiUrl}/admin/payments/subscriptions/${selectedSubId}/extend`;
        payload = { days: overrideForm.days };
      } else if (overrideForm.action === 'change-plan') {
        endpoint = `${apiUrl}/admin/payments/subscriptions/${selectedSubId}/change-plan`;
        payload = { planId: overrideForm.planId, billingCycle: overrideForm.billingCycle };
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json();
      if (response.ok) {
        alert('Manual subscription override applied.');
        setShowOverrideModal(false);
        fetchTransactions(txPagination.page);
        fetchPaymentStats();
      } else {
        alert(data.message || 'Failed to apply override.');
      }
    } catch (e) {
      console.error(e);
    }
  };

  // RENDER SPLIT FOR AUTHENTICATION
  if (!isAuthenticated) {
    const displayedError = validationError || error;

    // Dynamic Portal Titles based on URL
    const path = window.location.pathname.toLowerCase();
    let portalTitle = 'Management Console';
    let portalDesc = 'Sign in as Admin, Doctor, Vendor, or Lab';

    if (path.includes('/doctor')) {
      portalTitle = 'Doctor Portal';
      portalDesc = 'Sign in to access your physician dashboard';
    } else if (path.includes('/lab')) {
      portalTitle = 'Laboratory Portal';
      portalDesc = 'Sign in to manage patient tests and reports';
    } else if (path.includes('/vendor')) {
      portalTitle = 'Vendor Portal';
      portalDesc = 'Sign in to manage your health store orders';
    } else if (path.includes('/admin')) {
      portalTitle = 'Central Admin Console';
      portalDesc = 'Sign in with full administrative access';
    }

    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center px-4 py-8">
        <div className="bg-white p-8 rounded-3xl shadow-lg border border-slate-200 w-full max-w-md">
          <div className="text-center mb-6">
            <span className="inline-flex items-center justify-center p-3 bg-blue-50 text-primary rounded-2xl mb-3">
              <ShieldAlert className="h-8 w-8 text-primary" />
            </span>
            <h2 className="text-2xl font-bold text-slate-800">
              {isRegistering ? 'Create Account' : portalTitle}
            </h2>
            <p className="text-xs text-slate-400 font-semibold mt-1">
              {isRegistering ? 'Register a new administrative console user' : portalDesc}
            </p>
          </div>

          {displayedError && (
            <div className="mb-4 p-3 bg-red-50 text-danger text-xs font-semibold rounded-xl border border-red-100 flex justify-between items-center">
              <span>{displayedError}</span>
              <button
                onClick={() => { setValidationError(null); clearError(); }}
                className="text-red-500 hover:text-red-700 font-bold ml-2"
              >
                ✕
              </button>
            </div>
          )}

          <form onSubmit={isRegistering ? handleRegisterSubmit : handleLoginSubmit} className="space-y-4">
            {isRegistering ? (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Full Name</label>
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="John Doe"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary text-sm font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Admin Email</label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="admin@mitoreboot.in"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary text-sm font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Role Type</label>
                  <select
                    value={regRole}
                    onChange={(e: any) => setRegRole(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary text-sm font-medium bg-white"
                  >
                    <option value="Admin">Admin (Full Control)</option>
                    <option value="Editor">Editor (Limited Control)</option>
                    <option value="Doctor">Doctor Specialist</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Password</label>
                  <div className="relative">
                    <input
                      type={showRegPassword ? "text" : "password"}
                      required
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-3 pr-10 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary text-sm font-medium"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword(!showRegPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 font-semibold"
                    >
                      {showRegPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Confirm Password</label>
                  <div className="relative">
                    <input
                      type={showRegConfirmPassword ? "text" : "password"}
                      required
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-3 pr-10 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary text-sm font-medium"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegConfirmPassword(!showRegConfirmPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 font-semibold"
                    >
                      {showRegConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="your@email.com"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary text-sm font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Password</label>
                  <div className="relative">
                    <input
                      type={showLoginPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-3 pr-10 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary text-sm font-medium"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword(!showLoginPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 font-semibold"
                    >
                      {showLoginPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full bg-primary hover:bg-primary-dark text-white font-bold py-3 rounded-xl shadow-soft flex items-center justify-center space-x-2"
            >
              {loggingIn ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>{isRegistering ? 'Registering...' : 'Logging in...'}</span>
                </>
              ) : (
                <span>{isRegistering ? 'Console Register' : 'Console Sign In'}</span>
              )}
            </button>
          </form>

          {!isRegistering && !path.includes('/doctor') && !path.includes('/lab') && !path.includes('/vendor') && (
            <div className="mt-5 p-3 bg-slate-50 rounded-2xl border border-slate-100 space-y-2">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Who can log in here?</p>
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-white rounded-xl p-2 border border-slate-100 text-center">
                  <span className="text-base">🛡️</span>
                  <p className="text-[10px] font-bold text-slate-600 mt-0.5">Admin</p>
                  <p className="text-[9px] text-slate-400">Full access</p>
                </div>
                <div className="bg-white rounded-xl p-2 border border-slate-100 text-center">
                  <span className="text-base">🩺</span>
                  <p className="text-[10px] font-bold text-slate-600 mt-0.5">Doctor</p>
                  <p className="text-[9px] text-slate-400">Doctor portal</p>
                </div>
                <div className="bg-white rounded-xl p-2 border border-slate-100 text-center">
                  <span className="text-base">📦</span>
                  <p className="text-[10px] font-bold text-slate-600 mt-0.5">Vendor</p>
                  <p className="text-[9px] text-slate-400">Order management</p>
                </div>
              </div>
              <p className="text-[9px] text-slate-400 text-center mt-2 font-medium">
                Vendors & Doctors: use the credentials created for you by the Admin.
              </p>
            </div>
          )}

          {/* Public "Create Admin Account" toggle removed: /admin/auth/register requires a SuperAdmin token,
              so self-registration from the login page always failed. Staff accounts are created by a SuperAdmin. */}
        </div>
      </div>
    );
  }

  // COLORS FOR CHART LEGEND
  const PIE_COLORS = ['#2563EB', '#14B8A6', '#F97316', '#EF4444', '#8B5CF6'];

  if (admin && admin.role === ('Doctor' as any)) {
    return <DoctorPortal apiUrl={apiUrl} token={token || ''} onLogout={logout} />;
  }

  // Admin access to Doctor Dashboard
  if (doctorPortalSession) {
    return (
      <DoctorPortal
        key={doctorPortalSession.id}
        apiUrl={apiUrl}
        token={doctorPortalSession.token}
        onLogout={() => setDoctorPortalSession(null)}
        adminReturn={() => setDoctorPortalSession(null)}
        adminModeDoctorName={doctorPortalSession.name}
        allDoctors={activeDoctors}
        onSwitchDoctor={handleSwitchDoctor}
      />
    );
  }

  if (admin && admin.role === ('Vendor' as any)) {
    return <VendorPortal apiUrl={apiUrl} token={token || ''} onLogout={logout} />;
  }

  if (admin && admin.role === ('LabPartner' as any)) {
    return <LabPortal apiUrl={apiUrl} token={token || ''} onLogout={logout} adminProfile={admin} />;
  }

  return (
    <div className="h-screen flex bg-slate-50 overflow-hidden">

      {/* 1. MODERN LEFT SIDEBAR PANEL */}
      <AdminSidebar
        sidebarCollapsed={sidebarCollapsed}
        setSidebarCollapsed={setSidebarCollapsed}
        activeView={activeView}
        setActiveView={navigateToView}
        setSearchQuery={setSearchQuery}
        paymentConfig={paymentConfig}
        admin={admin}
        logout={logout}
        openGroups={openGroups}
        toggleGroup={toggleGroup}
        activeDoctors={activeDoctors}
        handleLaunchDoctorPortal={canManageSensitive ? handleLaunchDoctorPortal : undefined}
        apiUrl={apiUrl}
        token={token}
        setActiveDoctors={setActiveDoctors}
        setSelectedPatient={setSelectedPatient}
        pendingEditsCount={pendingEdits.length}
      />

      {/* 2. MAIN ADMIN VIEW AREA (Independent scroll, never affects sidebar height) */}
      <main className="flex-1 min-w-0 h-screen overflow-y-auto px-4 sm:px-8 py-6">
        <Suspense fallback={
          <div className="p-8 space-y-4 animate-pulse">
            <div className="h-16 bg-slate-100 rounded-3xl w-full" />
            <div className="h-64 bg-slate-100 rounded-3xl w-full" />
          </div>
        }>

          {/* Modern SaaS Header */}
          <header className="mb-6 bg-white border border-slate-200 p-4 rounded-3xl flex justify-between items-center shadow-soft relative">
            {/* Left: Breadcrumbs & Recently Used */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                {['Admin', ...(activeView === 'dashboard' ? ['Dashboard'] : activeView === 'users' ? ['Users', 'Patients'] : activeView === 'pendingEdits' ? ['Users', 'Profile Edits'] : activeView === 'doctors-management' ? ['Users', 'Doctors'] : activeView === 'vendors-management' ? ['Users', 'Vendors'] : activeView.startsWith('appointments-') ? ['Appointments', activeView.replace('appointments-', '')] : activeView === 'screening-tests' ? ['Appointments', 'Screening Tests'] : activeView === 'partner-labs' ? ['Appointments', 'Partner Labs'] : activeView === 'store-products' ? ['Health Store', 'Products'] : activeView === 'store-orders' ? ['Health Store', 'Orders Routing'] : activeView === 'store-reports' ? ['Health Store', 'Sales Reports'] : activeView.startsWith('order-mgmt-') ? ['Order & Support Management', activeView.replace('order-mgmt-', '').replace('-', ' ')] : activeView.startsWith('revenue-') ? ['Revenue & Billing', activeView.replace('revenue-', '').replace('-', ' ')] : activeView === 'payments' ? ['System Settings', 'Payments & Gateway'] : activeView === 'plans' ? ['Revenue & Billing', 'Subscription Plans'] : activeView === 'coupons' ? ['Revenue & Billing', 'Coupons'] : activeView.startsWith('app-health') ? ['Telemetry & Health', 'App Health Engine'] : activeView === 'reports-analytics' ? ['Telemetry & Health', 'Reports Analytics'] : activeView === 'daily-workflows' ? ['System Settings', 'Daily Workflows'] : activeView === 'ask-mito-workflows' ? ['System Settings', 'Ask Mito AI'] : activeView === 'aicoach' ? ['System Settings', 'AI Coach'] : activeView === 'legal' ? ['System Settings', 'Legal Documents'] : activeView === 'founders' ? ['System Settings', 'Founders Section'] : activeView === 'app-user-terms' ? ['System Settings', 'App User Terms'] : [activeView])].map((part, idx, arr) => (
                  <React.Fragment key={idx}>
                    {idx > 0 && <span className="text-[10px]">/</span>}
                    <span className={idx === arr.length - 1 ? 'text-slate-800 font-extrabold' : ''}>{part}</span>
                  </React.Fragment>
                ))}
              </div>
              {/* Quick Recently Used Tags */}
              <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400">
                <span>Recent:</span>
                <button onClick={() => setActiveView('order-mgmt-overview')} className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 rounded text-slate-655 transition-all">Order & Support</button>
                <button onClick={() => setActiveView('store-products')} className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 rounded text-slate-655 transition-all">Products</button>
                <button onClick={() => setActiveView('doctors-management')} className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 rounded text-slate-655 transition-all">Doctors</button>
              </div>
            </div>

            {/* Center/Right: Global Search, Quick Actions, Profile, Notifications */}
            <div className="flex items-center gap-3">

              {/* Live Telemetry & Auto-Refresh Switch */}
              <button
                onClick={() => setIsLiveSyncEnabled(prev => !prev)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer shadow-2xs ${isLiveSyncEnabled
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                  : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'
                  }`}
                title={isLiveSyncEnabled ? 'Live Auto-Sync Active (every 30s) — click to pause' : 'Live Auto-Sync Paused — click to resume'}
              >
                <span className={`w-2 h-2 rounded-full ${isLiveSyncEnabled ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
                <span className="hidden sm:inline">{isLiveSyncEnabled ? 'Live 30s' : 'Paused'}</span>
              </button>

              {/* Search Trigger */}
              <button
                onClick={() => setShowGlobalSearchModal(true)}
                className="flex items-center gap-3 px-3 py-1.5 border border-slate-200 rounded-xl text-xs text-slate-400 hover:bg-slate-50 transition-all bg-white w-48 md:w-64"
              >
                <Search className="h-3.5 w-3.5 text-slate-400" />
                <span className="flex-1 text-left text-slate-400 font-semibold">Search (Ctrl+K)</span>
              </button>

              {/* Quick Actions Dropdown */}
              <div className="relative">
                <button
                  onClick={() => { setActiveView('store-products'); setSearchQuery(''); }}
                  className="px-3 py-1.5 bg-primary text-white text-xs font-bold rounded-xl shadow-soft hover:bg-primary/95 transition-all"
                >
                  + Add Product
                </button>
              </div>

              {/* Analytics Quick Link */}
              <button
                onClick={() => { setActiveView('reports-analytics'); setSearchQuery(''); }}
                title="Reports & Analytics"
                className="p-2 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all flex items-center gap-1.5 px-3 text-xs font-bold text-slate-600"
              >
                <Activity className="h-4 w-4" />
                <span className="hidden md:inline">Analytics</span>
              </button>

              {/* Notifications Button */}
              <div className="relative">
                <button
                  onClick={() => {
                    setShowNotificationCenter(!showNotificationCenter);
                    // Ensure real data is loaded when opening notifications
                    if (!stats) fetchStats();
                  }}
                  className="p-2 bg-slate-100 hover:bg-slate-200 rounded-xl relative transition-all"
                >
                  <Bell className="h-4 w-4 text-slate-600" />
                  {/* Only show red dot when real alerts exist */}
                  {(stats?.pendingOrders > 0 || stats?.lowStockProducts > 0) && (
                    <span className="absolute top-1 right-1 w-2 h-2 bg-rose-500 rounded-full animate-pulse" />
                  )}
                </button>

                {/* Notification Drawer */}
                {showNotificationCenter && (
                  <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-3xl shadow-xl z-50 p-4 space-y-3">
                    <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                      <span className="text-xs font-extrabold text-slate-800">Notifications</span>
                      <button onClick={() => setShowNotificationCenter(false)} className="text-[10px] text-primary font-bold hover:underline">Mark all read</button>
                    </div>
                    <div className="space-y-2 text-xs divide-y divide-slate-50">
                      {/* Real notification: latest registered doctor */}
                      {stats?.recentDoctor ? (
                        <div className="pt-2">
                          <span className="font-bold text-slate-700 block text-left">🩺 New Doctor Registered</span>
                          <span className="text-[10px] text-slate-400 block text-left">
                            Dr. {stats.recentDoctor.name} ({stats.recentDoctor.specialty}) has joined the clinical directory.
                          </span>
                        </div>
                      ) : (
                        <div className="pt-2 text-slate-400 italic text-[10px]">No recent doctor registrations.</div>
                      )}
                      {/* Real notification: pending orders count from DB */}
                      {stats?.pendingOrders > 0 ? (
                        <div className="pt-2">
                          <span className="font-bold text-slate-700 block text-left">📦 Pending Orders Alert</span>
                          <span className="text-[10px] text-slate-400 block text-left">
                            {stats.pendingOrders} order{stats.pendingOrders !== 1 ? 's are' : ' is'} waiting for vendor routing.
                          </span>
                        </div>
                      ) : (
                        <div className="pt-2">
                          <span className="font-bold text-slate-700 block text-left">✅ All Orders Fulfilled</span>
                          <span className="text-[10px] text-slate-400 block text-left">No pending pharmacy orders at this time.</span>
                        </div>
                      )}
                      {/* Low stock alert */}
                      {stats?.lowStockProducts > 0 && (
                        <div className="pt-2">
                          <span className="font-bold text-amber-600 block text-left">⚠️ Low Stock Warning</span>
                          <span className="text-[10px] text-slate-400 block text-left">
                            {stats.lowStockProducts} product{stats.lowStockProducts !== 1 ? 's have' : ' has'} stock ≤ 5 units.
                          </span>
                        </div>
                      )}
                      {!stats && (
                        <div className="pt-2 text-center text-slate-400 text-[10px] italic py-4">Loading notifications...</div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Profile Dropdown */}
              <div className="relative">
                <button
                  onClick={() => setShowProfileDropdown(!showProfileDropdown)}
                  className="w-8 h-8 rounded-full bg-indigo-500 text-white flex items-center justify-center font-bold text-xs shadow-md border border-indigo-200"
                >
                  {admin?.name?.charAt(0).toUpperCase()}
                </button>

                {showProfileDropdown && (
                  <div className="absolute right-0 mt-2 w-48 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 p-2 space-y-1">
                    <div className="px-3 py-2 border-b border-slate-100">
                      <span className="block text-xs font-bold text-slate-800 truncate text-left">{admin?.name}</span>
                      <span className="block text-[10px] text-slate-400 truncate text-left">{admin?.email}</span>
                    </div>
                    <button onClick={() => { setActiveView('legal'); setShowProfileDropdown(false); }} className="w-full text-left px-3 py-1.5 rounded-lg text-xs hover:bg-slate-100 font-semibold text-slate-700">Legal Docs</button>
                    <button onClick={logout} className="w-full text-left px-3 py-1.5 rounded-lg text-xs hover:bg-rose-50 text-rose-600 font-bold">Sign Out</button>
                  </div>
                )}
              </div>

            </div>
          </header>

          {/* VIEW 1: MODERN EXECUTIVE DASHBOARD */}
          {activeView === 'dashboard' && (
            <div className="space-y-6">
              {/* Header / Command Center Banner */}
              <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-soft relative overflow-hidden">
                <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-bl from-blue-50/60 via-indigo-50/30 to-transparent pointer-events-none rounded-full blur-2xl -mr-20 -mt-20" />
                <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        Live Platform Operational
                      </span>
                      <span className="text-xs text-slate-400 font-medium hidden sm:inline">•</span>
                      <span className="text-xs text-slate-500 font-medium hidden sm:inline">
                        {new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
                      </span>
                    </div>
                    <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-1.5 flex items-center gap-2">
                      Executive Command Center
                    </h1>
                    <p className="text-xs text-slate-500 mt-1 max-w-2xl">
                      Real-time clinical metrics, subscription revenue performance, store fulfillment, and live patient data streams across Mito Reboot.
                    </p>
                  </div>

                  {/* Quick Action Navigation Buttons */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 lg:pt-0">
                    <button
                      onClick={() => { fetchStats(); fetchPaymentStats(); }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-all cursor-pointer shadow-xs"
                      title="Refresh Live Metrics"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Refresh</span>
                    </button>
                    <button
                      onClick={() => { setActiveView('revenue-overview'); setSearchQuery(''); }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-all cursor-pointer shadow-xs"
                    >
                      <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Revenue Analytics</span>
                    </button>
                    <button
                      onClick={() => { setActiveView('users'); setSearchQuery(''); }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-all cursor-pointer shadow-xs"
                    >
                      <Users className="w-3.5 h-3.5 text-blue-600" />
                      <span>Patients</span>
                    </button>
                    <button
                      onClick={() => { setActiveView('doctors'); setSearchQuery(''); }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-all cursor-pointer shadow-xs"
                    >
                      <Stethoscope className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Doctors</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* 5-Card Modern Executive KPI Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {/* CARD 1: TOTAL REVENUE & COLLECTIONS */}
                <div
                  onClick={() => { setActiveView('revenue-overview'); setSearchQuery(''); }}
                  className="group relative bg-gradient-to-br from-emerald-50/70 via-white to-emerald-50/30 p-5 rounded-2xl border border-emerald-200/90 hover:border-emerald-400 shadow-soft hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="w-9 h-9 rounded-xl bg-emerald-100/80 text-emerald-700 flex items-center justify-center shadow-xs">
                        <TrendingUp className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200/60">
                        Real-Time
                      </span>
                    </div>
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mt-3">
                      Total Revenue
                    </span>
                    <div className="text-2xl font-black text-slate-900 mt-1 tracking-tight flex items-baseline gap-1">
                      <span>₹{Number(stats?.totalGrossRevenue || stats?.revenue || 0).toLocaleString('en-IN')}</span>
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-emerald-100/80 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-500 font-medium">Collected:</span>
                      <span className="font-bold text-emerald-700">₹{Number(stats?.totalAmountCollected || paymentStats?.totalRevenue || 0).toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-500 font-medium">Settled:</span>
                      <span className="font-bold text-slate-700">₹{Number(stats?.settledToBank || 0).toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-700 group-hover:underline pt-1">
                      <span>Analytics Ledger</span>
                      <ArrowUpRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </div>
                  </div>
                </div>

                {/* CARD 2: ACTIVE PAID MEMBERS */}
                <div
                  onClick={() => { setActiveView('revenue-subscriptions'); setSearchQuery(''); }}
                  className="group relative bg-gradient-to-br from-indigo-50/70 via-white to-indigo-50/30 p-5 rounded-2xl border border-indigo-200/90 hover:border-indigo-400 shadow-soft hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="w-9 h-9 rounded-xl bg-indigo-100/80 text-indigo-700 flex items-center justify-center shadow-xs">
                        <Crown className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200/60">
                        Premium
                      </span>
                    </div>
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mt-3">
                      Active Subscribers
                    </span>
                    <div className="text-2xl font-black text-slate-900 mt-1 tracking-tight">
                      {stats?.activePaidSubscribers ?? paymentStats?.activeSubscribers ?? 0}
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-indigo-100/80 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-500 font-medium">Paying Users:</span>
                      <span className="font-bold text-indigo-700">{stats?.totalPayingUsers ?? 1}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-500 font-medium">Sub Revenue:</span>
                      <span className="font-bold text-slate-700">₹{Number(stats?.subscriptionRevenue || stats?.totalAmountCollected || 0).toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex items-center gap-1 text-[11px] font-bold text-indigo-700 group-hover:underline pt-1">
                      <span>Manage Plans</span>
                      <ArrowUpRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </div>
                  </div>
                </div>

                {/* CARD 3: TOTAL PATIENTS & ENGAGEMENT */}
                <div
                  onClick={() => { setActiveView('users'); setSearchQuery(''); }}
                  className="group relative bg-gradient-to-br from-blue-50/70 via-white to-blue-50/30 p-5 rounded-2xl border border-blue-200/90 hover:border-blue-400 shadow-soft hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="w-9 h-9 rounded-xl bg-blue-100/80 text-blue-700 flex items-center justify-center shadow-xs">
                        <Users className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200/60">
                        {stats?.activeUsers || 0} Active (7d)
                      </span>
                    </div>
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mt-3">
                      Total Patients
                    </span>
                    <div className="text-2xl font-black text-slate-900 mt-1 tracking-tight">
                      {stats?.totalPatients || stats?.totalUsers || 0}
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-blue-100/80 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-500 font-medium">7d Active:</span>
                      <span className="font-bold text-blue-700">{stats?.activeUsers || 0} patients</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-500 font-medium">Engagement:</span>
                      <span className="font-bold text-slate-700">
                        {Math.round(((stats?.activeUsers || 0) / Math.max(1, stats?.totalPatients || stats?.totalUsers || 1)) * 100)}%
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-[11px] font-bold text-blue-700 group-hover:underline pt-1">
                      <span>Patient Directory</span>
                      <ArrowUpRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </div>
                  </div>
                </div>

                {/* CARD 4: CLINICAL NETWORK & VISITS */}
                <div
                  onClick={() => { setActiveView('doctors'); setSearchQuery(''); }}
                  className="group relative bg-gradient-to-br from-cyan-50/70 via-white to-cyan-50/30 p-5 rounded-2xl border border-cyan-200/90 hover:border-cyan-400 shadow-soft hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="w-9 h-9 rounded-xl bg-cyan-100/80 text-cyan-700 flex items-center justify-center shadow-xs">
                        <Stethoscope className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-cyan-100 text-cyan-800 border border-cyan-200/60">
                        {stats?.totalDoctors || 0} Doctors
                      </span>
                    </div>
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mt-3">
                      Today's Visits
                    </span>
                    <div className="text-2xl font-black text-slate-900 mt-1 tracking-tight">
                      {stats?.todayAppointments || 0}
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-cyan-100/80 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-500 font-medium">Doctors:</span>
                      <span className="font-bold text-cyan-700">{stats?.totalDoctors || 0} active</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] truncate">
                      <span className="text-slate-500 font-medium">Recent:</span>
                      <span className="font-bold text-slate-700 truncate max-w-[100px]" title={stats?.recentDoctor?.name || 'Verified'}>
                        {stats?.recentDoctor?.name || 'Dr. Active'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-[11px] font-bold text-cyan-700 group-hover:underline pt-1">
                      <span>Clinical Network</span>
                      <ArrowUpRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </div>
                  </div>
                </div>

                {/* CARD 5: STORE ORDERS & INVENTORY */}
                <div
                  onClick={() => { setActiveView('store-orders'); setSearchQuery(''); }}
                  className="group relative bg-gradient-to-br from-amber-50/70 via-white to-amber-50/30 p-5 rounded-2xl border border-amber-200/90 hover:border-amber-400 shadow-soft hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="w-9 h-9 rounded-xl bg-amber-100/80 text-amber-700 flex items-center justify-center shadow-xs">
                        <Package className="w-4 h-4" />
                      </div>
                      <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full border ${(stats?.lowStockProducts || 0) > 0
                        ? 'bg-rose-100 text-rose-800 border-rose-200/60'
                        : 'bg-amber-100 text-amber-800 border-amber-200/60'
                        }`}>
                        {(stats?.lowStockProducts || 0) > 0 ? `${stats.lowStockProducts} Low Stock` : 'Stock OK'}
                      </span>
                    </div>
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mt-3">
                      Pending Orders
                    </span>
                    <div className="text-2xl font-black text-slate-900 mt-1 tracking-tight">
                      {stats?.pendingOrders || 0}
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-amber-100/80 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-500 font-medium">Delivered:</span>
                      <span className="font-bold text-amber-700">{stats?.deliveredOrders || 0} fulfilled</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-500 font-medium">Vendors:</span>
                      <span className="font-bold text-slate-700">{stats?.activeVendors || 0} active</span>
                    </div>
                    <div className="flex items-center gap-1 text-[11px] font-bold text-amber-700 group-hover:underline pt-1">
                      <span>Manage Orders</span>
                      <ArrowUpRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </div>
                  </div>
                </div>
              </div>

              {/* VISUAL ANALYTICS ROW 1: REVENUE TIMELINE & DATABASE LOG TOTALS */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Financial & Ingestion Stream (7 cols) */}
                <div className="lg:col-span-7 bg-white p-6 rounded-3xl border border-slate-200/90 shadow-soft flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600">
                            <TrendingUp className="w-4 h-4" />
                          </span>
                          <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                            Revenue & Collections Velocity
                          </h3>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          Consolidated billing across Subscriptions, E-Commerce, and Consultations.
                        </p>
                      </div>

                      <button
                        onClick={() => { setActiveView('revenue-overview'); setSearchQuery(''); }}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 transition-all cursor-pointer"
                      >
                        Full Report →
                      </button>
                    </div>

                    {/* Summary Bar */}
                    <div className="grid grid-cols-3 gap-3 my-5">
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Gross</span>
                        <span className="text-base font-black text-slate-800 mt-0.5 block">
                          ₹{Number(stats?.totalGrossRevenue || stats?.revenue || 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-100">
                        <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider block">Collected</span>
                        <span className="text-base font-black text-emerald-700 mt-0.5 block">
                          ₹{Number(stats?.totalAmountCollected || 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-100">
                        <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider block">Settled to Bank</span>
                        <span className="text-base font-black text-blue-700 mt-0.5 block">
                          ₹{Number(stats?.settledToBank || 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>

                    {/* Chart */}
                    <div className="h-60 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart
                          data={
                            stats?.revenueTimeline && stats.revenueTimeline.length > 0
                              ? stats.revenueTimeline.map((item: any) => ({
                                date: item.date ? item.date.slice(5) : '',
                                gross: item.gross || 0,
                                net: item.net || 0
                              }))
                              : [
                                { date: 'Week 1', gross: Number(stats?.totalGrossRevenue || 0) * 0.2, net: Number(stats?.totalAmountCollected || 0) * 0.2 },
                                { date: 'Week 2', gross: Number(stats?.totalGrossRevenue || 0) * 0.5, net: Number(stats?.totalAmountCollected || 0) * 0.5 },
                                { date: 'Week 3', gross: Number(stats?.totalGrossRevenue || 0) * 0.8, net: Number(stats?.totalAmountCollected || 0) * 0.8 },
                                { date: 'This Month', gross: Number(stats?.totalGrossRevenue || 0), net: Number(stats?.totalAmountCollected || 0) }
                              ]
                          }
                          margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                        >
                          <defs>
                            <linearGradient id="colorGross" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#10B981" stopOpacity={0.4} />
                              <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
                            </linearGradient>
                            <linearGradient id="colorNet" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
                              <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.0} />
                            </linearGradient>
                          </defs>
                          <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#94A3B8', fontWeight: 600 }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fontSize: 11, fill: '#94A3B8', fontWeight: 600 }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${v}`} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#0F172A',
                              borderRadius: '12px',
                              border: '1px solid #334155',
                              padding: '8px 12px',
                              boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.4)'
                            }}
                            itemStyle={{ color: '#FFFFFF', fontWeight: 'bold', fontSize: '12px' }}
                            labelStyle={{ color: '#94A3B8', fontWeight: 'bold', fontSize: '12px', marginBottom: '2px' }}
                            formatter={(value: any, name: any) => [`₹${Number(value).toLocaleString('en-IN')}`, name === 'gross' ? 'Gross Billing' : name === 'net' ? 'Net Collected' : name]}
                          />
                          <Area type="monotone" dataKey="gross" stroke="#10B981" strokeWidth={2.5} fillOpacity={1} fill="url(#colorGross)" name="Gross Billing" />
                          <Area type="monotone" dataKey="net" stroke="#3B82F6" strokeWidth={2} fillOpacity={1} fill="url(#colorNet)" name="Net Collected" />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <div className="flex items-center gap-4">
                      <span className="flex items-center gap-1.5 font-semibold">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Gross Billing
                      </span>
                      <span className="flex items-center gap-1.5 font-semibold">
                        <span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> Collected Payments
                      </span>
                    </div>
                    <span className="font-bold text-slate-600">
                      {stats?.totalTransactions || 0} Transactions Recorded
                    </span>
                  </div>
                </div>

                {/* Health Data & Activity Totals (5 cols) */}
                <div className="lg:col-span-5 bg-white p-6 rounded-3xl border border-slate-200/90 shadow-soft flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="p-1.5 rounded-lg bg-blue-50 text-blue-600">
                          <Activity className="w-4 h-4" />
                        </span>
                        <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                          Clinical Ingestion Totals
                        </h3>
                      </div>
                      <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        Live Telemetry
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Continuous glucose monitoring records, food logs, and patient records stored.
                    </p>

                    <div className="h-60 mt-5">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={[
                            { name: 'CGM Reports', count: stats?.reportsUploaded || 0, fill: '#3B82F6' },
                            { name: 'Meal Logs', count: stats?.foodLogs || 0, fill: '#10B981' },
                            { name: 'Patients', count: stats?.totalPatients || stats?.totalUsers || 0, fill: '#6366F1' }
                          ]}
                          margin={{ top: 15, right: 10, left: -20, bottom: 0 }}
                        >
                          <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B', fontWeight: 600 }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fontSize: 11, fill: '#64748B', fontWeight: 600 }} axisLine={false} tickLine={false} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#0F172A',
                              borderRadius: '12px',
                              border: '1px solid #334155',
                              padding: '8px 12px',
                              boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.4)'
                            }}
                            itemStyle={{ color: '#FFFFFF', fontWeight: 'bold', fontSize: '12px' }}
                            labelStyle={{ color: '#F8FAFC', fontWeight: 'bold', fontSize: '12px' }}
                            formatter={(value: any, name: any) => [`${value} meals logged`, `${name}`]}
                          />
                          <Bar dataKey="count" radius={[10, 10, 0, 0]}>
                            <Cell fill="#3B82F6" />
                            <Cell fill="#10B981" />
                            <Cell fill="#6366F1" />
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-center">
                    <div className="p-2 rounded-xl bg-slate-50">
                      <span className="text-[10px] font-bold text-slate-400 block uppercase">Reports</span>
                      <span className="text-sm font-black text-blue-600">{stats?.reportsUploaded || 0}</span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-50">
                      <span className="text-[10px] font-bold text-slate-400 block uppercase">Food Logs</span>
                      <span className="text-sm font-black text-emerald-600">{stats?.foodLogs || 0}</span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-50">
                      <span className="text-[10px] font-bold text-slate-400 block uppercase">Patients</span>
                      <span className="text-sm font-black text-indigo-600">{stats?.totalPatients || stats?.totalUsers || 0}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* VISUAL ANALYTICS ROW 2: NUTRITION DISTRIBUTION & SYSTEM HEALTH */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Category distribution Pie chart (6 cols) */}
                <div className="lg:col-span-6 bg-white p-6 rounded-3xl border border-slate-200/90 shadow-soft">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="p-1.5 rounded-lg bg-amber-50 text-amber-600">
                        <Utensils className="w-4 h-4" />
                      </span>
                      <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                        Meal Nutrition Category Distribution
                      </h3>
                    </div>
                    <span className="text-xs font-bold text-slate-500">
                      {stats?.foodLogs || 0} Total Logs
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mb-4">
                    Dietary breakdown of foods logged by active patients across the application.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                    <div className="sm:col-span-6 h-56 flex justify-center items-center">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={stats?.categoryBreakdown || []}
                            dataKey="count"
                            nameKey="_id"
                            cx="50%"
                            cy="50%"
                            innerRadius={55}
                            outerRadius={80}
                            paddingAngle={3}
                          >
                            {(stats?.categoryBreakdown || []).map((_: any, index: number) => (
                              <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#0F172A',
                              borderRadius: '12px',
                              border: '1px solid #334155',
                              padding: '8px 12px',
                              boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.4)'
                            }}
                            itemStyle={{ color: '#FFFFFF', fontWeight: 'bold', fontSize: '12px' }}
                            labelStyle={{ color: '#F8FAFC', fontWeight: 'bold', fontSize: '12px' }}
                            formatter={(value: any, name: any) => [`${value} meals logged`, `${name}`]}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Clean side legend */}
                    <div className="sm:col-span-6 space-y-2 max-h-56 overflow-y-auto pr-1">
                      {(stats?.categoryBreakdown || []).map((item: any, idx: number) => {
                        const totalMeals = (stats?.categoryBreakdown || []).reduce((acc: number, curr: any) => acc + (curr.count || 0), 0);
                        const percent = totalMeals > 0 ? Math.round(((item.count || 0) / totalMeals) * 100) : 0;
                        return (
                          <div key={item._id || idx} className="flex items-center justify-between p-2 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                            <div className="flex items-center gap-2 truncate">
                              <span
                                className="w-3 h-3 rounded-full shrink-0"
                                style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                              />
                              <span className="font-semibold text-slate-700 truncate" title={item._id}>
                                {item._id || 'General'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-bold text-slate-900">{item.count}</span>
                              <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600">
                                {percent}%
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* System Infrastructure & Operational Status (6 cols) */}
                <div className="lg:col-span-6 bg-white p-6 rounded-3xl border border-slate-200/90 shadow-soft flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600">
                          <CheckCircle className="w-4 h-4" />
                        </span>
                        <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                          Platform Infrastructure & Services
                        </h3>
                      </div>
                      <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        All Operational
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mb-4">
                      Active gateway connectivity, database indexes, and background communication relays.
                    </p>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-bold text-slate-800">MongoDB Core</span>
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        </div>
                        <p className="text-[11px] text-slate-500">FastGluco primary cluster connected with 3 active workflows.</p>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-bold text-slate-800">Brevo SMTP Relay</span>
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        </div>
                        <p className="text-[11px] text-slate-500">support@mitoreboot.in email dispatch operational.</p>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-bold text-slate-800">Razorpay Gateway</span>
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        </div>
                        <p className="text-[11px] text-slate-500">Subscription and checkout webhooks verified and capturing.</p>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-bold text-slate-800">Firebase Auth</span>
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        </div>
                        <p className="text-[11px] text-slate-500">Service account initialized for mobile phone verification.</p>
                      </div>
                    </div>
                  </div>

                  {/* Quick module links */}
                  <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-600">Quick Navigation:</span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => { setActiveView('patient-activity'); setSearchQuery(''); }}
                        className="px-2.5 py-1 rounded-lg text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 transition-all cursor-pointer"
                      >
                        Patient Activity
                      </button>
                      <button
                        onClick={() => { setActiveView('otp-telemetry'); setSearchQuery(''); }}
                        className="px-2.5 py-1 rounded-lg text-xs font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 transition-all cursor-pointer"
                      >
                        OTP Logs
                      </button>
                      <button
                        onClick={() => { setActiveView('revenue-transactions'); setSearchQuery(''); }}
                        className="px-2.5 py-1 rounded-lg text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 transition-all cursor-pointer"
                      >
                        Transactions Ledger
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* VIEW: PATIENT ACTIVITY TIMELINE */}
          {activeView === 'patient-activity' && (
            <div className="space-y-6">
              {!selectedPatient ? (
                // 1. Patient Directory List View
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                      <h2 className="text-xl font-bold text-slate-800">Patient Activity Monitoring</h2>
                      <p className="text-xs text-slate-500 mt-1">Select a patient to view their complete activity timeline across modules.</p>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
                      <select
                        value={patientStatusFilter}
                        onChange={(e) => setPatientStatusFilter(e.target.value)}
                        className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-primary bg-white"
                      >
                        <option value="all">All Statuses</option>
                        <option value="Pending Review">Pending Review</option>
                        <option value="Active">Active</option>
                        <option value="New Account">New Account</option>
                      </select>
                      <div className="relative w-full sm:w-64">
                        <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                          <Search className="h-4 w-4" />
                        </span>
                        <input
                          type="text"
                          value={patientSearch}
                          onChange={(e) => setPatientSearch(e.target.value)}
                          placeholder="Search by name, ID or email..."
                          className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary text-sm bg-white"
                        />
                      </div>
                    </div>
                  </div>

                  {patientsLoading ? (
                    <div className="text-center py-12 bg-white rounded-2xl border border-slate-200">
                      <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
                      <p className="text-xs text-slate-500 mt-2">Loading patient database...</p>
                    </div>
                  ) : (
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-soft overflow-x-auto">
                      <table className="min-w-full divide-y divide-slate-200">
                        <thead className="bg-slate-50">
                          <tr>
                            <th className="px-6 py-3.5 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider">Patient Name</th>
                            <th className="px-6 py-3.5 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider">Patient ID</th>
                            <th className="px-6 py-3.5 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider">Last Active</th>
                            <th className="px-6 py-3.5 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Logs</th>
                            <th className="px-6 py-3.5 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider">Tobacco Staining</th>
                            <th className="px-6 py-3.5 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider">Overall Status</th>
                            <th className="px-6 py-3.5 text-right text-[10px] font-bold text-slate-400 uppercase tracking-wider">Action</th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-slate-200">
                          {patients
                            .map(p => (
                              <tr key={p._id} className="hover:bg-slate-50/50 transition-colors">
                                <td className="px-6 py-4 whitespace-nowrap">
                                  <div className="text-sm font-bold text-slate-800">{p.name || 'Anonymous'}</div>
                                  <div className="text-[10px] text-slate-400">{p.email || 'No Email'}</div>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-xs font-mono text-slate-500">{p._id}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-600">
                                  {new Date(p.lastActive).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })} at {new Date(p.lastActive).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-xs font-semibold text-slate-800">{p.totalLogs} logs</td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${p.tobaccoStatus === 'Yes' ? 'bg-amber-50 text-amber-600 border-amber-200' : p.tobaccoStatus === 'No' ? 'bg-emerald-50 text-emerald-600 border-emerald-200' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                                    {p.tobaccoStatus === 'Yes' ? 'Stained' : p.tobaccoStatus === 'No' ? 'Clear' : 'No Info'}
                                  </span>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${p.overallStatus === 'Pending Review' ? 'bg-amber-100 text-amber-800 border-amber-250' : p.overallStatus === 'Active' ? 'bg-emerald-100 text-emerald-800 border-emerald-250' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                                    {p.overallStatus}
                                  </span>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-right text-xs font-medium">
                                  <button
                                    onClick={() => fetchPatientTimeline(p._id)}
                                    className="text-primary hover:text-blue-800 font-bold bg-primary/10 px-3 py-1.5 rounded-lg transition-all"
                                  >
                                    View Timeline
                                  </button>
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <PaginationControls
                    pagination={patientPagination}
                    loading={patientsLoading}
                    noun="patients"
                    onPageChange={(p) => fetchPatients(p)}
                  />
                </div>
              ) : (
                // 2. Individual Patient Timeline View
                <div className="space-y-6">
                  {/* Back Link */}
                  <button
                    onClick={() => {
                      setSelectedPatient(null);
                    }}
                    className="flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors"
                  >
                    &larr; Back to Patient List
                  </button>

                  {/* Patient Summary Header */}
                  <div className="bg-white rounded-3xl border border-slate-200 shadow-soft p-5">
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-5 border-b border-slate-100">
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 tracking-widest uppercase">Patient Profile</span>
                        <h2 className="text-2xl font-bold text-slate-800 mt-1">{selectedPatient.name || 'Anonymous'}</h2>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 mt-1">
                          <span><strong>ID:</strong> {selectedPatient._id}</span>
                          <span><strong>Email:</strong> {selectedPatient.email || 'N/A'}</span>
                          <span><strong>Phone:</strong> {selectedPatient.mobileNumber || 'N/A'}</span>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
                        Registered: {new Date(selectedPatient.createdAt).toLocaleDateString()}
                      </span>
                    </div>

                    {/* Summary Metric Cards */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6">
                      <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/50">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Status</span>
                        <p className="text-sm font-bold text-slate-800">
                          {patientTimeline.filter(t => t.type === 'TOBACCO_STAIN' && !t.reviewed).length > 0 ? 'Pending Review' : 'Reviewed / Up to Date'}
                        </p>
                      </div>
                      <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/50">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Total Logs</span>
                        <p className="text-sm font-bold text-slate-800">{patientTimeline.filter(t => t.type !== 'ACCOUNT_CREATED').length} entries</p>
                      </div>
                      <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/50">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Latest Stain Score</span>
                        <p className="text-sm font-bold text-slate-800">
                          {patientTimeline.find(t => t.type === 'TOBACCO_STAIN')?.score || 'N/A'}
                        </p>
                      </div>
                      <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/50">
                        <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase block mb-1">Recommendations</span>
                        <p className="text-sm font-bold text-slate-800">
                          {patientTimeline.filter(t => t.type === 'DOCTOR_RECOMMENDATION').length} sent
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Chronological Timeline */}
                  <div className="bg-white rounded-3xl border border-slate-200 shadow-soft p-6">
                    <h3 className="text-base font-bold text-slate-800 mb-6 flex items-center gap-2">
                      <History className="h-4.5 w-4.5 text-primary" /> Patient Activity Timeline
                    </h3>

                    {patientTimelineLoading ? (
                      <div className="text-center py-12">
                        <Loader2 className="h-6 w-6 animate-spin mx-auto text-primary" />
                      </div>
                    ) : (
                      <div className="relative border-l border-slate-100 pl-6 ml-3 space-y-8">
                        {patientTimeline.map((item, idx) => (
                          <div key={idx} className="relative">
                            {/* Timeline dot */}
                            <span className={`absolute -left-[31px] top-1.5 w-2.5 h-2.5 rounded-full border-2 border-white shadow-sm ${item.type === 'TOBACCO_STAIN' ? 'bg-amber-500' :
                              item.type === 'DENTAL_CONSULTATION' ? 'bg-indigo-500' :
                                item.type === 'DOCTOR_RECOMMENDATION' ? 'bg-emerald-500' : 'bg-slate-400'
                              }`} />

                            {/* Timeline details */}
                            <div>
                              <span className="text-[10px] font-bold text-slate-400">
                                {new Date(item.date).toLocaleString([], { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                              </span>
                              <h4 className="text-sm font-bold text-slate-800 mt-0.5">{item.title}</h4>
                              <p className="text-xs text-slate-600 mt-1 leading-relaxed bg-slate-50 p-2.5 rounded-xl border border-slate-200/40">{item.description}</p>

                              {/* Additional display for Tobacco Stain submissions */}
                              {item.type === 'TOBACCO_STAIN' && (
                                <div className="mt-3 flex items-start gap-4 p-3 bg-slate-50/50 rounded-xl border border-slate-200/50">
                                  {item.imageUrl && (
                                    <div
                                      className="relative shrink-0 cursor-pointer hover:opacity-90 active:scale-95 transition-all"
                                      onClick={() => {
                                        setActiveView('stain-reviews');
                                        setSelectedStainReview({
                                          _id: item.logId,
                                          userId: selectedPatient,
                                          value: {
                                            imageUrl: item.imageUrl,
                                            score: item.score,
                                            category: item.category,
                                            date: item.date
                                          }
                                        });
                                      }}
                                    >
                                      <img
                                        src={`${apiUrl.endsWith('/api') ? apiUrl.slice(0, -4) : apiUrl}/api/admin/stain-image/${item.imageUrl.split('/').pop()}?token=${token}`}
                                        alt="Tooth check"
                                        className="h-16 w-16 object-cover rounded-lg border border-slate-200"
                                      />
                                      <span className="absolute bottom-1 right-1 bg-black/60 text-[8px] font-bold text-white px-1 rounded">View</span>
                                    </div>
                                  )}
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <span className="text-[11px] font-bold text-slate-700">Discoloration Level: {item.score}/100</span>
                                      <span className="text-[9px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">{item.category}</span>
                                    </div>
                                    <p className="text-[10px] text-slate-500 mt-1">Click the photo thumbnail to review the full details and submit clinical advice.</p>
                                    <div className="mt-2 flex flex-wrap items-center gap-3">
                                      <span className="text-[9px] font-bold text-slate-400">Assign Doctor:</span>
                                      <select
                                        value={item.assignedDoctor?._id || item.assignedDoctor || ''}
                                        onChange={(e) => assignDoctorToReview(item.logId, e.target.value)}
                                        className="text-[10px] bg-white border border-slate-200 rounded p-0.5 font-semibold text-slate-700 focus:outline-none"
                                      >
                                        <option value="">-- Unassigned --</option>
                                        {activeDoctors.map((doc: any) => (
                                          <option key={doc._id} value={doc._id}>
                                            Dr. {doc.name}
                                          </option>
                                        ))}
                                      </select>

                                      {item.reviewed ? (
                                        <span className="text-[9px] font-extrabold text-emerald-600">✓ Reviewed by Clinician</span>
                                      ) : (
                                        <button
                                          onClick={() => {
                                            setActiveView('stain-reviews');
                                            setSelectedStainReview({
                                              _id: item.logId,
                                              userId: selectedPatient,
                                              value: {
                                                imageUrl: item.imageUrl,
                                                score: item.score,
                                                category: item.category,
                                                date: item.date
                                              }
                                            });
                                          }}
                                          className="text-[10px] text-primary font-bold hover:underline"
                                        >
                                          Review & Advise
                                        </button>
                                      )}
                                    </div>

                                    {item.doctorNotes && (
                                      <div className="mt-2 p-2 bg-emerald-50 border border-emerald-100 rounded-lg text-[10px]">
                                        <span className="font-extrabold text-emerald-700 block uppercase">Clinician Notes:</span>
                                        <p className="text-slate-700 font-semibold">{item.doctorNotes}</p>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )}

                              {/* Additional display for Lab Report bookings */}
                              {item.type === 'LAB_REPORT' && (
                                <div className="mt-3 p-3 bg-slate-50/50 rounded-xl border border-slate-200/50 space-y-2">
                                  <div className="flex flex-wrap items-center gap-3">
                                    <span className="text-[9px] font-bold text-slate-400">Assign Onboard Lab:</span>
                                    <select
                                      value={item.assignedLab?._id || item.assignedLab || ''}
                                      onChange={async (e) => {
                                        try {
                                          const res = await fetch(`${apiUrl}/admin/lab-bookings/${item.bookingId}/assign`, {
                                            method: 'POST',
                                            headers: {
                                              'Content-Type': 'application/json',
                                              'Authorization': `Bearer ${token}`
                                            },
                                            body: JSON.stringify({ laboratoryId: e.target.value })
                                          });
                                          if (res.ok) {
                                            if (selectedPatient) {
                                              const resTimeline = await fetch(`${apiUrl}/admin/patients/${selectedPatient._id}/activity`, {
                                                headers: { 'Authorization': `Bearer ${token}` }
                                              });
                                              if (resTimeline.ok) {
                                                const tlData = await resTimeline.json();
                                                setPatientTimeline(tlData.timeline || []);
                                              }
                                            }
                                          } else {
                                            alert('Failed to assign lab.');
                                          }
                                        } catch (err) {
                                          console.error(err);
                                        }
                                      }}
                                      className="text-[10px] bg-white border border-slate-200 rounded p-0.5 font-semibold text-slate-700 focus:outline-none"
                                    >
                                      <option value="">-- Unassigned --</option>
                                      {labs.map((lab: any) => (
                                        <option key={lab._id} value={lab._id}>
                                          {lab.name}
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  {item.doctorNotes && (
                                    <div className="p-2 bg-emerald-50 border border-emerald-100 rounded-lg text-[10px]">
                                      <span className="font-extrabold text-emerald-700 block uppercase">Clinician Notes / Remarks:</span>
                                      <p className="text-slate-700 font-semibold">{item.doctorNotes}</p>
                                    </div>
                                  )}
                                </div>
                              )}

                              {/* Additional display for Doctor Recommendations */}
                              {item.type === 'DOCTOR_RECOMMENDATION' && item.deliveryStatus && (
                                <div className="mt-2.5 flex flex-wrap gap-2">
                                  {Object.keys(item.deliveryStatus).map((channel) => {
                                    const chData = item.deliveryStatus[channel];
                                    const isDelivered = chData?.status === 'delivered';
                                    return (
                                      <span
                                        key={channel}
                                        className={`text-[9px] font-extrabold px-2 py-0.5 rounded border ${isDelivered ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-rose-50 text-rose-700 border-rose-100'}`}
                                        title={chData?.error || ''}
                                      >
                                        {channel.toUpperCase()}: {isDelivered ? 'Delivered' : `Failed (${chData?.error || 'unconfigured'})`}
                                      </span>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* VIEW: TOBACCO STAIN REVIEWS */}
          {activeView === 'stain-reviews' && !selectedStainReview && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-800">Tobacco Stain Reviews</h2>
                  <p className="text-xs text-slate-500 mt-1">Review photo-based discoloration trends and dispatch clinical recommendations.</p>
                </div>

                {/* Tabs */}
                <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
                  <button
                    onClick={() => setStainFilter('all')}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${stainFilter === 'all' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}
                  >
                    All
                  </button>
                  <button
                    onClick={() => setStainFilter('pending')}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${stainFilter === 'pending' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}
                  >
                    Pending Review
                  </button>
                  <button
                    onClick={() => setStainFilter('reviewed')}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${stainFilter === 'reviewed' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}
                  >
                    Reviewed
                  </button>
                </div>
              </div>

              {stainReviewsLoading ? (
                <div className="text-center py-12 bg-white rounded-2xl border border-slate-200">
                  <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
                  <p className="text-xs text-slate-500 mt-2">Loading submissions list...</p>
                </div>
              ) : (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-soft overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="px-6 py-3.5 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider">Patient</th>
                        <th className="px-6 py-3.5 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider">Date Submitted</th>
                        <th className="px-6 py-3.5 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider">Score</th>
                        <th className="px-6 py-3.5 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider">Category</th>
                        <th className="px-6 py-3.5 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider">Review Status</th>
                        <th className="px-6 py-3.5 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider">Assigned Doctor</th>
                        <th className="px-6 py-3.5 text-right text-[10px] font-bold text-slate-400 uppercase tracking-wider">Action</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-slate-200">
                      {stainReviews
                        .filter(review => {
                          if (stainFilter === 'pending') return !review.reviewed;
                          if (stainFilter === 'reviewed') return review.reviewed;
                          return true;
                        })
                        .map(review => {
                          const patientName = review.userId?.name || 'Anonymous';
                          const patientEmail = review.userId?.email || 'No Email';
                          return (
                            <tr key={review._id} className="hover:bg-slate-55 hover:bg-slate-50/50 transition-colors">
                              <td className="px-6 py-4 whitespace-nowrap">
                                <div className="text-sm font-bold text-slate-800">{patientName}</div>
                                <div className="text-[10px] text-slate-400">{patientEmail}</div>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-600">
                                {new Date(review.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-xs font-bold text-slate-800">{review.value.score} / 100</td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getCategoryStyle(review.value.score)}`}>
                                  {review.value.category}
                                </span>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${review.reviewed ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200 animate-pulse'}`}>
                                  {review.reviewed ? 'Reviewed' : 'Pending Review'}
                                </span>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                <select
                                  value={review.assignedDoctorId?._id || review.assignedDoctorId || ''}
                                  onChange={(e) => assignDoctorToReview(review._id, e.target.value)}
                                  className="text-xs bg-slate-50 border border-slate-200 rounded-lg p-1 font-semibold text-slate-700 focus:outline-none"
                                >
                                  <option value="">-- Unassigned --</option>
                                  {activeDoctors.map((doc: any) => (
                                    <option key={doc._id} value={doc._id}>
                                      Dr. {doc.name} ({doc.specialty})
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-right text-xs font-medium">
                                <button
                                  onClick={() => setSelectedStainReview(review)}
                                  className="text-primary hover:text-blue-800 font-bold bg-primary/10 px-3 py-1.5 rounded-lg"
                                >
                                  {review.reviewed ? 'View details' : 'Review & Advise'}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TOBACCO STAIN DETAIL REVIEW PANEL */}
          {activeView === 'stain-reviews' && selectedStainReview && (
            <div className="space-y-6">
              {/* Back Button */}
              <button
                onClick={() => {
                  setSelectedStainReview(null);
                }}
                className="flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors"
              >
                &larr; Back to Reviews List
              </button>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Column: Image viewer and patient details */}
                <div className="lg:col-span-7 space-y-6">
                  <div className="bg-white rounded-3xl border border-slate-200 shadow-soft p-5">
                    <div className="flex justify-between items-center pb-4 mb-4 border-b border-slate-100">
                      <div>
                        <span className="text-[9px] font-bold text-slate-400 tracking-wider uppercase">Patient Detail</span>
                        <h3 className="text-lg font-bold text-slate-800 mt-0.5">{selectedStainReview.userId?.name || 'Anonymous'}</h3>
                      </div>
                      <div className="text-right">
                        <span className="text-[9px] font-bold text-slate-400 block">Uploaded On</span>
                        <span className="text-xs font-semibold text-slate-700">{new Date(selectedStainReview.timestamp).toLocaleString()}</span>
                      </div>
                    </div>

                    {/* Visual Image Viewer with absolute markers */}
                    <div className="flex justify-center bg-slate-900 rounded-2xl overflow-hidden relative border border-slate-200">
                      <div className="relative inline-block max-w-full">
                        <img
                          src={selectedStainReview.value.imageUrl.startsWith('http')
                            ? selectedStainReview.value.imageUrl
                            : `${apiUrl.endsWith('/api') ? apiUrl.slice(0, -4) : apiUrl}/api/admin/stain-image/${selectedStainReview.value.imageUrl.split('/').pop()}?token=${token}`}
                          alt="Patient teeth discoloration"
                          className="max-h-[400px] w-auto object-contain rounded-xl"
                          style={{ width: `${selectedStainReview.value.canvasWidth || 300}px` }}
                        />
                        {selectedStainReview.value.enamelPoint && (
                          <div
                            className="absolute w-6 h-6 border-2 border-emerald-500 rounded-full flex items-center justify-center -translate-x-1/2 -translate-y-1/2 bg-emerald-500/30 text-[10px] font-extrabold text-emerald-800 shadow-lg"
                            style={{
                              left: `${(selectedStainReview.value.enamelPoint.x / (selectedStainReview.value.canvasWidth || 300)) * 100}%`,
                              top: `${(selectedStainReview.value.enamelPoint.y / (selectedStainReview.value.canvasHeight || 300)) * 100}%`
                            }}
                          >
                            E
                          </div>
                        )}
                        {selectedStainReview.value.stainPoint && (
                          <div
                            className="absolute w-6 h-6 border-2 border-amber-600 rounded-full flex items-center justify-center -translate-x-1/2 -translate-y-1/2 bg-amber-650/30 bg-amber-600/30 text-[10px] font-extrabold text-amber-800 shadow-lg"
                            style={{
                              left: `${(selectedStainReview.value.stainPoint.x / (selectedStainReview.value.canvasWidth || 300)) * 100}%`,
                              top: `${(selectedStainReview.value.stainPoint.y / (selectedStainReview.value.canvasHeight || 300)) * 100}%`
                            }}
                          >
                            S
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Color details */}
                    <div className="flex gap-4 justify-center mt-4">
                      {selectedStainReview.value.enamelColor && (
                        <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-full border border-slate-200 shadow-sm text-[10px] font-bold text-slate-600">
                          <span className="w-3.5 h-3.5 rounded-full border border-slate-350 shadow-inner" style={{ backgroundColor: `rgb(${selectedStainReview.value.enamelColor.r}, ${selectedStainReview.value.enamelColor.g}, ${selectedStainReview.value.enamelColor.b})` }} />
                          Enamel Color Reference
                        </div>
                      )}
                      {selectedStainReview.value.stainColor && (
                        <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-full border border-slate-200 shadow-sm text-[10px] font-bold text-slate-600">
                          <span className="w-3.5 h-3.5 rounded-full border border-slate-350 shadow-inner" style={{ backgroundColor: `rgb(${selectedStainReview.value.stainColor.r}, ${selectedStainReview.value.stainColor.g}, ${selectedStainReview.value.stainColor.b})` }} />
                          Stained Color Reference
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Column: Recommendation Form and Trend Analytics */}
                <div className="lg:col-span-5 space-y-6">
                  <div className="bg-white rounded-3xl border border-slate-200 shadow-soft p-5">
                    <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">Score Placement</span>
                    <div className="flex items-center gap-3 mt-1.5 mb-4">
                      <span className="text-3xl font-bold text-slate-800">{selectedStainReview.value.score} / 100</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getCategoryStyle(selectedStainReview.value.score)}`}>
                        {selectedStainReview.value.category}
                      </span>
                    </div>

                    {/* Indicator slider */}
                    <div className="relative w-full h-2 bg-slate-100 rounded-full flex overflow-hidden">
                      <div className="h-full bg-emerald-500" style={{ width: '15%' }} />
                      <div className="h-full bg-yellow-400" style={{ width: '20%' }} />
                      <div className="h-full bg-amber-500" style={{ width: '25%' }} />
                      <div className="h-full bg-rose-500" style={{ width: '40%' }} />
                    </div>
                    <div className="relative w-full h-3 mb-4">
                      <div
                        className="absolute -top-3 w-3 h-3 bg-slate-800 border border-white rounded-full shadow-md -translate-x-1/2 transition-all duration-300"
                        style={{ left: `${selectedStainReview.value.score}%` }}
                      />
                    </div>
                  </div>

                  {/* Patient Trend Chart (Recharts Area Chart) */}
                  {selectedStainReview.userId?._id && (
                    <StainTrendChart patientId={selectedStainReview.userId._id} />
                  )}

                  {/* Doctor Recommendation Form */}
                  <div className="bg-white rounded-3xl border border-slate-200 shadow-soft p-5">
                    <h4 className="font-bold text-slate-800 text-sm mb-3">Add Doctor Recommendation</h4>

                    {selectedStainReview.reviewed ? (
                      <div className="bg-emerald-50 border border-emerald-250 p-4 rounded-2xl text-emerald-800 text-xs leading-relaxed border-emerald-200">
                        <strong>✓ Already Reviewed</strong>
                        <p className="mt-1">This stain reading has already been reviewed by a clinician. Additional recommendations can be sent directly through the patient activity page.</p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Clinical Advice / Notes</label>
                          <textarea
                            rows={4}
                            value={recommendationText}
                            onChange={(e) => setRecommendationText(e.target.value)}
                            placeholder="Provide custom advice, cleaning intervals, or notes for the patient..."
                            className="w-full border border-slate-200 rounded-xl p-3 text-xs focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent bg-slate-50"
                          />
                        </div>

                        {/* Delivery Notification options */}
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 uppercase block mb-2">Delivery Channels</label>
                          <div className="flex flex-col gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={notificationChannels.email}
                                onChange={(e) => setNotificationChannels(prev => ({ ...prev, email: e.target.checked }))}
                                className="rounded border-slate-300 text-primary focus:ring-primary"
                              />
                              Email Address
                            </label>
                            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={notificationChannels.sms}
                                onChange={(e) => setNotificationChannels(prev => ({ ...prev, sms: e.target.checked }))}
                                className="rounded border-slate-300 text-primary focus:ring-primary"
                              />
                              SMS Text Message
                            </label>
                            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={notificationChannels.push}
                                onChange={(e) => setNotificationChannels(prev => ({ ...prev, push: e.target.checked }))}
                                className="rounded border-slate-300 text-primary focus:ring-primary"
                              />
                              App Push Notification
                            </label>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => submitRecommendation(selectedStainReview._id)}
                          disabled={recommendationSending}
                          className="w-full py-2.5 bg-primary hover:bg-primary-dark text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                        >
                          {recommendationSending ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              <span>Processing Recommendation...</span>
                            </>
                          ) : (
                            <span>Send Recommendation</span>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* VIEW 2: USER BASE MANAGEMENT */}
          {activeView === 'users' && (
            <div className="space-y-4">
              {/* Top Toolbar: Title, Total Badge, Search, Subscription Filter & Page Size */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-soft">
                <div className="flex items-center gap-3 flex-wrap">
                  <h2 className="text-xl font-bold text-slate-800">Patient Directory</h2>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-indigo-50 text-indigo-700 border border-indigo-200 shadow-2xs">
                    <Users className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Total: {pagination.total} patients</span>
                  </span>
                  {usersLoading && (
                    <span className="inline-flex items-center gap-1 text-xs text-slate-400 font-semibold animate-pulse">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                      <span>Loading...</span>
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {/* Subscription Status Filter */}
                  <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
                    <Filter className="w-3.5 h-3.5 text-slate-400" />
                    <span className="text-[11px] font-bold text-slate-500 uppercase">Sub:</span>
                    <select
                      value={userSubFilter}
                      onChange={(e) => {
                        const newFilter = e.target.value;
                        setUserSubFilter(newFilter);
                        fetchUsers(1, userPageSize, newFilter, searchQuery);
                      }}
                      className="bg-transparent text-xs font-bold text-slate-700 focus:outline-none cursor-pointer"
                    >
                      <option value="all">All Subscriptions</option>
                      <option value="active">👑 Active Paid</option>
                      <option value="trialing">⚡ Free Trial (Active)</option>
                      <option value="trial_expired">⏳ Trial Expired</option>
                      <option value="cancelled">⚠️ Cancelled</option>
                      <option value="none">👤 Free Users (No Sub)</option>
                      <option value="deleted">🗑️ Deleted (30d Quarantine)</option>
                    </select>
                  </div>

                  {/* Page Size Selector */}
                  <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
                    <span className="text-[11px] font-bold text-slate-500 uppercase">Rows:</span>
                    <select
                      value={userPageSize}
                      onChange={(e) => {
                        const newSize = parseInt(e.target.value, 10);
                        setUserPageSize(newSize);
                        fetchUsers(1, newSize, userSubFilter, searchQuery);
                      }}
                      className="bg-transparent text-xs font-bold text-slate-700 focus:outline-none cursor-pointer"
                    >
                      <option value={10}>10 / page</option>
                      <option value={25}>25 / page</option>
                      <option value={50}>50 / page</option>
                      <option value={100}>100 / page</option>
                    </select>
                  </div>

                  {/* Search Bar */}
                  <div className="relative w-full sm:w-64 flex items-center">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 pointer-events-none">
                      <Search className="h-4 w-4" />
                    </span>
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSearchUsers(searchQuery, userSubFilter, userPageSize)}
                      placeholder="Search by name/email/phone..."
                      className="w-full pl-9 pr-8 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary text-xs font-medium bg-slate-50 focus:bg-white transition-all"
                    />
                    {searchQuery && (
                      <button
                        onClick={() => {
                          setSearchQuery('');
                          handleSearchUsers('', userSubFilter, userPageSize);
                        }}
                        className="absolute right-2 text-slate-400 hover:text-slate-600 p-0.5"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Export CSV Button */}
                  <button
                    type="button"
                    disabled={csvExporting === 'patients'}
                    onClick={() => {
                      const params = new URLSearchParams();
                      if (searchQuery.trim()) params.set('q', searchQuery.trim());
                      if (userSubFilter && userSubFilter !== 'all') params.set('subStatus', userSubFilter);
                      exportCsvFromServer('patients', `/admin/patients/export.csv?${params.toString()}`, 'patients_directory.csv');
                    }}
                    className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl border border-slate-200 transition-all cursor-pointer shadow-2xs active:scale-95 shrink-0"
                    title="Export all patients matching the current search & filter to CSV"
                  >
                    {csvExporting === 'patients' ? <Loader2 className="w-3.5 h-3.5 text-slate-600 animate-spin" /> : <Download className="w-3.5 h-3.5 text-slate-600" />}
                    <span>Export CSV</span>
                  </button>

                  <button
                    onClick={() => handleSearchUsers(searchQuery, userSubFilter, userPageSize)}
                    className="px-3.5 py-2 bg-primary hover:bg-primary-dark text-white rounded-xl text-xs font-bold transition-all shadow-xs"
                  >
                    Search
                  </button>
                </div>
              </div>

              {/* Modernized Patient Directory Table */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-soft overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200">
                  <thead className="bg-slate-50 text-slate-400 text-xs font-bold uppercase tracking-wider text-left">
                    <tr>
                      <th className="px-5 py-3.5">Patient &amp; Device</th>
                      <th className="px-5 py-3.5">Status &amp; Subscription</th>
                      <th className="px-5 py-3.5">Live Activity &amp; Telemetry</th>
                      <th className="px-5 py-3.5">Health Target</th>
                      <th className="px-5 py-3.5 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs font-semibold text-slate-700">
                    {users.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="text-center py-12 text-slate-400">
                          <Users className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                          <p className="font-bold">No patients found matching query or filters.</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">Try clearing your search or selecting 'All Subscriptions'.</p>
                        </td>
                      </tr>
                    ) : (
                      users.map((u) => {
                        const subSummary = u.subscriptionSummary || { status: 'none', statusLabel: 'Free User', remainingText: '' };
                        const act = u.activitySummary || { mealsCount: 0, habitsCount: 0, appointmentsCount: 0, ordersCount: 0, totalLogsCount: 0 };
                        return (
                          <tr key={u._id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-3">
                                <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-primary/10 border border-indigo-200/50 text-indigo-700 font-black text-sm flex items-center justify-center shrink-0 shadow-2xs">
                                  {(u.name || 'U').charAt(0).toUpperCase()}
                                </div>
                                <div>
                                  <button
                                    onClick={() => fetchUserActivity(u._id, 'feed')}
                                    className="hover:underline hover:text-primary text-left font-bold text-slate-900 block"
                                  >
                                    {u.name || 'Unnamed Patient'}
                                  </button>
                                  <span className="text-[11px] text-slate-400 block font-normal">{u.email}</span>
                                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                    {(u.mobileNumber || u.phoneNumber) && (
                                      <span className="text-[10px] text-slate-400 font-mono">{u.mobileNumber || u.phoneNumber}</span>
                                    )}
                                    {act.platform && (
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[9px] font-bold bg-slate-100 text-slate-600 border border-slate-200/80">
                                        <Smartphone className="w-2.5 h-2.5 text-slate-500" />
                                        <span>{act.platform === 'android' ? 'Android' : act.platform === 'ios' ? 'iOS' : 'Web'}{act.appVersion ? ` v${act.appVersion}` : ''}</span>
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex flex-col items-start gap-1">
                                {u.isDeleted ? (
                                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-50 text-rose-700 border border-rose-200">
                                    Deleted ({Math.max(0, Math.ceil((new Date(u.deletionScheduledFor || Date.now()).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))}d grace)
                                  </span>
                                ) : u.isBlocked ? (
                                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-50 text-danger border border-rose-100">
                                    Blocked
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-success border border-emerald-100">
                                    Active Account
                                  </span>
                                )}

                                {subSummary.status === 'active' ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    <Crown className="w-3 h-3 text-amber-500 fill-amber-400" />
                                    <span>Active Paid ({subSummary.remainingText || 'Annual'})</span>
                                  </span>
                                ) : subSummary.status === 'trialing' ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-50 text-amber-800 border border-amber-200">
                                    <Sparkles className="w-3 h-3 text-amber-500" />
                                    <span>Free Trial ({subSummary.remainingText || '48h'})</span>
                                  </span>
                                ) : subSummary.status === 'trial_expired' ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-orange-50 text-orange-700 border border-orange-200">
                                    <Clock className="w-3 h-3 text-orange-500" />
                                    <span>Trial Expired</span>
                                  </span>
                                ) : subSummary.status === 'cancelled_active' || subSummary.status === 'cancelled' ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-50 text-rose-700 border border-rose-200">
                                    <AlertTriangle className="w-3 h-3 text-rose-500" />
                                    <span>Cancelled</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-500 border border-slate-200">
                                    Free User
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="space-y-1.5">
                                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
                                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                  <span>Last Active: {act.lastActiveAt ? new Date(act.lastActiveAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Never'}</span>
                                </div>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-orange-50 text-orange-700 border border-orange-200/80" title="Meals Logged">
                                    <Utensils className="w-2.5 h-2.5 text-orange-600" />
                                    <span>{act.mealsCount || 0} meals</span>
                                  </span>
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80" title="Habits Logged">
                                    <Activity className="w-2.5 h-2.5 text-emerald-600" />
                                    <span>{act.habitsCount || 0} habits</span>
                                  </span>
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200/80" title="Doctor Appointments">
                                    <Stethoscope className="w-2.5 h-2.5 text-blue-600" />
                                    <span>{act.appointmentsCount || 0} doctor</span>
                                  </span>
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200/80" title="Shop Orders">
                                    <ShoppingCart className="w-2.5 h-2.5 text-purple-600" />
                                    <span>{act.ordersCount || 0} orders</span>
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="space-y-0.5 text-xs text-slate-600">
                                <div><span className="text-[10px] uppercase font-bold text-slate-400">Target:</span> {u.dailyCalorieTarget ? `${u.dailyCalorieTarget} kcal` : '--'}</div>
                                <div className="text-[11px] font-semibold text-slate-500 capitalize">{u.goal ? u.goal.replace('-', ' ') : 'General Health'}</div>
                              </div>
                            </td>
                            <td className="px-5 py-3.5 text-center">
                              <div className="flex justify-center items-center gap-1.5 flex-wrap">
                                <button
                                  onClick={() => fetchUserActivity(u._id, 'feed')}
                                  className="px-3 py-1.5 rounded-xl text-xs font-black bg-gradient-to-r from-primary to-indigo-600 hover:from-primary-dark hover:to-indigo-700 text-white shadow-xs flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                                  title="View Live User Activity Timeline & Logs"
                                >
                                  <Activity className="h-3.5 w-3.5" />
                                  <span>Activity Logs</span>
                                </button>
                                {canManageSensitive && (
                                <button
                                  onClick={() => {
                                    setSubModalUser(u);
                                    setSubModalMode('manage');
                                    setSubGrantDurationDays(365);
                                    setSubGrantKind('paid');
                                    setSubGrantNote('');
                                    setSubCancelImmediate(false);
                                    setSubCancelReason('');
                                    if (plans.length === 0) fetchPlans();
                                  }}
                                  className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 transition-all flex items-center space-x-1"
                                  title="Manage or Grant Subscription"
                                >
                                  <CreditCard className="h-3.5 w-3.5 text-indigo-600" />
                                  <span>Sub</span>
                                </button>
                                )}
                                <button
                                  onClick={() => handleToggleUserBlock(u._id, u.isBlocked)}
                                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center space-x-1 ${u.isBlocked
                                    ? 'bg-green-50 hover:bg-green-100 text-success border border-green-200'
                                    : 'bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200'
                                    }`}
                                >
                                  {u.isBlocked ? (
                                    <>
                                      <UserCheck className="h-3.5 w-3.5" />
                                      <span>Unblock</span>
                                    </>
                                  ) : (
                                    <>
                                      <UserX className="h-3.5 w-3.5" />
                                      <span>Block</span>
                                    </>
                                  )}
                                </button>
                                {u.isDeleted && canManageSensitive && (
                                  <button
                                    onClick={() => handleRestoreUser(u._id, u.name || u.email)}
                                    className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition-all flex items-center space-x-1"
                                    title="Revoke Deletion & Restore Patient Account"
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    <span>Restore</span>
                                  </button>
                                )}
                                {canManageSensitive && (
                                  <button
                                    onClick={() => handleDeleteUser(u._id)}
                                    className="p-1.5 rounded-xl text-xs font-bold transition-all text-red-600 hover:bg-red-50"
                                    title="Delete User"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Comprehensive Pagination Controls */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-soft flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="text-xs font-bold text-slate-500">
                  {pagination.total > 0 ? (
                    <span>
                      Showing <span className="text-slate-800">{(pagination.page - 1) * pagination.limit + 1}</span> to{' '}
                      <span className="text-slate-800">{Math.min(pagination.page * pagination.limit, pagination.total)}</span> of{' '}
                      <span className="text-primary font-black">{pagination.total}</span> patients
                    </span>
                  ) : (
                    <span>Total: 0 patients</span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    disabled={pagination.page <= 1 || usersLoading}
                    onClick={() => fetchUsers(1, userPageSize, userSubFilter, searchQuery)}
                    className="px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                    title="First Page"
                  >
                    &laquo; First
                  </button>
                  <button
                    disabled={pagination.page <= 1 || usersLoading}
                    onClick={() => fetchUsers(pagination.page - 1, userPageSize, userSubFilter, searchQuery)}
                    className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                  >
                    &lsaquo; Prev
                  </button>

                  {/* Page Jump indicator */}
                  <div className="px-3 py-1.5 bg-primary/10 border border-primary/20 rounded-lg text-xs font-black text-primary">
                    Page {pagination.page} of {Math.max(1, pagination.pages)}
                  </div>

                  <button
                    disabled={pagination.page >= pagination.pages || usersLoading}
                    onClick={() => fetchUsers(pagination.page + 1, userPageSize, userSubFilter, searchQuery)}
                    className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                  >
                    Next &rsaquo;
                  </button>
                  <button
                    disabled={pagination.page >= pagination.pages || usersLoading}
                    onClick={() => fetchUsers(pagination.pages, userPageSize, userSubFilter, searchQuery)}
                    className="px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                    title="Last Page"
                  >
                    Last &raquo;
                  </button>
                </div>
              </div>

            </div>
          )}

          {/* PENDING EDITS VIEW */}
          {activeView === 'pendingEdits' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-slate-800">Pending Profile Edits</h2>
              {pendingEdits.length === 0 ? (
                <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-slate-500 font-semibold shadow-soft">
                  No pending profile edits to review.
                </div>
              ) : (
                <div className="grid gap-4">
                  {pendingEdits.map((u) => (
                    <div key={u._id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-soft">
                      <div className="flex justify-between items-start">
                        <div>
                          <h3 className="font-bold text-lg text-slate-800">{u.name}</h3>
                          <p className="text-sm text-slate-500 mb-4">{u.email}</p>

                          <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                            <h4 className="text-xs font-bold uppercase text-slate-400 mb-2">Requested Changes:</h4>
                            <pre className="text-xs text-slate-700 whitespace-pre-wrap font-mono">
                              {JSON.stringify(u.pendingProfileEdits, null, 2)}
                            </pre>
                          </div>
                        </div>
                        <div className="flex space-x-2">
                          <button
                            onClick={() => handleApproveEdit(u._id)}
                            className="px-4 py-2 bg-green-500 hover:bg-green-600 text-white font-bold rounded-lg text-sm transition-colors"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => handleRejectEdit(u._id)}
                            className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white font-bold rounded-lg text-sm transition-colors"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* DOCTORS MANAGEMENT VIEW */}
          {activeView === 'doctors-management' && (
            <AdminExtDashboard apiUrl={apiUrl} token={token} defaultTab="doctors" onLaunchDoctorPortal={canManageSensitive ? handleLaunchDoctorPortal : undefined} />
          )}

          {/* VENDORS MANAGEMENT VIEW */}
          {activeView === 'vendors-management' && (
            <AdminVendorManagement apiUrl={apiUrl} token={token || ''} />
          )}

          {/* AMAZON VENDOR & AFFILIATE MANAGEMENT VIEW */}
          {activeView === 'amazon-vendor' && (
            <AdminAmazonVendor apiUrl={apiUrl} token={token || ''} />
          )}

          {/* HEALTH STORE PRODUCTS VIEW */}
          {activeView === 'store-products' && (
            <div className="space-y-6">
              {paymentConfig && (
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
                  <h3 className="text-lg font-bold text-slate-800">Shop & Warehouse Configuration</h3>

                  {/* Global Fees */}
                  <div className="grid grid-cols-3 gap-6">
                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Shop GST (%)</label>
                      <input
                        type="number" min="0" max="100" required
                        value={paymentConfig.shopGstPercentage !== undefined ? paymentConfig.shopGstPercentage : 18}
                        onChange={(e) => setPaymentConfig({ ...paymentConfig, shopGstPercentage: parseInt(e.target.value) || 0 })}
                        placeholder="18" className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Shop Global Discount (%)</label>
                      <input
                        type="number" min="0" max="100" required
                        value={paymentConfig.shopDiscountPercentage !== undefined ? paymentConfig.shopDiscountPercentage : 0}
                        onChange={(e) => setPaymentConfig({ ...paymentConfig, shopDiscountPercentage: parseInt(e.target.value) || 0 })}
                        readOnly={!canManageSensitive}
                        title={!canManageSensitive ? 'Only Admins can change prices and fees' : undefined}
                        placeholder="0" className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Shipping Fee (Global Base Fallback)</label>
                      <input
                        type="number" min="0" step="0.01" required
                        value={paymentConfig.shopShippingFee !== undefined ? paymentConfig.shopShippingFee : 0}
                        onChange={(e) => setPaymentConfig({ ...paymentConfig, shopShippingFee: parseFloat(e.target.value) || 0 })}
                        readOnly={!canManageSensitive}
                        title={!canManageSensitive ? 'Only Admins can change prices and fees' : undefined}
                        placeholder="0" className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold bg-white"
                      />
                    </div>
                  </div>

                  {/* Warehouse Origin Location Settings */}
                  <div className="border-t border-slate-100 pt-4 space-y-3">
                    <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600">Store / Warehouse Origin Location (For Distance Calculations)</span>
                    <div className="grid grid-cols-4 gap-4">
                      <div className="col-span-2">
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Warehouse Address</label>
                        <input
                          type="text"
                          value={paymentConfig.storeOriginAddress || 'MitoReboot Central Warehouse, Bangalore'}
                          onChange={(e) => setPaymentConfig({ ...paymentConfig, storeOriginAddress: e.target.value })}
                          placeholder="Warehouse Address"
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Origin Pincode</label>
                        <input
                          type="text"
                          value={paymentConfig.storeOriginPincode || '560001'}
                          onChange={(e) => setPaymentConfig({ ...paymentConfig, storeOriginPincode: e.target.value })}
                          placeholder="560001"
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Unconfigured Pincodes Mode</label>
                        <select
                          value={paymentConfig.unconfiguredPincodeFallback || 'GLOBAL_FALLBACK'}
                          onChange={(e) => setPaymentConfig({ ...paymentConfig, unconfiguredPincodeFallback: e.target.value as any })}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 bg-white"
                        >
                          <option value="GLOBAL_FALLBACK">🟡 Global Fallback (Use Global Base Fee)</option>
                          <option value="STRICT">🔴 Strict Mode (Only Listed Pincodes Serviceable)</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Origin Latitude</label>
                        <input
                          type="number" step="0.000001"
                          value={paymentConfig.storeOriginLat !== undefined ? paymentConfig.storeOriginLat : 12.9716}
                          onChange={(e) => setPaymentConfig({ ...paymentConfig, storeOriginLat: parseFloat(e.target.value) || 12.9716 })}
                          placeholder="12.9716"
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Origin Longitude</label>
                        <input
                          type="number" step="0.000001"
                          value={paymentConfig.storeOriginLon !== undefined ? paymentConfig.storeOriginLon : 77.5946}
                          onChange={(e) => setPaymentConfig({ ...paymentConfig, storeOriginLon: parseFloat(e.target.value) || 77.5946 })}
                          placeholder="77.5946"
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold bg-white"
                        />
                      </div>
                    </div>

                    {/* Global Distance Tier Configuration */}
                    <div className="border-t border-slate-100 pt-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600">Global Default Distance Tiers (Inherited by all pincodes without custom tiers)</span>
                        <button
                          type="button"
                          onClick={() => {
                            const current = paymentConfig.globalDistanceRanges || [
                              { minDistanceKm: 0, maxDistanceKm: 5, shippingCharge: 40, estimatedDeliveryTime: 'Same Day Delivery (2-4 hrs)' },
                              { minDistanceKm: 5, maxDistanceKm: 15, shippingCharge: 75, estimatedDeliveryTime: '24 Hours Delivery' }
                            ];
                            const last = current[current.length - 1];
                            const newMin = last ? last.maxDistanceKm : 0;
                            const newMax = newMin + 10;
                            const newFee = last ? last.shippingCharge + 30 : 50;
                            setPaymentConfig({
                              ...paymentConfig,
                              globalDistanceRanges: [...current, { minDistanceKm: newMin, maxDistanceKm: newMax, shippingCharge: newFee, estimatedDeliveryTime: '2-4 Days' }]
                            });
                          }}
                          className="text-[10px] font-bold text-indigo-600 hover:underline cursor-pointer"
                        >
                          + Add Global Tier
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        {(paymentConfig.globalDistanceRanges || [
                          { minDistanceKm: 0, maxDistanceKm: 5, shippingCharge: 40, estimatedDeliveryTime: 'Same Day Delivery (2-4 hrs)' },
                          { minDistanceKm: 5, maxDistanceKm: 15, shippingCharge: 75, estimatedDeliveryTime: '24 Hours Delivery' },
                          { minDistanceKm: 15, maxDistanceKm: 30, shippingCharge: 120, estimatedDeliveryTime: '2-3 Business Days' }
                        ]).map((range: any, idx: number) => (
                          <div key={idx} className="bg-slate-50 border border-slate-200 p-2 rounded-xl grid grid-cols-12 gap-2 items-center text-xs font-semibold">
                            <div className="col-span-3 flex items-center gap-1">
                              <input
                                type="number" min="0" value={range.minDistanceKm}
                                onChange={(e) => {
                                  const updated = [...(paymentConfig.globalDistanceRanges || [])];
                                  updated[idx] = { ...updated[idx], minDistanceKm: parseFloat(e.target.value) || 0 };
                                  setPaymentConfig({ ...paymentConfig, globalDistanceRanges: updated });
                                }}
                                className="w-full px-2 py-1 border border-slate-200 rounded-lg text-xs bg-white"
                              />
                              <span>-</span>
                              <input
                                type="number" min="0" value={range.maxDistanceKm}
                                onChange={(e) => {
                                  const updated = [...(paymentConfig.globalDistanceRanges || [])];
                                  updated[idx] = { ...updated[idx], maxDistanceKm: parseFloat(e.target.value) || 0 };
                                  setPaymentConfig({ ...paymentConfig, globalDistanceRanges: updated });
                                }}
                                className="w-full px-2 py-1 border border-slate-200 rounded-lg text-xs bg-white"
                              />
                              <span className="text-[10px] text-slate-400">km</span>
                            </div>

                            <div className="col-span-3">
                              <input
                                type="number" min="0" value={range.shippingCharge}
                                onChange={(e) => {
                                  const updated = [...(paymentConfig.globalDistanceRanges || [])];
                                  updated[idx] = { ...updated[idx], shippingCharge: parseFloat(e.target.value) || 0 };
                                  setPaymentConfig({ ...paymentConfig, globalDistanceRanges: updated });
                                }}
                                placeholder="Fee ₹"
                                className="w-full px-2 py-1 border border-slate-200 rounded-lg text-xs font-bold text-emerald-700 bg-white"
                              />
                            </div>

                            <div className="col-span-5">
                              <input
                                type="text" value={range.estimatedDeliveryTime}
                                onChange={(e) => {
                                  const updated = [...(paymentConfig.globalDistanceRanges || [])];
                                  updated[idx] = { ...updated[idx], estimatedDeliveryTime: e.target.value };
                                  setPaymentConfig({ ...paymentConfig, globalDistanceRanges: updated });
                                }}
                                placeholder="Delivery Estimate"
                                className="w-full px-2 py-1 border border-slate-200 rounded-lg text-xs bg-white"
                              />
                            </div>

                            <div className="col-span-1 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  const updated = (paymentConfig.globalDistanceRanges || []).filter((_: any, i: number) => i !== idx);
                                  setPaymentConfig({ ...paymentConfig, globalDistanceRanges: updated });
                                }}
                                className="text-rose-500 hover:text-rose-700 font-bold p-1 cursor-pointer"
                              >
                                ✕
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex justify-end">
                    <button onClick={(e) => { e.preventDefault(); handleConfigSubmit(e); }} className="bg-primary text-white px-5 py-2 rounded-xl text-sm font-bold shadow-soft hover:bg-primary-dark transition-all">Save Shop Config</button>
                  </div>
                </div>
              )}

              {/* Pincode & Distance Shipping Management Dashboard */}
              <AdminShippingPincodeConfig apiUrl={apiUrl} token={token || ''} />

              <AdminShopProducts apiUrl={apiUrl} token={token} />
            </div>
          )}

          {/* HEALTH STORE ORDERS VIEW */}
          {activeView === 'store-orders' && (
            <AdminExtDashboard apiUrl={apiUrl} token={token} defaultTab="orders" />
          )}

          {/* ORDER & SUPPORT MANAGEMENT MODULE */}
          {activeView.startsWith('order-mgmt-') && (
            <OrderManagementHub
              key={activeView}
              apiUrl={apiUrl}
              token={token || ''}
              adminRole={admin?.role || 'Admin'}
              initialTab={
                activeView === 'order-mgmt-overview' ? 'overview' :
                  activeView === 'order-mgmt-orders' ? 'orders' :
                    activeView === 'order-mgmt-refunds' ? 'refunds' :
                      activeView === 'order-mgmt-support' ? 'support' :
                        activeView === 'order-mgmt-messages' ? 'messages' :
                          activeView === 'order-mgmt-reports' ? 'reports' :
                            activeView === 'order-mgmt-vendors' ? 'vendors' :
                              activeView === 'order-mgmt-settings' ? 'settings' : 'overview'
              }
              onNavigateTab={(tab) => {
                setActiveView(`order-mgmt-${tab}`);
              }}
            />
          )}

          {/* HEALTH STORE REPORTS VIEW */}
          {activeView === 'store-reports' && (
            <AdminShopReports apiUrl={apiUrl} token={token || ''} />
          )}

          {/* USER FEEDBACK & RATINGS VIEW */}
          {activeView === 'user-feedback' && (
            <AdminUserFeedback apiUrl={apiUrl} token={token || ''} />
          )}

          {/* CONSULTATION ANALYTICS VIEW */}
          {activeView === 'consultation-analytics' && (
            <ConsultationAnalytics apiUrl={apiUrl} token={token || ''} />
          )}

          {/* APP HEALTH & USAGE VIEW */}
          {(activeView === 'app-health' || activeView.startsWith('app-health')) && (
            <AdminAppHealth apiUrl={apiUrl} token={token || ''} />
          )}

          {/* OTP & AUTH LOGS VIEW */}
          {activeView === 'otp-logs' && (
            <AdminOtpLogs apiUrl={apiUrl} token={token || ''} />
          )}

          {/* SENT EMAILS VIEW */}
          {activeView === 'sent-emails' && (
            <AdminSentEmails apiUrl={apiUrl} token={token || ''} />
          )}

          {/* REVENUE & BUSINESS ANALYTICS MODULE */}
          {(activeView.startsWith('revenue-') || activeView === 'revenue-analytics') && (
            <RevenueAnalyticsHub
              apiUrl={apiUrl}
              token={token || ''}
              initialSubmenu={
                activeView === 'revenue-overview' ? 'overview' :
                  activeView === 'revenue-transactions' ? 'transactions' :
                    activeView === 'revenue-subscriptions' ? 'subscriptions' :
                      activeView === 'revenue-user-payments' ? 'user-payments' :
                        activeView === 'revenue-ask-mito' ? 'ask-mito' :
                          activeView === 'revenue-shop-sales' ? 'shop-sales' :
                            activeView === 'revenue-departments' ? 'departments' :
                              activeView === 'revenue-payment-methods' ? 'payment-methods' :
                                activeView === 'revenue-refunds' ? 'refunds-failed' :
                                  activeView === 'revenue-reports' ? 'reports' :
                                    activeView === 'revenue-settings' ? 'settings' : 'overview'
              }
              onOpenOrder={() => {
                setActiveView('store-orders');
              }}
              onOpenUser={(userId) => {
                fetchUserActivity(userId);
              }}
            />
          )}

          {/* REPORTS & ANALYTICS VIEW */}
          {activeView === 'reports-analytics' && (
            <ReportsAnalyticsView apiUrl={apiUrl} token={token} admin={admin} />
          )}

          {/* SCREENING TESTS VIEW */}
          {activeView === 'screening-tests' && (
            <AdminCancerTests apiUrl={apiUrl} token={token} />
          )}

          {activeView === 'partner-labs' && (
            <AdminLabs apiUrl={apiUrl} token={token} />
          )}

          {activeView === 'indian-cancers' && (
            <AdminIndianCancers apiUrl={apiUrl} token={token} />
          )}

          {/* APPOINTMENTS CALENDAR VIEW */}
          {activeView === 'appointments-calendar' && (
            <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-6">
              <div className="flex flex-wrap justify-between items-center gap-4">
                <div>
                  <h2 className="text-base font-bold text-slate-800">Clinical Bookings Calendar</h2>
                  <p className="text-xs text-slate-400 mt-0.5">Visual scheduler tracker (Monthly, Weekly, Daily)</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleCalendarNav('prev')}
                    className="p-1.5 rounded-xl hover:bg-slate-100 border border-slate-200 text-slate-600 transition-all shadow-sm"
                    title="Previous"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleCalendarNav('today')}
                    className="px-3 py-1.5 text-xs font-bold rounded-xl hover:bg-slate-100 border border-slate-200 text-slate-700 transition-all shadow-sm"
                  >
                    Today
                  </button>
                  <button
                    onClick={() => handleCalendarNav('next')}
                    className="p-1.5 rounded-xl hover:bg-slate-100 border border-slate-200 text-slate-600 transition-all shadow-sm"
                    title="Next"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-bold text-slate-700 ml-1">
                    {calendarTab === 'month' && calendarCurrentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                    {calendarTab === 'week' && `Week of ${calendarWeekDays[0]?.label || ''} - ${calendarWeekDays[6]?.label || ''}, ${calendarCurrentDate.getFullYear()}`}
                    {calendarTab === 'day' && calendarCurrentDate.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                    {(['month', 'week', 'day'] as const).map(tab => (
                      <button
                        key={tab}
                        onClick={() => setCalendarTab(tab)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold capitalize transition-all ${calendarTab === tab ? 'bg-primary text-white shadow' : 'text-slate-500 hover:text-slate-800'
                          }`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                  <button
                    disabled={csvExporting === 'appointments'}
                    onClick={() => exportCsvFromServer('appointments', '/admin/appointments/export.csv', 'appointments_calendar.csv')}
                    className="px-3 py-1.5 bg-slate-900 text-white rounded-xl text-xs font-bold transition-all shadow-sm hover:bg-slate-800"
                  >
                    {csvExporting === 'appointments' ? 'Exporting...' : 'Export CSV'}
                  </button>
                </div>
              </div>

              {/* MONTH VIEW */}
              {calendarTab === 'month' && (
                <>
                  <div className="grid grid-cols-7 gap-2 text-center text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 border-b border-slate-100 pb-2">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                      <div key={day} className="py-2">{day}</div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-2">
                    {calendarMonthDays.map((cell, idx) => {
                      const dayAppts = allAppointments.filter(a => a.date === cell.dateStr);
                      const isToday = cell.dateStr === new Date().toISOString().split('T')[0];
                      return (
                        <div
                          key={idx}
                          className={`border rounded-2xl p-2.5 min-h-[95px] flex flex-col justify-between transition-all ${
                            cell.isCurrentMonth
                              ? isToday
                                ? 'bg-primary/5 border-primary/40 shadow-sm'
                                : 'bg-slate-50/50 border-slate-100 hover:border-slate-350'
                              : 'bg-slate-100/30 border-dashed border-slate-200 opacity-50'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className={`text-[10px] font-black ${isToday ? 'text-primary' : 'text-slate-400'}`}>
                              {cell.dayNum}
                            </span>
                            {isToday && (
                              <span className="text-[8px] bg-primary text-white px-1.5 py-0.2 rounded-full font-bold">
                                Today
                              </span>
                            )}
                          </div>
                          <div className="space-y-1 overflow-y-auto max-h-[55px] scrollbar-none">
                            {dayAppts.map(appt => (
                              <div
                                key={appt._id}
                                className={`p-1 rounded text-[9px] font-bold text-left truncate leading-tight ${appt.status === 'confirmed' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' :
                                  appt.status === 'completed' ? 'bg-blue-50 text-blue-600 border border-blue-100' :
                                    appt.status === 'cancelled' ? 'bg-rose-50 text-rose-600 border-rose-100' :
                                      'bg-amber-50 text-amber-600 border border-amber-100'
                                  }`}
                              >
                                {appt.time} - {appt.userId?.name}
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {/* WEEK VIEW */}
              {calendarTab === 'week' && (
                <div className="grid grid-cols-7 gap-4">
                  {calendarWeekDays.map(col => {
                    const dayAppts = allAppointments.filter(a => a.date === col.dateStr);
                    return (
                      <div
                        key={col.dateStr}
                        className={`border rounded-2xl p-4 min-h-[300px] flex flex-col gap-2 transition-all ${
                          col.isToday ? 'border-primary/40 bg-primary/5 shadow-sm' : 'border-slate-200 bg-slate-50/40'
                        }`}
                      >
                        <div className="flex flex-col items-center pb-2 border-b border-slate-100">
                          <span className={`text-xs font-bold ${col.isToday ? 'text-primary' : 'text-slate-800'}`}>{col.label}</span>
                          {col.isToday && <span className="text-[9px] text-primary font-bold">Today</span>}
                        </div>
                        <div className="flex-1 space-y-2 overflow-y-auto max-h-[250px] scrollbar-none">
                          {dayAppts.map(appt => (
                            <div
                              key={appt._id}
                              className={`p-2 rounded-xl text-[10px] font-bold border flex flex-col gap-1 ${appt.status === 'confirmed' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' :
                                appt.status === 'completed' ? 'bg-blue-50 text-blue-600 border border-blue-100' :
                                  appt.status === 'cancelled' ? 'bg-rose-50 text-rose-600 border-rose-100' :
                                    'bg-amber-50 text-amber-600 border border-amber-100'
                                }`}
                            >
                              <span>🕒 {appt.time}</span>
                              <span className="truncate">{appt.userId?.name}</span>
                            </div>
                          ))}
                          {dayAppts.length === 0 && <span className="text-[10px] text-slate-400 italic block text-center mt-10">No visits</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* DAY VIEW */}
              {calendarTab === 'day' && (
                <div className="space-y-2 border border-slate-100 rounded-3xl p-4 bg-slate-50/20 max-h-[400px] overflow-y-auto">
                  {['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00'].map(hour => {
                    const hourPrefix = hour.split(':')[0];
                    const hourAppts = allAppointments.filter(a => a.date === calendarDayStr && a.time && a.time.startsWith(hourPrefix));
                    return (
                      <div key={hour} className="flex gap-4 items-center py-2.5 border-b border-slate-100">
                        <span className="text-xs font-bold text-slate-400 w-16">{hour}</span>
                        <div className="flex-1 flex gap-2 overflow-x-auto">
                          {hourAppts.map(appt => (
                            <div
                              key={appt._id}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-3 ${appt.status === 'confirmed' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' :
                                appt.status === 'completed' ? 'bg-blue-50 text-blue-600 border-blue-100' :
                                  appt.status === 'cancelled' ? 'bg-rose-50 text-rose-600 border-rose-100' :
                                    'bg-amber-50 text-amber-600 border-amber-100'
                                }`}
                            >
                              <span>{appt.userId?.name} (Dr. {appt.doctorId?.name})</span>
                              <span className="text-[10px] text-slate-400">Reason: {appt.reason}</span>
                            </div>
                          ))}
                          {hourAppts.length === 0 && <span className="text-xs text-slate-400 italic">No bookings scheduled for this hour</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* APPOINTMENTS QUEUE VIEWS */}
          {(activeView === 'appointments-upcoming' || activeView === 'appointments-completed' || activeView === 'appointments-cancelled') && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-slate-800 capitalize">{activeView.replace('appointments-', '')} Appointments</h2>
                <p className="text-xs text-slate-500 mt-1">Review scheduled virtual slots and status logs</p>
              </div>

              {appointmentsLoading ? (
                <div className="flex justify-center py-10">
                  <div className="animate-spin h-6 w-6 border-2 border-primary border-t-transparent rounded-full" />
                </div>
              ) : (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-soft overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200">
                    <thead className="bg-slate-50 text-slate-400 text-xs font-bold uppercase tracking-wider text-left">
                      <tr>
                        <th className="px-6 py-4">Patient</th>
                        <th className="px-6 py-4">Specialist Doctor</th>
                        <th className="px-6 py-4">Date & Time</th>
                        <th className="px-6 py-4">Status</th>
                        <th className="px-6 py-4">Meeting Link</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                      {allAppointments
                        .filter(appt => {
                          // Server already filters by status; kept as a guard while a stale response is replaced
                          const viewType = activeView.replace('appointments-', '');
                          if (viewType === 'upcoming') return appt.status === 'pending' || appt.status === 'confirmed';
                          if (viewType === 'completed') return appt.status === 'completed';
                          if (viewType === 'cancelled') return appt.status === 'cancelled';
                          return true;
                        })
                        .map(appt => (
                          <tr key={appt._id}>
                            <td className="px-6 py-4">
                              <h4 className="font-bold text-slate-800 text-sm">{appt.userId?.name}</h4>
                              <p className="text-xs text-slate-400 font-normal">{appt.userId?.email}</p>
                            </td>
                            <td className="px-6 py-4">
                              <h4 className="font-bold text-slate-850 text-sm">Dr. {appt.doctorId?.name}</h4>
                              <p className="text-xs text-slate-400 font-semibold text-indigo-650">Dr. {appt.doctorId?.specialty}</p>
                            </td>
                            <td className="px-6 py-4 text-xs font-bold text-indigo-650">
                              {appt.date} at {appt.time}
                            </td>
                            <td className="px-6 py-4">
                              <span className={`text-[9px] font-bold px-2 py-0.5 rounded border uppercase ${appt.status === 'confirmed' ? 'bg-emerald-555/10 text-emerald-600 border-emerald-100' :
                                appt.status === 'completed' ? 'bg-blue-50 text-blue-600 border-blue-100' :
                                  appt.status === 'cancelled' ? 'bg-rose-50 text-rose-600 border-rose-100' :
                                    'bg-amber-50 text-amber-600 border-amber-100'
                                }`}>
                                {appt.status}
                              </span>
                            </td>
                            <td className="px-6 py-4">
                              {appt.meetingLink ? (
                                <a href={appt.meetingLink} target="_blank" rel="noopener noreferrer" className="text-indigo-650 hover:underline font-bold">Link</a>
                              ) : (
                                <span className="text-slate-400 italic">No link</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      {allAppointments.filter(appt => {
                        const viewType = activeView.replace('appointments-', '');
                        if (viewType === 'upcoming') return appt.status === 'pending' || appt.status === 'confirmed';
                        if (viewType === 'completed') return appt.status === 'completed';
                        if (viewType === 'cancelled') return appt.status === 'cancelled';
                        return true;
                      }).length === 0 && (
                          <tr>
                            <td colSpan={5} className="text-center py-6 text-slate-400 italic font-semibold">No appointments found in this category.</td>
                          </tr>
                        )}
                    </tbody>
                  </table>
                </div>
              )}

              <PaginationControls
                pagination={apptPagination}
                loading={appointmentsLoading}
                noun="appointments"
                onPageChange={(p) => fetchAdminAppointments(p)}
              />
            </div>
          )}

          {/* VIEW: RECOMMENDED FOODS MANAGEMENT */}
          {activeView === 'recFoods' && (
            <RecommendedFoodsView apiUrl={apiUrl} token={token} admin={admin} searchQuery={searchQuery} setSearchQuery={setSearchQuery} debouncedSearchQuery={debouncedSearchQuery} />
          )}

          {/* VIEW 3: FOOD MASTER LIBRARY TEMPLATES */}
          {activeView === 'foods' && (
            <FoodLibraryView apiUrl={apiUrl} token={token} admin={admin} searchQuery={searchQuery} setSearchQuery={setSearchQuery} debouncedSearchQuery={debouncedSearchQuery} />
          )}

          {/* VIEW 4: EDUCATIONAL VIDEO EDITOR */}
          {activeView === 'videos' && (
            <VideosView apiUrl={apiUrl} token={token} admin={admin} />
          )}

          {/* VIEW 5: EDUCATIONAL ARTICLES/GUIDES EDITOR */}
          {activeView === 'guides' && (
            <GuidesView apiUrl={apiUrl} token={token} admin={admin} />
          )}

          {/* VIEW 6: PUSH NOTIFICATION SENDER AND SCHEDULER */}
          {activeView === 'notifications' && (
            <NotificationsView apiUrl={apiUrl} token={token} canBroadcast={canManageSensitive} />
          )}

          {/* VIEW 6.1: FAQS */}
          {activeView === 'faqs' && (
            <FaqsView apiUrl={apiUrl} token={token} admin={admin} />
          )}

          {/* VIEW 6.1b: HEALTH INSIGHTS */}
          {activeView === 'healthInsights' && (
            <HealthInsightsView apiUrl={apiUrl} token={token} admin={admin} />
          )}
          {activeView === 'product-support' && (
            <SupportPortal />
          )}

          {/* VIEW 6.2: TICKETS */}
          {activeView === 'tickets' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-bold text-slate-800">Support Q&A</h2>
                  <p className="text-xs text-slate-400 font-semibold mt-0.5">Answer questions submitted from the website or app.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {tickets.map(t => (
                  <div key={t._id} className="bg-white rounded-2xl border border-slate-200 shadow-soft p-5">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <h4 className="text-sm font-bold text-slate-800">{t.name} <span className="text-slate-400 font-medium text-xs">({t.email})</span></h4>
                        <p className="text-xs text-slate-500 mt-1">{new Date(t.createdAt).toLocaleString()}</p>
                      </div>
                      <span className={`px-2 py-1 rounded text-[10px] font-bold ${t.status === 'Open' ? 'bg-orange-50 text-orange-600' : 'bg-green-50 text-success'}`}>{t.status}</span>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-xl mt-2">
                      <p className="text-sm font-semibold text-slate-700">Q: {t.question}</p>
                    </div>
                    {t.status === 'Answered' ? (
                      <div className="bg-blue-50 p-3 rounded-xl mt-2 border border-blue-100">
                        <p className="text-sm font-semibold text-primary">A: {t.answer}</p>
                      </div>
                    ) : (
                      <div className="mt-3 flex justify-end">
                        <button onClick={() => { setSelectedTicket(t); setTicketAnswer(''); setShowTicketModal(true); }} className="px-4 py-2 bg-primary text-white rounded-xl text-xs font-bold flex items-center space-x-1"><MessageSquare className="h-4 w-4" /> <span>Answer & Email</span></button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <PaginationControls
                pagination={ticketPagination}
                noun="tickets"
                onPageChange={(p) => fetchTickets(p)}
              />

              {showTicketModal && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                  <div className="bg-white p-6 rounded-3xl border border-slate-200 max-w-md w-full shadow-lg">
                    <h3 className="text-base font-bold text-slate-800 mb-4">Reply to Ticket</h3>
                    <div className="bg-slate-50 p-3 rounded-xl mb-4"><p className="text-xs font-bold text-slate-600">{selectedTicket?.question}</p></div>
                    <form onSubmit={handleTicketAnswer} className="space-y-4">
                      <div><label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Your Answer</label><textarea required value={ticketAnswer} onChange={e => setTicketAnswer(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm h-32" placeholder="This will be emailed to the user..." /></div>
                      <div className="flex space-x-3 pt-2">
                        <button type="button" onClick={() => setShowTicketModal(false)} className="flex-1 py-2 bg-slate-100 rounded-xl font-semibold">Cancel</button>
                        <button type="submit" className="flex-1 py-2 bg-primary text-white font-bold rounded-xl">Send Answer</button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* VIEW 7: SUBSCRIPTION PLANS MANAGEMENT */}
          {activeView === 'plans' && (
            <PlansView apiUrl={apiUrl} token={token} admin={admin} plans={plans} fetchPlans={fetchPlans} />
          )}

          {/* VIEW 7.5: PROMO COUPONS MANAGEMENT */}
          {activeView === 'coupons' && (
            <CouponsView apiUrl={apiUrl} token={token} admin={admin} searchQuery={searchQuery} debouncedSearchQuery={debouncedSearchQuery} />
          )}

          {/* VIEW 8: PAYMENTS AND SUBSCRIPTIONS AUDIT & WIDGETS */}
          {activeView === 'payments' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold text-slate-800">Branding & Payments Control</h2>
                {/* Sub-tab navigation */}
                <div className="flex bg-slate-100 p-1.5 rounded-xl border border-slate-200">
                  <button
                    onClick={() => setPaymentTab('billing')}
                    className={`py-1.5 px-4 font-bold text-xs rounded-lg uppercase tracking-wider transition-all ${paymentTab === 'billing'
                      ? 'bg-white text-primary shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                      }`}
                  >
                    Billing & Gateway
                  </button>
                  <button
                    onClick={() => setPaymentTab('common')}
                    className={`py-1.5 px-4 font-bold text-xs rounded-lg uppercase tracking-wider transition-all ${paymentTab === 'common'
                      ? 'bg-white text-primary shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                      }`}
                  >
                    General App Config
                  </button>
                  <button
                    onClick={() => setPaymentTab('transactions')}
                    className={`py-1.5 px-4 font-bold text-xs rounded-lg uppercase tracking-wider transition-all ${paymentTab === 'transactions'
                      ? 'bg-white text-primary shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                      }`}
                  >
                    Transactions & Manual Control
                  </button>
                  <button
                    onClick={() => setPaymentTab('branding')}
                    className={`py-1.5 px-4 font-bold text-xs rounded-lg uppercase tracking-wider transition-all ${paymentTab === 'branding'
                      ? 'bg-white text-primary shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                      }`}
                  >
                    App Branding
                  </button>
                </div>
              </div>

              {/* TAB 1: BILLING & GATEWAY SETTINGS */}
              {paymentTab === 'billing' && (
                <div className="space-y-6 animate-fadeIn">
                  {/* Gateway Toggle Config Form (Billing Only) */}
                  {paymentConfig && (
                    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-soft">
                      <h3 className="text-sm font-bold text-slate-600 uppercase tracking-wider mb-4 flex items-center space-x-1.5">
                        <CreditCard className="h-4 w-4" />
                        <span>Gateway Integrations Settings</span>
                      </h3>
                      <form onSubmit={handleConfigSubmit} className="space-y-4">
                        <div className="grid grid-cols-3 gap-6">
                          <div>
                            <label className="flex items-center space-x-2.5 text-xs font-bold text-slate-600 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={paymentConfig.enableSubscriptions}
                                onChange={(e) => setPaymentConfig({ ...paymentConfig, enableSubscriptions: e.target.checked })}
                                className="h-4 w-4 text-primary rounded border-slate-300 focus:ring-primary"
                              />
                              <span>Enforce Subscription Wall globally</span>
                            </label>
                            <p className="text-[10px] text-slate-400 font-semibold mt-1">If unchecked, all app premium sections are available freely.</p>
                          </div>

                          <div>
                            <label className="flex items-center space-x-2.5 text-xs font-bold text-slate-600 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={paymentConfig.enableTwilioOtp}
                                onChange={(e) => setPaymentConfig({ ...paymentConfig, enableTwilioOtp: e.target.checked })}
                                className="h-4 w-4 text-primary rounded border-slate-300 focus:ring-primary"
                              />
                              <span>Enable Twilio SMS OTP</span>
                            </label>
                            <p className="text-[10px] text-slate-400 font-semibold mt-1">If unchecked, OTPs will be sent via Email instead of SMS.</p>
                          </div>

                          <div>
                            <label className="flex items-center space-x-2.5 text-xs font-bold text-slate-600 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={paymentConfig.enablePayments}
                                onChange={(e) => setPaymentConfig({ ...paymentConfig, enablePayments: e.target.checked })}
                                disabled={!canManageSensitive}
                                title={!canManageSensitive ? 'Only Admins can change Razorpay settings' : undefined}
                                className="h-4 w-4 disabled:opacity-50 text-primary rounded border-slate-300 focus:ring-primary"
                              />
                              <span>Enable Live Razorpay checkout</span>
                            </label>
                            <p className="text-[10px] text-slate-400 font-semibold mt-1">If unchecked, checkout runs mock success modes.</p>
                          </div>

                          <div>
                            <label className="flex items-center space-x-2.5 text-xs font-bold text-slate-600 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={!paymentConfig.isSandbox}
                                onChange={(e) => setPaymentConfig({ ...paymentConfig, isSandbox: !e.target.checked })}
                                disabled={!canManageSensitive}
                                title={!canManageSensitive ? 'Only Admins can change Razorpay settings' : undefined}
                                className="h-4 w-4 disabled:opacity-50 text-primary rounded border-slate-300 focus:ring-primary"
                              />
                              <span>Production Live Gateway Mode</span>
                            </label>
                            <p className="text-[10px] text-slate-400 font-semibold mt-1">Sandbox toggle for API client runs.</p>
                          </div>

                          <div>
                            <label className="flex items-center space-x-2.5 text-xs font-bold text-slate-600 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={paymentConfig.enableExternalPayments ?? false}
                                onChange={(e) => setPaymentConfig({ ...paymentConfig, enableExternalPayments: e.target.checked })}
                                className="h-4 w-4 text-primary rounded border-slate-300 focus:ring-primary"
                              />
                              <span>Enable External Payments (Shop)</span>
                            </label>
                            <p className="text-[10px] text-slate-400 font-semibold mt-1">Enable external payments and checkout flow.</p>
                          </div>

                          <div>
                            <label className="flex items-center space-x-2.5 text-xs font-bold text-slate-600 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={paymentConfig.enableIOSExternalPayments ?? false}
                                onChange={(e) => setPaymentConfig({ ...paymentConfig, enableIOSExternalPayments: e.target.checked })}
                                className="h-4 w-4 text-primary rounded border-slate-300 focus:ring-primary"
                              />
                              <span>Enable iOS External Payments (Razorpay/Promo)</span>
                            </label>
                            <p className="text-[10px] text-slate-400 font-semibold mt-1">If unchecked, iOS App hides Razorpay and Promo Code to comply with Apple Guideline 3.1.1.</p>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-6 pt-3 border-t border-slate-100 mt-4">
                          <div>
                            <label className="flex items-center space-x-2.5 text-xs font-bold text-slate-600 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={paymentConfig.enableSubscriptionCoupons ?? true}
                                onChange={(e) => setPaymentConfig({ ...paymentConfig, enableSubscriptionCoupons: e.target.checked })}
                                className="h-4 w-4 text-primary rounded border-slate-300 focus:ring-primary"
                              />
                              <span>Enable Subscription Coupon Code Section</span>
                            </label>
                            <p className="text-[10px] text-slate-400 font-semibold mt-1">If unchecked, the promo code section in subscriptions is hidden.</p>
                          </div>

                          <div>
                            <label className="flex items-center space-x-2.5 text-xs font-bold text-slate-600 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={paymentConfig.enableSaferFoodCoupons ?? true}
                                onChange={(e) => setPaymentConfig({ ...paymentConfig, enableSaferFoodCoupons: e.target.checked })}
                                className="h-4 w-4 text-primary rounded border-slate-300 focus:ring-primary"
                              />
                              <span>Enable Safer Food (Non-Cancer) Coupon Section</span>
                            </label>
                            <p className="text-[10px] text-slate-400 font-semibold mt-1">If unchecked, the promo code section in shop basket is hidden.</p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-3 border-t border-slate-100">
                          <div>
                            <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Subscription GST (%)</label>
                            <input
                              type="number"
                              min="0"
                              max="100"
                              required
                              value={paymentConfig.gstPercentage !== undefined ? paymentConfig.gstPercentage : 18}
                              onChange={(e) => setPaymentConfig({ ...paymentConfig, gstPercentage: parseInt(e.target.value) || 0 })}
                        readOnly={!canManageSensitive}
                        title={!canManageSensitive ? 'Only Admins can change prices and fees' : undefined}
                              placeholder="18"
                              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold bg-white"
                            />
                            <p className="text-[10px] text-slate-400 font-semibold mt-1">GST percentage rate applied to subscriptions (e.g., 0, 5, 12, 18).</p>
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Subscription GST Mode</label>
                            <div className="mt-1.5 p-2 bg-slate-50 border border-slate-200 rounded-xl">
                              <label className="flex items-center space-x-2 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={paymentConfig.subscriptionGstInclusive ?? true}
                                  onChange={(e) => setPaymentConfig({ ...paymentConfig, subscriptionGstInclusive: e.target.checked })}
                                  className="h-4 w-4 text-primary rounded border-slate-300 focus:ring-primary"
                                />
                                <span className="text-xs font-bold text-slate-800">GST Included in Plan Price</span>
                              </label>
                            </div>
                            <p className="text-[10px] text-slate-500 font-semibold mt-1">
                              {(paymentConfig.subscriptionGstInclusive ?? true)
                                ? 'Inclusive: Customer pays exactly ₹1000 (tax is factored inside).'
                                : 'Exclusive: Tax is added on top of ₹1000 at checkout.'}
                            </p>
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Ask Mito 48h Fee (₹)</label>
                            <input
                              type="number"
                              min="0"
                              required
                              value={paymentConfig.askMitoQuestionFee !== undefined ? paymentConfig.askMitoQuestionFee : 100}
                              onChange={(e) => setPaymentConfig({ ...paymentConfig, askMitoQuestionFee: parseFloat(e.target.value) || 0 })}
                              placeholder="100"
                              readOnly={!canManageSensitive}
                              title={!canManageSensitive ? 'Only Admins can change the Ask Mito fee' : undefined}
                              className={`w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold ${!canManageSensitive ? 'bg-slate-50 text-slate-500 cursor-not-allowed' : 'bg-white'}`}
                            />
                            <p className="text-[10px] text-slate-400 font-semibold mt-1">Fee per question (Default ₹100).</p>
                          </div>
                        </div>

                        {paymentConfig.enablePayments && (
                          <div className="grid grid-cols-2 gap-4 pt-3 border-t border-slate-100">
                            <div>
                              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Razorpay Key ID</label>
                              <input
                                type="text"
                                required={canManageSensitive}
                                readOnly={!canManageSensitive}
                                value={paymentConfig.razorpayKeyId || ''}
                                onChange={(e) => setPaymentConfig({ ...paymentConfig, razorpayKeyId: e.target.value })}
                                placeholder="rzp_test_..."
                                className={`w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold ${!canManageSensitive ? 'bg-slate-50 text-slate-500 cursor-not-allowed' : ''}`}
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Razorpay Key Secret</label>
                              <input
                                type="password"
                                autoComplete="new-password"
                                // A secret is already stored (API returns it masked): blank = keep it
                                required={canManageSensitive && !paymentConfig.hasRazorpayKeySecret && !isMaskedSecret(paymentConfig.razorpayKeySecret)}
                                readOnly={!canManageSensitive}
                                value={isMaskedSecret(paymentConfig.razorpayKeySecret) ? '' : (paymentConfig.razorpayKeySecret || '')}
                                onChange={(e) => setPaymentConfig({ ...paymentConfig, razorpayKeySecret: e.target.value })}
                                placeholder={
                                  paymentConfig.hasRazorpayKeySecret || isMaskedSecret(paymentConfig.razorpayKeySecret)
                                    ? `Saved (${isMaskedSecret(paymentConfig.razorpayKeySecret) ? paymentConfig.razorpayKeySecret : '••••'}) - leave blank to keep`
                                    : 'Enter Razorpay key secret'
                                }
                                className={`w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold ${!canManageSensitive ? 'bg-slate-50 text-slate-500 cursor-not-allowed' : ''}`}
                              />
                              {!canManageSensitive && (
                                <p className="text-[11px] text-slate-500 font-semibold mt-1">Razorpay settings can only be changed by an Admin.</p>
                              )}
                            </div>
                          </div>
                        )}

                        <div className="flex justify-end">
                          <button
                            type="submit"
                            className="bg-primary hover:bg-primary-dark text-white font-bold py-2 px-5 rounded-xl text-xs shadow-soft transition-all"
                          >
                            Save Integration Settings
                          </button>
                        </div>
                      </form>
                    </div>
                  )}

                  {/* Aggregates Dashboard widgets */}
                  {paymentStats && (
                    <div className="space-y-6">
                      <div className="grid grid-cols-4 gap-6">
                        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-soft flex items-center space-x-4">
                          <div className="p-3 bg-blue-50 text-primary rounded-xl">
                            <DollarSign className="h-6 w-6" />
                          </div>
                          <div>
                            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Total Revenue</span>
                            <span className="text-2xl font-extrabold text-slate-800">₹{Number(paymentStats.totalRevenue || 0).toFixed(2)}</span>
                          </div>
                        </div>

                        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-soft flex items-center space-x-4">
                          <div className="p-3 bg-teal-50 text-secondary rounded-xl">
                            <Users className="h-6 w-6" />
                          </div>
                          <div>
                            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Active Subscribers</span>
                            <span className="text-2xl font-extrabold text-slate-800">{paymentStats.activeSubscribers}</span>
                          </div>
                        </div>

                        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-soft flex items-center space-x-4">
                          <div className="p-3 bg-orange-50 text-warning rounded-xl">
                            <Percent className="h-6 w-6" />
                          </div>
                          <div>
                            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Monthly Revenue</span>
                            <span className="text-2xl font-extrabold text-slate-800">₹{Number(paymentStats.monthlyRevenue || 0).toFixed(2)}</span>
                          </div>
                        </div>

                        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-soft flex items-center space-x-4">
                          <div className="p-3 bg-purple-50 text-purple-600 rounded-xl">
                            <Award className="h-6 w-6" />
                          </div>
                          <div>
                            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Today's Sales</span>
                            <span className="text-2xl font-extrabold text-slate-800">₹{Number(paymentStats.todayRevenue || 0).toFixed(2)}</span>
                          </div>
                        </div>
                      </div>

                      {/* Graphs for analytics */}
                      <div className="grid grid-cols-2 gap-6">
                        {/* Revenue Trend line */}
                        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-soft">
                          <h3 className="text-sm font-bold text-slate-600 uppercase tracking-wider mb-4">6-Month Revenue Trend (INR)</h3>
                          <div className="h-64">
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart data={paymentStats.revenueTrend}>
                                <XAxis dataKey="month" tick={{ fontSize: 11, fontWeight: 'semibold' }} axisLine={false} tickLine={false} />
                                <YAxis tick={{ fontSize: 11, fontWeight: 'semibold' }} axisLine={false} tickLine={false} />
                                <Tooltip />
                                <Bar dataKey="revenue" fill="#3B82F6" radius={[6, 6, 0, 0]} />
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        </div>

                        {/* Plan share distributions */}
                        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-soft">
                          <h3 className="text-sm font-bold text-slate-600 uppercase tracking-wider mb-4">Plan Share Distribution</h3>
                          <div className="h-64 flex justify-center items-center">
                            <ResponsiveContainer width="100%" height="100%">
                              <PieChart>
                                <Pie
                                  data={paymentStats.planWiseRevenue}
                                  dataKey="value"
                                  nameKey="name"
                                  cx="50%"
                                  cy="50%"
                                  outerRadius={80}
                                  label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                                >
                                  {paymentStats.planWiseRevenue.map((_: any, index: number) => (
                                    <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                                  ))}
                                </Pie>
                                <Tooltip />
                              </PieChart>
                            </ResponsiveContainer>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: GENERAL APP CONFIG (Glucose Limits & Alerts) */}
              {paymentTab === 'common' && (
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-soft animate-fadeIn">
                  <h3 className="text-sm font-bold text-slate-600 uppercase tracking-wider mb-4 flex items-center space-x-1.5">
                    <Activity className="h-4 w-4 text-primary" />
                    <span>General App Configuration Settings</span>
                  </h3>
                  {paymentConfig ? (
                    <form onSubmit={handleConfigSubmit} className="space-y-4">
                      <div className="grid grid-cols-3 gap-6">
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Safe Glucose Limit (mg/dL)</label>
                          <input
                            type="number"
                            min="50"
                            max="200"
                            required
                            value={paymentConfig.safeGlucoseThreshold !== undefined ? paymentConfig.safeGlucoseThreshold : 90}
                            onChange={(e) => setPaymentConfig({ ...paymentConfig, safeGlucoseThreshold: parseInt(e.target.value) || 0 })}
                            placeholder="90"
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold bg-white"
                          />
                          <p className="text-[10px] text-slate-400 font-semibold mt-1">Blood sugar levels at or below this are marked as Safe.</p>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Moderate Glucose Limit (mg/dL)</label>
                          <input
                            type="number"
                            min="50"
                            max="300"
                            required
                            value={paymentConfig.moderateGlucoseThreshold !== undefined ? paymentConfig.moderateGlucoseThreshold : 110}
                            onChange={(e) => setPaymentConfig({ ...paymentConfig, moderateGlucoseThreshold: parseInt(e.target.value) || 0 })}
                            placeholder="110"
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold bg-white"
                          />
                          <p className="text-[10px] text-slate-400 font-semibold mt-1">Levels above this are Avoid; levels in between are Moderate.</p>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Alert Min Interval (hours)</label>
                          <input
                            type="number"
                            min="1"
                            max="24"
                            required
                            value={paymentConfig.glucoseAlertMinIntervalHours !== undefined ? paymentConfig.glucoseAlertMinIntervalHours : 2}
                            onChange={(e) => setPaymentConfig({ ...paymentConfig, glucoseAlertMinIntervalHours: parseInt(e.target.value) || 2 })}
                            placeholder="2"
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold bg-white"
                          />
                          <p className="text-[10px] text-slate-400 font-semibold mt-1">Prevents alert emails from spamming; consecutive alerts wait at least this long.</p>
                        </div>
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={savingPaymentConfig}
                          className="bg-primary hover:bg-primary-dark text-white font-bold py-2 px-5 rounded-xl text-xs shadow-soft transition-all"
                        >
                          {savingPaymentConfig ? 'Saving Settings...' : 'Save Settings'}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <p className="text-xs font-bold text-slate-400">Loading configurations...</p>
                  )}
                </div>
              )}

              {/* TAB: APP BRANDING CONFIG */}
              {paymentTab === 'branding' && (
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-soft animate-fadeIn">
                  <h3 className="text-sm font-bold text-slate-600 uppercase tracking-wider mb-4 flex items-center space-x-1.5">
                    <Award className="h-4 w-4 text-primary" />
                    <span>App Branding Settings</span>
                  </h3>
                  {paymentConfig ? (
                    <form onSubmit={handleConfigSubmit} className="space-y-6">
                      <div className="grid grid-cols-2 gap-6">
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Application Name</label>
                          <input
                            type="text"
                            required
                            value={paymentConfig.appName !== undefined ? paymentConfig.appName : 'Mito_Reboot'}
                            onChange={(e) => setPaymentConfig({ ...paymentConfig, appName: e.target.value })}
                            placeholder="Mito_Reboot"
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold bg-white"
                          />
                          <p className="text-[10px] text-slate-400 font-semibold mt-1">Displayed in headers, sidebars, emails, and notifications. Fallback is Mito_Reboot.</p>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Application Tagline</label>
                          <input
                            type="text"
                            required
                            value={paymentConfig.appTagline !== undefined ? paymentConfig.appTagline : 'Preventive Lifestyle App'}
                            onChange={(e) => setPaymentConfig({ ...paymentConfig, appTagline: e.target.value })}
                            placeholder="Preventive Lifestyle App"
                            className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold bg-white"
                          />
                          <p className="text-[10px] text-slate-400 font-semibold mt-1">Displayed in user app, website pages, and footer areas.</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-6 pt-4 border-t border-slate-100">
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">App Logo URL</label>
                          <div className="flex space-x-3">
                            <input
                              type="text"
                              value={paymentConfig.appLogoUrl || ''}
                              onChange={(e) => setPaymentConfig({ ...paymentConfig, appLogoUrl: e.target.value })}
                              placeholder="https://example.com/logo.png"
                              className="flex-1 px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold bg-white"
                            />
                            <div className="relative">
                              <input
                                type="file"
                                accept="image/*"
                                id="logo-upload-input"
                                onChange={handleLogoUpload}
                                className="hidden"
                              />
                              <label
                                htmlFor="logo-upload-input"
                                className="cursor-pointer bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2 px-4 rounded-xl text-xs border border-slate-200 shadow-soft transition-all inline-block"
                              >
                                {uploadingLogo ? 'Uploading...' : 'Upload Image'}
                              </label>
                            </div>
                          </div>
                          <p className="text-[10px] text-slate-400 font-semibold mt-1">Enter a direct image link or upload a logo file. Leave blank to default to the red heart icon.</p>
                        </div>
                      </div>

                      {paymentConfig.appLogoUrl && (
                        <div className="pt-2">
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Logo Preview</label>
                          <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 inline-block">
                            <img src={paymentConfig.appLogoUrl} alt="App Logo Preview" className="h-12 w-auto object-contain rounded-md" />
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-1 gap-6 pt-4 border-t border-slate-100">
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Cancer Treatment Disclaimer</label>
                          <div className="bg-white [&_.ql-container]:rounded-b-2xl [&_.ql-toolbar]:rounded-t-2xl [&_.ql-editor]:min-h-[150px]">
                            <ReactQuill
                              theme="snow"
                              value={paymentConfig.cancerTreatmentDisclaimer !== undefined ? paymentConfig.cancerTreatmentDisclaimer : ''}
                              onChange={(val) => setPaymentConfig({ ...paymentConfig, cancerTreatmentDisclaimer: val })}
                              placeholder="Enter Cancer Treatment Disclaimer..."
                            />
                          </div>
                          <p className="text-[10px] text-slate-400 font-semibold mt-1.5">This disclaimer popup is shown to users during registration if they select "CANCER TREATMENT".</p>
                        </div>

                        <div className="pt-4 border-t border-slate-100/50">
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Cancer Secondary Prevention Disclaimer</label>
                          <div className="bg-white [&_.ql-container]:rounded-b-2xl [&_.ql-toolbar]:rounded-t-2xl [&_.ql-editor]:min-h-[150px]">
                            <ReactQuill
                              theme="snow"
                              value={paymentConfig.cancerSecondaryDisclaimer !== undefined ? paymentConfig.cancerSecondaryDisclaimer : ''}
                              onChange={(val) => setPaymentConfig({ ...paymentConfig, cancerSecondaryDisclaimer: val })}
                              placeholder="Enter Cancer Secondary Prevention Disclaimer..."
                            />
                          </div>
                          <p className="text-[10px] text-slate-400 font-semibold mt-1.5">This disclaimer popup is shown to users during registration if they select "CANCER SECONDARY PREVENTION".</p>
                        </div>

                        <div className="pt-4 border-t border-slate-100/50">
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Cancer Prevention / General Public Disclaimer</label>
                          <div className="bg-white [&_.ql-container]:rounded-b-2xl [&_.ql-toolbar]:rounded-t-2xl [&_.ql-editor]:min-h-[150px]">
                            <ReactQuill
                              theme="snow"
                              value={paymentConfig.cancerPreventionDisclaimer !== undefined ? paymentConfig.cancerPreventionDisclaimer : ''}
                              onChange={(val) => setPaymentConfig({ ...paymentConfig, cancerPreventionDisclaimer: val })}
                              placeholder="Enter General Public Disclaimer..."
                            />
                          </div>
                          <p className="text-[10px] text-slate-400 font-semibold mt-1.5">This disclaimer popup is shown to users during registration if they select "CANCER PREVENTION [NO HISTORY OF CANCER]".</p>
                        </div>

                        <div className="pt-4 border-t border-slate-100/50">
                          <div className="flex items-center justify-between mb-2">
                            <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">A Note from the Founder (Founder's Vision)</label>
                            <span className="text-[10px] font-bold text-rose-600 bg-rose-50 border border-rose-200/60 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                              <span>👑 App & Web Founder Note</span>
                            </span>
                          </div>
                          <div className="bg-white [&_.ql-container]:rounded-b-2xl [&_.ql-toolbar]:rounded-t-2xl [&_.ql-editor]:min-h-[220px]">
                            <ReactQuill
                              theme="snow"
                              value={paymentConfig.founderNote !== undefined ? paymentConfig.founderNote : ''}
                              onChange={(val) => setPaymentConfig({ ...paymentConfig, founderNote: val })}
                              placeholder="Enter Note from the Founder..."
                            />
                          </div>
                          <p className="text-[10px] text-slate-400 font-semibold mt-1.5">
                            Displayed under Help & Support → Founder Note and Profile in the mobile app, and on the public website.
                          </p>
                        </div>
                      </div>

                      <div className="flex justify-end pt-4 border-t border-slate-100">
                        <button
                          type="submit"
                          disabled={savingPaymentConfig}
                          className="bg-primary hover:bg-primary-dark text-white font-bold py-2 px-5 rounded-xl text-xs shadow-soft transition-all"
                        >
                          {savingPaymentConfig ? 'Saving Settings...' : 'Save Settings'}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <p className="text-xs font-bold text-slate-400">Loading configurations...</p>
                  )}
                </div>
              )}

              {/* TAB 3: TRANSACTIONS DIRECTORY & MANUAL OVERRIDES */}
              {paymentTab === 'transactions' && (
                <div className="space-y-4 animate-fadeIn">
                  <div className="flex justify-between items-center">
                    <h3 className="text-sm font-bold text-slate-600 uppercase tracking-wider">Transaction Records & Manual Controls</h3>
                    <div className="relative w-64">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                        <Search className="h-4 w-4" />
                      </span>
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search order or email..."
                        className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary text-sm bg-white"
                      />
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 shadow-soft overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200">
                      <thead className="bg-slate-50 text-slate-400 text-xs font-bold uppercase tracking-wider text-left">
                        <tr>
                          <th className="px-6 py-4">User</th>
                          <th className="px-6 py-4">Plan & Cycle</th>
                          <th className="px-6 py-4">Amount</th>
                          <th className="px-6 py-4">Date</th>
                          <th className="px-6 py-4">Gateway Info</th>
                          <th className="px-6 py-4">Status</th>
                          <th className="px-6 py-4 text-center">Manage</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm font-semibold text-slate-700">
                        {transactions.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="text-center py-8 text-slate-400">No payment transaction logs matching criteria.</td>
                          </tr>
                        ) : (
                          transactions.map((tx) => (
                            <tr key={tx._id} className="hover:bg-slate-50/50">
                              <td className="px-6 py-4">
                                <span className="text-slate-800 font-bold block">{tx.userId?.name || 'Mito_Reboot Patient'}</span>
                                <span className="text-[10px] text-slate-400 block">{tx.userId?.email || '--'}</span>
                              </td>
                              <td className="px-6 py-4">
                                <span className="text-slate-800 uppercase font-bold block">{tx.planId?.name || '--'}</span>
                                <span className="text-[10px] text-slate-400 capitalize block">{tx.billingCycle || 'monthly'}</span>
                              </td>
                              <td className="px-6 py-4 text-slate-800 font-extrabold">₹{tx.amount}</td>
                              <td className="px-6 py-4 text-xs font-medium text-slate-400">
                                {new Date(tx.createdAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                              </td>
                              <td className="px-6 py-4">
                                <span className="text-xs text-slate-500 font-semibold block">Order: {tx.gatewayOrderId || '--'}</span>
                                <span className="text-[9px] text-slate-400 font-semibold block">Pay ID: {tx.gatewayPaymentId || '--'}</span>
                              </td>
                              <td className="px-6 py-4">
                                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${tx.status === 'success' ? 'bg-green-50 text-success border-green-100' :
                                  tx.status === 'pending' ? 'bg-amber-50 text-amber-600 border-amber-100' :
                                    tx.status === 'refunded' ? 'bg-purple-50 text-purple-600 border-purple-100' :
                                      'bg-red-50 text-danger border-red-100'
                                  }`}>
                                  {tx.status}
                                </span>
                              </td>
                              <td className="px-6 py-4 text-center">
                                <div className="flex justify-center space-x-2">
                                  {tx.status === 'success' && canManageSensitive && (
                                    <button
                                      onClick={() => {
                                        setSelectedTx(tx);
                                        setRefundAmount(tx.amount.toString());
                                      }}
                                      className="px-2 py-1 bg-purple-50 hover:bg-purple-100 border border-purple-100 rounded-lg text-xs font-bold text-purple-700 transition-all"
                                    >
                                      Refund
                                    </button>
                                  )}
                                  {tx.subscriptionId && canManageSensitive && (
                                    <>
                                      <button
                                        onClick={() => {
                                          setSelectedSubId(tx.subscriptionId);
                                          setOverrideForm({
                                            action: 'extend',
                                            days: 30,
                                            planId: plans[0]?._id || '',
                                            billingCycle: 'monthly'
                                          });
                                          setShowOverrideModal(true);
                                        }}
                                        className="px-2 py-1 bg-blue-50 hover:bg-blue-100 border border-blue-100 rounded-lg text-xs font-bold text-primary transition-all"
                                      >
                                        Override
                                      </button>
                                      <button
                                        onClick={async () => {
                                          if (confirm('Are you sure you want to cancel and force-expire this user subscription immediately?')) {
                                            try {
                                              const response = await fetch(`${apiUrl}/admin/payments/subscriptions/${tx.subscriptionId}/cancel`, {
                                                method: 'POST',
                                                headers: {
                                                  'Content-Type': 'application/json',
                                                  'Authorization': `Bearer ${token}`
                                                }
                                              });
                                              const data = await response.json();
                                              if (response.ok) {
                                                alert('Subscription cancelled successfully.');
                                                fetchTransactions(txPagination.page);
                                                fetchPaymentStats();
                                              } else {
                                                alert(data.message || 'Failed to cancel subscription.');
                                              }
                                            } catch (err) {
                                              console.error(err);
                                              alert('Error cancelling subscription.');
                                            }
                                          }
                                        }}
                                        className="px-2 py-1 bg-red-50 hover:bg-red-100 border border-red-100 rounded-lg text-xs font-bold text-danger transition-all"
                                      >
                                        Cancel Sub
                                      </button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Tx Pagination */}
                  {txPagination.pages > 1 && (
                    <div className="flex justify-between items-center pt-2">
                      <span className="text-xs font-bold text-slate-400">Total: {txPagination.total} payments</span>
                      <div className="flex space-x-2">
                        <button
                          disabled={txPagination.page === 1}
                          onClick={() => fetchTransactions(txPagination.page - 1)}
                          className="px-3 py-1 bg-white border border-slate-200 rounded-lg text-xs font-bold disabled:opacity-50"
                        >
                          Prev
                        </button>
                        <span className="text-xs font-bold text-slate-600 px-3 py-1">
                          Page {txPagination.page} of {txPagination.pages}
                        </span>
                        <button
                          disabled={txPagination.page === txPagination.pages}
                          onClick={() => fetchTransactions(txPagination.page + 1)}
                          className="px-3 py-1 bg-white border border-slate-200 rounded-lg text-xs font-bold disabled:opacity-50"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}


          {/* MODAL 2: TRANSACTION REFUND DIALOG */}
          {selectedTx && (
            <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <div className="bg-white rounded-3xl p-6 border border-slate-100 w-full max-w-sm shadow-2xl">
                <div className="flex justify-between items-center pb-3 border-b border-slate-100 mb-4">
                  <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                    Refund Payment Order
                  </h3>
                  <button
                    onClick={() => setSelectedTx(null)}
                    className="text-slate-400 hover:text-slate-600 text-xs font-bold"
                  >
                    Cancel
                  </button>
                </div>

                <div className="mb-4 bg-slate-50 p-4 rounded-2xl border border-slate-100 text-xs font-semibold text-slate-600 space-y-2">
                  <div className="flex justify-between">
                    <span>Transaction ID:</span>
                    <span className="text-slate-800 font-bold">{selectedTx.gatewayOrderId}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Original Amount:</span>
                    <span className="text-slate-800 font-bold">₹{selectedTx.amount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Billing Name:</span>
                    <span className="text-slate-800 font-bold">{selectedTx.userId?.name || 'Mito_Reboot User'}</span>
                  </div>
                </div>

                <form onSubmit={handleRefundSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Refund Amount (INR)</label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={selectedTx.amount}
                      value={refundAmount}
                      onChange={(e) => setRefundAmount(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none"
                    />
                    <p className="text-[10px] text-slate-400 font-semibold mt-1">
                      Defaults to maximum amount: ₹{selectedTx.amount}. Will trigger automatic API SDK refunds if active.
                    </p>
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 px-4 rounded-xl text-xs shadow-soft transition-all"
                  >
                    Process Cryptographic Refund
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* MODAL 3: MANUAL SUBSCRIPTION OVERRIDE DIALOG */}
          {showOverrideModal && (
            <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <div className="bg-white rounded-3xl p-6 border border-slate-100 w-full max-w-sm shadow-2xl">
                <div className="flex justify-between items-center pb-3 border-b border-slate-100 mb-4">
                  <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                    Manual Subscription Override
                  </h3>
                  <button
                    onClick={() => setShowOverrideModal(false)}
                    className="text-slate-400 hover:text-slate-600 text-xs font-bold"
                  >
                    Cancel
                  </button>
                </div>

                <form onSubmit={handleOverrideSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Select Action</label>
                    <select
                      value={overrideForm.action}
                      onChange={(e) => setOverrideForm({ ...overrideForm, action: e.target.value as any })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none"
                    >
                      <option value="extend">Extend Subscription Expiry Date</option>
                      <option value="change-plan">Upgrade / Downgrade Plan Tier</option>
                      <option value="cancel">Force Expire / Cancel Plan</option>
                    </select>
                  </div>

                  {overrideForm.action === 'extend' && (
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Extend Period by (Days)</label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={overrideForm.days}
                        onChange={(e) => setOverrideForm({ ...overrideForm, days: parseInt(e.target.value, 10) })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none"
                      />
                    </div>
                  )}

                  {overrideForm.action === 'change-plan' && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Select Target Plan</label>
                        <select
                          value={overrideForm.planId}
                          onChange={(e) => setOverrideForm({ ...overrideForm, planId: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none"
                        >
                          {plans.map((p) => (
                            <option key={p._id} value={p._id}>{p.name} ({p.code})</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Billing Cycle</label>
                        <select
                          value={overrideForm.billingCycle}
                          onChange={(e) => setOverrideForm({ ...overrideForm, billingCycle: e.target.value as any })}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-[11px] font-semibold focus:outline-none"
                        >
                          <option value="monthly">Monthly Cycle (30 days)</option>
                          <option value="yearly">Yearly Cycle (365 days)</option>
                        </select>
                      </div>
                    </div>
                  )}

                  {overrideForm.action === 'cancel' && (
                    <div className="p-3 bg-red-50 border border-red-100 rounded-2xl flex items-start space-x-2 text-[10px] font-bold text-danger">
                      <ShieldAlert className="h-4 w-4 shrink-0 text-danger mt-0.5" />
                      <span>Warning: Forcefully expiring a user subscription cuts off premium feature access immediately. An FCM notification will be sent.</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full bg-primary hover:bg-primary-dark text-white font-bold py-3 px-4 rounded-xl text-xs shadow-soft transition-all"
                  >
                    Apply Subscription Override
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* MODAL 5: USER ACTIVITY DETAILS DIALOG */}
          {showUserModal && (
            <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <div className="bg-white rounded-3xl p-6 border border-slate-200 w-full max-w-4xl shadow-2xl flex flex-col max-h-[90vh]">
                <div className="flex justify-between items-center pb-3 border-b border-slate-100 mb-4 shrink-0">
                  <div>
                    <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                      Patient Details & Activity Log
                    </h3>
                    {selectedUserActivity?.user && (
                      <p className="text-[11px] text-slate-400 font-semibold mt-0.5">{selectedUserActivity.user.name} ({selectedUserActivity.user.email})</p>
                    )}
                  </div>
                  <button
                    onClick={() => setShowUserModal(false)}
                    className="text-slate-400 hover:text-slate-600 text-xs font-bold"
                  >
                    Close
                  </button>
                </div>

                {!selectedUserActivity ? (
                  <div className="flex-1 flex flex-col items-center justify-center py-12 text-slate-400">
                    <Loader2 className="h-8 w-8 animate-spin mb-2 text-primary" />
                    <span className="font-semibold text-xs">Loading patient history...</span>
                  </div>
                ) : (
                  <>
                    {/* Tab Navigation */}
                    <div className="flex border-b border-slate-100 mb-4 shrink-0 overflow-x-auto no-scrollbar">
                      {(['overview', 'food', 'glucose', 'reports', 'coaching', 'notify'] as const).map((tab) => (
                        <button
                          key={tab}
                          onClick={() => setUserModalTab(tab)}
                          className={`px-4 py-2 text-xs font-extrabold uppercase border-b-2 transition-all -mb-[2px] whitespace-nowrap ${userModalTab === tab
                            ? 'border-primary text-primary'
                            : 'border-transparent text-slate-400 hover:text-slate-600'
                            }`}
                        >
                          {tab === 'notify' ? 'Send Alert' : tab}
                        </button>
                      ))}
                    </div>

                    {/* Scrollable Content Container */}
                    <div className="flex-1 overflow-y-auto pr-1 text-xs text-slate-700 font-semibold space-y-4">
                      {/* TAB 1: OVERVIEW */}
                      {userModalTab === 'overview' && (
                        <div className="space-y-4">
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
                              <span className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Age</span>
                              <span className="text-slate-800 font-bold">{selectedUserActivity.user.age ?? '--'} yrs</span>
                            </div>
                            <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
                              <span className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Gender</span>
                              <span className="text-slate-800 font-bold capitalize">{selectedUserActivity.user.gender ?? '--'}</span>
                            </div>
                            <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
                              <span className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Height / Weight</span>
                              <span className="text-slate-800 font-bold">
                                {selectedUserActivity.user.height ? `${selectedUserActivity.user.height} cm` : '--'} / {selectedUserActivity.user.weight ? `${selectedUserActivity.user.weight} kg` : '--'}
                              </span>
                            </div>
                            <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
                              <span className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Activity Level</span>
                              <span className="text-slate-800 font-bold capitalize">{selectedUserActivity.user.activityLevel?.replace('-', ' ') ?? '--'}</span>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 col-span-1">
                              <span className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Target Calories</span>
                              <span className="text-slate-800 font-extrabold text-sm">{selectedUserActivity.user.dailyCalorieTarget ? `${selectedUserActivity.user.dailyCalorieTarget} kcal` : '--'}</span>
                            </div>
                            <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 col-span-1">
                              <span className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Diabetes Goal</span>
                              <span className="text-slate-800 font-bold capitalize">{selectedUserActivity.user.goal?.replace('-', ' ') ?? '--'}</span>
                            </div>
                            <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 col-span-1">
                              <span className="block text-[10px] uppercase font-bold text-slate-400 mb-1">TDEE / BMR</span>
                              <span className="text-slate-800 font-bold">
                                {selectedUserActivity.user.tdee ? `${Math.round(selectedUserActivity.user.tdee)} kcal` : '--'} / {selectedUserActivity.user.bmr ? `${Math.round(selectedUserActivity.user.bmr)} kcal` : '--'}
                              </span>
                            </div>
                          </div>

                          <div className="bg-blue-50/30 border border-blue-100/50 p-4 rounded-3xl space-y-2">
                            <h4 className="text-[10px] font-bold text-primary uppercase tracking-wider">Activity Summary</h4>
                            <ul className="space-y-1 text-slate-600 font-medium text-[11px]">
                              <li>• Total Meals Logged: <strong className="text-slate-800">{selectedUserActivity.foodLogs?.length ?? 0}</strong></li>
                              <li>• Glucose Readings: <strong className="text-slate-800">{selectedUserActivity.glucoseReadings?.length ?? 0}</strong></li>
                              <li>• CGM Reports Uploaded: <strong className="text-slate-800">{selectedUserActivity.cgmReports?.length ?? 0}</strong></li>
                            </ul>
                          </div>
                        </div>
                      )}

                      {/* TAB 2: FOOD LOGS */}
                      {userModalTab === 'food' && (
                        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
                          <table className="min-w-full divide-y divide-slate-100 text-[11px]">
                            <thead className="bg-slate-50 text-slate-400 uppercase font-bold text-left">
                              <tr>
                                <th className="px-4 py-3">Logged At</th>
                                <th className="px-4 py-3">Meal Name</th>
                                <th className="px-4 py-3">Category</th>
                                <th className="px-4 py-3">Meal Type</th>
                                <th className="px-4 py-3">Calories</th>
                                <th className="px-4 py-3">Macros (C/P/F)</th>
                                <th className="px-4 py-3">Spike Status</th>
                                <th className="px-4 py-3">User Feedback</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                              {!selectedUserActivity.foodLogs || selectedUserActivity.foodLogs.length === 0 ? (
                                <tr>
                                  <td colSpan={8} className="text-center py-6 text-slate-400">No meals logged yet.</td>
                                </tr>
                              ) : (
                                selectedUserActivity.foodLogs.map((log: any) => (
                                  <tr key={log._id}>
                                    <td className="px-4 py-3 text-slate-400 whitespace-nowrap">
                                      {new Date(log.loggedAt).toLocaleString()}
                                    </td>
                                    <td className="px-4 py-3 font-bold text-slate-800">{log.name}</td>
                                    <td className="px-4 py-3">{log.category}</td>
                                    <td className="px-4 py-3 capitalize">{log.mealType}</td>
                                    <td className="px-4 py-3 text-orange-600 font-bold">{log.calories} kcal</td>
                                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                                      {log.carbs}g / {log.protein}g / {log.fat}g
                                    </td>
                                    <td className="px-4 py-3">
                                      {log.glucoseAnalysis ? (
                                        <span className={`px-2 py-0.5 rounded font-bold uppercase text-[9px] ${log.glucoseAnalysis.status === 'Safe'
                                          ? 'bg-green-50 text-success border border-green-100'
                                          : log.glucoseAnalysis.status === 'Moderate'
                                            ? 'bg-orange-50 text-warning border border-orange-100'
                                            : 'bg-red-50 text-danger border border-red-100'
                                          }`}>
                                          {log.glucoseAnalysis.status} ({log.glucoseAnalysis.peakGlucose} mg/dL)
                                        </span>
                                      ) : (
                                        <span className="text-slate-400 text-[10px]">No reading overlap</span>
                                      )}
                                    </td>
                                    <td className="px-4 py-3">
                                      {log.feedback ? (
                                        <span className={`px-2 py-0.5 rounded font-bold uppercase text-[9px] ${log.feedback.isAccurate ? 'bg-green-50 text-success' : 'bg-red-50 text-danger'
                                          }`}>
                                          {log.feedback.isAccurate ? 'Accurate' : 'Inaccurate'}
                                        </span>
                                      ) : (
                                        <span className="text-slate-400 text-[10px]">-</span>
                                      )}
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {/* TAB 3: GLUCOSE READINGS */}
                      {userModalTab === 'glucose' && (
                        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
                          <table className="min-w-full divide-y divide-slate-100 text-[11px]">
                            <thead className="bg-slate-50 text-slate-400 uppercase font-bold text-left">
                              <tr>
                                <th className="px-4 py-3">Timestamp</th>
                                <th className="px-4 py-3">Glucose Level</th>
                                <th className="px-4 py-3">Source</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                              {!selectedUserActivity.glucoseReadings || selectedUserActivity.glucoseReadings.length === 0 ? (
                                <tr>
                                  <td colSpan={3} className="text-center py-6 text-slate-400">No glucose readings logged yet.</td>
                                </tr>
                              ) : (
                                selectedUserActivity.glucoseReadings.map((r: any) => (
                                  <tr key={r._id}>
                                    <td className="px-4 py-3 text-slate-400">
                                      {new Date(r.timestamp).toLocaleString()}
                                    </td>
                                    <td className="px-4 py-3 font-bold text-slate-800 text-sm">
                                      {r.value} mg/dL
                                    </td>
                                    <td className="px-4 py-3 text-slate-500">{r.source || 'Manual'}</td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {/* TAB 4: CGM REPORTS */}
                      {userModalTab === 'reports' && (
                        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
                          <table className="min-w-full divide-y divide-slate-100 text-[11px]">
                            <thead className="bg-slate-50 text-slate-400 uppercase font-bold text-left">
                              <tr>
                                <th className="px-4 py-3">Uploaded At</th>
                                <th className="px-4 py-3">Report File Name</th>
                                <th className="px-4 py-3">Data Records</th>
                                <th className="px-4 py-3">Analysis Range</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                              {!selectedUserActivity.cgmReports || selectedUserActivity.cgmReports.length === 0 ? (
                                <tr>
                                  <td colSpan={4} className="text-center py-6 text-slate-400">No reports uploaded yet.</td>
                                </tr>
                              ) : (
                                selectedUserActivity.cgmReports.map((rep: any) => (
                                  <tr key={rep._id}>
                                    <td className="px-4 py-3 text-slate-400">
                                      {new Date(rep.createdAt).toLocaleString()}
                                    </td>
                                    <td className="px-4 py-3 font-bold text-slate-800">{rep.fileName}</td>
                                    <td className="px-4 py-3 text-slate-500">{rep.recordCount ?? 0} rows</td>
                                    <td className="px-4 py-3 text-slate-600">
                                      {rep.startDate ? new Date(rep.startDate).toLocaleDateString() : '--'} to {rep.endDate ? new Date(rep.endDate).toLocaleDateString() : '--'}
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      )}
                      {/* TAB 5: COACHING */}
                      {userModalTab === 'coaching' && (
                        <div className="space-y-4">
                          {coachingSessions.length === 0 ? (
                            <div className="text-center py-8 text-slate-400 font-semibold text-xs border-2 border-dashed border-slate-100 rounded-2xl">
                              No AI coaching sessions triggered yet.
                            </div>
                          ) : (
                            coachingSessions.map((session: any) => (
                              <div key={session._id} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                                <div className="flex justify-between items-center mb-3 pb-3 border-b border-slate-100">
                                  <div>
                                    <span className="text-xs font-bold text-slate-800">
                                      Trigger: {session.foodName || session.foodLogId?.name || 'Unknown Food'}
                                    </span>
                                    <span className="ml-2 px-2 py-0.5 rounded text-[10px] font-bold bg-red-50 text-red-600">
                                      Spike: {session.peakGlucose} mg/dL
                                    </span>
                                  </div>
                                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${session.status === 'resolved' ? 'bg-green-50 text-success' : 'bg-amber-50 text-amber-600'
                                    }`}>
                                    {session.status}
                                  </span>
                                </div>
                                <div className="space-y-3">
                                  {session.messages.map((msg: any, i: number) => (
                                    <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                      <div className={`max-w-[85%] p-3 rounded-2xl text-[11px] font-medium ${msg.role === 'user'
                                        ? 'bg-primary text-white rounded-tr-sm'
                                        : 'bg-slate-50 text-slate-700 border border-slate-100 rounded-tl-sm'
                                        }`}>
                                        <span className="block text-[9px] font-bold uppercase mb-1 opacity-70">
                                          {msg.role === 'user' ? 'Patient' : 'AI Assistant'}
                                        </span>
                                        {msg.content}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      )}

                      {/* TAB 6: SEND ALERT */}
                      {userModalTab === 'notify' && (
                        <form onSubmit={handleSendUserDirectNotification} className="space-y-4 max-w-md">
                          <div className="bg-blue-50/30 border border-blue-100/50 p-3 rounded-2xl text-[10px] text-primary">
                            This alert will dispatch a real-time push notification directly to the user's mobile device via FCM to advise them on their food intake or glycemic spike management.
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Alert Title</label>
                            <input
                              type="text"
                              required
                              value={userModalNotify.title}
                              onChange={(e) => setUserModalNotify({ ...userModalNotify, title: e.target.value })}
                              placeholder="E.G. High Glucose Warning"
                              className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary font-bold text-xs"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Message Content</label>
                            <textarea
                              required
                              rows={3}
                              value={userModalNotify.body}
                              onChange={(e) => setUserModalNotify({ ...userModalNotify, body: e.target.value })}
                              placeholder="Enter the alert advice instructions..."
                              className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary font-semibold text-xs"
                            />
                          </div>

                          <button
                            type="submit"
                            className="bg-primary hover:bg-primary-dark text-white font-bold px-4 py-2.5 rounded-xl shadow-soft flex items-center space-x-1.5 transition-all text-xs"
                          >
                            <Send className="h-4 w-4" />
                            <span>Dispatch Alert FCM</span>
                          </button>
                        </form>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
          {/* VIEW 9: LEGAL DOCUMENTS */}
          {activeView === 'legal' && (
            <LegalDocumentsView variant="legal" apiUrl={apiUrl} token={token} admin={admin} />
          )}

          {/* VIEW: APP USER TERMS & CONDITIONS */}
          {activeView === 'app-user-terms' && (
            <LegalDocumentsView variant="app-user-terms" apiUrl={apiUrl} token={token} admin={admin} />
          )}

          {/* VIEW 9.5: FOUNDERS SECTION */}
          {activeView === 'founders' && (
            <FoundersView apiUrl={apiUrl} token={token} admin={admin} paymentConfig={paymentConfig} setPaymentConfig={setPaymentConfig} savingPaymentConfig={savingPaymentConfig} setSavingPaymentConfig={setSavingPaymentConfig} fetchPaymentConfig={fetchPaymentConfig} />
          )}

          {/* DAILY LOGGING WORKFLOWS TAB */}
          {activeView === 'daily-workflows' && (
            <AdminDailyLoggingWorkflows apiUrl={apiUrl} token={token} />
          )}

          {/* ASK MITO WORKFLOWS & Q&A TAB */}
          {activeView === 'ask-mito-workflows' && (
            <AdminAskMitoTopics apiUrl={apiUrl} token={token} />
          )}

          {/* AI COACH SETTINGS TAB */}
          {activeView === 'aicoach' && (
            <AiCoachSettingsView paymentConfig={paymentConfig} setPaymentConfig={setPaymentConfig} savingPaymentConfig={savingPaymentConfig} handleConfigSubmit={handleConfigSubmit} />
          )}

          {/* VIEW 10: PATIENT DETAILS & ACTIVITY LOG — DEDICATED FULL PAGE */}
          {activeView === 'patient-details' && (
            <div className="space-y-6">
              {/* Back + Header */}
              <div className="flex items-center space-x-4">
                <button
                  onClick={() => setActiveView('users')}
                  className="flex items-center space-x-2 text-xs font-bold text-slate-500 hover:text-primary bg-white border border-slate-200 px-3 py-2 rounded-xl shadow-sm transition-all hover:border-primary/30"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                  <span>Back to Users</span>
                </button>
                <div>
                  <h2 className="text-xl font-extrabold text-slate-800">Patient Details &amp; Activity Log</h2>
                  <p className="text-xs text-slate-400 font-semibold mt-0.5">Full clinical overview, glucose tracking, meal logs, and AI coaching history.</p>
                </div>
              </div>

              {!selectedUserActivity ? (
                <div className="flex flex-col items-center justify-center py-24">
                  <Loader2 className="h-10 w-10 animate-spin text-primary mb-3" />
                  <p className="text-slate-400 font-semibold text-sm">Loading patient data...</p>
                </div>
              ) : (
              <>
                  {/* HERO PATIENT CARD */}
                  <div className="relative overflow-hidden bg-gradient-to-br from-indigo-600 via-purple-600 to-primary rounded-3xl p-6 shadow-2xl text-white">
                    <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle at 80% 20%, white 0%, transparent 60%)' }} />
                    <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                      <div className="flex items-center space-x-4">
                        <div className="h-16 w-16 rounded-2xl bg-white/20 backdrop-blur-sm border border-white/30 flex items-center justify-center text-2xl font-black shadow-lg">
                          {(selectedUserActivity.user.name || 'U').charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h3 className="text-xl font-black">{selectedUserActivity.user.name || 'Unknown Patient'}</h3>
                          <p className="text-white/70 text-xs font-semibold">{selectedUserActivity.user.email}</p>
                          <div className="flex items-center space-x-2 mt-1.5">
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${selectedUserActivity.user.isDeleted ? 'bg-rose-500/40 text-rose-100 border border-rose-300/40' : selectedUserActivity.user.isBlocked ? 'bg-red-400/30 text-red-100' : 'bg-green-400/30 text-green-100'}`}>
                              {selectedUserActivity.user.isDeleted ? '🗑️ Deleted (30d Grace)' : selectedUserActivity.user.isBlocked ? '⛔ Blocked' : '✅ Active'}
                            </span>
                            {selectedUserActivity.user.isDeleted && selectedUserActivity.user.deletionScheduledFor && (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-500/30 text-rose-100">
                                {Math.max(0, Math.ceil((new Date(selectedUserActivity.user.deletionScheduledFor).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))}d left
                              </span>
                            )}
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-white/20 text-white">
                              ID: {selectedUserActivity.user._id?.slice(-8)}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        {[
                          { label: 'Age', value: selectedUserActivity.user.age ? `${selectedUserActivity.user.age} yrs` : '--' },
                          { label: 'Weight', value: selectedUserActivity.user.weight ? `${selectedUserActivity.user.weight} kg` : '--' },
                          { label: 'Height', value: selectedUserActivity.user.height ? `${selectedUserActivity.user.height} cm` : '--' },
                          { label: 'Goal', value: selectedUserActivity.user.goal?.replace('-', ' ') || '--' },
                        ].map((stat: any) => (
                          <div key={stat.label} className="bg-white/10 backdrop-blur-sm rounded-xl p-3 border border-white/20 text-center">
                            <span className="block text-[9px] font-bold uppercase text-white/60">{stat.label}</span>
                            <span className="block text-sm font-black text-white capitalize">{stat.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* STAT CARDS ROW */}
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                    {[
                      { label: 'Meals Logged', value: selectedUserActivity.foodLogs?.length ?? 0, icon: <Utensils className="h-4 w-4" />, gradient: 'from-orange-400 to-amber-500', text: 'text-amber-600', tab: 'food' },
                      { label: 'Habit Logs', value: selectedUserActivity.habitLogs?.length ?? 0, icon: <Activity className="h-4 w-4" />, gradient: 'from-emerald-400 to-teal-500', text: 'text-emerald-600', tab: 'habits' },
                      { label: 'Doctor Visits', value: selectedUserActivity.appointments?.length ?? 0, icon: <Stethoscope className="h-4 w-4" />, gradient: 'from-blue-400 to-indigo-500', text: 'text-blue-600', tab: 'appointments' },
                      { label: 'Store Orders', value: selectedUserActivity.shopOrders?.length ?? 0, icon: <ShoppingCart className="h-4 w-4" />, gradient: 'from-purple-400 to-violet-500', text: 'text-purple-600', tab: 'orders' },
                      { label: 'Glucose Readings', value: selectedUserActivity.glucoseReadings?.length ?? 0, icon: <BarChart3 className="h-4 w-4" />, gradient: 'from-cyan-400 to-sky-500', text: 'text-cyan-600', tab: 'glucose' },
                      { label: 'AI & Coaching', value: (selectedUserActivity.askMitoQueries?.length ?? 0) + coachingSessions.length, icon: <Bot className="h-4 w-4" />, gradient: 'from-pink-400 to-rose-500', text: 'text-rose-600', tab: 'coaching' },
                    ].map((card: any) => (
                      <button
                        key={card.label}
                        type="button"
                        onClick={() => setUserModalTab(card.tab)}
                        className="bg-white rounded-2xl border border-slate-100 p-3.5 shadow-sm flex items-center space-x-3 text-left hover:border-primary/40 hover:shadow-md transition-all cursor-pointer group"
                      >
                        <div className={`h-9 w-9 rounded-xl bg-gradient-to-br ${card.gradient} flex items-center justify-center text-white shadow-xs shrink-0 group-hover:scale-105 transition-transform`}>
                          {card.icon}
                        </div>
                        <div className="min-w-0">
                          <span className="block text-[9px] font-bold uppercase text-slate-400 truncate">{card.label}</span>
                          <span className={`block text-xl font-black ${card.text}`}>{card.value}</span>
                        </div>
                      </button>
                    ))}
                  </div>

                  {/* TABBED CONTENT CARD */}
                  <div className="bg-white rounded-3xl border border-slate-100 shadow-soft overflow-hidden">
                    {/* Tab Bar */}
                    <div className="flex border-b border-slate-100 overflow-x-auto no-scrollbar bg-slate-50/60">
                      {[
                        { key: 'feed', label: `⚡ Live Activity Feed (${selectedUserActivity.unifiedTimeline?.length ?? 0})` },
                        { key: 'overview', label: '📋 Health Profile' },
                        { key: 'habits', label: `🌿 Habits (${selectedUserActivity.habitLogs?.length ?? 0})` },
                        { key: 'food', label: `🍽 Food Logs (${selectedUserActivity.foodLogs?.length ?? 0})` },
                        { key: 'appointments', label: `🩺 Doctor Visits (${selectedUserActivity.appointments?.length ?? 0})` },
                        { key: 'orders', label: `🛍️ Store Orders (${selectedUserActivity.shopOrders?.length ?? 0})` },
                        { key: 'glucose', label: `📈 Glucose (${selectedUserActivity.glucoseReadings?.length ?? 0})` },
                        { key: 'reports', label: `📄 Reports (${(selectedUserActivity.cgmReports?.length ?? 0) + (selectedUserActivity.labBookings?.length ?? 0)})` },
                        { key: 'coaching', label: `🤖 AI Coaching (${coachingSessions.length})` },
                        { key: 'telemetry', label: `📱 Device & Logins (${selectedUserActivity.telemetrySessions?.length ?? 0})` },
                        { key: 'subscription', label: '💳 Subscription & Billing' },
                        { key: 'notify', label: '🔔 Send Push Alert' },
                      ].map((tab) => (
                        <button
                          key={tab.key}
                          onClick={() => setUserModalTab(tab.key as any)}
                          className={`px-4 py-3.5 text-[11px] font-bold whitespace-nowrap transition-all border-b-2 flex items-center gap-1.5 cursor-pointer ${userModalTab === tab.key
                            ? 'border-primary text-primary bg-primary/5 font-black'
                            : 'border-transparent text-slate-400 hover:text-slate-700 hover:bg-slate-100/60'
                            }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <div className="p-6">

                      {/* ⚡ TAB 1: LIVE UNIFIED ACTIVITY FEED */}
                      {userModalTab === 'feed' && (
                        <div className="space-y-5">
                          {/* Top Controls: Filter Pills & Search */}
                          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-50/80 p-3.5 rounded-2xl border border-slate-200/80">
                            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                              {[
                                { key: 'all', label: 'All Activities' },
                                { key: 'meal', label: '🍽️ Meals' },
                                { key: 'habit', label: '🌿 Habits' },
                                { key: 'appointment', label: '🩺 Doctor' },
                                { key: 'shop', label: '🛍️ Orders' },
                                { key: 'glucose', label: '📈 Glucose' },
                                { key: 'ai_chat', label: '🤖 AI Queries' },
                                { key: 'telemetry', label: '📱 Logins' },
                                { key: 'notification', label: '🔔 Alerts' },
                                { key: 'payment', label: '💳 Payments' },
                              ].map(f => (
                                <button
                                  key={f.key}
                                  type="button"
                                  onClick={() => setActivityCategoryFilter(f.key)}
                                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                                    activityCategoryFilter === f.key
                                      ? 'bg-primary text-white shadow-xs font-black'
                                      : 'bg-white hover:bg-slate-100 text-slate-600 border border-slate-200/80'
                                  }`}
                                >
                                  {f.label}
                                </button>
                              ))}
                            </div>

                            <div className="relative w-full md:w-64">
                              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 pointer-events-none">
                                <Search className="w-3.5 h-3.5" />
                              </span>
                              <input
                                type="text"
                                value={activityFilterSearch}
                                onChange={(e) => setActivityFilterSearch(e.target.value)}
                                placeholder="Search user activity logs..."
                                className="w-full pl-8 pr-7 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-1 focus:ring-primary"
                              />
                              {activityFilterSearch && (
                                <button
                                  type="button"
                                  onClick={() => setActivityFilterSearch('')}
                                  className="absolute right-2 top-2 text-slate-400 hover:text-slate-600"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Chronological Activity Feed Stream */}
                          {(() => {
                            const timeline = selectedUserActivity.unifiedTimeline || [];
                            const filtered = timeline.filter((item: any) => {
                              if (activityCategoryFilter !== 'all' && item.category !== activityCategoryFilter) return false;
                              if (activityFilterSearch) {
                                const term = activityFilterSearch.toLowerCase();
                                const matchTitle = (item.title || '').toLowerCase().includes(term);
                                const matchSub = (item.subtitle || '').toLowerCase().includes(term);
                                const matchBadge = (item.badge || '').toLowerCase().includes(term);
                                if (!matchTitle && !matchSub && !matchBadge) return false;
                              }
                              return true;
                            });

                            if (filtered.length === 0) {
                              return (
                                <div className="text-center py-16 bg-slate-50/50 rounded-2xl border-2 border-dashed border-slate-200/80">
                                  <Activity className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                                  <p className="text-sm font-bold text-slate-600">No activity events found.</p>
                                  <p className="text-xs text-slate-400 mt-1">
                                    {activityFilterSearch ? 'Try a different search term or clear the filter.' : 'This patient has not performed activities in this category yet.'}
                                  </p>
                                </div>
                              );
                            }

                            return (
                              <div className="space-y-3">
                                <div className="flex items-center justify-between text-[11px] text-slate-400 font-bold px-1">
                                  <span>Showing {filtered.length} of {timeline.length} total logged actions</span>
                                  <span>Chronological (Newest First)</span>
                                </div>

                                <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-white overflow-hidden shadow-2xs">
                                  {filtered.map((item: any, idx: number) => {
                                    const isExpanded = expandedLogId === String(item.id || idx);
                                    const eventDate = item.timestamp ? new Date(item.timestamp) : new Date();
                                    return (
                                      <div key={item.id ? `${item.id}-${idx}` : idx} className="p-4 hover:bg-slate-50/70 transition-colors">
                                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                                          <div className="flex items-start gap-3 min-w-0">
                                            <span className={`inline-flex items-center px-2.5 py-1 rounded-xl text-[11px] font-black border shrink-0 ${item.badgeColor || 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                                              {item.badge}
                                            </span>
                                            <div className="min-w-0">
                                              <h4 className="text-xs font-black text-slate-800 flex items-center gap-2 flex-wrap">
                                                <span>{item.title}</span>
                                              </h4>
                                              <p className="text-xs text-slate-600 font-medium mt-0.5 leading-relaxed break-words">
                                                {item.subtitle}
                                              </p>

                                              {/* Meal nutrition chips if applicable */}
                                              {item.category === 'meal' && item.data && (
                                                <div className="flex items-center gap-2 mt-2 flex-wrap">
                                                  {item.data.calories !== undefined && (
                                                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-lg bg-orange-50 text-orange-700 border border-orange-200/80">
                                                      🔥 {item.data.calories} kcal
                                                    </span>
                                                  )}
                                                  {item.data.protein !== undefined && (
                                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                                                      🥩 {item.data.protein}g protein
                                                    </span>
                                                  )}
                                                  {item.data.carbs !== undefined && (
                                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200/80">
                                                      🌾 {item.data.carbs}g carbs
                                                    </span>
                                                  )}
                                                  {item.data.imageUrl && (
                                                    <a
                                                      href={item.data.imageUrl}
                                                      target="_blank"
                                                      rel="noreferrer"
                                                      className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-slate-100 text-primary border border-slate-200 hover:underline flex items-center gap-1"
                                                    >
                                                      <Eye className="w-2.5 h-2.5" />
                                                      <span>View Photo</span>
                                                    </a>
                                                  )}
                                                </div>
                                              )}
                                            </div>
                                          </div>

                                          <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-1 shrink-0">
                                            <span className="text-[11px] font-mono font-bold text-slate-700">
                                              {eventDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                            </span>
                                            <span className="text-[10px] text-slate-400 font-mono">
                                              {eventDate.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                                            </span>
                                            <button
                                              type="button"
                                              onClick={() => setExpandedLogId(isExpanded ? null : String(item.id || idx))}
                                              className="text-[10px] text-primary hover:text-primary-dark font-bold underline mt-1 cursor-pointer"
                                            >
                                              {isExpanded ? 'Hide Details' : 'Inspect'}
                                            </button>
                                          </div>
                                        </div>

                                        {/* Detailed payload viewer */}
                                        {isExpanded && item.data && (
                                          <div className="mt-3 p-3 bg-slate-900 rounded-xl text-slate-200 font-mono text-[11px] overflow-x-auto shadow-inner">
                                            <pre>{JSON.stringify(item.data, null, 2)}</pre>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      )}

                      {/* OVERVIEW TAB */}
                      {userModalTab === 'overview' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div className="space-y-3">
                            <h4 className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">Health Profile</h4>
                            <div className="bg-slate-50/70 rounded-2xl p-4 space-y-0">
                              {[
                                { label: 'Gender', value: selectedUserActivity.user.gender || '--' },
                                { label: 'Activity Level', value: selectedUserActivity.user.activityLevel?.replace('-', ' ') || '--' },
                                { label: 'Daily Calorie Target', value: selectedUserActivity.user.dailyCalorieTarget ? `${selectedUserActivity.user.dailyCalorieTarget} kcal` : '--' },
                                { label: 'TDEE / BMR', value: `${selectedUserActivity.user.tdee ? Math.round(selectedUserActivity.user.tdee) + ' kcal' : '--'} / ${selectedUserActivity.user.bmr ? Math.round(selectedUserActivity.user.bmr) + ' kcal' : '--'}` },
                                { label: 'Health Goal', value: selectedUserActivity.user.goal?.replace('-', ' ') || '--' },
                              ].map((item: any) => (
                                <div key={item.label} className="flex justify-between items-center py-2.5 border-b border-slate-100 last:border-0">
                                  <span className="text-[11px] font-semibold text-slate-500 uppercase">{item.label}</span>
                                  <span className="text-xs font-bold text-slate-800 capitalize">{item.value}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                          <div className="space-y-3">
                            <h4 className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">Activity Summary</h4>
                            <div className="bg-slate-50/70 rounded-2xl p-4 space-y-0">
                              {[
                                { label: 'Total Meals Logged', value: `${selectedUserActivity.foodLogs?.length ?? 0} meals` },
                                { label: 'Glucose Readings', value: `${selectedUserActivity.glucoseReadings?.length ?? 0} readings` },
                                { label: 'CGM Reports Uploaded', value: `${selectedUserActivity.cgmReports?.length ?? 0} files` },
                                { label: 'AI Coaching Sessions', value: `${coachingSessions.length} sessions` },
                                { label: 'Active AI Sessions', value: `${coachingSessions.filter((s: any) => s.status === 'active').length} active` },
                              ].map((item: any) => (
                                <div key={item.label} className="flex justify-between items-center py-2.5 border-b border-slate-100 last:border-0">
                                  <span className="text-[11px] font-semibold text-slate-500 uppercase">{item.label}</span>
                                  <span className="text-xs font-black text-primary">{item.value}</span>
                                </div>
                              ))}
                            </div>
                            <div className="bg-gradient-to-r from-slate-800 to-slate-700 rounded-2xl p-4 text-white">
                              <p className="text-[10px] font-bold uppercase text-white/50 mb-1">Member Since</p>
                              <p className="text-sm font-black">{selectedUserActivity.user.createdAt ? new Date(selectedUserActivity.user.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' }) : '--'}</p>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* HABITS TAB */}
                      {userModalTab === 'habits' && (
                        <div className="space-y-3">
                          <h4 className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">Habit Logs ({selectedUserActivity.habitLogs?.length ?? 0})</h4>
                          {!selectedUserActivity.habitLogs || selectedUserActivity.habitLogs.length === 0 ? (
                            <div className="text-center py-12 text-slate-400 font-semibold text-xs border-2 border-dashed border-slate-100 rounded-2xl">No habits logged yet.</div>
                          ) : (
                            <div className="overflow-x-auto rounded-2xl border border-slate-100">
                              <table className="w-full text-xs">
                                <thead className="bg-slate-50">
                                  <tr>
                                    {['Habit', 'Value', 'Time'].map(h => (
                                      <th key={h} className="px-4 py-3 text-left font-extrabold text-slate-500 uppercase text-[10px]">{h}</th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                  {selectedUserActivity.habitLogs.slice(0, 100).map((log: any) => (
                                    <tr key={log._id} className="hover:bg-slate-50/60 transition-colors">
                                      <td className="px-4 py-3 font-bold text-slate-700 capitalize">{log.type}</td>
                                      <td className="px-4 py-3 text-slate-600 font-medium">
                                        {log.value ? (
                                          typeof log.value === 'object' ? (
                                            <div className="flex flex-col gap-0.5 text-[11px]">
                                              {Object.entries(log.value).map(([k, v]) => {
                                                if (k === 'happy') return <span key={k}><strong className="text-slate-400">Response:</strong> {v ? 'Yes / Good' : 'No'}</span>;
                                                if (k === 'joyActivity') return <span key={k}><strong className="text-slate-400">Activity:</strong> {String(v)}</span>;
                                                if (k === 'started' || k === 'ended') return <span key={k}><strong className="text-slate-400">{k === 'started' ? 'Start' : 'End'}:</strong> {new Date(String(v)).toLocaleString('en-IN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' })}</span>;
                                                if (k === 'count') return <span key={k}><strong className="text-slate-400">Count/Amount:</strong> {String(v)}</span>;
                                                if (k === 'hours') return <span key={k}><strong className="text-slate-400">Duration:</strong> {String(v)} hours</span>;
                                                if (k === 'emoji') return null;
                                                if (k === 'label') return <span key={k}><strong className="text-slate-400">Feeling:</strong> {log.value.emoji} {String(v)}</span>;
                                                if (k === 'faceId' && !log.value.label) return <span key={k}><strong className="text-slate-400">Face:</strong> {String(v)}</span>;
                                                if (k === 'faceId') return null;
                                                if (k === 'done') return null;
                                                return <span key={k}><strong className="text-slate-400 capitalize">{k}:</strong> {String(v)}</span>;
                                              })}
                                            </div>
                                          ) : String(log.value)
                                        ) : '--'}
                                      </td>
                                      <td className="px-4 py-3 text-slate-500 font-medium whitespace-nowrap">
                                        {log.timestamp ? new Date(log.timestamp).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '--'}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      )}

                      {/* FOOD LOGS TAB */}
                      {userModalTab === 'food' && (
                        <div className="space-y-3">
                          <h4 className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">Meal Logs ({selectedUserActivity.foodLogs?.length ?? 0})</h4>
                          {!selectedUserActivity.foodLogs || selectedUserActivity.foodLogs.length === 0 ? (
                            <div className="text-center py-12 text-slate-400 font-semibold text-xs border-2 border-dashed border-slate-100 rounded-2xl">No meal logs found.</div>
                          ) : (
                            <div className="overflow-x-auto rounded-2xl border border-slate-100">
                              <table className="w-full text-xs">
                                <thead className="bg-slate-50">
                                  <tr>
                                    {['Food', 'Meal Type', 'Quantity', 'Calories', 'Carbs', 'Protein', 'Fat', 'Glucose Status', 'User Feedback', 'Logged At'].map(h => (
                                      <th key={h} className="px-4 py-3 text-left font-extrabold text-slate-500 uppercase text-[10px] whitespace-nowrap">{h}</th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                  {selectedUserActivity.foodLogs.map((log: any) => (
                                    <tr key={log._id} className="hover:bg-slate-50/60 transition-colors">
                                      <td className="px-4 py-3 font-bold text-slate-800 whitespace-nowrap">{log.name}</td>
                                      <td className="px-4 py-3 text-slate-500 capitalize whitespace-nowrap">{log.mealType}</td>
                                      <td className="px-4 py-3 text-slate-600 font-semibold whitespace-nowrap">{log.quantity} {log.unit}</td>
                                      <td className="px-4 py-3 font-bold text-amber-600 whitespace-nowrap">{log.calories} kcal</td>
                                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{log.carbs}g</td>
                                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{log.protein}g</td>
                                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{log.fat}g</td>
                                      <td className="px-4 py-3 whitespace-nowrap">
                                        {log.glucoseAnalysis ? (
                                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${log.glucoseAnalysis.status === 'Safe' ? 'bg-green-50 text-green-700' : log.glucoseAnalysis.status === 'Moderate' ? 'bg-amber-50 text-amber-600' : 'bg-red-50 text-red-600'}`}>
                                            {log.glucoseAnalysis.status} ({log.glucoseAnalysis.peakGlucose} mg/dL)
                                          </span>
                                        ) : <span className="text-slate-300">—</span>}
                                      </td>
                                      <td className="px-4 py-3 whitespace-nowrap">
                                        {log.feedback ? (
                                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${log.feedback.isAccurate ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>
                                            {log.feedback.isAccurate ? '👍 Accurate' : '👎 Inaccurate'}
                                          </span>
                                        ) : <span className="text-slate-300">—</span>}
                                      </td>
                                      <td className="px-4 py-3 text-slate-400 font-medium whitespace-nowrap">{log.loggedAt ? new Date(log.loggedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '--'}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      )}

                      {/* 🩺 DOCTOR APPOINTMENTS TAB */}
                      {userModalTab === 'appointments' && (
                        <div className="space-y-3">
                          <h4 className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">Clinical Consultations &amp; Appointments ({selectedUserActivity.appointments?.length ?? 0})</h4>
                          {!selectedUserActivity.appointments || selectedUserActivity.appointments.length === 0 ? (
                            <div className="text-center py-12 text-slate-400 font-semibold text-xs border-2 border-dashed border-slate-100 rounded-2xl">No doctor appointments booked by this patient yet.</div>
                          ) : (
                            <div className="overflow-x-auto rounded-2xl border border-slate-100">
                              <table className="w-full text-xs">
                                <thead className="bg-slate-50">
                                  <tr>
                                    {['Doctor', 'Consultation Date', 'Mode & Reason', 'Status', 'Payment', 'Prescription / Notes'].map(h => (
                                      <th key={h} className="px-4 py-3 text-left font-extrabold text-slate-500 uppercase text-[10px] whitespace-nowrap">{h}</th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                  {selectedUserActivity.appointments.map((appt: any) => (
                                    <tr key={appt._id} className="hover:bg-slate-50/60 transition-colors">
                                      <td className="px-4 py-3">
                                        <div className="font-bold text-slate-900">{appt.doctorId?.name ? `Dr. ${appt.doctorId.name}` : 'Assigned Doctor'}</div>
                                        <div className="text-[10px] text-slate-400">{appt.doctorId?.specialty || appt.doctorId?.department || 'General Physician'}</div>
                                      </td>
                                      <td className="px-4 py-3 whitespace-nowrap">
                                        <div className="font-mono font-bold text-slate-800">{appt.date}</div>
                                        <div className="text-[10px] text-slate-400 font-mono">{appt.time || '--:--'}</div>
                                      </td>
                                      <td className="px-4 py-3">
                                        <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200/80 mr-1.5 uppercase">
                                          {appt.consultationMode || 'Video'}
                                        </span>
                                        <span className="text-slate-600 font-medium">{appt.reason || 'General Consultation'}</span>
                                      </td>
                                      <td className="px-4 py-3 whitespace-nowrap">
                                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                          appt.status === 'confirmed' ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' :
                                          appt.status === 'completed' ? 'bg-blue-100 text-blue-800 border border-blue-200' :
                                          appt.status === 'cancelled' ? 'bg-rose-100 text-rose-800 border border-rose-200' :
                                          'bg-amber-100 text-amber-800 border border-amber-200'
                                        }`}>
                                          {appt.status}
                                        </span>
                                      </td>
                                      <td className="px-4 py-3 whitespace-nowrap">
                                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                          appt.paymentStatus === 'paid' ? 'bg-green-50 text-green-700' :
                                          appt.paymentStatus === 'waived' ? 'bg-purple-50 text-purple-700' :
                                          'bg-amber-50 text-amber-700'
                                        }`}>
                                          {appt.paymentStatus?.toUpperCase() || 'PAID'} (₹{appt.fee ?? 0})
                                        </span>
                                      </td>
                                      <td className="px-4 py-3 text-slate-500 max-w-xs truncate">
                                        {appt.diagnosis || appt.notes || appt.meetingLink || '—'}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      )}

                      {/* 🛍️ STORE ORDERS TAB */}
                      {userModalTab === 'orders' && (
                        <div className="space-y-3">
                          <h4 className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">Store Purchases &amp; Orders ({selectedUserActivity.shopOrders?.length ?? 0})</h4>
                          {!selectedUserActivity.shopOrders || selectedUserActivity.shopOrders.length === 0 ? (
                            <div className="text-center py-12 text-slate-400 font-semibold text-xs border-2 border-dashed border-slate-100 rounded-2xl">No store orders placed yet.</div>
                          ) : (
                            <div className="overflow-x-auto rounded-2xl border border-slate-100">
                              <table className="w-full text-xs">
                                <thead className="bg-slate-50">
                                  <tr>
                                    {['Order ID', 'Date', 'Items & Products', 'Amount', 'Payment', 'Delivery Status'].map(h => (
                                      <th key={h} className="px-4 py-3 text-left font-extrabold text-slate-500 uppercase text-[10px] whitespace-nowrap">{h}</th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                  {selectedUserActivity.shopOrders.map((order: any) => (
                                    <tr key={order._id} className="hover:bg-slate-50/60 transition-colors">
                                      <td className="px-4 py-3 font-mono font-bold text-primary">
                                        #{order._id.toString().slice(-6).toUpperCase()}
                                      </td>
                                      <td className="px-4 py-3 whitespace-nowrap text-slate-500 font-mono text-[11px]">
                                        {order.createdAt ? new Date(order.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '--'}
                                      </td>
                                      <td className="px-4 py-3 max-w-xs">
                                        <div className="font-semibold text-slate-800">
                                          {order.products?.map((p: any) => `${p.name} (x${p.qty || 1})`).join(', ') || 'Health Products'}
                                        </div>
                                      </td>
                                      <td className="px-4 py-3 font-bold text-slate-900 font-mono whitespace-nowrap">
                                        ₹{order.totalAmount}
                                      </td>
                                      <td className="px-4 py-3 whitespace-nowrap">
                                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${order.status === 'completed' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                                          {order.status?.toUpperCase() || 'COMPLETED'}
                                        </span>
                                      </td>
                                      <td className="px-4 py-3 whitespace-nowrap">
                                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                          order.deliveryStatus === 'delivered' ? 'bg-emerald-100 text-emerald-800' :
                                          order.deliveryStatus === 'shipped' ? 'bg-blue-100 text-blue-800' :
                                          'bg-slate-100 text-slate-700'
                                        }`}>
                                          {order.deliveryStatus || 'Processing'}
                                        </span>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      )}

                      {/* 📱 DEVICE & TELEMETRY TAB */}
                      {userModalTab === 'telemetry' && (
                        <div className="space-y-3">
                          <h4 className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">Device Logins &amp; Telemetry Sessions ({selectedUserActivity.telemetrySessions?.length ?? 0})</h4>
                          {!selectedUserActivity.telemetrySessions || selectedUserActivity.telemetrySessions.length === 0 ? (
                            <div className="text-center py-12 text-slate-400 font-semibold text-xs border-2 border-dashed border-slate-100 rounded-2xl">No device sessions recorded yet.</div>
                          ) : (
                            <div className="overflow-x-auto rounded-2xl border border-slate-100">
                              <table className="w-full text-xs">
                                <thead className="bg-slate-50">
                                  <tr>
                                    {['Platform', 'Device Model', 'App Version', 'OS Version', 'API Activity Count', 'Last Active Time'].map(h => (
                                      <th key={h} className="px-4 py-3 text-left font-extrabold text-slate-500 uppercase text-[10px] whitespace-nowrap">{h}</th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                  {selectedUserActivity.telemetrySessions.map((s: any) => (
                                    <tr key={s._id} className="hover:bg-slate-50/60 transition-colors">
                                      <td className="px-4 py-3 whitespace-nowrap">
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-slate-100 text-slate-800 border border-slate-200">
                                          <Smartphone className="w-3 h-3 text-slate-500" />
                                          <span>{s.platform || 'MOBILE'}</span>
                                        </span>
                                      </td>
                                      <td className="px-4 py-3 font-bold text-slate-800">{s.deviceModel || 'Mobile Device'}</td>
                                      <td className="px-4 py-3 font-mono font-bold text-primary">v{s.appVersion || '6.3.6'}</td>
                                      <td className="px-4 py-3 text-slate-500">{s.osVersion || 'Unknown'}</td>
                                      <td className="px-4 py-3 font-mono text-slate-700">{s.requestCount || 1} API requests</td>
                                      <td className="px-4 py-3 text-slate-500 font-mono whitespace-nowrap">
                                        {s.lastActiveAt ? new Date(s.lastActiveAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '--'}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      )}

                      {/* GLUCOSE TAB */}
                      {userModalTab === 'glucose' && (
                        <div className="space-y-3">
                          <h4 className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">Glucose Readings ({selectedUserActivity.glucoseReadings?.length ?? 0})</h4>
                          {!selectedUserActivity.glucoseReadings || selectedUserActivity.glucoseReadings.length === 0 ? (
                            <div className="text-center py-12 text-slate-400 font-semibold text-xs border-2 border-dashed border-slate-100 rounded-2xl">No glucose readings found.</div>
                          ) : (
                            <div className="overflow-x-auto rounded-2xl border border-slate-100">
                              <table className="w-full text-xs">
                                <thead className="bg-slate-50">
                                  <tr>
                                    {['Value', 'Status', 'Timestamp', 'Source'].map(h => (
                                      <th key={h} className="px-4 py-3 text-left font-extrabold text-slate-500 uppercase text-[10px]">{h}</th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                  {selectedUserActivity.glucoseReadings.slice(0, 100).map((r: any) => (
                                    <tr key={r._id} className="hover:bg-slate-50/60 transition-colors">
                                      <td className="px-4 py-3">
                                        <span className={`font-black text-sm ${r.value > 140 ? 'text-red-500' : r.value > 100 ? 'text-amber-500' : 'text-green-600'}`}>
                                          {r.value} <span className="text-[10px] font-semibold text-slate-400">mg/dL</span>
                                        </span>
                                      </td>
                                      <td className="px-4 py-3">
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${r.value > 140 ? 'bg-red-50 text-red-600' : r.value > 100 ? 'bg-amber-50 text-amber-600' : 'bg-green-50 text-green-600'}`}>
                                          {r.value > 140 ? 'High' : r.value > 100 ? 'Moderate' : 'Normal'}
                                        </span>
                                      </td>
                                      <td className="px-4 py-3 text-slate-500 font-medium whitespace-nowrap">
                                        {r.timestamp ? new Date(r.timestamp).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '--'}
                                      </td>
                                      <td className="px-4 py-3">
                                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600 capitalize">{r.source || 'cgm'}</span>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                              {selectedUserActivity.glucoseReadings.length > 100 && (
                                <p className="text-center text-[10px] text-slate-400 font-semibold py-3 border-t border-slate-100">
                                  Showing latest 100 of {selectedUserActivity.glucoseReadings.length} readings.
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* CGM REPORTS TAB */}
                      {userModalTab === 'reports' && (
                        <div className="space-y-3">
                          <h4 className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">CGM Reports ({selectedUserActivity.cgmReports?.length ?? 0})</h4>
                          {!selectedUserActivity.cgmReports || selectedUserActivity.cgmReports.length === 0 ? (
                            <div className="text-center py-12 text-slate-400 font-semibold text-xs border-2 border-dashed border-slate-100 rounded-2xl">No CGM reports uploaded.</div>
                          ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              {selectedUserActivity.cgmReports.map((rep: any) => (
                                <div key={rep._id} className="bg-slate-50 rounded-2xl p-4 border border-slate-100 flex justify-between items-start">
                                  <div>
                                    <p className="font-bold text-slate-800 text-xs mb-1 flex items-center space-x-1.5">
                                      <FileText className="h-3.5 w-3.5 text-primary" />
                                      <span>{rep.fileName || 'CGM Report'}</span>
                                    </p>
                                    <p className="text-[10px] text-slate-400 font-semibold">
                                      {rep.parsedReadingsCount ?? rep.readingsCount ?? '--'} readings · {rep.createdAt ? new Date(rep.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '--'}
                                    </p>
                                    <span className={`mt-1.5 inline-block px-2 py-0.5 rounded-full text-[10px] font-black ${rep.status === 'Processed' ? 'bg-green-50 text-green-600' : rep.status === 'Processing' ? 'bg-amber-50 text-amber-600' : rep.status === 'Failed' ? 'bg-red-50 text-red-600' : 'bg-slate-100 text-slate-600'}`}>
                                      {rep.status || 'pending'}
                                    </span>
                                  </div>
                                  <button
                                    onClick={async () => {
                                      if (!window.confirm(`Delete "${rep.fileName}"? This cannot be undone.`)) return;
                                      try {
                                        const userId = selectedUserActivity.user._id;
                                        // Admin uses the user's report — call generic delete (admin can also use user's token-less route via admin proxy if added, for now show info)
                                        const r = await fetch(`${apiUrl}/admin/reports/${rep._id}`, {
                                          method: 'DELETE',
                                          headers: { 'Authorization': `Bearer ${token}` }
                                        });
                                        if (r.ok) {
                                          fetchUserActivity(userId);
                                        } else {
                                          alert('Could not delete report.');
                                        }
                                      } catch { alert('Error deleting report.'); }
                                    }}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-danger hover:bg-red-50 transition-all ml-2 shrink-0"
                                    title="Delete Report"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}


                      {/* AI COACHING TAB */}
                      {userModalTab === 'coaching' && (
                        <div className="space-y-4">
                          <h4 className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">AI Coaching Sessions ({coachingSessions.length})</h4>
                          {coachingSessions.length === 0 ? (
                            <div className="text-center py-12 text-slate-400 font-semibold text-xs border-2 border-dashed border-slate-100 rounded-2xl">No AI coaching sessions triggered yet.</div>
                          ) : (
                            coachingSessions.map((session: any) => (
                              <div key={session._id} className="bg-gradient-to-br from-slate-50 to-white rounded-2xl border border-slate-100 p-5 shadow-sm">
                                <div className="flex justify-between items-start mb-4 pb-3 border-b border-slate-100">
                                  <div>
                                    <div className="flex items-center space-x-2">
                                      <Bot className="h-4 w-4 text-primary" />
                                      <span className="text-sm font-extrabold text-slate-800">
                                        {session.foodName || session.foodLogId?.name || 'Unknown Food'}
                                      </span>
                                    </div>
                                    <div className="flex items-center space-x-2 mt-1.5">
                                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-50 text-red-600">
                                        Spike: {session.peakGlucose} mg/dL
                                      </span>
                                      <span className="text-[10px] text-slate-400 font-semibold">
                                        {session.createdAt ? new Date(session.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}
                                      </span>
                                    </div>
                                  </div>
                                  <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${session.status === 'resolved' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                                    {session.status}
                                  </span>
                                </div>
                                <div className="space-y-2.5">
                                  {session.messages.map((msg: any, i: number) => (
                                    <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                      <div className={`max-w-[85%] px-4 py-2.5 rounded-2xl text-[11px] font-medium shadow-sm ${msg.role === 'user'
                                        ? 'bg-gradient-to-r from-primary to-indigo-600 text-white rounded-br-sm'
                                        : 'bg-white border border-slate-100 text-slate-700 rounded-bl-sm'
                                        }`}>
                                        <span className="block text-[8px] font-black uppercase mb-0.5 opacity-60">{msg.role === 'user' ? '👤 Patient' : '🤖 AI Assistant'}</span>
                                        {msg.content}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      )}

                      {/* TAB: SEND ALERT */}
                      {userModalTab === 'notify' && (
                        <div className="space-y-6">
                          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 p-5 rounded-2xl flex items-start gap-3.5">
                            <div className="p-2.5 rounded-xl bg-white border border-blue-200 text-primary shadow-xs">
                              <Bell className="w-5 h-5 text-primary" />
                            </div>
                            <div>
                              <h4 className="text-sm font-black text-slate-800">Dispatch Push Alert to Patient</h4>
                              <p className="text-xs text-slate-600 mt-0.5">
                                This notification will be dispatched instantly to <strong>{selectedUserActivity.user.name || 'Patient'}</strong>'s mobile device via Firebase Cloud Messaging (FCM). Use this to send personalized medical advice, glucose warnings, habit reminders, or subscription notifications.
                              </p>
                            </div>
                          </div>

                          {/* Quick Presets */}
                          <div className="bg-slate-50 border border-slate-200/80 p-4 rounded-2xl space-y-2">
                            <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider block">
                              Quick Notification Presets
                            </span>
                            <div className="flex flex-wrap gap-2">
                              {[
                                {
                                  label: '🩸 High Glucose Warning',
                                  title: 'High Glucose Warning',
                                  body: `Hi ${selectedUserActivity.user.name || 'Patient'}, we noticed a recent spike in your glucose readings. Please review your last meal and stay hydrated.`
                                },
                                {
                                  label: '🥗 Log Meal Reminder',
                                  title: 'Log Your Meal',
                                  body: `Hi ${selectedUserActivity.user.name || 'Patient'}, don't forget to take a picture and log your meal today for accurate metabolic coaching.`
                                },
                                {
                                  label: '🌱 Habit Check-in',
                                  title: 'Daily Habit Check-in',
                                  body: `Hi ${selectedUserActivity.user.name || 'Patient'}, you're making great progress! Complete today's circadian habits to maintain optimal health.`
                                },
                                {
                                  label: '👑 Membership Active',
                                  title: 'Premium Access Unlocked',
                                  body: `Hi ${selectedUserActivity.user.name || 'Patient'}, your Mito_Reboot premium membership has been updated and is fully active. Enjoy your health insights!`
                                },
                                {
                                  label: '🩺 Clinical Consultation',
                                  title: 'Doctor Consultation Reminder',
                                  body: `Hi ${selectedUserActivity.user.name || 'Patient'}, your upcoming doctor consultation is scheduled. Please ensure your recent reports are uploaded.`
                                }
                              ].map((preset) => (
                                <button
                                  key={preset.label}
                                  type="button"
                                  onClick={() => setUserModalNotify({ title: preset.title, body: preset.body })}
                                  className="px-3 py-1.5 bg-white hover:bg-primary/5 hover:border-primary/40 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer"
                                >
                                  {preset.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <form onSubmit={handleSendUserDirectNotification} className="space-y-4 max-w-2xl bg-white border border-slate-200/80 p-5 rounded-2xl shadow-soft">
                            <div>
                              <label className="block text-[11px] font-extrabold text-slate-500 uppercase tracking-wider mb-1.5">
                                Alert Title *
                              </label>
                              <input
                                type="text"
                                required
                                value={userModalNotify.title}
                                onChange={(e) => setUserModalNotify({ ...userModalNotify, title: e.target.value })}
                                placeholder="e.g. High Glucose Warning / Meal Log Reminder"
                                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary font-bold text-xs bg-slate-50/50"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-extrabold text-slate-500 uppercase tracking-wider mb-1.5">
                                Alert Message Content *
                              </label>
                              <textarea
                                required
                                rows={4}
                                value={userModalNotify.body}
                                onChange={(e) => setUserModalNotify({ ...userModalNotify, body: e.target.value })}
                                placeholder="Enter the alert instructions or clinical advice..."
                                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary font-medium text-xs bg-slate-50/50"
                              />
                            </div>

                            <div className="pt-2">
                              <button
                                type="submit"
                                className="bg-primary hover:bg-primary-dark text-white font-black px-6 py-2.5 rounded-xl shadow-sm flex items-center space-x-2 transition-all text-xs cursor-pointer"
                              >
                                <Send className="h-4 w-4" />
                                <span>Dispatch Alert Push Notification</span>
                              </button>
                            </div>
                          </form>
                        </div>
                      )}

                      {/* SUBSCRIPTION & BILLING TAB */}
                      {userModalTab === 'subscription' && (
                        <div className="space-y-6">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-100 p-4 rounded-2xl">
                            <div>
                              <h4 className="text-sm font-black text-slate-800 flex items-center gap-2">
                                <CreditCard className="w-4 h-4 text-primary" />
                                <span>Patient Subscription &amp; Access Controls</span>
                              </h4>
                              <p className="text-xs text-slate-500 font-medium mt-0.5">
                                View full payment records, promo coupons used, Razorpay transaction IDs, grant complimentary membership, or cancel access.
                              </p>
                            </div>
                            {canManageSensitive && (
                            <button
                              type="button"
                              onClick={() => {
                                const subs = selectedUserActivity.subscriptions || [];
                                const now = new Date();
                                const activeSub = subs.find((s: any) =>
                                  (s.status === 'active' && new Date(s.endDate) > now) ||
                                  (s.status === 'trialing' && s.trialEndDate && new Date(s.trialEndDate) > now) ||
                                  (s.status === 'cancelled' && new Date(s.endDate) > now)
                                );
                                setSubModalUser({
                                  ...selectedUserActivity.user,
                                  subscription: activeSub,
                                  subscriptionSummary: activeSub ? {
                                    planName: activeSub.planId?.name || 'Annual Plan',
                                    status: activeSub.status,
                                    statusLabel: activeSub.status === 'active' ? 'Active Paid' : activeSub.status === 'trialing' ? 'Free Trial' : 'Cancelled'
                   
                                } : undefined
                              });
                              setSubModalMode('grant');
                              setSubGrantDurationDays(365);
                              setSubGrantKind('paid');
                              setSubGrantNote('');
                              if (plans.length === 0) fetchPlans();
                            }}
                            className="px-4 py-2 bg-primary hover:bg-primary-dark text-white rounded-xl text-xs font-black transition-all shadow-xs flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Grant / Extend Subscription</span>
                          </button>
                            )}
                        </div>

                        {/* Active Subscription Overview Card */}
                        {(() => {
                          const subs = selectedUserActivity.subscriptions || [];
                          const transactions = selectedUserActivity.paymentTransactions || [];
                          const invoices = selectedUserActivity.invoices || [];
                          const now = new Date();
                          const activeSub = subs.find((s: any) =>
                            (s.status === 'active' && new Date(s.endDate) > now) ||
                            (s.status === 'trialing' && s.trialEndDate && new Date(s.trialEndDate) > now) ||
                            (s.status === 'cancelled' && new Date(s.endDate) > now)
                          );
                          const latestTx = transactions[0];
                          const latestInv = invoices[0];
                          const couponCode = activeSub?.couponCode || latestTx?.couponCode || latestInv?.couponCode;

                          return (
                            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-5 space-y-4">
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">
                                    Current Plan
                                  </span>
                                  <h3 className="text-lg font-black text-slate-900 mt-0.5 flex items-center gap-2">
                                    {activeSub ? (activeSub.planId?.name || 'Annual Plan') : 'No Active Subscription'}
                                    {activeSub && (
                                      <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border ${
                                        activeSub.status === 'active'
                                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                          : activeSub.status === 'trialing'
                                          ? 'bg-amber-100 text-amber-800 border-amber-300'
                                          : 'bg-rose-100 text-rose-800 border-rose-300'
                                      }`}>
                                        {activeSub.status === 'active'
                                          ? '👑 Active Paid'
                                          : activeSub.status === 'trialing'
                                          ? '⚡ Free Trial'
                                          : '⚠️ Cancelled (Active until expiry)'}
                                      </span>
                                    )}
                                  </h3>
                                </div>

                                {activeSub && canManageSensitive && (
                                  <button
                                    type="button"
                                    onClick={() => handleAdminCancelSubscription(selectedUserActivity.user._id, false, 'Cancelled from Patient Details view')}
                                    className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold transition-all cursor-pointer"
                                  >
                                    Cancel Subscription
                                  </button>
                                )}
                              </div>

                              {activeSub ? (
                                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 pt-2 border-t border-slate-200 text-xs">
                                  <div className="bg-white p-3 rounded-xl border border-slate-100">
                                    <span className="text-[10px] font-extrabold text-slate-400 block uppercase">Start Date</span>
                                    <span className="font-bold text-slate-800">{new Date(activeSub.startDate).toLocaleDateString()}</span>
                                  </div>
                                  <div className="bg-white p-3 rounded-xl border border-slate-100">
                                    <span className="text-[10px] font-extrabold text-slate-400 block uppercase">Expiry Date</span>
                                    <span className="font-bold text-slate-800">{new Date(activeSub.endDate).toLocaleDateString()}</span>
                                  </div>
                                  <div className="bg-white p-3 rounded-xl border border-slate-100">
                                    <span className="text-[10px] font-extrabold text-slate-400 block uppercase">Billing Cycle</span>
                                    <span className="font-bold text-slate-800 capitalize">{activeSub.billingCycle || 'Yearly'}</span>
                                  </div>
                                  <div className="bg-white p-3 rounded-xl border border-slate-100">
                                    <span className="text-[10px] font-extrabold text-slate-400 block uppercase">Payment Method</span>
                                    <span className="font-bold text-slate-800">
                                      {latestTx?.gateway === 'razorpay'
                                        ? '💳 Razorpay Gateway'
                                        : couponCode
                                        ? '🎟️ Coupon Bypass'
                                        : '🎁 Admin Grant'}
                                    </span>
                                  </div>
                                  <div className="bg-white p-3 rounded-xl border border-slate-100">
                                    <span className="text-[10px] font-extrabold text-slate-400 block uppercase">Promo Coupon</span>
                                    <span className="font-bold text-emerald-600">
                                      {couponCode ? (
                                        <span className="px-2 py-0.5 bg-emerald-50 border border-emerald-200 rounded-md font-mono text-[10px] uppercase font-black">
                                          {couponCode}
                                        </span>
                                      ) : (
                                        'None'
                                      )}
                                    </span>
                                  </div>
                                  <div className="bg-white p-3 rounded-xl border border-slate-100">
                                    <span className="text-[10px] font-extrabold text-slate-400 block uppercase">Net Paid</span>
                                    <span className="font-black text-slate-900">
                                      ₹{latestTx ? latestTx.amount.toFixed(2) : (latestInv ? latestInv.totalAmount.toFixed(2) : (activeSub.status === 'trialing' ? '0.00' : '1000.00'))}
                                    </span>
                                  </div>
                                </div>
                              ) : (
                                <p className="text-xs text-slate-400 font-medium pt-1">
                                  This patient has no active paid subscription or free trial. They will be gated by the paywall in the mobile app.
                                </p>
                              )}
                            </div>
                          );
                        })()}

                        {/* Payment & Invoice Breakdown Summary Card */}
                        {(() => {
                          const transactions = selectedUserActivity.paymentTransactions || [];
                          const invoices = selectedUserActivity.invoices || [];
                          const latestTx = transactions[0];
                          const latestInv = invoices[0];
                          if (!latestTx && !latestInv) return null;

                          const orig = latestTx?.originalAmount ?? latestInv?.originalAmount ?? 1000;
                          const disc = latestTx?.discountAmount ?? latestInv?.discountAmount ?? 0;
                          const total = latestTx?.amount ?? latestInv?.totalAmount ?? 0;
                          const coupon = latestTx?.couponCode || latestInv?.couponCode;

                          return (
                            <div className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white rounded-2xl p-5 shadow-sm space-y-4">
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
                                <div className="flex items-center gap-2.5">
                                  <div className="p-2 rounded-xl bg-white/10 text-emerald-400">
                                    <Receipt className="w-5 h-5" />
                                  </div>
                                  <div>
                                    <h4 className="text-sm font-black">Latest Payment &amp; Invoice Breakdown</h4>
                                    <p className="text-xs text-white/60">
                                      Detailed financial record of how this patient paid for their membership.
                                    </p>
                                  </div>
                                </div>
                                {latestInv && (
                                  <button
                                    type="button"
                                    onClick={() => handleDownloadInvoicePdf(latestInv._id, latestInv.invoiceNumber)}
                                    className="px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 self-start sm:self-auto cursor-pointer shadow-xs active:scale-95"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                    <span>Download PDF Invoice</span>
                                  </button>
                                )}
                              </div>

                              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                                <div className="bg-white/5 border border-white/10 p-3 rounded-xl">
                                  <span className="text-[10px] text-white/50 uppercase font-extrabold block">Original Plan Price</span>
                                  <span className="text-base font-bold text-white">₹{orig.toFixed(2)}</span>
                                </div>
                                <div className="bg-white/5 border border-white/10 p-3 rounded-xl">
                                  <span className="text-[10px] text-emerald-400 uppercase font-extrabold block">Coupon Discount Applied</span>
                                  <span className="text-base font-bold text-emerald-400">
                                    -₹{disc.toFixed(2)} {coupon ? `(${coupon})` : ''}
                                  </span>
                                </div>
                                <div className="bg-white/5 border border-white/10 p-3 rounded-xl">
                                  <span className="text-[10px] text-white/50 uppercase font-extrabold block">GST (18% Included)</span>
                                  <span className="text-base font-bold text-white">₹{(total * 0.18 / 1.18).toFixed(2)}</span>
                                </div>
                                <div className="bg-white/10 border border-white/20 p-3 rounded-xl">
                                  <span className="text-[10px] text-emerald-300 uppercase font-extrabold block">Net Paid by Patient</span>
                                  <span className="text-lg font-black text-emerald-300">₹{total.toFixed(2)}</span>
                                </div>
                              </div>

                              {latestTx && (
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 text-[11px] text-white/70 border-t border-white/10">
                                  <div>
                                    <span className="text-white/40 block">Payment Gateway:</span>
                                    <span className="font-semibold text-white capitalize">{latestTx.gateway} {latestTx.amount === 0 ? '(100% Promo Bypass)' : ''}</span>
                                  </div>
                                  <div>
                                    <span className="text-white/40 block">Gateway Order ID:</span>
                                    <span className="font-mono text-white/90">{latestTx.gatewayOrderId || '--'}</span>
                                  </div>
                                  <div>
                                    <span className="text-white/40 block">Gateway Payment ID:</span>
                                    <span className="font-mono text-white/90">{latestTx.gatewayPaymentId || '--'}</span>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        {/* PAYMENT TRANSACTIONS DIRECTORY TABLE */}
                        <div className="space-y-3">
                          <h4 className="text-xs font-black uppercase text-slate-400 tracking-wider">
                            Payment Transactions History ({selectedUserActivity.paymentTransactions?.length ?? 0})
                          </h4>
                          <div className="bg-white rounded-2xl border border-slate-200 shadow-soft overflow-hidden">
                            <table className="min-w-full divide-y divide-slate-100 text-xs">
                              <thead className="bg-slate-50 text-slate-400 font-bold uppercase text-left">
                                <tr>
                                  <th className="px-4 py-3">Date</th>
                                  <th className="px-4 py-3">Plan</th>
                                  <th className="px-4 py-3">Original Price</th>
                                  <th className="px-4 py-3">Coupon Code</th>
                                  <th className="px-4 py-3">Discount</th>
                                  <th className="px-4 py-3">Total Paid</th>
                                  <th className="px-4 py-3">Gateway / Ref</th>
                                  <th className="px-4 py-3">Status</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                                {!selectedUserActivity.paymentTransactions || selectedUserActivity.paymentTransactions.length === 0 ? (
                                  <tr>
                                    <td colSpan={8} className="text-center py-6 text-slate-400 font-semibold">
                                      No payment transaction records found for this patient.
                                    </td>
                                  </tr>
                                ) : (
                                  selectedUserActivity.paymentTransactions.map((tx: any) => (
                                    <tr key={tx._id} className="hover:bg-slate-50/50">
                                      <td className="px-4 py-3 text-slate-500">
                                        {new Date(tx.createdAt).toLocaleDateString([], { dateStyle: 'short' })}
                                        <span className="block text-[10px] text-slate-400">
                                          {new Date(tx.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                      </td>
                                      <td className="px-4 py-3 font-bold text-slate-800">
                                        {tx.planId?.name || 'Annual Plan'}
                                      </td>
                                      <td className="px-4 py-3 font-semibold text-slate-500">
                                        ₹{(tx.originalAmount ?? 1000).toFixed(2)}
                                      </td>
                                      <td className="px-4 py-3">
                                        {tx.couponCode ? (
                                          <span className="px-2 py-0.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded font-mono font-bold text-[10px]">
                                            {tx.couponCode}
                                          </span>
                                        ) : (
                                          <span className="text-slate-400">None</span>
                                        )}
                                      </td>
                                      <td className="px-4 py-3 text-emerald-600 font-semibold">
                                        {tx.discountAmount ? `-₹${tx.discountAmount.toFixed(2)}` : '₹0.00'}
                                      </td>
                                      <td className="px-4 py-3 font-extrabold text-slate-900">
                                        ₹{tx.amount.toFixed(2)}
                                      </td>
                                      <td className="px-4 py-3">
                                        <span className="font-semibold text-slate-700 capitalize block">
                                          {tx.gateway} {tx.amount === 0 ? '(Free Bypass)' : ''}
                                        </span>
                                        <span className="font-mono text-[9px] text-slate-400 block truncate max-w-[140px]" title={tx.gatewayPaymentId || tx.gatewayOrderId}>
                                          {tx.gatewayPaymentId || tx.gatewayOrderId || '--'}
                                        </span>
                                      </td>
                                      <td className="px-4 py-3">
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                          tx.status === 'success'
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                            : tx.status === 'pending'
                                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                                            : 'bg-rose-50 text-rose-700 border-rose-200'
                                        }`}>
                                          {tx.status}
                                        </span>
                                      </td>
                                    </tr>
                                  ))
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        {/* INVOICES DIRECTORY TABLE */}
                        <div className="space-y-3">
                          <h4 className="text-xs font-black uppercase text-slate-400 tracking-wider">
                            Invoices &amp; Billing Receipts ({selectedUserActivity.invoices?.length ?? 0})
                          </h4>
                          <div className="bg-white rounded-2xl border border-slate-200 shadow-soft overflow-hidden">
                            <table className="min-w-full divide-y divide-slate-100 text-xs">
                              <thead className="bg-slate-50 text-slate-400 font-bold uppercase text-left">
                                <tr>
                                  <th className="px-4 py-3">Invoice Number</th>
                                  <th className="px-4 py-3">Date</th>
                                  <th className="px-4 py-3">Coverage Period</th>
                                  <th className="px-4 py-3">Plan</th>
                                  <th className="px-4 py-3">Subtotal</th>
                                  <th className="px-4 py-3">Discount</th>
                                  <th className="px-4 py-3">Total Paid</th>
                                  <th className="px-4 py-3 text-center">Action</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                                {!selectedUserActivity.invoices || selectedUserActivity.invoices.length === 0 ? (
                                  <tr>
                                    <td colSpan={8} className="text-center py-6 text-slate-400 font-semibold">
                                      No invoices generated for this patient yet.
                                    </td>
                                  </tr>
                                ) : (
                                  selectedUserActivity.invoices.map((inv: any) => (
                                    <tr key={inv._id} className="hover:bg-slate-50/50">
                                      <td className="px-4 py-3 font-mono font-bold text-primary">
                                        {inv.invoiceNumber}
                                      </td>
                                      <td className="px-4 py-3 text-slate-500">
                                        {new Date(inv.createdAt).toLocaleDateString()}
                                      </td>
                                      <td className="px-4 py-3 text-slate-600">
                                        {inv.subscriptionPeriodStart && inv.subscriptionPeriodEnd ? (
                                          <span>
                                            {new Date(inv.subscriptionPeriodStart).toLocaleDateString()} &rarr; {new Date(inv.subscriptionPeriodEnd).toLocaleDateString()}
                                          </span>
                                        ) : (
                                          '1 Year Coverage'
                                        )}
                                      </td>
                                      <td className="px-4 py-3 font-semibold text-slate-800">
                                        {inv.planId?.name || 'Premium Plan'}
                                      </td>
                                      <td className="px-4 py-3 text-slate-500">
                                        ₹{(inv.originalAmount ?? inv.amount).toFixed(2)}
                                      </td>
                                      <td className="px-4 py-3 text-emerald-600 font-semibold">
                                        {inv.discountAmount ? `-₹${inv.discountAmount.toFixed(2)}` : '₹0.00'}
                                      </td>
                                      <td className="px-4 py-3 font-extrabold text-slate-900">
                                        ₹{inv.totalAmount.toFixed(2)}
                                      </td>
                                      <td className="px-4 py-3 text-center">
                                        <button
                                          type="button"
                                          onClick={() => handleDownloadInvoicePdf(inv._id, inv.invoiceNumber)}
                                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-primary hover:text-white text-slate-700 rounded-lg text-[11px] font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
                                        >
                                          <Download className="w-3 h-3" />
                                          <span>PDF</span>
                                        </button>
                                      </td>
                                    </tr>
                                  ))
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        {/* Subscription Audit History Table */}
                        <div className="space-y-3">
                          <h4 className="text-xs font-black uppercase text-slate-400 tracking-wider">Subscription &amp; Trial History</h4>
                          <div className="bg-white rounded-2xl border border-slate-200 shadow-soft overflow-hidden">
                            <table className="min-w-full divide-y divide-slate-100 text-xs">
                              <thead className="bg-slate-50 text-slate-400 font-bold uppercase text-left">
                                <tr>
                                  <th className="px-4 py-3">Plan</th>
                                  <th className="px-4 py-3">Status</th>
                                  <th className="px-4 py-3">Cycle</th>
                                  <th className="px-4 py-3">Start Date</th>
                                  <th className="px-4 py-3">End Date</th>
                                  <th className="px-4 py-3">Auto-Renew</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                                {!selectedUserActivity.subscriptions || selectedUserActivity.subscriptions.length === 0 ? (
                                  <tr>
                                    <td colSpan={6} className="text-center py-6 text-slate-400 font-semibold">
                                      No subscription history found for this patient.
                                    </td>
                                  </tr>
                                ) : (
                                  selectedUserActivity.subscriptions.map((sub: any) => (
                                    <tr key={sub._id} className="hover:bg-slate-50/50">
                                      <td className="px-4 py-3 font-bold text-slate-800">{sub.planId?.name || 'Annual Plan'}</td>
                                      <td className="px-4 py-3">
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                          sub.status === 'active'
                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                            : sub.status === 'trialing'
                                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                            : 'bg-slate-100 text-slate-500 border border-slate-200'
                                        }`}>
                                          {sub.status}
                                        </span>
                                      </td>
                                      <td className="px-4 py-3 capitalize">{sub.billingCycle}</td>
                                      <td className="px-4 py-3">{new Date(sub.startDate).toLocaleDateString()}</td>
                                      <td className="px-4 py-3">{new Date(sub.endDate).toLocaleDateString()}</td>
                                      <td className="px-4 py-3">
                                        <span className={sub.cancelAtPeriodEnd ? 'text-rose-500 font-bold' : 'text-emerald-600 font-bold'}>
                                          {sub.cancelAtPeriodEnd ? 'Off' : 'On'}
                                        </span>
                                      </td>
                                    </tr>
                                  ))
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    )}

                  </div>
                </div>
              </>
            )}
          </div>
        )}
        {/* Futuristic Global Search & Command Palette Modal */}
        {showGlobalSearchModal && (
          <div 
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-md z-50 flex items-start justify-center p-3 sm:p-4 pt-12 sm:pt-20 animate-fadeIn"
            onClick={() => { setShowGlobalSearchModal(false); setGlobalSearchQuery(''); }}
          >
            <div 
              className="relative bg-slate-900 border border-slate-700/80 rounded-3xl w-full max-w-3xl overflow-hidden shadow-2xl flex flex-col max-h-[85vh] text-slate-100 ring-1 ring-white/10"
              onClick={e => e.stopPropagation()}
            >
              {/* Top Ambient Glow */}
              <div className="absolute -top-28 left-1/2 -translate-x-1/2 w-96 h-36 bg-primary/25 blur-3xl pointer-events-none rounded-full" />

              {/* Search Input Bar */}
              <div className="relative p-4 sm:p-5 border-b border-slate-800 flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-primary/20 border border-primary/30 flex items-center justify-center shrink-0 text-primary shadow-sm shadow-primary/20">
                  <Search className="h-4.5 w-4.5" />
                </div>
                <input 
                  type="text"
                  autoFocus
                  placeholder="Search pages, patients, doctors, orders, revenue, app health..."
                  value={globalSearchQuery}
                  onChange={e => setGlobalSearchQuery(e.target.value)}
                  className="flex-1 focus:outline-none text-sm sm:text-base font-bold text-white placeholder-slate-400 bg-transparent"
                />
                {globalSearchQuery && (
                  <button
                    onClick={() => setGlobalSearchQuery('')}
                    className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 text-xs transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="hidden sm:inline-block px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-[10px] font-mono text-slate-400">
                    Ctrl+K
                  </span>
                  <button 
                    onClick={() => { setShowGlobalSearchModal(false); setGlobalSearchQuery(''); }}
                    className="text-[11px] font-bold text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                  >
                    ESC
                  </button>
                </div>
              </div>

              {/* Category Filter Chips */}
              <div className="px-4 py-2 bg-slate-900/90 border-b border-slate-800/80 flex items-center gap-1.5 overflow-x-auto text-xs no-scrollbar">
                {[
                  { id: 'all', label: 'All Results' },
                  { id: 'pages', label: 'Pages & Menus' },
                  { id: 'patients', label: 'Patients' },
                  { id: 'doctors', label: 'Doctors' },
                  { id: 'products', label: 'Products' },
                  { id: 'orders', label: 'Orders' },
                  { id: 'appointments', label: 'Appointments' }
                ].map(cat => (
                  <button
                    key={cat.id}
                    onClick={() => setGlobalSearchCategory(cat.id as any)}
                    className={`px-3 py-1 rounded-xl text-[11px] font-bold transition-all shrink-0 cursor-pointer ${
                      globalSearchCategory === cat.id
                        ? 'bg-primary text-white shadow-sm shadow-primary/40'
                        : 'bg-slate-800/60 text-slate-400 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* Results & Destination Body */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 min-h-[220px]">
                {/* When Search is Empty: Show Popular Quick Destinations */}
                {!globalSearchQuery.trim() && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-primary" />
                        Quick Jump & Core Portals
                      </span>
                      <span className="text-[10px] text-slate-500 font-medium">Instant 0ms Jump</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {popularNavPages.map(page => (
                        <div
                          key={page.id}
                          onClick={() => handleSelectNavPage(page)}
                          className="p-3 bg-slate-800/40 hover:bg-slate-800 border border-slate-700/60 hover:border-primary/50 rounded-2xl cursor-pointer transition-all flex items-start gap-3 group"
                        >
                          <div className="p-2 rounded-xl bg-slate-800 border border-slate-700 text-primary group-hover:bg-primary group-hover:text-white transition-all shrink-0">
                            {renderSearchNavIcon(page.icon, 'w-4 h-4')}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-bold text-white truncate group-hover:text-primary transition-colors">
                                {page.title}
                              </span>
                              {page.badge && (
                                <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-primary/20 text-primary border border-primary/30 shrink-0">
                                  {page.badge}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">
                              {page.subtitle}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Loading Indicator */}
                {globalSearchLoading && (
                  <div className="flex items-center justify-center py-10 space-x-2">
                    <div className="animate-spin h-5 w-5 border-2 border-primary border-t-transparent rounded-full" />
                    <span className="text-xs text-slate-400 font-semibold">Searching system...</span>
                  </div>
                )}

                {/* 1. Matched Navigation & System Menus */}
                {matchedNavPages.length > 0 && (globalSearchCategory === 'all' || globalSearchCategory === 'pages') && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[10px] font-black uppercase tracking-wider text-primary flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5" />
                        System Pages & Menus ({matchedNavPages.length})
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {matchedNavPages.map(page => (
                        <div
                          key={page.id}
                          onClick={() => handleSelectNavPage(page)}
                          className="p-3 bg-slate-800/50 hover:bg-slate-800 border border-slate-700/60 hover:border-primary/60 rounded-2xl cursor-pointer transition-all flex items-center justify-between group"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1 pr-3">
                            <div className="p-2 rounded-xl bg-slate-800 text-primary border border-slate-700 group-hover:bg-primary group-hover:text-white transition-all shrink-0">
                              {renderSearchNavIcon(page.icon, 'w-4 h-4')}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-bold text-white group-hover:text-primary transition-colors">
                                  {page.title}
                                </span>
                                <span className="text-[9px] font-semibold px-2 py-0.2 rounded-full bg-slate-700/80 text-slate-300 border border-slate-600">
                                  {page.category}
                                </span>
                                {page.badge && (
                                  <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-primary/20 text-primary border border-primary/30">
                                    {page.badge}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-400 truncate mt-0.5">
                                {page.subtitle}
                              </p>
                            </div>
                          </div>
                          <span className="text-[10px] font-bold text-slate-400 group-hover:text-white px-2 py-1 rounded-lg bg-slate-800 group-hover:bg-primary transition-all flex items-center gap-1 shrink-0">
                            Jump <ArrowUpRight className="w-3 h-3" />
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 2. Matched Patients */}
                {globalSearchResults?.patients?.length > 0 && (globalSearchCategory === 'all' || globalSearchCategory === 'patients') && (
                  <div className="space-y-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" />
                      Patients & Users ({globalSearchResults.patients.length})
                    </span>
                    <div className="space-y-1.5">
                      {globalSearchResults.patients.map((p: any) => {
                        const isSubscribed = Boolean(p.subscription?.planId || p.subscription?.status === 'active');
                        return (
                          <div 
                            key={p._id} 
                            onClick={() => handleSelectPatientFromSearch(p)}
                            className="p-3 bg-slate-800/50 hover:bg-slate-800 border border-slate-700/60 hover:border-emerald-500/50 rounded-2xl cursor-pointer flex items-center justify-between text-xs font-bold transition-all group"
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1 pr-3">
                              <div className="w-8 h-8 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center font-black text-xs shrink-0">
                                {p.name ? p.name.charAt(0).toUpperCase() : 'U'}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-white group-hover:text-emerald-400 transition-colors">
                                    {p.name || 'Unnamed User'}
                                  </span>
                                  {isSubscribed ? (
                                    <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                      PREMIUM
                                    </span>
                                  ) : (
                                    <span className="text-[9px] font-semibold px-1.5 py-0.2 rounded bg-slate-700 text-slate-400">
                                      FREE
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-400 font-medium flex items-center gap-2 mt-0.5 truncate">
                                  <span>{p.email}</span>
                                  {(p.mobileNumber || p.mobile) && (
                                    <>
                                      <span>&bull;</span>
                                      <span className="font-mono text-slate-300">{p.mobileNumber || p.mobile}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                onClick={(e) => handleFilterPatientInUsersTable(p, e)}
                                title="Filter in Users Table"
                                className="px-2 py-1 text-[10px] font-bold text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
                              >
                                Filter Table ↗
                              </button>
                              <span className="px-2.5 py-1 text-[10px] font-black text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-all flex items-center gap-1 shadow-sm shadow-emerald-600/30">
                                Health Dossier →
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 3. Matched Doctors */}
                {globalSearchResults?.doctors?.length > 0 && (globalSearchCategory === 'all' || globalSearchCategory === 'doctors') && (
                  <div className="space-y-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
                      <Stethoscope className="w-3.5 h-3.5" />
                      Doctors & Specialists ({globalSearchResults.doctors.length})
                    </span>
                    <div className="space-y-1.5">
                      {globalSearchResults.doctors.map((d: any) => (
                        <div 
                          key={d._id} 
                          onClick={() => handleSelectDoctorFromSearch(d)}
                          className="p-3 bg-slate-800/50 hover:bg-slate-800 border border-slate-700/60 hover:border-indigo-500/50 rounded-2xl cursor-pointer flex justify-between items-center text-xs font-bold transition-all group"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold text-xs shrink-0">
                              🩺
                            </div>
                            <div>
                              <span className="text-white group-hover:text-indigo-400 transition-colors">Dr. {d.name}</span>
                              <p className="text-[11px] text-slate-400">{d.email}</p>
                            </div>
                          </div>
                          <span className="text-[10px] font-bold text-indigo-300 px-2.5 py-1 rounded-lg bg-indigo-500/20 border border-indigo-500/30">
                            {d.specialty || 'Specialist'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 4. Matched Products */}
                {globalSearchResults?.products?.length > 0 && (globalSearchCategory === 'all' || globalSearchCategory === 'products') && (
                  <div className="space-y-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                      <Package className="w-3.5 h-3.5" />
                      Health Store Products ({globalSearchResults.products.length})
                    </span>
                    <div className="space-y-1.5">
                      {globalSearchResults.products.map((pr: any) => (
                        <div 
                          key={pr._id} 
                          onClick={() => handleSelectProductFromSearch(pr)}
                          className="p-3 bg-slate-800/50 hover:bg-slate-800 border border-slate-700/60 hover:border-amber-500/50 rounded-2xl cursor-pointer flex justify-between items-center text-xs font-bold transition-all group"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                              <Package className="w-4 h-4" />
                            </div>
                            <div>
                              <span className="text-white group-hover:text-amber-400 transition-colors">{pr.name}</span>
                              <p className="text-[11px] text-slate-400">{pr.category || 'Health Store'}</p>
                            </div>
                          </div>
                          <span className="text-[10px] text-amber-300 font-mono font-black px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-500/30">
                            ₹{pr.basePrice || pr.price || 0}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 5. Matched Orders */}
                {globalSearchResults?.orders?.length > 0 && (globalSearchCategory === 'all' || globalSearchCategory === 'orders') && (
                  <div className="space-y-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                      <ShoppingCart className="w-3.5 h-3.5" />
                      Store Orders ({globalSearchResults.orders.length})
                    </span>
                    <div className="space-y-1.5">
                      {globalSearchResults.orders.map((o: any) => (
                        <div 
                          key={o._id} 
                          onClick={() => handleSelectOrderFromSearch(o)}
                          className="p-3 bg-slate-800/50 hover:bg-slate-800 border border-slate-700/60 hover:border-cyan-500/50 rounded-2xl cursor-pointer flex justify-between items-center text-xs font-bold transition-all group"
                        >
                          <div>
                            <span className="text-white group-hover:text-cyan-400 transition-colors">Order #{o.orderId}</span>
                            <p className="text-[11px] text-slate-400">Total: ₹{o.totalAmount || 0}</p>
                          </div>
                          <span className={`text-[9px] px-2.5 py-1 rounded-lg uppercase font-black border ${
                            o.status === 'delivered' 
                              ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' 
                              : 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                          }`}>
                            {o.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 6. Matched Appointments */}
                {globalSearchResults?.appointments?.length > 0 && (globalSearchCategory === 'all' || globalSearchCategory === 'appointments') && (
                  <div className="space-y-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      Appointments ({globalSearchResults.appointments.length})
                    </span>
                    <div className="space-y-1.5">
                      {globalSearchResults.appointments.map((ap: any) => (
                        <div 
                          key={ap._id} 
                          onClick={() => handleSelectAppointmentFromSearch(ap)}
                          className="p-3 bg-slate-800/50 hover:bg-slate-800 border border-slate-700/60 hover:border-rose-500/50 rounded-2xl cursor-pointer flex justify-between items-center text-xs font-bold transition-all group"
                        >
                          <div>
                            <span className="text-white group-hover:text-rose-400 transition-colors">
                              {ap.userId?.name || 'Patient'} with Dr. {ap.doctorId?.name || 'Specialist'}
                            </span>
                            <p className="text-[11px] text-slate-400">{ap.reason || 'Consultation'}</p>
                          </div>
                          <span className="text-[10px] text-rose-300 font-mono px-2 py-1 rounded-lg bg-rose-500/20 border border-rose-500/30">
                            {ap.date}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Fallback when search has no matches anywhere */}
                {globalSearchQuery.trim() && 
                 matchedNavPages.length === 0 && 
                 (!globalSearchResults || (
                   (!globalSearchResults.patients || globalSearchResults.patients.length === 0) &&
                   (!globalSearchResults.doctors || globalSearchResults.doctors.length === 0) &&
                   (!globalSearchResults.vendors || globalSearchResults.vendors.length === 0) &&
                   (!globalSearchResults.products || globalSearchResults.products.length === 0) &&
                   (!globalSearchResults.appointments || globalSearchResults.appointments.length === 0) &&
                   (!globalSearchResults.orders || globalSearchResults.orders.length === 0)
                 )) && (
                  <div className="text-center py-12 space-y-2">
                    <Compass className="w-8 h-8 text-slate-600 mx-auto" />
                    <p className="text-xs font-bold text-slate-300">
                      No matches found for "{globalSearchQuery}"
                    </p>
                    <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                      Try searching for a page name like <span className="text-primary font-semibold">"app health"</span>, <span className="text-primary font-semibold">"revenue"</span>, or search users by name or phone.
                    </p>
                  </div>
                )}
              </div>

              {/* Futuristic Footer Bar */}
              <div className="p-3 bg-slate-950/90 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between flex-wrap gap-2 px-5">
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1">
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[9px] border border-slate-700">↵</span> Select
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[9px] border border-slate-700">ESC</span> Close
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-primary text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Mito Reboot Platform Command Intelligence
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ADMIN MANAGE / GRANT / CANCEL SUBSCRIPTION MODAL (GLOBAL) */}
        {subModalUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
            <div className="bg-white rounded-3xl p-6 w-full max-w-lg border border-slate-200 shadow-2xl animate-scaleIn text-slate-800 max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-start mb-4 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2.5 rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-100">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900">Manage Patient Subscription</h3>
                    <p className="text-xs text-slate-500 font-semibold">{subModalUser.name} &bull; {subModalUser.email}</p>
                  </div>
                </div>
                <button
                  onClick={() => setSubModalUser(null)}
                  className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Current Subscription Status Overview */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 mb-5">
                <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider block mb-1">
                  Current Subscription Status
                </span>
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-black text-slate-800 flex items-center gap-1.5">
                      {subModalUser.subscription?.planName || subModalUser.subscriptionSummary?.planName || 'No Active Plan'}
                    </h4>
                    <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                      Status: <span className="font-bold text-slate-700 capitalize">{subModalUser.subscriptionSummary?.statusLabel || 'Free User'}</span>
                      {subModalUser.subscriptionSummary?.remainingText ? ` (${subModalUser.subscriptionSummary.remainingText})` : ''}
                    </p>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-xs font-black ${
                    subModalUser.subscriptionSummary?.status === 'active'
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                      : subModalUser.subscriptionSummary?.status === 'trialing'
                      ? 'bg-amber-100 text-amber-800 border border-amber-200'
                      : 'bg-slate-200 text-slate-600'
                  }`}>
                    {subModalUser.subscriptionSummary?.statusLabel || 'Free'}
                  </span>
                </div>

                {subModalUser.subscription && (
                  <div className="mt-3 pt-3 border-t border-slate-200 text-[11px] text-slate-600 space-y-1">
                    <div className="flex justify-between">
                      <span>Start Date:</span>
                      <span className="font-bold">{new Date(subModalUser.subscription.startDate).toLocaleDateString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Expiry / End Date:</span>
                      <span className="font-bold">{new Date(subModalUser.subscription.endDate).toLocaleDateString()}</span>
                    </div>
                    {subModalUser.subscription.trialEndDate && (
                      <div className="flex justify-between text-amber-700">
                        <span>Trial Ends:</span>
                        <span className="font-bold">{new Date(subModalUser.subscription.trialEndDate).toLocaleString()}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Auto-Renewal:</span>
                      <span className={`font-bold ${subModalUser.subscription.cancelAtPeriodEnd ? 'text-rose-600' : 'text-emerald-600'}`}>
                        {subModalUser.subscription.cancelAtPeriodEnd ? 'Disabled (Cancelled)' : 'Active (Will Renew)'}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Mode Toggles: Grant/Add vs Send Coupon vs Cancel */}
              <div className="flex gap-2 mb-4 border-b border-slate-100 pb-3">
                <button
                  onClick={() => setSubModalMode('grant')}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
                    subModalMode === 'grant' || subModalMode === 'manage'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  + Grant Direct
                </button>
                <button
                  onClick={() => {
                    setSubModalMode('coupon');
                    if (!couponCodeInput) {
                      const userDigits = (subModalUser.mobileNumber || '').replace(/[^0-9]/g, '').slice(-4);
                      setCouponCodeInput(`MITO-VIP-${userDigits || Math.random().toString(36).substring(2, 6).toUpperCase()}`);
                    }
                  }}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
                    subModalMode === 'coupon'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  🎟️ Send Coupon Email
                </button>
                {(subModalUser.subscriptionSummary?.status === 'active' || subModalUser.subscriptionSummary?.status === 'trialing' || subModalUser.subscription) && (
                  <button
                    onClick={() => setSubModalMode('cancel')}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
                      subModalMode === 'cancel'
                        ? 'bg-rose-600 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    Cancel Sub
                  </button>
                )}
              </div>

              {/* FORM 1: GRANT / ADD SUBSCRIPTION */}
              {(subModalMode === 'grant' || subModalMode === 'manage') && (
                <div className="space-y-3.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                      Subscription Kind
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => { setSubGrantKind('paid'); setSubGrantDurationDays(365); }}
                        className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                          subGrantKind === 'paid'
                            ? 'bg-primary/10 border-primary text-primary font-black'
                            : 'bg-slate-50 border-slate-200 text-slate-600'
                        }`}
                      >
                        👑 Paid Membership
                      </button>
                      <button
                        type="button"
                        onClick={() => { setSubGrantKind('trial'); setSubGrantDurationDays(2); }}
                        className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                          subGrantKind === 'trial'
                            ? 'bg-amber-50 border-amber-400 text-amber-800 font-black'
                            : 'bg-slate-50 border-slate-200 text-slate-600'
                        }`}
                      >
                        ⚡ Free Trial (48 Hours)
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                      Select Plan
                    </label>
                    <select
                      value={subGrantPlanId}
                      onChange={(e) => setSubGrantPlanId(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary"
                    >
                      <option value="">Default Primary Plan ({plans[0]?.name || 'Premium Plan'})</option>
                      {plans.map((p: any) => (
                        <option key={p._id} value={p._id}>
                          {p.name} - ₹{p.yearlyPrice} / yr
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                      Duration / Validity Period
                    </label>
                    <select
                      value={subGrantDurationDays}
                      onChange={(e) => setSubGrantDurationDays(parseInt(e.target.value, 10))}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary"
                    >
                      <option value={2}>48 Hours (2 Days)</option>
                      <option value={7}>7 Days (1 Week)</option>
                      <option value={30}>30 Days (1 Month)</option>
                      <option value={90}>90 Days (3 Months)</option>
                      <option value={180}>180 Days (6 Months)</option>
                      <option value={365}>365 Days (1 Full Year)</option>
                      <option value={730}>730 Days (2 Years)</option>
                      <option value={-1}>📅 Custom Date & Time (Exact Timestamp)</option>
                    </select>
                  </div>

                  {/* Custom Date & Time Picker */}
                  {subGrantDurationDays === -1 && (
                    <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-1.5">
                      <label className="block text-[11px] font-bold text-indigo-900 uppercase">
                        Pick Custom End Date & Time
                      </label>
                      <input
                        type="datetime-local"
                        value={subGrantCustomDate}
                        onChange={(e) => setSubGrantCustomDate(e.target.value)}
                        min={new Date().toISOString().slice(0, 16)}
                        className="w-full px-3 py-2 border border-indigo-200 rounded-lg text-xs font-bold bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <p className="text-[10px] text-indigo-600 font-semibold">
                        User subscription will remain active until this exact local timestamp.
                      </p>
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                      Admin Note / Reason (Optional)
                    </label>
                    <input
                      type="text"
                      value={subGrantNote}
                      onChange={(e) => setSubGrantNote(e.target.value)}
                      placeholder="e.g. VIP promotion, test access, or offline payment"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>

                  <div className="pt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setSubModalUser(null)}
                      className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={subActionLoading}
                      onClick={() => handleAdminGrantSubscription(subModalUser._id)}
                      className="px-5 py-2.5 rounded-xl text-xs font-black bg-primary hover:bg-primary-dark text-white transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
                    >
                      {subActionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                      <span>Grant Subscription</span>
                    </button>
                  </div>
                </div>
              )}

              {/* FORM 3: SEND INDIVIDUAL COUPON VIA EMAIL */}
              {subModalMode === 'coupon' && (
                <div className="space-y-3.5">
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 text-xs flex items-center justify-between">
                    <div>
                      <p className="font-extrabold text-[12px] flex items-center gap-1">
                        <span>🎟️ Send Subscription Coupon Voucher</span>
                      </p>
                      <p className="text-[11px] text-emerald-700 mt-0.5">
                        Delivers directly to <strong>{subModalUser.email}</strong> via Brevo/Titan SMTP.
                      </p>
                    </div>
                    <span className="text-[10px] font-black uppercase bg-emerald-200 text-emerald-900 px-2 py-0.5 rounded-md">
                      1-Time Use
                    </span>
                  </div>

                  {/* Coupon Code Input & Generator */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-[11px] font-bold text-slate-500 uppercase">
                        Promo Coupon Code
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const rnd = Math.random().toString(36).substring(2, 6).toUpperCase();
                          const userDigits = (subModalUser.mobileNumber || '').replace(/[^0-9]/g, '').slice(-4);
                          setCouponCodeInput(`MITO-VIP-${userDigits || rnd}`);
                        }}
                        className="text-[10.5px] font-bold text-primary hover:underline cursor-pointer"
                      >
                        Auto-Generate Code
                      </button>
                    </div>
                    <input
                      type="text"
                      value={couponCodeInput}
                      onChange={(e) => setCouponCodeInput(e.target.value.toUpperCase())}
                      placeholder="e.g. MITO-FREE-8754"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-black tracking-wider uppercase text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                    />
                  </div>

                  {/* Discount Selection */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                      Discount / Benefit
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => { setCouponDiscountType('percentage'); setCouponDiscountValue(100); }}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition-all text-center ${
                          couponDiscountType === 'percentage' && couponDiscountValue === 100
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-700 font-black'
                            : 'bg-slate-50 border-slate-200 text-slate-600'
                        }`}
                      >
                        🎁 100% Free
                      </button>
                      <button
                        type="button"
                        onClick={() => { setCouponDiscountType('percentage'); setCouponDiscountValue(50); }}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition-all text-center ${
                          couponDiscountType === 'percentage' && couponDiscountValue === 50
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-700 font-black'
                            : 'bg-slate-50 border-slate-200 text-slate-600'
                        }`}
                      >
                        🏷️ 50% OFF
                      </button>
                      <button
                        type="button"
                        onClick={() => { setCouponDiscountType('percentage'); setCouponDiscountValue(75); }}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition-all text-center ${
                          couponDiscountType === 'percentage' && couponDiscountValue === 75
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-700 font-black'
                            : 'bg-slate-50 border-slate-200 text-slate-600'
                        }`}
                      >
                        ⚡ 75% OFF
                      </button>
                    </div>

                    {couponDiscountValue !== 100 && couponDiscountValue !== 50 && couponDiscountValue !== 75 && (
                      <div className="mt-2 flex gap-2">
                        <select
                          value={couponDiscountType}
                          onChange={(e) => setCouponDiscountType(e.target.value as any)}
                          className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-bold bg-white text-slate-700"
                        >
                          <option value="percentage">Percentage (%)</option>
                          <option value="fixed">Flat Amount (₹)</option>
                        </select>
                        <input
                          type="number"
                          value={couponDiscountValue}
                          onChange={(e) => setCouponDiscountValue(parseFloat(e.target.value) || 0)}
                          placeholder="Discount Value"
                          className="flex-1 px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-bold bg-white text-slate-800"
                        />
                      </div>
                    )}
                  </div>

                  {/* Expiration Preset */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                      Coupon Validity / Expiry
                    </label>
                    <select
                      value={couponExpiryPreset}
                      onChange={(e) => setCouponExpiryPreset(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      <option value="7d">7 Days</option>
                      <option value="14d">14 Days (2 Weeks)</option>
                      <option value="30d">30 Days (1 Month)</option>
                      <option value="custom">📅 Custom Expiry Date & Time</option>
                      <option value="never">No Expiration Date</option>
                    </select>
                  </div>

                  {couponExpiryPreset === 'custom' && (
                    <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                      <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                        Custom Expiry Date & Time
                      </label>
                      <input
                        type="datetime-local"
                        value={couponCustomExpiryDate}
                        onChange={(e) => setCouponCustomExpiryDate(e.target.value)}
                        min={new Date().toISOString().slice(0, 16)}
                        className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-bold bg-white text-slate-800"
                      />
                    </div>
                  )}

                  {/* Custom Note/Message to User */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                      Personalized Message in Email (Optional)
                    </label>
                    <input
                      type="text"
                      value={couponMessage}
                      onChange={(e) => setCouponMessage(e.target.value)}
                      placeholder="e.g. Here is a complimentary annual subscription on behalf of Mito Reboot team!"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div className="pt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setSubModalUser(null)}
                      className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={couponActionLoading || !subModalUser.email}
                      onClick={() => handleAdminSendCoupon(subModalUser._id)}
                      className="px-5 py-2.5 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white transition-all shadow-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {couponActionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                      <span>Send Coupon to {subModalUser.email}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* FORM 2: CANCEL SUBSCRIPTION */}
              {subModalMode === 'cancel' && (
                <div className="space-y-4">
                  <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 text-xs">
                    <AlertTriangle className="w-4 h-4 inline mr-1 text-rose-600" />
                    <strong>Cancelling Subscription:</strong> Choose whether to end auto-renewal at period end or immediately terminate access.
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                      Cancellation Type
                    </label>
                    <div className="space-y-2">
                      <label className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
                        <input
                          type="radio"
                          name="cancelType"
                          checked={!subCancelImmediate}
                          onChange={() => setSubCancelImmediate(false)}
                        />
                        <div className="text-xs">
                          <span className="font-bold block">Cancel at End of Period (Recommended)</span>
                          <span className="text-[11px] text-slate-500">Auto-renewal is stopped. User keeps full access until expiry date.</span>
                        </div>
                      </label>
                      <label className="flex items-center gap-2 p-2.5 rounded-xl border border-rose-200 bg-rose-50/40 cursor-pointer hover:bg-rose-50">
                        <input
                          type="radio"
                          name="cancelType"
                          checked={subCancelImmediate}
                          onChange={() => setSubCancelImmediate(true)}
                        />
                        <div className="text-xs">
                          <span className="font-bold text-rose-700 block">Cancel Immediately</span>
                          <span className="text-[11px] text-rose-600">Access will be revoked right now. The paywall will block the user immediately.</span>
                        </div>
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                      Cancellation Reason
                    </label>
                    <input
                      type="text"
                      value={subCancelReason}
                      onChange={(e) => setSubCancelReason(e.target.value)}
                      placeholder="e.g. User requested via email / Refund issued"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500"
                    />
                  </div>

                  <div className="pt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setSubModalMode('manage')}
                      className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      disabled={subActionLoading}
                      onClick={() => handleAdminCancelSubscription(subModalUser._id, subCancelImmediate, subCancelReason)}
                      className="px-5 py-2.5 rounded-xl text-xs font-black bg-rose-600 hover:bg-rose-700 text-white transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
                    >
                      {subActionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4" />}
                      <span>Confirm Cancellation</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
        </Suspense>
      </main>
    </div>
  );
};

export default function App() {
  return (
    <AdminAuthProvider>
      <AdminPanelContent />
    </AdminAuthProvider>
  );
}
