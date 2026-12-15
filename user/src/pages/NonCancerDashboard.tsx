import React, { useState, useEffect, useMemo, useRef, Suspense, lazy } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { HabitsService } from '../services/habitsService';
import type { HabitLog } from '../services/habitsService';
import { PullToRefresh } from '../components/PullToRefresh';
import { HabitStreakBadge } from '../components/HabitStreakBadge';
import { flushOfflineQueue } from '../utils/offlineSyncQueue';
import { Skull, Frown, Moon, Cigarette, Wine, Pill, Leaf, Timer, Cherry, Activity, User, Palette, ShieldCheck, Microscope, ArrowRight, Calendar, X, Scale, Stethoscope, Flame, Dna, ShieldPlus, Globe, BrainCircuit, ShoppingBag, ArrowLeft, Bot, DownloadCloud, Utensils, Filter, ChevronDown, Loader2, Wind, TrendingUp, TrendingDown, LineChart, Maximize2, Info, ClipboardCheck, MessageCircle } from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Area,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  CartesianGrid
} from 'recharts';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { DailyLoggingChatbotModal } from '../components/DailyLoggingChatbotModal';
import { SymptomCheckAIChatModal } from '../components/SymptomCheckAIChatModal';
import { AiBannerQuickNudge } from '../components/AiBannerQuickNudge';
import { useConsultation } from '../context/ConsultationContext';
import { getNextCheckinDueDate } from '../utils/symptomCheckinHelper';
import { ModeSwitcher } from '../components/ModeSwitcher';
import { Dashboard } from './Dashboard';
import { ExploreFeaturesGrid } from '../components/ExploreFeaturesGrid';
import { apiFetch } from '../utils/apiFetch';

// Code-split habit screens & clinical modules to eliminate monolithic chunking & preserve old business logic
const StressLogScreen = lazy(() => import('../screens/HabitScreens/StressLogScreen').then(m => ({ default: m.StressLogScreen })));
const SmokingLogScreen = lazy(() => import('../screens/HabitScreens/SmokingLogScreen').then(m => ({ default: m.SmokingLogScreen })));
const SubstancesLogScreen = lazy(() => import('../screens/HabitScreens/SubstancesLogScreen').then(m => ({ default: m.SubstancesLogScreen })));
const IntimacyCheckScreen = lazy(() => import('../screens/HabitScreens/IntimacyCheckScreen').then(m => ({ default: m.IntimacyCheckScreen })));
const FastingLogScreen = lazy(() => import('../screens/HabitScreens/FastingLogScreen').then(m => ({ default: m.FastingLogScreen })));
const StillnessLogScreen = lazy(() => import('../screens/HabitScreens/StillnessLogScreen').then(m => ({ default: m.StillnessLogScreen })));
const JoyLogScreen = lazy(() => import('../screens/HabitScreens/JoyLogScreen').then(m => ({ default: m.JoyLogScreen })));
const SleepLogScreen = lazy(() => import('../screens/HabitScreens/SleepLogScreen').then(m => ({ default: m.SleepLogScreen })));
const MovementLogScreen = lazy(() => import('../screens/HabitScreens/MovementLogScreen').then(m => ({ default: m.MovementLogScreen })));
const AlcoholLogScreen = lazy(() => import('../screens/HabitScreens/AlcoholLogScreen').then(m => ({ default: m.AlcoholLogScreen })));
const ShopScreen = lazy(() => import('../screens/Shop/ShopScreen').then(m => ({ default: m.ShopScreen })));
const SymptomCheckinScreen = lazy(() => import('../screens/HabitScreens/SymptomCheckinScreen').then(m => ({ default: m.SymptomCheckinScreen })));
const CancerScreeningScreen = lazy(() => import('../screens/HabitScreens/CancerScreeningScreen').then(m => ({ default: m.CancerScreeningScreen })));
const IndianCancersScreen = lazy(() => import('../screens/HabitScreens/IndianCancersScreen').then(m => ({ default: m.IndianCancersScreen })));
const ObesityLogScreen = lazy(() => import('../screens/HabitScreens/ObesityLogScreen').then(m => ({ default: m.ObesityLogScreen })));
const DentalLogScreen = lazy(() => import('../screens/HabitScreens/DentalLogScreen').then(m => ({ default: m.DentalLogScreen })));
const GastritisLogScreen = lazy(() => import('../screens/HabitScreens/GastritisLogScreen').then(m => ({ default: m.GastritisLogScreen })));
const GeneticLogScreen = lazy(() => import('../screens/HabitScreens/GeneticLogScreen').then(m => ({ default: m.GeneticLogScreen })));
const AntioxidantLogScreen = lazy(() => import('../screens/HabitScreens/AntioxidantLogScreen').then(m => ({ default: m.AntioxidantLogScreen })));
const EnvironmentalExposuresLogScreen = lazy(() => import('../screens/HabitScreens/EnvironmentalExposuresLogScreen').then(m => ({ default: m.EnvironmentalExposuresLogScreen })));
const BreathLogScreen = lazy(() => import('../screens/HabitScreens/BreathLogScreen').then(m => ({ default: m.BreathLogScreen })));
const KitchenLogScreen = lazy(() => import('../screens/HabitScreens/KitchenLogScreen').then(m => ({ default: m.KitchenLogScreen })));
const DietLogScreen = lazy(() => import('../screens/HabitScreens/DietLogScreen').then(m => ({ default: m.DietLogScreen })));
const AgeingModule = lazy(() => import('../modules/AgeingModule').then(m => ({ default: m.AgeingModule })));
const PCODModule = lazy(() => import('../modules/PCODModule').then(m => ({ default: m.PCODModule })));
const DiabetesModule = lazy(() => import('../modules/DiabetesModule').then(m => ({ default: m.DiabetesModule })));
const HypertensionModule = lazy(() => import('../modules/HypertensionModule').then(m => ({ default: m.HypertensionModule })));
const CardiacModule = lazy(() => import('../modules/CardiacModule').then(m => ({ default: m.CardiacModule })));
const ParkinsonModule = lazy(() => import('../modules/ParkinsonModule').then(m => ({ default: m.ParkinsonModule })));
import { ContextualShopCard } from '../components/ContextualShopCard';
import { AskMitoDrawer } from '../components/AskMitoDrawer';
import { AiFeatureDiscoveryModal } from '../components/AiFeatureDiscoveryModal';

interface NonCancerDashboardProps {
  onNavigateToTab: (tab: string) => void;
  onGoToCGMDashboard?: () => void;
}

