import React, { useState, useEffect } from 'react';
import { InteractiveCGMSimulator } from './components/InteractiveCGMSimulator';
import { FeatureBentoGrid } from './components/FeatureBentoGrid';
import { InteractiveBreathworkPacer } from './components/InteractiveBreathworkPacer';
import { QRCodeModal } from './components/QRCodeModal';
import { SocialProofStats } from './components/SocialProofStats';
import { BiomarkerTransformationShowcase } from './components/BiomarkerTransformationShowcase';
import { HeroAppShowcase } from './components/HeroAppShowcase';
import {
  Smartphone,
  Activity,
  Sparkles,
  Play,
  Mail,
  User,
  Phone,
  Stethoscope,
  ShoppingCart,
  BrainCircuit,
  Globe,
  Wind,
  Heart,
  ShieldCheck,
  CheckCircle2,
  Languages,
  ChevronRight,
  ArrowRight,
  HeartPulse,
  Smile,
  Menu,
  X,
  Flame,
  TestTube,
  Video,
  Award,
  ChevronDown,
  QrCode,
  Search,
  Lock,
  Crown
} from 'lucide-react';

const CURRENT_APP_VERSION = 'v6.4.6';

const getEmbedUrl = (url: string) => {
  if (!url) return '';
  if (url.includes('youtube.com/watch?v=')) {
    return url.replace('watch?v=', 'embed/').split('&')[0];
  }
  if (url.includes('youtu.be/')) {
    return url.replace('youtu.be/', 'youtube.com/embed/').split('?')[0];
  }
  return url;
};

// Reusable Brand Name component with styled TM symbol
export const BrandName: React.FC<{
  appName?: string;
  className?: string;
  supClassName?: string;
  showTM?: boolean;
}> = ({
  appName = 'Mito_Reboot',
  className = '',
  supClassName = 'text-[0.6em] font-extrabold text-blue-600 ml-0.5 -top-1.5 relative select-none leading-none tracking-normal',
  showTM = true
}) => {
  const formatted = appName || 'Mito_Reboot';
  return (
    <span className={`inline-flex items-baseline font-inherit ${className}`}>
      <span>{formatted}</span>
      {showTM && <sup className={supClassName}>TM</sup>}
    </span>
  );
};

