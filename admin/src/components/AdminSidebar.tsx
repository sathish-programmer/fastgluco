import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Activity,
  Users,
  Key,
  Mail,
  Stethoscope,
  ShoppingCart,
  Calendar,
  DollarSign,
  FileText,
  LogOut,
  Search,
  X,
  ChevronDown,
  Smartphone,
  Sparkles,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Package,
  Layers,
  HelpCircle,
  Bell,
  Video,
  Award,
  PanelLeftClose,
  PanelLeftOpen
} from 'lucide-react';
import { brandName } from './ui/kit';

interface AdminSidebarProps {
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: boolean) => void;
  activeView: string;
  setActiveView: (view: string) => void;
  setSearchQuery: (q: string) => void;
  paymentConfig: any;
  admin: any;
  logout: () => void;
  openGroups: { [key: string]: boolean };
  toggleGroup: (group: string, currentlyOpen?: boolean) => void;
  activeDoctors?: any[];
  handleLaunchDoctorPortal?: (doc: any) => void;
  apiUrl?: string;
  token?: string;
  setActiveDoctors?: (docs: any[]) => void;
  setSelectedPatient?: (p: any) => void;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  sidebarCollapsed,
  setSidebarCollapsed,
  activeView,
  setActiveView,
  setSearchQuery,
  paymentConfig,
  admin,
  logout,
  openGroups,
  toggleGroup,
  activeDoctors = [],
  handleLaunchDoctorPortal,
  apiUrl,
  token,
  setActiveDoctors,
  setSelectedPatient
}) => {
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [currentHash, setCurrentHash] = useState(() =>
    typeof window !== 'undefined' ? window.location.hash.replace(/^#\/?/, '').split('?')[0] : ''
  );

  useEffect(() => {
    const handleHashSync = () => {
      const h = window.location.hash.replace(/^#\/?/, '').split('?')[0];
      setCurrentHash(h);
    };
    window.addEventListener('hashchange', handleHashSync);
    window.addEventListener('popstate', handleHashSync);
    return () => {
      window.removeEventListener('hashchange', handleHashSync);
      window.removeEventListener('popstate', handleHashSync);
    };
  }, []);

  const handleNavClick = (viewId: string) => {
    setActiveView(viewId);
    setCurrentHash(viewId);
    setSearchQuery('');
    if (viewId === 'patient-activity' && setSelectedPatient) {
      setSelectedPatient(null);
    }
  };

  const renderSubItem = (
    viewId: string,
    label: string,
    badge?: string,
    badgeColor: 'emerald' | 'amber' | 'blue' = 'blue',
    _icon?: React.ReactNode,
    onClickOverride?: () => void
  ) => {
    const query = sidebarSearch.trim().toLowerCase();
    if (query && !label.toLowerCase().includes(query) && !viewId.toLowerCase().includes(query)) return null;

    let isActive = false;
    if (viewId.includes('/')) {
      // Specific sub-route item (e.g. 'app-health/store-credentials', 'app-health/crashes', 'app-health/versions')
      isActive = currentHash === viewId;
    } else if (viewId === 'app-health') {
      // Base App Health Overview item: ONLY active if on app-health and not viewing a specific sub-tab
      isActive = activeView === 'app-health' && (!currentHash || currentHash === 'app-health' || currentHash === 'app-health/overview');
    } else {
      // Base portal routes
      isActive = activeView === viewId || currentHash === viewId;
    }

    return (
      <button
        key={viewId}
        type="button"
        onClick={() => {
          if (onClickOverride) {
            onClickOverride();
          } else {
            handleNavClick(viewId);
          }
        }}
        className={`relative w-full flex items-center justify-between gap-2 pl-3 pr-2 h-8 rounded-md text-[13px] transition-colors cursor-pointer ${isActive
            ? 'bg-blue-50 text-blue-700 font-semibold'
            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-medium'
          }`}
      >
        {isActive && <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-blue-600" />}
        <span className="truncate text-left">{label}</span>
        {badge && (
          <span
            className={`text-[11px] font-medium px-1.5 rounded-full shrink-0 leading-[18px] ${badgeColor === 'emerald'
                ? 'bg-emerald-50 text-emerald-700'
                : badgeColor === 'amber'
                  ? 'bg-amber-50 text-amber-700'
                  : 'bg-blue-50 text-blue-700'
              }`}
          >
            {badge}
          </span>
        )}
      </button>
    );
  };

  const renderCollapsedIconItem = (
    viewId: string,
    label: string,
    icon: React.ReactNode,
    isActiveCheck?: () => boolean,
    badgeCount?: number
  ) => {
    const isActive = isActiveCheck ? isActiveCheck() : activeView === viewId;

    return (
      <button
        key={viewId}
        type="button"
        onClick={() => handleNavClick(viewId)}
        title={label}
        className={`w-10 h-10 mx-auto rounded-lg flex items-center justify-center relative transition-colors cursor-pointer [&_svg]:h-[18px] [&_svg]:w-[18px] ${isActive
            ? 'bg-blue-50 text-blue-700'
            : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
          }`}
      >
        {icon}
        {badgeCount !== undefined && badgeCount > 0 && (
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-rose-500 text-white text-[10px] font-semibold rounded-full flex items-center justify-center ring-2 ring-white">
            {badgeCount > 9 ? '9+' : badgeCount}
          </span>
        )}
      </button>
    );
  };

  const launchDoctorPortal = async () => {
    if (activeDoctors.length > 0 && handleLaunchDoctorPortal) {
      handleLaunchDoctorPortal(activeDoctors[0]);
    } else if (apiUrl && token && setActiveDoctors && handleLaunchDoctorPortal) {
      try {
        const res = await fetch(`${apiUrl}/admin/doctors`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const docs = await res.json();
          setActiveDoctors(docs);
          if (docs.length > 0) {
            handleLaunchDoctorPortal(docs[0]);
            return;
          }
        }
      } catch { }
      handleNavClick('doctors-management');
    } else {
      handleNavClick('doctors-management');
    }
  };

  type NavItem = {
    id: string;
    label: string;
    badge?: string;
    badgeColor?: 'emerald' | 'amber' | 'blue';
    icon?: React.ReactNode;
    onClick?: () => void;
    hidden?: boolean;
  };
  type NavGroup = { key: string; label: string; icon: React.ReactNode; smallIcon: React.ReactNode; tint: string; items: NavItem[]; match?: (v: string) => boolean };

  // Every page lives in exactly one section, next to the pages it relates to.
  const navGroups: NavGroup[] = [
    {
      key: 'g-patients',
      label: 'Patients',
      icon: <Users className="h-5 w-5" />,
      smallIcon: <Users className="h-3.5 w-3.5" />,
      tint: 'bg-blue-50 text-blue-600',
      items: [
        { id: 'users', label: 'Patient Directory' },
        { id: 'patient-activity', label: 'Patient Activity', icon: <Activity className="w-3.5 h-3.5 text-emerald-400" /> },
        { id: 'tickets', label: 'Support Tickets' },
        { id: 'ask-mito-workflows', label: 'Ask Expert Queries', badge: 'AI', icon: <Sparkles className="w-3.5 h-3.5 text-indigo-400" /> },
        { id: 'stain-reviews', label: 'Stain Photo Reviews' },
        { id: 'user-feedback', label: 'Feedback & Surveys' },
        { id: 'notifications', label: 'Push Notifications', icon: <Bell className="w-3.5 h-3.5 text-amber-400" /> }
      ]
    },
    {
      key: 'g-consult',
      label: 'Doctors & Appointments',
      icon: <Calendar className="h-5 w-5" />,
      smallIcon: <Stethoscope className="h-3.5 w-3.5" />,
      tint: 'bg-emerald-50 text-emerald-600',
      match: v => v.startsWith('appointments-'),
      items: [
        { id: 'appointments-upcoming', label: 'Upcoming Consultations' },
        { id: 'appointments-calendar', label: 'Calendar View' },
        { id: 'appointments-completed', label: 'Completed' },
        { id: 'appointments-cancelled', label: 'Cancelled' },
        { id: 'doctors-management', label: 'Doctors' },
        { id: 'doctor-portal-direct', label: 'Open Doctor Portal', badge: 'Live', badgeColor: 'emerald', icon: <Stethoscope className="w-3.5 h-3.5 text-emerald-400" />, onClick: launchDoctorPortal, hidden: !handleLaunchDoctorPortal },
        { id: 'screening-tests', label: 'Screening Tests' },
        { id: 'partner-labs', label: 'Partner Labs' },
        { id: 'consultation-analytics', label: 'Consultation Funnel' }
      ]
    },
    {
      key: 'g-shop',
      label: 'Shop & Orders',
      icon: <ShoppingCart className="h-5 w-5" />,
      smallIcon: <ShoppingCart className="h-3.5 w-3.5" />,
      tint: 'bg-amber-50 text-amber-600',
      match: v => v.startsWith('order-mgmt-'),
      items: [
        { id: 'order-mgmt-overview', label: 'Orders Overview', icon: <Package className="w-3.5 h-3.5 text-emerald-400" /> },
        { id: 'order-mgmt-orders', label: 'All Orders & Shipments' },
        { id: 'store-orders', label: 'Order Routing' },
        { id: 'order-mgmt-refunds', label: 'Returns & Refunds' },
        { id: 'order-mgmt-support', label: 'Order Support Inbox' },
        { id: 'product-support', label: 'Product Questions' },
        { id: 'store-products', label: 'Products & Shipping' },
        { id: 'vendors-management', label: 'Vendors' },
        { id: 'amazon-vendor', label: 'Amazon Store', badge: 'Amazon', badgeColor: 'amber' },
        { id: 'store-reports', label: 'Sales Reports' }
      ]
    },
    {
      key: 'g-revenue',
      label: 'Revenue & Billing',
      icon: <DollarSign className="h-5 w-5" />,
      smallIcon: <DollarSign className="h-3.5 w-3.5" />,
      tint: 'bg-sky-50 text-sky-600',
      match: v => v.startsWith('revenue-'),
      items: [
        { id: 'revenue-overview', label: 'Revenue Overview', icon: <TrendingUp className="w-3.5 h-3.5 text-emerald-400" /> },
        { id: 'revenue-invoices', label: 'Invoices & GST', badge: 'GST', badgeColor: 'emerald', icon: <FileText className="w-3.5 h-3.5 text-sky-400" /> },
        { id: 'revenue-transactions', label: 'All Transactions' },
        { id: 'revenue-user-payments', label: 'Payments by Patient' },
        { id: 'revenue-subscriptions', label: 'Subscription Analytics' },
        { id: 'revenue-refunds', label: 'Refunds & Failed' },
        { id: 'plans', label: 'Subscription Plans' },
        { id: 'coupons', label: 'Promo Coupons' },
        { id: 'revenue-settings', label: 'Tax Settings' },
        { id: 'payments', label: 'Payment Gateway & Branding' }
      ]
    },
    {
      key: 'g-content',
      label: 'Content Library',
      icon: <FileText className="h-5 w-5" />,
      smallIcon: <FileText className="h-3.5 w-3.5" />,
      tint: 'bg-violet-50 text-violet-600',
      items: [
        { id: 'foods', label: 'Food Library' },
        { id: 'recFoods', label: 'Recommended Foods' },
        { id: 'videos', label: 'Videos', icon: <Video className="w-3.5 h-3.5 text-blue-400" /> },
        { id: 'guides', label: 'Guides' },
        { id: 'healthInsights', label: 'Health Insights', icon: <Award className="w-3.5 h-3.5 text-purple-400" /> },
        { id: 'faqs', label: 'FAQs', icon: <HelpCircle className="w-3.5 h-3.5 text-slate-400" /> },
        { id: 'indian-cancers', label: 'Cancer Registry' },
        { id: 'founders', label: 'Founders Section' },
        { id: 'legal', label: 'Legal & Policies', icon: <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> }
      ]
    },
    {
      key: 'g-ai',
      label: 'AI & Workflows',
      icon: <Sparkles className="h-5 w-5" />,
      smallIcon: <Sparkles className="h-3.5 w-3.5" />,
      tint: 'bg-pink-50 text-pink-600',
      items: [
        { id: 'aicoach', label: 'AI Coach & Clinical Rules' },
        { id: 'daily-workflows', label: 'Daily Logging Workflows' }
      ]
    },
    {
      key: 'g-system',
      label: 'App Health & Logs',
      icon: <Smartphone className="h-5 w-5" />,
      smallIcon: <Smartphone className="h-3.5 w-3.5" />,
      tint: 'bg-slate-100 text-slate-600',
      match: v => v.startsWith('app-health'),
      items: [
        { id: 'app-health', label: 'App Health Overview', badge: 'Live', badgeColor: 'emerald', icon: <Activity className="w-3.5 h-3.5 text-emerald-400" /> },
        { id: 'app-health/versions', label: 'Version Rules', icon: <Layers className="w-3.5 h-3.5 text-blue-400" /> },
        { id: 'app-health/crashes', label: 'Crashes & ANRs', icon: <ShieldAlert className="w-3.5 h-3.5 text-rose-400" /> },
        { id: 'app-health/telemetry', label: 'Devices & Telemetry' },
        { id: 'reports-analytics', label: 'Clinical Reports Analytics' },
        { id: 'otp-logs', label: 'OTP & Login Logs', icon: <Key className="w-3.5 h-3.5 text-amber-400" /> },
        { id: 'sent-emails', label: 'Sent Emails', icon: <Mail className="w-3.5 h-3.5 text-blue-400" /> },
        { id: 'app-user-terms', label: 'Terms Acceptance Log' },
        { id: 'app-health/store-credentials', label: 'Store Credentials & Keys' }
      ]
    }
  ];

  const groupContainsActive = (g: NavGroup) =>
    g.items.some(it => it.id === activeView || it.id === currentHash) || (g.match ? g.match(activeView) : false);

  // A section the admin opened/closed keeps that choice; otherwise only the section holding the current page is open.
  const isGroupExpanded = (groupKey: string, group?: NavGroup) => {
    if (sidebarSearch.trim()) return true;
    if (openGroups[groupKey] !== undefined) return openGroups[groupKey];
    return group ? groupContainsActive(group) : true;
  };

  return (
    <aside
      className={`h-screen sticky top-0 flex flex-col shrink-0 bg-white text-slate-600 border-r border-slate-200 z-30 transition-[width] duration-200 select-none ${sidebarCollapsed ? 'w-16' : 'w-64'
        }`}
    >
      {/* Brand Header */}
      <div className={`border-b border-slate-200 flex items-center overflow-hidden shrink-0 ${sidebarCollapsed ? 'flex-col justify-center py-3 gap-2' : 'h-14 justify-between px-4 gap-2'
        }`}>
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
            {paymentConfig?.appLogoUrl ? (
              <img src={paymentConfig.appLogoUrl} alt="Logo" className="h-5 w-5 object-contain rounded-md" />
            ) : (
              <Activity className="h-4.5 w-4.5 text-white" />
            )}
          </div>
          {!sidebarCollapsed && (
            <div className="min-w-0">
              <h1 className="text-sm font-semibold text-slate-900 leading-tight truncate">
                {paymentConfig?.appName || 'Mito_Reboot'}
              </h1>
              <span className="block text-[11px] text-slate-500">
                Admin console
              </span>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          className="text-slate-400 hover:text-slate-700 flex items-center justify-center h-7 w-7 rounded-md hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      </div>

      {/* Quick Menu Filter Input (Visible when expanded) */}
      {!sidebarCollapsed && (
        <div className="px-3 pt-3 pb-1 shrink-0">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={sidebarSearch}
              onChange={e => setSidebarSearch(e.target.value)}
              placeholder="Find a page…"
              className="w-full pl-8 pr-7 h-8 bg-white text-[13px] text-slate-700 placeholder-slate-400 rounded-lg border border-slate-200 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition"
            />
            {sidebarSearch && (
              <button
                type="button"
                onClick={() => setSidebarSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Scrollable Navigation Body */}
      <nav className={`admin-scroll flex-1 min-h-0 overflow-y-auto overscroll-contain ${sidebarCollapsed ? 'py-3 px-2 space-y-1.5 flex flex-col items-center' : 'px-3 py-3 space-y-0.5'
        }`}>
        {sidebarCollapsed ? (
          /* COLLAPSED ICON DOCK: one icon per section, opening its first page */
          <>
            {renderCollapsedIconItem('dashboard', 'Dashboard Overview', <LayoutDashboard className="h-5 w-5" />)}
            <div className="w-8 h-px bg-slate-200 my-1" />
            {navGroups.map(g => renderCollapsedIconItem(
              g.items[0].id,
              g.label,
              g.icon,
              () => groupContainsActive(g),
              undefined
            ))}
          </>
        ) : (
          /* EXPANDED ACCORDION: related pages grouped together; only the open section is expanded by default */
          <>
            <div className="pb-2">
              <button
                type="button"
                onClick={() => handleNavClick('dashboard')}
                className={`w-full flex items-center gap-2.5 px-2 h-9 rounded-md text-[13px] transition-colors cursor-pointer ${activeView === 'dashboard'
                    ? 'bg-blue-50 text-blue-700 font-semibold'
                    : 'hover:bg-slate-50 text-slate-700 hover:text-slate-900 font-medium'
                  }`}
              >
                <span className={`flex h-6 w-6 items-center justify-center rounded-md ${activeView === 'dashboard' ? 'bg-blue-600 text-white' : 'bg-blue-50 text-blue-600'}`}>
                  <LayoutDashboard className="h-3.5 w-3.5 shrink-0" />
                </span>
                <span>Dashboard</span>
              </button>
            </div>

            {navGroups.map(g => {
              const visibleItems = g.items.filter(it => !it.hidden);
              const query = sidebarSearch.trim().toLowerCase();
              if (query && !visibleItems.some(it => it.label.toLowerCase().includes(query) || it.id.toLowerCase().includes(query))) return null;
              const expanded = isGroupExpanded(g.key, g);
              return (
                <div key={g.key}>
                  <button
                    type="button"
                    onClick={() => toggleGroup(g.key, expanded)}
                    aria-expanded={expanded}
                    className={`w-full flex items-center justify-between px-2 h-9 rounded-md transition-colors cursor-pointer hover:bg-slate-50 ${groupContainsActive(g) ? 'text-slate-900' : 'text-slate-700'}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${g.tint}`}>{g.smallIcon}</span>
                      <span className={`text-[13px] truncate ${groupContainsActive(g) ? 'font-semibold' : 'font-medium'}`}>{g.label}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <ChevronDown className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} />
                    </div>
                  </button>
                  {expanded && (
                    <div className="ml-[19px] pl-2 border-l border-slate-200 space-y-px py-1 mb-1">
                      {visibleItems.map(it => renderSubItem(it.id, it.label, it.badge, it.badgeColor || 'blue', it.icon, it.onClick))}
                    </div>
                  )}
                </div>
              );
            })}
          </>
        )}
      </nav>

      {/* User Profile & Sign Out Footer (Always Pinned to Bottom) */}
      <div className={`border-t border-slate-200 shrink-0 mt-auto ${sidebarCollapsed ? 'p-2 flex flex-col items-center gap-1.5' : 'px-3 py-3 flex items-center gap-2'
        }`}>
        {sidebarCollapsed ? (
          <div
            className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-semibold text-xs flex items-center justify-center shrink-0"
            title={brandName(admin?.name) || 'Administrator'}
          >
            {brandName(admin?.name).charAt(0).toUpperCase() || 'A'}
          </div>
        ) : (
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-semibold text-xs flex items-center justify-center shrink-0">
              {brandName(admin?.name).charAt(0).toUpperCase() || 'A'}
            </div>
            <div className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold text-slate-900 truncate leading-tight">
                {brandName(admin?.name) || 'Administrator'}
              </span>
              <span className="block text-[11px] text-slate-500 truncate">
                {admin?.role === 'SuperAdmin' ? 'Super admin' : (admin?.role || 'Admin')}
              </span>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={logout}
          className="rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer flex items-center justify-center w-8 h-8 shrink-0"
          title="Sign out"
          aria-label="Sign out"
        >
          <LogOut className="h-4 w-4 shrink-0" />
        </button>
      </div>
    </aside>
  );
};
