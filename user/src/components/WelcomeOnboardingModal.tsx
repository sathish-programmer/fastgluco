import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { 
  Activity, 
  Leaf, 
  Stethoscope, 
  ShoppingBag, 
  ChevronRight, 
  ChevronLeft, 
  X,
  HeartPulse,
  ShieldCheck
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

interface WelcomeOnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface OnboardingStep {
  id: number;
  badge: string;
  title: string;
  description: string;
  highlights: string[];
  icon: React.ReactNode;
  tint: string;
  iconBg: string;
  accent: string;
}

export const WelcomeOnboardingModal: React.FC<WelcomeOnboardingModalProps> = ({ isOpen, onClose }) => {
  const { branding } = useAuth();
  const { t } = useLanguage();
  const [currentStep, setCurrentStep] = useState(0);

  const steps: OnboardingStep[] = [
    {
      id: 1,
      badge: 'Step 1 of 5',
      title: 'Personalized Health Journey',
      description: 'Mito_Reboot adapts to your specific focus mode: Cancer Prevention, Treatment Support, or Secondary Recovery.',
      highlights: [
        'Tailored recommendations for your active focus',
        'Personalized daily action priorities',
        'Switch focus modes anytime from your dashboard'
      ],
      icon: <ShieldCheck className="h-10 w-10 text-emerald-500" />,
      tint: 'bg-emerald-50/70 dark:bg-emerald-500/10',
      iconBg: 'bg-emerald-500/15 border-emerald-500/20 text-emerald-600 dark:text-emerald-400',
      accent: 'bg-emerald-600 hover:bg-emerald-700 text-white'
    },
    {
      id: 2,
      badge: 'Step 2 of 5',
      title: 'Track & Understand Your Health',
      description: 'Continuous Glucose Monitoring (CGM), lab reports, and symptom tracking digitize your wellness in real-time.',
      highlights: [
        'Instant CGM CSV/PDF report parsing & charts',
        'Symptom & habit logging with trend insights',
        'Fasting & circadian metabolic rhythm tools'
      ],
      icon: <Activity className="h-10 w-10 text-blue-600 dark:text-blue-400" />,
      tint: 'bg-blue-50/70 dark:bg-blue-500/10',
      iconBg: 'bg-blue-500/15 border-blue-500/20 text-blue-600 dark:text-blue-400',
      accent: 'bg-primary hover:bg-primary-dark text-white'
    },
    {
      id: 3,
      badge: 'Step 3 of 5',
      title: 'Lifestyle, Food & Environment Insights',
      description: 'Identify air pollutants, water safety risks, genetic predispositions, and nutrient-dense antioxidant foods.',
      highlights: [
        'Air quality & water safety hazard checks',
        'Glycemic index food logging & meal scanner',
        'Genetic susceptibility & antioxidant guidance'
      ],
      icon: <Leaf className="h-10 w-10 text-amber-500" />,
      tint: 'bg-amber-50/70 dark:bg-amber-500/10',
      iconBg: 'bg-amber-500/15 border-amber-500/20 text-amber-600 dark:text-amber-400',
      accent: 'bg-amber-600 hover:bg-amber-700 text-white'
    },
    {
      id: 4,
      badge: 'Step 4 of 5',
      title: 'Doctor, Reports & Appointments',
      description: 'Manage lab diagnostics, store medical history securely, and book appointments with specialized health experts.',
      highlights: [
        'Centralized diagnostic report archives',
        'Seamless physician appointment scheduling',
        'Doctor consultation preparation lists'
      ],
      icon: <Stethoscope className="h-10 w-10 text-cyan-500" />,
      tint: 'bg-cyan-50/70 dark:bg-cyan-500/10',
      iconBg: 'bg-cyan-500/15 border-cyan-500/20 text-cyan-600 dark:text-cyan-400',
      accent: 'bg-cyan-600 hover:bg-cyan-700 text-white'
    },
    {
      id: 5,
      badge: 'Step 5 of 5',
      title: 'Recommended Products & Support',
      description: 'Access curated wellness products (air purifiers, N95 masks, water filters, wigs for treatment hair loss, organic foods).',
      highlights: [
        'Curated health products tied to your hazard assessments',
        'Treatment support products (e.g. wigs & skin care)',
        'Caregiver stress support & recovery guidance'
      ],
      icon: <ShoppingBag className="h-10 w-10 text-rose-500" />,
      tint: 'bg-rose-50/70 dark:bg-rose-500/10',
      iconBg: 'bg-rose-500/15 border-rose-500/20 text-rose-600 dark:text-rose-400',
      accent: 'bg-rose-600 hover:bg-rose-700 text-white'
    }
  ];

  if (!isOpen) return null;

  const activeStep = steps[currentStep];

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(prev => prev + 1);
    } else {
      handleComplete();
    }
  };

  const handleBack = () => {
    setCurrentStep(prev => Math.max(prev - 1, 0));
  };

  const handleComplete = () => {
    localStorage.setItem('mito_welcome_onboarding_completed', 'true');
    localStorage.setItem('fastgluco_onboarding_completed', 'true');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        transition={{ duration: 0.25 }}
        className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.35)] overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header bar */}
        <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3 z-10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 flex items-center justify-center bg-blue-50 dark:bg-blue-500/10 rounded-xl shrink-0">
              <HeartPulse className="h-[18px] w-[18px] text-primary" />
            </div>
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200 truncate">
              {branding.appName} Companion
            </span>
          </div>
          <button
            onClick={handleComplete}
            className="h-9 w-9 flex items-center justify-center shrink-0 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 rounded-full transition-colors"
            aria-label={t('closeOnboarding')}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Dynamic Graphic Header */}
        <div className={`relative mx-5 rounded-2xl px-5 py-5 ${activeStep.tint} flex flex-col items-center text-center transition-colors duration-300`}>
          <div className={`p-4 rounded-2xl border mb-3 ${activeStep.iconBg}`}>
            {activeStep.icon}
          </div>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 px-2.5 py-0.5 rounded-full border border-slate-200/70 dark:border-slate-800 mb-2 whitespace-nowrap">
            {activeStep.badge}
          </span>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 leading-tight">
            {activeStep.title}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-sm leading-relaxed mt-2">
            {activeStep.description}
          </p>
        </div>

        {/* Highlights List */}
        <div className="px-5 py-4 flex-1 overflow-y-auto">
          <div className="rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          {activeStep.highlights.map((h, i) => (
            <div key={i} className="flex items-center gap-3 px-3.5 py-3 min-h-[48px]">
              <div className="h-7 w-7 flex items-center justify-center bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-lg shrink-0">
                <ShieldCheck className="h-3.5 w-3.5" />
              </div>
              <span className="text-sm text-slate-700 dark:text-slate-200 leading-snug">
                {h}
              </span>
            </div>
          ))}
          </div>
        </div>

        {/* Progress Bar & Footer Controls */}
        <div className="px-5 pb-5 pt-3 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800">
          {/* Progress Indicators */}
          <div className="flex items-center justify-center gap-2 mb-4">
            {steps.map((s, idx) => (
              <button
                key={s.id}
                onClick={() => setCurrentStep(idx)}
                className={`h-2 rounded-full transition-all duration-300 ${
                  idx === currentStep
                    ? 'w-8 bg-primary dark:bg-primary-dark'
                    : 'w-2 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300'
                }`}
                aria-label={`Go to step ${idx + 1}`}
              />
            ))}
          </div>

          {/* Action Buttons */}
          {currentStep === steps.length - 1 ? (
            <div className="flex flex-col space-y-2 text-center">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                Your {branding.appName} journey starts here
              </p>
              <button
                onClick={handleComplete}
                className="w-full h-11 bg-primary hover:bg-primary-dark text-white text-sm font-semibold rounded-xl transition-all flex items-center justify-center gap-2 whitespace-nowrap active:scale-[0.99]"
              >
                <span>{t('exploreMitoReboot')}</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <button
                onClick={handleBack}
                disabled={currentStep === 0}
                className={`h-11 px-4 rounded-xl text-sm font-semibold transition-all flex items-center gap-1 whitespace-nowrap ${
                  currentStep === 0
                    ? 'opacity-0 pointer-events-none'
                    : 'bg-white border border-slate-200 dark:bg-slate-800 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                <ChevronLeft className="h-4 w-4" />
                <span>{t('common.back')}</span>
              </button>

              <button
                onClick={handleNext}
                className={`h-11 px-6 rounded-xl text-sm font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap ${activeStep.accent}`}
              >
                <span>{t('common.next')}</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
