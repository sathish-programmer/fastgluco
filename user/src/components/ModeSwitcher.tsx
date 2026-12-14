import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuth, type FocusModeType } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import {
  ShieldCheck, Heart, ShieldPlus, Check, ChevronRight, X, ShieldAlert,
  Brain, Droplets, HeartPulse, Flower2, Gauge, Hourglass
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { sanitizeRichHtml } from '../utils/sanitizeHtml';

export const ModeSwitcher: React.FC = () => {
  const { activeMode, setActiveMode, updateProfile, branding } = useAuth();
  const { showToast } = useToast();
  const { t, language } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [showDisclaimer, setShowDisclaimer] = useState(false);
  const [pendingMode, setPendingMode] = useState<FocusModeType | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const modesConfig: {
    key: FocusModeType;
    title: string;
    shortLabel: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
    accentColor: string;
    cardTheme: string;
    badgeDot: string;
    badgeText: string;
    iconContainer: string;
    changeBtn: string;
  }[] = [
    {
      key: 'PREVENTION',
      title: t('modes.preventionTitle', 'Cancer Prevention'),
      shortLabel: t('modes.preventionShort', 'Prevention'),
      description: t('modes.preventionDesc', 'Preventive lifestyle habits, toxin avoidance, and screening compliance.'),
      icon: ShieldCheck,
      accentColor: '#10B981',
      cardTheme: 'border-emerald-500/80 dark:border-emerald-500/70 bg-emerald-50/50 dark:bg-emerald-950/30 shadow-xs shadow-emerald-500/5',
      badgeDot: 'bg-emerald-500',
      badgeText: 'text-emerald-700 dark:text-emerald-400',
      iconContainer: 'bg-emerald-100/80 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
      changeBtn: 'bg-emerald-100/80 hover:bg-emerald-200 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 border-emerald-300/80 dark:border-emerald-700'
    },
    {
      key: 'TREATMENT',
      title: t('modes.treatmentTitle', 'Cancer Treatment'),
      shortLabel: t('modes.treatmentShort', 'Treatment'),
      description: t('modes.treatmentDesc', 'Adjunct lifestyle guidance, sleep hygiene, and gut repair during active oncology care.'),
      icon: Heart,
      accentColor: '#2563EB',
      cardTheme: 'border-indigo-500/80 dark:border-indigo-500/70 bg-indigo-50/50 dark:bg-indigo-950/30 shadow-xs shadow-indigo-500/5',
      badgeDot: 'bg-indigo-500',
      badgeText: 'text-indigo-700 dark:text-indigo-400',
      iconContainer: 'bg-indigo-100/80 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
      changeBtn: 'bg-indigo-100/80 hover:bg-indigo-200 dark:bg-indigo-900/50 text-indigo-800 dark:text-indigo-200 border-indigo-300/80 dark:border-indigo-700'
    },
    {
      key: 'SECONDARY_PREVENTION',
      title: t('modes.secondaryPreventionTitle', 'Secondary Prevention'),
      shortLabel: t('modes.secondaryPreventionShort', 'Survivorship'),
      description: t('modes.secondaryPreventionDesc', 'Long-term recurrence prevention, immune resilience, and metabolic tracking.'),
      icon: ShieldPlus,
      accentColor: '#0D9488',
      cardTheme: 'border-teal-500/80 dark:border-teal-500/70 bg-teal-50/50 dark:bg-teal-950/30 shadow-xs shadow-teal-500/5',
      badgeDot: 'bg-teal-500',
      badgeText: 'text-teal-700 dark:text-teal-400',
      iconContainer: 'bg-teal-100/80 dark:bg-teal-900/60 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-800',
      changeBtn: 'bg-teal-100/80 hover:bg-teal-200 dark:bg-teal-900/50 text-teal-800 dark:text-teal-200 border-teal-300/80 dark:border-teal-700'
    },
    {
      key: 'AGEING',
      title: t('modes.ageingTitle', 'Ageing & Longevity'),
      shortLabel: t('modes.ageingShort', 'Longevity'),
      description: t('modes.ageingDesc', 'Cellular renewal, circadian rhythm maintenance, and healthy lifespan enhancement.'),
      icon: Hourglass,
      accentColor: '#0EA5E9',
      cardTheme: 'border-sky-500/80 dark:border-sky-500/70 bg-sky-50/50 dark:bg-sky-950/30 shadow-xs shadow-sky-500/5',
      badgeDot: 'bg-sky-500',
      badgeText: 'text-sky-700 dark:text-sky-400',
      iconContainer: 'bg-sky-100/80 dark:bg-sky-900/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800',
      changeBtn: 'bg-sky-100/80 hover:bg-sky-200 dark:bg-sky-900/50 text-sky-800 dark:text-sky-200 border-sky-300/80 dark:border-sky-700'
    },
    {
      key: 'PCOD',
      title: t('modes.pcodTitle', 'PCOD / PCOS Care'),
      shortLabel: t('modes.pcodShort', 'PCOD Care'),
      description: t('modes.pcodDesc', 'Hormonal balance, insulin resistance management, and cycle regularity.'),
      icon: Flower2,
      accentColor: '#EC4899',
      cardTheme: 'border-pink-500/80 dark:border-pink-500/70 bg-pink-50/50 dark:bg-pink-950/30 shadow-xs shadow-pink-500/5',
      badgeDot: 'bg-pink-500',
      badgeText: 'text-pink-700 dark:text-pink-400',
      iconContainer: 'bg-pink-100/80 dark:bg-pink-900/60 text-pink-700 dark:text-pink-300 border-pink-200 dark:border-pink-800',
      changeBtn: 'bg-pink-100/80 hover:bg-pink-200 dark:bg-pink-900/50 text-pink-800 dark:text-pink-200 border-pink-300/80 dark:border-pink-700'
    },
    {
      key: 'DIABETES',
      title: t('modes.diabetesTitle', 'Diabetes & Glucose'),
      shortLabel: t('modes.diabetesShort', 'Diabetes'),
      description: t('modes.diabetesDesc', 'Glycemic control, time-in-range optimization, and post-prandial spike reduction.'),
      icon: Gauge,
      accentColor: '#3B82F6',
      cardTheme: 'border-blue-500/80 dark:border-blue-500/70 bg-blue-50/50 dark:bg-blue-950/30 shadow-xs shadow-blue-500/5',
      badgeDot: 'bg-blue-500',
      badgeText: 'text-blue-700 dark:text-blue-400',
      iconContainer: 'bg-blue-100/80 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800',
      changeBtn: 'bg-blue-100/80 hover:bg-blue-200 dark:bg-blue-900/50 text-blue-800 dark:text-blue-200 border-blue-300/80 dark:border-blue-700'
    },
    {
      key: 'HYPERTENSION',
      title: t('modes.hypertensionTitle', 'Hypertension (HTN)'),
      shortLabel: t('modes.hypertensionShort', 'HTN Care'),
      description: t('modes.hypertensionDesc', 'Blood pressure stability, sodium regulation, and vascular elasticity support.'),
      icon: Droplets,
      accentColor: '#F97316',
      cardTheme: 'border-orange-500/80 dark:border-orange-500/70 bg-orange-50/50 dark:bg-orange-950/30 shadow-xs shadow-orange-500/5',
      badgeDot: 'bg-orange-500',
      badgeText: 'text-orange-700 dark:text-orange-400',
      iconContainer: 'bg-orange-100/80 dark:bg-orange-900/60 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800',
      changeBtn: 'bg-orange-100/80 hover:bg-orange-200 dark:bg-orange-900/50 text-orange-800 dark:text-orange-200 border-orange-300/80 dark:border-orange-700'
    },
    {
      key: 'PARKINSON',
      title: t('modes.parkinsonTitle', "Parkinson's Care"),
      shortLabel: t('modes.parkinsonShort', 'Parkinson'),
      description: t('modes.parkinsonDesc', 'Neuroprotection, mitochondrial bioenergetics, and dopamine axis support.'),
      icon: Brain,
      accentColor: '#0891B2',
      cardTheme: 'border-violet-500/80 dark:border-violet-500/70 bg-violet-50/50 dark:bg-violet-950/30 shadow-xs shadow-violet-500/5',
      badgeDot: 'bg-violet-500',
      badgeText: 'text-violet-700 dark:text-violet-400',
      iconContainer: 'bg-violet-100/80 dark:bg-violet-900/60 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-800',
      changeBtn: 'bg-violet-100/80 hover:bg-violet-200 dark:bg-violet-900/50 text-violet-800 dark:text-violet-200 border-violet-300/80 dark:border-violet-700'
    },
    {
      key: 'CARDIAC',
      title: t('modes.cardiacTitle', 'Cardiac Health'),
      shortLabel: t('modes.cardiacShort', 'Cardiac'),
      description: t('modes.cardiacDesc', 'Arterial protection, lipid defense, BMI management, and gentle cardiac recovery.'),
      icon: HeartPulse,
      accentColor: '#DC2626',
      cardTheme: 'border-red-500/80 dark:border-red-500/70 bg-red-50/50 dark:bg-red-950/30 shadow-xs shadow-red-500/5',
      badgeDot: 'bg-red-500',
      badgeText: 'text-red-700 dark:text-red-400',
      iconContainer: 'bg-red-100/80 dark:bg-red-900/60 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800',
      changeBtn: 'bg-red-100/80 hover:bg-red-200 dark:bg-red-900/50 text-red-800 dark:text-red-200 border-red-300/80 dark:border-red-700'
    }
  ];

  const currentDetails = modesConfig.find(m => m.key === activeMode) || modesConfig[0];
  const ActiveIcon = currentDetails.icon;

  const getDynamicDisclaimer = (mode: FocusModeType | null) => {
    if (!mode) return '';
    if (mode === 'TREATMENT') {
      if (language !== 'en') {
        return t('disclaimer.cancerTreatmentText', `Lifestyle Guidance & Legal Disclaimer for Cancer Treatment:
This application provides preventive lifestyle, nutritional, and metabolic habit tracking designed solely to support overall wellness. It does NOT constitute medical treatment, chemotherapy, surgery, radiation, or direct medical diagnosis. All recommendations must be evaluated with your treating oncologist.`);
      }
      return (
        branding?.cancerTreatmentDisclaimer ||
        `Lifestyle Guidance & Legal Disclaimer for Cancer Treatment:
This application provides preventive lifestyle, nutritional, and metabolic habit tracking designed solely to support overall wellness. It does NOT constitute medical treatment, chemotherapy, surgery, radiation, or direct medical diagnosis. All recommendations must be evaluated with your treating oncologist.`
      );
    }
    if (mode === 'SECONDARY_PREVENTION') {
      if (language !== 'en') {
        return t('disclaimer.cancerSecondaryText', `Lifestyle & Nutrition Guidance for Cancer Survivorship:
This program is designed to support long-term metabolic health, antioxidant intake, and cellular repair habits for individuals in post-treatment survivorship. Always consult your oncology care team for regular clinical screenings.`);
      }
      return (
        branding?.cancerSecondaryDisclaimer ||
        `Lifestyle & Nutrition Guidance for Cancer Survivorship:
This program is designed to support long-term metabolic health, antioxidant intake, and cellular repair habits for individuals in post-treatment survivorship. Always consult your oncology care team for regular clinical screenings.`
      );
    }
    if (mode === 'PREVENTION') {
      if (language !== 'en') {
        return t('disclaimer.cancerPreventionText', `Lifestyle Guidance & Legal Disclaimer for Cancer Prevention:
This application offers evidence-informed guidance on preventive lifestyle habits, sleep hygiene, metabolic stability, and reducing environmental toxin exposure. It is intended for general educational wellness.`);
      }
      return (
        branding?.cancerPreventionDisclaimer ||
        `Lifestyle Guidance & Legal Disclaimer for Cancer Prevention:
This application offers evidence-informed guidance on preventive lifestyle habits, sleep hygiene, metabolic stability, and reducing environmental toxin exposure. It is intended for general educational wellness.`
      );
    }
    return t('disclaimer.generalLifestyleText', `Lifestyle & Wellness Tracking Protocol:
This module is intended to support your personal daily lifestyle habits, nutrition choices, and symptom tracking. It does not provide medical diagnosis or replace consultation with certified healthcare specialists.`);
  };

  const handleSelectMode = (key: FocusModeType) => {
    if (key === activeMode) {
      setIsOpen(false);
      return;
    }
    setPendingMode(key);
    // Show disclaimer modal for cancer modes, or switch directly for condition modules
    if (key === 'TREATMENT' || key === 'SECONDARY_PREVENTION' || key === 'PREVENTION') {
      setShowDisclaimer(true);
    } else {
      executeSwitch(key);
    }
    setIsOpen(false);
  };

  const executeSwitch = async (modeToSet: FocusModeType) => {
    setIsSaving(true);
    try {
      await updateProfile({
        cancerJourney: modeToSet,
        cancerDisclaimerAccepted: true,
        cancerDisclaimerAcceptedAt: new Date().toISOString()
      } as any);
      setActiveMode(modeToSet);
      showToast(`${t('modeSwitcher.switchedFocus', 'Switched active focus to')} ${modesConfig.find(m => m.key === modeToSet)?.title}`, 'success');
    } catch (e: any) {
      showToast(e.message || 'Failed to update focus mode', 'error');
    } finally {
      setIsSaving(false);
      setPendingMode(null);
      setShowDisclaimer(false);
    }
  };

  const handleConfirmSwitch = () => {
    if (pendingMode) executeSwitch(pendingMode);
  };

  return (
    <>
      {/* Active Focus Header Card */}
      <div className={`py-2 px-3 sm:py-2.5 sm:px-3.5 rounded-2xl border transition-all mb-3 ${currentDetails.cardTheme}`}>
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 border ${currentDetails.iconContainer}`}>
              <ActiveIcon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 leading-none">
                <span className={`h-1.5 w-1.5 rounded-full ${currentDetails.badgeDot} animate-pulse`} />
                <span className={`text-[9px] font-black uppercase tracking-wider ${currentDetails.badgeText}`}>
                  {t('dashboard.activeFocus', 'Active Focus')}
                </span>
              </div>
              <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate mt-0.5 leading-tight">
                {currentDetails.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsOpen(true)}
            className={`px-2.5 py-1 rounded-xl text-[10px] sm:text-[11px] font-extrabold border transition-all cursor-pointer flex items-center gap-0.5 shrink-0 active:scale-95 ${currentDetails.changeBtn}`}
          >
            {t('dashboard.change', 'Change')} <ChevronRight className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* 9-Focus Selection Modal (Portalled directly into document.body to avoid parent transforms) */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {isOpen && (
            <div className="fixed inset-0 z-[99999] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/50">
              <motion.div
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 40 }}
                transition={{ type: 'spring', damping: 30, stiffness: 320 }}
                className="bg-white dark:bg-slate-900 w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-[0_-8px_30px_-12px_rgba(15,23,42,0.25)] flex flex-col max-h-[88vh] sm:max-h-[80vh] overflow-hidden"
              >
                {/* Header (sticky) */}
                <div className="shrink-0 bg-white dark:bg-slate-900 px-4 pt-2.5 sm:pt-5 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 dark:bg-slate-700 sm:hidden" />
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                        {t('modes.selectHealthFocus', 'Select Your Health Focus')}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                        {t('modes.selectHealthFocusDesc', 'Customize your dashboard, habit trackers, and AI assistant.')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsOpen(false)}
                      className="h-9 w-9 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* 9-Focus Selection List */}
                <div className="flex-1 overflow-y-auto overscroll-contain px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+16px)] sm:pb-4">
                  <div className="rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                  {modesConfig.map((mode) => {
                    const Icon = mode.icon;
                    const isSelected = mode.key === activeMode;
                    return (
                      <button
                        key={mode.key}
                        type="button"
                        onClick={() => handleSelectMode(mode.key)}
                        className={`w-full px-3.5 py-3 text-left flex items-center gap-2.5 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-blue-50 dark:bg-blue-500/10'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <div className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${mode.iconContainer}`}>
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-tight truncate">
                            {mode.title}
                          </h4>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug line-clamp-1">
                            {mode.description}
                          </p>
                        </div>

                        {isSelected ? (
                          <span className="h-5 w-5 rounded-full bg-primary text-white flex items-center justify-center shrink-0">
                            <Check className="h-3 w-3 stroke-[3]" />
                          </span>
                        ) : (
                          <span className="h-5 w-5 rounded-full border-2 border-slate-300 dark:border-slate-600 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* Disclaimer Acceptance Modal */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {showDisclaimer && pendingMode && (
            <div className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 overflow-y-auto">
              <motion.div
                initial={{ scale: 0.95, opacity: 0, y: 10 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.95, opacity: 0, y: 10 }}
                className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 max-w-lg w-full border border-slate-100 dark:border-slate-800 shadow-2xl flex flex-col max-h-[85vh] my-auto"
              >
                <div className="flex items-center gap-2.5 mb-3 shrink-0">
                  <div className="h-9 w-9 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-100 dark:border-rose-900/40 flex items-center justify-center shrink-0">
                    <ShieldAlert className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                      {t('disclaimer.medicalDisclaimer', 'Medical Disclaimer')}
                    </h3>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-500">
                      {modesConfig.find(m => m.key === pendingMode)?.title}
                    </span>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto my-3 bg-slate-50 dark:bg-slate-800/80 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 text-xs text-slate-700 dark:text-slate-300 leading-relaxed max-h-72">
                  {getDynamicDisclaimer(pendingMode).includes('<') ? (
                    <div
                      className="space-y-2 [&_p]:mb-2 [&_strong]:font-bold [&_ul]:list-disc [&_ul]:pl-4 [&_li]:mb-1"
                      dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(getDynamicDisclaimer(pendingMode)) }}
                    />
                  ) : (
                    <div className="whitespace-pre-wrap">{getDynamicDisclaimer(pendingMode)}</div>
                  )}
                </div>

                <div className="flex space-x-3 pt-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => { setShowDisclaimer(false); setPendingMode(null); }}
                    className="flex-1 py-3 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold text-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition-all cursor-pointer"
                  >
                    {t('common.cancel', 'Cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmSwitch}
                    disabled={isSaving}
                    className="flex-1 py-3 px-4 rounded-xl bg-primary hover:bg-primary-dark text-white font-semibold text-sm shadow-[0_6px_20px_-8px_rgba(37,99,235,0.45)] transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    {isSaving ? t('common.saving', 'Switching...') : t('disclaimer.understandAndAccept', 'I Understand & Accept')}
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
};
