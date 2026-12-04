import {
  Users, LayoutDashboard, Utensils, ShieldAlert, Activity, CreditCard, Bot, BarChart3, History, Smartphone,
  Stethoscope, Package, Crown, Clock, Mail, FileText, Receipt, TrendingUp, Layers, Compass, Calendar, ShoppingCart
} from 'lucide-react';
import type { AdminNavCatalogItem } from '../types/adminNav';

// Catalog of admin pages searchable from the global command palette
export 
const ADMIN_NAV_PAGES: AdminNavCatalogItem[] = [
  {
    id: 'app-health-versions',
    title: 'Version Enforcement Rules',
    subtitle: 'Configure minimum required versions & force update locks for Android & iOS',
    category: 'System & Apps',
    keywords: ['app health', 'version rules', 'force update', 'versions', 'v6.1.9', 'minimum version', 'google play', 'app store', 'update url', 'block outdated'],
    icon: 'Layers',
    view: 'app-health',
    badge: 'v6.1.9'
  },
  {
    id: 'app-health-crashes',
    title: 'Crash & ANR Diagnostics',
    subtitle: 'Real-time crash dumps, stack traces, and App Store / Play Store ANR tracking',
    category: 'System & Apps',
    keywords: ['app health', 'crash', 'anr', 'crashes', 'freeze', 'exceptions', 'stack trace', 'sigabrt', 'error logs'],
    icon: 'ShieldAlert',
    view: 'app-health'
  },
  {
    id: 'app-health-telemetry',
    title: 'Mobile Telemetry & Device Stats',
    subtitle: 'Live device models, active OS versions, and SMS delivery latency analytics',
    category: 'System & Apps',
    keywords: ['app health', 'telemetry', 'device', 'android', 'ios', 'sms logs', 'otp delivery', 'fast2sms', 'firebase auth'],
    icon: 'Smartphone',
    view: 'app-health'
  },
  {
    id: 'app-health-overview',
    title: 'App Health Engine Overview',
    subtitle: 'Central hub for version gating, crashes, telemetry, and store credentials',
    category: 'System & Apps',
    keywords: ['app health', 'health engine', 'system status', 'mobile app health', 'performance', 'production status'],
    icon: 'Activity',
    view: 'app-health',
    badge: 'Live'
  },
  {
    id: 'revenue-overview',
    title: 'Revenue & Business Analytics',
    subtitle: 'Real-time ARR, MRR, churn rate, gross collections, and bank settlements',
    category: 'Finance & Analytics',
    keywords: ['revenue', 'business analytics', 'finance', 'mrr', 'arr', 'churn', 'collections', 'bank settlement', 'gross revenue'],
    icon: 'TrendingUp',
    view: 'revenue-overview',
    badge: 'Real-Time'
  },
  {
    id: 'revenue-subscriptions',
    title: 'Subscriptions & Churn Intelligence',
    subtitle: 'Active premium members, auto-renewal rates, and subscription cycle history',
    category: 'Finance & Analytics',
    keywords: ['subscriptions', 'membership', 'premium plan', 'renewal', 'churn rate', 'annual plan', 'monthly plan', 'subscriber'],
    icon: 'Crown',
    view: 'revenue-subscriptions'
  },
  {
    id: 'revenue-transactions',
    title: 'All Revenue Transactions',
    subtitle: 'Consolidated transaction ledger across shop, appointments, and subscriptions',
    category: 'Finance & Analytics',
    keywords: ['transactions', 'payments', 'refunds', 'settlements', 'razorpay', 'cashfree', 'transaction id'],
    icon: 'CreditCard',
    view: 'revenue-transactions'
  },
  {
    id: 'revenue-user-payments',
    title: 'User Payments & Invoices',
    subtitle: 'Patient payment history, GST breakdown, and PDF tax invoice generation',
    category: 'Finance & Analytics',
    keywords: ['user payments', 'invoices', 'receipts', 'tax invoices', 'billing', 'gst', 'download invoice'],
    icon: 'Receipt',
    view: 'revenue-user-payments'
  },
  {
    id: 'revenue-ask-mito',
    title: 'Ask Mito AI Consultations Revenue',
    subtitle: 'Micro-consultation revenue generated via the AI lifestyle assistant',
    category: 'Finance & Analytics',
    keywords: ['ask mito revenue', 'ai consultations', 'ask expert', 'micro consultation', 'tokens'],
    icon: 'Bot',
    view: 'revenue-ask-mito'
  },
  {
    id: 'dashboard',
    title: 'System Dashboard',
    subtitle: 'Real-time overview of active patients, revenue, meal logs, and bookings',
    category: 'Navigation',
    keywords: ['dashboard', 'home', 'overview', 'system stats', 'patient counter', 'today schedule'],
    icon: 'LayoutDashboard',
    view: 'dashboard'
  },
  {
    id: 'users',
    title: 'Users & Patients Directory',
    subtitle: 'Search, inspect patient health files, grant subscriptions, and manage accounts',
    category: 'Patients',
    keywords: ['users', 'patients', 'patient list', 'members', 'accounts', 'user directory', 'grant subscription', 'phone search'],
    icon: 'Users',
    view: 'users'
  },
  {
    id: 'patient-activity',
    title: 'Live Patient Activity Feed',
    subtitle: 'Real-time continuous stream of glucose readings, meals, and symptom logs',
    category: 'Patients',
    keywords: ['patient activity', 'glucose', 'food log', 'meal photos', 'live activity', 'symptoms', 'fasting timer'],
    icon: 'Utensils',
    view: 'patient-activity'
  },
  {
    id: 'doctors-management',
    title: 'Specialist Doctors & Clinicians',
    subtitle: 'Manage specialist directory, approval states, schedules, and clinical notes',
    category: 'Clinical',
    keywords: ['doctors', 'specialists', 'physicians', 'clinical roster', 'consultants', 'doctor management', 'add doctor'],
    icon: 'Stethoscope',
    view: 'doctors-management'
  },
  {
    id: 'appointments-calendar',
    title: 'Appointments Calendar',
    subtitle: 'Interactive monthly, weekly, and daily view of booked doctor consultations',
    category: 'Clinical',
    keywords: ['calendar', 'appointments calendar', 'schedule', 'doctor bookings', 'consultation slots'],
    icon: 'Calendar',
    view: 'appointments-calendar'
  },
  {
    id: 'appointments-upcoming',
    title: 'Upcoming Consultations',
    subtitle: 'Confirmed appointments scheduled for today and future clinical slots',
    category: 'Clinical',
    keywords: ['upcoming appointments', 'pending visits', 'scheduled sessions', 'google meet'],
    icon: 'Clock',
    view: 'appointments-upcoming'
  },
  {
    id: 'store-products',
    title: 'Health Store Catalog & Products',
    subtitle: 'CGM sensors, dietary supplements, test kits, and inventory management',
    category: 'Store & Products',
    keywords: ['products', 'store', 'shop catalog', 'cgm sensor', 'supplements', 'pricing', 'inventory', 'add product'],
    icon: 'Package',
    view: 'store-products'
  },
  {
    id: 'store-orders',
    title: 'Customer Orders Management',
    subtitle: 'Track order fulfillment, payment status, dispatch, and delivery tracking',
    category: 'Store & Products',
    keywords: ['store orders', 'orders', 'shipping', 'customer orders', 'dispatch', 'tracking', 'delivered'],
    icon: 'ShoppingCart',
    view: 'store-orders'
  },
  {
    id: 'vendors-management',
    title: 'Suppliers & Vendors Directory',
    subtitle: 'Vendor credentials, order dispatch assignments, and settlement history',
    category: 'Store & Products',
    keywords: ['vendors', 'suppliers', 'merchants', 'fulfillment partners', 'vendor management'],
    icon: 'Users',
    view: 'vendors-management'
  },
  {
    id: 'partner-labs',
    title: 'Partner Diagnostic Labs',
    subtitle: 'Diagnostic lab network for home blood collections and lab test bookings',
    category: 'Clinical',
    keywords: ['partner labs', 'diagnostics', 'blood test', 'pathology labs', 'lab bookings'],
    icon: 'Activity',
    view: 'partner-labs'
  },
  {
    id: 'screening-tests',
    title: 'Cancer Screening Packages',
    subtitle: 'Configured preventive cancer screening blood markers and packages',
    category: 'Clinical',
    keywords: ['cancer screening', 'screening tests', 'preventive blood tests', 'lab tests'],
    icon: 'ShieldAlert',
    view: 'screening-tests'
  },
  {
    id: 'indian-cancers',
    title: 'Cancer Prevention Protocols',
    subtitle: 'Clinical guidelines, organ-specific symptoms, and restorative lifestyle tips',
    category: 'Clinical',
    keywords: ['cancer protocols', 'oncology', 'indian cancers', 'preventive lifestyle', 'tumor markers'],
    icon: 'FileText',
    view: 'indian-cancers'
  },
  {
    id: 'reports-analytics',
    title: 'Clinical Reports & Population Health',
    subtitle: 'Patient glucose variance, adherence distributions, and clinical trends',
    category: 'Finance & Analytics',
    keywords: ['reports analytics', 'clinical reports', 'population health', 'glucose variance', 'fasting trends'],
    icon: 'BarChart3',
    view: 'reports-analytics'
  },
  {
    id: 'otp-logs',
    title: 'OTP & Authentication Logs',
    subtitle: 'SMS verification logs, latency metrics, and failure diagnostics',
    category: 'System & Apps',
    keywords: ['otp logs', 'sms logs', 'verification codes', 'auth logs', 'login attempts'],
    icon: 'History',
    view: 'otp-logs'
  },
  {
    id: 'sent-emails',
    title: 'Sent Emails to Users',
    subtitle: 'Outbound Brevo/Titan SMTP email logs, full content preview, and resend history',
    category: 'System & Apps',
    keywords: ['sent emails', 'brevo', 'titan', 'email logs', 'user emails', 'smtp delivery', 'mail preview', 'outbound emails'],
    icon: 'Mail',
    view: 'sent-emails'
  }
];

