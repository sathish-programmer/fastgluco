import React, { useState, useEffect, useRef } from 'react';
import { InteractiveCGMSimulator } from './components/InteractiveCGMSimulator';
import { FeatureBentoGrid } from './components/FeatureBentoGrid';
import { InteractiveBreathworkPacer } from './components/InteractiveBreathworkPacer';
import { QRCodeModal } from './components/QRCodeModal';
import { SocialProofStats } from './components/SocialProofStats';
import { BiomarkerTransformationShowcase } from './components/BiomarkerTransformationShowcase';
import { HeroAppShowcase } from './components/HeroAppShowcase';
import {
  DOCTORS,
  CARE_MODULES,
  LANGUAGES,
  PRODUCTS,
  SCREENS,
  GUIDE_TOPICS,
  GUIDE_VIDEOS,
  type ModuleId,
  TOP_FEATURES,
  type LanguageCode
} from './siteContent';
import {
  Activity,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Droplets,
  Flame,
  Languages,
  Lock,
  Menu,
  Play,
  QrCode,
  Scale,
  Search,
  Smartphone,
  Stethoscope,
  TestTube,
  Wind,
  X
} from 'lucide-react';

const APP_STORE_URL = 'https://apps.apple.com/in/app/mito-reboot/id6783705985';
const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.mitoreboot.app';


/** Shown until the API answers with the live released version (see useAppVersion). */
const FALLBACK_APP_VERSION = 'v6.4.7';