export default function App() {
  const getInitialTab = (): 'home' | 'privacy-policy' | 'terms-and-conditions' => {
    if (typeof window === 'undefined') return 'home'; // build-time prerender
    const path = window.location.pathname.toLowerCase();
    if (path.includes('privacy')) return 'privacy-policy';
    if (path.includes('terms')) return 'terms-and-conditions';
    return 'home';
  };

  const [activeTab, setActiveTab] = useState<'home' | 'privacy-policy' | 'terms-and-conditions'>(getInitialTab());
  const [showQRModal, setShowQRModal] = useState<boolean>(false);

  // Capture the landing URL once, before any effect can rewrite it (deep links like /open?target=x)
  const [initialLocation] = useState(() =>
    typeof window === 'undefined'
      ? { pathname: '/', search: '' }
      : { pathname: window.location.pathname, search: window.location.search }
  );
  const isDeepLinkPath = (p: string) => {
    const lp = p.toLowerCase();
    return lp.startsWith('/open') || lp === '/app' || lp === '/app/';
  };

  // Sync URL with tab state so the links are shareable
  useEffect(() => {
    const path = activeTab === 'home' ? '/' : `/${activeTab}`;
    const current = window.location.pathname;
    // Never rewrite deep-link landing URLs (/open, /open-app, /app)
    if (activeTab === 'home' && isDeepLinkPath(current)) return;
    // /privacy-policy.html etc. already represent the same tab
    if (current === path || current === `${path}.html`) return;
    window.history.pushState({}, '', path);
  }, [activeTab]);

  // Browser back/forward: map the path back to a tab
  useEffect(() => {
    const onPopState = () => {
      const path = window.location.pathname.toLowerCase();
      if (path.includes('privacy')) setActiveTab('privacy-policy');
      else if (path.includes('terms')) setActiveTab('terms-and-conditions');
      else setActiveTab('home');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Per-page <title>, description and canonical URL (the home page keeps the SEO tags from index.html)
  useEffect(() => {
    const pages = {
      'home': {
        title: 'Mito Reboot™ | CGM Glucose Tracking, AI Food Scan & Preventive Health App (India)',
        description: 'Mito Reboot™ is a preventive-health app for India: analyse FreeStyle Libre CGM glucose spikes, scan meals with AI, book at-home blood tests and specialist video consults, and practise vagus-nerve breathwork. In English, Tamil, Telugu, Kannada & Hindi.',
        path: '/'
      },
      'privacy-policy': {
        title: 'Privacy Policy | Mito Reboot™',
        description: 'How Mito Reboot™ collects, uses, stores and protects your personal and health data.',
        path: '/privacy-policy.html'
      },
      'terms-and-conditions': {
        title: 'Terms and Conditions | Mito Reboot™',
        description: 'Terms and conditions for using the Mito Reboot™ app and website.',
        path: '/terms-and-conditions.html'
      }
    } as const;
    const page = pages[activeTab];
    document.title = page.title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', page.description);
    const url = `https://www.mitoreboot.in${page.path}`;
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', url);
    document.querySelector('meta[property="og:url"]')?.setAttribute('content', url);
  }, [activeTab]);

  // Deep-link auto launcher if arriving on /open, /open-app, or /app
  useEffect(() => {
    if (isDeepLinkPath(initialLocation.pathname)) {
      const searchParams = new URLSearchParams(initialLocation.search);
      const target = searchParams.get('target') || searchParams.get('screen') || searchParams.get('tab') || searchParams.get('path') || '';
      openAppOrStore(target);
    }
  }, []);

  // Dynamic Data States
  const [privacyData, setPrivacyData] = useState<string>('Loading privacy policy...');
  const [termsData, setTermsData] = useState<string>('Loading terms of service...');
  const [faqsData, setFaqsData] = useState<any[]>([]);
  const [foundersData, setFoundersData] = useState<any[]>([]);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);
  const [faqSearchQuery, setFaqSearchQuery] = useState<string>('');
  const [activeFaqCategory, setActiveFaqCategory] = useState<'all' | 'cgm' | 'consult' | 'diet' | 'plans'>('all');

  const handleTrySimulator = (e: React.MouseEvent) => {
    e.preventDefault();
    const el = document.getElementById('cgm-simulator');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Smart Deep-Link: Opens app if installed on device, otherwise falls back to App Store / Google Play
  const openAppOrStore = (path = '') => {
    // Encode each path segment so query-supplied targets can't inject into the scheme/intent URL
    const cleanPath = path.replace(/^\//, '').split('/').map(encodeURIComponent).join('/');
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
    const isAndroid = /Android/.test(navigator.userAgent);

    const appSchemeUrl = cleanPath ? `mitoreboot://${cleanPath}` : 'mitoreboot://home';
    const appStoreUrl = 'https://apps.apple.com/in/app/mito-reboot/id6783705985';
    const playStoreUrl = 'https://play.google.com/store/apps/details?id=com.mitoreboot.app';

    if (isAndroid) {
      // Android Intent scheme launches the installed package, or automatically falls back to browser fallback url
      const fallbackParam = encodeURIComponent(playStoreUrl);
      const intentUrl = `intent://${cleanPath}#Intent;scheme=mitoreboot;package=com.mitoreboot.app;S.browser_fallback_url=${fallbackParam};end`;
      window.location.href = intentUrl;
      return;
    }

    if (isIOS) {
      const startTime = Date.now();
      window.location.href = appSchemeUrl;
      setTimeout(() => {
        // If still on the browser page after timeout, app is not installed
        if (Date.now() - startTime < 2500) {
          window.location.href = appStoreUrl;
        }
      }, 1500);
      return;
    }

    // Desktop or other browser
    const startTime = Date.now();
    window.location.href = appSchemeUrl;
    setTimeout(() => {
      if (Date.now() - startTime < 2000) {
        window.open(playStoreUrl, '_blank');
      }
    }, 1200);
  };

  // Active Disease Module Tab
  const [activeModule, setActiveModule] = useState<'cancer' | 'parkinson' | 'diabetes' | 'cardiac' | 'hypertension' | 'pcod' | 'longevity'>('cancer');

  // Active Regional Language Preview
  const [previewLanguage, setPreviewLanguage] = useState<'en' | 'ta' | 'te' | 'kn' | 'hi'>('en');

  const [branding, setBranding] = useState({
    appName: 'Mito_Reboot',
    appTagline: 'Preventive Lifestyle App',
    appLogoUrl: ''
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        const baseUrl = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5001/api' : 'https://api.mitoreboot.in/api');
        const [fq, config, fnd] = await Promise.all([
          fetch(`${baseUrl}/faqs?platform=Website`).then(r => r.json()).catch(() => []),
          fetch(`${baseUrl}/config/public`).then(r => r.json()).catch(() => ({})),
          fetch(`${baseUrl}/founders`).then(r => r.json()).catch(() => [])
        ]);
        setFaqsData(fq && fq.length > 0 ? fq : defaultFaqs);
        setFoundersData(fnd);
        if (config.appName) {
          const tagline = (!config.appTagline || config.appTagline === 'The circadian fasting app' || config.appTagline === 'Preventive Lifestyle & Cellular Health') ? 'Preventive Lifestyle App' : config.appTagline;
          setBranding({
            appName: config.appName,
            appTagline: tagline,
            appLogoUrl: config.appLogoUrl || ''
          });
        }
      } catch (err) {
        console.error('Failed to load dynamic content', err);
        setFaqsData(defaultFaqs);
      }
    };
    fetchData();
  }, []);

  // Legal documents are only fetched when their tab is actually shown
  const [loadedLegal, setLoadedLegal] = useState<{ privacy: boolean; terms: boolean }>({ privacy: false, terms: false });
  useEffect(() => {
    const isPrivacy = activeTab === 'privacy-policy';
    const isTerms = activeTab === 'terms-and-conditions';
    if ((!isPrivacy && !isTerms) || (isPrivacy && loadedLegal.privacy) || (isTerms && loadedLegal.terms)) return;
    const baseUrl = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5001/api' : 'https://api.mitoreboot.in/api');
    const docType = isPrivacy ? 'PrivacyPolicy' : 'TermsOfService';
    let cancelled = false;
    fetch(`${baseUrl}/legal/${docType}`)
      .then(r => r.json())
      .catch(() => ({ content: '' }))
      .then((doc: any) => {
        if (cancelled || !doc?.content) return;
        if (isPrivacy) setPrivacyData(doc.content); else setTermsData(doc.content);
        setLoadedLegal(prev => (isPrivacy ? { ...prev, privacy: true } : { ...prev, terms: true }));
      });
    return () => { cancelled = true; };
  }, [activeTab, loadedLegal.privacy, loadedLegal.terms]);

  // Contact Form State
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMobile, setContactMobile] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [formSuccess, setFormSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const baseUrl = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5001/api' : 'https://api.mitoreboot.in/api');
      const res = await fetch(`${baseUrl}/support`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: contactName, email: contactEmail, mobile: contactMobile, question: contactMessage })
      });
      if (res.ok) {
        setFormSuccess(true);
        setContactName('');
        setContactEmail('');
        setContactMobile('');
        setContactMessage('');
        setTimeout(() => setFormSuccess(false), 4000);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  if (activeTab === 'privacy-policy') {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
        <Header activeTab={activeTab} onTabChange={setActiveTab} branding={branding} foundersCount={0} onOpenApp={openAppOrStore} />
        <main className="flex-grow max-w-4xl mx-auto w-full px-6 py-12 bg-white rounded-3xl border border-slate-200/80 shadow-soft mt-8 mb-12">
          <div className="border-b border-slate-100 pb-4 mb-6 flex items-center justify-between">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Privacy Policy for <BrandName appName={branding.appName} />
            </h1>
            <span className="text-xs font-bold px-3 py-1 bg-blue-50 text-blue-700 rounded-full">{CURRENT_APP_VERSION} Legal</span>
          </div>
          <div
            className="text-xs sm:text-sm text-slate-600 leading-relaxed font-medium space-y-4 prose max-w-none"
            dangerouslySetInnerHTML={{ __html: privacyData }}
          />
        </main>
        <Footer onTabChange={setActiveTab} branding={branding} hasFounders={false} />
      </div>
    );
  }

  if (activeTab === 'terms-and-conditions') {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
        <Header activeTab={activeTab} onTabChange={setActiveTab} branding={branding} foundersCount={0} onOpenApp={openAppOrStore} />
        <main className="flex-grow max-w-4xl mx-auto w-full px-6 py-12 bg-white rounded-3xl border border-slate-200/80 shadow-soft mt-8 mb-12">
          <div className="border-b border-slate-100 pb-4 mb-6 flex items-center justify-between">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Terms & Conditions for <BrandName appName={branding.appName} />
            </h1>
            <span className="text-xs font-bold px-3 py-1 bg-blue-50 text-blue-700 rounded-full">{CURRENT_APP_VERSION} Legal</span>
          </div>
          <div
            className="text-xs sm:text-sm text-slate-600 leading-relaxed font-medium space-y-4 prose max-w-none"
            dangerouslySetInnerHTML={{ __html: termsData }}
          />
        </main>
        <Footer onTabChange={setActiveTab} branding={branding} hasFounders={false} />
      </div>
    );
  }

  return (
    <div className="bg-white min-h-screen flex flex-col justify-between selection:bg-blue-600 selection:text-white">
      {/* Sticky Header Navigation */}
      <Header activeTab={activeTab} onTabChange={setActiveTab} branding={branding} foundersCount={foundersData.length} onOpenApp={openAppOrStore} />

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-blue-50/70 via-indigo-50/20 to-white pt-10 pb-16 px-4 sm:px-6 md:pt-16 md:pb-24">
        {/* Floating Glowing Ambient Orbs */}
        <div className="absolute top-10 left-1/4 w-96 h-96 bg-blue-400/20 rounded-full filter blur-3xl pointer-events-none animate-pulse-subtle"></div>
        <div className="absolute top-1/3 right-10 w-80 h-80 bg-teal-400/15 rounded-full filter blur-3xl pointer-events-none animate-pulse-subtle"></div>

        <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-10 lg:gap-8 items-center relative z-10">
          <div className="lg:col-span-7 space-y-6 text-left">
            {/* Spotlight Release Pill */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/95 border border-blue-200/80 shadow-xs backdrop-blur-md">
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600"></span>
              </span>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-blue-900">
                {CURRENT_APP_VERSION} Live
              </span>
              <span className="text-slate-300">•</span>
              <span className="text-[11px] font-bold text-slate-600">
                Cellular Balance • Abbott CGM • Specialist Care • At-Home Blood Tests
              </span>
            </div>

            {/* Main Headline */}
            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-slate-900 tracking-tight leading-[1.12]">
              Your Cellular Health & Longevity Platform with{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-indigo-600 to-teal-600">
                <BrandName appName={branding.appName} />
              </span>
            </h1>

            {/* Description */}
            <p className="text-base sm:text-lg text-slate-600 font-medium leading-relaxed max-w-2xl">
              Understand your metabolic health, track real-time Abbott FreeStyle Libre CGM glucose spikes, consult certified radiation oncologists & lifestyle physicians, practice vagus breathwork, and build healthier daily habits.
            </p>

            {/* Key feature pills */}
            <div className="flex flex-wrap gap-2 pt-1 text-xs font-bold text-slate-700">
              <span className="px-3 py-1.5 rounded-xl bg-slate-100/90 border border-slate-200/70 flex items-center gap-1.5 shadow-2xs">
                <CheckCircle2 className="h-3.5 w-3.5 text-blue-600" />
                Damage vs Repair Engine
              </span>
              <span className="px-3 py-1.5 rounded-xl bg-slate-100/90 border border-slate-200/70 flex items-center gap-1.5 shadow-2xs">
                <Activity className="h-3.5 w-3.5 text-teal-600" />
                Abbott CGM Spikes
              </span>
              <span className="px-3 py-1.5 rounded-xl bg-slate-100/90 border border-slate-200/70 flex items-center gap-1.5 shadow-2xs">
                <Video className="h-3.5 w-3.5 text-emerald-600" />
                Doctor Tele-Consultations
              </span>
              <span className="px-3 py-1.5 rounded-xl bg-slate-100/90 border border-slate-200/70 flex items-center gap-1.5 shadow-2xs">
                <TestTube className="h-3.5 w-3.5 text-purple-600" />
                Home Diagnostic Tests
              </span>
              <span className="px-3 py-1.5 rounded-xl bg-slate-100/90 border border-slate-200/70 flex items-center gap-1.5 shadow-2xs">
                <Wind className="h-3.5 w-3.5 text-indigo-600" />
                Vagus Breathwork
              </span>
              <span className="px-3 py-1.5 rounded-xl bg-slate-100/90 border border-slate-200/70 flex items-center gap-1.5 shadow-2xs">
                <Languages className="h-3.5 w-3.5 text-rose-600" />
                5 Regional Languages
              </span>
            </div>

            {/* App Store Download & Try in App Badges */}
            <div className="flex flex-wrap items-center gap-3 pt-3">
              <button
                type="button"
                onClick={() => openAppOrStore()}
                className="group bg-gradient-to-r from-blue-600 via-indigo-600 to-teal-600 hover:from-blue-700 hover:to-indigo-700 text-white px-5 py-3 rounded-2xl flex items-center space-x-3 transition-all duration-200 shadow-card hover:translate-y-[-2px] cursor-pointer"
                title="Opens the Mito Reboot app directly if installed on your phone"
              >
                <Smartphone className="h-5 w-5 text-white group-hover:scale-110 transition-transform" />
                <div className="text-left">
                  <span className="text-[10px] text-blue-100 block font-bold uppercase tracking-wider leading-tight">Installed on phone?</span>
                  <span className="text-sm font-black block leading-none">Try in App</span>
                </div>
              </button>

              <a
                href="https://apps.apple.com/in/app/mito-reboot/id6783705985"
                target="_blank"
                rel="noopener noreferrer"
                className="group bg-slate-950 hover:bg-slate-800 text-white px-5 py-3 rounded-2xl flex items-center space-x-3 transition-all duration-200 shadow-card hover:translate-y-[-2px] border border-slate-800"
              >
                <Smartphone className="h-5 w-5 text-white group-hover:scale-105 transition-transform" />
                <div className="text-left">
                  <span className="text-[10px] text-slate-400 block font-bold uppercase tracking-wider leading-tight">Download on the</span>
                  <span className="text-sm font-bold block leading-none">App Store</span>
                </div>
              </a>

              <a
                href="https://play.google.com/store/apps/details?id=com.mitoreboot.app"
                target="_blank"
                rel="noopener noreferrer"
                className="group bg-slate-950 hover:bg-slate-800 text-white px-5 py-3 rounded-2xl flex items-center space-x-3 transition-all duration-200 shadow-card hover:translate-y-[-2px] border border-slate-800"
              >
                <Play className="h-5 w-5 fill-white text-white group-hover:scale-105 transition-transform" />
                <div className="text-left">
                  <span className="text-[10px] text-slate-400 block font-bold uppercase tracking-wider leading-tight">Get it on</span>
                  <span className="text-sm font-bold block leading-none">Google Play</span>
                </div>
              </a>

              <button
                type="button"
                onClick={() => setShowQRModal(true)}
                className="px-4 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 text-slate-700 hover:text-blue-600 bg-white hover:bg-slate-50 border border-slate-200/90 shadow-soft"
                title="Scan QR Code to download on mobile"
              >
                <QrCode className="h-4 w-4 text-blue-600" />
                <span>Scan QR</span>
              </button>

              <button
                type="button"
                onClick={handleTrySimulator}
                className="px-5 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 text-slate-700 hover:text-blue-600 bg-white hover:bg-slate-50 border border-slate-200/90 shadow-soft"
              >
                <Sparkles className="h-4 w-4 text-blue-500" />
                <span>Explore Live CGM</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-3 text-xs font-medium text-slate-500 pt-1">
              <div className="flex -space-x-2">
                <span className="inline-block h-6 w-6 rounded-full ring-2 ring-white bg-blue-500 text-white text-[10px] font-bold flex items-center justify-center">M</span>
                <span className="inline-block h-6 w-6 rounded-full ring-2 ring-white bg-teal-500 text-white text-[10px] font-bold flex items-center justify-center">R</span>
                <span className="inline-block h-6 w-6 rounded-full ring-2 ring-white bg-indigo-500 text-white text-[10px] font-bold flex items-center justify-center">C</span>
              </div>
              <span className="text-[11px]">Clinical oncology backing • Abbott FreeStyle Libre telemetry • End-to-end encrypted</span>
            </div>
          </div>

          {/* Modern Interactive Mobile Showcase */}
          <div className="lg:col-span-5 flex justify-center relative">
            <HeroAppShowcase appName={branding.appName} />
          </div>
        </div>
      </section>

      {/* Social Proof Stats Bar */}
      <SocialProofStats />

      {/* "What's New in v6.0.3" Highlights Banner */}
      <section className="bg-gradient-to-r from-blue-700 via-indigo-700 to-purple-800 text-white py-5 px-4 shadow-sm">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-white/20 rounded-xl backdrop-blur-md shrink-0">
              <Sparkles className="h-5 w-5 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-widest bg-white/20 px-2 py-0.5 rounded">
                  What's New in {CURRENT_APP_VERSION}
                </span>
                <span className="text-xs font-bold text-amber-200">Live on iOS & Android</span>
              </div>
              <p className="text-xs sm:text-sm font-bold text-white/95 mt-0.5">
                Oncologist & Lifestyle Doctor Tele-Consultations • At-Home Blood Lab Testing • Standardized ₹ INR Store • Non-Stick Cookware Toxic Risk Audit
              </p>
            </div>
          </div>
          <a
            href="#features"
            className="shrink-0 bg-white text-blue-800 hover:bg-blue-50 font-extrabold text-xs px-4 py-2 rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
          >
            <span>Explore Key Points</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </section>

      {/* Interactive CGM Real-Time Telemetry Simulator */}
      <section id="cgm-simulator" className="py-10 px-4 sm:px-6 max-w-7xl mx-auto">
        <InteractiveCGMSimulator />
      </section>

      {/* Modern Asymmetric Bento Grid of Core Longevity Pillars */}
      <FeatureBentoGrid appName={branding.appName} />

      {/* Specialist Doctors Showcase Section */}
      <section id="specialists" className="py-20 px-4 sm:px-6 bg-slate-50 border-y border-slate-200/70">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 text-xs font-bold rounded-full mb-3 border border-emerald-200/80">
              <Award className="h-3.5 w-3.5" />
              <span>Verified Medical Experts</span>
            </span>
            <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
              Consult Top Specialists In-App
            </h2>
            <p className="text-sm sm:text-base text-slate-500 font-medium mt-2">
              Book live, secure video appointments with certified oncologists, pulmonologists, and lifestyle doctors focused on prevention and long-term health.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
            {/* Doctor 1: Dr. Krithikaa Sekar */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-soft hover:shadow-card hover:-translate-y-1 transition-all flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <img
                    src="/assets/dr_krithikaa_sekar.jpg"
                    alt="Dr. Krithikaa Sekar"
                    className="w-20 h-20 rounded-2xl object-cover shadow-sm shrink-0 border border-slate-100"
                    onError={(e) => { (e.target as any).src = '/favicon.jpg'; }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="text-base font-black text-slate-900 leading-snug">Dr. Krithikaa Sekar</h3>
                      <span className="text-[9px] bg-indigo-50 text-indigo-700 font-extrabold px-1.5 py-0.5 rounded border border-indigo-200">
                        Founder & Chairman
                      </span>
                    </div>
                    <p className="text-xs font-bold text-blue-600 mt-0.5">Radiation Oncology & Metabolic Modulation</p>
                    <p className="text-[11px] text-slate-500 font-medium">Radiation Oncology MD • 12+ Yrs Exp</p>
                  </div>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed font-medium">
                  Founder & Chairman Mitoreboot. Specialized in metabolic lifestyle modulation for cancer prevention, treatment tolerance, and long-term recurrence defense.
                </p>
              </div>
              <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold">
                <div>
                  <span className="text-slate-900 font-black">₹1,000</span>
                  <span className="text-[10px] text-slate-500 font-medium"> / 30 mins</span>
                </div>
                <button
                  type="button"
                  onClick={() => openAppOrStore('doctors')}
                  className="text-blue-600 font-extrabold hover:text-blue-700 transition-colors cursor-pointer flex items-center gap-1 active:scale-95"
                  title="Opens doctor booking in the Mito Reboot mobile app"
                >
                  <span>Book via App</span>
                  <span>→</span>
                </button>
              </div>
            </div>

            {/* Doctor 2: Dr. Ritesh Santosham */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-soft hover:shadow-card hover:-translate-y-1 transition-all flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <img
                    src="/assets/dr_ritesh_santosham.jpg"
                    alt="Dr. Ritesh Santosham"
                    className="w-20 h-20 rounded-2xl object-cover shadow-sm shrink-0 border border-slate-100"
                    onError={(e) => { (e.target as any).src = '/favicon.jpg'; }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="text-base font-black text-slate-900 leading-snug">Dr. Ritesh Santosham</h3>
                      <span className="text-[9px] bg-emerald-50 text-emerald-700 font-extrabold px-1.5 py-0.5 rounded border border-emerald-200">
                        Verified
                      </span>
                    </div>
                    <p className="text-xs font-bold text-blue-600 mt-0.5">Clinical Oncologist & Palliative Care</p>
                    <p className="text-[11px] text-slate-500 font-medium">M.D., F.R.C.R(UK)., Fellowship (TMC) • 9 Yrs Exp</p>
                  </div>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed font-medium">
                  Comprehensive cancer management through precision radiotherapy, chemotherapy, immunotherapy, pain relief, and integrated palliative care.
                </p>
              </div>
              <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold">
                <div>
                  <span className="text-slate-900 font-black">₹750</span>
                  <span className="text-[10px] text-slate-500 font-medium"> / 30 mins</span>
                </div>
                <button
                  type="button"
                  onClick={() => openAppOrStore('doctors')}
                  className="text-blue-600 font-extrabold hover:text-blue-700 transition-colors cursor-pointer flex items-center gap-1 active:scale-95"
                  title="Opens doctor booking in the Mito Reboot mobile app"
                >
                  <span>Book via App</span>
                  <span>→</span>
                </button>
              </div>
            </div>

            {/* Doctor 3: Dr. Muthiah Kasi */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-soft hover:shadow-card hover:-translate-y-1 transition-all flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <img
                    src="/assets/dr_muthiah_kasi.jpg"
                    alt="Dr. Muthiah Kasi"
                    className="w-20 h-20 rounded-2xl object-cover shadow-sm shrink-0 border border-slate-100"
                    onError={(e) => { (e.target as any).src = '/favicon.jpg'; }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="text-base font-black text-slate-900 leading-snug">Dr. Muthiah Kasi</h3>
                      <span className="text-[9px] bg-emerald-50 text-emerald-700 font-extrabold px-1.5 py-0.5 rounded border border-emerald-200">
                        Verified
                      </span>
                    </div>
                    <p className="text-xs font-bold text-blue-600 mt-0.5">Radiation Oncology & Lifestyle Medicine</p>
                    <p className="text-[11px] text-slate-500 font-medium">MD Radiation Oncology (ISLM) • 7 Yrs Exp</p>
                  </div>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed font-medium">
                  Member of Indian Society Of Lifestyle Medicine (ISLM). Specialized in targeted oncology care, radiotherapy support, metabolic therapy, and circadian fasting.
                </p>
              </div>
              <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold">
                <div>
                  <span className="text-slate-900 font-black">₹700</span>
                  <span className="text-[10px] text-slate-500 font-medium"> / 30 mins</span>
                </div>
                <button
                  type="button"
                  onClick={() => openAppOrStore('doctors')}
                  className="text-blue-600 font-extrabold hover:text-blue-700 transition-colors cursor-pointer flex items-center gap-1 active:scale-95"
                  title="Opens doctor booking in the Mito Reboot mobile app"
                >
                  <span>Book via App</span>
                  <span>→</span>
                </button>
              </div>
            </div>

            {/* Doctor 4: Dr Krishnaveni Renganathan */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-soft hover:shadow-card hover:-translate-y-1 transition-all flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <img
                    src="/assets/dr_krishnaveni_renganathan.jpg"
                    alt="Dr Krishnaveni Renganathan"
                    className="w-20 h-20 rounded-2xl object-cover shadow-sm shrink-0 border border-slate-100"
                    onError={(e) => { (e.target as any).src = '/favicon.jpg'; }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="text-base font-black text-slate-900 leading-snug">Dr Krishnaveni R.</h3>
                      <span className="text-[9px] bg-emerald-50 text-emerald-700 font-extrabold px-1.5 py-0.5 rounded border border-emerald-200">
                        Verified
                      </span>
                    </div>
                    <p className="text-xs font-bold text-blue-600 mt-0.5">Pulmonologist, Allergy & Sleep</p>
                    <p className="text-[11px] text-slate-500 font-medium">MBBS, MD, DNB, DAA (CMC) • 13 Yrs Exp</p>
                  </div>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed font-medium">
                  Consultant pulmonologist, allergy, and sleep specialist. Fellow in Sleep Medicine (St. John's) helping detect treatable sleep disorders to optimize recovery and immunity.
                </p>
              </div>
              <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold">
                <div>
                  <span className="text-slate-900 font-black">₹750</span>
                  <span className="text-[10px] text-slate-500 font-medium"> / 30 mins</span>
                </div>
                <button
                  type="button"
                  onClick={() => openAppOrStore('doctors')}
                  className="text-blue-600 font-extrabold hover:text-blue-700 transition-colors cursor-pointer flex items-center gap-1 active:scale-95"
                  title="Opens doctor booking in the Mito Reboot mobile app"
                >
                  <span>Book via App</span>
                  <span>→</span>
                </button>
              </div>
            </div>

            {/* Doctor 5: Dr. Pavithra Dilip */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-soft hover:shadow-card hover:-translate-y-1 transition-all flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <img
                    src="/assets/dr_pavithra_dilip.jpg"
                    alt="Dr. Pavithra Dilip"
                    className="w-20 h-20 rounded-2xl object-cover shadow-sm shrink-0 border border-slate-100"
                    onError={(e) => { (e.target as any).src = '/favicon.jpg'; }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="text-base font-black text-slate-900 leading-snug">Dr. Pavithra Dilip</h3>
                      <span className="text-[9px] bg-emerald-50 text-emerald-700 font-extrabold px-1.5 py-0.5 rounded border border-emerald-200">
                        Verified
                      </span>
                    </div>
                    <p className="text-xs font-bold text-blue-600 mt-0.5">Preventive Dentistry & Oral Health</p>
                    <p className="text-[11px] text-slate-500 font-medium">BDS, MDS (Preventive Dentistry) • 22 Yrs Exp</p>
                  </div>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed font-medium">
                  22 years of clinical expertise. Oral health & preventive dentistry for systemic wellness, early screening, oral microbiome balance, and toxic burden reduction.
                </p>
              </div>
              <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold">
                <div>
                  <span className="text-slate-900 font-black">₹750</span>
                  <span className="text-[10px] text-slate-500 font-medium"> / 30 mins</span>
                </div>
                <button
                  type="button"
                  onClick={() => openAppOrStore('doctors')}
                  className="text-blue-600 font-extrabold hover:text-blue-700 transition-colors cursor-pointer flex items-center gap-1 active:scale-95"
                  title="Opens doctor booking in the Mito Reboot mobile app"
                >
                  <span>Book via App</span>
                  <span>→</span>
                </button>
              </div>
            </div>

            {/* Doctor 6: Ms. Sailee Dayanand Rao */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-soft hover:shadow-card hover:-translate-y-1 transition-all flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <img
                    src="/assets/ms_sailee_dayanand_rao.jpg"
                    alt="Ms. Sailee Dayanand Rao"
                    className="w-20 h-20 rounded-2xl object-cover shadow-sm shrink-0 border border-slate-100"
                    onError={(e) => { (e.target as any).src = '/favicon.jpg'; }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="text-base font-black text-slate-900 leading-snug">Ms. Sailee D. Rao</h3>
                      <span className="text-[9px] bg-purple-50 text-purple-700 font-extrabold px-1.5 py-0.5 rounded border border-purple-200">
                        Counselor
                      </span>
                    </div>
                    <p className="text-xs font-bold text-blue-600 mt-0.5">Psycho-Oncology & De-Addiction</p>
                    <p className="text-[11px] text-slate-500 font-medium">M.Sc Psycho-oncology • 5 Yrs Exp</p>
                  </div>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed font-medium">
                  Specialist in psycho-oncology and certified addiction counselling for restorative emotional resilience, coping strategies, and mental well-being for patients and caregivers.
                </p>
              </div>
              <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold">
                <div>
                  <span className="text-slate-900 font-black">₹500</span>
                  <span className="text-[10px] text-slate-500 font-medium"> / 30 mins</span>
                </div>
                <button
                  type="button"
                  onClick={() => openAppOrStore('doctors')}
                  className="text-blue-600 font-extrabold hover:text-blue-700 transition-colors cursor-pointer flex items-center gap-1 active:scale-95"
                  title="Opens doctor booking in the Mito Reboot mobile app"
                >
                  <span>Book via App</span>
                  <span>→</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Vagus Nerve Breathwork Studio */}
      <section id="breathwork" className="py-16 px-4 sm:px-6 max-w-7xl mx-auto">
        <InteractiveBreathworkPacer />
      </section>

      {/* Metabolic Health & Care Modules Interactive Showcase */}
      <section id="modules" className="py-20 px-4 sm:px-6 max-w-7xl mx-auto">
        <div className="text-center max-w-3xl mx-auto mb-14">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-50 text-blue-700 text-xs font-bold rounded-full mb-3 border border-blue-200/80">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Targeted Clinical Protocols</span>
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
            Specialized Care Programs
          </h2>
          <p className="text-sm sm:text-base text-slate-500 font-medium mt-2">
            Whether you are preventing disease or navigating active medical care, <BrandName appName={branding.appName} /> provides evidence-based, doctor-formulated lifestyle guidance.
          </p>
        </div>

        {/* Tab switcher */}
        <div className="flex flex-wrap justify-center gap-2 mb-10">
          {[
            { id: 'cancer', label: 'Active Cancer Care', icon: <Sparkles className="h-4 w-4" /> },
            { id: 'parkinson', label: "Parkinson's Support", icon: <BrainCircuit className="h-4 w-4" /> },
            { id: 'diabetes', label: 'Diabetes & Abbott CGM', icon: <Activity className="h-4 w-4" /> },
            { id: 'cardiac', label: 'Cardiac & Lipids', icon: <Heart className="h-4 w-4" /> },
            { id: 'hypertension', label: 'Hypertension & BP', icon: <HeartPulse className="h-4 w-4" /> },
            { id: 'pcod', label: 'PCOD / PCOS Balance', icon: <Smile className="h-4 w-4" /> },
            { id: 'longevity', label: 'Longevity & Autophagy', icon: <Flame className="h-4 w-4" /> }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveModule(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-extrabold transition-all cursor-pointer ${
                activeModule === tab.id
                  ? 'bg-blue-600 text-white shadow-md scale-102'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200/60'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Module Content Card */}
        <div className="bg-slate-50 rounded-3xl p-6 sm:p-10 border border-slate-200 shadow-soft">
          {activeModule === 'cancer' && (
            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div className="space-y-4">
                <span className="text-[11px] font-black uppercase tracking-wider text-pink-600 bg-pink-50 px-3 py-1 rounded-full border border-pink-200">
                  Oncology Support
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-slate-900">
                  Active Cancer Treatment & Tolerance Protocol
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed font-medium">
                  Designed alongside oncologists to support patients through chemotherapy, radiation, and recovery. Safeguards non-cancerous cells, mitigates debilitating fatigue, and defends against secondary recurrence.
                </p>
                <div className="space-y-2 text-xs font-bold text-slate-700">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Experimental fasting protocols coordinated around infusion days</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Direct access to oncologists, scalp cooling caps, and chemical-free wigs</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Strict microplastic and carcinogen exposure filters</span>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-sm space-y-4">
                <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                  <span className="text-xs font-bold text-slate-400 uppercase">Focus Mode Active</span>
                  <span className="text-xs font-extrabold text-pink-600 bg-pink-50 px-2 py-0.5 rounded">Cancer Care</span>
                </div>
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                    <span className="font-extrabold text-slate-900 block">Organ & Gut Shield</span>
                    <span className="text-slate-500 text-[11px]">Mitigate GI mucositis and protect liver/kidney filtration capacity.</span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                    <span className="font-extrabold text-slate-900 block">Recurrence Defense</span>
                    <span className="text-slate-500 text-[11px]">Continuous glycemic stabilization to eliminate metabolic fuels for aberrant cells.</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeModule === 'parkinson' && (
            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div className="space-y-4">
                <span className="text-[11px] font-black uppercase tracking-wider text-purple-600 bg-purple-50 px-3 py-1 rounded-full border border-purple-200">
                  Neuro-Protection • Localized UI
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-slate-900">
                  Parkinson's Disease Management & UPDRS Tracking
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed font-medium">
                  Track motor symptoms (tremors, bradykinesia, rigidity) alongside non-motor markers (sleep quality, autonomic bowel motility, mood).
                </p>
                <div className="space-y-2 text-xs font-bold text-slate-700">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Dopamine-supportive nutrition & amino acid timing</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Mitochondrial biogenesis stimulation for substantia nigra neurons</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Fully localized in English, தமிழ், తెలుగు, ಕನ್ನಡ, and हिन्दी</span>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-sm space-y-4">
                <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                  <span className="text-xs font-bold text-slate-400 uppercase">UPDRS Daily Log</span>
                  <span className="text-xs font-extrabold text-purple-600 bg-purple-50 px-2 py-0.5 rounded">Motor Stability: 92%</span>
                </div>
                <div className="p-3 rounded-xl bg-purple-50/60 border border-purple-100 text-xs">
                  <span className="font-extrabold text-purple-950 block">Mitochondrial CoQ10 & Polyphenol Protocol</span>
                  <span className="text-purple-800 text-[11px]">Tracked alongside levodopa timing to optimize cross-blood-brain-barrier absorption.</span>
                </div>
              </div>
            </div>
          )}

          {activeModule === 'diabetes' && (
            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div className="space-y-4">
                <span className="text-[11px] font-black uppercase tracking-wider text-teal-600 bg-teal-50 px-3 py-1 rounded-full border border-teal-200">
                  Metabolic Health • Abbott CGM Sync
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-slate-900">
                  Type 2 Diabetes Lifestyle Support & Abbott FreeStyle Libre Sync
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed font-medium">
                  Continuous glucose monitoring is the cornerstone of metabolic repair. Upload your Abbott CSV or PDF sensor records directly into <BrandName appName={branding.appName} /> to classify meal spikes into Safe, Moderate, or Avoid.
                </p>
                <div className="space-y-2 text-xs font-bold text-slate-700">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Time In Range (TIR 70-140 mg/dL) optimization</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Automated food matching to eliminate silent insulin-triggering meals</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Circadian eating windows that lower HbA1c sustainably</span>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-sm space-y-4">
                <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                  <span className="text-xs font-bold text-slate-400 uppercase">Abbott Sensor Telemetry</span>
                  <span className="text-xs font-extrabold text-teal-600 bg-teal-50 px-2 py-0.5 rounded">TIR: 94%</span>
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between font-bold">
                    <span className="text-slate-600">Morning Fasting Average:</span>
                    <span className="text-slate-900">92 mg/dL</span>
                  </div>
                  <div className="flex justify-between font-bold">
                    <span className="text-slate-600">Postprandial Peak:</span>
                    <span className="text-emerald-600">128 mg/dL (Safe)</span>
                  </div>
                  <div className="flex justify-between font-bold">
                    <span className="text-slate-600">Insulin Sensitivity Score:</span>
                    <span className="text-blue-600">A+ High</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeModule === 'cardiac' && (
            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div className="space-y-4">
                <span className="text-[11px] font-black uppercase tracking-wider text-rose-600 bg-rose-50 px-3 py-1 rounded-full border border-rose-200">
                  Cardiovascular Longevity
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-slate-900">
                  ApoB, Lipid Panels & Arterial Flexibility
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed font-medium">
                  Go beyond standard cholesterol. Track ApoB particle counts, triglycerides-to-HDL ratios, resting heart rate, and heart rate variability (HRV) to protect endothelial integrity.
                </p>
                <div className="space-y-2 text-xs font-bold text-slate-700">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Atherosclerotic cardiovascular plaque risk reduction</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Zone 2 aerobic interval prescription for mitochondrial density</span>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-sm space-y-4">
                <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                  <span className="text-xs font-bold text-slate-400 uppercase">Cardiovascular Health</span>
                  <span className="text-xs font-extrabold text-rose-600 bg-rose-50 px-2 py-0.5 rounded">HRV: 68 ms</span>
                </div>
                <div className="p-3 rounded-xl bg-rose-50/60 border border-rose-100 text-xs">
                  <span className="font-extrabold text-rose-950 block">Endothelial Nitric Oxide Protocol</span>
                  <span className="text-rose-800 text-[11px]">Targeted nitrate-rich dietary plans to naturally dilate blood vessels.</span>
                </div>
              </div>
            </div>
          )}

          {activeModule === 'hypertension' && (
            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div className="space-y-4">
                <span className="text-[11px] font-black uppercase tracking-wider text-blue-600 bg-blue-50 px-3 py-1 rounded-full border border-blue-200">
                  Vascular Tone & Blood Pressure
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-slate-900">
                  Hypertension Control & Endothelial Restoration
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed font-medium">
                  Reduce arterial stiffness through vagus nerve stimulation, DASH sodium-potassium balance, and continuous stress management.
                </p>
                <div className="space-y-2 text-xs font-bold text-slate-700">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Daily Morning & Evening Blood Pressure logs with AI trend prediction</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Instant autonomic nervous system reset via coherent breathing</span>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-sm space-y-4">
                <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                  <span className="text-xs font-bold text-slate-400 uppercase">Target Range</span>
                  <span className="text-xs font-extrabold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">118/76 mmHg</span>
                </div>
                <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-100 text-xs">
                  <span className="font-extrabold text-blue-950 block">Potassium-to-Sodium Mineral Sync</span>
                  <span className="text-blue-800 text-[11px]">Real-time feedback on mineral intake to prevent microvascular strain.</span>
                </div>
              </div>
            </div>
          )}

          {activeModule === 'pcod' && (
            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div className="space-y-4">
                <span className="text-[11px] font-black uppercase tracking-wider text-amber-600 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
                  Hormonal Metabolic Balance
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-slate-900">
                  PCOD / PCOS & Androgen Regulation
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed font-medium">
                  PCOD is rooted in underlying insulin resistance and chronic low-grade inflammation. Synchronize your ovarian cycle phases with circadian intermittent fasting.
                </p>
                <div className="space-y-2 text-xs font-bold text-slate-700">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Luteal vs Follicular phase nutrition planning</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Endocrine disruptor avoidance (BPA, phthalates, parabens)</span>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-sm space-y-4">
                <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                  <span className="text-xs font-bold text-slate-400 uppercase">Cycle Phase</span>
                  <span className="text-xs font-extrabold text-amber-600 bg-amber-50 px-2 py-0.5 rounded">Follicular (Day 9)</span>
                </div>
                <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-100 text-xs">
                  <span className="font-extrabold text-amber-950 block">Insulin-Sensitizing Inositol Protocol</span>
                  <span className="text-amber-800 text-[11px]">Balances LH/FSH ratios and encourages spontaneous ovulation.</span>
                </div>
              </div>
            </div>
          )}

          {activeModule === 'longevity' && (
            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div className="space-y-4">
                <span className="text-[11px] font-black uppercase tracking-wider text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200">
                  Cellular Rejuvenation & Anti-Ageing
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-slate-900">
                  Mitochondrial Biogenesis & Autophagy Activation
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed font-medium">
                  Clean up senescent, malfunctioning cells through intermittent fasting-induced autophagy. Boost cellular NAD+ pools, protect telomeres, and optimize biological age markers.
                </p>
                <div className="space-y-2 text-xs font-bold text-slate-700">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Autophagy timer tracking cellular recycling thresholds</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Targeted sirtuin activators and heat shock protein logs</span>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-sm space-y-4">
                <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                  <span className="text-xs font-bold text-slate-400 uppercase">Autophagy Hours</span>
                  <span className="text-xs font-extrabold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">16h 45m Active</span>
                </div>
                <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-100 text-xs">
                  <span className="font-extrabold text-indigo-950 block">Mitochondrial Turn-over Status</span>
                  <span className="text-indigo-800 text-[11px]">Deep cellular cleanout active; senescent cellular debris degraded into amino acids.</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Clean Living & Cookware Audit Section */}
      <section id="environmental" className="py-20 px-4 sm:px-6 bg-slate-100/70 border-y border-slate-200/60">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 text-xs font-bold rounded-full mb-3 border border-emerald-200/80">
              <Globe className="h-3.5 w-3.5" />
              <span>Clean Living & Cookware Audit</span>
            </span>
            <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
              Eliminate Silent Environmental Carcinogens
            </h2>
            <p className="text-sm sm:text-base text-slate-500 font-medium mt-2">
              Chronic inflammation is often driven by daily hidden exposures. Audit and eliminate toxic synthetic coatings, microplastics, and contaminated water.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-soft space-y-3 hover:-translate-y-1 transition-all">
              <div className="h-12 w-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center font-black">
                <Flame className="h-6 w-6" />
              </div>
              <h3 className="text-base font-extrabold text-slate-900">Synthetic Non-Stick & PFAS</h3>
              <p className="text-xs text-slate-600 leading-relaxed font-medium">
                Eliminate forever chemicals released from scratched non-stick pans. Swap to 304 food-grade stainless steel, seasoned cast iron, and pure ceramic.
              </p>
              <span className="text-[10px] font-black uppercase text-rose-600 block pt-1">Kitchen Safety Audit</span>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-soft space-y-3 hover:-translate-y-1 transition-all">
              <div className="h-12 w-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center font-black">
                <Globe className="h-6 w-6" />
              </div>
              <h3 className="text-base font-extrabold text-slate-900">PM2.5 Smog & Microplastics</h3>
              <p className="text-xs text-slate-600 leading-relaxed font-medium">
                Audit fine particulate inhalation and heated food storage in disposable plastic. Protect alveoli and gut epithelial lining with HEPA filtration.
              </p>
              <span className="text-[10px] font-black uppercase text-teal-600 block pt-1">Air & Storage Defense</span>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-soft space-y-3 hover:-translate-y-1 transition-all">
              <div className="h-12 w-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-black">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h3 className="text-base font-extrabold text-slate-900">Pesticides & Water Quality</h3>
              <p className="text-xs text-slate-600 leading-relaxed font-medium">
                Detect organophosphates and endocrine disruptors in tap water and raw produce. Use multi-stage RO/UV filtration and baking soda soak rinses.
              </p>
              <span className="text-[10px] font-black uppercase text-amber-600 block pt-1">Produce & Water Audit</span>
            </div>
          </div>
        </div>
      </section>

      {/* Multi-Lingual Regional Support Interactive Section */}
      <section id="languages" className="py-20 px-4 sm:px-6 max-w-6xl mx-auto">
        <div className="bg-gradient-to-br from-blue-900 via-indigo-900 to-slate-950 rounded-[36px] p-8 sm:p-14 text-white shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-80 h-80 bg-blue-500/10 rounded-full filter blur-3xl pointer-events-none"></div>

          <div className="max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-2 px-3 py-1 bg-white/15 text-blue-200 text-xs font-bold rounded-full backdrop-blur-md">
              <Languages className="h-3.5 w-3.5" />
              <span>5 Regional Languages Supported</span>
            </span>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-white">
              Health Insights in Your Mother Tongue
            </h2>
            <p className="text-sm sm:text-base text-blue-100/80 font-medium leading-relaxed">
              Medical knowledge should have no language barriers. <BrandName appName={branding.appName} supClassName="text-[0.6em] font-extrabold text-amber-300 ml-0.5 -top-1 relative" /> is completely localized across English, Tamil, Telugu, Kannada, and Hindi.
            </p>
          </div>

          {/* Interactive Language Selector Tabs */}
          <div className="flex flex-wrap gap-2.5 my-8">
            {[
              { code: 'en', label: 'English', native: 'English' },
              { code: 'ta', label: 'Tamil', native: 'தமிழ்' },
              { code: 'te', label: 'Telugu', native: 'తెలుగు' },
              { code: 'kn', label: 'Kannada', native: 'ಕನ್ನಡ' },
              { code: 'hi', label: 'Hindi', native: 'हिन्दी' }
            ].map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => setPreviewLanguage(lang.code as any)}
                className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                  previewLanguage === lang.code
                    ? 'bg-white text-blue-950 shadow-lg scale-105'
                    : 'bg-white/10 hover:bg-white/20 text-white border border-white/10'
                }`}
              >
                <span>{lang.native}</span>
                <span className="text-[9px] opacity-70 font-semibold">({lang.label})</span>
              </button>
            ))}
          </div>

          {/* Localized Sample Card */}
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-6 border border-white/15 max-w-2xl text-left space-y-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 block">
              In-App Preview ({previewLanguage.toUpperCase()})
            </span>
            <p className="text-base sm:text-lg font-bold text-white leading-snug">
              {previewLanguage === 'en' && '“Master your cellular health, track continuous glucose spikes, and balance damage vs repair every single day.”'}
              {previewLanguage === 'ta' && '“உங்கள் செல்லுலார் ஆரோக்கியத்தை மேம்படுத்தி, ரத்த சர்க்கரை அளவை துல்லியமாக கண்காணிக்கவும்.”'}
              {previewLanguage === 'te' && '“మీ సెల్యులార్ ఆరోగ్యాన్ని బలోపేతం చేయండి, నిరంతర గ్లూకోజ్ స్థాయిలను ట్రాక్ చేయండి.”'}
              {previewLanguage === 'kn' && '“ನಿಮ್ಮ ಸೆಲ್ಯುಲಾರ್ ಆರೋಗ್ಯವನ್ನು ಸುಧಾರಿಸಿ ಮತ್ತು ನಿರಂತರ ಗ್ಲೂಕೋಸ್ ಮಟ್ಟವನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಿ.”'}
              {previewLanguage === 'hi' && '“अपने सेलुलर स्वास्थ्य को बेहतर बनाएं, ग्लूकोज स्पाइक्स को ट्रैक करें और बीमारी को मात दें।”'}
            </p>
            <span className="text-xs text-blue-200/70 font-medium block pt-1">
              Switch anytime from the app header or profile with instant language synchronization.
            </span>
          </div>
        </div>
      </section>

      {/* Curated Clean Living Store Section */}
      <section id="store" className="py-20 px-4 sm:px-6 max-w-6xl mx-auto">
        <div className="text-center max-w-3xl mx-auto mb-14">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 text-amber-700 text-xs font-bold rounded-full mb-3 border border-amber-200/80">
            <ShoppingCart className="h-3.5 w-3.5" />
            <span>Curated Health Store</span>
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
            Verified Clean Living Products
          </h2>
          <p className="text-sm sm:text-base text-slate-500 font-medium mt-2">
            Avoid counterfeit sensors and toxic kitchenware. Order verified products vetted directly by the <BrandName appName={branding.appName} /> clinical team, priced strictly in Indian Rupees (₹).
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          <div className="bg-slate-50 rounded-3xl p-6 border border-slate-200 shadow-soft flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <span className="text-[10px] font-bold uppercase text-teal-600 bg-teal-50 px-2.5 py-1 rounded-full">Metabolic Hardware</span>
              <h3 className="text-lg font-bold text-slate-900">Abbott FreeStyle Libre Sensors</h3>
              <p className="text-xs text-slate-600 leading-relaxed font-medium">
                14-day continuous glucose monitoring patches with protective waterproof shields and sensor applicators.
              </p>
            </div>
            <div className="pt-2 border-t border-slate-200/70 flex justify-between items-center text-xs font-bold">
              <span className="text-slate-500">₹ Fast Dispatch</span>
              <button
                type="button"
                onClick={() => openAppOrStore('shop')}
                className="text-blue-600 font-extrabold hover:text-blue-700 transition-colors cursor-pointer flex items-center gap-1 active:scale-95"
                title="Opens shop catalog in the Mito Reboot mobile app"
              >
                <span>Available in App</span>
                <span>→</span>
              </button>
            </div>
          </div>

          <div className="bg-slate-50 rounded-3xl p-6 border border-slate-200 shadow-soft flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <span className="text-[10px] font-bold uppercase text-purple-600 bg-purple-50 px-2.5 py-1 rounded-full">Cancer Care Specialty</span>
              <h3 className="text-lg font-bold text-slate-900">Scalp Cooling Caps & Natural Wigs</h3>
              <p className="text-xs text-slate-600 leading-relaxed font-medium">
                Medical-grade scalp hypothermia caps to preserve follicles during chemotherapy, plus hypoallergenic natural wigs.
              </p>
            </div>
            <div className="pt-2 border-t border-slate-200/70 flex justify-between items-center text-xs font-bold">
              <span className="text-slate-500">Oncology Approved</span>
              <button
                type="button"
                onClick={() => openAppOrStore('shop')}
                className="text-blue-600 font-extrabold hover:text-blue-700 transition-colors cursor-pointer flex items-center gap-1 active:scale-95"
                title="Opens scalp caps in the Mito Reboot mobile app"
              >
                <span>Available in App</span>
                <span>→</span>
              </button>
            </div>
          </div>

          <div className="bg-slate-50 rounded-3xl p-6 border border-slate-200 shadow-soft flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <span className="text-[10px] font-bold uppercase text-amber-600 bg-amber-50 px-2.5 py-1 rounded-full">Kitchen Safety</span>
              <h3 className="text-lg font-bold text-slate-900">Zero-PFAS Cast Iron Cookware</h3>
              <p className="text-xs text-slate-600 leading-relaxed font-medium">
                100% heavy-metal-free, pre-seasoned natural cookware crafted for high-heat cooking without synthetic non-stick fumes.
              </p>
            </div>
            <div className="pt-2 border-t border-slate-200/70 flex justify-between items-center text-xs font-bold">
              <span className="text-slate-500">Non-Toxic Living</span>
              <button
                type="button"
                onClick={() => openAppOrStore('shop')}
                className="text-blue-600 font-extrabold hover:text-blue-700 transition-colors cursor-pointer flex items-center gap-1 active:scale-95"
                title="Opens non-toxic cookware in the Mito Reboot mobile app"
              >
                <span>Available in App</span>
                <span>→</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Application Screenshots Showcase Section */}
      <section id="screenshots" className="bg-slate-50 py-20 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-50 text-blue-700 text-xs font-bold rounded-full mb-3 border border-blue-200/80">
              <Smartphone className="h-3.5 w-3.5" />
              <span>Native Mobile Experience</span>
            </span>
            <h2 className="text-3xl font-extrabold text-slate-900">Application Screens</h2>
            <p className="text-sm text-slate-500 font-semibold mt-2">
              Designed with medical clarity, accessibility, and high contrast for daily tracking.
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 sm:gap-6">
            {[
              { title: '1. Secure Access', file: '/screenshot_login_v2.jpg', desc: 'OTP & 5-Language Sign-In' },
              { title: '2. Cellular Balance', file: '/screenshot_dashboard_v2.jpg', desc: 'Damage vs Repair Gauge' },
              { title: '3. Health Store', file: '/screenshot_store_v2.jpg', desc: 'Curated Wellness Store' },
              { title: '4. Cancer Care Mode', file: '/screenshot_cancer_care_v2.jpg', desc: 'Defense Shield & CGM' },
              { title: '5. AI Food Scanner', file: '/screenshot_food_scanner_v2.jpg', desc: 'Instant Meal & Macro Scan' }
            ].map((scr, idx) => (
              <div
                key={idx}
                className="bg-white p-3 sm:p-4 rounded-3xl border border-slate-200 shadow-soft hover:shadow-card hover:-translate-y-1 transition-all"
              >
                <span className="text-[11px] sm:text-xs font-extrabold text-slate-600 uppercase tracking-wider block mb-1.5">
                  {scr.title}
                </span>
                <div className="aspect-[9/20] bg-white border border-slate-200/70 rounded-2xl overflow-hidden relative group">
                  <img
                    src={scr.file}
                    alt={scr.title}
                    className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                  />
                </div>
                <span className="text-[11px] sm:text-xs font-bold text-slate-600 block mt-2.5 text-center truncate">
                  {scr.desc}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Video Guides & Sensor Setup (In-App Paid Members Exclusive) */}
      <section id="tutorials" className="py-20 px-4 sm:px-6 max-w-6xl mx-auto border-t border-slate-200/60">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 bg-amber-50 text-amber-700 text-xs font-bold rounded-full mb-3 border border-amber-200/80 shadow-2xs">
            <Lock className="h-3.5 w-3.5 text-amber-600" />
            <span>In-App Exclusive &bull; Paid Members</span>
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Video Guides &amp; Sensor Setup
          </h2>
          <p className="text-sm text-slate-500 font-semibold mt-2.5 leading-relaxed">
            Step-by-step video instructions on applying CGM sensors, logging meals with AI, and interpreting glucose spikes — unlocked inside the mobile app for paid members.
          </p>
        </div>

        <div className="relative rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white p-6 sm:p-10 border border-slate-800/90 shadow-2xl overflow-hidden">
          {/* Ambient radial glow */}
          <div aria-hidden className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-blue-600/20 blur-3xl" />
          <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-indigo-500/20 blur-3xl" />

          <div className="relative grid lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left: Value Proposition & Open-in-App CTAs */}
            <div className="lg:col-span-7 space-y-6 text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-400/10 border border-amber-400/30 text-amber-300 text-[11px] font-black uppercase tracking-wider">
                <Crown className="h-3.5 w-3.5 text-amber-400" />
                <span>Premium Member Library &bull; App Only</span>
              </div>

              <div>
                <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-white leading-tight">
                  Watch Guided Setup &amp; Clinical Videos Inside the App
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 font-medium mt-2.5 leading-relaxed max-w-xl">
                  To protect member-only clinical training, sensor setup tutorials and expert video discussions are not streamed on the public web. Sign in with an active plan on iOS or Android to watch in full HD.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                {[
                  { title: 'FreeStyle Libre Sensor Setup', desc: 'Step-by-step sensor placement & LibreLinkUp sync' },
                  { title: 'AI Food Scan & Spike Guides', desc: 'Meal portioning & post-meal glucose interpretation' },
                  { title: 'Doctor & Stress Discussions', desc: 'Expert clinical talks on cortisol, sleep & cellular repair' },
                  { title: '5 Regional Languages', desc: 'Watch seamlessly inside the mobile app' }
                ].map((item, i) => (
                  <div
                    key={i}
                    className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 backdrop-blur-sm flex items-start gap-3"
                  >
                    <div className="h-7 w-7 rounded-lg bg-blue-500/15 border border-blue-400/25 flex items-center justify-center shrink-0 mt-0.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-blue-400" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-white leading-snug">{item.title}</p>
                      <p className="text-[11px] text-slate-400 font-medium mt-0.5 leading-snug">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => openAppOrStore('Educational')}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs sm:text-sm font-black shadow-lg shadow-blue-600/30 transition-all cursor-pointer active:scale-[0.99]"
                >
                  <Smartphone className="h-4 w-4" />
                  <span>Open in <BrandName appName={branding.appName} showTM={false} className="text-white" /> App</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowQRModal(true)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs sm:text-sm font-bold transition-all cursor-pointer"
                >
                  <QrCode className="h-4 w-4 text-blue-300" />
                  <span>Scan QR to Get App</span>
                </button>
              </div>
            </div>

            {/* Right: Frosted Locked Video Player Mockup */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-slate-900/90 border border-white/10 shadow-2xl overflow-hidden backdrop-blur-xl">
                <div
                  onClick={() => openAppOrStore('Educational')}
                  className="aspect-video relative bg-gradient-to-br from-slate-900 via-indigo-950/90 to-slate-950 flex flex-col items-center justify-center p-6 text-center cursor-pointer group border-b border-white/10"
                >
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(59,130,246,0.18),transparent_65%)]" />
                  <div className="relative h-14 w-14 rounded-2xl bg-white/10 border border-white/20 backdrop-blur-md flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform">
                    <Lock className="h-6 w-6 text-amber-300" />
                  </div>
                  <p className="relative text-sm font-black text-white mt-3.5 tracking-tight">
                    Premium Video Library
                  </p>
                  <p className="relative text-[11px] text-slate-300 font-medium mt-1 max-w-[230px]">
                    Unlock with an active membership inside the mobile app
                  </p>
                  <span className="relative mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-600/90 group-hover:bg-blue-500 text-[10px] font-black uppercase tracking-wider text-white transition-colors">
                    <Play className="h-2.5 w-2.5 fill-white" />
                    <span>Open in App</span>
                  </span>
                </div>

                <div className="p-4 space-y-2.5">
                  {[
                    { num: '01', title: 'CGM Sensor Application & Pairing', tag: 'Sensor Setup' },
                    { num: '02', title: 'Reading Meal & Cortisol Spikes', tag: 'Analytics' },
                    { num: '03', title: 'Clinical Stress & Cellular Repair', tag: 'Expert Talk' }
                  ].map((vid) => (
                    <button
                      key={vid.num}
                      type="button"
                      onClick={() => openAppOrStore('Educational')}
                      className="w-full p-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="h-7 w-7 rounded-lg bg-slate-800 border border-white/10 text-[10px] font-black text-blue-300 flex items-center justify-center shrink-0">
                          {vid.num}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-100 truncate">{vid.title}</p>
                          <p className="text-[10px] text-slate-400 font-semibold">{vid.tag} &bull; Paid Members</p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-400/10 border border-amber-400/25 text-[10px] font-bold text-amber-300 shrink-0">
                        <Lock className="h-3 w-3" />
                        <span>App</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Meet Our Founders Section */}
      {foundersData.length > 0 && (
        <section id="founders" className="bg-slate-50 py-20 px-4 sm:px-6 border-t border-slate-200">
          <div className="max-w-6xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-14">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-50 text-indigo-700 text-xs font-bold rounded-full mb-3 border border-indigo-200/80">
                <Stethoscope className="h-3.5 w-3.5" />
                <span>Executive Leadership</span>
              </span>
              <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">Meet Our Founders</h2>
              <p className="text-sm text-slate-500 font-medium mt-2">
                Discover the medical credentials, achievements, and driving vision behind <BrandName appName={branding.appName} />.
              </p>
            </div>

            <div className="space-y-12">
              {foundersData.map((founder, idx) => (
                <div key={idx} className="bg-white rounded-3xl p-6 md:p-10 border border-slate-200 shadow-soft flex flex-col lg:flex-row gap-8 items-stretch">
                  <div className="w-full lg:w-5/12 flex items-center justify-center shrink-0">
                    {founder.videoUrl ? (
                      <div className="w-full aspect-video bg-slate-100 rounded-2xl overflow-hidden shadow-inner border border-slate-200 relative">
                        <iframe
                          src={getEmbedUrl(founder.videoUrl)}
                          className="absolute inset-0 w-full h-full border-none"
                          title={`Video of ${founder.name}`}
                          loading="lazy"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      </div>
                    ) : (
                      <div className="w-full aspect-video bg-gradient-to-br from-blue-50 to-indigo-50 rounded-2xl flex flex-col items-center justify-center border border-slate-200 p-6">
                        <span className="text-5xl mb-2">🩺</span>
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">{founder.role}</span>
                      </div>
                    )}
                  </div>

                  <div className="w-full lg:w-7/12 flex flex-col justify-between space-y-6">
                    <div>
                      <h3 className="text-2xl font-black text-slate-900 tracking-tight">{founder.name}</h3>
                      <p className="text-sm font-bold text-blue-600 tracking-wide uppercase mt-0.5">{founder.role}</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-semibold text-slate-600">
                      <div className="bg-slate-50/70 p-4 rounded-2xl border border-slate-200/70">
                        <span className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">🎓 Background</span>
                        <p className="leading-relaxed font-medium text-slate-600 whitespace-pre-line">{founder.background}</p>
                      </div>
                      <div className="bg-slate-50/70 p-4 rounded-2xl border border-slate-200/70">
                        <span className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">🔬 Work Done</span>
                        <p className="leading-relaxed font-medium text-slate-600 whitespace-pre-line">{founder.workDone}</p>
                      </div>
                      <div className="bg-slate-50/70 p-4 rounded-2xl border border-slate-200/70">
                        <span className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">🏆 Achievements</span>
                        <p className="leading-relaxed font-medium text-slate-600 whitespace-pre-line">{founder.achievements}</p>
                      </div>
                      <div className="bg-slate-50/70 p-4 rounded-2xl border border-slate-200/70">
                        <span className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">🎯 Mission</span>
                        <p className="leading-relaxed font-medium text-slate-600 whitespace-pre-line">{founder.tryingToSolve}</p>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Clinical Biomarker Transformation Timeline Showcase */}
      <section className="py-12 px-4 sm:px-6 max-w-7xl mx-auto">
        <BiomarkerTransformationShowcase />
      </section>

      {/* Frequently Asked Questions Section */}
      <section id="faqs" className="bg-white py-20 px-4 sm:px-6 max-w-4xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-50 text-blue-700 text-xs font-bold rounded-full mb-3 border border-blue-200/80">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Questions & Answers</span>
          </span>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">Frequently Asked Questions</h2>
          <p className="text-sm text-slate-500 font-medium mt-2">
            Everything you need to know about <BrandName appName={branding.appName} />, sensor uploads, and specialist consultations.
          </p>
        </div>

        {/* FAQ Instant Search and Category Filter Toolbar */}
        <div className="mb-8 space-y-4">
          <div className="relative max-w-lg mx-auto">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={faqSearchQuery}
              onChange={(e) => setFaqSearchQuery(e.target.value)}
              placeholder="Search questions by keyword (CGM, fasting, doctor, sensor)..."
              className="w-full pl-11 pr-10 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
            />
            {faqSearchQuery && (
              <button
                type="button"
                onClick={() => setFaqSearchQuery('')}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Category Filter Pills */}
          <div className="flex items-center justify-center gap-1.5 flex-wrap">
            {[
              { id: 'all', label: 'All Questions' },
              { id: 'cgm', label: 'CGM & Sensors' },
              { id: 'consult', label: 'Doctor Consults' },
              { id: 'diet', label: 'Fasting & Diet' },
              { id: 'plans', label: 'Pricing & Plans' }
            ].map(cat => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveFaqCategory(cat.id as any)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeFaqCategory === cat.id
                    ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {(() => {
          const filtered = faqsData.filter((faq) => {
            const query = faqSearchQuery.trim().toLowerCase();
            const matchesQuery = !query ||
              (faq.question || '').toLowerCase().includes(query) ||
              (faq.answer || '').toLowerCase().includes(query);
            if (!matchesQuery) return false;
            if (activeFaqCategory === 'all') return true;
            const text = ((faq.question || '') + ' ' + (faq.answer || '')).toLowerCase();
            if (activeFaqCategory === 'cgm') return text.includes('cgm') || text.includes('sensor') || text.includes('freestyle') || text.includes('glucose');
            if (activeFaqCategory === 'consult') return text.includes('doctor') || text.includes('consult') || text.includes('specialist') || text.includes('appointment');
            if (activeFaqCategory === 'diet') return text.includes('diet') || text.includes('food') || text.includes('fasting') || text.includes('meal');
            if (activeFaqCategory === 'plans') return text.includes('subscription') || text.includes('cost') || text.includes('free') || text.includes('price') || text.includes('plan');
            return true;
          });

          if (filtered.length === 0) {
            return (
              <div className="text-center py-10 px-4 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                <p className="text-xs font-bold text-slate-500">No questions found matching your search.</p>
                <button
                  type="button"
                  onClick={() => { setFaqSearchQuery(''); setActiveFaqCategory('all'); }}
                  className="mt-2 text-xs text-blue-600 font-bold hover:underline cursor-pointer"
                >
                  Clear search and filters
                </button>
              </div>
            );
          }

          return (
            <div className="space-y-3">
              <div className="text-right text-[11px] font-bold text-slate-400">
                Showing {filtered.length} of {faqsData.length} questions
              </div>
              {filtered.map((faq, idx) => (
                <div
                  key={idx}
                  className="border border-slate-200/80 rounded-2xl overflow-hidden bg-slate-50/60 hover:bg-slate-50 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(openFaqIndex === idx ? null : idx)}
                    className="w-full p-5 text-left flex justify-between items-center text-sm font-bold text-slate-900 hover:text-blue-600 transition-colors cursor-pointer"
                  >
                    <span>{faq.question}</span>
                    <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${openFaqIndex === idx ? 'rotate-180 text-blue-600' : ''}`} />
                  </button>
                  {openFaqIndex === idx && (
                    <div className="px-5 pb-5 pt-1 text-xs text-slate-600 leading-relaxed font-medium border-t border-slate-200/60 bg-white">
                      {faq.answer}
                    </div>
                  )}
                </div>
              ))}
            </div>
          );
        })()}
      </section>

      {/* Contact Support Section */}
      <section id="contact" className="bg-slate-50 py-20 px-4 sm:px-6 border-t border-slate-200/60">
        <div className="max-w-2xl mx-auto text-center space-y-4">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-50 text-blue-700 text-xs font-bold rounded-full border border-blue-200/80">
            <Mail className="h-3.5 w-3.5" />
            <span>Support & Medical Inquiries</span>
          </span>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight">Need Assistance? Reach Our Team</h2>
          <p className="text-sm text-slate-500 font-medium">
            Have questions about Abbott sensor uploads, doctor video consultations, or lab tests? Our clinical support team is here to help.
          </p>

          {formSuccess && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-2xl flex items-center justify-center space-x-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>Thank you! Your message has been received. Our team will contact you shortly.</span>
            </div>
          )}

          <form onSubmit={handleContactSubmit} className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-soft text-left space-y-4 mt-6">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Full Name</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                  <User className="h-4 w-4" />
                </span>
                <input
                  type="text"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="e.g. Dr. Rajesh Kumar"
                  className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Email Address</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                  <Mail className="h-4 w-4" />
                </span>
                <input
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Mobile Number (Optional)</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                  <Phone className="h-4 w-4" />
                </span>
                <input
                  type="tel"
                  value={contactMobile}
                  onChange={(e) => setContactMobile(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Your Question or Inquiry</label>
              <textarea
                required
                value={contactMessage}
                onChange={(e) => setContactMessage(e.target.value)}
                placeholder="Ask about Abbott sensor uploads, doctor consults, cancer care protocols, or app features..."
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs h-28 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-extrabold py-3.5 rounded-xl shadow-md flex items-center justify-center space-x-2 transition-all cursor-pointer"
            >
              <span>{submitting ? 'Submitting Inquiry...' : 'Send Inquiry to Support'}</span>
            </button>
          </form>
        </div>
      </section>

      {/* Desktop QR Code Install Modal */}
      <QRCodeModal isOpen={showQRModal} onClose={() => setShowQRModal(false)} appName={branding.appName} />

      {/* Footer Legal & Trademark */}
      <Footer onTabChange={setActiveTab} branding={branding} hasFounders={foundersData.length > 0} />
    </div>
  );
}

// Fallback FAQs
const defaultFaqs = [
  {
    question: "How does Mito Reboot™ track Continuous Glucose Monitoring (CGM)?",
    answer: "Mito Reboot™ allows you to upload Abbott FreeStyle Libre sensor export files (CSV or PDF). Our system automatically parses postprandial glucose curves, detects glycemic spikes, and correlates them with your food logs to identify trigger meals."
  },
  {
    question: "How do in-app specialist doctor consultations work?",
    answer: "You can book confidential 1-on-1 video consultations with registered Radiation Oncologists and Lifestyle Medicine Physicians directly in the app. Appointments are conducted through end-to-end encrypted video, with prescriptions and care plans provided in-app."
  },
  {
    question: "How can I book at-home diagnostic blood tests?",
    answer: "Browse accredited lab panels (HbA1c, comprehensive lipid profiles, hs-CRP inflammatory markers, vitamin levels) within the app, select your preferred home collection date, and a certified phlebotomist visits your doorstep. Reports are delivered digitally in your health dashboard."
  },
  {
    question: "What is Active Cancer Care Support Mode?",
    answer: "Active Cancer Care Mode is a specialized app environment tailored for individuals currently undergoing chemotherapy, radiation, or oncological therapies. It focuses on organ protection, managing treatment-induced fatigue, guided fasting safety, and booking consults with oncology specialists."
  },
  {
    question: "How does the Vagus Nerve Breathwork trainer work?",
    answer: "Our interactive breathwork tool provides real-time visual and pacing guidance for Box Breathing (4-4-4-4), 4-7-8 relaxing breath, and Coherent 5.5s resonance. These pacing protocols stimulate the vagus nerve to decrease heart rate, lower cortisol, and blunt blood sugar elevations."
  },
  {
    question: "Which regional languages are supported?",
    answer: "Mito Reboot™ supports 5 complete native languages: English, தமிழ் (Tamil), తెలుగు (Telugu), ಕನ್ನಡ (Kannada), and हिन्दी (Hindi). You can switch your preferred language at any time in the app header or profile settings."
  }
];

interface BrandingProp {
  appName: string;
  appTagline: string;
  appLogoUrl: string;
}

// STICKY HEADER COMPONENT
const Header: React.FC<{
  activeTab: string;
  onTabChange: (tab: any) => void;
  branding: BrandingProp;
  foundersCount: number;
  onOpenApp?: (path?: string) => void;
}> = ({ activeTab, onTabChange, branding, foundersCount, onOpenApp }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="glass-panel border-b border-slate-200/80 py-3.5 px-4 sm:px-6 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto flex justify-between items-center">
        {/* Brand Logo & Name with TM */}
        <a
          href="/"
          onClick={(e) => { e.preventDefault(); onTabChange('home'); setMobileMenuOpen(false); }}
          aria-label="Mito Reboot home"
          className="flex items-center space-x-2.5 cursor-pointer select-none"
        >
          <img src={branding.appLogoUrl || '/favicon-64.png'} alt="Logo" width={28} height={28} className="h-7 w-7 object-contain rounded-lg shadow-2xs" />
          <div className="flex flex-col text-left">
            <BrandName
              appName={branding.appName}
              className="text-base sm:text-lg font-black text-slate-900 tracking-tight leading-none"
            />
            {branding.appTagline && (
              <span className="text-[9px] text-slate-500 font-bold leading-none mt-0.5 hidden sm:block">
                {branding.appTagline}
              </span>
            )}
          </div>
        </a>

        {/* Desktop Navigation Links */}
        <nav className="hidden lg:flex items-center space-x-6 text-xs font-bold text-slate-600">
          <a href="#features" onClick={() => onTabChange('home')} className="hover:text-blue-600 transition-colors">Features</a>
          <a href="#specialists" onClick={() => onTabChange('home')} className="hover:text-blue-600 transition-colors">Doctors</a>
          <a href="#breathwork" onClick={() => onTabChange('home')} className="hover:text-blue-600 transition-colors">Breathwork</a>
          <a href="#modules" onClick={() => onTabChange('home')} className="hover:text-blue-600 transition-colors">Care Programs</a>
          <a href="#environmental" onClick={() => onTabChange('home')} className="hover:text-blue-600 transition-colors">Clean Living</a>
          <a href="#store" onClick={() => onTabChange('home')} className="hover:text-blue-600 transition-colors">Store</a>
          <a href="#languages" onClick={() => onTabChange('home')} className="hover:text-blue-600 transition-colors">Languages</a>
          {foundersCount > 0 && (
            <a href="#founders" onClick={() => onTabChange('home')} className="hover:text-blue-600 transition-colors">Founders</a>
          )}
          <a href="#faqs" onClick={() => onTabChange('home')} className="hover:text-blue-600 transition-colors">FAQ</a>
          <a href="#contact" onClick={() => onTabChange('home')} className="hover:text-blue-600 transition-colors">Contact</a>
        </nav>

        {/* Action Button & Tab Return */}
        <div className="flex items-center space-x-2.5">
          {activeTab !== 'home' ? (
            <button
              type="button"
              onClick={() => onTabChange('home')}
              className="text-xs font-extrabold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-3.5 py-2 rounded-xl transition-all cursor-pointer"
            >
              ← Back to Home
            </button>
          ) : (
            <button
              type="button"
              onClick={() => (onOpenApp ? onOpenApp() : window.open('https://play.google.com/store/apps/details?id=com.mitoreboot.app', '_blank'))}
              className="hidden sm:inline-flex items-center gap-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-extrabold text-xs px-4 py-2 rounded-xl shadow-sm transition-all cursor-pointer"
              title="Opens Mito Reboot app directly if installed on your phone"
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Try in App</span>
            </button>
          )}

          {/* Mobile hamburger menu toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer"
            title="Toggle Menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-b border-slate-200 px-4 py-4 space-y-3 text-left font-bold text-sm text-slate-700">
          <a href="#features" onClick={() => { onTabChange('home'); setMobileMenuOpen(false); }} className="block py-1 hover:text-blue-600">Features</a>
          <a href="#specialists" onClick={() => { onTabChange('home'); setMobileMenuOpen(false); }} className="block py-1 hover:text-blue-600">Doctors</a>
          <a href="#breathwork" onClick={() => { onTabChange('home'); setMobileMenuOpen(false); }} className="block py-1 hover:text-blue-600">Breathwork</a>
          <a href="#modules" onClick={() => { onTabChange('home'); setMobileMenuOpen(false); }} className="block py-1 hover:text-blue-600">Care Programs</a>
          <a href="#environmental" onClick={() => { onTabChange('home'); setMobileMenuOpen(false); }} className="block py-1 hover:text-blue-600">Clean Living</a>
          <a href="#store" onClick={() => { onTabChange('home'); setMobileMenuOpen(false); }} className="block py-1 hover:text-blue-600">Store</a>
          <a href="#languages" onClick={() => { onTabChange('home'); setMobileMenuOpen(false); }} className="block py-1 hover:text-blue-600">Languages</a>
          <a href="#screenshots" onClick={() => { onTabChange('home'); setMobileMenuOpen(false); }} className="block py-1 hover:text-blue-600">Screenshots</a>
          <a href="#faqs" onClick={() => { onTabChange('home'); setMobileMenuOpen(false); }} className="block py-1 hover:text-blue-600">FAQ</a>
          <a href="#contact" onClick={() => { onTabChange('home'); setMobileMenuOpen(false); }} className="block py-1 hover:text-blue-600">Contact Us</a>
          <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => { setMobileMenuOpen(false); if (onOpenApp) onOpenApp(); }}
              className="w-full text-center py-2.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-teal-600 text-white rounded-xl text-xs font-black shadow-md flex items-center justify-center gap-2 cursor-pointer"
            >
              <Smartphone className="h-4 w-4" />
              <span>Try in App (Open Mobile App)</span>
            </button>
            <a
              href="https://apps.apple.com/in/app/mito-reboot/id6783705985"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full text-center py-2 bg-slate-900 text-white rounded-xl text-xs font-bold"
            >
              Download on iOS App Store
            </a>
            <a
              href="https://play.google.com/store/apps/details?id=com.mitoreboot.app"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full text-center py-2 bg-slate-100 text-slate-800 rounded-xl text-xs font-bold hover:bg-slate-200"
            >
              Download on Google Play
            </a>
          </div>
        </div>
      )}
    </header>
  );
};

// FOOTER COMPONENT
const Footer: React.FC<{
  onTabChange: (tab: any) => void;
  branding: BrandingProp;
  hasFounders: boolean;
}> = ({ onTabChange, branding, hasFounders }) => {
  return (
    <footer className="bg-slate-950 text-slate-400 py-14 px-4 sm:px-6 text-xs border-t border-slate-800">
      <div className="max-w-7xl mx-auto space-y-10">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-8">
          <div className="space-y-3 max-w-md text-left">
            <div className="flex items-center space-x-2.5">
              <img src={branding.appLogoUrl || '/favicon-64.png'} alt="Logo" width={28} height={28} loading="lazy" className="h-7 w-7 object-contain rounded-lg" />
              <BrandName
                appName={branding.appName}
                className="text-white text-lg font-black tracking-tight"
                supClassName="text-[0.6em] font-extrabold text-blue-400 ml-0.5 -top-1.5 relative"
              />
            </div>
            <p className="text-slate-400 text-xs leading-relaxed font-medium">
              A science-informed preventive health and lifestyle platform. Empowering individuals with continuous glucose telemetry, vagus breathwork, verified doctor video consults, and environmental carcinogen auditing.
            </p>
            {/* Trademark Legal Notice & Corporate Registered Address */}
            <p className="text-[11px] text-slate-500 font-bold">
              © 2026 <BrandName appName={branding.appName} className="text-slate-300" supClassName="text-[0.6em] text-blue-400 -top-1 relative" />. All rights reserved. Mito Reboot™ is a registered trademark.
            </p>
            <div className="pt-2 text-[11px] text-slate-400 border-t border-slate-900/80 space-y-0.5">
              <span className="block font-black text-slate-300">MITOREBOOT PRIVATE LIMITED</span>
              <p>No 11/7, Krishna Residency, Flat No B-1, Basavanagudi, Bangalore South, Bangalore- 560004, Karnataka</p>
              <p className="text-slate-500 text-[10px]">CIN / Registered Healthcare &amp; Wellness Platform &bull; support@mitoreboot.in</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-8 text-left font-semibold">
            <div className="space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-200 block">Product</span>
              <ul className="space-y-1.5 text-slate-400">
                <li><a href="#features" onClick={() => onTabChange('home')} className="hover:text-white transition-colors">Features</a></li>
                <li><a href="#specialists" onClick={() => onTabChange('home')} className="hover:text-white transition-colors">Specialist Doctors</a></li>
                <li><a href="#breathwork" onClick={() => onTabChange('home')} className="hover:text-white transition-colors">Vagus Breathwork</a></li>
                <li><a href="#modules" onClick={() => onTabChange('home')} className="hover:text-white transition-colors">Active Cancer Care</a></li>
                <li><a href="#languages" onClick={() => onTabChange('home')} className="hover:text-white transition-colors">5 Regional Languages</a></li>
                <li><a href="#store" onClick={() => onTabChange('home')} className="hover:text-white transition-colors">Clean Living Store</a></li>
                {hasFounders && (
                  <li><a href="#founders" onClick={() => onTabChange('home')} className="hover:text-white transition-colors">Founders</a></li>
                )}
              </ul>
            </div>

            <div className="space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-200 block">Legal & Privacy</span>
              <ul className="space-y-1.5 text-slate-400">
                <li><a href="/privacy-policy.html" onClick={(e) => { e.preventDefault(); onTabChange('privacy-policy'); }} className="hover:text-white transition-colors cursor-pointer">Privacy Policy</a></li>
                <li><a href="/terms-and-conditions.html" onClick={(e) => { e.preventDefault(); onTabChange('terms-and-conditions'); }} className="hover:text-white transition-colors cursor-pointer">Terms of Service</a></li>
                <li><a href="#contact" onClick={() => onTabChange('home')} className="hover:text-white transition-colors">Contact Support</a></li>
              </ul>
            </div>

            <div className="space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-200 block">Download App</span>
              <div className="flex flex-col gap-2 pt-1">
                <a
                  href="https://apps.apple.com/in/app/mito-reboot/id6783705985"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-[11px] font-bold border border-slate-700 flex items-center gap-1.5"
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  <span>iOS App Store ({CURRENT_APP_VERSION})</span>
                </a>
                <a
                  href="https://play.google.com/store/apps/details?id=com.mitoreboot.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-[11px] font-bold border border-slate-700 flex items-center gap-1.5"
                >
                  <Play className="h-3.5 w-3.5 fill-white" />
                  <span>Google Play Store ({CURRENT_APP_VERSION})</span>
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Medical Disclaimer */}
        <div className="pt-6 border-t border-slate-900 text-[10px] text-slate-500 text-center sm:text-left leading-relaxed">
          <p>
            <strong>Medical Disclaimer:</strong> <BrandName appName={branding.appName} supClassName="text-[0.6em] text-slate-400 -top-1 relative" /> is a mobile lifestyle, metabolic tracking, and wellness application. The content, protocols, and suggestions provided are for informational and educational purposes only, and are not intended as a substitute for clinical diagnosis, oncology counsel, or professional medical advice. Always consult your oncologist or healthcare provider before undertaking intensive dietary modifications or experimental fasting.
          </p>
        </div>
      </div>
    </footer>
  );
};