export const renderSearchNavIcon = (icon: string, className: string = "w-4 h-4") => {
  switch (icon) {
    case 'Layers': return <Layers className={className} />;
    case 'ShieldAlert': return <ShieldAlert className={className} />;
    case 'Smartphone': return <Smartphone className={className} />;
    case 'Activity': return <Activity className={className} />;
    case 'TrendingUp': return <TrendingUp className={className} />;
    case 'Crown': return <Crown className={className} />;
    case 'CreditCard': return <CreditCard className={className} />;
    case 'Receipt': return <Receipt className={className} />;
    case 'Bot': return <Bot className={className} />;
    case 'LayoutDashboard': return <LayoutDashboard className={className} />;
    case 'Users': return <Users className={className} />;
    case 'Utensils': return <Utensils className={className} />;
    case 'Stethoscope': return <Stethoscope className={className} />;
    case 'Calendar': return <Calendar className={className} />;
    case 'Clock': return <Clock className={className} />;
    case 'Package': return <Package className={className} />;
    case 'ShoppingCart': return <ShoppingCart className={className} />;
    case 'FileText': return <FileText className={className} />;
    case 'BarChart3': return <BarChart3 className={className} />;
    case 'History': return <History className={className} />;
    case 'Mail': return <Mail className={className} />;
    default: return <Compass className={className} />;
  }
};