export const NonCancerDashboard: React.FC<NonCancerDashboardProps> = ({
  onNavigateToTab,
  onGoToCGMDashboard
}) => {
  const { apiUrl, token, user, activeMode } = useAuth();
  const isCancerPatient = activeMode === 'TREATMENT';
  const { t, language } = useLanguage();
  const LOCALE_MAP: Record<string, string> = { en: 'en-US', ta: 'ta-IN', te: 'te-IN', kn: 'kn-IN', hi: 'hi-IN' };
  const activeLocale = LOCALE_MAP[language] || 'en-US';

  // Navigation State for Habit Screens
  const [activeScreen, _setActiveScreen] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('product') || params.get('shop')) {
      return 'Shop';
    }
    return null;
  });
  const setActiveScreen = (val: string | null) => {
    _setActiveScreen(val);
    (window as any).activeSubScreen = val;
    window.dispatchEvent(new CustomEvent('subScreenChange', { detail: val }));
  };

  useEffect(() => {
    const checkProductParam = () => {
      const params = new URLSearchParams(window.location.search);
      if (params.get('product') || params.get('shop')) {
        _setActiveScreen('Shop');
      }
    };
    checkProductParam();
    window.addEventListener('popstate', checkProductParam);
    return () => window.removeEventListener('popstate', checkProductParam);
  }, []);

  useEffect(() => {
    // Hardware back: same destination as the on-screen back arrow.
    const BACK_PARENT: Record<string, string> = {
      AntioxidantsShop: 'Antioxidants',
      GastritisShop: 'Gastritis',
      GeneticShop: 'Genetic',
      EnvironmentalShop: 'Environmental'
    };
    const handleBack = (e: Event) => {
      if (e.defaultPrevented) return;
      // An embedded shop with a product or basket open closes that first (ShopScreen handles it).
      if ((window as any).shopSubViewActive) return;
      if (activeScreen) {
        const parent = BACK_PARENT[activeScreen];
        if (parent) {
          setActiveScreen(parent);
        } else {
          setActiveScreen(null);
          fetchHabitsAndAppointments();
        }
      }
    };
    window.addEventListener('appBackButton', handleBack);
    return () => {
      window.removeEventListener('appBackButton', handleBack);
    };
  }, [activeScreen]);

  useEffect(() => {
    const handleGoHome = () => {
      _setActiveScreen(null);
      (window as any).activeSubScreen = null;
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('shop');
        url.searchParams.delete('product');
        url.searchParams.delete('category');
        window.history.replaceState({}, document.title, url.pathname + url.search);
      } catch (e) { }
    };
    window.addEventListener('navigateToHomeDashboard', handleGoHome);
    return () => {
      window.removeEventListener('navigateToHomeDashboard', handleGoHome);
    };
  }, []);

  // Tell the bottom navigation when a shop view is open inside Home so the Shop tab is highlighted.
  useEffect(() => {
    const SHOP_SCREENS = ['Shop', 'AntioxidantsShop', 'SaferProducts', 'GastritisShop', 'GeneticShop', 'WigShop', 'EnvironmentalShop'];
    const open = !!activeScreen && SHOP_SCREENS.includes(activeScreen);
    window.dispatchEvent(new CustomEvent('homeShopView', { detail: open }));
  }, [activeScreen]);
  useEffect(() => () => { window.dispatchEvent(new CustomEvent('homeShopView', { detail: false })); }, []);

  const [habits, setHabits] = useState<HabitLog[]>([]);
  const [shopQuery, setShopQuery] = useState<string>('');
  const [shopCategory, setShopCategory] = useState<string>('All');
  const [showStressedModal, setShowStressedModal] = useState<boolean>(false);
  const [showCaregiverModal, setShowCaregiverModal] = useState<boolean>(false);
  const [showRecommendation, setShowRecommendation] = useState<boolean>(false);
  const [recommendationReason, setRecommendationReason] = useState<string>('');
  const [upcomingAppt, setUpcomingAppt] = useState<any | null>(null);
  const [isApptDismissed, setIsApptDismissed] = useState<boolean>(false);
  const [showAskMito, setShowAskMito] = useState<boolean>(false);
  const [showChatbotModal, setShowChatbotModal] = useState<boolean>(false);
  const [showSymptomAiModal, setShowSymptomAiModal] = useState<boolean>(false);
  const [, setPendingHabitsCount] = useState<number>(0);

  useEffect(() => {
    const handleOpen = () => setShowChatbotModal(true);
    window.addEventListener('openDailyCheckinChatbot', handleOpen);
    return () => window.removeEventListener('openDailyCheckinChatbot', handleOpen);
  }, []);

  useEffect(() => {
    const handleOpenSymptomAi = () => setShowSymptomAiModal(true);
    window.addEventListener('openSymptomAIChat', handleOpenSymptomAi);
    return () => window.removeEventListener('openSymptomAIChat', handleOpenSymptomAi);
  }, []);

  useEffect(() => {
    const handleOpenCheckin = () => setActiveScreen('SymptomCheckin');
    window.addEventListener('openSymptomCheckin', handleOpenCheckin);
    return () => window.removeEventListener('openSymptomCheckin', handleOpenCheckin);
  }, []);

  useEffect(() => {
    const handleHabitNav = (e: any) => {
      if (e.detail) setActiveScreen(e.detail);
    };
    window.addEventListener('navigateToHabitScreen', handleHabitNav);
    return () => window.removeEventListener('navigateToHabitScreen', handleHabitNav);
  }, []);
  const [pendingManualAction, setPendingManualAction] = useState<{ key: string; params?: any } | null>(null);
  const [showAiNudgeModal, setShowAiNudgeModal] = useState<boolean>(false);
  const [showFastingDisclaimer, setShowFastingDisclaimer] = useState<boolean>(false);
  const [fastingStep, setFastingStep] = useState<number>(1);
  const [selectedChartDayIndex, setSelectedChartDayIndex] = useState<number | null>(null);
  const [chartDisplayMode, setChartDisplayMode] = useState<'capsules' | 'bars' | 'line'>('capsules');
  const [showChartFullViewModal, setShowChartFullViewModal] = useState<boolean>(false);
  const chartScrollRef = useRef<HTMLDivElement>(null);
  const capsulesScrollRef = useRef<HTMLDivElement>(null);
  const fullViewScrollRef = useRef<HTMLDivElement>(null);

  const [, setHasCGMData] = useState<boolean>(() => {
    return localStorage.getItem('mito_has_cgm_reports') === 'true';
  });

  const [showTugOfWar, setShowTugOfWarState] = useState<boolean>(() => {
    return localStorage.getItem('mito_show_cgm_dashboard') !== 'true';
  });

  const setShowTugOfWar = (show: boolean) => {
    localStorage.setItem('mito_show_cgm_dashboard', (!show) ? 'true' : 'false');
    setShowTugOfWarState(show);
  };

  useEffect(() => {
    const savedShowCGM = localStorage.getItem('mito_show_cgm_dashboard') === 'true';
    setShowTugOfWarState(!savedShowCGM);
  }, [activeMode]);

  const fetchHabitsAndAppointments = async (forceRefresh = false) => {
    try {
      const logs = await HabitsService.getRecentHabits(apiUrl, token, 'all', 365, forceRefresh);
      setHabits(logs);
      checkHealthDanger(logs);

      // Opportunistically flush any offline queued habits
      flushOfflineQueue(apiUrl, token).catch(() => { });

      // Calculate pending habits count for today
      const todayStr = new Date().toDateString();
      const todayLogs = logs.filter((h: any) =>
        new Date(h.timestamp || h.createdAt).toDateString() === todayStr
      );
      if (todayLogs.length > 0) {
        localStorage.setItem('mito_last_habit_log_date', todayStr);
      }
      const envHabit = todayLogs.find((h: any) => (h.type || '').toUpperCase() === 'ENVIRONMENTAL');
      const envAnswers = envHabit?.value?.answers || {};

      const checkHabitCompleted = (moduleKey: string): boolean => {
        const s = (moduleKey || '').toLowerCase();
        if (s === 'stress' || s === 'caregiver_stress') return todayLogs.some((h: any) => (h.type || '').toUpperCase() === 'STRESS');
        if (s === 'sleep') return todayLogs.some((h: any) => (h.type || '').toUpperCase() === 'SLEEP');
        if (s === 'smoking') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('SMOKING'));
        if (s === 'alcohol') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('ALCOHOL'));
        if (s === 'substances') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('SUBSTANCE'));
        if (s === 'environmental' || s === 'environment' || s.startsWith('env_')) {
          return todayLogs.some((h: any) => {
            const t = (h.type || '').toUpperCase();
            return t.includes('ENVIRONMENT') || t.includes('DAMAGE') || h.value?.stepId?.startsWith('env_');
          });
        }
        if (s === 'kitchen' || s === 'env_kitchen') return todayLogs.some((h: any) => ((h.type || '').toUpperCase().includes('KITCHEN') && (h.value?.answers?.kitchenQ1 !== undefined || (typeof h.value === 'object' && h.value?.score !== undefined && !h.value?.answers?.kitchenQ4 && !h.value?.answers?.kitchenQ5))) || envAnswers.kitchenQ1 !== undefined);
        if (s === 'kitchen_high_temp' || s === 'cooking_temp') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('KITCHEN') && h.value?.answers?.kitchenQ4 !== undefined);
        if (s === 'kitchen_smoked_fish' || s === 'smoked_fish') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('KITCHEN') && h.value?.answers?.kitchenQ5 !== undefined);
        if (s === 'obesity' || s === 'weight') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('OBESITY') || (h.type || '').toUpperCase().includes('WEIGHT'));
        if (s === 'dental') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('DENTAL'));
        if (s === 'gastritis' || s === 'gut_health') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('GASTR'));
        if (s === 'genetic' || s === 'genetics') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('GENETIC'));
        if (s === 'fasting') return todayLogs.some((h: any) => (h.type || '').toUpperCase() === 'FASTING');
        if (s === 'diet' || s === 'balanced_diet') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('DIET'));
        if (s === 'antioxidants') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('ANTIOXIDANT') || (h.type || '').toUpperCase() === 'REPAIR_HABIT');
        if (s === 'movement') return todayLogs.some((h: any) => (h.type || '').toUpperCase() === 'MOVEMENT');
        if (s === 'stillness') return todayLogs.some((h: any) => (h.type || '').toUpperCase() === 'STILLNESS');
        if (s === 'breath' || s === 'power_of_breath' || s === 'breathwork') return todayLogs.some((h: any) => (h.type || '').toUpperCase() === 'BREATH');
        if (s === 'joy') return todayLogs.some((h: any) => (h.type || '').toUpperCase() === 'JOY');
        if (s === 'safer_products' || s === 'saferproducts') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('SAFERPRODUCT'));
        return todayLogs.some((h: any) => (h.value?.stepId && h.value.stepId.toLowerCase() === s) || (h.type && h.type.toLowerCase() === s));
      };

      const dashboardModules = isCancerPatient
        ? ['fasting', 'movement', 'stillness', 'breath', 'joy', 'stress']
        : [
          // 11 Damage habits
          'stress', 'sleep', 'smoking', 'alcohol', 'substances', 'environmental', 'kitchen', 'obesity', 'dental', 'gastritis', 'genetic',
          // 8 Repair habits
          'fasting', 'diet', 'antioxidants', 'movement', 'stillness', 'breath', 'joy', 'safer_products'
        ];

      const completedCount = dashboardModules.filter(m => checkHabitCompleted(m)).length;
      const pendingCount = Math.max(0, dashboardModules.length - completedCount);
      setPendingHabitsCount(pendingCount);
    } catch (err) {
      console.error('Failed to load habits', err);
    }

    // Fetch CGM reports to check if user has uploaded reports
    if (token) {
      try {
        const reportsRes = await apiFetch(`${apiUrl}/reports`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (reportsRes.ok) {
          const reports = await reportsRes.json();
          const hasUploaded = Array.isArray(reports) && reports.length > 0;
          setHasCGMData(hasUploaded);
          if (hasUploaded) {
            localStorage.setItem('mito_has_cgm_reports', 'true');
          } else {
            localStorage.removeItem('mito_has_cgm_reports');
          }
        }
      } catch (e) {
        console.error('Failed to load CGM reports for focus card', e);
      }
    }

    // Fetch upcoming confirmed appointments
    if (token) {
      try {
        const res = await apiFetch(`${apiUrl}/patient/appointments`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          // Find first confirmed appointment in the future
          const confirmedFuture = data
            .filter((a: any) => a.status === 'confirmed')
            .sort((a: any, b: any) => new Date(`${a.date}T${a.time}`).getTime() - new Date(`${b.date}T${b.time}`).getTime())[0];

          if (confirmedFuture) {
            const dismissedId = localStorage.getItem(`dismissed_appt_${confirmedFuture._id}`);
            setIsApptDismissed(!!dismissedId);
          }
          setUpcomingAppt(confirmedFuture || null);
        }
      } catch (e) {
        console.error('Failed to load appointments', e);
      }
    }
  };

  useEffect(() => {
    if (activeScreen === null) {
      fetchHabitsAndAppointments();
    }
  }, [activeScreen, apiUrl, token]);

  // Listen to habit logging events from anywhere in the app to immediately update dashboard
  useEffect(() => {
    const handleHabitChange = () => {
      fetchHabitsAndAppointments();
    };
    window.addEventListener('habit_logged', handleHabitChange);
    return () => {
      window.removeEventListener('habit_logged', handleHabitChange);
    };
  }, [apiUrl, token]);

  // Dynamically keep pendingHabitsCount in sync with the 19 dashboard modules
  useEffect(() => {
    const todayStr = new Date().toDateString();
    const todayLogs = habits.filter((h: any) => {
      const d = new Date(h.timestamp || h.createdAt);
      return d.toDateString() === todayStr;
    });

    const checkHabitCompleted = (moduleKey: string): boolean => {
      const s = (moduleKey || '').toLowerCase();
      if (s === 'stress' || s === 'caregiver_stress') return todayLogs.some((h: any) => (h.type || '').toUpperCase() === 'STRESS');
      if (s === 'sleep') return todayLogs.some((h: any) => (h.type || '').toUpperCase() === 'SLEEP');
      if (s === 'smoking') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('SMOKING'));
      if (s === 'alcohol') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('ALCOHOL'));
      if (s === 'substances') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('SUBSTANCE'));
      if (s === 'environmental' || s === 'environment' || s.startsWith('env_')) {
        return todayLogs.some((h: any) => {
          const t = (h.type || '').toUpperCase();
          return t.includes('ENVIRONMENT') || t.includes('DAMAGE') || h.value?.stepId?.startsWith('env_');
        });
      }
      if (s === 'kitchen' || s === 'env_kitchen') return todayLogs.some((h: any) => ((h.type || '').toUpperCase().includes('KITCHEN') && (h.value?.answers?.kitchenQ1 !== undefined || (typeof h.value === 'object' && h.value?.score !== undefined && !h.value?.answers?.kitchenQ4 && !h.value?.answers?.kitchenQ5))) || h.value?.answers?.kitchenQ1 !== undefined);
      if (s === 'kitchen_high_temp' || s === 'cooking_temp') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('KITCHEN') && h.value?.answers?.kitchenQ4 !== undefined);
      if (s === 'kitchen_smoked_fish' || s === 'smoked_fish') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('KITCHEN') && h.value?.answers?.kitchenQ5 !== undefined);
      if (s === 'obesity' || s === 'weight') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('OBESITY') || (h.type || '').toUpperCase().includes('WEIGHT'));
      if (s === 'dental') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('DENTAL'));
      if (s === 'gastritis' || s === 'gut_health') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('GASTR'));
      if (s === 'genetic' || s === 'genetics') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('GENETIC'));
      if (s === 'fasting') return todayLogs.some((h: any) => (h.type || '').toUpperCase() === 'FASTING');
      if (s === 'diet' || s === 'balanced_diet') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('DIET'));
      if (s === 'antioxidants') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('ANTIOXIDANT') || (h.type || '').toUpperCase() === 'REPAIR_HABIT');
      if (s === 'movement') return todayLogs.some((h: any) => (h.type || '').toUpperCase() === 'MOVEMENT');
      if (s === 'stillness') return todayLogs.some((h: any) => (h.type || '').toUpperCase() === 'STILLNESS');
      if (s === 'breath' || s === 'power_of_breath' || s === 'breathwork') return todayLogs.some((h: any) => (h.type || '').toUpperCase() === 'BREATH');
      if (s === 'joy') return todayLogs.some((h: any) => (h.type || '').toUpperCase() === 'JOY');
      if (s === 'safer_products' || s === 'saferproducts') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('SAFERPRODUCT'));
      return todayLogs.some((h: any) => (h.value?.stepId && h.value.stepId.toLowerCase() === s) || (h.type && h.type.toLowerCase() === s));
    };

    const dashboardModules = isCancerPatient
      ? ['fasting', 'movement', 'stillness', 'breath', 'joy', 'stress']
      : [
        // 11 Damage habits
        'stress', 'sleep', 'smoking', 'alcohol', 'substances', 'environmental', 'kitchen', 'obesity', 'dental', 'gastritis', 'genetic',
        // 8 Repair habits
        'fasting', 'diet', 'antioxidants', 'movement', 'stillness', 'breath', 'joy', 'safer_products'
      ];

    const completedCount = dashboardModules.filter(m => checkHabitCompleted(m)).length;
    setPendingHabitsCount(Math.max(0, dashboardModules.length - completedCount));
  }, [habits, isCancerPatient]);

  const checkHealthDanger = (logs: HabitLog[]) => {
    // Group logs by type and date
    const dailyLogs: { [dateStr: string]: HabitLog[] } = {};
    logs.forEach(l => {
      const dateStr = new Date(l.timestamp).toDateString();
      if (!dailyLogs[dateStr]) dailyLogs[dateStr] = [];
      dailyLogs[dateStr].push(l);
    });

    const last3Days: string[] = [];
    for (let i = 0; i < 3; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      last3Days.push(d.toDateString());
    }

    const checkDangerForType = (type: string, isDangerFn: (val: any) => boolean): boolean => {
      return last3Days.every(dateStr => {
        const dayLogs = dailyLogs[dateStr] || [];
        const typeLogs = dayLogs.filter(l => l.type === type);
        if (typeLogs.length === 0) return false;
        return typeLogs.some(l => isDangerFn(l.value));
      });
    };

    // Danger criteria:
    // Stress: 'stressed' or 'maxed'
    if (checkDangerForType('Stress', (val) => val.faceId === 'stressed' || val.faceId === 'maxed')) {
      setRecommendationReason('High Stress');
      setShowRecommendation(true);
      return;
    }
    // Sleep: hours <= 5
    if (checkDangerForType('Sleep', (val) => val.hours <= 5)) {
      setRecommendationReason('Sleep Issues');
      setShowRecommendation(true);
      return;
    }
    // Smoking & Tobacco: count >= 5 or chewingCount >= 3
    if (checkDangerForType('Smoking', (val) => val.count >= 5 || val.chewingCount >= 3 || val.cigarettesCount >= 5)) {
      setRecommendationReason('Smoking');
      setShowRecommendation(true);
      return;
    }
    // Sex Health: happy === false
    if (checkDangerForType('Intimacy', (val) => val.happy === false)) {
      setRecommendationReason('Sex Health');
      setShowRecommendation(true);
      return;
    }

    setShowRecommendation(false);
  };

  const [timePeriod, setTimePeriod] = useState<'today' | 'weekly' | 'monthly' | 'yearly'>('today');

  useEffect(() => {
    // Auto-scroll 30-day and yearly charts to the right (latest day / today)
    const timer = setTimeout(() => {
      if (chartScrollRef.current) {
        chartScrollRef.current.scrollLeft = chartScrollRef.current.scrollWidth;
      }
      if (capsulesScrollRef.current) {
        capsulesScrollRef.current.scrollLeft = capsulesScrollRef.current.scrollWidth;
      }
      if (fullViewScrollRef.current) {
        fullViewScrollRef.current.scrollLeft = fullViewScrollRef.current.scrollWidth;
      }
    }, 60);
    return () => clearTimeout(timer);
  }, [timePeriod, chartDisplayMode, showChartFullViewModal]);
  const [balanceViewMode, setBalanceViewMode] = useState<'graph' | 'summary'>('summary');
  const [forcesView, setForcesView] = useState<'all' | 'damage' | 'repair'>('all');
  const [showPeriodFilter, setShowPeriodFilter] = useState(false);
  const [isDownloadingReport, setIsDownloadingReport] = useState(false);

  const getFilteredPeriodHabits = (allHabits: HabitLog[], period: 'today' | 'weekly' | 'monthly' | 'yearly') => {
    const now = new Date();
    if (period === 'today') {
      const todayStr = now.toDateString();
      return allHabits.filter(h => new Date(h.timestamp || (h as any).createdAt).toDateString() === todayStr);
    }
    if (period === 'weekly') {
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      return allHabits.filter(h => new Date(h.timestamp || (h as any).createdAt).getTime() >= sevenDaysAgo.getTime());
    }
    if (period === 'monthly') {
      const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      return allHabits.filter(h => new Date(h.timestamp || (h as any).createdAt).getTime() >= thirtyDaysAgo.getTime());
    }
    // yearly
    const fullYearAgo = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
    return allHabits.filter(h => new Date(h.timestamp || (h as any).createdAt).getTime() >= fullYearAgo.getTime());
  };

  const periodHabits = getFilteredPeriodHabits(habits, timePeriod);
  const todaysHabits = getFilteredPeriodHabits(habits, 'today');

  const formatHabitLogItem = (log: HabitLog) => {
    const typeUpper = (log.type || '').toUpperCase();
    const val = log.value || {};
    const optStr = typeof val === 'object' ? (val.option || val.notes || val.label || val.subOption || val.faceId || '') : `${val}`;

    let title = log.type || t('dashboard.habitCheckin', 'Habit Check-in');
    let subtitle = optStr;
    let isRepair = false;
    let category = 'default';

    if (typeUpper.includes('KITCHEN')) {
      title = t('dashboard.kitchenAuditTitle', 'Check Your Kitchen Audit');
      const answers = val?.answers || (typeof val === 'object' ? val : {});
      const score = typeof val?.score === 'number' ? val.score : null;
      const isRisk = score !== null
        ? score < 0
        : (answers.kitchenQ1 === true || answers.kitchenQ2 === true || answers.kitchenQ3 === true || answers.kitchenQ4 === true || answers.kitchenQ5 === true || answers.kitchenQ1 === 'yes' || answers.kitchenQ2 === 'yes' || answers.kitchenQ3 === 'yes' || answers.kitchenQ4 === 'yes' || answers.kitchenQ5 === 'yes');
      const isSafe = !isRisk;
      subtitle = isSafe ? t('dashboard.kitchenSafe', 'Non-plastic water, gentle cooking & glass storage') : t('dashboard.kitchenRisk', 'Plastic container, high-temp fry, or synthetic non-stick cookware risk flagged');
      isRepair = isSafe;
      category = 'microplastics';
    } else if (typeUpper.includes('ENVIRONMENT')) {
      const answers = val?.answers || {};
      if (answers.waterQ1 !== undefined) {
        title = t('dashboard.waterCheckTitle', 'Water Filtration Check');
        subtitle = answers.waterQ1 === 0 ? t('dashboard.waterSafe', 'RO + Activated Carbon Dual Filter') : t('dashboard.waterRisk', 'Standard / Tap Water Exposure');
        isRepair = answers.waterQ1 === 0;
        category = 'water';
      } else if (answers.airQ1 !== undefined) {
        title = t('dashboard.airCheckTitle', 'Air Exposure Check');
        subtitle = answers.airQ1 === 0 ? t('dashboard.airSafe', 'Clean / Filtered Indoor Air') : t('dashboard.airRisk', 'Smog / Traffic Air Exposure');
        isRepair = answers.airQ1 === 0;
        category = 'air';
      } else if (answers.pesticidesQ1 !== undefined) {
        title = t('dashboard.pesticidesTitle', 'Pesticide Exposure Check');
        subtitle = answers.pesticidesQ1 === 0 ? t('dashboard.pesticidesSafe', 'Organic / Thoroughly Washed') : t('dashboard.pesticidesRisk', 'Conventional Produce');
        isRepair = answers.pesticidesQ1 === 0;
        category = 'pesticides';
      } else if (answers.microplasticsQ1 !== undefined) {
        title = t('dashboard.microplasticsTitle', 'Microplastics Check');
        subtitle = answers.microplasticsQ1 === 0 ? t('dashboard.microplasticsSafe', 'Glass / Stainless Steel Storage') : t('dashboard.microplasticsRisk', 'Plastic Water Bottle Exposure');
        isRepair = answers.microplasticsQ1 === 0;
        category = 'microplastics';
      } else if (answers.kitchenQ1 !== undefined || answers.kitchenQ2 !== undefined || answers.kitchenQ3 !== undefined || answers.kitchenQ4 !== undefined || answers.kitchenQ5 !== undefined) {
        title = t('dashboard.kitchenAuditTitle', 'Check Your Kitchen Audit');
        const score = typeof val?.score === 'number' ? val.score : null;
        const isRisk = score !== null
          ? score < 0
          : (answers.kitchenQ1 === true || answers.kitchenQ2 === true || answers.kitchenQ3 === true || answers.kitchenQ4 === true || answers.kitchenQ5 === true || answers.kitchenQ1 === 'yes' || answers.kitchenQ2 === 'yes' || answers.kitchenQ3 === 'yes' || answers.kitchenQ4 === 'yes' || answers.kitchenQ5 === 'yes');
        const isSafe = !isRisk;
        subtitle = isSafe ? t('dashboard.kitchenSafe', 'Non-plastic water, gentle cooking & glass storage') : t('dashboard.kitchenRisk', 'Plastic container, high-temp fry, or synthetic non-stick cookware risk flagged');
        isRepair = isSafe;
        category = 'microplastics';
      } else {
        title = t('dashboard.envAudit', 'Environmental Audit');
        subtitle = optStr || t('dashboard.envCheckin', 'Environmental Check-in');
        isRepair = val?.isExposure !== true;
        category = 'environment';
      }
    } else if (typeUpper.includes('STRESS')) {
      title = t('dashboard.mentalHealthCheck', 'Mental Health Check (Mia)');
      subtitle = optStr || t('dashboard.stressCheckin', 'Stress Check-in');
      isRepair = optStr.toLowerCase().includes('better') || optStr.toLowerCase().includes('calm') || val?.faceId === 'happy';
      category = 'stress';
    } else if (typeUpper.includes('SLEEP')) {
      title = t('dashboard.sleepAssessment', 'Sleep Health Assessment');
      subtitle = optStr || (val?.hours ? t('dashboard.hoursRested', { hours: val.hours }, `${val.hours} Hours Rested`) : t('dashboard.sleepQualityLog', 'Sleep Quality Log'));
      isRepair = (val?.hours && val.hours >= 7) || optStr.toLowerCase().includes('good') || optStr.toLowerCase().includes('rested');
      category = 'sleep';
    } else if (typeUpper.includes('FASTING')) {
      title = t('dashboard.fastingLog', 'Autophagy Fasting Log');
      subtitle = optStr || (val?.hours ? t('dashboard.fastCompleted', { hours: val.hours }, `${val.hours}-Hour Fast Completed`) : t('dashboard.fastingCheckin', 'Fasting Check-in'));
      isRepair = true;
      category = 'fasting';
    } else if (typeUpper.includes('MOVEMENT')) {
      title = t('dashboard.movementTitle', 'Daily Movement & Cardio');
      subtitle = optStr || (val?.minutes ? t('dashboard.minsActive', { minutes: val.minutes }, `${val.minutes} Mins Active`) : t('dashboard.physicalActivity', 'Physical Activity'));
      isRepair = true;
      category = 'movement';
    } else if (typeUpper.includes('STILLNESS')) {
      title = t('dashboard.stillnessTitle', 'Stillness & Meditation');
      subtitle = optStr || t('dashboard.meditationCheckin', 'Quiet Meditation Check-in');
      isRepair = true;
      category = 'stillness';
    } else if (typeUpper.includes('BREATH')) {
      title = t('dashboard.breathTitle', 'Power of Breath (Cellular Oxygenation)');
      subtitle = optStr || (val?.minutes ? t('dashboard.minsBreathwork', { minutes: val.minutes, tech: val?.technique || 'Box' }, `${val.minutes} Mins Breathwork (${val?.technique || 'Box'})`) : t('dashboard.breathPractice', 'Cellular Breath Practice'));
      isRepair = true;
      category = 'breath';
    } else if (typeUpper.includes('JOY')) {
      title = t('dashboard.joyTitle', 'Joy & Gratitude Check');
      subtitle = optStr || t('dashboard.joyCheckin', 'Positive Emotional Check-in');
      isRepair = true;
      category = 'joy';
    } else if (typeUpper.includes('GENETIC')) {
      title = t('dashboard.geneticTitle', 'Genetic Risk Check (Gia)');
      const isClean = val?.geneticLink === false || val?.riskLevel === 'low' || val?.score === 0 || optStr.includes('no family') || optStr.includes('no history') || optStr.includes('none');
      subtitle = optStr || (isClean ? t('dashboard.cleanExposure', 'Standard Population Risk') : t('dashboard.geneticCheckin', 'Hereditary Genetic Risk Flagged'));
      isRepair = isClean;
      category = 'genetic';
    } else if (typeUpper.includes('SMOKING') || typeUpper.includes('ALCOHOL')) {
      title = typeUpper.includes('SMOKING') ? t('dashboard.tobaccoTitle', 'Tobacco Exposure') : t('dashboard.alcoholTitle', 'Alcohol Check');
      subtitle = optStr || (val?.count > 0 ? t('dashboard.unitsLogged', { count: val.count }, `${val.count} Units Logged`) : t('dashboard.exposureCheckin', 'Exposure Check-in'));
      isRepair = val === 0 || val?.count === 0;
      category = typeUpper.includes('SMOKING') ? 'smoking' : 'alcohol';
    } else if (typeUpper.includes('SUBSTANCES')) {
      title = t('dashboard.substancesTitle', 'Chemical & Industrial Substances');
      const isClean = val === 0 || val?.used === false || optStr.includes('clean') || optStr.includes('no');
      subtitle = optStr || (isClean ? t('dashboard.cleanExposure', 'No Industrial / Chemical Exposure') : t('dashboard.chemicalExposureFlagged', 'Toxic Chemical Exposure Flagged'));
      isRepair = isClean;
      category = 'environment';
    } else if (typeUpper.includes('DENTAL')) {
      title = t('dashboard.oralHealthCheck', 'Oral & Dental Health Check');
      const isClean = val?.sharpTooth !== true && val?.tobacco !== true && !optStr.includes('sharp');
      subtitle = optStr || (isClean ? t('dashboard.healthyOral', 'Normal Oral Hygiene') : t('dashboard.dentalRiskFlagged', 'Dental / Oral Risk Flagged'));
      isRepair = isClean;
      category = 'dental';
    } else if (typeUpper.includes('GASTRITIS')) {
      title = t('dashboard.gastritisTitle', 'Gastric Acidity & Gut Check');
      const isClean = val?.gastritis !== true && !optStr.includes('gastritis') && !optStr.includes('acidity');
      subtitle = optStr || (isClean ? t('dashboard.cleanGut', 'No Severe Acid Reflux') : t('dashboard.gastritisFlagged', 'Gastric Acidity Flagged'));
      isRepair = isClean;
      category = 'gut';
    } else if (typeUpper.includes('INTIMACY')) {
      title = t('dashboard.intimacyTitle', 'Intimacy & Hormonal Wellness');
      isRepair = val?.happy !== false;
      subtitle = optStr || (isRepair ? t('dashboard.normalIntimacy', 'Healthy Intimacy') : t('dashboard.intimacyFlagged', 'Concern Flagged'));
      category = 'intimacy';
    } else if (typeUpper.includes('CANCER') || typeUpper.includes('SCREENING')) {
      title = t('dashboard.cancerScreeningTitle', 'Cancer Screening Check');
      isRepair = true;
      subtitle = optStr || t('dashboard.screeningCheckin', 'Screening Protocol Updated');
      category = 'screening';
    } else if (typeUpper.includes('DIET')) {
      title = t('dashboard.dietTitle', 'Daily Diet & Nutrition');
      const isBalanced = val?.balancedDiet === true || val?.netScore > 0;
      const ateJunk = val?.junkFood === true;
      if (isBalanced && !ateJunk) {
        subtitle = t('dashboard.dietBalancedClean', 'Balanced Diet (+1) · Clean, No Junk Food');
      } else if (isBalanced && ateJunk) {
        subtitle = t('dashboard.dietBalancedJunk', 'Balanced Diet (+1) · Junk Food Eaten (-1)');
      } else if (!isBalanced && ateJunk) {
        subtitle = t('dashboard.dietJunkOnly', 'Junk Food Consumed (-1) · No Balanced Diet');
      } else {
        subtitle = optStr || t('dashboard.dietChecked', 'Diet Logged');
      }
      isRepair = isBalanced && !ateJunk;
      category = 'nutrition';
    } else if (typeUpper.includes('REPORT')) {
      title = t('dashboard.labReportTitle', 'Lab / CGM Report Upload');
      isRepair = true;
      subtitle = optStr || t('dashboard.reportUploaded', 'Report Synced with AI Analysis');
      category = 'report';
    } else {
      isRepair = ['ANTIOXIDANTS', 'MEAL', 'NUTRITION', 'REPAIR'].some(k => typeUpper.includes(k));
      category = 'default';
    }

    return { title, subtitle, isRepair, category };
  };

  const downloadDocumentedReport = async () => {
    if (periodHabits.length === 0) {
      alert(t('noLogsForTimeframe'));
      return;
    }

    setIsDownloadingReport(true);

    try {
      const periodTitle = timePeriod === 'today' ? 'Daily Overview' : timePeriod === 'weekly' ? '7-Day Weekly Summary' : timePeriod === 'monthly' ? '30-Day Monthly History' : '365-Day Yearly History';
      const reportDate = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
      const userName = user?.name || user?.email || 'MitoReboot Patient';

      const logRowsHtml = periodHabits.map((log, idx) => {
        const formatted = formatHabitLogItem(log);
        const d = new Date(log.timestamp || (log as any).createdAt);
        const dateStr = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        return `
          <tr style="border-bottom: 1px solid #f1f5f9; ${idx % 2 === 0 ? 'background-color: #fafafa;' : ''}">
            <td style="padding: 10px 14px; font-size: 11px; color: #475569; font-weight: 600;">${dateStr}<br/><span style="font-size: 10px; color: #94a3b8;">${timeStr}</span></td>
            <td style="padding: 10px 14px; font-size: 12px; font-weight: 700; color: #0f172a;">${formatted.title}</td>
            <td style="padding: 10px 14px;">
              <span style="display: inline-block; padding: 4px 10px; border-radius: 20px; font-size: 10px; font-weight: 800; text-transform: uppercase; ${formatted.isRepair
            ? 'background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0;'
            : 'background: #fff1f2; color: #be123c; border: 1px solid #fecdd3;'
          }">
                ${formatted.isRepair ? '+ Repair Score' : '+ Damage Score'}
              </span>
            </td>
            <td style="padding: 10px 14px; font-size: 11px; color: #334155; font-weight: 600;">${formatted.subtitle || 'Logged Check-in'}</td>
          </tr>
        `;
      }).join('');

      const htmlContent = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>MitoReboot Cellular Balance Report — ${periodTitle}</title>
  <link href="https://fonts.googleapis.com/css2?family=Sora:wght@400;600;700;800&display=swap" rel="stylesheet">
  <style>
    @page { size: A4; margin: 12mm; }
    body { font-family: 'Sora', sans-serif; color: #0f172a; margin: 0; padding: 20px; background: #ffffff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .header-box { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #e2e8f0; padding-bottom: 14px; margin-bottom: 20px; }
    .logo { font-size: 24px; font-weight: 800; color: #0f172a; letter-spacing: -0.5px; }
    .logo span { color: #2563eb; }
    .report-tag { background: #eff6ff; color: #1d4ed8; padding: 4px 12px; border-radius: 12px; font-size: 11px; font-weight: 800; border: 1px solid #bfdbfe; }
    .grid-summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 20px; }
    .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 16px; padding: 12px; text-align: center; }
    .card-val { font-size: 20px; font-weight: 800; margin-top: 2px; }
    .card-lbl { font-size: 9.5px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; }
    .progress-container { background: #f8fafc; border-radius: 16px; padding: 14px; margin-bottom: 20px; border: 1px solid #e2e8f0; }
    .progress-bar-bg { height: 12px; background: #e2e8f0; border-radius: 10px; overflow: hidden; display: flex; margin: 8px 0; }
    .progress-damage { height: 100%; background: #f43f5e; }
    .progress-repair { height: 100%; background: #10b981; }
    table { width: 100%; border-collapse: separate; border-spacing: 0; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; }
    th { background: #f1f5f9; padding: 10px 12px; text-align: left; font-size: 10.5px; font-weight: 800; color: #475569; text-transform: uppercase; letter-spacing: 0.5px; }
    .footer { margin-top: 24px; padding-top: 14px; border-top: 1px solid #e2e8f0; text-align: center; font-size: 9.5px; color: #94a3b8; font-weight: 600; }
  </style>
</head>
<body>
  <div class="header-box">
    <div>
      <div class="logo">Mito<span>Reboot</span></div>
      <div style="font-size: 11px; color: #64748b; font-weight: 600; margin-top: 2px;">${t('cellularAuditReportTitle')}</div>
    </div>
    <div style="text-align: right;">
      <div class="report-tag">${periodTitle}</div>
      <div style="font-size: 10px; color: #64748b; margin-top: 6px; font-weight: 600;">${t('patientLabel')} <strong>${userName}</strong></div>
      <div style="font-size: 10px; color: #94a3b8; font-weight: 600;">Generated: ${reportDate}</div>
    </div>
  </div>

  <div class="grid-summary">
    <div class="card">
      <div class="card-lbl">{t('dash.totalDocumentedLogs', 'Total Documented Logs')}</div>
      <div class="card-val" style="color: #0f172a;">${periodHabits.length}</div>
    </div>
    <div class="card" style="background: #fff1f2; border-color: #fecdd3;">
      <div class="card-lbl" style="color: #9f1239;">{t('dash.activeDamageScore', 'Active Damage Score')}</div>
      <div class="card-val" style="color: #e11d48;">${damageCount}</div>
    </div>
    <div class="card" style="background: #ecfdf5; border-color: #a7f3d0;">
      <div class="card-lbl" style="color: #065f46;">{t('dash.activeRepairScore', 'Active Repair Score')}</div>
      <div class="card-val" style="color: #059669;">${repairCount}</div>
    </div>
    <div class="card" style="background: #eff6ff; border-color: #bfdbfe;">
      <div class="card-lbl" style="color: #1e40af;">{t('dash.cellularRepairRatio', 'Cellular Repair Ratio')}</div>
      <div class="card-val" style="color: #2563eb;">${repairPct.toFixed(0)}%</div>
    </div>
  </div>

  <div class="progress-container">
    <div style="display: flex; justify-content: space-between; font-size: 11px; font-weight: 800;">
      <span style="color: #e11d48;">💀 Damage Balance (${damagePct.toFixed(1)}%)</span>
      <span style="color: #059669;">🌿 Repair Balance (${repairPct.toFixed(1)}%)</span>
    </div>
    <div class="progress-bar-bg">
      <div class="progress-damage" style="width: ${damagePct}%;"></div>
      <div class="progress-repair" style="width: ${repairPct}%;"></div>
    </div>
    <div style="font-size: 10px; color: #64748b; text-align: center; font-weight: 600; margin-top: 4px;">
      ${repairPct >= 50 ? '✅ Cellular repair signals are active and dominating damage factors.' : '⚠️ Elevated damage factors detected. Prioritise stillness, sleep, and antioxidant protocols.'}
    </div>
  </div>

  <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 16px; padding: 14px; margin-bottom: 20px;">
    <div style="font-size: 12px; font-weight: 800; color: #166534; margin-bottom: 6px;">
      💡 Personalized MitoReboot Cellular Action Plan (Repair Score Ratio: ${repairPct.toFixed(0)}%)
    </div>
    <p style="font-size: 10.5px; color: #15803d; font-weight: 600; margin: 0 0 8px 0; line-height: 1.4;">
      ${repairPct >= 70
          ? `🌟 <strong>${t('optimalRepairState')}</strong>: Your cellular signaling is strongly tilted toward repair and antioxidant protection. Follow these tips to sustain peak cellular energy:`
          : repairPct >= 40
            ? `⚖️ <strong>${t('moderateBalance')}</strong>: Your repair signals are active, but stress and environmental factors create periodic damage spikes. Follow these targeted habits:`
            : `⚠️ <strong>${t('highDamageLoadAlert')}</strong>: Elevated stress, poor sleep, or environmental toxins are overwhelming your repair pathways. Priority intervention recommended:`}
    </p>
    <ul style="margin: 0; padding-left: 16px; font-size: 10.5px; color: #166534; font-weight: 600; line-height: 1.5;">
      ${repairPct >= 70 ? `
        <li><strong>${t('maintainAutophagyWindow')}</strong>${t('maintainAutophagyWindowDesc')}</li>
        <li><strong>${t('deepRestRecovery')}</strong>${t('deepRestRecoveryDesc')}</li>
        <li><strong>${t('antioxidantProtection')}</strong>${t('antioxidantProtectionDesc')}</li>
      ` : repairPct >= 40 ? `
        <li><strong>${t('addStillnessRoutine')}</strong>${t('addStillnessRoutineDesc')}</li>
        <li><strong>${t('postMealWalking')}</strong>${t('postMealWalkingDesc')}</li>
        <li><strong>${t('pureWaterProtocol')}</strong>${t('pureWaterProtocolDesc')}</li>
      ` : `
        <li><strong>${t('immediateStressShield')}</strong>${t('immediateStressShieldDesc')}</li>
        <li><strong>${t('environmentalAudit')}</strong>${t('environmentalAuditDesc')}</li>
        <li><strong>${t('strictSleepHygiene')}</strong>${t('strictSleepHygieneDesc')}</li>
        <li><strong>${t('specialistGuidance')}</strong>${t('specialistGuidanceDesc')}</li>
      `}
    </ul>
  </div>

  <div style="font-size: 12px; font-weight: 800; color: #0f172a; margin-bottom: 8px;">${t('documentedCheckinHistory')}</div>
  <table>
    <thead>
      <tr>
        <th>${t('colDateTime')}</th>
        <th>${t('colHabitCategory')}</th>
        <th>${t('colScoreImpact')}</th>
        <th>${t('colDocumentedDetails')}</th>
      </tr>
    </thead>
    <tbody>
      ${logRowsHtml}
    </tbody>
  </table>

  <div class="footer">
    MitoReboot Cellular Health Protocol • Official Documented Lifestyle Audit • Confidential Medical Record
  </div>
</body>
</html>`;

      const dateStamp = new Date().toISOString().split('T')[0];
      const fileName = `MitoReboot_Cellular_Balance_${timePeriod}_${dateStamp}.pdf`;

      // 1. Native iOS & Android: write HTML to cache, open in browser for Print-to-PDF
      if (Capacitor.isNativePlatform()) {
        try {
          const htmlFileName = `MitoReboot_Report_${dateStamp}.html`;
          const writtenFile = await Filesystem.writeFile({
            path: htmlFileName,
            data: htmlContent,
            directory: Directory.Cache,
            encoding: Encoding.UTF8,
          });

          await Share.share({
            title: `MitoReboot Cellular Balance (${periodTitle})`,
            text: `Cellular Balance Report for ${userName} (${periodTitle}) — Open in browser and use "Print → Save as PDF" to download as PDF.`,
            url: writtenFile.uri,
            dialogTitle: 'Save / Share Cellular Report',
          });
          return;
        } catch (nativeErr) {
          console.error('Capacitor native share error, trying web fallback:', nativeErr);
        }
      }

      // 2. Web: Open Print-to-PDF dialog using hidden iframe (saves as PDF)
      try {
        const oldIframe = document.getElementById('mr_pdf_print_iframe');
        if (oldIframe) oldIframe.remove();

        const iframe = document.createElement('iframe');
        iframe.id = 'mr_pdf_print_iframe';
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        document.body.appendChild(iframe);

        const doc = iframe.contentWindow?.document || iframe.contentDocument;
        if (doc) {
          doc.open();
          doc.write(htmlContent);
          doc.close();

          setTimeout(() => {
            try {
              iframe.contentWindow?.focus();
              iframe.contentWindow?.print();
            } catch (e) {
              console.error('Iframe print error:', e);
              // Fallback: download as HTML file
              const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
              const blobUrl = window.URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = blobUrl;
              link.download = fileName.replace('.pdf', '.html');
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
              setTimeout(() => window.URL.revokeObjectURL(blobUrl), 1500);
            }
          }, 600);
        }
      } catch (e) {
        console.error('Print iframe creation error:', e);
      }
    } catch (e) {
      console.error('Failed to generate HTML report', e);
      alert(t('unableToGenerateReport'));
    } finally {
      setIsDownloadingReport(false);
    }
  };

  const getCancerLoggedGuidelines = () => {
    let fastingLogged = false;
    let movementLogged = false;
    let stillnessLogged = false;
    let joyLogged = false;

    todaysHabits.forEach(h => {
      if (h.type === 'Fasting') fastingLogged = true;
      if (h.type === 'Movement' && h.value?.minutes >= 20) movementLogged = true;
      if ((h.type === 'Stillness' && h.value?.sat === true) || h.type === 'Breath') stillnessLogged = true;
      if (h.type === 'Joy' && h.value?.done !== false) joyLogged = true;
    });

    return {
      fasting: fastingLogged,
      movement: movementLogged,
      stillness: stillnessLogged,
      joy: joyLogged,
      count: (fastingLogged ? 1 : 0) + (movementLogged ? 1 : 0) + (stillnessLogged ? 1 : 0) + (joyLogged ? 1 : 0)
    };
  };

  const cancerGuidelines = getCancerLoggedGuidelines();

  // Get the most recent log per habit type for current period
  const getLatestLogForTypes = (...types: string[]) => {
    const uppercaseTypes = types.map(t => t.toUpperCase());
    const matching = periodHabits.filter(h => {
      const t = (h.type || '').toUpperCase();
      return uppercaseTypes.some(ut => t.includes(ut));
    });
    if (matching.length === 0) return null;
    return matching.sort((a, b) => new Date(b.timestamp || (b as any).createdAt || 0).getTime() - new Date(a.timestamp || (a as any).createdAt || 0).getTime())[0];
  };

  const getKitchenScore = () => {
    // 1. Direct Kitchen logs or Environmental/Damage logs containing kitchen questions
    const matching = periodHabits.filter(h => {
      const t = (h.type || '').toUpperCase();
      if (t.includes('KITCHEN')) return true;
      if (t.includes('ENVIRONMENT') || t.includes('DAMAGE')) {
        const ans = h.value?.answers || h.value;
        return ans && (ans.kitchenQ1 !== undefined || ans.kitchenQ2 !== undefined || ans.kitchenQ3 !== undefined || ans.kitchenQ4 !== undefined || ans.kitchenQ5 !== undefined);
      }
      return false;
    });
    if (matching.length === 0) return null;
    const latest = matching.sort((a, b) => new Date(b.timestamp || (b as any).createdAt || 0).getTime() - new Date(a.timestamp || (a as any).createdAt || 0).getTime())[0];
    const val = latest.value;
    if (val === undefined || val === null) return null;

    if (typeof val === 'number') {
      return val < 0 ? -1 : (val === 0 ? 0 : null);
    }

    if (typeof val === 'object') {
      // 1. Direct score from KitchenLogScreen (score: -1 or 0)
      if (typeof val.score === 'number') {
        return val.score < 0 ? -1 : (val.score === 0 ? 0 : null);
      }

      const ans = val.answers || val;
      const hasQ1 = ans.kitchenQ1 !== undefined && ans.kitchenQ1 !== null;
      const hasQ2 = ans.kitchenQ2 !== undefined && ans.kitchenQ2 !== null;
      const hasQ3 = ans.kitchenQ3 !== undefined && ans.kitchenQ3 !== null;
      const hasQ4 = ans.kitchenQ4 !== undefined && ans.kitchenQ4 !== null;
      const hasQ5 = ans.kitchenQ5 !== undefined && ans.kitchenQ5 !== null;

      if (hasQ1 || hasQ2 || hasQ3 || hasQ4 || hasQ5) {
        // In KitchenLogScreen: true = Risk (-1), false = Safe (0)
        let riskCount = 0;
        if (ans.kitchenQ1 === true || ans.kitchenQ1 === 'yes') riskCount += 1;
        if (ans.kitchenQ2 === true || ans.kitchenQ2 === 'yes') riskCount += 1;
        if (ans.kitchenQ3 === true || ans.kitchenQ3 === 'yes') riskCount += 1;
        if (ans.kitchenQ4 === true || ans.kitchenQ4 === 'yes') riskCount += 1;
        if (ans.kitchenQ5 === true || ans.kitchenQ5 === 'yes') riskCount += 1;

        if (riskCount > 0) {
          return -1;
        }

        if (ans.kitchenQ1 === false || ans.kitchenQ2 === false || ans.kitchenQ3 === false ||
          ans.kitchenQ4 === false || ans.kitchenQ5 === false ||
          ans.kitchenQ1 === 'no' || ans.kitchenQ2 === 'no' || ans.kitchenQ3 === 'no' ||
          ans.kitchenQ4 === 'no' || ans.kitchenQ5 === 'no') {
          return 0;
        }
      }

      // If all questions are explicitly null, user has not answered / has reset
      if (ans.kitchenQ1 === null && ans.kitchenQ2 === null && ans.kitchenQ3 === null && ans.kitchenQ4 === null && ans.kitchenQ5 === null) {
        return null;
      }
    }
    const optStr = (typeof val === 'object' ? (val.option || val.notes || '') : `${val}`).toLowerCase();
    if (optStr.includes('risk') || optStr.includes('plastic') || optStr.includes('non-stick')) return -1;
    if (optStr.includes('safe') || optStr.includes('clean') || optStr.includes('natural')) return 0;
    return null;
  };

  const getObesityScore = () => {
    const latest = getLatestLogForTypes('OBESITY', 'WEIGHT');
    if (latest) {
      const val = latest.value;
      if (typeof val === 'number') return val < 0 ? -1 : null;
      if (val?.bmi && parseFloat(val.bmi) >= 25) return -1;
      if (val?.difficultyLosing === true) return -1;
      return null;
    }
    if (user?.height && user?.weight) {
      const bmi = user.weight / Math.pow(user.height / 100, 2);
      if (bmi >= 25) return -1;
    }
    return null;
  };

  const getDentalScore = () => {
    const latest = getLatestLogForTypes('DENTAL');
    if (!latest) return null;
    const val = latest.value;
    const optStr = (typeof val === 'object' ? (val.option || val.notes || '') : `${val}`).toLowerCase();
    if (val === 1 || val?.sharpTooth === true || val?.tobacco === true || val?.illFittingDenture === true || optStr.includes('discomfort')) return -1;
    return 0;
  };

  const getGastritisScore = () => {
    const latest = getLatestLogForTypes('GASTRITIS');
    if (!latest) return null;
    const val = latest.value;
    const optStr = (typeof val === 'object' ? (val.option || val.notes || '') : `${val}`).toLowerCase();
    if (val === 1 || val?.gastritis === true || optStr.includes('gastritis') || optStr.includes('acidity')) return -1;
    return 0;
  };

  const getGeneticScore = () => {
    const latest = getLatestLogForTypes('GENETIC');
    if (!latest) return null;
    const val = latest.value;
    if (typeof val === 'object' && val !== null) {
      if (typeof val.score === 'number') return val.score;
      if (val.geneticLink === false || val.riskLevel === 'low') return 0;
      if (val.geneticLink === true || val.riskLevel === 'high' || val.riskLevel === 'moderate') return -1;
    }
    const optStr = (typeof val === 'object' ? (val.option || val.choice || val.notes || '') : `${val}`).toLowerCase();
    const isNegative = optStr.includes('no family') || optStr.includes('no history') || optStr.includes('none') || optStr.includes('standard') || optStr.includes('low') || optStr.includes('no (no');
    if (isNegative) return 0;
    if (val === 1 || optStr.includes('family') || optStr.includes('personal') || optStr.includes('both') || optStr.includes('yes')) return -1;
    return 0;
  };

  const getStressScore = () => {
    const latest = getLatestLogForTypes('STRESS');
    if (!latest) return null;
    const val = latest.value;
    const optStr = (typeof val === 'object' ? (val.option || val.notes || val.faceId || '') : `${val}`).toLowerCase();
    if (optStr.includes('tense') || optStr.includes('high') || optStr.includes('stressed') || optStr.includes('maxed') || val === 3 || val?.faceId === 'tense' || val?.faceId === 'stressed' || val?.faceId === 'maxed') return -1;
    if (optStr.includes('calm') || optStr.includes('steady') || optStr.includes('no stress') || val === 1 || val?.faceId === 'calm' || val?.faceId === 'steady') return 0;
    return 0;
  };

  const getSleepScore = () => {
    const latest = getLatestLogForTypes('SLEEP');
    if (!latest) return null;
    const val = latest.value;
    const optStr = (typeof val === 'object' ? (val.option || val.notes || '') : `${val}`).toLowerCase();
    if ((typeof val === 'number' && val < 6) ||
      val?.hours < 6 ||
      val?.quality === 'poor' ||
      val?.snoring === true ||
      (val?.difficultyFallingAsleep === true && val?.stoppedScreenTime === false) ||
      optStr.includes('poor') ||
      optStr.includes('snore')) return -1;
    return 0;
  };

  const getSmokingScore = () => {
    const latest = getLatestLogForTypes('SMOKING');
    if (!latest) return null;
    const val = latest.value;
    const optStr = (typeof val === 'object' ? (val.option || val.notes || '') : `${val}`).toLowerCase();
    if ((typeof val === 'number' && val > 0) || val?.count > 0 || val?.chewingCount > 0 || optStr.includes('smoke') || optStr.includes('chew') || optStr.includes('tobacco') || optStr.includes('gutkha') || optStr.includes('khaini') || optStr.includes('yes')) return -1;
    return 0;
  };

  const getAlcoholScore = () => {
    const latest = getLatestLogForTypes('ALCOHOL');
    if (!latest) return null;
    const val = latest.value;
    const optStr = (typeof val === 'object' ? (val.option || val.notes || '') : `${val}`).toLowerCase();
    if ((typeof val === 'number' && val > 0) || val?.drinks > 0 || optStr.includes('drink') || optStr.includes('heavy')) return -1;
    return 0;
  };

  const getSubstancesScore = () => {
    const latest = getLatestLogForTypes('SUBSTANCE');
    if (!latest) return null;
    const val = latest.value;
    const optStr = (typeof val === 'object' ? (val.option || val.notes || '') : `${val}`).toLowerCase();
    if (val === 1 || val?.used === true || optStr.includes('exposure') || optStr.includes('yes')) return -1;
    return 0;
  };

  const getFastingScore = () => {
    const latest = getLatestLogForTypes('FASTING');
    if (!latest) return null;
    const val = latest.value;
    const optStr = (typeof val === 'object' ? (val.option || val.notes || '') : `${val}`).toLowerCase();
    const isExplicitNo = optStr.includes('no') || optStr.includes('skip') || optStr.includes('not today') || val?.completed === false || (typeof val?.hours === 'number' && val.hours < 12 && !val?.completed);
    if (isExplicitNo) return 0;
    if (val === 1 || (typeof val?.hours === 'number' && val.hours >= 12) || optStr.includes('yes') || optStr.includes('16') || optStr.includes('12')) return 1;
    if (val?.started && val?.ended && val.started !== val.ended) {
      const diffHours = (new Date(val.ended).getTime() - new Date(val.started).getTime()) / (1000 * 60 * 60);
      if (diffHours >= 12) return 1;
      return 0;
    }
    if (val?.completed === true && (val?.hours === undefined || val.hours >= 12)) return 1;
    return 0;
  };

  const getAntioxidantsScore = () => {
    const latest = getLatestLogForTypes('ANTIOXIDANT');
    if (!latest) return null;
    const val = latest.value;
    const optStr = (typeof val === 'object' ? (val.option || val.notes || '') : `${val}`).toLowerCase();
    const isExplicitNo = optStr.includes('not today') || optStr.includes('no') || optStr.includes('none') || optStr.includes('skip') || val?.consumed === false || val?.score === 0;
    if (isExplicitNo) return 0;
    if (val === 1 || val?.score > 0 || val?.consumed === true || optStr.includes('yes') || optStr.includes('consumed')) return 1;
    return 0;
  };

  const getMovementScore = () => {
    const latest = getLatestLogForTypes('MOVEMENT');
    if (!latest) return null;
    const val = latest.value;
    const optStr = (typeof val === 'object' ? (val.option || val.notes || val.activity || '') : `${val}`).toLowerCase();
    const isExplicitNo = optStr.includes('no movement') || optStr.includes('not today') || optStr.includes('none') || optStr.includes('rest day') || optStr.includes('bed rest') || optStr.includes('did not') || optStr.includes("didn't") || val?.done === false || val?.isCompleted === false || val?.minutes === 0 || val?.score === 0;
    if (isExplicitNo) return 0;
    if (val === 1 || (typeof val === 'number' && val >= 20) || val?.score > 0 || (typeof val?.minutes === 'number' && val.minutes >= 20) || val?.done === true || val?.isCompleted === true) return 1;
    if ((optStr.includes('walk') || optStr.includes('run') || optStr.includes('30+') || optStr.includes('yoga') || optStr.includes('strength')) && !optStr.includes('no')) return 1;
    return 0;
  };

  const getStillnessScore = () => {
    const latest = getLatestLogForTypes('STILLNESS');
    if (!latest) return null;
    const val = latest.value;
    const optStr = (typeof val === 'object' ? (val.option || val.notes || '') : `${val}`).toLowerCase();
    const isExplicitNo = optStr.includes('not today') || optStr.includes('no') || optStr.includes('skip') || val?.sat === false || val?.done === false || val?.score === 0;
    if (isExplicitNo) return 0;
    if (val === 1 || val?.score > 0 || val?.sat === true || val?.isCompleted === true || optStr.includes('yes') || optStr.includes('practiced')) return 1;
    return 0;
  };

  const getBreathScore = () => {
    const latest = getLatestLogForTypes('BREATH');
    if (!latest) return null;
    const val = latest.value;
    const optStr = (typeof val === 'object' ? (val.option || val.notes || '') : `${val}`).toLowerCase();
    const isExplicitNo = optStr.includes('not today') || optStr.includes('no') || optStr.includes('skip') || val?.done === false || val?.isCompleted === false || val?.minutes === 0 || val?.score === 0;
    if (isExplicitNo) return 0;
    if (val === 1 || val?.score > 0 || val?.minutes >= 5 || val?.isCompleted === true || val?.done === true || optStr.includes('yes') || optStr.includes('practiced')) return 1;
    return 0;
  };

  const getJoyScore = () => {
    const latest = getLatestLogForTypes('JOY');
    if (!latest) return null;
    const val = latest.value;
    const optStr = (typeof val === 'object' ? (val.option || val.notes || '') : `${val}`).toLowerCase();
    const isExplicitNo = optStr.includes('not today') || optStr.includes('no') || optStr.includes('skip') || val?.done === false || val?.isCompleted === false || val?.score === 0;
    if (isExplicitNo) return 0;
    if (val === 1 || val?.score > 0 || val?.done === true || val?.isCompleted === true || optStr.includes('yes') || optStr.includes('done')) return 1;
    return 0;
  };

  const getSaferProductsScore = () => {
    const latest = getLatestLogForTypes('SAFERPRODUCT');
    if (!latest) return null;
    const val = latest.value;
    const optStr = (typeof val === 'object' ? (val.option || val.notes || '') : `${val}`).toLowerCase();
    const isExplicitNo = optStr.includes('not today') || optStr.includes('no') || optStr.includes('skip') || val?.saferProductsUsed === false || val?.score === 0;
    if (isExplicitNo) return 0;
    if (val === 1 || val?.score > 0 || val?.saferProductsUsed === true || optStr.includes('yes') || optStr.includes('safe')) return 1;
    return 0;
  };

  const getDietScore = () => {
    const latest = getLatestLogForTypes('DIET');
    if (!latest) return null;
    const val = latest.value;
    if (typeof val === 'number') return val;
    if (val?.netScore !== undefined) return val.netScore;
    if (val?.score !== undefined) return val.score;
    if (val?.balancedDiet && !val?.junkFood) return 1;
    if (val?.junkFood && !val?.balancedDiet) return -1;
    return 0;
  };

  const getEnvironmentalScore = () => {
    const matching = periodHabits.filter(h => {
      const t = (h.type || '').toUpperCase();
      if (t.includes('ENVIRONMENT')) return true;
      if (t.includes('DAMAGE') && (h.value?.stepId?.startsWith('env_') || h.value?.isExposure !== undefined)) return true;
      return false;
    });
    if (matching.length === 0) return null;
    const latest = matching.sort((a, b) => new Date(b.timestamp || (b as any).createdAt || 0).getTime() - new Date(a.timestamp || (a as any).createdAt || 0).getTime())[0];
    const val = latest.value;
    if (val === undefined || val === null) return null;
    if (typeof val.score === 'number') {
      return val.score < 0 ? -1 : 0;
    }
    const optStr = (typeof val === 'object' ? (val.option || val.notes || '') : `${val}`).toLowerCase();
    if (val === 1 || val?.score < 0 || val?.isExposure === true || optStr.includes('chemical') || optStr.includes('junk') || optStr.includes('smog') || optStr.includes('toxin')) return -1;
    return 0;
  };

  const getCancerScreeningScore = () => {
    const latest = getLatestLogForTypes('CANCERSCREENING');
    if (!latest) return null;
    const val = latest.value;
    const optStr = (typeof val === 'object' ? (val.option || val.notes || '') : `${val}`).toLowerCase();
    if (val === 1 || val?.done === true || val?.completed === true || optStr.includes('done') || optStr.includes('yes')) return 1;
    return 0;
  };

  const calculateDamageCount = () => {
    let count = 0;
    if (getStressScore() === -1) count++;
    if (getSleepScore() === -1) count++;
    if (getSmokingScore() === -1) count++;
    if (getAlcoholScore() === -1) count++;
    if (getSubstancesScore() === -1) count++;
    if (getEnvironmentalScore() === -1) count++;
    if (getKitchenScore() === -1) count++;
    if (getObesityScore() === -1) count++;
    if (getDentalScore() === -1) count++;
    if (getGastritisScore() === -1) count++;
    if (getGeneticScore() === -1) count++;
    return count;
  };

  const calculateRepairCount = () => {
    let count = 0;
    if (getFastingScore() === 1) count++;
    if (getDietScore() === 1) count++;
    if (getAntioxidantsScore() === 1) count++;
    if (getMovementScore() === 1) count++;
    if (getStillnessScore() === 1) count++;
    if (getBreathScore() === 1) count++;
    if (getJoyScore() === 1) count++;
    if (getSaferProductsScore() === 1) count++;
    if (getCancerScreeningScore() === 1) count++;
    return count;
  };

  const damageCount = calculateDamageCount();
  const repairCount = calculateRepairCount();

  // Calculate Streak
  let streak = 0;
  const uniqueDates = [...new Set(habits.map(h => new Date(h.timestamp).toDateString()))];
  const sortedDates = uniqueDates
    .map((d: any) => new Date(d))
    .sort((a, b) => b.getTime() - a.getTime());

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let currentCheckDate = new Date(today);

  if (sortedDates.length > 0) {
    if (sortedDates[0].getTime() !== today.getTime()) {
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      if (sortedDates[0].getTime() === yesterday.getTime()) {
        currentCheckDate = new Date(yesterday);
      } else {
        streak = 0;
      }
    }

    if (streak !== 0 || sortedDates[0].getTime() === today.getTime() || sortedDates[0].getTime() === currentCheckDate.getTime()) {
      for (let i = 0; i < sortedDates.length; i++) {
        if (sortedDates[i].getTime() === currentCheckDate.getTime()) {
          streak++;
          currentCheckDate.setDate(currentCheckDate.getDate() - 1);
        } else {
          break;
        }
      }
    }
  };

  // Percentages for cellular report generation
  const totalForces = damageCount + repairCount;
  const damagePct = totalForces === 0 ? 50 : Math.round((damageCount / totalForces) * 100);
  const repairPct = totalForces === 0 ? 50 : 100 - damagePct;

  // Helper to compute Damage & Repair forces for any arbitrary log subset (e.g. historical day snapshots)
  const computeForcesForLogs = (logList: HabitLog[]) => {
    const getLatest = (...types: string[]) => {
      const uppercaseTypes = types.map(t => t.toUpperCase());
      const matching = logList.filter(h => {
        const t = (h.type || '').toUpperCase();
        return uppercaseTypes.some(ut => t.includes(ut));
      });
      if (matching.length === 0) return null;
      return matching.sort((a, b) => new Date(b.timestamp || (b as any).createdAt || 0).getTime() - new Date(a.timestamp || (a as any).createdAt || 0).getTime())[0];
    };

    const evalKitchen = () => {
      const latest = getLatest('KITCHEN');
      if (!latest) return null;
      const val = latest.value;
      if (val === undefined || val === null) return null;
      if (typeof val === 'number') return val < 0 ? -1 : (val === 0 ? 0 : null);
      if (typeof val === 'object') {
        if (typeof val.score === 'number') return val.score < 0 ? -1 : (val.score === 0 ? 0 : null);
        const ans = val.answers || val;
        const hasQ1 = ans.kitchenQ1 !== undefined && ans.kitchenQ1 !== null;
        const hasQ2 = ans.kitchenQ2 !== undefined && ans.kitchenQ2 !== null;
        const hasQ3 = ans.kitchenQ3 !== undefined && ans.kitchenQ3 !== null;
        const hasQ4 = ans.kitchenQ4 !== undefined && ans.kitchenQ4 !== null;
        const hasQ5 = ans.kitchenQ5 !== undefined && ans.kitchenQ5 !== null;
        if (hasQ1 || hasQ2 || hasQ3 || hasQ4 || hasQ5) {
          let riskCount = 0;
          if (ans.kitchenQ1 === true || ans.kitchenQ1 === 'yes') riskCount += 1;
          if (ans.kitchenQ2 === true || ans.kitchenQ2 === 'yes') riskCount += 1;
          if (ans.kitchenQ3 === true || ans.kitchenQ3 === 'yes') riskCount += 1;
          if (ans.kitchenQ4 === true || ans.kitchenQ4 === 'yes') riskCount += 1;
          if (ans.kitchenQ5 === true || ans.kitchenQ5 === 'yes') riskCount += 1;
          if (riskCount > 0) return -1;
          if (ans.kitchenQ1 === false || ans.kitchenQ2 === false || ans.kitchenQ3 === false ||
            ans.kitchenQ4 === false || ans.kitchenQ5 === false ||
            ans.kitchenQ1 === 'no' || ans.kitchenQ2 === 'no' || ans.kitchenQ3 === 'no' ||
            ans.kitchenQ4 === 'no' || ans.kitchenQ5 === 'no') return 0;
        }
        if (ans.kitchenQ1 === null && ans.kitchenQ2 === null && ans.kitchenQ3 === null && ans.kitchenQ4 === null && ans.kitchenQ5 === null) return null;
      }
      const optStr = (typeof val === 'object' ? (val.option || val.notes || '') : `${val}`).toLowerCase();
      if (optStr.includes('risk') || optStr.includes('plastic') || optStr.includes('non-stick')) return -1;
      if (optStr.includes('safe') || optStr.includes('clean') || optStr.includes('natural')) return 0;
      return null;
    };

    const evalObesity = () => {
      const latest = getLatest('OBESITY', 'WEIGHT');
      if (latest) {
        const val = latest.value;
        if (typeof val === 'number') return val < 0 ? -1 : null;
        if (val?.bmi && parseFloat(val.bmi) >= 25) return -1;
        if (val?.difficultyLosing === true) return -1;
        return null;
      }
      if (user?.height && user?.weight) {
        const bmi = user.weight / Math.pow(user.height / 100, 2);
        if (bmi >= 25) return -1;
      }
      return null;
    };

    let damage = 0;
    const dmgCats = ['STRESS', 'SLEEP', 'SMOKING', 'ALCOHOL', 'SUBSTANCES', 'ENVIRONMENT', 'KITCHEN', 'DENTAL', 'GASTRITIS', 'GENETIC'];
    dmgCats.forEach(cat => {
      const latest = getLatest(cat);
      if (!latest) return;
      const typeUpper = (latest.type || '').toUpperCase();
      const val = latest.value;
      const optStr = (typeof val === 'object' ? (val.option || val.notes || val.faceId || '') : `${val}`).toLowerCase();

      if (typeUpper.includes('STRESS') && (optStr.includes('tense') || optStr.includes('high') || optStr.includes('stressed') || optStr.includes('maxed') || val === 3 || val?.faceId === 'tense' || val?.faceId === 'stressed' || val?.faceId === 'maxed')) damage += 1;
      if (typeUpper.includes('SLEEP') && ((typeof val === 'number' && val < 6) || val?.hours < 6 || val?.quality === 'poor' || val?.snoring === true || (val?.difficultyFallingAsleep === true && val?.stoppedScreenTime === false) || optStr.includes('poor') || optStr.includes('snore'))) damage += 1;
      if ((typeUpper.includes('SMOKING') || typeUpper.includes('ALCOHOL')) && ((typeof val === 'number' && val > 0) || val?.count > 0 || val?.chewingCount > 0 || val?.drinks > 0 || optStr.includes('smoke') || optStr.includes('chew') || optStr.includes('tobacco') || optStr.includes('gutkha') || optStr.includes('khaini') || optStr.includes('drink') || optStr.includes('both'))) damage += 1;
      if (typeUpper.includes('SUBSTANCES') && (val === 1 || val?.used === true || optStr.includes('exposure') || optStr.includes('exposed'))) damage += 1;
      if (typeUpper.includes('DENTAL') && (val?.sharpTooth === true || val?.tobacco === true || val?.illFittingDenture === true || optStr.includes('discomfort'))) damage += 1;
      if (typeUpper.includes('GENETIC')) {
        const isNeg = optStr.includes('no family') || optStr.includes('no history') || optStr.includes('none') || val?.geneticLink === false || val?.riskLevel === 'low' || val?.score === 0;
        if (!isNeg && (val?.geneticLink === true || val?.score === -1 || val?.riskLevel === 'high' || val?.riskLevel === 'moderate' || optStr.includes('family') || optStr.includes('personal') || optStr.includes('both') || optStr.includes('yes'))) damage += 1;
      }
      if (typeUpper.includes('KITCHEN')) {
        const kScore = evalKitchen();
        if (kScore !== null && kScore < 0) damage += 1;
      }
    });
    const obScore = evalObesity();
    if (obScore !== null && obScore < 0) damage += 1;

    let repair = 0;
    const repCats = ['FASTING', 'ANTIOXIDANTS', 'MOVEMENT', 'STILLNESS', 'BREATH', 'JOY', 'SAFERPRODUCTS', 'CANCERSCREENING', 'DIET'];
    repCats.forEach(cat => {
      const latest = getLatest(cat);
      if (!latest) return;
      const typeUpper = (latest.type || '').toUpperCase();
      const val = latest.value;
      const optStr = (typeof val === 'object' ? (val.option || val.notes || val.faceId || val.technique || '') : `${val}`).toLowerCase();

      if (typeUpper === 'FASTING' || typeUpper.includes('FASTING')) {
        const isExplicitNo = optStr.includes('no') || optStr.includes('skip') || optStr.includes('not today') || val?.completed === false || (typeof val?.hours === 'number' && val.hours < 12 && !val?.completed);
        let isValidFasting = false;
        if (!isExplicitNo) {
          if (val === 1 || (typeof val?.hours === 'number' && val.hours >= 12) || optStr.includes('yes') || optStr.includes('16') || optStr.includes('12')) {
            isValidFasting = true;
          } else if (val?.started && val?.ended && val.started !== val.ended) {
            const diffHours = (new Date(val.ended).getTime() - new Date(val.started).getTime()) / (1000 * 60 * 60);
            if (diffHours >= 12) isValidFasting = true;
          } else if (val?.completed === true && (val?.hours === undefined || val.hours >= 12)) {
            isValidFasting = true;
          }
        }
        if (isValidFasting) {
          repair += 1;
        }
      }
      if (typeUpper.includes('ANTIOXIDANTS')) {
        const isExplicitNo = optStr.includes('not today') || optStr.includes('no') || optStr.includes('none') || optStr.includes('skip') || val?.consumed === false || val?.score === 0;
        if (!isExplicitNo && (val === 1 || val?.score > 0 || val?.consumed === true || optStr.includes('yes') || optStr.includes('consumed'))) {
          repair += 1;
        }
      }
      if (typeUpper.includes('MOVEMENT')) {
        const isExplicitNo = optStr.includes('no movement') || optStr.includes('not today') || optStr.includes('none') || optStr.includes('rest day') || optStr.includes('bed rest') || optStr.includes('did not') || optStr.includes("didn't") || val?.done === false || val?.isCompleted === false || val?.minutes === 0 || val?.score === 0;
        if (!isExplicitNo && (val === 1 || (typeof val === 'number' && val >= 20) || val?.score > 0 || (typeof val?.minutes === 'number' && val.minutes >= 20) || val?.done === true || val?.isCompleted === true || ((optStr.includes('walk') || optStr.includes('run') || optStr.includes('30+') || optStr.includes('yoga')) && !optStr.includes('no')))) {
          repair += 1;
        }
      }
      if (typeUpper.includes('STILLNESS')) {
        const isExplicitNo = optStr.includes('not today') || optStr.includes('no') || optStr.includes('skip') || val?.sat === false || val?.done === false || val?.score === 0;
        if (!isExplicitNo && (val === 1 || val?.score > 0 || val?.sat === true || val?.isCompleted === true || optStr.includes('yes') || optStr.includes('practiced'))) {
          repair += 1;
        }
      }
      if (typeUpper.includes('BREATH')) {
        const isExplicitNo = optStr.includes('not today') || optStr.includes('no') || optStr.includes('skip') || val?.done === false || val?.isCompleted === false || val?.minutes === 0 || val?.score === 0;
        if (!isExplicitNo && (val === 1 || val?.score > 0 || val?.minutes >= 5 || val?.isCompleted === true || val?.done === true || optStr.includes('yes') || optStr.includes('practiced'))) {
          repair += 1;
        }
      }
      if (typeUpper.includes('JOY') || typeUpper.includes('REPAIR')) {
        const isExplicitNo = optStr.includes('not today') || optStr.includes('no') || optStr.includes('skip') || val?.done === false || val?.isCompleted === false || val?.score === 0;
        if (!isExplicitNo && (val === 1 || val?.score > 0 || val?.done === true || val?.isCompleted === true || optStr.includes('yes') || optStr.includes('done'))) {
          repair += 1;
        }
      }
      if (typeUpper.includes('SAFERPRODUCTS')) {
        const isExplicitNo = optStr.includes('not today') || optStr.includes('no') || optStr.includes('skip') || val?.saferProductsUsed === false || val?.score === 0;
        if (!isExplicitNo && (val === 1 || val?.score > 0 || val?.saferProductsUsed === true || optStr.includes('yes') || optStr.includes('safe'))) {
          repair += 1;
        }
      }
      if (typeUpper.includes('CANCERSCREENING') && (val === 1 || val?.done === true || val?.completed === true || optStr.includes('done') || optStr.includes('yes'))) repair += 1;
      if (typeUpper.includes('DIET') && (val?.balancedDiet === true || val?.score > 0 || val?.netScore > 0 || val === 1)) repair += 1;
    });

    return { damage, repair };
  };

  // Generate Trend & Period Average Data for 7D / 30D / 1Y Cellular Balance
  const cellularTrendData = useMemo(() => {
    const numPoints = timePeriod === 'weekly' ? 7 : timePeriod === 'monthly' ? 30 : 12;
    const now = new Date();
    const chartData: Array<{
      dateStr: string;
      label: string;
      fullDate: string;
      damage: number | null;
      repair: number | null;
      net: number | null;
      repairPct: number;
      damagePct: number;
      isLogged: boolean;
      unscoredPillar?: number | null;
    }> = [];

    // Distinct dates where user has logged habits
    const userLogDates = new Set(
      habits.map(h => new Date(h.timestamp || (h as any).createdAt).toDateString())
    );

    if (timePeriod === 'today') {
      const todayStr = now.toDateString();
      const todayLogs = habits
        .filter(h => {
          const t = new Date(h.timestamp || (h as any).createdAt);
          return t.toDateString() === todayStr;
        })
        .sort((a, b) => new Date(a.timestamp || (a as any).createdAt).getTime() - new Date(b.timestamp || (b as any).createdAt).getTime());

      if (todayLogs.length > 0) {
        // Group habits into distinct check-in sessions (habits logged within 5 minutes belong to the same session)
        // This avoids duplicate same-minute checkpoints and ensures clean, accurate progression
        const sessions: HabitLog[][] = [];
        let currentSession: HabitLog[] = [];

        todayLogs.forEach((log) => {
          const logTime = new Date(log.timestamp || (log as any).createdAt).getTime();
          if (currentSession.length === 0) {
            currentSession.push(log);
          } else {
            const prevTime = new Date(currentSession[currentSession.length - 1].timestamp || (currentSession[currentSession.length - 1] as any).createdAt).getTime();
            if (logTime - prevTime <= 5 * 60 * 1000) {
              currentSession.push(log);
            } else {
              sessions.push(currentSession);
              currentSession = [log];
            }
          }
        });
        if (currentSession.length > 0) {
          sessions.push(currentSession);
        }

        sessions.forEach((session, sIdx) => {
          const latestLogInSession = session[session.length - 1];
          const logTime = new Date(latestLogInSession.timestamp || (latestLogInSession as any).createdAt);
          const logsUpToTime = todayLogs.filter(h => new Date(h.timestamp || (h as any).createdAt).getTime() <= logTime.getTime());
          const forces = computeForcesForLogs(logsUpToTime);
          const tot = forces.damage + forces.repair;
          const repPct = tot === 0 ? 50 : Math.round((forces.repair / tot) * 100);

          const timeStr = logTime.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
          const label = sessions.length > 1 ? timeStr : timeStr;

          chartData.push({
            dateStr: logTime.toISOString(),
            label,
            fullDate: `Today, ${timeStr} (Check-in #${sIdx + 1})`,
            damage: forces.damage,
            repair: forces.repair,
            net: forces.repair - forces.damage,
            repairPct: repPct,
            damagePct: tot === 0 ? 50 : 100 - repPct,
            isLogged: true
          });
        });
      } else if (repairCount > 0 || damageCount > 0) {
        // Daily aggregate fallback when individual timestamped habit logs haven't been recorded yet
        const tot = damageCount + repairCount;
        const repPct = tot === 0 ? 50 : Math.round((repairCount / tot) * 100);
        chartData.push({
          dateStr: now.toISOString(),
          label: 'Today',
          fullDate: `Today (Summary)`,
          damage: damageCount,
          repair: repairCount,
          net: repairCount - damageCount,
          repairPct: repPct,
          damagePct: tot === 0 ? 50 : 100 - repPct,
          isLogged: true
        });
      }

      const avgRepair = String(repairCount);
      const avgDamage = String(damageCount);
      const avgNet = (repairCount - damageCount) >= 0 ? `+${repairCount - damageCount}` : `${repairCount - damageCount}`;

      let trendVerdict = '';
      if (repairCount > damageCount) {
        trendVerdict = `Restorative defense outpaces stress (+${repairCount - damageCount} net) today.`;
      } else if (damageCount > repairCount) {
        trendVerdict = `Lifestyle stress load exceeds restorative habits (+${damageCount - repairCount} stress) today.`;
      } else if (repairCount === 0 && damageCount === 0) {
        trendVerdict = `No habit check-ins recorded yet today. Complete your daily logging.`;
      } else {
        trendVerdict = `Restorative habits and lifestyle stress are in equilibrium today.`;
      }

      return {
        chartData,
        avgRepair,
        avgDamage,
        avgNet,
        damageDiffPct: 0,
        repairDiffPct: 0,
        trendVerdict,
        unloggedCount: 0,
        totalPoints: chartData.length
      };
    } else if (timePeriod === 'yearly') {
      for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const nextMonth = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59, 999);
        const monthEnd = nextMonth > now ? now : nextMonth;
        const monthStart = new Date(now.getFullYear(), now.getMonth() - i, 1, 0, 0, 0, 0);

        // Primary filter: by exact timestamp range
        const logsInMonth = habits.filter(h => {
          const t = new Date(h.timestamp || (h as any).createdAt).getTime();
          return t >= monthStart.getTime() && t <= monthEnd.getTime();
        });

        // Fallback: check if userLogDates has any date in this month (handles timezone edge cases)
        const monthYear = `${d.getFullYear()}-${d.getMonth()}`;
        const hasLogDateInMonth = !logsInMonth.length && Array.from(userLogDates).some(ds => {
          const ld = new Date(ds);
          return `${ld.getFullYear()}-${ld.getMonth()}` === monthYear;
        });

        // If fallback needed, re-collect logs using Date string month matching
        const effectiveLogsInMonth = logsInMonth.length > 0
          ? logsInMonth
          : hasLogDateInMonth
            ? habits.filter(h => {
              const ld = new Date(h.timestamp || (h as any).createdAt);
              return `${ld.getFullYear()}-${ld.getMonth()}` === monthYear;
            })
            : [];

        const hasLogsInMonth = effectiveLogsInMonth.length > 0;
        const monthLabel = d.toLocaleDateString(undefined, { month: 'short' });
        const fullDate = d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

        if (hasLogsInMonth) {
          // Group logs in month by individual day to accurately sum forces and count scored days
          const dayMap = new Map<string, HabitLog[]>();
          effectiveLogsInMonth.forEach(h => {
            const dayKey = new Date(h.timestamp || (h as any).createdAt).toDateString();
            if (!dayMap.has(dayKey)) dayMap.set(dayKey, []);
            dayMap.get(dayKey)!.push(h);
          });

          let totalMonthDamage = 0;
          let totalMonthRepair = 0;
          dayMap.forEach((dayHabits) => {
            const dayForces = computeForcesForLogs(dayHabits);
            totalMonthDamage += Math.round(dayForces.damage);
            totalMonthRepair += Math.round(dayForces.repair);
          });

          // Ensure if check-ins exist, at least the distinct logged count is represented
          if (totalMonthDamage === 0 && totalMonthRepair === 0 && effectiveLogsInMonth.length > 0) {
            const monthForces = computeForcesForLogs(effectiveLogsInMonth);
            totalMonthDamage = Math.max(1, Math.round(monthForces.damage));
            totalMonthRepair = Math.round(monthForces.repair);
          }

          const scoredDaysCount = dayMap.size;
          const tot = totalMonthDamage + totalMonthRepair;
          const repPct = tot === 0 ? 50 : Math.round((totalMonthRepair / tot) * 100);

          chartData.push({
            dateStr: d.toISOString(),
            label: monthLabel,
            fullDate: `${fullDate} (${scoredDaysCount} ${scoredDaysCount === 1 ? 'day' : 'days'} scored)`,
            damage: totalMonthDamage > 0 ? totalMonthDamage : 0,
            repair: totalMonthRepair > 0 ? totalMonthRepair : 0,
            net: totalMonthRepair - totalMonthDamage,
            repairPct: repPct,
            damagePct: tot === 0 ? 50 : 100 - repPct,
            isLogged: true
          });
        } else {
          chartData.push({
            dateStr: d.toISOString(),
            label: monthLabel,
            fullDate,
            damage: null,
            repair: null,
            net: null,
            repairPct: 0,
            damagePct: 0,
            isLogged: false
          });
        }
      }
    } else {
      for (let i = numPoints - 1; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
        const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
        const dayEnd = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);

        const dayLogs = habits.filter(h => {
          const t = new Date(h.timestamp || (h as any).createdAt).getTime();
          return t >= dayStart.getTime() && t <= dayEnd.getTime();
        });

        const isDayLogged = userLogDates.has(d.toDateString()) || dayLogs.length > 0;

        const label = timePeriod === 'weekly'
          ? d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' })
          : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

        const fullDate = d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

        if (isDayLogged) {
          const logsUpToDay = habits.filter(h => {
            const t = new Date(h.timestamp || (h as any).createdAt).getTime();
            return t <= dayEnd.getTime();
          });
          const dayForces = computeForcesForLogs(logsUpToDay);
          const cleanDmg = Math.round(dayForces.damage);
          const cleanRep = Math.round(dayForces.repair);
          const tot = cleanDmg + cleanRep;
          const repPct = tot === 0 ? 50 : Math.round((cleanRep / tot) * 100);

          chartData.push({
            dateStr: d.toISOString(),
            label,
            fullDate,
            damage: cleanDmg > 0 ? cleanDmg : 0,
            repair: cleanRep > 0 ? cleanRep : 0,
            net: cleanRep - cleanDmg,
            repairPct: repPct,
            damagePct: tot === 0 ? 50 : 100 - repPct,
            isLogged: true
          });
        } else {
          // Unscored day - do not draw graph lines or bars
          chartData.push({
            dateStr: d.toISOString(),
            label,
            fullDate,
            damage: null,
            repair: null,
            net: null,
            repairPct: 0,
            damagePct: 0,
            isLogged: false
          });
        }
      }
    }

    const activePoints = chartData.filter(c => c.isLogged && c.damage !== null && c.repair !== null);
    const unloggedCount = chartData.filter(c => !c.isLogged).length;
    const n = activePoints.length > 0 ? activePoints.length : 1;
    const totalRepair = activePoints.reduce((acc, c) => acc + (c.repair || 0), 0);
    const totalDamage = activePoints.reduce((acc, c) => acc + (c.damage || 0), 0);
    const avgRepair = String(Math.round(totalRepair / n));
    const avgDamage = String(Math.round(totalDamage / n));
    const avgNet = String(Number(avgRepair) - Number(avgDamage));

    const half = Math.floor(activePoints.length / 2);
    const firstHalf = activePoints.slice(0, half);
    const secondHalf = activePoints.slice(half);

    const firstHalfDamage = firstHalf.length > 0 ? firstHalf.reduce((acc, c) => acc + (c.damage || 0), 0) / firstHalf.length : 0;
    const secondHalfDamage = secondHalf.length > 0 ? secondHalf.reduce((acc, c) => acc + (c.damage || 0), 0) / secondHalf.length : 0;
    const damageDiffPct = firstHalfDamage > 0
      ? Math.round(((secondHalfDamage - firstHalfDamage) / firstHalfDamage) * 100)
      : (secondHalfDamage > 0 ? 100 : 0);

    const firstHalfRepair = firstHalf.length > 0 ? firstHalf.reduce((acc, c) => acc + (c.repair || 0), 0) / firstHalf.length : 0;
    const secondHalfRepair = secondHalf.length > 0 ? secondHalf.reduce((acc, c) => acc + (c.repair || 0), 0) / secondHalf.length : 0;
    const repairDiffPct = firstHalfRepair > 0
      ? Math.round(((secondHalfRepair - firstHalfRepair) / firstHalfRepair) * 100)
      : (secondHalfRepair > 0 ? 100 : 0);

    let trendVerdict = '';
    if (activePoints.length === 0) {
      trendVerdict = 'No check-ins recorded yet in this period. Start daily check-in to track cellular balance.';
    } else if (unloggedCount > 0 && activePoints.length > 0) {
      trendVerdict = `${activePoints.length} of ${chartData.length} days scored (${unloggedCount} not scored). Avg: ${avgRepair} repair vs ${avgDamage} stress.`;
    } else if (damageDiffPct < 0 && repairDiffPct >= 0) {
      trendVerdict = `Reducing damage (-${Math.abs(damageDiffPct)}%) & building restorative repair (+${repairDiffPct}%).`;
    } else if (damageDiffPct < 0) {
      trendVerdict = `Lifestyle stress load is steadily reducing (-${Math.abs(damageDiffPct)}%).`;
    } else if (repairDiffPct > 0) {
      trendVerdict = `Restorative defense habits are expanding (+${repairDiffPct}%).`;
    } else if (parseFloat(avgNet) > 0) {
      trendVerdict = `Restorative repair habits consistently outpace stress (+${avgNet} net).`;
    } else {
      trendVerdict = `Maintain consistent check-ins to tilt balance toward repair.`;
    }

    // Set proportional height for modern unscored background pillars (avoids flat lines)
    const maxVal = Math.max(2, ...chartData.map(c => Math.max(c.repair || 0, c.damage || 0)));
    const pillarHeight = Math.max(1.8, Math.round(maxVal * 0.9 * 10) / 10);
    chartData.forEach(c => {
      if (!c.isLogged) {
        c.unscoredPillar = pillarHeight;
      }
    });

    return {
      chartData,
      avgRepair,
      avgDamage,
      avgNet,
      damageDiffPct,
      repairDiffPct,
      trendVerdict,
      unloggedCount,
      totalPoints: chartData.length
    };
  }, [habits, timePeriod, damageCount, repairCount, user]);

  const displayDamage = timePeriod === 'today' ? damageCount : Math.round(Number(cellularTrendData.avgDamage) || 0);
  const displayRepair = timePeriod === 'today' ? repairCount : Math.round(Number(cellularTrendData.avgRepair) || 0);
  const displayTotalForces = displayDamage + displayRepair;
  const displayDamagePct = displayTotalForces === 0 ? 50 : Math.round((displayDamage / displayTotalForces) * 100);
  const displayRepairPct = displayTotalForces === 0 ? 50 : 100 - displayDamagePct;
  const displayNet = timePeriod === 'today' ? (repairCount - damageCount) : Math.round(Number(cellularTrendData.avgNet) || (displayRepair - displayDamage));
  const damageArcRatio = Math.min(1, Math.max(0, displayDamage / 11));
  const repairArcRatio = Math.min(1, Math.max(0, displayRepair / 9));

  const latestLoggedPoint = useMemo(() => {
    const logged = cellularTrendData.chartData.filter(c => c.isLogged && (c.damage !== null || c.repair !== null));
    return logged.length > 0 ? logged[logged.length - 1] : null;
  }, [cellularTrendData.chartData]);

  const activeSelectedDay = useMemo(() => {
    if (selectedChartDayIndex !== null && cellularTrendData.chartData[selectedChartDayIndex]) {
      return cellularTrendData.chartData[selectedChartDayIndex];
    }
    return latestLoggedPoint || cellularTrendData.chartData[cellularTrendData.chartData.length - 1] || null;
  }, [selectedChartDayIndex, cellularTrendData.chartData, latestLoggedPoint]);

  const { setPendingRecommendationId } = useConsultation();

  const handleBookAppt = (recommendationId: string) => {
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(recommendationId);
    const resolvedId = isObjectId ? recommendationId : `pending_${recommendationId}`;
    setPendingRecommendationId(resolvedId);
    onNavigateToTab('Book Appointment');
  };

  const handleCloseActiveScreen = () => {
    setActiveScreen(null);
    fetchHabitsAndAppointments();
  };

  const renderActiveScreen = () => {
    const dashboardPeriodFilter: '7' | '30' | '365' = timePeriod === 'monthly' ? '30' : timePeriod === 'yearly' ? '365' : '7';

    if (activeScreen === 'Stress') return <StressLogScreen onBack={handleCloseActiveScreen} onBookAppointment={handleBookAppt} onNavigateToIntimacy={() => setActiveScreen('Intimacy')} onNavigateToBreath={() => setActiveScreen('Breath')} initialFilter={dashboardPeriodFilter} />;
    if (activeScreen === 'Smoking') return <SmokingLogScreen onBack={handleCloseActiveScreen} onBookAppointment={handleBookAppt} initialFilter={dashboardPeriodFilter} />;
    if (activeScreen === 'Substances') return <SubstancesLogScreen onBack={handleCloseActiveScreen} initialFilter={dashboardPeriodFilter} />;
    if (activeScreen === 'Intimacy') return <IntimacyCheckScreen onBack={handleCloseActiveScreen} onBookAppointment={handleBookAppt} />;
    if (activeScreen === 'Environmental') return (
      <EnvironmentalExposuresLogScreen
        onBack={handleCloseActiveScreen}
        onBookAppointment={handleBookAppt}
        initialFilter={dashboardPeriodFilter}
        onNavigateToShop={(query) => {
          if (query === 'Pesticide free food' || query === 'Organic') {
            setShopCategory('Pesticide free food');
            setShopQuery('');
          } else if (query === 'Safe kitchen' || query === 'SaferProducts') {
            setShopCategory('Safe kitchen');
            setShopQuery('');
          } else if (query.includes('Mask') || query.includes('Respirator') || query.includes('N95') || query.includes('N99')) {
            setShopCategory('Environment safe products');
            setShopQuery('Mask');
          } else if (query.includes('Air Purifier') || query === 'Air' || query.includes('AQI') || query.includes('Tracker')) {
            setShopCategory('Environment safe products');
            setShopQuery('Air');
          } else if (query.includes('Water Purifier') || query.includes('RO') || query.includes('Filtration')) {
            setShopCategory('Environment safe products');
            setShopQuery('Water Purifier');
          } else {
            setShopCategory('Environment safe products');
            setShopQuery(query && query !== 'Environment safe products' ? query : '');
          }
          setActiveScreen('Shop');
        }}
      />
    );
    if (activeScreen === 'Kitchen') return (
      <KitchenLogScreen
        onBack={handleCloseActiveScreen}
        initialFilter={dashboardPeriodFilter}
        onNavigateToShop={(query) => {
          setShopCategory('Safe kitchen');
          setShopQuery(query && query !== 'Safe kitchen' ? query : '');
          setActiveScreen('Shop');
        }}
      />
    );
    if (activeScreen === 'EnvironmentalShop') {
      return <ShopScreen type={shopCategory !== 'All' ? shopCategory : 'Environment safe products'} defaultSearch={shopQuery} onBack={() => setActiveScreen('Environmental')} />;
    }
    if (activeScreen === 'Sleep') return <SleepLogScreen onBack={handleCloseActiveScreen} onBookAppointment={handleBookAppt} initialFilter={dashboardPeriodFilter} />;
    if (activeScreen === 'Movement') return <MovementLogScreen onBack={handleCloseActiveScreen} initialFilter={dashboardPeriodFilter} />;
    if (activeScreen === 'Alcohol') return <AlcoholLogScreen onBack={handleCloseActiveScreen} onBookAppointment={handleBookAppt} initialFilter={dashboardPeriodFilter} />;
    if (activeScreen === 'Fasting') return <FastingLogScreen onBack={handleCloseActiveScreen} initialFilter={dashboardPeriodFilter} />;
    if (activeScreen === 'Stillness') return <StillnessLogScreen onBack={handleCloseActiveScreen} initialFilter={dashboardPeriodFilter} />;
    if (activeScreen === 'Breath') return <BreathLogScreen onBack={handleCloseActiveScreen} initialFilter={dashboardPeriodFilter} />;
    if (activeScreen === 'Joy') return <JoyLogScreen onBack={handleCloseActiveScreen} initialFilter={dashboardPeriodFilter} />;
    if (activeScreen === 'Antioxidants') return (
      <AntioxidantLogScreen
        onBack={handleCloseActiveScreen}
        initialFilter={dashboardPeriodFilter}
        onViewShop={() => {
          setShopCategory('Antioxidants');
          setShopQuery('');
          setActiveScreen('Shop');
        }}
        onNavigateToShopCategory={(cat, sub) => {
          setShopCategory(cat);
          setShopQuery(sub || '');
          setActiveScreen('Shop');
        }}
        onNavigateToDiagnostics={() => setActiveScreen('CancerScreening')}
        onBookAppointment={handleBookAppt}
      />
    );
    if (activeScreen === 'Diet') {
      return (
        <DietLogScreen
          onBack={handleCloseActiveScreen}
          initialFilter={dashboardPeriodFilter}
          onNavigateToFoodLog={() => onNavigateToTab('Food Log')}
        />
      );
    }
    if (activeScreen === 'AntioxidantsShop') return <ShopScreen type="Antioxidants" onBack={() => setActiveScreen('Antioxidants')} />;
    if (activeScreen === 'SaferProducts') return <ShopScreen type="Safe kitchen" onBack={handleCloseActiveScreen} />;
    if (activeScreen === 'SymptomCheckin') return (
      <SymptomCheckinScreen
        onBack={handleCloseActiveScreen}
        onBookAppointment={() => handleBookAppt('symptom_checkin')}
        onOpenAiAssistant={() => setShowSymptomAiModal(true)}
      />
    );
    if (activeScreen === 'CancerScreening') return <CancerScreeningScreen onBack={handleCloseActiveScreen} />;
    if (activeScreen === 'IndianCancers') return <IndianCancersScreen onBack={handleCloseActiveScreen} />;
    if (activeScreen === 'Obesity') return <ObesityLogScreen onBack={handleCloseActiveScreen} onBookAppointment={handleBookAppt} initialFilter={dashboardPeriodFilter} />;
    if (activeScreen === 'Dental') return (
      <DentalLogScreen
        onBack={handleCloseActiveScreen}
        onBookAppointment={handleBookAppt}
        onNavigateToShop={(query) => {
          setShopCategory('Dental health');
          setShopQuery(query && query !== 'Dental health' ? query : '');
          setActiveScreen('Shop');
        }}
      />
    );
    if (activeScreen === 'Gastritis') return <GastritisLogScreen onBack={handleCloseActiveScreen} onBookAppointment={handleBookAppt} initialFilter={dashboardPeriodFilter} onNavigateToShop={() => { setShopCategory('Arivu in nutrition'); setShopQuery(''); setActiveScreen('Shop'); }} />;
    if (activeScreen === 'GastritisShop') return <ShopScreen type="Arivu in nutrition" defaultSearch="" onBack={() => setActiveScreen('Gastritis')} />;
    if (activeScreen === 'Genetic') return <GeneticLogScreen onBack={handleCloseActiveScreen} onBookAppointment={handleBookAppt} initialFilter={dashboardPeriodFilter} onNavigateToShop={() => { setShopCategory('Antioxidants'); setShopQuery(''); setActiveScreen('Shop'); }} />;
    if (activeScreen === 'GeneticShop') return <ShopScreen type="Antioxidants" defaultSearch="" onBack={() => setActiveScreen('Genetic')} />;
    if (activeScreen === 'WigShop') return <ShopScreen type="Cancer support wig" onBack={handleCloseActiveScreen} />;
    if (activeScreen === 'Shop') return <ShopScreen type={shopCategory} defaultSearch={shopQuery} onBack={handleCloseActiveScreen} onOpenOrders={() => onNavigateToTab?.('Shop Orders')} />;
    return null;
  };

  const activeScreenComponent = renderActiveScreen();
  if (activeScreenComponent) {
    const isShopScreen = activeScreen === 'Shop' || activeScreen === 'AntioxidantsShop' || activeScreen === 'SaferProducts' || activeScreen === 'GastritisShop' || activeScreen === 'GeneticShop' || activeScreen === 'WigShop' || activeScreen === 'EnvironmentalShop';

    const getScreenTitle = (screen: string | null) => {
      switch (screen) {
        case 'Stress': return t('habits.stress');
        case 'Smoking': return t('habits.smoking');
        case 'Substances': return t('habits.substances');
        case 'Intimacy': return t('habits.intimacy');
        case 'Environmental': return t('habits.exposures');
        case 'Sleep': return t('habits.sleep');
        case 'Movement': return t('habits.movement');
        case 'Alcohol': return t('habits.alcohol');
        case 'Fasting': return t('habits.fasting');
        case 'Stillness': return t('habits.stillness');
        case 'Breath': return t('habits.breath');
        case 'Joy': return t('habits.joy');
        case 'Diet': return t('habits.diet', 'Diet');
        case 'Antioxidants': return t('habits.antioxidants');
        case 'CancerScreening': return t('habits.screening');
        case 'IndianCancers': return t('habits.indianCancers');
        case 'Obesity': return t('habits.obesity');
        case 'Dental': return t('habits.dental');
        case 'Gastritis': return t('habits.gastritis');
        case 'Genetic': return t('habits.geneticRisk');
        case 'Kitchen': return t('habits.kitchen');
        default: return '';
      }
    };

    return (
      <div className={`sub-page-safe-wrapper min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col ${isShopScreen ? 'is-shop' : ''}`}>
        {!isShopScreen && (
          <header className="sticky top-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-100 dark:border-slate-800 z-50 px-4 pt-[calc(env(safe-area-inset-top,24px)+12px)] pb-3 w-full flex items-center gap-4 transition-colors duration-300">
            <button
              onClick={handleCloseActiveScreen}
              className="h-10 w-10 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm transition-all cursor-pointer"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <span className="text-[10px] font-bold text-slate-400 tracking-[0.2em] uppercase block">
                {activeScreen === 'IndianCancers' ? t('habits.cancerAwareness', 'Cancer Awareness') : t('habits.trackHabit', 'Track Habit')}
              </span>
              <h2 className="text-xl font-sans font-bold text-slate-800 dark:text-slate-100 leading-none mt-0.5">
                {getScreenTitle(activeScreen)}
              </h2>
            </div>
          </header>
        )}
        {!isShopScreen && (
          <div className="px-4 pt-2 max-w-5xl w-full mx-auto">
            {activeScreen === 'SymptomCheckin' ? (
              <AiBannerQuickNudge
                title={t('symptomCheck.aiBannerTitle', 'AI Symptom Screening Assistant')}
                subtitle={t('symptomCheck.aiBannerSubtitle', 'Ask about the 12 warning symptoms, red flags & specialist recommendations')}
                buttonText={t('symptomCheck.askAi', 'Ask AI')}
                onOpenAiCheckin={() => setShowSymptomAiModal(true)}
              />
            ) : (
              <AiBannerQuickNudge onOpenAiCheckin={() => setShowChatbotModal(true)} />
            )}
          </div>
        )}

        <div className="sub-page-body flex-1">
          <Suspense fallback={
            <div className="p-4 space-y-4 max-w-lg mx-auto w-full animate-pulse">
              <div className="h-24 bg-slate-100 dark:bg-slate-800 rounded-3xl w-full" />
              <div className="h-44 bg-slate-100 dark:bg-slate-800 rounded-2xl w-full" />
            </div>
          }>
            {activeScreenComponent}
          </Suspense>
        </div>

        {/* AI Daily Logging Chatbot Modal */}
        <DailyLoggingChatbotModal
          isOpen={showChatbotModal}
          onClose={() => setShowChatbotModal(false)}
          apiUrl={apiUrl}
          token={token}
          userMode={activeMode as any}
          onRefreshDashboard={() => fetchHabitsAndAppointments()}
        />

        {/* Symptom Screening AI Assistant Modal */}
        <SymptomCheckAIChatModal
          isOpen={showSymptomAiModal}
          onClose={() => setShowSymptomAiModal(false)}
          onBookAppointment={(reason) => handleBookAppt(reason || 'symptom_checkin')}
        />
      </div>
    );
  }

  const handleOpenHabit = (screenName: string) => {
    if (isCancerPatient) {
      if (screenName === 'Fasting') {
        setShowFastingDisclaimer(true);
        setFastingStep(1);
        return;
      }
      if (screenName !== 'Joy') {
        setShowTugOfWar(false);
        return;
      }
    }
    setActiveScreen(screenName);
  };

  // Treatment Mode
  if (activeMode === 'TREATMENT' && !showTugOfWar) {
    return (
      <div className="pb-36 pt-4 px-0 max-w-5xl mx-auto bg-gradient-to-b from-slate-50/90 to-slate-100/80 dark:from-slate-950/90 dark:to-slate-900/80 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-200 transition-colors duration-300">
        {/* <ModeSwitcher /> */}
        <Dashboard onNavigateToTab={onNavigateToTab} onBackToTugOfWar={() => setShowTugOfWar(true)} />
      </div>
    );
  }



  const executeManualAction = (key: string, _params?: any) => {
    const lowerKey = key.toLowerCase();
    if (lowerKey === 'kitchen' || lowerKey === 'check_kitchen') return setActiveScreen('Kitchen');
    if (lowerKey === 'diet' || lowerKey === 'balanced_diet') return setActiveScreen('Diet');
    if (lowerKey === 'environmental_exposures' || lowerKey === 'environment' || lowerKey === 'environmental') return setActiveScreen('Environmental');
    if (lowerKey === 'antioxidants') return setActiveScreen('Antioxidants');
    if (lowerKey === 'genetics' || lowerKey === 'genetic') return setActiveScreen('Genetic');
    if (lowerKey === 'fasting') return setActiveScreen('Fasting');
    if (lowerKey === 'stress') return setActiveScreen('Stress');
    if (lowerKey === 'sleep') return setActiveScreen('Sleep');
    if (lowerKey === 'movement' || lowerKey === 'exercise') return setActiveScreen('Movement');
    if (lowerKey === 'symptom_checkin' || lowerKey === 'symptomcheckin' || lowerKey === 'symptoms') return setActiveScreen('SymptomCheckin');
    if (lowerKey === 'cancer_screening' || lowerKey === 'cancerscreening') return setActiveScreen('CancerScreening');
    if (key === 'Book Appointment' || lowerKey === 'book appointment') return onNavigateToTab('Book Appointment');
    if (key === 'Reports' || lowerKey === 'reports') return onNavigateToTab('Reports');
    if (key === 'Food Log' || lowerKey === 'food log') return onNavigateToTab('Food Log');
    if (key === 'Educational' || lowerKey === 'educational') return onNavigateToTab('Educational');
    if (lowerKey === 'shop_all' || lowerKey === 'recommended_products') {
      setShopCategory('All');
      setShopQuery('');
      return setActiveScreen('Shop');
    }
    if (lowerKey === 'shop_wigs' || lowerKey === 'wigs') {
      setShopCategory('Cancer support wig');
      setShopQuery('');
      return setActiveScreen('Shop');
    }
    if (lowerKey === 'water') {
      setShopCategory('Environment safe products');
      setShopQuery('Water filter');
      return setActiveScreen('Shop');
    }
  };

  const handleActionKey = (key: string, params?: any) => {
    if (!key) return;
    const lowerKey = key.toLowerCase();

    if (params?.search) {
      setShopQuery(params.search);
      if (params.search.toLowerCase() === 'wig') return setActiveScreen('WigShop');
      return setActiveScreen('EnvironmentalShop');
    }

    // Intercept manual habit logging & report upload clicks to show AI Check-in discovery nudge!
    const isManualHabitOrReport = ['fasting', 'stress', 'sleep', 'movement', 'exercise', 'cancer_screening', 'reports'].includes(lowerKey);

    if (isManualHabitOrReport) {
      setPendingManualAction({ key, params });
      setShowAiNudgeModal(true);
      return;
    }

    executeManualAction(key, params);
  };

  return (
    <PullToRefresh onRefresh={() => fetchHabitsAndAppointments(true)}>
      <div className="pb-24 pt-4 px-3.5 sm:px-4 max-w-5xl mx-auto bg-gradient-to-b from-slate-50/90 to-slate-100/80 dark:from-slate-900/90 dark:to-slate-950/80 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-200 transition-colors duration-300">

        {/* Feature Discovery & Ask Mito Modals */}
        <AskMitoDrawer
          isOpen={showAskMito}
          onClose={() => setShowAskMito(false)}
          onNavigateToTab={onNavigateToTab}
        />

        {/* Top Greeting & Action Bar */}
        <div className="mb-4">
          <div className="flex items-center justify-between gap-2.5">
            <div className="min-w-0 flex-1">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
                {new Date().toLocaleDateString(activeLocale, { weekday: 'long', day: 'numeric', month: 'short' })}
              </span>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight leading-tight mt-0.5 truncate">
                {(() => {
                  const h = new Date().getHours();
                  if (h >= 5 && h < 12) return t('dashboard.goodMorning', 'Good Morning');
                  if (h >= 12 && h < 18) return t('dashboard.goodAfternoon', 'Good Afternoon');
                  return t('dashboard.goodEvening', 'Good Evening');
                })()},{' '}
                <span className="text-primary dark:text-blue-400">
                  {user?.name?.split(' ')[0] || 'Friend'}
                </span>
              </h2>
            </div>
            {!['AGEING', 'PCOD', 'DIABETES', 'HYPERTENSION', 'PARKINSON', 'CARDIAC'].includes(activeMode) && (
              <div className="shrink-0">
                <HabitStreakBadge habits={habits} />
              </div>
            )}
          </div>
        </div>

        <ModeSwitcher />

        {/* SPECIALIZED MULTI-CONDITION HEALTH MODULES (Ageing, PCOD, Diabetes, Hypertension, Parkinson's, Cardiac) */}
        <Suspense fallback={<div className="h-40 bg-slate-100 dark:bg-slate-800 rounded-3xl animate-pulse mb-6" />}>
          {activeMode === 'AGEING' && (
            <div className="mb-6">
              <AgeingModule />
            </div>
          )}
          {activeMode === 'PCOD' && (
            <div className="mb-6">
              <PCODModule />
            </div>
          )}
          {activeMode === 'DIABETES' && (
            <div className="mb-6">
              <DiabetesModule />
            </div>
          )}
          {activeMode === 'HYPERTENSION' && (
            <div className="mb-6">
              <HypertensionModule />
            </div>
          )}
          {activeMode === 'PARKINSON' && (
            <div className="mb-6">
              <ParkinsonModule />
            </div>
          )}
          {activeMode === 'CARDIAC' && (
            <div className="mb-6">
              <CardiacModule />
            </div>
          )}
        </Suspense>

        {/* RENDER CANCER PREVENTION/RECURRENCE DASHBOARD ONLY WHEN IN CANCER MODES */}
        {!['AGEING', 'PCOD', 'DIABETES', 'HYPERTENSION', 'PARKINSON', 'CARDIAC'].includes(activeMode) && (
          <>
            {/* SECONDARY DASHBOARD SECTION: Continue Where You Left Off (Hidden for future implementation) */}
            {/* 
      <ContinueWhereLeftOff
        activeMode={activeMode as any}
        habits={habits}
        upcomingAppt={upcomingAppt}
        hasCGMData={false}
        onContinue={(actionKey) => handleActionKey(actionKey)}
      />
      */}

            {/* TERTIARY DASHBOARD SECTION: Mito Progress Score (Hidden for future implementation) */}
            {/* 
      <MitoProgressCard
        activeMode={activeMode as any}
        habits={habits}
        hasCGMData={false}
        upcomingAppt={upcomingAppt}
        onTakeImprovementAction={(actionKey) => handleActionKey(actionKey)}
      />
      */}

            {/* Continuous Health Monitoring Danger recommendation */}
            {showRecommendation && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 mb-6 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4 animate-bounce">
                <div className="flex-1">
                  <h4 className="font-bold text-amber-800 text-sm">{t('dash.actionRecommended', 'Action Recommended')}</h4>
                  <p className="text-xs text-amber-700 mt-1">
                    Based on your recent health records for {recommendationReason}, we recommend consulting a doctor. Would you like to book an appointment?
                  </p>
                </div>
                <button
                  onClick={() => onNavigateToTab('Book Appointment')}
                  className="bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs px-4 py-2 rounded-xl transition-all shadow-sm shrink-0"
                >
                  Book Appointment
                </button>
              </div>
            )}

            {/* Upcoming Confirmed Appointment Alert Banner */}
            {upcomingAppt && !isApptDismissed && (
              <div className="bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/40 rounded-2xl p-4 mb-6 shadow-[0_4px_20px_rgba(16,185,129,0.05)] flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 bg-emerald-500/10 rounded-xl text-emerald-600 shrink-0 mt-0.5">
                    <Calendar className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-emerald-800 dark:text-emerald-300 text-xs">{t('dash.upcomingApptScheduled', 'Upcoming Consultation Scheduled')}</h4>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                      {t('dash.appointmentWith', 'Appointment with')} <strong>Dr. {upcomingAppt.doctorId?.name || t('common.specialist', 'Specialist')}</strong> {t('appointmentScheduledOn')} <strong>{upcomingAppt.date}</strong> {t('appointmentAtTime')} <strong>{upcomingAppt.time}</strong>.
                    </p>
                    {upcomingAppt.meetingLink && (
                      <a
                        href={upcomingAppt.meetingLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block mt-2 text-[10px] font-bold text-white bg-emerald-600 hover:bg-emerald-700 px-3.5 py-1.5 rounded-lg shadow-sm transition-all"
                      >
                        {upcomingAppt.meetingLink.includes('calendar.app.google') || upcomingAppt.meetingLink.includes('calendar.google.com')
                          ? t('dash.openGoogleCalendar', 'Open Google Calendar Invite')
                          : t('dash.joinGoogleMeet', 'Join Google Meet')}
                      </a>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => {
                    localStorage.setItem(`dismissed_appt_${upcomingAppt._id}`, 'true');
                    setIsApptDismissed(true);
                  }}
                  className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-slate-650 dark:hover:text-slate-350 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-all shrink-0"
                  title={t('dismissAlertTitle')}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {!isCancerPatient && (
              <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800 rounded-3xl p-4 sm:p-5 mb-5 shadow-[0_8px_30px_rgba(0,0,0,0.04)] dark:shadow-none transition-all duration-300">
                {/* Header: Title & Identity (Top), Mode & Filter Toolbar (Responsive) */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 mb-3.5 pb-2.5 border-b border-slate-100 dark:border-slate-800/80">
                  {/* Brand / Section Identity */}
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-rose-500 via-indigo-600 to-emerald-500 text-white flex items-center justify-center shadow-md shadow-indigo-500/25 shrink-0" title={t('healthDefenseTitle')}>
                      <ShieldPlus className="w-5 h-5 stroke-[2.2]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100 tracking-tight whitespace-nowrap">
                          {t('dashboard.cellularBalance', 'Cellular Balance')}
                        </h3>
                        {streak > 0 && timePeriod === 'today' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
                            <Flame className="w-2.5 h-2.5 text-amber-500 fill-amber-500" />
                            {streak}d
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] sm:text-[11px] text-slate-400 dark:text-slate-500 font-medium truncate">
                        {t('dashboard.lifestyleVsDefense', 'Lifestyle Stress vs Restorative Defense')}
                      </p>
                    </div>
                  </div>

                  {/* Right / Controls Toolbar: Mode Toggle + Timeframe Dropdown + Report Button */}
                  <div className="flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2 w-full sm:w-auto relative">
                    {/* View Mode Toggle: Trend Graph vs State Gauge */}
                    <div className="flex items-center bg-slate-100/90 dark:bg-slate-800 p-0.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60 shrink-0">
                      <button
                        type="button"
                        onClick={() => setBalanceViewMode('summary')}
                        className={`px-2.5 py-1 rounded-lg text-[10.5px] sm:text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${balanceViewMode === 'summary'
                          ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                          : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
                          }`}
                        title="View balance gauge summary"
                      >
                        <Scale className="w-3.5 h-3.5" />
                        <span>{t('dashboard.gauge', 'Gauge')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setBalanceViewMode('graph')}
                        className={`px-2.5 py-1 rounded-lg text-[10.5px] sm:text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${balanceViewMode === 'graph'
                          ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                          : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
                          }`}
                        title="View day-by-day trend graph"
                      >
                        <LineChart className="w-3.5 h-3.5" />
                        <span>{t('dashboard.trend', 'Trend')}</span>
                      </button>
                    </div>

                    {/* Actions Right: Date Filter + Report */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      {/* Date Filter Dropdown */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setShowPeriodFilter(!showPeriodFilter)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-xl border transition-all cursor-pointer shadow-xs active:scale-95 ${showPeriodFilter
                            ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800'
                            : 'text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 bg-slate-100/90 dark:bg-slate-800 hover:bg-slate-200/70 dark:hover:bg-slate-700/70 border-slate-200/60 dark:border-slate-700/60'
                            }`}
                          title={t('selectTimeframeTitle')}
                        >
                          <Filter className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                          <span className="font-extrabold text-[10.5px] sm:text-xs">
                            {timePeriod === 'today' ? t('dashboard.today', 'Today') : timePeriod === 'weekly' ? '7D' : timePeriod === 'monthly' ? '30D' : '1Y'}
                          </span>
                          <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform duration-200 ${showPeriodFilter ? 'rotate-180' : ''}`} />
                        </button>

                        {/* Dropdown Menu */}
                        {showPeriodFilter && (
                          <>
                            <div
                              className="fixed inset-0 z-40"
                              onClick={() => setShowPeriodFilter(false)}
                            />
                            <div className="absolute right-0 top-full mt-1.5 w-44 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200/80 dark:border-slate-800 p-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                              <div className="px-2.5 py-1 text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800/80 mb-1">
                                {t('common.filter', 'Filter Time Range')}
                              </div>
                              {[
                                { id: 'today', label: t('dashboard.today', 'Today'), desc: 'Live daily balance' },
                                { id: 'weekly', label: t('reports.last7Days', '7 Days'), desc: 'Weekly trend analysis' },
                                { id: 'monthly', label: t('reports.last30Days', '30 Days'), desc: 'Monthly cellular health' },
                                { id: 'yearly', label: t('reports.allTime', '1 Year'), desc: 'Annual cellular history' },
                              ].map((item) => {
                                const active = timePeriod === item.id;
                                return (
                                  <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => {
                                      const p = item.id as any;
                                      setTimePeriod(p);
                                      setShowPeriodFilter(false);
                                    }}
                                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-left transition-all cursor-pointer ${active
                                      ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-bold'
                                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium'
                                      }`}
                                  >
                                    <div>
                                      <div className="text-xs">{item.label}</div>
                                      <div className="text-[9px] text-slate-400 dark:text-slate-500">{item.desc}</div>
                                    </div>
                                    {active && <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400 shrink-0" />}
                                  </button>
                                );
                              })}
                            </div>
                          </>
                        )}
                      </div>

                      {/* Download / Report Button */}
                      <button
                        type="button"
                        disabled={isDownloadingReport}
                        onClick={downloadDocumentedReport}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 bg-slate-100/90 dark:bg-slate-800 hover:bg-slate-200/70 dark:hover:bg-slate-700/70 rounded-xl border border-slate-200/60 dark:border-slate-700/60 transition-all cursor-pointer shadow-xs active:scale-95 disabled:opacity-50"
                        title={t('downloadDocumentedReportTitle')}
                      >
                        {isDownloadingReport ? (
                          <Loader2 className="w-3.5 h-3.5 text-indigo-500 animate-spin shrink-0" />
                        ) : (
                          <DownloadCloud className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                        )}
                        <span>{isDownloadingReport ? t('dashboard.preparing', 'Preparing...') : t('dashboard.reportButton', 'Report')}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Main Section: Trend Graph View OR Circular Ring Gauge View */}
                {balanceViewMode === 'graph' ? (
                  /* === TREND GRAPH VIEW === */
                  <div className="space-y-3.5">
                    {/* Three Redesigned Summary Cards: Repair habits, Stress indicators, Overall balance */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                      {/* 1. REPAIR HABITS CARD */}
                      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-500/10 via-emerald-500/5 to-transparent dark:from-emerald-950/40 dark:via-emerald-900/20 dark:to-transparent border border-emerald-500/25 dark:border-emerald-500/30 p-3.5 shadow-sm transition-all hover:border-emerald-500/40 hover:shadow-md">
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5 text-xs font-black text-emerald-800 dark:text-emerald-300">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.8)] shrink-0" />
                            <span className="whitespace-nowrap">{t('dashboard.repairHabits', 'Repair Habits')}</span>
                            <div className="group relative inline-flex items-center cursor-help">
                              <Info className="w-3 h-3 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-300 transition-colors shrink-0" />
                              <div className="absolute left-0 bottom-full mb-1.5 hidden group-hover:block z-50 w-52 p-2 bg-slate-900/95 dark:bg-slate-800/95 backdrop-blur text-white text-[10px] rounded-xl shadow-xl border border-slate-700 leading-relaxed pointer-events-none">
                                {t('dashboard.repairHabitsDesc', 'Restorative lifestyle habits supporting cellular repair (fasting, stillness, movement, sleep).')}
                              </div>
                            </div>
                          </div>
                          {/* Status badge */}
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-black bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 shrink-0">
                            {timePeriod === 'today' ? (
                              repairCount >= 7 ? 'Optimal' : repairCount > 0 ? 'Active' : 'Needs attention'
                            ) : (
                              cellularTrendData.repairDiffPct > 0 ? (
                                <>
                                  <TrendingUp className="w-2.5 h-2.5 mr-0.5" />
                                  <span>+{cellularTrendData.repairDiffPct}%</span>
                                </>
                              ) : cellularTrendData.repairDiffPct < 0 ? (
                                <>
                                  <TrendingDown className="w-2.5 h-2.5 mr-0.5" />
                                  <span>{cellularTrendData.repairDiffPct}%</span>
                                </>
                              ) : (
                                <span>Consistent</span>
                              )
                            )}
                          </span>
                        </div>
                        <div className="flex items-baseline gap-1.5 mt-2">
                          <span className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                            {timePeriod === 'today' ? repairCount : Math.round(Number(cellularTrendData.avgRepair))}
                          </span>
                          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                            {timePeriod === 'today' ? 'habits logged' : 'habits / day avg'}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[10px] font-medium text-slate-500 dark:text-slate-400">
                          <span className="truncate">
                            {timePeriod === 'today' ? 'Restorative habits logged today' : `Period avg: ${cellularTrendData.avgRepair} habits/day`}
                          </span>
                        </div>
                      </div>

                      {/* 2. STRESS INDICATORS CARD */}
                      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-rose-500/10 via-rose-500/5 to-transparent dark:from-rose-950/40 dark:via-rose-900/20 dark:to-transparent border border-rose-500/25 dark:border-rose-500/30 p-3.5 shadow-sm transition-all hover:border-rose-500/40 hover:shadow-md">
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5 text-xs font-black text-rose-800 dark:text-rose-300">
                            <span className="w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_6px_rgba(244,63,94,0.8)] shrink-0" />
                            <span className="whitespace-nowrap">{t('dashboard.stressIndicators', 'Stress Indicators')}</span>
                            <div className="group relative inline-flex items-center cursor-help">
                              <Info className="w-3 h-3 text-slate-400 hover:text-rose-600 dark:hover:text-rose-300 transition-colors shrink-0" />
                              <div className="absolute left-0 bottom-full mb-1.5 hidden group-hover:block z-50 w-52 p-2 bg-slate-900/95 dark:bg-slate-800/95 backdrop-blur text-white text-[10px] rounded-xl shadow-xl border border-slate-700 leading-relaxed pointer-events-none">
                                {t('dashboard.stressIndicatorsDesc', 'Oxidative damage load, poor sleep, dietary spikes, or environmental exposures.')}
                              </div>
                            </div>
                          </div>
                          {/* Status badge */}
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-black border shrink-0 ${(timePeriod === 'today' && damageCount > (repairCount || 3)) || (timePeriod !== 'today' && cellularTrendData.damageDiffPct > 0)
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/25'
                            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                            }`}>
                            {timePeriod === 'today' ? (
                              damageCount === 0 ? 'Low stress' : damageCount <= (repairCount || 3) ? 'Controlled' : 'Needs attention'
                            ) : (
                              cellularTrendData.damageDiffPct < 0 ? (
                                <>
                                  <TrendingDown className="w-2.5 h-2.5 mr-0.5" />
                                  <span>{cellularTrendData.damageDiffPct}%</span>
                                </>
                              ) : cellularTrendData.damageDiffPct > 0 ? (
                                <>
                                  <TrendingUp className="w-2.5 h-2.5 mr-0.5" />
                                  <span>+{cellularTrendData.damageDiffPct}%</span>
                                </>
                              ) : (
                                <span>Stable</span>
                              )
                            )}
                          </span>
                        </div>
                        <div className="flex items-baseline gap-1.5 mt-2">
                          <span className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                            {timePeriod === 'today' ? damageCount : Math.round(Number(cellularTrendData.avgDamage))}
                          </span>
                          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                            {timePeriod === 'today' ? 'indicators logged' : 'indicators / day avg'}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[10px] font-medium text-slate-500 dark:text-slate-400">
                          <span className="truncate">
                            {timePeriod === 'today' ? 'Active lifestyle stress triggers' : `Period avg: ${cellularTrendData.avgDamage} indicators/day`}
                          </span>
                        </div>
                      </div>

                      {/* 3. OVERALL BALANCE CARD */}
                      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-500/10 via-purple-500/5 to-transparent dark:from-indigo-950/40 dark:via-indigo-900/20 dark:to-transparent border border-indigo-500/25 dark:border-indigo-500/30 p-3.5 shadow-sm transition-all hover:border-indigo-500/40 hover:shadow-md">
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5 text-xs font-black text-indigo-800 dark:text-indigo-300">
                            <Scale className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                            <span className="whitespace-nowrap">{t('dashboard.overallBalance', 'Overall Balance')}</span>
                            <div className="group relative inline-flex items-center cursor-help">
                              <Info className="w-3 h-3 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors shrink-0" />
                              <div className="absolute right-0 sm:left-0 bottom-full mb-1.5 hidden group-hover:block z-50 w-52 p-2 bg-slate-900/95 dark:bg-slate-800/95 backdrop-blur text-white text-[10px] rounded-xl shadow-xl border border-slate-700 leading-relaxed pointer-events-none">
                                {t('dashboard.overallBalanceDesc', 'Net margin between repair habits and stress. Positive score indicates cellular healing dominance.')}
                              </div>
                            </div>
                          </div>
                          {/* Status label clearly stated */}
                          {(() => {
                            const netVal = timePeriod === 'today' ? (repairCount - damageCount) : parseFloat(cellularTrendData.avgNet);
                            const isGood = netVal > 0;
                            const isEquil = netVal === 0;
                            return (
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-black border shrink-0 ${isGood
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                                : isEquil
                                  ? 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/25'
                                  : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/25'
                                }`}>
                                {isGood ? 'Repair Ahead' : isEquil ? 'Balanced' : 'Needs attention'}
                              </span>
                            );
                          })()}
                        </div>
                        <div className="flex items-baseline gap-1.5 mt-2">
                          {(() => {
                            const netVal = timePeriod === 'today' ? (repairCount - damageCount) : Math.round(Number(cellularTrendData.avgNet));
                            const isPositive = netVal >= 0;
                            return (
                              <>
                                <span className={`text-3xl font-black tracking-tight ${isPositive ? 'text-indigo-600 dark:text-indigo-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                  {isPositive ? `+${netVal}` : netVal}
                                </span>
                                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                  {timePeriod === 'today' ? 'net margin' : 'net margin / day'}
                                </span>
                              </>
                            );
                          })()}
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[10px] font-medium text-slate-500 dark:text-slate-400">
                          <span className="truncate">
                            {timePeriod === 'today'
                              ? (repairCount >= damageCount ? 'Restorative defense ahead of stress' : 'Lifestyle stress outpaces repair')
                              : `Period net: ${parseFloat(cellularTrendData.avgNet) >= 0 ? `+${cellularTrendData.avgNet}` : cellularTrendData.avgNet} net/day`}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Trend Graph or Empty State */}
                    {cellularTrendData.chartData.length === 0 ? (
                      <div className="flex flex-col items-center justify-center p-8 text-center bg-slate-50/60 dark:bg-slate-800/30 rounded-2xl border border-dashed border-slate-200/80 dark:border-slate-800">
                        <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 flex items-center justify-center mb-2 text-indigo-500">
                          <Activity className="w-5 h-5" />
                        </div>
                        <h4 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200">
                          No trend data available for today yet
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                          Log your daily restorative habits and stress check-ins to track your cellular balance progression throughout the day.
                        </p>
                        <button
                          type="button"
                          onClick={() => setShowChatbotModal(true)}
                          className="mt-3.5 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-all cursor-pointer active:scale-95"
                        >
                          <ClipboardCheck className="w-3.5 h-3.5" />
                          <span>Start Daily Check-in</span>
                        </button>
                      </div>
                    ) : (
                      <div className="w-full bg-gradient-to-b from-slate-50/70 via-white to-slate-50/40 dark:from-slate-900/60 dark:via-slate-900/40 dark:to-slate-900/70 rounded-3xl p-3.5 sm:p-4 border border-slate-200/90 dark:border-slate-800 shadow-sm relative overflow-hidden">
                        {/* Mini Header Inside Chart Canvas */}
                        <div className="flex items-center justify-between pb-2 mb-2 px-1 text-xs border-b border-slate-100 dark:border-slate-800/80 flex-wrap gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[10.5px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              {timePeriod === 'today'
                                ? "Today's Check-ins"
                                : timePeriod === 'weekly'
                                  ? '7-Day Rhythm'
                                  : timePeriod === 'monthly'
                                    ? '30-Day Trajectory'
                                    : 'Annual Overview'}
                            </span>
                            {timePeriod === 'weekly' && cellularTrendData.chartData.length >= 2 && (
                              <span className="text-[9px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-1.5 py-0.5 rounded-full border border-indigo-200/60 dark:border-indigo-800/60 whitespace-nowrap">
                                {cellularTrendData.chartData[0]?.label} – {cellularTrendData.chartData[cellularTrendData.chartData.length - 1]?.label}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 sm:gap-2 text-[10px] font-bold shrink-0">
                            {/* Universal Toggle between Capsules, Bars, and Line for ALL time periods */}
                            <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 border border-slate-300/70 dark:border-slate-700">
                              <button
                                type="button"
                                onClick={() => setChartDisplayMode('capsules')}
                                className={`px-2 py-0.5 rounded-md text-[9.5px] whitespace-nowrap transition-all cursor-pointer ${chartDisplayMode === 'capsules'
                                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-2xs font-black'
                                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
                                  }`}
                              >
                                Capsules
                              </button>
                              <button
                                type="button"
                                onClick={() => setChartDisplayMode('bars')}
                                className={`px-2 py-0.5 rounded-md text-[9.5px] whitespace-nowrap transition-all cursor-pointer ${chartDisplayMode === 'bars'
                                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-2xs font-black'
                                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
                                  }`}
                              >
                                Bars
                              </button>
                              <button
                                type="button"
                                onClick={() => setChartDisplayMode('line')}
                                className={`px-2 py-0.5 rounded-md text-[9.5px] whitespace-nowrap transition-all cursor-pointer ${chartDisplayMode === 'line'
                                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-2xs font-black'
                                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
                                  }`}
                              >
                                Line
                              </button>
                            </div>

                            {/* Full View Button - Crisp, Clean, Single-line, Never wraps! */}
                            <button
                              type="button"
                              onClick={() => setShowChartFullViewModal(true)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[9.5px] font-black text-indigo-600 dark:text-indigo-400 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 border border-indigo-200/80 dark:border-indigo-800/80 active:scale-95 transition-all cursor-pointer shrink-0 whitespace-nowrap shadow-2xs"
                              title="Open Full View Chart Modal"
                            >
                              <Maximize2 className="w-3 h-3 shrink-0" />
                              <span className="whitespace-nowrap">Full View</span>
                            </button>
                          </div>
                        </div>

                        {chartDisplayMode === 'capsules' ? (
                          /* === MODERN ACTIVITY CAPSULES / PILLARS FOR ALL PERIODS === */
                          <div className="w-full pt-2 pb-1">
                            {timePeriod === 'today' ? (
                              /* 1. TODAY: Intraday Activity Capsule Pillars */
                              cellularTrendData.chartData.length === 0 ? (
                                <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                                  No check-ins recorded yet today. Complete daily check-in to track cellular balance.
                                </div>
                              ) : (
                                <div className="w-full flex items-center justify-center gap-3 sm:gap-6 py-2 flex-wrap">
                                  {cellularTrendData.chartData.map((checkin, idx) => {
                                    const isSelected = selectedChartDayIndex === idx || (selectedChartDayIndex === null && idx === cellularTrendData.chartData.length - 1);
                                    const repairVal = checkin.repair || 0;
                                    const damageVal = checkin.damage || 0;
                                    const netVal = checkin.net ?? (repairVal - damageVal);
                                    const todayMax = Math.max(
                                      2,
                                      ...cellularTrendData.chartData.map(c => Math.max(c.repair || 0, c.damage || 0))
                                    );
                                    const damageHeightPct = damageVal > 0
                                      ? Math.min(100, Math.max(26, Math.round((damageVal / todayMax) * 100)))
                                      : 0;
                                    const repairHeightPct = repairVal > 0
                                      ? Math.min(100, Math.max(26, Math.round((repairVal / todayMax) * 100)))
                                      : 0;

                                    return (
                                      <button
                                        key={checkin.dateStr || idx}
                                        type="button"
                                        onClick={() => setSelectedChartDayIndex(idx)}
                                        className={`group relative min-w-[95px] sm:min-w-[125px] max-w-[160px] flex-1 flex flex-col items-center justify-between rounded-2xl p-2.5 sm:p-3 transition-all cursor-pointer select-none ${isSelected
                                            ? 'bg-indigo-50/90 dark:bg-indigo-950/50 ring-2 ring-indigo-500 shadow-md -translate-y-1'
                                            : 'bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-white dark:hover:bg-slate-800/80'
                                          }`}
                                      >
                                        {/* Top: Check-in badge and time */}
                                        <div className="flex flex-col items-center">
                                          <span className={`text-[10px] sm:text-[11px] font-black uppercase tracking-wider ${isSelected ? 'text-indigo-600 dark:text-indigo-400 font-black' : 'text-slate-500 dark:text-slate-400'
                                            }`}>
                                            Check-in #{idx + 1}
                                          </span>
                                          <span className={`text-xs sm:text-sm font-black mt-0.5 ${isSelected ? 'text-indigo-700 dark:text-indigo-300' : 'text-slate-800 dark:text-slate-200'
                                            }`}>
                                            {checkin.label}
                                          </span>
                                        </div>

                                        {/* Middle: Modern Capsule Pillar Tube */}
                                        <div className="w-full h-28 sm:h-32 my-2 flex items-end justify-center relative">
                                          <div className="w-full max-w-[44px] sm:max-w-[52px] h-full rounded-2xl bg-slate-100 dark:bg-slate-800/80 p-1 flex items-end justify-center gap-1 relative overflow-hidden shadow-inner border border-slate-200/60 dark:border-slate-700/60">
                                            {repairVal > 0 && (forcesView === 'all' || forcesView === 'repair') && (
                                              <div
                                                style={{ height: `${repairHeightPct}%` }}
                                                className={`${damageVal > 0 && forcesView === 'all' ? 'w-1/2' : 'w-full'} rounded-xl bg-gradient-to-t from-emerald-600 to-emerald-400 shadow-[0_2px_8px_rgba(16,185,129,0.4)] flex flex-col items-center justify-start pt-1 transition-all duration-300`}
                                              >
                                                <span className="text-[9px] font-black text-white leading-none">
                                                  {repairVal}
                                                </span>
                                              </div>
                                            )}
                                            {damageVal > 0 && (forcesView === 'all' || forcesView === 'damage') && (
                                              <div
                                                style={{ height: `${damageHeightPct}%` }}
                                                className={`${repairVal > 0 && forcesView === 'all' ? 'w-1/2' : 'w-full'} rounded-xl bg-gradient-to-t from-rose-600 to-rose-400 shadow-[0_2px_8px_rgba(244,63,94,0.4)] flex flex-col items-center justify-start pt-1 transition-all duration-300`}
                                              >
                                                <span className="text-[9px] font-black text-white leading-none">
                                                  {damageVal}
                                                </span>
                                              </div>
                                            )}
                                            {repairVal === 0 && damageVal === 0 && (
                                              <div className="w-full h-2.5 rounded-full bg-slate-300 dark:bg-slate-600 self-center" />
                                            )}
                                          </div>
                                        </div>

                                        {/* Bottom: Net Balance Pill */}
                                        <div className="w-full flex justify-center">
                                          <span className={`px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-black tracking-tight leading-none ${netVal > 0
                                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25'
                                              : netVal < 0
                                                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/25'
                                                : 'bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-300/60 dark:border-slate-600'
                                            }`}>
                                            {netVal > 0 ? `+${netVal} Net Repair` : netVal < 0 ? `${netVal} Net Stress` : '0 Balanced'}
                                          </span>
                                        </div>
                                      </button>
                                    );
                                  })}

                                  {/* Next Check-in Slot Pill */}
                                  <button
                                    type="button"
                                    onClick={() => setShowChatbotModal(true)}
                                    className="group min-w-[95px] sm:min-w-[125px] max-w-[160px] flex-1 flex flex-col items-center justify-between rounded-2xl p-2.5 sm:p-3 border-2 border-dashed border-slate-200 dark:border-slate-700/80 hover:border-indigo-400 dark:hover:border-indigo-600 transition-all cursor-pointer bg-slate-50/30 dark:bg-slate-900/20"
                                  >
                                    <div className="flex flex-col items-center">
                                      <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                                        Next
                                      </span>
                                      <span className="text-xs sm:text-sm font-bold text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 mt-0.5">
                                        Check-in
                                      </span>
                                    </div>

                                    <div className="w-full h-28 sm:h-32 my-2 flex items-center justify-center">
                                      <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 flex items-center justify-center text-indigo-500 group-hover:scale-110 transition-transform">
                                        <ClipboardCheck className="w-5 h-5" />
                                      </div>
                                    </div>

                                    <span className="text-[9px] sm:text-[10px] font-black text-indigo-600 dark:text-indigo-400 group-hover:underline">
                                      + Log Habits
                                    </span>
                                  </button>
                                </div>
                              )
                            ) : timePeriod === 'weekly' ? (
                              /* 2. WEEKLY: 7-Day Responsive Day Activity Pillars */
                              <div className="grid grid-cols-7 gap-1 sm:gap-2">
                                {cellularTrendData.chartData.map((dayItem, idx) => {
                                  const isSelected = selectedChartDayIndex === idx || (selectedChartDayIndex === null && activeSelectedDay?.dateStr === dayItem.dateStr);
                                  const isToday = new Date(dayItem.dateStr).toDateString() === new Date().toDateString();
                                  const [weekday, dayNum] = (dayItem.label || '').split(' ');
                                  const isLogged = dayItem.isLogged;
                                  const repairVal = dayItem.repair || 0;
                                  const damageVal = dayItem.damage || 0;
                                  const netVal = (dayItem.net ?? 0);

                                  const weeklyMax = Math.max(
                                    2,
                                    ...cellularTrendData.chartData.map(c => Math.max(c.repair || 0, c.damage || 0))
                                  );

                                  const damageHeightPct = isLogged && damageVal > 0
                                    ? Math.min(100, Math.max(26, Math.round((damageVal / weeklyMax) * 100)))
                                    : 0;
                                  const repairHeightPct = isLogged && repairVal > 0
                                    ? Math.min(100, Math.max(26, Math.round((repairVal / weeklyMax) * 100)))
                                    : 0;

                                  return (
                                    <button
                                      key={dayItem.dateStr || idx}
                                      type="button"
                                      onClick={() => setSelectedChartDayIndex(idx)}
                                      className={`group relative flex flex-col items-center justify-between rounded-2xl p-1 sm:p-2 transition-all cursor-pointer select-none ${isSelected
                                          ? 'bg-indigo-50/90 dark:bg-indigo-950/50 ring-2 ring-indigo-500 shadow-md -translate-y-1'
                                          : 'bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-white dark:hover:bg-slate-800/80'
                                        }`}
                                    >
                                      <div className="flex flex-col items-center">
                                        <span className={`text-[10px] sm:text-[11px] font-black uppercase tracking-wider ${isSelected
                                            ? 'text-indigo-600 dark:text-indigo-400 font-black'
                                            : isLogged
                                              ? 'text-slate-700 dark:text-slate-300'
                                              : 'text-slate-400 dark:text-slate-500'
                                          }`}>
                                          {weekday}
                                        </span>
                                        <span className={`text-xs sm:text-sm font-black mt-0.5 ${isSelected
                                            ? 'text-indigo-700 dark:text-indigo-300'
                                            : isLogged
                                              ? 'text-slate-900 dark:text-white'
                                              : 'text-slate-400 dark:text-slate-500'
                                          }`}>
                                          {dayNum}
                                        </span>
                                        {isToday ? (
                                          <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-0.5 animate-pulse shadow-[0_0_4px_rgba(99,102,241,0.8)]" />
                                        ) : (
                                          <span className="w-1.5 h-1.5 mt-0.5" />
                                        )}
                                      </div>

                                      <div className="w-full h-28 sm:h-32 my-1.5 flex items-end justify-center relative">
                                        {isLogged ? (
                                          <div className="w-full max-w-[32px] sm:max-w-[38px] h-full rounded-2xl bg-slate-100 dark:bg-slate-800/80 p-1 flex items-end justify-center gap-1 relative overflow-hidden shadow-inner border border-slate-200/60 dark:border-slate-700/60">
                                            {repairVal > 0 && (forcesView === 'all' || forcesView === 'repair') && (
                                              <div
                                                style={{ height: `${repairHeightPct}%` }}
                                                className={`${damageVal > 0 && forcesView === 'all' ? 'w-1/2' : 'w-full'} rounded-xl bg-gradient-to-t from-emerald-600 to-emerald-400 shadow-[0_2px_8px_rgba(16,185,129,0.4)] flex flex-col items-center justify-start pt-1 transition-all duration-300`}
                                              >
                                                <span className="text-[9px] font-black text-white leading-none">
                                                  {repairVal}
                                                </span>
                                              </div>
                                            )}
                                            {damageVal > 0 && (forcesView === 'all' || forcesView === 'damage') && (
                                              <div
                                                style={{ height: `${damageHeightPct}%` }}
                                                className={`${repairVal > 0 && forcesView === 'all' ? 'w-1/2' : 'w-full'} rounded-xl bg-gradient-to-t from-rose-600 to-rose-400 shadow-[0_2px_8px_rgba(244,63,94,0.4)] flex flex-col items-center justify-start pt-1 transition-all duration-300`}
                                              >
                                                <span className="text-[9px] font-black text-white leading-none">
                                                  {damageVal}
                                                </span>
                                              </div>
                                            )}
                                            {repairVal === 0 && damageVal === 0 && (
                                              <div className="w-full h-2.5 rounded-full bg-slate-300 dark:bg-slate-600 self-center" />
                                            )}
                                          </div>
                                        ) : (
                                          <div className="w-full max-w-[32px] sm:max-w-[38px] h-full rounded-2xl border border-dashed border-slate-200 dark:border-slate-700/70 bg-slate-50/50 dark:bg-slate-800/20 flex flex-col items-center justify-center gap-1 group-hover:border-indigo-300 dark:group-hover:border-indigo-600 transition-colors">
                                            <span className="text-slate-300 dark:text-slate-600 font-black text-xs select-none leading-none">
                                              —
                                            </span>
                                            <span className="text-[7.5px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-tighter leading-none">
                                              Rest
                                            </span>
                                          </div>
                                        )}
                                      </div>

                                      <div className="w-full flex justify-center">
                                        {isLogged ? (
                                          <span className={`px-1.5 py-0.5 rounded-md text-[9px] font-black tracking-tight leading-none ${netVal > 0
                                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25'
                                              : netVal < 0
                                                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/25'
                                                : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                                            }`}>
                                            {netVal > 0 ? `+${netVal}` : netVal}
                                          </span>
                                        ) : (
                                          <span className="text-[10px] font-bold text-slate-300 dark:text-slate-600 leading-none">
                                            •
                                          </span>
                                        )}
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            ) : timePeriod === 'monthly' ? (
                              /* 3. MONTHLY: 30-Day Activity Capsule Strip */
                              <div ref={capsulesScrollRef} className="flex gap-1.5 overflow-x-auto pb-2 scrollbar-thin">
                                {cellularTrendData.chartData.map((dayItem, idx) => {
                                  const isSelected = selectedChartDayIndex === idx || (selectedChartDayIndex === null && activeSelectedDay?.dateStr === dayItem.dateStr);
                                  const isToday = new Date(dayItem.dateStr).toDateString() === new Date().toDateString();
                                  const labelParts = (dayItem.label || '').split(' ');
                                  const monthPrefix = labelParts[0] || '';
                                  const dayNum = labelParts[1] || '';
                                  const isLogged = dayItem.isLogged;
                                  const repairVal = dayItem.repair || 0;
                                  const damageVal = dayItem.damage || 0;
                                  const netVal = (dayItem.net ?? 0);

                                  const monthlyMax = Math.max(
                                    2,
                                    ...cellularTrendData.chartData.map(c => Math.max(c.repair || 0, c.damage || 0))
                                  );

                                  const damageHeightPct = isLogged && damageVal > 0
                                    ? Math.min(100, Math.max(26, Math.round((damageVal / monthlyMax) * 100)))
                                    : 0;
                                  const repairHeightPct = isLogged && repairVal > 0
                                    ? Math.min(100, Math.max(26, Math.round((repairVal / monthlyMax) * 100)))
                                    : 0;

                                  return (
                                    <button
                                      key={dayItem.dateStr || idx}
                                      type="button"
                                      onClick={() => setSelectedChartDayIndex(idx)}
                                      className={`min-w-[46px] flex flex-col items-center justify-between rounded-2xl p-1.5 transition-all cursor-pointer shrink-0 ${isSelected
                                          ? 'bg-indigo-50/90 dark:bg-indigo-950/50 ring-2 ring-indigo-500 shadow-md -translate-y-1'
                                          : 'bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 hover:bg-white'
                                        }`}
                                    >
                                      <div className="flex flex-col items-center">
                                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">
                                          {monthPrefix}
                                        </span>
                                        <span className={`text-xs font-black ${isSelected ? 'text-indigo-600' : isLogged ? 'text-slate-900 dark:text-white' : 'text-slate-400'}`}>
                                          {dayNum}
                                        </span>
                                        {isToday && <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-0.5 animate-pulse" />}
                                      </div>

                                      <div className="w-full h-24 my-1.5 flex items-end justify-center">
                                        {isLogged ? (
                                          <div className="w-6 h-full rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 flex items-end justify-center gap-0.5 overflow-hidden border border-slate-200/60 dark:border-slate-700/60">
                                            {repairVal > 0 && (
                                              <div style={{ height: `${repairHeightPct}%` }} className="w-full rounded-md bg-gradient-to-t from-emerald-600 to-emerald-400 flex items-center justify-center pt-0.5">
                                                <span className="text-[8px] font-black text-white">{repairVal}</span>
                                              </div>
                                            )}
                                            {damageVal > 0 && (
                                              <div style={{ height: `${damageHeightPct}%` }} className="w-full rounded-md bg-gradient-to-t from-rose-600 to-rose-400 flex items-center justify-center pt-0.5">
                                                <span className="text-[8px] font-black text-white">{damageVal}</span>
                                              </div>
                                            )}
                                          </div>
                                        ) : (
                                          <div className="w-6 h-full rounded-xl border border-dashed border-slate-200 dark:border-slate-700/60 flex flex-col items-center justify-center gap-0.5">
                                            <span className="text-slate-300 font-bold text-xs">—</span>
                                          </div>
                                        )}
                                      </div>

                                      <div className="w-full flex justify-center">
                                        {isLogged ? (
                                          <span className={`px-1 py-0.5 rounded text-[8.5px] font-black leading-none ${netVal > 0 ? 'bg-emerald-500/15 text-emerald-700' : netVal < 0 ? 'bg-rose-500/15 text-rose-700' : 'bg-slate-200 text-slate-700'}`}>
                                            {netVal > 0 ? `+${netVal}` : netVal}
                                          </span>
                                        ) : (
                                          <span className="text-[10px] text-slate-300">•</span>
                                        )}
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            ) : (
                              /* 4. YEARLY: 12-Month Activity Capsules */
                              <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-1.5 sm:gap-2">
                                {cellularTrendData.chartData.map((monthItem, idx) => {
                                  const isSelected = selectedChartDayIndex === idx || (selectedChartDayIndex === null && activeSelectedDay?.dateStr === monthItem.dateStr);
                                  const isLogged = monthItem.isLogged;
                                  const repairVal = monthItem.repair || 0;
                                  const damageVal = monthItem.damage || 0;
                                  const netVal = (monthItem.net ?? 0);
                                  const yearlyMax = Math.max(2, ...cellularTrendData.chartData.map(c => Math.max(c.repair || 0, c.damage || 0)));
                                  const damageHeightPct = isLogged && damageVal > 0 ? Math.min(100, Math.max(26, Math.round((damageVal / yearlyMax) * 100))) : 0;
                                  const repairHeightPct = isLogged && repairVal > 0 ? Math.min(100, Math.max(26, Math.round((repairVal / yearlyMax) * 100))) : 0;

                                  return (
                                    <button
                                      key={monthItem.dateStr || idx}
                                      type="button"
                                      onClick={() => setSelectedChartDayIndex(idx)}
                                      className={`group relative flex flex-col items-center justify-between rounded-2xl p-1.5 sm:p-2 transition-all cursor-pointer ${isSelected
                                          ? 'bg-indigo-50/90 dark:bg-indigo-950/50 ring-2 ring-indigo-500 shadow-md -translate-y-1'
                                          : 'bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 hover:bg-white'
                                        }`}
                                    >
                                      <span className={`text-[10px] font-black uppercase tracking-wider ${isSelected ? 'text-indigo-600 font-black' : isLogged ? 'text-slate-900 dark:text-white' : 'text-slate-400'}`}>
                                        {monthItem.label}
                                      </span>

                                      <div className="w-full h-24 sm:h-28 my-1.5 flex items-end justify-center">
                                        {isLogged ? (
                                          <div className="w-full max-w-[32px] h-full rounded-2xl bg-slate-100 dark:bg-slate-800/80 p-1 flex items-end justify-center gap-1 overflow-hidden border border-slate-200/60 dark:border-slate-700/60 shadow-inner">
                                            {repairVal > 0 && (
                                              <div style={{ height: `${repairHeightPct}%` }} className={`${damageVal > 0 ? 'w-1/2' : 'w-full'} rounded-xl bg-gradient-to-t from-emerald-600 to-emerald-400 flex flex-col items-center justify-start pt-1`}>
                                                <span className="text-[9px] font-black text-white">{repairVal}</span>
                                              </div>
                                            )}
                                            {damageVal > 0 && (
                                              <div style={{ height: `${damageHeightPct}%` }} className={`${repairVal > 0 ? 'w-1/2' : 'w-full'} rounded-xl bg-gradient-to-t from-rose-600 to-rose-400 flex flex-col items-center justify-start pt-1`}>
                                                <span className="text-[9px] font-black text-white">{damageVal}</span>
                                              </div>
                                            )}
                                          </div>
                                        ) : (
                                          <div className="w-full max-w-[32px] h-full rounded-2xl border border-dashed border-slate-200 dark:border-slate-700/70 bg-slate-50/50 dark:bg-slate-800/20 flex flex-col items-center justify-center gap-1">
                                            <span className="text-slate-300 font-black text-xs">—</span>
                                            <span className="text-[7.5px] font-bold text-slate-400 uppercase">Rest</span>
                                          </div>
                                        )}
                                      </div>

                                      <div className="w-full flex justify-center">
                                        {isLogged ? (
                                          <span className={`px-1.5 py-0.5 rounded-md text-[9px] font-black tracking-tight leading-none ${netVal > 0 ? 'bg-emerald-500/15 text-emerald-700' : netVal < 0 ? 'bg-rose-500/15 text-rose-700' : 'bg-slate-200 text-slate-700'}`}>
                                            {netVal > 0 ? `+${netVal}` : netVal}
                                          </span>
                                        ) : (
                                          <span className="text-[10px] font-bold text-slate-300">•</span>
                                        )}
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        ) : (
                          /* === RESPONSIVE BAR CANVAS (MONTHLY / YEARLY / TODAY / WEEKLY BARS) === */
                          <div
                            ref={chartScrollRef}
                            className="w-full overflow-x-auto scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-700 pb-2 pt-1 -mx-0.5 px-0.5"
                          >
                            <div
                              style={{
                                minWidth: timePeriod === 'monthly'
                                  ? Math.max(780, cellularTrendData.chartData.length * 28)
                                  : timePeriod === 'yearly'
                                    ? 560
                                    : '100%',
                                height: 272
                              }}
                            >
                              <ResponsiveContainer width="100%" height="100%">
                                <ComposedChart
                                  data={cellularTrendData.chartData}
                                  margin={{ top: 15, right: 12, left: -22, bottom: timePeriod === 'weekly' ? 28 : (timePeriod === 'today' ? 12 : 8) }}
                                  onClick={(e: any) => {
                                    if (e && e.activeTooltipIndex !== undefined) {
                                      setSelectedChartDayIndex(e.activeTooltipIndex);
                                    }
                                  }}
                                >
                                  <defs>
                                    <linearGradient id="repairBarGrad" x1="0" y1="0" x2="0" y2="1">
                                      <stop offset="0%" stopColor="#10b981" stopOpacity={1} />
                                      <stop offset="100%" stopColor="#059669" stopOpacity={0.9} />
                                    </linearGradient>
                                    <linearGradient id="damageBarGrad" x1="0" y1="0" x2="0" y2="1">
                                      <stop offset="0%" stopColor="#f43f5e" stopOpacity={1} />
                                      <stop offset="100%" stopColor="#e11d48" stopOpacity={0.9} />
                                    </linearGradient>
                                    <linearGradient id="repairTrendGrad" x1="0" y1="0" x2="0" y2="1">
                                      <stop offset="0%" stopColor="#10b981" stopOpacity={0.4} />
                                      <stop offset="70%" stopColor="#10b981" stopOpacity={0.08} />
                                      <stop offset="100%" stopColor="#10b981" stopOpacity={0.0} />
                                    </linearGradient>
                                    <linearGradient id="damageTrendGrad" x1="0" y1="0" x2="0" y2="1">
                                      <stop offset="0%" stopColor="#f43f5e" stopOpacity={0.38} />
                                      <stop offset="70%" stopColor="#f43f5e" stopOpacity={0.06} />
                                      <stop offset="100%" stopColor="#f43f5e" stopOpacity={0.0} />
                                    </linearGradient>
                                    <linearGradient id="unscoredFrostedGrad" x1="0" y1="0" x2="0" y2="1">
                                      <stop offset="0%" stopColor="#f8fafc" stopOpacity={0.85} />
                                      <stop offset="60%" stopColor="#f1f5f9" stopOpacity={0.55} />
                                      <stop offset="100%" stopColor="#e2e8f0" stopOpacity={0.35} />
                                    </linearGradient>
                                    <filter id="glowRose" x="-20%" y="-20%" width="140%" height="140%">
                                      <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#f43f5e" floodOpacity="0.3" />
                                    </filter>
                                    <filter id="glowEmerald" x="-20%" y="-20%" width="140%" height="140%">
                                      <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#10b981" floodOpacity="0.3" />
                                    </filter>
                                  </defs>
                                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" strokeOpacity={0.6} />
                                  <XAxis
                                    dataKey="label"
                                    tickLine={false}
                                    axisLine={false}
                                    interval={timePeriod === 'monthly' ? 4 : 0}
                                    tick={(props: any) => {
                                      const { x, y, payload } = props;
                                      const item = cellularTrendData.chartData[payload.index];
                                      if (!item) return null;
                                      const isSelected = selectedChartDayIndex === payload.index;
                                      const isLogged = item.isLogged;
                                      const labelParts = (item.label || '').split(' ');
                                      const weekday = labelParts[0] || item.label;
                                      const dayNumber = labelParts[1] || '';

                                      if (timePeriod === 'weekly') {
                                        return (
                                          <g transform={`translate(${x},${y})`}>
                                            <text
                                              x={0}
                                              y={11}
                                              textAnchor="middle"
                                              fontSize={10}
                                              fontWeight={isSelected ? 900 : isLogged ? 700 : 500}
                                              fill={isSelected ? '#4f46e5' : isLogged ? '#1e293b' : '#94a3b8'}
                                            >
                                              {weekday}
                                            </text>
                                            {dayNumber && (
                                              <text
                                                x={0}
                                                y={22}
                                                textAnchor="middle"
                                                fontSize={10.5}
                                                fontWeight={isSelected ? 900 : isLogged ? 800 : 600}
                                                fill={isSelected ? '#4338ca' : isLogged ? '#0f172a' : '#94a3b8'}
                                              >
                                                {dayNumber}
                                              </text>
                                            )}
                                            {isLogged ? (
                                              <circle
                                                cx={0}
                                                cy={31}
                                                r={2.5}
                                                fill={item.net >= 0 ? '#10b981' : '#f43f5e'}
                                              />
                                            ) : (
                                              <g>
                                                <rect
                                                  x={-16}
                                                  y={25}
                                                  width={32}
                                                  height={12}
                                                  rx={6}
                                                  fill="#f1f5f9"
                                                  stroke="#cbd5e1"
                                                  strokeWidth={0.8}
                                                  strokeDasharray="2 1.5"
                                                />
                                                <text
                                                  x={0}
                                                  y={33.5}
                                                  textAnchor="middle"
                                                  fontSize={6.5}
                                                  fontWeight={800}
                                                  fill="#94a3b8"
                                                  letterSpacing="0.04em"
                                                >
                                                  REST
                                                </text>
                                              </g>
                                            )}
                                          </g>
                                        );
                                      }

                                      return (
                                        <text
                                          x={x}
                                          y={y + 12}
                                          textAnchor="middle"
                                          fontSize={9.5}
                                          fontWeight={isLogged ? 700 : 500}
                                          fill={isLogged ? '#334155' : '#94a3b8'}
                                        >
                                          {item.label}
                                        </text>
                                      );
                                    }}
                                  />
                                  <YAxis
                                    tickLine={false}
                                    axisLine={false}
                                    tick={{ fontSize: 9.5, fill: '#94a3b8', fontWeight: 600 }}
                                    allowDecimals={false}
                                    domain={[0, (dataMax: number) => Math.max(2, Math.ceil(dataMax + 0.5))]}
                                  />
                                  <RechartsTooltip
                                    cursor={{ fill: 'rgba(99, 102, 241, 0.06)', radius: 8 }}
                                    wrapperStyle={{ pointerEvents: 'none', zIndex: 1000 }}
                                    isAnimationActive={false}
                                    content={({ active, payload }) => {
                                      if (active && payload && payload.length) {
                                        const data = payload[0].payload;
                                        if (!data.isLogged) {
                                          return (
                                            <div className="bg-slate-900/95 dark:bg-slate-800/95 backdrop-blur-md border border-slate-700/80 rounded-2xl p-3.5 shadow-2xl text-xs text-white z-50 min-w-[200px]">
                                              <div className="font-bold text-slate-200 border-b border-slate-700/60 pb-2 mb-2 flex items-center justify-between gap-3">
                                                <span>{data.fullDate || data.label}</span>
                                                <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-slate-700/80 text-slate-300 border border-slate-600/60">
                                                  Not Scored
                                                </span>
                                              </div>
                                              <p className="text-[11px] text-slate-300 py-0.5 flex items-center gap-2">
                                                <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0" />
                                                <span>No habit check-in recorded</span>
                                              </p>
                                              <div className="mt-2.5 pt-2 border-t border-slate-700/60 text-[10px] text-indigo-400 font-bold">
                                                Tap column to log check-in
                                              </div>
                                            </div>
                                          );
                                        }
                                        const netValue = Math.round(data.net || 0);
                                        return (
                                          <div className="bg-slate-900/95 dark:bg-slate-800/95 backdrop-blur-md border border-slate-700/80 rounded-2xl p-3.5 shadow-2xl text-xs text-white z-50 min-w-[200px]">
                                            <div className="font-bold text-slate-200 border-b border-slate-700/60 pb-2 mb-2 flex items-center justify-between gap-3">
                                              <span>{data.fullDate || data.label}</span>
                                              <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${netValue > 0
                                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                                  : netValue < 0
                                                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                                    : 'bg-slate-700/80 text-slate-300 border border-slate-600/60'
                                                }`}>
                                                {netValue > 0 ? `+${netValue} Net Repair` : netValue < 0 ? `${netValue} Net Stress` : '0 Balanced'}
                                              </span>
                                            </div>
                                            <div className="flex items-center justify-between gap-4 text-emerald-400 font-bold py-0.5">
                                              <span className="flex items-center gap-1.5">
                                                <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.9)] shrink-0" />
                                                <span>{t('dashboard.repairHabits', 'Repair habits')}:</span>
                                              </span>
                                              <span className="font-black text-white">{Math.round(data.repair || 0)} {timePeriod === 'today' ? 'logged' : 'habits'}</span>
                                            </div>
                                            <div className="flex items-center justify-between gap-4 text-rose-400 font-bold py-0.5 mt-0.5">
                                              <span className="flex items-center gap-1.5">
                                                <span className="w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.9)] shrink-0" />
                                                <span>{t('dashboard.stressIndicators', 'Stress indicators')}:</span>
                                              </span>
                                              <span className="font-black text-white">{Math.round(data.damage || 0)} {timePeriod === 'today' ? 'logged' : 'indicators'}</span>
                                            </div>
                                          </div>
                                        );
                                      }
                                      return null;
                                    }}
                                  />

                                  {/* Unscored Days Activity Pillar (Renders in BOTH Bars and Line modes so empty days are never plain blank) */}
                                  <Bar
                                    dataKey="unscoredPillar"
                                    name="Not Scored"
                                    barSize={timePeriod === 'today' ? 28 : (timePeriod === 'monthly' ? 8 : (timePeriod === 'yearly' ? 14 : 34))}
                                    shape={(props: any) => {
                                      const { x, y, width, height, payload } = props;
                                      if (payload.isLogged || !payload.unscoredPillar) return null;
                                      const isWeekly = timePeriod === 'weekly';
                                      const isMonthly = timePeriod === 'monthly';

                                      const pillarW = isWeekly
                                        ? Math.min(36, Math.max(24, width * 0.72))
                                        : isMonthly
                                          ? Math.min(8, Math.max(5, width * 0.65))
                                          : Math.min(18, Math.max(12, width * 0.7));
                                      const pillarX = x + (width - pillarW) / 2;
                                      const pillarH = height;
                                      const pillarY = y;
                                      const radius = isMonthly ? 4 : 10;

                                      return (
                                        <g className="cursor-pointer transition-opacity hover:opacity-100">
                                          <rect
                                            x={pillarX}
                                            y={pillarY}
                                            width={pillarW}
                                            height={pillarH}
                                            rx={radius}
                                            ry={radius}
                                            fill="url(#unscoredFrostedGrad)"
                                            stroke="#cbd5e1"
                                            strokeWidth={1.2}
                                            strokeDasharray={isMonthly ? "2 2" : "3 3"}
                                            className="transition-all hover:stroke-indigo-400"
                                          />
                                          {!isMonthly && pillarW >= 22 && pillarH >= 38 && (
                                            <g transform={`translate(${pillarX + pillarW / 2}, ${pillarY + pillarH / 2})`}>
                                              <line x1={-5} y1={-12} x2={5} y2={-12} stroke="#94a3b8" strokeWidth={1.5} strokeLinecap="round" />
                                              <text
                                                x={0}
                                                y={3}
                                                textAnchor="middle"
                                                fontSize={8}
                                                fontWeight={800}
                                                fill="#94a3b8"
                                                letterSpacing="0.08em"
                                              >
                                                REST
                                              </text>
                                              <circle cx={0} cy={14} r={2} fill="#94a3b8" opacity={0.7} />
                                            </g>
                                          )}
                                          {isMonthly && (
                                            <line
                                              x1={pillarX + pillarW / 2}
                                              y1={pillarY + pillarH / 2 - 5}
                                              x2={pillarX + pillarW / 2}
                                              y2={pillarY + pillarH / 2 + 5}
                                              stroke="#cbd5e1"
                                              strokeWidth={1.2}
                                              strokeDasharray="2 1.5"
                                            />
                                          )}
                                        </g>
                                      );
                                    }}
                                  />

                                  {/* Renders Bars or Area Line based on user toggle */}
                                  {chartDisplayMode === 'bars' ? (
                                    <>
                                      {(forcesView === 'all' || forcesView === 'repair') && (
                                        <Bar
                                          dataKey="repair"
                                          name={t('dashboard.repairHabits', 'Repair habits')}
                                          fill="url(#repairBarGrad)"
                                          radius={[8, 8, 4, 4]}
                                          barSize={timePeriod === 'today' ? (cellularTrendData.chartData.length === 1 ? 36 : 28) : (timePeriod === 'monthly' ? 7 : (timePeriod === 'yearly' ? 14 : 22))}
                                          filter="url(#glowEmerald)"
                                        />
                                      )}
                                      {(forcesView === 'all' || forcesView === 'damage') && (
                                        <Bar
                                          dataKey="damage"
                                          name={t('dashboard.stressIndicators', 'Stress indicators')}
                                          fill="url(#damageBarGrad)"
                                          radius={[8, 8, 4, 4]}
                                          barSize={timePeriod === 'today' ? (cellularTrendData.chartData.length === 1 ? 36 : 28) : (timePeriod === 'monthly' ? 7 : (timePeriod === 'yearly' ? 14 : 22))}
                                          filter="url(#glowRose)"
                                        />
                                      )}
                                    </>
                                  ) : (
                                    <>
                                      {(forcesView === 'all' || forcesView === 'repair') && (
                                        <Area
                                          type="monotone"
                                          dataKey="repair"
                                          name={t('dashboard.repairHabits', 'Repair habits')}
                                          stroke="#10b981"
                                          strokeWidth={3}
                                          fillOpacity={1}
                                          fill="url(#repairTrendGrad)"
                                          connectNulls={true}
                                          dot={(dotProps: any) => {
                                            const { cx, cy, payload } = dotProps;
                                            if (!payload || !payload.isLogged || payload.repair === null || payload.repair === undefined) return <circle key={`r-empty-${cx}`} r={0} />;
                                            const isOverlapping = forcesView === 'all' && payload.repair === payload.damage;
                                            const drawX = isOverlapping ? cx - 4 : cx;
                                            return (
                                              <circle
                                                key={`r-${cx}-${cy}`}
                                                cx={drawX}
                                                cy={cy}
                                                r={isOverlapping ? 5 : 4.5}
                                                fill="#10b981"
                                                stroke="#ffffff"
                                                strokeWidth={2}
                                                className="drop-shadow-xs cursor-pointer"
                                              />
                                            );
                                          }}
                                          activeDot={{ r: 6.5, strokeWidth: 2.5, fill: '#10b981', stroke: '#fff' }}
                                        />
                                      )}
                                      {(forcesView === 'all' || forcesView === 'damage') && (
                                        <Area
                                          type="monotone"
                                          dataKey="damage"
                                          name={t('dashboard.stressIndicators', 'Stress indicators')}
                                          stroke="#f43f5e"
                                          strokeWidth={3}
                                          fillOpacity={1}
                                          fill="url(#damageTrendGrad)"
                                          connectNulls={true}
                                          dot={(dotProps: any) => {
                                            const { cx, cy, payload } = dotProps;
                                            if (!payload || !payload.isLogged || payload.damage === null || payload.damage === undefined) return <circle key={`d-empty-${cx}`} r={0} />;
                                            const isOverlapping = forcesView === 'all' && payload.repair === payload.damage;
                                            const drawX = isOverlapping ? cx + 4 : cx;
                                            return (
                                              <circle
                                                key={`d-${cx}-${cy}`}
                                                cx={drawX}
                                                cy={cy}
                                                r={isOverlapping ? 5 : 4.5}
                                                fill="#f43f5e"
                                                stroke="#ffffff"
                                                strokeWidth={2}
                                                className="drop-shadow-xs cursor-pointer"
                                              />
                                            );
                                          }}
                                          activeDot={{ r: 6.5, strokeWidth: 2.5, fill: '#f43f5e', stroke: '#fff' }}
                                        />
                                      )}
                                    </>
                                  )}
                                </ComposedChart>
                              </ResponsiveContainer>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Interactive Selected Day or Latest Recorded Scored Day Card */}
                    {activeSelectedDay && (
                      <div className="rounded-2xl bg-gradient-to-r from-slate-50/90 via-white to-slate-50/90 dark:from-slate-800/80 dark:via-slate-800/50 dark:to-slate-800/80 border border-slate-200/90 dark:border-slate-700/80 p-3 sm:p-3.5 shadow-xs transition-all">
                        <div className="flex items-center justify-between gap-2 border-b border-slate-200/60 dark:border-slate-700/60 pb-2 mb-2.5 flex-wrap">
                          <div className="flex items-center gap-2">
                            <span className={`w-2 h-2 rounded-full ${activeSelectedDay.isLogged ? 'bg-emerald-500 animate-pulse shadow-[0_0_6px_rgba(16,185,129,0.8)]' : 'bg-slate-400'}`} />
                            <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                              {timePeriod === 'today' ? 'Check-in Details:' : activeSelectedDay.isLogged ? 'Daily Check-in:' : 'Day Status:'} <strong className="text-indigo-600 dark:text-indigo-400 font-extrabold">{activeSelectedDay.fullDate || activeSelectedDay.label}</strong>
                            </span>
                          </div>
                          {activeSelectedDay.isLogged ? (
                            <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${(activeSelectedDay.net || 0) > 0
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25'
                                : (activeSelectedDay.net || 0) < 0
                                  ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/25'
                                  : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-300/60 dark:border-slate-600'
                              }`}>
                              {(activeSelectedDay.net || 0) > 0
                                ? `+${activeSelectedDay.net} Net Repair`
                                : (activeSelectedDay.net || 0) < 0
                                  ? `${activeSelectedDay.net} Net Stress`
                                  : '0 Balanced'}
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-300/60 dark:border-slate-600">
                              Not Scored
                            </span>
                          )}
                        </div>

                        {activeSelectedDay.isLogged ? (
                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100/90 dark:border-emerald-900/40">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                                <div className="flex flex-col">
                                  <span className="font-extrabold text-[11px] text-emerald-900 dark:text-emerald-200">Repair Habits</span>
                                  <span className="text-[9px] text-emerald-700/80 dark:text-emerald-400/80">Restorative defense</span>
                                </div>
                              </div>
                              <span className="font-black text-base text-emerald-600 dark:text-emerald-300 pl-2">
                                {activeSelectedDay.repair || 0}
                              </span>
                            </div>
                            <div className="flex items-center justify-between p-2.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-100/90 dark:border-rose-900/40">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" />
                                <div className="flex flex-col">
                                  <span className="font-extrabold text-[11px] text-rose-900 dark:text-rose-200">Stress Triggers</span>
                                  <span className="text-[9px] text-rose-700/80 dark:text-rose-400/80">Cellular damage</span>
                                </div>
                              </div>
                              <span className="font-black text-base text-rose-600 dark:text-rose-300 pl-2">
                                {activeSelectedDay.damage || 0}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 flex items-center justify-between gap-3 text-xs">
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                              No check-in was logged on this day.
                            </p>
                            <button
                              onClick={() => {
                                const firstHabit = isCancerPatient ? 'fasting' : 'stress';
                                setActiveScreen(firstHabit);
                              }}
                              className="px-3 py-1.5 rounded-xl bg-primary text-white text-[11px] font-bold hover:bg-primary-dark transition-all shrink-0 shadow-xs"
                            >
                              Log Habits Now
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Clear Trend Explanation Footer (Clean, no redundant badges) */}
                    <div className="rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800/80 px-3 py-2.5 flex items-center justify-between gap-3 text-[11px]">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 shrink-0 shadow-[0_0_8px_rgba(99,102,241,0.6)]" />
                        <span className="font-semibold text-slate-800 dark:text-slate-200 leading-snug">
                          {cellularTrendData.trendVerdict}
                        </span>
                      </div>
                      {cellularTrendData.unloggedCount > 0 && timePeriod !== 'today' && (
                        <span className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-300/60 dark:border-slate-700 text-[10px] font-bold">
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-400 border border-dashed border-slate-500" />
                          {cellularTrendData.unloggedCount} {cellularTrendData.unloggedCount === 1 ? 'day' : 'days'} not scored
                        </span>
                      )}
                    </div>

                    {/* Gentle Callout for Unscored Days */}
                    {cellularTrendData.unloggedCount > 0 && timePeriod !== 'today' && (
                      <div className="rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40 p-2.5 sm:p-3 flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-sm shrink-0">🗓️</span>
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                            <strong className="text-slate-800 dark:text-slate-100 font-bold">{cellularTrendData.unloggedCount} {cellularTrendData.unloggedCount === 1 ? 'day was' : 'days were'}</strong> not scored in this period.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowChatbotModal(true)}
                          className="shrink-0 text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 hover:underline cursor-pointer"
                        >
                          Complete Check-in →
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  /* === ULTRA-CLEAN MODERN CELLULAR BALANCE SUITE === */
                  <div className="space-y-2.5 sm:space-y-3.5">
                    {/* TOP ROW: Dual Circular Gauges Side-by-Side */}
                    <div className="grid grid-cols-2 gap-2 sm:gap-3">
                      {/* 1. DAMAGE / STRESS CARD */}
                      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-b from-rose-50/90 via-white to-white dark:from-rose-950/30 dark:via-slate-900/60 dark:to-slate-900/90 border border-rose-200/70 dark:border-rose-900/40 p-2.5 sm:p-3.5 flex flex-col items-center text-center shadow-xs">
                        {/* Top Label & Pill */}
                        <div className="w-full flex items-center justify-between gap-1 mb-1.5">
                          <span className="flex items-center gap-1 text-[11px] sm:text-xs font-bold text-rose-700 dark:text-rose-400">
                            <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-rose-500 shrink-0" />
                            <span className="truncate">{t('dashboard.damage', 'Damage')}</span>
                          </span>
                          <span className="text-[9px] sm:text-[10px] font-extrabold px-1.5 sm:px-2 py-0.5 rounded-full bg-rose-100/90 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 shrink-0">
                            {displayDamagePct}%
                          </span>
                        </div>

                        {/* SVG Gauge */}
                        <div className="relative w-16 h-16 sm:w-20 sm:h-20 my-1 flex items-center justify-center">
                          <svg className="w-full h-full transform -rotate-90 drop-shadow-xs" viewBox="0 0 72 72">
                            <circle
                              cx="36"
                              cy="36"
                              r="28"
                              stroke="currentColor"
                              strokeWidth="5.5"
                              className="text-rose-100 dark:text-rose-950/40"
                              fill="none"
                            />
                            <circle
                              cx="36"
                              cy="36"
                              r="28"
                              stroke="#f43f5e"
                              strokeWidth="5.5"
                              strokeDasharray={175.93}
                              strokeDashoffset={175.93 * (1 - damageArcRatio)}
                              strokeLinecap="round"
                              className="transition-all duration-700"
                              fill="none"
                            />
                          </svg>
                          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
                            <span className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white leading-none tracking-tight">
                              {displayDamage}
                            </span>
                            <span className="text-[7.5px] sm:text-[8.5px] font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400 mt-0.5">
                              {t('dashboard.damage', 'Damage')}
                            </span>
                          </div>
                        </div>

                        {/* Sub-caption */}
                        <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                          {timePeriod === 'today' ? `${displayDamage} ${t('dashboard.active', 'active')}` : `${displayDamage} ${t('dashboard.indicatorsDayAvg', 'avg / day')}`}
                        </span>
                      </div>

                      {/* 2. REPAIR / RESTORATIVE DEFENSE CARD */}
                      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-b from-emerald-50/90 via-white to-white dark:from-emerald-950/30 dark:via-slate-900/60 dark:to-slate-900/90 border border-emerald-200/70 dark:border-emerald-900/40 p-2.5 sm:p-3.5 flex flex-col items-center text-center shadow-xs">
                        {/* Top Label & Pill */}
                        <div className="w-full flex items-center justify-between gap-1 mb-1.5">
                          <span className="flex items-center gap-1 text-[11px] sm:text-xs font-bold text-emerald-700 dark:text-emerald-400">
                            <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-emerald-500 shrink-0" />
                            <span className="truncate">{t('dashboard.repairLabel', 'Repair')}</span>
                          </span>
                          <span className="text-[9px] sm:text-[10px] font-extrabold px-1.5 sm:px-2 py-0.5 rounded-full bg-emerald-100/90 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 shrink-0">
                            {displayRepairPct}%
                          </span>
                        </div>

                        {/* SVG Gauge */}
                        <div className="relative w-16 h-16 sm:w-20 sm:h-20 my-1 flex items-center justify-center">
                          <svg className="w-full h-full transform -rotate-90 drop-shadow-xs" viewBox="0 0 72 72">
                            <circle
                              cx="36"
                              cy="36"
                              r="28"
                              stroke="currentColor"
                              strokeWidth="5.5"
                              className="text-emerald-100 dark:text-emerald-950/40"
                              fill="none"
                            />
                            <circle
                              cx="36"
                              cy="36"
                              r="28"
                              stroke="#10b981"
                              strokeWidth="5.5"
                              strokeDasharray={175.93}
                              strokeDashoffset={175.93 * (1 - repairArcRatio)}
                              strokeLinecap="round"
                              className="transition-all duration-700"
                              fill="none"
                            />
                          </svg>
                          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
                            <span className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white leading-none tracking-tight">
                              {displayRepair}
                            </span>
                            <span className="text-[7.5px] sm:text-[8.5px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mt-0.5">
                              {t('dashboard.repairLabel', 'Repair')}
                            </span>
                          </div>
                        </div>

                        {/* Sub-caption */}
                        <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                          {timePeriod === 'today' ? `${displayRepair} ${t('dashboard.active', 'active')}` : `${displayRepair} ${t('dashboard.habitsDayAvg', 'avg / day')}`}
                        </span>
                      </div>
                    </div>

                    {/* BOTTOM PANEL: Cellular Balance & Ratio Bar */}
                    <div className="rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800/80 p-3 sm:p-3.5 space-y-2">
                      {/* Header: Period & Dynamic Status Verdict Pill */}
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Scale className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                          <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                            {timePeriod === 'today'
                              ? t('dashboard.dailyState', 'Daily State')
                              : timePeriod === 'weekly'
                                ? t('dashboard.weeklyDailyAverage', '7-Day Daily Average')
                                : timePeriod === 'monthly'
                                  ? t('dashboard.monthlyDailyAverage', '30-Day Daily Average')
                                  : t('dashboard.yearlyDailyAverage', '1-Year Daily Average')}
                          </span>
                        </div>

                        {displayNet > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 shadow-2xs shrink-0">
                            <TrendingUp className="w-3 h-3 text-emerald-500" />
                            {timePeriod === 'today'
                              ? t('dashboard.netRepair', { count: displayNet }, `+${displayNet} Net Repair`)
                              : `+${displayNet} Net Repair/day`}
                          </span>
                        ) : displayNet < 0 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/25 shadow-2xs shrink-0">
                            <Skull className="w-3 h-3 text-rose-500" />
                            {timePeriod === 'today'
                              ? t('dashboard.netStress', { count: Math.abs(displayNet) }, `+${Math.abs(displayNet)} Net Stress`)
                              : `${Math.abs(displayNet)} Net Stress/day`}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-200/80 dark:bg-slate-700/80 text-slate-700 dark:text-slate-300 shrink-0">
                            {t('dashboard.equilibrium', 'Equilibrium')}
                          </span>
                        )}
                      </div>

                      {/* Force Numbers Line */}
                      <div className="flex justify-between items-center text-[10px] sm:text-[11px] font-bold">
                        <span className="text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
                          <span>
                            {displayDamage} {timePeriod === 'today' ? '' : 'avg'} {t('dashboard.stressLabel', 'Stress')} ({displayDamagePct}%)
                          </span>
                        </span>
                        <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                          <span>
                            {displayRepair} {timePeriod === 'today' ? '' : 'avg'} {t('dashboard.repairLabel', 'Repair')} ({displayRepairPct}%)
                          </span>
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                        </span>
                      </div>

                      {/* Dual Progress Track with Interactive Puck */}
                      <div className="relative w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full flex shadow-inner border border-slate-200/70 dark:border-slate-700/70">
                        <div
                          className="h-full bg-gradient-to-r from-rose-500 to-rose-400 transition-all duration-700 rounded-l-full"
                          style={{ width: `${displayDamagePct}%` }}
                        />
                        <div
                          className="h-full bg-gradient-to-r from-emerald-400 to-emerald-500 transition-all duration-700 rounded-r-full"
                          style={{ width: `${displayRepairPct}%` }}
                        />

                        {/* Puck Indicator */}
                        <div
                          className="absolute top-1/2 -translate-y-1/2 w-4.5 h-4.5 rounded-full bg-white dark:bg-slate-900 border-2 border-indigo-500 shadow-md flex items-center justify-center -ml-2.25 transition-all duration-700 z-10"
                          style={{ left: `${displayDamagePct}%` }}
                        >
                          <Activity className="h-2.5 w-2.5 text-indigo-600 dark:text-indigo-400 animate-pulse" />
                        </div>
                      </div>

                      {/* Actionable Subtext */}
                      <p className="text-[10px] sm:text-[10.5px] text-slate-500 dark:text-slate-400 leading-tight">
                        {displayNet > 0
                          ? (timePeriod === 'today'
                            ? t('dashboard.restorativeOutpaces', 'Restorative defense habits outpace daily stress.')
                            : `Restorative defense habits consistently outpace daily stress (+${displayNet} net/day).`)
                          : displayNet < 0
                            ? (timePeriod === 'today'
                              ? t('dashboard.stressOutweighs', 'Active stress factors outweigh restorative habits.')
                              : `Lifestyle stress factors exceed restorative defense (+${Math.abs(displayNet)} stress/day).`)
                            : t('dashboard.forcesEquilibrium', 'Cellular forces in dynamic equilibrium.')}
                      </p>

                      {/* Trend Verdict Info — same verdict shown in Trend view footer */}
                      {cellularTrendData.trendVerdict && (
                        <div className="flex items-center gap-2 mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                          <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0 shadow-[0_0_6px_rgba(99,102,241,0.5)]" />
                          <span className="text-[10px] sm:text-[11px] font-semibold text-slate-700 dark:text-slate-300 leading-tight">
                            {cellularTrendData.trendVerdict}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Unscored Days Status Callout for Gauge Mode */}
                    {cellularTrendData.unloggedCount > 0 && timePeriod !== 'today' && (
                      <div className="rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40 p-2.5 sm:p-3 flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-sm shrink-0">🗓️</span>
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                            <strong className="text-slate-800 dark:text-slate-100 font-bold">
                              {cellularTrendData.unloggedCount} {cellularTrendData.unloggedCount === 1 ? 'day was' : 'days were'}
                            </strong>{' '}
                            not scored in this period ({cellularTrendData.totalPoints - cellularTrendData.unloggedCount} scored).
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowChatbotModal(true)}
                          className="shrink-0 text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 hover:underline cursor-pointer"
                        >
                          Complete Check-in →
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {!isCancerPatient && (
              <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400 font-mono font-bold">01</span>
                  <span className="text-[10px] font-bold text-slate-400 tracking-[0.2em] uppercase">
                    {t('dashboard.trackTwoForces', { period: timePeriod === 'today' ? t('dashboard.today', 'Today') : timePeriod === 'weekly' ? t('dashboard.thisWeek', 'This Week') : timePeriod === 'monthly' ? t('dashboard.thisMonth', 'This Month') : t('dashboard.thisYear', 'This Year') }, `Track the two forces (${timePeriod === 'today' ? 'Today' : timePeriod === 'weekly' ? 'This Week' : timePeriod === 'monthly' ? 'This Month' : 'This Year'})`)}
                  </span>
                </div>

                {/* Force Filter Segmented Tabs */}
                <div className="flex items-center bg-slate-100 dark:bg-slate-800/80 p-0.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
                  <button
                    type="button"
                    onClick={() => setForcesView('all')}
                    className={`px-2 sm:px-2.5 py-1 rounded-lg font-extrabold text-[9.5px] sm:text-[10px] uppercase tracking-wider transition-all cursor-pointer ${forcesView === 'all'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                      }`}
                  >
                    {t('dashboard.all', 'All')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setForcesView('damage')}
                    className={`px-2 sm:px-2.5 py-1 rounded-lg font-extrabold text-[9.5px] sm:text-[10px] uppercase tracking-wider transition-all cursor-pointer ${forcesView === 'damage'
                      ? 'bg-rose-500 text-white shadow-xs'
                      : 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                      }`}
                  >
                    {t('dashboard.damage', 'Damage')} ({damageCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setForcesView('repair')}
                    className={`px-2 sm:px-2.5 py-1 rounded-lg font-extrabold text-[9.5px] sm:text-[10px] uppercase tracking-wider transition-all cursor-pointer ${forcesView === 'repair'
                      ? 'bg-emerald-500 text-white shadow-xs'
                      : 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                      }`}
                  >
                    {t('dashboard.repairLabel', 'Repair')} ({repairCount})
                  </button>
                </div>
              </div>
            )}

            <div className={`${isCancerPatient ? 'w-full mb-4' : 'grid grid-cols-2 gap-2 sm:gap-3 mb-6 items-start'}`}>
              {/* Damage Column (Left) */}
              {!isCancerPatient && (forcesView === 'all' || forcesView === 'damage') && (
                <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-rose-100 dark:border-rose-900/30 shadow-[0_8px_30px_rgba(225,29,72,0.03)] rounded-2xl sm:rounded-3xl p-1.5 sm:p-3 flex flex-col h-fit self-start transition-colors duration-300">
                  <div className="px-1 pt-1 pb-2 flex items-center justify-between">
                    <div>
                      <h3 className="text-rose-500 font-sans text-xs sm:text-base font-bold flex items-center gap-1 mb-0.5">
                        <Skull className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> {t('dashboard.damage', 'Damage')}
                      </h3>
                      <p className="text-[7px] sm:text-[8px] text-slate-400 font-bold uppercase tracking-widest">{t('dashboard.reduceLoad', 'Reduce the load')}</p>
                    </div>
                    <span className="text-[8px] sm:text-[9px] font-extrabold text-rose-500 bg-rose-50 dark:bg-rose-950/40 px-1.5 sm:px-2 py-0.5 rounded-full border border-rose-200/50 dark:border-rose-900/40 shrink-0">
                      {damageCount} {t('dashboard.active', 'active')}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1 sm:gap-1.5">
                    <HabitItem icon={<Frown className="h-3.5 w-3.5 text-amber-500" />} label={t('habits.stress', 'Stress')} onClick={() => handleOpenHabit('Stress')} score={getStressScore()} />
                    <HabitItem icon={<Moon className="h-3.5 w-3.5 text-indigo-400" />} label={t('habits.sleepDebt', 'Sleep debt')} onClick={() => handleOpenHabit('Sleep')} score={getSleepScore()} />
                    <HabitItem icon={<Cigarette className="h-3.5 w-3.5 text-slate-400" />} label={t('habits.smokingChewing', 'Smoking & Chewing')} onClick={() => handleOpenHabit('Smoking')} score={getSmokingScore()} />
                    <HabitItem icon={<Wine className="h-3.5 w-3.5 text-rose-600" />} label={t('habits.alcohol', 'Alcohol')} onClick={() => handleOpenHabit('Alcohol')} score={getAlcoholScore()} />
                    <HabitItem icon={<Pill className="h-3.5 w-3.5 text-amber-500" />} label={t('habits.substances', 'Substances')} onClick={() => handleOpenHabit('Substances')} score={getSubstancesScore()} />
                    <HabitItem icon={<Globe className="h-3.5 w-3.5 text-cyan-500" />} label={t('habits.environment', 'Environment')} onClick={() => handleOpenHabit('Environmental')} score={getEnvironmentalScore()} />
                    <HabitItem icon={<Utensils className="h-3.5 w-3.5 text-amber-600" />} label={t('habits.checkKitchen', 'Check your kitchen')} onClick={() => handleOpenHabit('Kitchen')} score={getKitchenScore()} />
                    <HabitItem icon={<Scale className="h-3.5 w-3.5 text-rose-500" />} label={t('habits.obesity', 'Obesity')} onClick={() => handleOpenHabit('Obesity')} score={getObesityScore()} />
                    <HabitItem icon={<Stethoscope className="h-3.5 w-3.5 text-slate-500" />} label={t('habits.dentalHealth', 'Dental health')} onClick={() => handleOpenHabit('Dental')} score={getDentalScore()} />
                    <HabitItem icon={<Flame className="h-3.5 w-3.5 text-orange-500" />} label={t('habits.gastritis', 'Gastritis')} onClick={() => handleOpenHabit('Gastritis')} score={getGastritisScore()} />
                    <HabitItem icon={<Dna className="h-3.5 w-3.5 text-purple-500" />} label={t('habits.geneticRisk', 'Genetic risk')} onClick={() => handleOpenHabit('Genetic')} score={getGeneticScore()} />
                  </div>
                </div>
              )}

              {/* Repair Column (Right) */}
              {(forcesView === 'all' || forcesView === 'repair') && (
                <div className={`bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs rounded-2xl sm:rounded-3xl p-1.5 sm:p-3 flex flex-col h-fit self-start transition-colors duration-300 ${isCancerPatient ? 'w-full' : ''}`}>
                  {!isCancerPatient && (
                    <div className="px-1 pt-1 pb-2 flex items-center justify-between">
                      <div>
                        <h3 className="text-emerald-500 font-sans text-xs sm:text-base font-bold flex items-center gap-1 mb-0.5">
                          <Leaf className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> {t('dashboard.repairLabel', 'Repair')}
                        </h3>
                        <p className="text-[7px] sm:text-[8px] text-slate-400 font-bold uppercase tracking-widest">{t('dashboard.buildDefence', 'Build the defence')}</p>
                      </div>
                      <span className="text-[8px] sm:text-[9px] font-extrabold text-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 sm:px-2 py-0.5 rounded-full border border-emerald-200/50 dark:border-emerald-900/40 shrink-0">
                        {repairCount} {t('dashboard.active', 'active')}
                      </span>
                    </div>
                  )}

                  <div className="flex flex-col gap-1 sm:gap-1.5">
                    {isCancerPatient ? (
                      <>
                        <HabitItem icon={<Timer className="h-3.5 w-3.5 text-sky-500" />} label={t('habits.intermittentFasting', 'INTERMITTENT FASTING')} onClick={() => handleOpenHabit('Fasting')} score={getFastingScore()} />
                        <HabitItem icon={<User className="h-3.5 w-3.5 text-amber-500" />} label={t('habits.movement', 'MOVEMENT')} onClick={() => handleOpenHabit('Movement')} score={getMovementScore()} />
                        <HabitItem icon={<User className="h-3.5 w-3.5 text-amber-600" />} label={t('habits.stillness', 'Stillness')} onClick={() => handleOpenHabit('Stillness')} score={getStillnessScore()} />
                        <HabitItem icon={<Wind className="h-3.5 w-3.5 text-cyan-500" />} label={t('habits.powerOfBreath', 'POWER OF BREATH')} onClick={() => handleOpenHabit('Breath')} score={getBreathScore()} />
                        <HabitItem icon={<Palette className="h-3.5 w-3.5 text-indigo-400" />} label={t('habits.thingsYouLove', 'THINGS YOU LOVE')} onClick={() => handleOpenHabit('Joy')} score={getJoyScore()} />
                        <HabitItem icon={<BrainCircuit className="h-3.5 w-3.5 text-rose-500" />} label={t('habits.areYouStressed', 'ARE YOU STRESSED/WORRIED?')} onClick={() => setShowStressedModal(true)} />
                        <HabitItem icon={<User className="h-3.5 w-3.5 text-teal-500" />} label={t('habits.caregiverStress', 'CAREGIVER STRESS')} onClick={() => setShowCaregiverModal(true)} />
                        <HabitItem icon={<ShoppingBag className="h-3.5 w-3.5 text-pink-500" />} label={t('habits.wigsHairloss', 'Explore wigs for hairloss')} onClick={() => setActiveScreen('WigShop')} />
                      </>
                    ) : (
                      <>
                        <HabitItem icon={<Timer className="h-3.5 w-3.5 text-sky-500" />} label={t('habits.fasting', 'Fasting')} onClick={() => handleOpenHabit('Fasting')} score={getFastingScore()} />
                        <HabitItem icon={<Utensils className="h-3.5 w-3.5 text-emerald-500" />} label={t('habits.diet', 'Diet')} onClick={() => handleOpenHabit('Diet')} score={getDietScore()} />
                        <HabitItem icon={<Cherry className="h-3.5 w-3.5 text-rose-400" />} label={t('habits.antioxidants', 'Antioxidants')} onClick={() => handleOpenHabit('Antioxidants')} score={getAntioxidantsScore()} />
                        <HabitItem icon={<User className="h-3.5 w-3.5 text-amber-500" />} label={t('habits.exercise', 'Exercise')} onClick={() => handleOpenHabit('Movement')} score={getMovementScore()} />
                        <HabitItem icon={<User className="h-3.5 w-3.5 text-amber-600" />} label={t('habits.stillness', 'Stillness')} onClick={() => handleOpenHabit('Stillness')} score={getStillnessScore()} />
                        <HabitItem icon={<Wind className="h-3.5 w-3.5 text-cyan-500" />} label={t('habits.powerOfBreath', 'Power of breath')} onClick={() => handleOpenHabit('Breath')} score={getBreathScore()} />
                        <HabitItem icon={<Palette className="h-3.5 w-3.5 text-indigo-400" />} label={t('habits.thingsYouLove', 'Things you love')} onClick={() => handleOpenHabit('Joy')} score={getJoyScore()} />
                        <HabitItem icon={<ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />} label={t('habits.saferProducts', 'Safer products')} onClick={() => handleOpenHabit('SaferProducts')} score={getSaferProductsScore()} />
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            {!isCancerPatient && (
              <>
                <div className="flex items-center gap-3 mb-4">
                  <span className="text-xs text-slate-400 font-mono font-bold">02</span>
                  <span className="text-[10px] font-bold text-slate-400 tracking-[0.2em] uppercase">{t('dashboard.catchItEarly', 'Catch it early')}</span>
                  <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800"></div>
                </div>

                {/* 3-Weekly Symptom Check Card (Above Cancer Screening) */}
                <button
                  onClick={() => handleOpenHabit('SymptomCheckin')}
                  className="w-full bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-teal-100 dark:border-teal-950/20 shadow-[0_8px_30px_rgba(20,184,166,0.04)] rounded-2xl p-4 flex items-center gap-4 text-left transition-all active:scale-95 hover:shadow-md cursor-pointer mb-4"
                >
                  <div className="h-10 w-10 rounded-xl bg-teal-50 dark:bg-teal-500/10 flex items-center justify-center shrink-0">
                    <Stethoscope className="h-5 w-5 text-teal-600 dark:text-teal-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="text-teal-700 dark:text-teal-300 font-sans font-bold text-lg leading-tight truncate">
                        {t('dashboard.symptomCheckTitle', '3-Weekly Symptom Check-in')}
                      </h4>
                      {(() => {
                        const checkStatus = getNextCheckinDueDate();
                        if (checkStatus.isDue) {
                          return (
                            <span className="text-[9px] font-extrabold uppercase tracking-wider bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 px-1.5 py-0.5 rounded shrink-0">
                              {t('dashboard.dueNow', 'Due Now')}
                            </span>
                          );
                        }
                        return (
                          <span className="text-[9px] font-extrabold uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 rounded shrink-0">
                            {t('dashboard.activeCheck', 'Active')}
                          </span>
                        );
                      })()}
                    </div>
                    <p className="text-[9px] text-slate-500 dark:text-slate-400 leading-snug mt-1">
                      {t('dashboard.symptomCheckDesc', 'Early warning check across 12 key symptoms · If Yes to any, consult specialist')}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-300 shrink-0" />
                </button>

                {/* Cancer Screening Card */}
                <button
                  onClick={() => handleOpenHabit('CancerScreening')}
                  className="w-full bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-emerald-100 dark:border-emerald-950/20 shadow-[0_8px_30px_rgba(16,185,129,0.04)] rounded-2xl p-4 flex items-center gap-4 text-left transition-all active:scale-95 hover:shadow-md cursor-pointer"
                >
                  <div className="h-10 w-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 flex items-center justify-center shrink-0">
                    <Microscope className="h-5 w-5 text-emerald-500" />
                  </div>
                  <div className="flex-1">
                    <h4 className="text-emerald-600 dark:text-emerald-400 font-sans font-bold text-lg leading-tight">{t('dashboard.cancerScreening', 'Cancer Screening')}</h4>
                    <p className="text-[9px] text-slate-500 dark:text-slate-400 leading-snug mt-1">
                      {t('dashboard.cancerScreeningDesc', 'PSA · CEA · CA-125 · Pap · Mammogram · Whole-Body MRI · Genetic & liquid biopsy')}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-300" />
                </button>

                {/* Indian Cancers & Risks Card */}
                <button
                  onClick={() => handleOpenHabit('IndianCancers')}
                  className="w-full bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-purple-100 dark:border-purple-900/30 shadow-[0_8px_30px_rgba(168,85,247,0.04)] rounded-2xl p-4 flex items-center gap-4 text-left transition-all active:scale-95 hover:shadow-md mt-4 cursor-pointer"
                >
                  <div className="h-10 w-10 rounded-xl bg-purple-50 dark:bg-purple-500/10 flex items-center justify-center shrink-0">
                    <Activity className="h-5 w-5 text-purple-500" />
                  </div>
                  <div className="flex-1">
                    <h4 className="text-purple-600 dark:text-purple-400 font-sans font-bold text-lg leading-tight">{t('dashboard.indianCancers', 'Indian Cancers & Risks')}</h4>
                    <p className="text-[9px] text-slate-500 dark:text-slate-400 leading-snug mt-1">
                      {t('dashboard.indianCancersDesc', 'Regional cancer risk factors, tobacco exposures & targeted guidelines')}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-300" />
                </button>
              </>
            )}
            {isCancerPatient && (
              <div className="w-full flex flex-col gap-4 mb-4">
                {/* Cellular Defense Card */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs rounded-3xl p-5 md:p-6 flex items-center gap-5 transition-all duration-300">
                  <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
                    {/* Background circular track */}
                    <div className="absolute inset-0 rounded-full border-4 border-slate-100 dark:border-slate-800"></div>
                    {/* SVG circular progress */}
                    <svg className="absolute inset-0 w-full h-full transform -rotate-90">
                      <circle
                        cx="40"
                        cy="40"
                        r="34"
                        className="stroke-emerald-500 dark:stroke-emerald-450 fill-none transition-all duration-500 ease-out"
                        strokeWidth="5"
                        strokeDasharray="213.6"
                        strokeDashoffset={213.6 - (213.6 * cancerGuidelines.count) / 4}
                        strokeLinecap="round"
                      />
                    </svg>
                    {/* Interactive pulsing light behind percent */}
                    <div className={`absolute w-14 h-14 rounded-full bg-emerald-500/5 dark:bg-emerald-400/5 animate-pulse ${cancerGuidelines.count > 0 ? 'opacity-100' : 'opacity-0'}`}></div>
                    <div className="flex flex-col items-center justify-center z-10">
                      <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 leading-none">
                        {cancerGuidelines.count * 25}%
                      </span>
                      <span className="text-[7px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-1">Shield</span>
                    </div>
                  </div>
                  <div className="flex-1">
                    <h4 className="font-sans font-bold text-slate-800 dark:text-slate-100 text-sm leading-snug">{t('dash.cellularDefenseStrength', 'Cellular Defense Strength')}</h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      {cancerGuidelines.count === 0 && "Shield is currently offline. Log a guideline above to activate cellular repair pathways."}
                      {cancerGuidelines.count === 1 && "Activating. Your cell repair signalling is starting to warm up."}
                      {cancerGuidelines.count === 2 && "Defending. Core mitochondrial defense networks are actively online."}
                      {cancerGuidelines.count === 3 && "Strong defense. Cellular systems are operating at peak restorative capacity."}
                      {cancerGuidelines.count === 4 && "Fully Empowered. High cellular integrity and energy cycles are fully active!"}
                    </p>
                  </div>
                </div>

                {/* Metabolic & CGM Redirection Card (Clean Medical Health Card) */}
                <button
                  type="button"
                  onClick={() => {
                    if (onGoToCGMDashboard) onGoToCGMDashboard();
                    else setShowTugOfWar(false);
                  }}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-5 md:p-6 text-left transition-all duration-200 shadow-xs hover:border-blue-300 dark:hover:border-blue-700 active:scale-[0.99] group flex items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="flex-1">
                    <span className="text-[9px] font-black bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 uppercase tracking-widest px-2.5 py-0.5 rounded-full inline-block mb-2 border border-blue-200/60 dark:border-blue-800/60">
                      {t('dashboard.glucoseAndFoodBadge', 'Glucose & Food')}
                    </span>
                    <h4 className="font-sans font-black text-slate-900 dark:text-slate-100 text-base leading-tight">
                      {t('dashboard.continuousGlucoseInsights', 'Continuous Glucose & Insights 📊')}
                    </h4>
                    <p className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      {t('dashboard.continuousGlucoseDesc', 'Upload your CGM report, view metabolic stability graphs, log meals, and coordinate doctor consults.')}
                    </p>
                    <div className="mt-2.5 flex items-center gap-3">
                      <span
                        onClick={(e) => {
                          e.stopPropagation();
                          setShopCategory('Glucose monitoring');
                          setShopQuery('');
                          setActiveScreen('Shop');
                        }}
                        className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        <ShoppingBag className="h-3 w-3" />
                        <span>{t('dashboard.orderCGMDevices', 'Order CGM Sensors & Ketone Meters')}</span>
                      </span>
                    </div>
                  </div>
                  <div className="h-10 w-10 bg-slate-100 group-hover:bg-slate-200 dark:bg-slate-800 dark:group-hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-2xl flex items-center justify-center shrink-0 transition-transform">
                    <ArrowRight className="h-4 w-4" />
                  </div>
                </button>
              </div>
            )}

            {/* FEATURE DISCOVERY & CONTEXTUAL SHOP SECTIONS */}
            <ExploreFeaturesGrid
              activeMode={activeMode as any}
              onSelectFeature={(key, params) => handleActionKey(key, params)}
            />

            <ContextualShopCard
              activeMode={activeMode as any}
              onOpenShop={(category, query) => {
                setShopCategory(category);
                setShopQuery(query || '');
                setActiveScreen('Shop');
              }}
            />
          </>
        )}

        {/* ── Floating AI Check-in FAB Trigger Button & Callout ── */}
        <div className="fixed bottom-24 sm:bottom-22 right-3.5 sm:right-6 z-40 flex items-center gap-2 select-none pointer-events-auto">
          {/* Floating Speech Callout beside Robo */}
          <div
            onClick={() => setShowChatbotModal(true)}
            className="group relative flex items-center gap-2 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-2xl shadow-[0_8px_30px_rgb(37,99,235,0.18)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.5)] border border-blue-200/90 dark:border-blue-800/80 hover:border-blue-400 dark:hover:border-blue-600 transition-all cursor-pointer active:scale-95 animate-in fade-in slide-in-from-right-4 duration-300"
            title={`${t('dashboard.tooTiredToLog', 'Too tired to log?')} ${t('dashboard.letRoboDo', 'Let the robo do it')}`}
          >
            <div className="h-6 w-6 rounded-lg bg-gradient-to-tr from-blue-500 to-indigo-600 flex items-center justify-center text-white shrink-0 shadow-xs">
              <MessageCircle className="h-3.5 w-3.5" />
            </div>
            <div className="flex flex-col text-left leading-tight">
              <span className="text-[9.5px] sm:text-[10px] font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                {t('dashboard.tooTiredToLog', 'Too tired to log?')}
              </span>
              <span className="text-[11px] sm:text-xs font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 dark:from-blue-400 dark:to-indigo-300 whitespace-nowrap">
                {t('dashboard.letRoboDo', 'Let the robo do it')}
              </span>
            </div>

            {/* Right-pointing bubble tail */}
            <div className="absolute -right-1 top-1/2 -translate-y-1/2 w-2.5 h-2.5 bg-white dark:bg-slate-900 rotate-45 border-t border-r border-blue-200/90 dark:border-blue-800/80 pointer-events-none" />
          </div>

          {/* Robo FAB Button */}
          <button
            onClick={() => setShowChatbotModal(true)}
            className="relative bg-gradient-to-tr from-blue-600 via-indigo-600 to-violet-600 hover:from-blue-700 hover:to-indigo-700 text-white p-3 sm:p-3.5 rounded-full shadow-[0_10px_25px_-5px_rgba(37,99,235,0.45)] flex items-center justify-center border-2 border-white dark:border-slate-800 active:scale-95 transition-all cursor-pointer group shrink-0"
            title={`${t('dashboard.tooTiredToLog', 'Too tired to log?')} ${t('dashboard.letRoboDo', 'Let the robo do it')}`}
            aria-label="Open AI Daily Check-in Assistant"
          >
            <Bot className="h-5 w-5 sm:h-6 sm:w-6 text-white group-hover:rotate-12 transition-transform duration-300" />
            <span className="absolute -top-0.5 -right-0.5 flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-blue-500 border-2 border-white dark:border-slate-900"></span>
            </span>
          </button>
        </div>

        {/* AI Daily Logging Chatbot Modal */}
        <DailyLoggingChatbotModal
          isOpen={showChatbotModal}
          onClose={() => setShowChatbotModal(false)}
          apiUrl={apiUrl}
          token={token}
          userMode={activeMode as any}
          onRefreshDashboard={() => fetchHabitsAndAppointments()}
        />

        {/* Symptom Screening AI Assistant Modal */}
        <SymptomCheckAIChatModal
          isOpen={showSymptomAiModal}
          onClose={() => setShowSymptomAiModal(false)}
          onBookAppointment={(reason) => handleBookAppt(reason || 'symptom_checkin')}
        />

        {/* AI Feature Discovery Nudge Modal */}
        <AiFeatureDiscoveryModal
          isOpen={showAiNudgeModal}
          onClose={() => setShowAiNudgeModal(false)}
          onOpenAiChat={() => setShowChatbotModal(true)}
          onContinueManually={() => {
            if (pendingManualAction) {
              executeManualAction(pendingManualAction.key, pendingManualAction.params);
              setPendingManualAction(null);
            }
          }}
          targetFeatureName={pendingManualAction?.key || 'Habit'}
        />

        {showStressedModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-sm w-full text-center space-y-4 shadow-xl">
              <div className="h-12 w-12 rounded-full bg-rose-50 dark:bg-rose-950/30 flex items-center justify-center mx-auto text-2xl">
                🧠
              </div>
              <h3 className="text-lg font-black text-slate-800 dark:text-slate-100">{t('dash.talkMentalHealthExpert', 'Talk to our mental health expert')}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {t('dashboard.facingCancerOverwhelming', 'Facing cancer can be overwhelming. We recommend speaking to our supportive mental health professionals to help you navigate your emotions.')}
              </p>
              <div className="flex flex-col gap-2 pt-2">
                <button
                  onClick={() => {
                    setShowStressedModal(false);
                    handleBookAppt('Mental Health Specialist Consultation');
                  }}
                  className="w-full py-3 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs uppercase shadow-sm transition-all"
                >{t('dashboard.talkToExpert', 'Talk to expert')}</button>
                <button
                  onClick={() => setShowStressedModal(false)}
                  className="w-full py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-350 font-bold rounded-xl text-xs transition-all"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {showCaregiverModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-sm w-full text-center space-y-4 shadow-xl">
              <div className="h-12 w-12 rounded-full bg-teal-50 dark:bg-teal-950/30 flex items-center justify-center mx-auto text-2xl">
                🤝
              </div>
              <h3 className="text-lg font-black text-slate-800 dark:text-slate-100">{t('dash.caregiverStress', 'Caregiver Stress')}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {t('dashboard.caregiverStressDescNonCancer', 'Caring for a loved one with cancer can be challenging. Connect with a psycho-oncologist to support your mental well-being.')}
              </p>
              <div className="flex flex-col gap-2 pt-2">
                <button
                  onClick={() => {
                    setShowCaregiverModal(false);
                    handleBookAppt('Psycho-Oncologist Consultation');
                  }}
                  className="w-full py-3 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl text-xs uppercase shadow-sm transition-all"
                >{t('dashboard.consultAndConnect', 'Consult & Connect')}</button>
                <button
                  onClick={() => setShowCaregiverModal(false)}
                  className="w-full py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-350 font-bold rounded-xl text-xs transition-all"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
        {showFastingDisclaimer && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-sm w-full text-center space-y-4 shadow-xl animate-in fade-in zoom-in-95 duration-200">
              {fastingStep === 1 ? (
                <>
                  <div className="h-12 w-12 rounded-full bg-amber-50 dark:bg-amber-950/30 flex items-center justify-center mx-auto text-2xl text-amber-500">
                    ⚠️
                  </div>
                  <h3 className="text-lg font-black text-slate-800 dark:text-slate-100">{t('fasting.medicalDisclaimerTitle', 'Medical Disclaimer')}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {t('fasting.medicalDisclaimerDesc', 'Intermittent fasting during cancer treatment is experimental. Please consult an expert and intimate your treating medical team.')}
                  </p>
                  <button
                    onClick={() => setFastingStep(2)}
                    className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs uppercase shadow-sm transition-all"
                  >
                    {t('common.next', 'Next')}
                  </button>
                </>
              ) : (
                <>
                  <div className="h-12 w-12 rounded-full bg-indigo-50 dark:bg-indigo-950/30 flex items-center justify-center mx-auto text-2xl text-indigo-500">
                    🩺
                  </div>
                  <h3 className="text-lg font-black text-slate-800 dark:text-slate-100">{t('fasting.consultExpertTitle', 'Consult Our Expert')}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {t('fasting.cancerWarningDesc', 'We highly recommend consulting our medical expert before initiating any fasting regimen during active cancer treatment.')}
                  </p>

                  {/* Expert Profile Card */}
                  <div className="bg-slate-50 dark:bg-slate-800/50 border border-slate-150 dark:border-slate-800 rounded-2xl p-3 text-left flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center font-bold text-indigo-700 dark:text-indigo-300">
                      MR
                    </div>
                    <div>
                      <h5 className="text-xs font-bold text-slate-800 dark:text-slate-200">{t('fasting.medicalTeam', 'MitoReboot Medical Team')}</h5>
                      <p className="text-[10px] text-slate-400">{t('fasting.medicalTeamDesc', 'Oncology & Metabolic Nutrition Experts')}</p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 pt-2">
                    <button
                      onClick={() => {
                        setShowFastingDisclaimer(false);
                        handleBookAppt('Fasting Consultation with Medical Team');
                      }}
                      className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs uppercase shadow-sm transition-all"
                    >
                      {t('fasting.btnConsultExpert', 'CONSULT EXPERT')}
                    </button>
                    <button
                      onClick={() => {
                        setShowFastingDisclaimer(false);
                        setShowTugOfWar(false);
                      }}
                      className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs uppercase shadow-sm transition-all"
                    >
                      {t('fasting.btnStartFasting', 'START FASTING')}
                    </button>
                    <button
                      onClick={() => setShowFastingDisclaimer(false)}
                      className="w-full py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-350 font-bold rounded-xl text-xs transition-all"
                    >
                      {t('common.cancel', 'Cancel')}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Full View Chart Modal */}
        {/* Full View Chart Modal - Clean, Neat & Modern Layout */}
        {showChartFullViewModal && (
          <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
            <div className="relative w-full max-w-4xl my-auto bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-4 sm:p-6 overflow-hidden flex flex-col max-h-[92vh]">
              {/* Modal Header */}
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3 mb-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="w-9 h-9 rounded-xl bg-indigo-500/10 dark:bg-indigo-500/20 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
                    <Scale className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white leading-tight">
                        Cellular Rhythm & Force Trajectory
                      </h3>
                      {/* <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/60 shrink-0 whitespace-nowrap">
                      Full View
                    </span> */}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      Lifestyle Stress load vs Restorative Defense breakdown
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowChartFullViewModal(false)}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal Controls Bar - Clean, Compact 2-row layout */}
              <div className="bg-slate-50/90 dark:bg-slate-800/40 p-2.5 rounded-2xl border border-slate-200/70 dark:border-slate-700/60 mb-3 space-y-2 shrink-0">
                {/* Row 1: Periods & Display Mode */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  {/* Period Selectors */}
                  <div className="flex items-center gap-0.5 bg-white dark:bg-slate-800 p-0.5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs">
                    {(['today', 'weekly', 'monthly', 'yearly'] as const).map((period) => (
                      <button
                        key={period}
                        type="button"
                        onClick={() => { setTimePeriod(period); setSelectedChartDayIndex(null); }}
                        className={`px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${timePeriod === period
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                          }`}
                      >
                        {period === 'today' ? 'Today' : period === 'weekly' ? '7 Days' : period === 'monthly' ? '30 Days' : '1 Year'}
                      </button>
                    ))}
                  </div>

                  {/* Chart Mode */}
                  <div className="flex items-center gap-0.5 bg-white dark:bg-slate-800 p-0.5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs">
                    {(['capsules', 'bars', 'line'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setChartDisplayMode(mode)}
                        className={`px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold capitalize transition-all cursor-pointer whitespace-nowrap ${chartDisplayMode === mode
                            ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                          }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Row 2: Force Filter Pills & Quick Legend */}
                <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5 border-t border-slate-200/50 dark:border-slate-700/40">
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => setForcesView('all')}
                      className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-extrabold transition-all cursor-pointer whitespace-nowrap ${forcesView === 'all'
                          ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-300 shadow-2xs'
                          : 'border-transparent text-slate-500 hover:text-slate-700'
                        }`}
                    >
                      All Forces
                    </button>
                    <button
                      type="button"
                      onClick={() => setForcesView('repair')}
                      className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-extrabold transition-all flex items-center gap-1 cursor-pointer whitespace-nowrap ${forcesView === 'repair'
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 shadow-2xs'
                          : 'border-transparent text-slate-500 hover:text-slate-700'
                        }`}
                    >
                      <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_4px_rgba(16,185,129,0.7)]" />
                      <span>Repair Habits</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setForcesView('damage')}
                      className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-extrabold transition-all flex items-center gap-1 cursor-pointer whitespace-nowrap ${forcesView === 'damage'
                          ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-300 shadow-2xs'
                          : 'border-transparent text-slate-500 hover:text-slate-700'
                        }`}
                    >
                      <span className="w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_4px_rgba(244,63,94,0.7)]" />
                      <span>Stress Indicators</span>
                    </button>
                  </div>

                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    {cellularTrendData.chartData.filter(c => c.isLogged).length} of {cellularTrendData.chartData.length} scored
                  </div>
                </div>
              </div>

              {/* Scrollable Content inside modal */}
              <div className="flex-1 overflow-y-auto pr-0.5 space-y-3.5">
                {/* 4 Compact KPI Summary Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/40">
                    <span className="text-[9.5px] font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">Total Repair</span>
                    <div className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                      {timePeriod === 'today' ? repairCount : Math.round(cellularTrendData.chartData.reduce((acc, c) => acc + (c.repair || 0), 0))}
                    </div>
                    <span className="text-[9.5px] text-emerald-700/80 font-medium">Restorative habits</span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200/80 dark:border-rose-800/40">
                    <span className="text-[9.5px] font-bold text-rose-800 dark:text-rose-300 uppercase tracking-wider">Total Stress</span>
                    <div className="text-xl font-black text-rose-600 dark:text-rose-400 mt-0.5">
                      {timePeriod === 'today' ? damageCount : Math.round(cellularTrendData.chartData.reduce((acc, c) => acc + (c.damage || 0), 0))}
                    </div>
                    <span className="text-[9.5px] text-rose-700/80 font-medium">Stress triggers</span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/20 border border-indigo-200/80 dark:border-indigo-800/40">
                    <span className="text-[9.5px] font-bold text-indigo-800 dark:text-indigo-300 uppercase tracking-wider">Net Margin</span>
                    <div className="text-xl font-black text-indigo-600 dark:text-indigo-400 mt-0.5">
                      {timePeriod === 'today'
                        ? (repairCount - damageCount >= 0 ? `+${repairCount - damageCount}` : `${repairCount - damageCount}`)
                        : (Number(cellularTrendData.avgRepair) - Number(cellularTrendData.avgDamage) >= 0
                          ? `+${Math.round((Number(cellularTrendData.avgRepair) - Number(cellularTrendData.avgDamage)) * 10) / 10}`
                          : `${Math.round((Number(cellularTrendData.avgRepair) - Number(cellularTrendData.avgDamage)) * 10) / 10}`)}
                    </div>
                    <span className="text-[9.5px] text-indigo-700/80 font-medium">Cellular trajectory</span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                    <span className="text-[9.5px] font-bold text-slate-500 uppercase tracking-wider">Consistency</span>
                    <div className="text-xl font-black text-slate-800 dark:text-white mt-0.5">
                      {cellularTrendData.chartData.filter(c => c.isLogged).length} / {cellularTrendData.chartData.length}
                    </div>
                    <span className="text-[9.5px] text-slate-400 font-medium">Days check-ins logged</span>
                  </div>
                </div>

                {/* Full View Content Canvas: Switches between Capsules, Bars, and Line */}
                {chartDisplayMode === 'capsules' ? (
                  <div className="w-full bg-slate-50/50 dark:bg-slate-800/30 rounded-2xl p-3 border border-slate-200/80 dark:border-slate-700/80">
                    <div
                      ref={fullViewScrollRef}
                      className="w-full overflow-x-auto scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-700 pb-2"
                    >
                      {timePeriod === 'today' ? (
                        cellularTrendData.chartData.length === 0 ? (
                          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                            No check-ins recorded yet today. Complete daily check-in to track cellular balance.
                          </div>
                        ) : (
                          <div className="w-full flex items-center justify-center gap-3 sm:gap-6 py-2 flex-wrap">
                            {cellularTrendData.chartData.map((checkin, idx) => {
                              const isSelected = selectedChartDayIndex === idx || (selectedChartDayIndex === null && idx === cellularTrendData.chartData.length - 1);
                              const repairVal = checkin.repair || 0;
                              const damageVal = checkin.damage || 0;
                              const netVal = checkin.net ?? (repairVal - damageVal);
                              const todayMax = Math.max(2, ...cellularTrendData.chartData.map(c => Math.max(c.repair || 0, c.damage || 0)));
                              const damageHeightPct = damageVal > 0 ? Math.min(100, Math.max(26, Math.round((damageVal / todayMax) * 100))) : 0;
                              const repairHeightPct = repairVal > 0 ? Math.min(100, Math.max(26, Math.round((repairVal / todayMax) * 100))) : 0;

                              return (
                                <button
                                  key={checkin.dateStr || idx}
                                  type="button"
                                  onClick={() => setSelectedChartDayIndex(idx)}
                                  className={`group relative min-w-[110px] sm:min-w-[140px] max-w-[180px] flex-1 flex flex-col items-center justify-between rounded-2xl p-3 transition-all cursor-pointer select-none ${isSelected
                                      ? 'bg-indigo-50/90 dark:bg-indigo-950/50 ring-2 ring-indigo-500 shadow-md -translate-y-1'
                                      : 'bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-800 hover:border-slate-300'
                                    }`}
                                >
                                  <div className="flex flex-col items-center">
                                    <span className={`text-[10px] font-black uppercase tracking-wider ${isSelected ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500'}`}>
                                      Check-in #{idx + 1}
                                    </span>
                                    <span className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100 mt-0.5">
                                      {checkin.label}
                                    </span>
                                  </div>

                                  <div className="w-full h-32 sm:h-36 my-2 flex items-end justify-center">
                                    <div className="w-full max-w-[50px] sm:max-w-[56px] h-full rounded-2xl bg-slate-100 dark:bg-slate-800/80 p-1 flex items-end justify-center gap-1 overflow-hidden shadow-inner border border-slate-200/60 dark:border-slate-700/60">
                                      {repairVal > 0 && (forcesView === 'all' || forcesView === 'repair') && (
                                        <div
                                          style={{ height: `${repairHeightPct}%` }}
                                          className={`${damageVal > 0 && forcesView === 'all' ? 'w-1/2' : 'w-full'} rounded-xl bg-gradient-to-t from-emerald-600 to-emerald-400 shadow-[0_2px_8px_rgba(16,185,129,0.4)] flex flex-col items-center justify-start pt-1`}
                                        >
                                          <span className="text-[9px] font-black text-white">{repairVal}</span>
                                        </div>
                                      )}
                                      {damageVal > 0 && (forcesView === 'all' || forcesView === 'damage') && (
                                        <div
                                          style={{ height: `${damageHeightPct}%` }}
                                          className={`${repairVal > 0 && forcesView === 'all' ? 'w-1/2' : 'w-full'} rounded-xl bg-gradient-to-t from-rose-600 to-rose-400 shadow-[0_2px_8px_rgba(244,63,94,0.4)] flex flex-col items-center justify-start pt-1`}
                                        >
                                          <span className="text-[9px] font-black text-white">{damageVal}</span>
                                        </div>
                                      )}
                                      {repairVal === 0 && damageVal === 0 && (
                                        <div className="w-full h-2.5 rounded-full bg-slate-300 dark:bg-slate-600 self-center" />
                                      )}
                                    </div>
                                  </div>

                                  <div className="w-full flex justify-center">
                                    <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-black tracking-tight leading-none ${netVal > 0
                                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25'
                                        : netVal < 0
                                          ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/25'
                                          : 'bg-slate-200/80 text-slate-700 dark:text-slate-300'
                                      }`}>
                                      {netVal > 0 ? `+${netVal} Net Repair` : netVal < 0 ? `${netVal} Net Stress` : '0 Balanced'}
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )
                      ) : timePeriod === 'weekly' ? (
                        <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5 py-1">
                          {cellularTrendData.chartData.map((dayItem, idx) => {
                            const isSelected = selectedChartDayIndex === idx || (selectedChartDayIndex === null && activeSelectedDay?.dateStr === dayItem.dateStr);
                            const [weekday, dayNum] = (dayItem.label || '').split(' ');
                            const isLogged = dayItem.isLogged;
                            const repairVal = dayItem.repair || 0;
                            const damageVal = dayItem.damage || 0;
                            const netVal = (dayItem.net ?? 0);
                            const weeklyMax = Math.max(2, ...cellularTrendData.chartData.map(c => Math.max(c.repair || 0, c.damage || 0)));
                            const damageHeightPct = isLogged && damageVal > 0 ? Math.min(100, Math.max(26, Math.round((damageVal / weeklyMax) * 100))) : 0;
                            const repairHeightPct = isLogged && repairVal > 0 ? Math.min(100, Math.max(26, Math.round((repairVal / weeklyMax) * 100))) : 0;

                            return (
                              <button
                                key={dayItem.dateStr || idx}
                                type="button"
                                onClick={() => setSelectedChartDayIndex(idx)}
                                className={`group relative flex flex-col items-center justify-between rounded-2xl p-2 transition-all cursor-pointer select-none ${isSelected
                                    ? 'bg-indigo-50/90 dark:bg-indigo-950/50 ring-2 ring-indigo-500 shadow-md -translate-y-1'
                                    : 'bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-800 hover:border-slate-300'
                                  }`}
                              >
                                <div className="flex flex-col items-center">
                                  <span className={`text-[10px] font-black uppercase tracking-wider ${isSelected ? 'text-indigo-600' : isLogged ? 'text-slate-800 dark:text-slate-100' : 'text-slate-400'}`}>
                                    {weekday}
                                  </span>
                                  <span className={`text-xs font-black mt-0.5 ${isSelected ? 'text-indigo-700' : isLogged ? 'text-slate-900 dark:text-white' : 'text-slate-400'}`}>
                                    {dayNum}
                                  </span>
                                </div>

                                <div className="w-full h-32 sm:h-36 my-2 flex items-end justify-center">
                                  {isLogged ? (
                                    <div className="w-full max-w-[40px] sm:max-w-[48px] h-full rounded-2xl bg-slate-100 dark:bg-slate-800/80 p-1 flex items-end justify-center gap-1 overflow-hidden shadow-inner border border-slate-200/60 dark:border-slate-700/60">
                                      {repairVal > 0 && (forcesView === 'all' || forcesView === 'repair') && (
                                        <div style={{ height: `${repairHeightPct}%` }} className={`${damageVal > 0 && forcesView === 'all' ? 'w-1/2' : 'w-full'} rounded-xl bg-gradient-to-t from-emerald-600 to-emerald-400 flex flex-col items-center justify-start pt-1`}>
                                          <span className="text-[9px] font-black text-white">{repairVal}</span>
                                        </div>
                                      )}
                                      {damageVal > 0 && (forcesView === 'all' || forcesView === 'damage') && (
                                        <div style={{ height: `${damageHeightPct}%` }} className={`${repairVal > 0 && forcesView === 'all' ? 'w-1/2' : 'w-full'} rounded-xl bg-gradient-to-t from-rose-600 to-rose-400 flex flex-col items-center justify-start pt-1`}>
                                          <span className="text-[9px] font-black text-white">{damageVal}</span>
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <div className="w-full max-w-[40px] sm:max-w-[48px] h-full rounded-2xl border border-dashed border-slate-200 dark:border-slate-700/70 bg-slate-50/50 dark:bg-slate-800/20 flex flex-col items-center justify-center gap-1">
                                      <span className="text-slate-300 font-black text-xs">—</span>
                                      <span className="text-[8px] font-bold text-slate-400 uppercase">Rest</span>
                                    </div>
                                  )}
                                </div>

                                <div className="w-full flex justify-center">
                                  {isLogged ? (
                                    <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-black leading-none ${netVal > 0 ? 'bg-emerald-500/15 text-emerald-700' : netVal < 0 ? 'bg-rose-500/15 text-rose-700' : 'bg-slate-200 text-slate-700'}`}>
                                      {netVal > 0 ? `+${netVal}` : netVal}
                                    </span>
                                  ) : (
                                    <span className="text-[10px] font-bold text-slate-300">•</span>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      ) : timePeriod === 'monthly' ? (
                        <div style={{ minWidth: Math.max(860, cellularTrendData.chartData.length * 30) }} className="flex items-center gap-2 py-1">
                          {cellularTrendData.chartData.map((dayItem, idx) => {
                            const isSelected = selectedChartDayIndex === idx || (selectedChartDayIndex === null && activeSelectedDay?.dateStr === dayItem.dateStr);
                            const isLogged = dayItem.isLogged;
                            const repairVal = dayItem.repair || 0;
                            const damageVal = dayItem.damage || 0;
                            const netVal = (dayItem.net ?? 0);
                            const monthlyMax = Math.max(2, ...cellularTrendData.chartData.map(c => Math.max(c.repair || 0, c.damage || 0)));
                            const damageHeightPct = isLogged && damageVal > 0 ? Math.min(100, Math.max(26, Math.round((damageVal / monthlyMax) * 100))) : 0;
                            const repairHeightPct = isLogged && repairVal > 0 ? Math.min(100, Math.max(26, Math.round((repairVal / monthlyMax) * 100))) : 0;

                            return (
                              <button
                                key={dayItem.dateStr || idx}
                                type="button"
                                onClick={() => setSelectedChartDayIndex(idx)}
                                className={`group relative flex-1 min-w-[26px] max-w-[34px] flex flex-col items-center justify-between rounded-xl p-1 transition-all cursor-pointer select-none ${isSelected
                                    ? 'bg-indigo-50/90 dark:bg-indigo-950/50 ring-2 ring-indigo-500 shadow-md -translate-y-1'
                                    : 'bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-800 hover:border-slate-300'
                                  }`}
                              >
                                <span className={`text-[8px] font-extrabold truncate ${isSelected ? 'text-indigo-600 font-black' : isLogged ? 'text-slate-800' : 'text-slate-400'}`}>
                                  {dayItem.label.split(' ')[0]}
                                </span>

                                <div className="w-full h-28 my-1 flex items-end justify-center">
                                  {isLogged ? (
                                    <div className="w-6 h-full rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 flex items-end justify-center gap-0.5 overflow-hidden border border-slate-200/60 dark:border-slate-700/60">
                                      {repairVal > 0 && (
                                        <div style={{ height: `${repairHeightPct}%` }} className="w-full rounded-md bg-gradient-to-t from-emerald-600 to-emerald-400 flex items-center justify-center pt-0.5">
                                          <span className="text-[7.5px] font-black text-white">{repairVal}</span>
                                        </div>
                                      )}
                                      {damageVal > 0 && (
                                        <div style={{ height: `${damageHeightPct}%` }} className="w-full rounded-md bg-gradient-to-t from-rose-600 to-rose-400 flex items-center justify-center pt-0.5">
                                          <span className="text-[7.5px] font-black text-white">{damageVal}</span>
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <div className="w-6 h-full rounded-xl border border-dashed border-slate-200 dark:border-slate-700/60 flex flex-col items-center justify-center gap-0.5">
                                      <span className="text-slate-300 font-bold text-xs">—</span>
                                    </div>
                                  )}
                                </div>

                                <div className="w-full flex justify-center">
                                  {isLogged ? (
                                    <span className={`px-1 py-0.5 rounded text-[8px] font-black leading-none ${netVal > 0 ? 'bg-emerald-500/15 text-emerald-700' : netVal < 0 ? 'bg-rose-500/15 text-rose-700' : 'bg-slate-200 text-slate-700'}`}>
                                      {netVal > 0 ? `+${netVal}` : netVal}
                                    </span>
                                  ) : (
                                    <span className="text-[9px] text-slate-300">•</span>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-1.5 sm:gap-2 py-1">
                          {cellularTrendData.chartData.map((monthItem, idx) => {
                            const isSelected = selectedChartDayIndex === idx || (selectedChartDayIndex === null && activeSelectedDay?.dateStr === monthItem.dateStr);
                            const isLogged = monthItem.isLogged;
                            const repairVal = monthItem.repair || 0;
                            const damageVal = monthItem.damage || 0;
                            const netVal = (monthItem.net ?? 0);
                            const yearlyMax = Math.max(2, ...cellularTrendData.chartData.map(c => Math.max(c.repair || 0, c.damage || 0)));
                            const damageHeightPct = isLogged && damageVal > 0 ? Math.min(100, Math.max(26, Math.round((damageVal / yearlyMax) * 100))) : 0;
                            const repairHeightPct = isLogged && repairVal > 0 ? Math.min(100, Math.max(26, Math.round((repairVal / yearlyMax) * 100))) : 0;

                            return (
                              <button
                                key={monthItem.dateStr || idx}
                                type="button"
                                onClick={() => setSelectedChartDayIndex(idx)}
                                className={`group relative flex flex-col items-center justify-between rounded-2xl p-2 transition-all cursor-pointer ${isSelected
                                    ? 'bg-indigo-50/90 dark:bg-indigo-950/50 ring-2 ring-indigo-500 shadow-md -translate-y-1'
                                    : 'bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-800 hover:border-slate-300'
                                  }`}
                              >
                                <span className={`text-[10px] font-black uppercase tracking-wider ${isSelected ? 'text-indigo-600 font-black' : isLogged ? 'text-slate-900 dark:text-white' : 'text-slate-400'}`}>
                                  {monthItem.label}
                                </span>

                                <div className="w-full h-28 sm:h-32 my-1.5 flex items-end justify-center">
                                  {isLogged ? (
                                    <div className="w-full max-w-[34px] h-full rounded-2xl bg-slate-100 dark:bg-slate-800/80 p-1 flex items-end justify-center gap-1 overflow-hidden border border-slate-200/60 dark:border-slate-700/60 shadow-inner">
                                      {repairVal > 0 && (
                                        <div style={{ height: `${repairHeightPct}%` }} className={`${damageVal > 0 ? 'w-1/2' : 'w-full'} rounded-xl bg-gradient-to-t from-emerald-600 to-emerald-400 flex flex-col items-center justify-start pt-1`}>
                                          <span className="text-[9px] font-black text-white">{repairVal}</span>
                                        </div>
                                      )}
                                      {damageVal > 0 && (
                                        <div style={{ height: `${damageHeightPct}%` }} className={`${repairVal > 0 ? 'w-1/2' : 'w-full'} rounded-xl bg-gradient-to-t from-rose-600 to-rose-400 flex flex-col items-center justify-start pt-1`}>
                                          <span className="text-[9px] font-black text-white">{damageVal}</span>
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <div className="w-full max-w-[34px] h-full rounded-2xl border border-dashed border-slate-200 dark:border-slate-700/70 bg-slate-50/50 dark:bg-slate-800/20 flex flex-col items-center justify-center gap-1">
                                      <span className="text-slate-300 font-black text-xs">—</span>
                                      <span className="text-[7.5px] font-bold text-slate-400 uppercase">Rest</span>
                                    </div>
                                  )}
                                </div>

                                <div className="w-full flex justify-center">
                                  {isLogged ? (
                                    <span className={`px-1.5 py-0.5 rounded-md text-[9px] font-black tracking-tight leading-none ${netVal > 0 ? 'bg-emerald-500/15 text-emerald-700' : netVal < 0 ? 'bg-rose-500/15 text-rose-700' : 'bg-slate-200 text-slate-700'}`}>
                                      {netVal > 0 ? `+${netVal}` : netVal}
                                    </span>
                                  ) : (
                                    <span className="text-[10px] font-bold text-slate-300">•</span>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  /* Large Chart Canvas (Bars or Line) with Horizontal Scrolling & Auto-scroll */
                  <div className="w-full bg-slate-50/50 dark:bg-slate-800/30 rounded-2xl p-3 border border-slate-200/80 dark:border-slate-700/80">
                    <div
                      ref={fullViewScrollRef}
                      className="w-full overflow-x-auto scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-700 pb-2"
                    >
                      <div style={{ minWidth: timePeriod === 'monthly' ? Math.max(820, cellularTrendData.chartData.length * 28) : (timePeriod === 'yearly' ? 560 : '100%'), height: 304 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <ComposedChart
                            data={cellularTrendData.chartData}
                            margin={{ top: 18, right: 16, left: -20, bottom: timePeriod === 'weekly' ? 28 : (timePeriod === 'today' ? 12 : 10) }}
                            onClick={(e: any) => {
                              if (e && e.activeTooltipIndex !== undefined) {
                                setSelectedChartDayIndex(e.activeTooltipIndex);
                              }
                            }}
                          >
                            <defs>
                              <linearGradient id="fvRepairBarGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#10b981" stopOpacity={1} />
                                <stop offset="100%" stopColor="#059669" stopOpacity={0.9} />
                              </linearGradient>
                              <linearGradient id="fvDamageBarGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#f43f5e" stopOpacity={1} />
                                <stop offset="100%" stopColor="#e11d48" stopOpacity={0.9} />
                              </linearGradient>
                              <linearGradient id="fvRepairTrendGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#10b981" stopOpacity={0.4} />
                                <stop offset="70%" stopColor="#10b981" stopOpacity={0.08} />
                                <stop offset="100%" stopColor="#10b981" stopOpacity={0.0} />
                              </linearGradient>
                              <linearGradient id="fvDamageTrendGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#f43f5e" stopOpacity={0.38} />
                                <stop offset="70%" stopColor="#f43f5e" stopOpacity={0.06} />
                                <stop offset="100%" stopColor="#f43f5e" stopOpacity={0.0} />
                              </linearGradient>
                              <linearGradient id="fvUnscoredFrostedGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#f8fafc" stopOpacity={0.85} />
                                <stop offset="60%" stopColor="#f1f5f9" stopOpacity={0.55} />
                                <stop offset="100%" stopColor="#e2e8f0" stopOpacity={0.35} />
                              </linearGradient>
                              <filter id="fvGlowRose" x="-20%" y="-20%" width="140%" height="140%">
                                <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#f43f5e" floodOpacity="0.3" />
                              </filter>
                              <filter id="fvGlowEmerald" x="-20%" y="-20%" width="140%" height="140%">
                                <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#10b981" floodOpacity="0.3" />
                              </filter>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" strokeOpacity={0.6} />
                            <XAxis
                              dataKey="label"
                              tickLine={false}
                              axisLine={false}
                              interval={timePeriod === 'monthly' ? 4 : 0}
                              tick={(props: any) => {
                                const { x, y, payload } = props;
                                const item = cellularTrendData.chartData[payload.index];
                                if (!item) return null;
                                const isSelected = selectedChartDayIndex === payload.index;
                                const isLogged = item.isLogged;
                                const labelParts = (item.label || '').split(' ');
                                const weekday = labelParts[0] || item.label;
                                const dayNumber = labelParts[1] || '';

                                if (timePeriod === 'weekly') {
                                  return (
                                    <g transform={`translate(${x},${y})`}>
                                      <text
                                        x={0}
                                        y={11}
                                        textAnchor="middle"
                                        fontSize={10}
                                        fontWeight={isSelected ? 900 : isLogged ? 700 : 500}
                                        fill={isSelected ? '#4f46e5' : isLogged ? '#1e293b' : '#94a3b8'}
                                      >
                                        {weekday}
                                      </text>
                                      {dayNumber && (
                                        <text
                                          x={0}
                                          y={22}
                                          textAnchor="middle"
                                          fontSize={10.5}
                                          fontWeight={isSelected ? 900 : isLogged ? 800 : 600}
                                          fill={isSelected ? '#4338ca' : isLogged ? '#0f172a' : '#94a3b8'}
                                        >
                                          {dayNumber}
                                        </text>
                                      )}
                                      {isLogged ? (
                                        <circle
                                          cx={0}
                                          cy={31}
                                          r={2.5}
                                          fill={item.net >= 0 ? '#10b981' : '#f43f5e'}
                                        />
                                      ) : (
                                        <g>
                                          <rect
                                            x={-16}
                                            y={25}
                                            width={32}
                                            height={12}
                                            rx={6}
                                            fill="#f1f5f9"
                                            stroke="#cbd5e1"
                                            strokeWidth={0.8}
                                            strokeDasharray="2 1.5"
                                          />
                                          <text
                                            x={0}
                                            y={33.5}
                                            textAnchor="middle"
                                            fontSize={6.5}
                                            fontWeight={800}
                                            fill="#94a3b8"
                                            letterSpacing="0.04em"
                                          >
                                            REST
                                          </text>
                                        </g>
                                      )}
                                    </g>
                                  );
                                }

                                return (
                                  <text
                                    x={x}
                                    y={y + 12}
                                    textAnchor="middle"
                                    fontSize={9.5}
                                    fontWeight={isLogged ? 700 : 500}
                                    fill={isLogged ? '#334155' : '#94a3b8'}
                                  >
                                    {item.label}
                                  </text>
                                );
                              }}
                            />
                            <YAxis
                              tickLine={false}
                              axisLine={false}
                              tick={{ fontSize: 9.5, fill: '#94a3b8', fontWeight: 600 }}
                              allowDecimals={false}
                              domain={[0, (dataMax: number) => Math.max(2, Math.ceil(dataMax + 0.5))]}
                            />
                            <RechartsTooltip
                              cursor={{ fill: 'rgba(99, 102, 241, 0.06)', radius: 8 }}
                              wrapperStyle={{ pointerEvents: 'none', zIndex: 1000 }}
                              isAnimationActive={false}
                              content={({ active, payload }) => {
                                if (active && payload && payload.length) {
                                  const data = payload[0].payload;
                                  if (!data.isLogged) {
                                    return (
                                      <div className="bg-slate-900/95 dark:bg-slate-800/95 backdrop-blur-md border border-slate-700/80 rounded-2xl p-3.5 shadow-2xl text-xs text-white z-50 min-w-[200px]">
                                        <div className="font-bold text-slate-200 border-b border-slate-700/60 pb-2 mb-2 flex items-center justify-between gap-3">
                                          <span>{data.fullDate || data.label}</span>
                                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-slate-700/80 text-slate-300 border border-slate-600/60">
                                            Not Scored
                                          </span>
                                        </div>
                                        <p className="text-[11px] text-slate-300 py-0.5 flex items-center gap-2">
                                          <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0" />
                                          <span>No habit check-in recorded</span>
                                        </p>
                                      </div>
                                    );
                                  }
                                  const netValue = Math.round(data.net || 0);
                                  return (
                                    <div className="bg-slate-900/95 dark:bg-slate-800/95 backdrop-blur-md border border-slate-700/80 rounded-2xl p-3.5 shadow-2xl text-xs text-white z-50 min-w-[200px]">
                                      <div className="font-bold text-slate-200 border-b border-slate-700/60 pb-2 mb-2 flex items-center justify-between gap-3">
                                        <span>{data.fullDate || data.label}</span>
                                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${netValue > 0
                                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                            : netValue < 0
                                              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                              : 'bg-slate-700/80 text-slate-300 border border-slate-600/60'
                                          }`}>
                                          {netValue > 0 ? `+${netValue} Net Repair` : netValue < 0 ? `${netValue} Net Stress` : '0 Balanced'}
                                        </span>
                                      </div>
                                      <div className="flex items-center justify-between gap-4 text-emerald-400 font-bold py-0.5">
                                        <span className="flex items-center gap-1.5">
                                          <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.9)] shrink-0" />
                                          <span>Repair habits:</span>
                                        </span>
                                        <span className="font-black text-white">{Math.round(data.repair || 0)} {timePeriod === 'today' ? 'logged' : 'habits'}</span>
                                      </div>
                                      <div className="flex items-center justify-between gap-4 text-rose-400 font-bold py-0.5 mt-0.5">
                                        <span className="flex items-center gap-1.5">
                                          <span className="w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.9)] shrink-0" />
                                          <span>Stress indicators:</span>
                                        </span>
                                        <span className="font-black text-white">{Math.round(data.damage || 0)} {timePeriod === 'today' ? 'logged' : 'indicators'}</span>
                                      </div>
                                    </div>
                                  );
                                }
                                return null;
                              }}
                            />
                            {/* Unscored frosted pillar */}
                            <Bar
                              dataKey="unscoredPillar"
                              name="Not Scored"
                              barSize={timePeriod === 'today' ? 28 : (timePeriod === 'monthly' ? 8 : (timePeriod === 'yearly' ? 14 : 34))}
                              shape={(props: any) => {
                                const { x, y, width, height, payload } = props;
                                if (payload.isLogged || !payload.unscoredPillar) return null;
                                const isWeekly = timePeriod === 'weekly';
                                const isMonthly = timePeriod === 'monthly';

                                const pillarW = isWeekly
                                  ? Math.min(36, Math.max(24, width * 0.72))
                                  : isMonthly
                                    ? Math.min(8, Math.max(5, width * 0.65))
                                    : Math.min(18, Math.max(12, width * 0.7));
                                const pillarX = x + (width - pillarW) / 2;
                                const pillarH = height;
                                const pillarY = y;
                                const radius = isMonthly ? 4 : 10;

                                return (
                                  <g className="cursor-pointer transition-opacity hover:opacity-100">
                                    <rect
                                      x={pillarX}
                                      y={pillarY}
                                      width={pillarW}
                                      height={pillarH}
                                      rx={radius}
                                      ry={radius}
                                      fill="url(#fvUnscoredFrostedGrad)"
                                      stroke="#cbd5e1"
                                      strokeWidth={1.2}
                                      strokeDasharray={isMonthly ? "2 2" : "3 3"}
                                    />
                                    {!isMonthly && pillarW >= 22 && pillarH >= 38 && (
                                      <g transform={`translate(${pillarX + pillarW / 2}, ${pillarY + pillarH / 2})`}>
                                        <line x1={-5} y1={-12} x2={5} y2={-12} stroke="#94a3b8" strokeWidth={1.5} strokeLinecap="round" />
                                        <text
                                          x={0}
                                          y={3}
                                          textAnchor="middle"
                                          fontSize={8}
                                          fontWeight={800}
                                          fill="#94a3b8"
                                          letterSpacing="0.08em"
                                        >
                                          REST
                                        </text>
                                        <circle cx={0} cy={14} r={2} fill="#94a3b8" opacity={0.7} />
                                      </g>
                                    )}
                                  </g>
                                );
                              }}
                            />
                            {chartDisplayMode === 'bars' ? (
                              <>
                                {(forcesView === 'all' || forcesView === 'repair') && (
                                  <Bar
                                    dataKey="repair"
                                    name="Repair habits"
                                    fill="url(#fvRepairBarGrad)"
                                    radius={[8, 8, 4, 4]}
                                    barSize={timePeriod === 'today' ? (cellularTrendData.chartData.length === 1 ? 36 : 28) : (timePeriod === 'monthly' ? 7 : (timePeriod === 'yearly' ? 14 : 22))}
                                    filter="url(#fvGlowEmerald)"
                                  />
                                )}
                                {(forcesView === 'all' || forcesView === 'damage') && (
                                  <Bar
                                    dataKey="damage"
                                    name="Stress indicators"
                                    fill="url(#fvDamageBarGrad)"
                                    radius={[8, 8, 4, 4]}
                                    barSize={timePeriod === 'today' ? (cellularTrendData.chartData.length === 1 ? 36 : 28) : (timePeriod === 'monthly' ? 7 : (timePeriod === 'yearly' ? 14 : 22))}
                                    filter="url(#fvGlowRose)"
                                  />
                                )}
                              </>
                            ) : (
                              <>
                                {(forcesView === 'all' || forcesView === 'repair') && (
                                  <Area
                                    type="monotone"
                                    dataKey="repair"
                                    name="Repair habits"
                                    stroke="#10b981"
                                    strokeWidth={3}
                                    fillOpacity={1}
                                    fill="url(#fvRepairTrendGrad)"
                                    connectNulls={true}
                                    dot={(dotProps: any) => {
                                      const { cx, cy, payload } = dotProps;
                                      if (!payload || !payload.isLogged || payload.repair === null || payload.repair === undefined) return <circle key={`fv-r-empty-${cx}`} r={0} />;
                                      const isOverlapping = forcesView === 'all' && payload.repair === payload.damage;
                                      const drawX = isOverlapping ? cx - 4 : cx;
                                      return (
                                        <circle
                                          key={`fv-r-${cx}-${cy}`}
                                          cx={drawX}
                                          cy={cy}
                                          r={isOverlapping ? 5 : 4.5}
                                          fill="#10b981"
                                          stroke="#ffffff"
                                          strokeWidth={2}
                                          className="drop-shadow-xs cursor-pointer"
                                        />
                                      );
                                    }}
                                    activeDot={{ r: 6.5, strokeWidth: 2.5, fill: '#10b981', stroke: '#fff' }}
                                  />
                                )}
                                {(forcesView === 'all' || forcesView === 'damage') && (
                                  <Area
                                    type="monotone"
                                    dataKey="damage"
                                    name="Stress indicators"
                                    stroke="#f43f5e"
                                    strokeWidth={3}
                                    fillOpacity={1}
                                    fill="url(#fvDamageTrendGrad)"
                                    connectNulls={true}
                                    dot={(dotProps: any) => {
                                      const { cx, cy, payload } = dotProps;
                                      if (!payload || !payload.isLogged || payload.damage === null || payload.damage === undefined) return <circle key={`fv-d-empty-${cx}`} r={0} />;
                                      const isOverlapping = forcesView === 'all' && payload.repair === payload.damage;
                                      const drawX = isOverlapping ? cx + 4 : cx;
                                      return (
                                        <circle
                                          key={`fv-d-${cx}-${cy}`}
                                          cx={drawX}
                                          cy={cy}
                                          r={isOverlapping ? 5 : 4.5}
                                          fill="#f43f5e"
                                          stroke="#ffffff"
                                          strokeWidth={2}
                                          className="drop-shadow-xs cursor-pointer"
                                        />
                                      );
                                    }}
                                    activeDot={{ r: 6.5, strokeWidth: 2.5, fill: '#f43f5e', stroke: '#fff' }}
                                  />
                                )}
                              </>
                            )}
                          </ComposedChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>
                )}

                {/* Day-by-Day Historical Inspection List - Clean, Neat Single-Line Rows */}
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-2xs">
                  <div className="bg-slate-100/90 dark:bg-slate-800/90 px-4 py-2.5 flex items-center justify-between text-xs font-black text-slate-700 dark:text-slate-200">
                    <span>Day-by-Day Historical Breakdown</span>
                    <span className="text-[10px] font-bold text-slate-500">{cellularTrendData.chartData.length} records</span>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/60 max-h-56 overflow-y-auto">
                    {cellularTrendData.chartData.slice().reverse().map((dayItem, dIdx) => (
                      <div
                        key={dayItem.dateStr || dIdx}
                        onClick={() => setSelectedChartDayIndex(cellularTrendData.chartData.length - 1 - dIdx)}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${dayItem.isLogged ? 'bg-emerald-500 shadow-[0_0_5px_rgba(16,185,129,0.8)]' : 'bg-slate-300 dark:bg-slate-600'}`} />
                          <span className="font-extrabold text-slate-800 dark:text-slate-100 truncate">{dayItem.fullDate || dayItem.label}</span>
                          {!dayItem.isLogged && (
                            <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 bg-slate-100 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 px-1.5 py-0.5 rounded shrink-0">
                              Not Scored
                            </span>
                          )}
                        </div>

                        {dayItem.isLogged ? (
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60 whitespace-nowrap">
                              +{dayItem.repair || 0} Repair
                            </span>
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200/60 dark:border-rose-800/60 whitespace-nowrap">
                              +{dayItem.damage || 0} Stress
                            </span>
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black whitespace-nowrap ${(dayItem.net || 0) > 0
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200'
                                : (dayItem.net || 0) < 0
                                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-200'
                                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                              }`}>
                              {(dayItem.net || 0) > 0 ? `+${dayItem.net}` : dayItem.net} Net
                            </span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowChartFullViewModal(false);
                              setActiveScreen('stress');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 text-[10px] font-black shrink-0 whitespace-nowrap cursor-pointer transition-colors"
                          >
                            + Log Habits
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </PullToRefresh>
  );
};

const HabitItem = ({ icon, label, onClick, score }: { icon: React.ReactNode, label: string, onClick: () => void, score?: number | null }) => {
  const isNegative = score !== undefined && score !== null && score < 0;
  const isPositive = score !== undefined && score !== null && score > 0;

  return (
    <button
      onClick={onClick}
      className="group flex items-center justify-between w-full px-2 sm:px-3 py-2 sm:py-2.5 bg-white/80 dark:bg-slate-800/60 hover:bg-white dark:hover:bg-slate-800/90 border border-slate-200/60 dark:border-slate-700/50 hover:border-slate-300 dark:hover:border-slate-600 rounded-2xl transition-all duration-200 shadow-2xs hover:shadow-xs active:scale-[0.99] text-left gap-1"
    >
      <div className="flex items-center gap-1.5 sm:gap-2 text-left flex-1 min-w-0">
        <div className="p-1 sm:p-1.5 rounded-lg bg-slate-100/90 dark:bg-slate-900/80 group-hover:scale-105 transition-transform shrink-0">
          {icon}
        </div>
        <span className="text-[10.5px] xs:text-[11px] sm:text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-slate-900 dark:group-hover:text-white transition-colors leading-[1.15] break-words line-clamp-2">
          {label}
        </span>
      </div>
      {score !== undefined && score !== null ? (
        <span className={`text-[9px] sm:text-[10.5px] font-black px-1.5 sm:px-2 py-0.5 rounded-lg transition-all shadow-2xs shrink-0 ml-1 ${isNegative
          ? 'bg-rose-50 text-rose-600 border border-rose-200/60 dark:bg-rose-950/60 dark:text-rose-400 dark:border-rose-800/50'
          : isPositive
            ? 'bg-emerald-50 text-emerald-600 border border-emerald-200/60 dark:bg-emerald-950/60 dark:text-emerald-400 dark:border-emerald-800/50'
            : 'bg-slate-100 text-slate-700 border border-slate-200/60 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700/60'
          }`}>
          {score > 0 ? `+${score}` : score}
        </span>
      ) : (
        <div className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600 group-hover:bg-slate-400 dark:group-hover:bg-slate-500 transition-colors shrink-0 ml-1"></div>
      )}
    </button>
  );
};