/** Released app version from the backend, so a release needs no website edit. */
const useAppVersion = () => {
  const [version, setVersion] = useState(FALLBACK_APP_VERSION);
  useEffect(() => {
    const baseUrl = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5001/api' : 'https://api.mitoreboot.in/api');
    fetch(`${baseUrl}/config/version-check`)
      .then(r => r.json())
      .then(d => {
        const live = d?.latestReleasedVersion || '';
        // The backend can answer with an old hardcoded version, so never go below the one built in
        if (/^\d+(\.\d+)+$/.test(live) && live.localeCompare(FALLBACK_APP_VERSION.slice(1), undefined, { numeric: true }) > 0) setVersion(`v${live}`);
      })
      .catch(() => {});
  }, []);
  return version;
};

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
  supClassName = 'text-[0.42em] font-semibold ml-[0.15em] -top-[1em] relative select-none leading-none tracking-normal',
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
  const appVersion = useAppVersion();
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
    const appStoreUrl = APP_STORE_URL;
    const playStoreUrl = PLAY_STORE_URL;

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
  const [activeModule, setActiveModule] = useState<ModuleId>('cancer');

  // Active Regional Language Preview
  const [previewLanguage, setPreviewLanguage] = useState<LanguageCode>('en');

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

  if (activeTab === 'privacy-policy' || activeTab === 'terms-and-conditions') {
    const isPrivacy = activeTab === 'privacy-policy';
    return (
      <div className="min-h-screen bg-white flex flex-col justify-between">
        <Header activeTab={activeTab} onTabChange={setActiveTab} branding={branding} foundersCount={0} onOpenApp={openAppOrStore} />
        <main className="flex-grow w-full max-w-3xl mx-auto px-5 sm:px-6 pt-10 pb-20">
          <h1 className="text-3xl sm:text-[42px] font-bold tracking-[-0.032em] leading-tight">
            {isPrivacy ? 'Privacy Policy' : 'Terms & Conditions'} for <BrandName appName={branding.appName} />
          </h1>
          <p className="text-sm text-body mt-3 pb-6 mb-8 border-b border-line">{appVersion} Legal</p>
          <div
            className="text-[15px] text-body leading-relaxed space-y-4 max-w-none break-words"
            dangerouslySetInnerHTML={{ __html: isPrivacy ? privacyData : termsData }}
          />
        </main>
        <Footer appVersion={appVersion} onTabChange={setActiveTab} branding={branding} hasFounders={false} />
      </div>
    );
  }

  const careModule = CARE_MODULES.find((m) => m.id === activeModule) || CARE_MODULES[0];
  const language = LANGUAGES.find((l) => l.code === previewLanguage) || LANGUAGES[0];

  const filteredFaqs = faqsData.filter((faq) => {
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

  return (
    <div className="bg-white min-h-screen flex flex-col">
      <Header activeTab={activeTab} onTabChange={setActiveTab} branding={branding} foundersCount={foundersData.length} onOpenApp={openAppOrStore} />

      {/* Hero */}
      <section className="bg-sky overflow-hidden">
        <div className="wrap pt-10 sm:pt-16 flex flex-col items-center text-center">
          <h1 className="max-w-[1080px] text-[38px] sm:text-[58px] lg:text-[68px] font-bold leading-[1.04] tracking-[-0.04em] [text-wrap:balance]">
            Your cellular health &amp; longevity platform with{' '}
            <BrandName appName={branding.appName} className="text-blue-600" />
          </h1>
          <p className="lead mt-5 sm:mt-6 max-w-[700px] [text-wrap:pretty]">
            Understand your metabolic health, track real-time Abbott FreeStyle Libre CGM glucose spikes, consult certified radiation oncologists &amp; lifestyle physicians, practice vagus breathwork, and build healthier daily habits.
          </p>

          <div className="grid grid-cols-2 sm:flex gap-2.5 mt-7 sm:mt-8 max-sm:w-full">
            <button
              type="button"
              onClick={() => openAppOrStore()}
              className="btn btn-primary max-sm:col-span-2"
              title="Opens the Mito Reboot app directly if installed on your phone"
            >
              <Smartphone className="h-[18px] w-[18px]" />
              Try in App
            </button>
            <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" className="btn bg-white text-ink hover:text-blue-700" aria-label="Download on the App Store">
              App Store
            </a>
            <a href={PLAY_STORE_URL} target="_blank" rel="noopener noreferrer" className="btn bg-white text-ink hover:text-blue-700" aria-label="Get it on Google Play">
              Google Play
            </a>
          </div>

          <div className="flex flex-wrap justify-center gap-x-7 gap-y-3 mt-5">
            <button type="button" onClick={() => setShowQRModal(true)} className="text-link" title="Scan QR Code to download on mobile">
              <QrCode className="h-4 w-4" />
              Scan QR
            </button>
            <button type="button" onClick={handleTrySimulator} className="text-link">
              Explore Live CGM
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-9 sm:mt-12">
          <HeroAppShowcase />
        </div>
      </section>

      <p className="wrap pt-6 pb-8 sm:pb-10 text-center text-sm text-body leading-relaxed">
        Oncology MD review by Dr. Krithikaa Sekar, Abbott FreeStyle Libre telemetry, end-to-end encrypted
      </p>

      {/* What the app covers, then the headline numbers */}
      <section className="wrap">
        <ul className="border-y border-line grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-4 gap-y-6 py-6">
          {[
            { icon: Scale, label: 'Damage vs Repair Engine' },
            { icon: Activity, label: 'Abbott CGM Spikes' },
            { icon: Stethoscope, label: 'Doctor Tele-Consultations' },
            { icon: TestTube, label: 'Home Diagnostic Tests' },
            { icon: Wind, label: 'Vagus Breathwork' },
            { icon: Languages, label: '5 Regional Languages' }
          ].map(({ icon: Icon, label }) => (
            <li key={label} className="text-[13.5px] font-semibold leading-snug">
              <Icon className="h-5 w-5 text-blue-600 mb-2.5" strokeWidth={1.8} />
              {label}
            </li>
          ))}
        </ul>
        <div className="pt-12 sm:pt-16">
          <SocialProofStats />
        </div>

        {/* Top features */}
        <div id="top-features" className="mt-16 sm:mt-24">
          <div className="max-w-2xl">
            <h2 className="h-section">Top features in the app</h2>
            <p className="lead mt-4">What members can do every day on iPhone and Android.</p>
          </div>

          <div className="no-bar mt-8 sm:mt-10 flex md:grid md:grid-cols-3 gap-4 sm:gap-5 overflow-x-auto snap-x max-md:-mx-5 max-md:px-5 max-md:scroll-px-5">
            {TOP_FEATURES.map((item) => (
              <article key={item.title} className="w-[290px] md:w-auto shrink-0 snap-start bg-sky rounded-3xl overflow-hidden flex flex-col">
                <div className="p-6 sm:p-7 pb-6">
                  <h3 className="text-xl font-bold tracking-tight leading-snug">{item.title}</h3>
                  <p className="text-[15px] text-body leading-relaxed mt-2">{item.text}</p>
                </div>
                <div className="mt-auto mx-6 sm:mx-7 aspect-square rounded-t-[22px] overflow-hidden bg-white">
                  <img src={item.image} alt={item.alt} width={680} height={680} loading="lazy" className="w-full h-full object-cover object-top" />
                </div>
              </article>
            ))}
          </div>

          <a href="#features" className="text-link mt-7">
            Explore all features
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </section>

      {/* CGM simulator */}
      <section id="cgm-simulator" className="section">
        <div className="wrap">
          <InteractiveCGMSimulator />
        </div>
      </section>

      <div className="wrap"><hr className="border-line" /></div>

      <FeatureBentoGrid appName={branding.appName} onOpenApp={openAppOrStore} />

      {/* Specialists */}
      <section id="specialists" className="section bg-mist">
        <div className="wrap">
          <div className="max-w-2xl">
            <h2 className="h-section">Consult top specialists in-app</h2>
            <p className="lead mt-4">
              Book live, secure video appointments with certified oncologists, pulmonologists, and lifestyle doctors focused on prevention and long-term health.
            </p>
          </div>

          <div className="no-bar flex sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 mt-10 sm:mt-12 max-sm:overflow-x-auto max-sm:snap-x max-sm:-mx-5 max-sm:px-5 max-sm:scroll-px-5">
            {DOCTORS.map((doc) => (
              <article key={doc.fullName} className="bg-white rounded-3xl p-3 flex flex-col max-sm:w-[295px] max-sm:shrink-0 max-sm:snap-start">
                <div>
                  <div className="h-60 sm:h-72 w-full rounded-2xl overflow-hidden bg-sky shrink-0 isolate">
                    <img
                      src={doc.photo}
                      alt={doc.fullName}
                      loading="lazy"
                      className={`h-full w-full object-cover ${doc.photoClass || 'object-top'}`}
                      onError={(e) => { (e.target as any).src = '/favicon.jpg'; }}
                    />
                  </div>
                  <div className="px-3 pt-5">
                    <h3 className="text-lg font-bold tracking-tight leading-snug">{doc.name}</h3>
                    <p className="text-[13px] font-semibold text-blue-700 mt-0.5">{doc.badge}</p>
                    <p className="text-sm font-semibold mt-3">{doc.speciality}</p>
                    <p className="text-[13px] text-body mt-0.5">{doc.credentials}</p>
                  </div>
                </div>
                <p className="text-sm text-body leading-relaxed mt-3 px-3">{doc.bio}</p>
                <div className="mt-auto pt-5 px-3 pb-3 flex items-center justify-between gap-3">
                  <div className="text-sm text-body">
                    <span className="text-lg font-bold text-ink tracking-tight">{doc.fee}</span> / 30 mins
                  </div>
                  <button
                    type="button"
                    onClick={() => openAppOrStore('doctors')}
                    className="btn h-10 px-4 text-sm bg-sky text-blue-700 hover:bg-blue-100"
                    title="Opens doctor booking in the Mito Reboot mobile app"
                  >
                    Book via App
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Breathwork */}
      <section id="breathwork" className="section">
        <div className="wrap">
          <InteractiveBreathworkPacer />
        </div>
      </section>

      {/* Care programs */}
      <section id="modules" className="pb-16 sm:pb-24">
        <div className="wrap">
          <div className="max-w-2xl">
            <h2 className="h-section">Specialized care programs</h2>
            <p className="lead mt-4">
              Whether you are preventing disease or navigating active medical care, <BrandName appName={branding.appName} /> provides evidence-based, doctor-formulated lifestyle guidance.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-5 lg:gap-12 mt-10">
            <div className="no-bar min-w-0 flex lg:flex-col gap-1.5 overflow-x-auto max-lg:-mx-5 max-lg:px-5 sm:max-lg:-mx-6 sm:max-lg:px-6">
              {CARE_MODULES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={activeModule === m.id}
                  onClick={() => setActiveModule(m.id)}
                  className={`shrink-0 text-left px-4 py-3 rounded-xl text-[15px] font-semibold transition-colors cursor-pointer ${
                    activeModule === m.id ? 'bg-sky text-blue-700' : 'text-body hover:bg-mist hover:text-ink max-lg:bg-mist'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="card min-w-0 p-6 sm:p-10 lg:min-h-[430px] grid grid-cols-1 md:grid-cols-[1.25fr_1fr] gap-8 lg:gap-12 items-center">
              <div>
                <p className="text-sm font-semibold text-blue-700">{careModule.tag}</p>
                <h3 className="text-2xl sm:text-[28px] font-bold tracking-[-0.025em] leading-tight mt-2 [text-wrap:balance]">{careModule.title}</h3>
                <p className="text-[15px] text-body leading-relaxed mt-4">
                  {careModule.description.split('{app}').map((part, i) => (
                    <React.Fragment key={i}>
                      {i > 0 && <BrandName appName={branding.appName} />}
                      {part}
                    </React.Fragment>
                  ))}
                </p>
                <ul className="mt-5 space-y-2.5">
                  {careModule.points.map((point) => (
                    <li key={point} className="flex gap-2.5 text-sm font-medium leading-relaxed">
                      <Check className="h-4 w-4 text-blue-600 shrink-0 mt-[3px]" strokeWidth={2.5} />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-mist rounded-2xl p-5 sm:p-6">
                <div className="text-sm text-body">{careModule.cardLabel}</div>
                <div className="text-[22px] font-bold tracking-[-0.025em] mt-0.5">{careModule.cardBadge}</div>
                {careModule.notes?.map((note) => (
                  <div key={note.title} className="mt-4 pt-4 border-t border-[#DCE6F4]">
                    <div className="text-sm font-semibold">{note.title}</div>
                    <p className="text-sm text-body leading-relaxed mt-1">{note.text}</p>
                  </div>
                ))}
                {careModule.readings && (
                  <dl className="mt-4">
                    {careModule.readings.map((r) => (
                      <div key={r.label} className="flex justify-between gap-4 py-3 border-t border-[#DCE6F4] text-sm">
                        <dt className="text-body">{r.label}</dt>
                        <dd className="font-semibold text-right">{r.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Clean living audit */}
      <section id="environmental" className="section bg-mist">
        <div className="wrap">
          <div className="max-w-2xl">
            <h2 className="h-section">Eliminate silent environmental carcinogens</h2>
            <p className="lead mt-4">
              Chronic inflammation is often driven by daily hidden exposures. Audit and eliminate toxic synthetic coatings, microplastics, and contaminated water.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-x-10 gap-y-9 mt-12">
            {[
              {
                icon: Flame,
                title: 'Synthetic Non-Stick & PFAS',
                text: 'Eliminate forever chemicals released from scratched non-stick pans. Swap to 304 food-grade stainless steel, seasoned cast iron, and pure ceramic.',
                audit: 'Kitchen Safety Audit'
              },
              {
                icon: Wind,
                title: 'PM2.5 Smog & Microplastics',
                text: 'Audit fine particulate inhalation and heated food storage in disposable plastic. Protect alveoli and gut epithelial lining with HEPA filtration.',
                audit: 'Air & Storage Defense'
              },
              {
                icon: Droplets,
                title: 'Pesticides & Water Quality',
                text: 'Detect organophosphates and endocrine disruptors in tap water and raw produce. Use multi-stage RO/UV filtration and baking soda soak rinses.',
                audit: 'Produce & Water Audit'
              }
            ].map(({ icon: Icon, title, text, audit }) => (
              <div key={title} className="border-t border-[#CFDCEE] pt-6">
                <Icon className="h-6 w-6 text-blue-600" strokeWidth={1.8} />
                <h3 className="text-xl font-bold tracking-tight mt-4">{title}</h3>
                <p className="text-[15px] text-body leading-relaxed mt-2">{text}</p>
                <p className="text-sm font-semibold text-blue-700 mt-4">{audit}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Languages */}
      <section id="languages" className="section">
        <div className="wrap grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center">
          <div className="min-w-0">
            <h2 className="h-section">Health insights in your mother tongue</h2>
            <p className="lead mt-4">
              Medical knowledge should have no language barriers. <BrandName appName={branding.appName} /> is completely localized across English, Tamil, Telugu, Kannada, and Hindi.
            </p>
            <div className="flex flex-wrap gap-2 mt-7">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  aria-pressed={previewLanguage === lang.code}
                  aria-label={lang.label}
                  onClick={() => setPreviewLanguage(lang.code)}
                  className={`h-11 px-4 rounded-xl text-[15px] font-semibold border transition-colors cursor-pointer ${
                    previewLanguage === lang.code ? 'bg-sky border-blue-600 text-blue-700' : 'bg-white border-line text-body hover:text-ink hover:bg-mist'
                  }`}
                >
                  {lang.native}
                </button>
              ))}
            </div>
          </div>

          <div className="min-w-0 bg-sky rounded-[28px] sm:rounded-[36px] p-7 sm:p-12 sm:min-h-[340px] flex flex-col justify-center">
            <p className="text-sm font-semibold text-blue-700">In-app preview, {language.label}</p>
            <p lang={language.code} className="text-[22px] sm:text-[28px] font-semibold leading-[1.45] tracking-[-0.01em] mt-4">
              {language.sample}
            </p>
            <p className="text-sm text-body mt-6">
              Switch anytime from the app header or profile with instant language synchronization.
            </p>
          </div>
        </div>
      </section>

      {/* Store */}
      <section id="store" className="pb-16 sm:pb-24">
        <div className="wrap">
          <div className="max-w-2xl">
            <h2 className="h-section">Verified clean living products</h2>
            <p className="lead mt-4">
              Avoid counterfeit sensors and toxic kitchenware. Order verified products vetted directly by the <BrandName appName={branding.appName} /> clinical team, priced strictly in Indian Rupees (₹).
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5 mt-10 sm:mt-12">
            {PRODUCTS.map((product) => (
              <div key={product.name} className="card p-6 sm:p-7 flex flex-col">
                <p className="text-sm font-semibold text-blue-700">{product.category}</p>
                <h3 className="text-xl font-bold tracking-tight leading-snug mt-2">{product.name}</h3>
                <p className="text-[15px] text-body leading-relaxed mt-2.5">{product.text}</p>
                <div className="mt-auto pt-7 flex items-center justify-between gap-3">
                  <span className="text-sm text-body">{product.note}</span>
                  <button type="button" onClick={() => openAppOrStore('shop')} className="text-link" title={product.title}>
                    Available in App
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Screenshots */}
      <section id="screenshots" className="section bg-sky">
        <div className="wrap">
          <div className="max-w-2xl">
            <h2 className="h-section">Application screens</h2>
            <p className="lead mt-4">Designed with medical clarity, accessibility, and high contrast for daily tracking.</p>
          </div>

          <div className="no-bar mt-10 sm:mt-12 flex lg:grid lg:grid-cols-6 gap-4 overflow-x-auto snap-x max-lg:-mx-5 max-lg:px-5 max-lg:scroll-px-5">
            {SCREENS.map((screen) => (
              <figure key={screen.file} className="w-[210px] lg:w-auto shrink-0 snap-start">
                <div className="aspect-[560/1229] bg-white rounded-[28px] overflow-hidden border-[5px] border-ink">
                  <img src={screen.file} alt={`${screen.title} screen`} loading="lazy" className="w-full h-full object-cover object-top" />
                </div>
                <figcaption className="mt-4 text-[15px] font-semibold">
                  {screen.title}
                  <span className="block text-sm font-normal text-body mt-0.5">{screen.desc}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* Member video guides: streamed inside the app only */}
      <section id="tutorials" className="w-full min-w-0 section">
        <div className="wrap grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-10 lg:gap-16 items-center">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 mb-3">
              <Lock className="h-4 w-4" />
              In-app exclusive for paid members
            </p>
            <h2 className="h-section">Video guides &amp; sensor setup</h2>
            <p className="lead mt-4">
              Step-by-step video instructions on applying CGM sensors, logging meals with AI, and interpreting glucose spikes, unlocked inside the mobile app for paid members.
            </p>

            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5 mt-8">
              {GUIDE_TOPICS.map((item) => (
                <li key={item.title}>
                  <p className="text-[15px] font-semibold">{item.title}</p>
                  <p className="text-sm text-body leading-relaxed mt-0.5">{item.desc}</p>
                </li>
              ))}
            </ul>

            <div className="flex flex-col sm:flex-row gap-2.5 mt-8">
              <button type="button" onClick={() => openAppOrStore('Educational')} className="btn btn-primary">
                <Smartphone className="h-[18px] w-[18px]" />
                <span>Open in {branding.appName} App</span>
              </button>
              <button type="button" onClick={() => setShowQRModal(true)} className="btn btn-light">
                <QrCode className="h-[18px] w-[18px]" />
                Scan QR to Get App
              </button>
            </div>
          </div>

          <div className="min-w-0 card p-3">
            <button
              type="button"
              onClick={() => openAppOrStore('Educational')}
              className="w-full aspect-video rounded-2xl bg-sky hover:bg-blue-100 transition-colors flex flex-col items-center justify-center p-5 text-center cursor-pointer"
            >
              <span className="h-14 w-14 rounded-full bg-white text-blue-600 flex items-center justify-center">
                <Play className="h-5 w-5 fill-blue-600 ml-0.5" />
              </span>
              <span className="text-lg font-bold tracking-tight mt-4">Premium Video Library</span>
              <span className="text-sm text-body mt-1">Unlock with an active membership inside the mobile app</span>
            </button>

            <div className="px-3 pt-2 divide-y divide-line">
              {GUIDE_VIDEOS.map((video) => (
                <button
                  key={video.title}
                  type="button"
                  onClick={() => openAppOrStore('Educational')}
                  className="w-full py-4 flex items-center justify-between gap-4 text-left cursor-pointer group"
                >
                  <span className="min-w-0">
                    <span className="block text-[15px] font-semibold group-hover:text-blue-700 transition-colors">{video.title}</span>
                    <span className="block text-sm text-body">{video.tag}, paid members</span>
                  </span>
                  <Lock className="h-4 w-4 text-body shrink-0" aria-label="Opens in app" />
                </button>
              ))}
            </div>
          </div>
        </div>
        <p className="wrap mt-8 text-sm text-body leading-relaxed">
          To protect member-only clinical training, sensor setup tutorials and expert video discussions are not streamed on the public web. Sign in with an active plan on iOS or Android to watch in full HD.
        </p>
      </section>

      {/* Founders */}
      {foundersData.length > 0 && (
        <section id="founders" className="section bg-mist">
          <div className="wrap">
            <div className="max-w-2xl">
              <h2 className="h-section">Meet our founders</h2>
              <p className="lead mt-4">
                Discover the medical credentials, achievements, and driving vision behind <BrandName appName={branding.appName} />.
              </p>
            </div>

            <div className="mt-10 sm:mt-12 space-y-5">
              {foundersData.map((founder, idx) => (
                <article key={founder._id || idx} className="bg-white rounded-3xl p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-[1fr_1.4fr] gap-7 lg:gap-12">
                  <div className="min-w-0">
                    {founder.videoUrl ? (
                      <div className="w-full aspect-video bg-sky rounded-2xl overflow-hidden relative">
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
                      <div className="w-full aspect-video bg-sky rounded-2xl flex items-center justify-center text-blue-600">
                        <Stethoscope className="h-10 w-10" strokeWidth={1.5} />
                      </div>
                    )}
                    <h3 className="text-2xl font-bold tracking-[-0.025em] mt-5">{founder.name}</h3>
                    <p className="text-[15px] font-semibold text-blue-700 mt-0.5">{founder.role}</p>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-9 gap-y-6 content-start">
                    {[
                      ['Background', founder.background],
                      ['Work done', founder.workDone],
                      ['Achievements', founder.achievements],
                      ['Mission', founder.tryingToSolve]
                    ].filter(([, text]) => text).map(([label, text]) => (
                      <div key={label}>
                        <dt className="text-[15px] font-semibold">{label}</dt>
                        <dd className="text-sm text-body leading-relaxed mt-1 whitespace-pre-line">{text}</dd>
                      </div>
                    ))}
                  </dl>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Biomarkers */}
      <section className="section">
        <div className="wrap">
          <BiomarkerTransformationShowcase />
        </div>
      </section>

      {/* FAQs */}
      <section id="faqs" className="section bg-mist">
        <div className="wrap grid grid-cols-1 lg:grid-cols-[1fr_1.6fr] gap-9 lg:gap-16 items-start">
          <div className="min-w-0">
            <h2 className="h-section">Frequently asked questions</h2>
            <p className="lead mt-4">
              Everything you need to know about <BrandName appName={branding.appName} />, sensor uploads, and specialist consultations.
            </p>

            <div className="relative mt-7">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-body" />
              <input
                type="text"
                value={faqSearchQuery}
                onChange={(e) => setFaqSearchQuery(e.target.value)}
                placeholder="Search CGM, fasting, doctor…"
                aria-label="Search questions by keyword"
                className="field !pl-11 !pr-11"
              />
              {faqSearchQuery && (
                <button
                  type="button"
                  onClick={() => setFaqSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-body hover:text-ink p-1.5 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-2 mt-4">
              {([
                { id: 'all', label: 'All Questions' },
                { id: 'cgm', label: 'CGM & Sensors' },
                { id: 'consult', label: 'Doctor Consults' },
                { id: 'diet', label: 'Fasting & Diet' },
                { id: 'plans', label: 'Pricing & Plans' }
              ] as const).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={activeFaqCategory === cat.id}
                  onClick={() => { setActiveFaqCategory(cat.id); setOpenFaqIndex(null); }}
                  className={`px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                    activeFaqCategory === cat.id ? 'bg-blue-600 text-white' : 'bg-white text-body hover:text-ink'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="min-w-0">
            {filteredFaqs.length === 0 ? (
              <div className="bg-white rounded-3xl text-center py-12 px-5">
                <p className="text-[15px] text-body">No questions found matching your search.</p>
                <button type="button" onClick={() => { setFaqSearchQuery(''); setActiveFaqCategory('all'); }} className="text-link mt-3">
                  Clear search and filters
                </button>
              </div>
            ) : (
              <>
                <div className="bg-white rounded-3xl px-5 sm:px-8 divide-y divide-line">
                  {filteredFaqs.map((faq, idx) => (
                    <div key={faq._id || faq.question}>
                      <button
                        type="button"
                        aria-expanded={openFaqIndex === idx}
                        onClick={() => setOpenFaqIndex(openFaqIndex === idx ? null : idx)}
                        className="w-full py-5 text-left flex justify-between items-center gap-5 text-base font-semibold hover:text-blue-700 transition-colors cursor-pointer"
                      >
                        <span>{faq.question}</span>
                        <ChevronDown className={`h-5 w-5 shrink-0 text-body transition-transform ${openFaqIndex === idx ? 'rotate-180' : ''}`} />
                      </button>
                      {openFaqIndex === idx && (
                        <p className="pb-6 -mt-1 pr-8 text-[15px] text-body leading-relaxed">{faq.answer}</p>
                      )}
                    </div>
                  ))}
                </div>
                <p className="text-sm text-body mt-4 px-1">
                  Showing {filteredFaqs.length} of {faqsData.length} questions
                </p>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="section">
        <div className="wrap grid grid-cols-1 lg:grid-cols-[1fr_1.2fr] gap-10 lg:gap-16 items-start">
          <div className="min-w-0">
            <h2 className="h-section">Need assistance? Reach our team</h2>
            <p className="lead mt-4">
              Have questions about Abbott sensor uploads, doctor video consultations, or lab tests? Our clinical support team is here to help.
            </p>
            <a href="mailto:support@mitoreboot.in" className="text-link !text-base mt-6">support@mitoreboot.in</a>
          </div>

          <form onSubmit={handleContactSubmit} className="card min-w-0 p-5 sm:p-8 space-y-5">
            {formSuccess && (
              <div role="status" className="p-4 bg-emerald-50 text-emerald-900 text-sm font-medium rounded-xl flex items-start gap-2.5">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                <span>Thank you! Your message has been received. Our team will contact you shortly.</span>
              </div>
            )}
            <div>
              <label htmlFor="contact-name" className="block text-sm font-semibold mb-1.5">Full Name</label>
              <input id="contact-name" type="text" required autoComplete="name" value={contactName} onChange={(e) => setContactName(e.target.value)} placeholder="e.g. Dr. Rajesh Kumar" className="field" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="contact-email" className="block text-sm font-semibold mb-1.5">Email Address</label>
                <input id="contact-email" type="email" required autoComplete="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="name@example.com" className="field" />
              </div>
              <div>
                <label htmlFor="contact-mobile" className="block text-sm font-semibold mb-1.5">Mobile Number (Optional)</label>
                <input id="contact-mobile" type="tel" autoComplete="tel" value={contactMobile} onChange={(e) => setContactMobile(e.target.value)} placeholder="+91 98765 43210" className="field" />
              </div>
            </div>
            <div>
              <label htmlFor="contact-message" className="block text-sm font-semibold mb-1.5">Your Question or Inquiry</label>
              <textarea
                id="contact-message"
                required
                value={contactMessage}
                onChange={(e) => setContactMessage(e.target.value)}
                placeholder="Ask about Abbott sensor uploads, doctor consults, cancer care protocols, or app features..."
                className="field h-32 block"
              />
            </div>
            <button type="submit" disabled={submitting} className="btn btn-primary w-full disabled:opacity-60">
              {submitting ? 'Submitting Inquiry...' : 'Send Inquiry to Support'}
            </button>
          </form>
        </div>
      </section>

      <QRCodeModal isOpen={showQRModal} onClose={() => setShowQRModal(false)} appName={branding.appName} />

      <Footer appVersion={appVersion} onTabChange={setActiveTab} branding={branding} hasFounders={foundersData.length > 0} />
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

interface NavItem {
  href: string;
  label: string;
  desc: string;
}

const PRODUCT_LINKS: NavItem[] = [
  { href: '#features', label: 'Features', desc: 'Everything the app tracks' },
  { href: '#modules', label: 'Care Programs', desc: 'Plans for specific conditions' },
  { href: '#breathwork', label: 'Breathwork', desc: 'Guided one-minute session' },
  { href: '#environmental', label: 'Clean Living', desc: 'Cookware, air and water checks' },
  { href: '#screenshots', label: 'Screenshots', desc: 'A look inside the app' },
  { href: '#languages', label: 'Languages', desc: 'Available in five languages' }
];

// Sticky header: four entries on desktop, everything else lives in the Product and Company panels
const Header: React.FC<{
  activeTab: string;
  onTabChange: (tab: any) => void;
  branding: BrandingProp;
  foundersCount: number;
  onOpenApp: (path?: string) => void;
}> = ({ activeTab, onTabChange, branding, foundersCount, onOpenApp }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openPanel, setOpenPanel] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  const closeAll = () => {
    setOpenPanel(null);
    setMobileMenuOpen(false);
  };
  const follow = () => {
    onTabChange('home');
    closeAll();
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeAll(); };
    const onPointer = (e: PointerEvent) => {
      if (!headerRef.current?.contains(e.target as Node)) closeAll();
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, []);

  // The phone menu covers the screen, so the page behind it must not scroll
  useEffect(() => {
    document.documentElement.style.overflow = mobileMenuOpen ? 'hidden' : '';
    return () => { document.documentElement.style.overflow = ''; };
  }, [mobileMenuOpen]);

  // A phone rotated or a window widened past the menu's breakpoint would stay scroll-locked
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 1024px)');
    const onWide = () => { if (wide.matches) setMobileMenuOpen(false); };
    wide.addEventListener('change', onWide);
    return () => wide.removeEventListener('change', onWide);
  }, []);

  const companyLinks: NavItem[] = [
    ...(foundersCount > 0 ? [{ href: '#founders', label: 'Founders', desc: 'The people behind it' }] : []),
    { href: '#faqs', label: 'FAQ', desc: 'Answers to common questions' },
    { href: '#contact', label: 'Contact', desc: 'Reach our support team' }
  ];
  const groups = [
    { label: 'Product', links: PRODUCT_LINKS, panel: 'w-[560px] grid-cols-2' },
    { label: 'Company', links: companyLinks, panel: 'w-[280px] grid-cols-1' }
  ];
  const directLinks = [
    { href: '#specialists', label: 'Doctors' },
    { href: '#store', label: 'Store' }
  ];
  const mobilePrimary: NavItem[] = [
    PRODUCT_LINKS[0],
    { href: '#specialists', label: 'Doctors', desc: 'Video consults with specialists' },
    PRODUCT_LINKS[1],
    { href: '#store', label: 'Store', desc: 'Verified clean living products' }
  ];
  const mobileSecondary = [...PRODUCT_LINKS.slice(2), ...companyLinks];
  const navItem = 'h-10 px-4 rounded-full inline-flex items-center gap-1 text-[15px] font-medium text-ink hover:bg-ink/5 transition-colors cursor-pointer';

  const renderGroup = (group: (typeof groups)[number]) => {
    const isOpen = openPanel === group.label;
    return (
      <div key={group.label} className="relative">
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setOpenPanel(isOpen ? null : group.label)}
          className={`${navItem} ${isOpen ? 'bg-ink/5' : ''}`}
        >
          {group.label}
          <ChevronDown className={`h-4 w-4 text-body transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </button>
        {isOpen && (
          <div className={`absolute top-full left-1/2 -translate-x-1/2 mt-3 p-2.5 grid gap-1 bg-white rounded-3xl shadow-[0_30px_70px_-20px_rgba(15,27,45,0.28),0_0_0_1px_rgba(15,27,45,0.05)] ${group.panel}`}>
            {group.links.map((link) => (
              <a key={link.href} href={link.href} onClick={follow} className="px-4 py-3 rounded-2xl hover:bg-mist transition-colors">
                <span className="block text-[15px] font-semibold">{link.label}</span>
                <span className="block text-sm text-body mt-0.5">{link.desc}</span>
              </a>
            ))}
          </div>
        )}
      </div>
    );
  };

  const onHero = activeTab === 'home' && !scrolled && !mobileMenuOpen;

  return (
    <header ref={headerRef} className={`sticky top-0 z-50 transition-colors duration-200 ${onHero ? 'bg-sky' : 'bg-white shadow-[0_1px_0_#E3EBF6]'}`}>
      <div className="wrap h-[68px] flex lg:grid lg:grid-cols-[1fr_auto_1fr] justify-between items-center gap-4 max-[359px]:gap-2">
        <a
          href="/"
          onClick={(e) => { e.preventDefault(); follow(); }}
          aria-label="Mito Reboot home"
          title={branding.appTagline}
          className="flex items-center gap-2.5 select-none shrink-0 justify-self-start"
        >
          <img src={branding.appLogoUrl || '/favicon-64.png'} alt="Logo" width={32} height={32} className="h-8 w-8 object-contain rounded-lg" />
          <BrandName appName={branding.appName} className="text-xl max-[359px]:text-base font-bold tracking-tight leading-none" />
        </a>

        <nav aria-label="Main" className="hidden lg:flex items-center gap-1">
          {renderGroup(groups[0])}
          {directLinks.map((link) => (
            <a key={link.href} href={link.href} onClick={follow} className={navItem}>{link.label}</a>
          ))}
          {renderGroup(groups[1])}
        </nav>

        <div className="flex items-center gap-1.5 justify-self-end">
          {activeTab !== 'home' ? (
            <button type="button" onClick={() => onTabChange('home')} className="btn h-10 px-4 text-sm bg-sky text-blue-700 hover:bg-blue-100">
              Back to Home
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenApp()}
              className={`btn btn-primary h-10 px-5 max-[359px]:px-3 text-sm ${mobileMenuOpen ? 'invisible' : ''} ${onHero ? 'max-sm:hidden' : ''}`}
              title="Opens Mito Reboot app directly if installed on your phone"
            >
              Try in App
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2.5 -mr-2.5 rounded-full hover:bg-ink/5 cursor-pointer"
            title="Toggle Menu"
            aria-label="Menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="lg:hidden absolute inset-x-0 top-full h-[calc(100dvh-68px)] bg-white flex flex-col menu-in">
          <nav aria-label="Main" className="wrap flex-1 min-h-0 overflow-y-auto pt-3 pb-6">
            {mobilePrimary.map((link) => (
              <a key={link.href} href={link.href} onClick={follow} className="flex items-center justify-between gap-4 py-[15px] border-b border-line active:text-blue-700">
                <span>
                  <span className="block text-[25px] font-bold tracking-[-0.03em] leading-tight">{link.label}</span>
                  <span className="block text-sm text-body mt-1">{link.desc}</span>
                </span>
                <ArrowRight className="h-5 w-5 text-blue-600 shrink-0" />
              </a>
            ))}
            <div className="flex flex-wrap gap-2 pt-6">
              {mobileSecondary.map((link) => (
                <a key={link.href} href={link.href} onClick={follow} className="h-11 px-4 rounded-full bg-mist inline-flex items-center text-[15px] font-semibold active:bg-sky active:text-blue-700">{link.label}</a>
              ))}
            </div>
          </nav>
          <div className="wrap shrink-0 pt-3 pb-[calc(env(safe-area-inset-bottom)+20px)]">
            <button type="button" onClick={() => { closeAll(); onOpenApp(); }} className="btn btn-primary w-full !h-[52px] text-base">
              <Smartphone className="h-[18px] w-[18px]" />
              Try in App
            </button>
            <p className="flex justify-center gap-7 pt-4 text-sm font-semibold text-body">
              <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" className="py-1">App Store</a>
              <a href={PLAY_STORE_URL} target="_blank" rel="noopener noreferrer" className="py-1">Google Play</a>
            </p>
          </div>
        </div>
      )}
    </header>
  );
};

// Footer
const Footer: React.FC<{
  onTabChange: (tab: any) => void;
  branding: BrandingProp;
  hasFounders: boolean;
  appVersion: string;
}> = ({ appVersion, onTabChange, branding, hasFounders }) => {
  const linkClass = 'block py-1 hover:text-ink transition-colors';
  const goHome = () => onTabChange('home');
  return (
    <footer className="bg-mist text-body text-sm overflow-hidden">
      <div className="wrap pt-14 sm:pt-[72px]">
        <div className="grid grid-cols-2 lg:grid-cols-[1.9fr_1fr_1fr_1.2fr] gap-x-5 gap-y-9 lg:gap-12 pb-11">
          <div className="col-span-2 lg:col-span-1 max-w-[400px]">
            <div className="flex items-center gap-2.5 text-ink">
              <img src={branding.appLogoUrl || '/favicon-64.png'} alt="Logo" width={30} height={30} loading="lazy" className="h-[30px] w-[30px] object-contain rounded-lg" />
              <BrandName appName={branding.appName} className="text-lg font-bold tracking-tight" />
            </div>
            {branding.appTagline && <p className="mt-3 font-semibold text-ink">{branding.appTagline}</p>}
            <p className="mt-4 leading-relaxed">
              A science-informed preventive health and lifestyle platform. Empowering individuals with continuous glucose telemetry, vagus breathwork, verified doctor video consults, and environmental carcinogen auditing.
            </p>
            <div className="mt-5 text-[13px] leading-relaxed">
              <span className="block font-semibold text-ink">MITOREBOOT PRIVATE LIMITED</span>
              No 11/7, Krishna Residency, Flat No B-1, Basavanagudi, Bangalore South, Bangalore- 560004, Karnataka
              <span className="block mt-1">CIN / Registered Healthcare &amp; Wellness Platform</span>
              <a href="mailto:support@mitoreboot.in" className="hover:text-ink">support@mitoreboot.in</a>
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-ink mb-2.5">Product</h3>
            <a href="#features" onClick={goHome} className={linkClass}>Features</a>
            <a href="#specialists" onClick={goHome} className={linkClass}>Specialist Doctors</a>
            <a href="#breathwork" onClick={goHome} className={linkClass}>Vagus Breathwork</a>
            <a href="#modules" onClick={goHome} className={linkClass}>Active Cancer Care</a>
            <a href="#languages" onClick={goHome} className={linkClass}>5 Regional Languages</a>
            <a href="#store" onClick={goHome} className={linkClass}>Clean Living Store</a>
            {hasFounders && <a href="#founders" onClick={goHome} className={linkClass}>Founders</a>}
          </div>

          <div>
            <h3 className="font-semibold text-ink mb-2.5">Legal &amp; Privacy</h3>
            <a href="/privacy-policy.html" onClick={(e) => { e.preventDefault(); onTabChange('privacy-policy'); }} className={linkClass}>Privacy Policy</a>
            <a href="/terms-and-conditions.html" onClick={(e) => { e.preventDefault(); onTabChange('terms-and-conditions'); }} className={linkClass}>Terms of Service</a>
            <a href="#contact" onClick={goHome} className={linkClass}>Contact Support</a>
          </div>

          <div className="col-span-2 lg:col-span-1">
            <h3 className="font-semibold text-ink mb-2.5">Download App</h3>
            <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>iOS App Store ({appVersion})</a>
            <a href={PLAY_STORE_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>Google Play Store ({appVersion})</a>
          </div>
        </div>

        <div className="pt-6 border-t border-[#DDE7F4] text-xs leading-relaxed">
          <p>
            <strong className="text-ink">Medical Disclaimer:</strong> <BrandName appName={branding.appName} /> is a mobile lifestyle, metabolic tracking, and wellness application. The content, protocols, and suggestions provided are for informational and educational purposes only, and are not intended as a substitute for clinical diagnosis, oncology counsel, or professional medical advice. Always consult your oncologist or healthcare provider before undertaking intensive dietary modifications or experimental fasting.
          </p>
          <p className="mt-3">
            © 2026 <BrandName appName={branding.appName} />. All rights reserved. Mito Reboot™ is a registered trademark.
          </p>
        </div>
      </div>

      {/* Big brand wordmark */}
      <div aria-hidden="true" className="mt-7 pb-[0.12em] select-none pointer-events-none text-center leading-none font-extrabold tracking-[-0.06em] whitespace-nowrap text-[15.5vw] bg-gradient-to-b from-[#BCD3FA] to-[#E3EDFD] bg-clip-text text-transparent">
        {branding.appName || 'Mito_Reboot'}
      </div>
    </footer>
  );
};
