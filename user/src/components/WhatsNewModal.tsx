import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Megaphone, X, ChevronRight, Check, Languages, ShieldCheck, Bell, CheckCircle2, Zap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import type { SupportedLanguage } from '../i18n/types';

export const CURRENT_APP_VERSION = 'v6.4.3';

interface WhatsNewModalProps {
  isOpen?: boolean;
  /** Hold the popup (e.g. while the app-update prompt is showing); it appears once released. */
  suppress?: boolean;
  onClose?: () => void;
  onExploreFeature?: (featureKey: string) => void;
}

export const WhatsNewModal: React.FC<WhatsNewModalProps> = ({
  isOpen = false,
  suppress = false,
  onClose,
  onExploreFeature
}) => {
  const { branding } = useAuth();
  const { t, language, defaultLanguage, setLanguage, languages } = useLanguage();
  const [shouldShow, setShouldShow] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setShouldShow(true);
      return;
    }

    const lastSeenVersion = localStorage.getItem('mito_last_seen_version');
    if (lastSeenVersion !== CURRENT_APP_VERSION) {
      setShouldShow(true);
    }
  }, [isOpen]);

  const handleDismiss = () => {
    localStorage.setItem('mito_last_seen_version', CURRENT_APP_VERSION);
    setShouldShow(false);
    if (onClose) onClose();
  };

  const handleLanguageSelect = (langCode: SupportedLanguage) => {
    setLanguage(langCode);
  };

  if (suppress) return null;
  if (!isOpen && !shouldShow) return null;

  // v6.4.3 Release Features
  const features = [
    {
      key: 'auth_polish',
      badge: 'SIGN-IN',
      badgeColor: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
      title: t('whatsNew.authPolish.title', 'Refined Login, Instant Verification & In-App Legal'),
      description: t('whatsNew.authPolish.desc', 'Smoother sign-in with an instant Verified animation, Android-only SMS auto-read notice, and an in-app Terms & Privacy sheet.'),
      icon: <CheckCircle2 className="h-5 w-5 text-emerald-500" />,
      bg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
    },
    {
      key: 'notif_prefs',
      badge: 'ALERTS',
      badgeColor: 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/30',
      title: t('whatsNew.notifPrefs.title', 'Granular Notification Channel Controls'),
      description: t('whatsNew.notifPrefs.desc', 'Choose Push, Email, or SMS/WhatsApp per health alert category with custom reminder timings and locked transactional order updates.'),
      icon: <Bell className="h-5 w-5 text-blue-500" />,
      bg: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
    },
    {
      key: 'signed_links',
      badge: 'PRIVACY',
      badgeColor: 'bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border-cyan-500/30',
      title: t('whatsNew.signedLinks.title', 'Encrypted Signed Links for Health Files'),
      description: t('whatsNew.signedLinks.desc', 'Your CGM reports, lab tests, medical prescriptions, and invoices are now protected with expiring cryptographic signed links.'),
      icon: <ShieldCheck className="h-5 w-5 text-cyan-500" />,
      bg: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20'
    },
    {
      key: 'care_sync',
      badge: 'UPGRADED',
      badgeColor: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30',
      title: t('whatsNew.careSync.title', 'Faster Engine, Smarter CGM Sync & UI Polish'),
      description: t('whatsNew.careSync.desc', 'Upgraded mobile runtime with on-demand regional languages, 24h LibreLinkUp glucose catch-up sync, and polished Shop, Booking & Subscription screens.'),
      icon: <Zap className="h-5 w-5 text-amber-500" />,
      bg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
    }
  ];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 animate-in fade-in duration-200">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.25 }}
          className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] overflow-hidden flex flex-col max-h-[90vh]"
        >
          {/* Header Banner */}
          <div className="p-4 sm:p-5 bg-white dark:bg-slate-900 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center space-x-3 min-w-0">
              <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <Megaphone className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-medium whitespace-nowrap text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-500/15 px-2 py-0.5 rounded-full">
                    {CURRENT_APP_VERSION}
                  </span>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                    {t('whatsNew.updates', 'Latest Release')}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white leading-tight mt-0.5 truncate">
                  {t('whatsNew.title', 'What’s New in')} {branding.appName || 'Mito_Reboot'}
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDismiss}
              className="h-9 w-9 flex items-center justify-center bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 rounded-xl transition-colors cursor-pointer shrink-0"
              title={t('common.close', 'Close')}
              aria-label={t('common.close', 'Close')}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
            {/* 🌟 Current Release Major Features */}
            <div className="space-y-2.5">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block px-1">
                {t('whatsNew.newFeatures', 'New in this release')}
              </span>
              {features.map(f => (
                <div
                  key={f.key}
                  className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-start gap-3"
                >
                  <div className={`h-10 w-10 rounded-xl border shrink-0 flex items-center justify-center ${f.bg}`}>
                    {f.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className={`inline-flex text-[11px] font-medium whitespace-nowrap px-2 py-0.5 rounded-full border leading-none ${f.badgeColor}`}>
                      {f.badge}
                    </span>
                    <h4 className="mt-1.5 font-semibold text-[15px] leading-snug text-slate-900 dark:text-slate-100">
                      {f.title}
                    </h4>
                    <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      {f.description}
                    </p>
                    {onExploreFeature && (
                      <button
                        type="button"
                        onClick={() => {
                          handleDismiss();
                          onExploreFeature(f.key);
                        }}
                        className="mt-2.5 h-8 px-3 bg-blue-50 hover:bg-blue-100 dark:bg-blue-500/10 dark:hover:bg-blue-500/20 text-primary dark:text-blue-300 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>{t('common.explore', 'Explore')}</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* 🌐 Compact Interactive Native Language Selector */}
            <div className="p-4 rounded-2xl bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200/80 dark:border-blue-500/25">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-lg bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 border border-blue-200/80 dark:border-blue-500/25 flex items-center justify-center shrink-0">
                    <Languages className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-sm text-slate-900 dark:text-white">
                      {t('whatsNew.chooseLanguageTitle', 'Choose Your Preferred Language')}
                    </h4>
                  </div>
                </div>
                <span className="text-[11px] font-medium whitespace-nowrap text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-900/40 px-2 py-0.5 rounded-full">
                  5 Languages
                </span>
              </div>
              
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-2.5">
                {t('whatsNew.chooseLanguageSubtitle', 'Experience the entire app in your native language. Switch anytime from the top header or profile:')}
              </p>

              {/* Responsive Compact Language Grid */}
              {(() => {
                const activeDefault = defaultLanguage || language;
                const sortedLanguages = [
                  ...languages.filter((l) => l.code === activeDefault),
                  ...languages.filter((l) => l.code !== activeDefault)
                ];
                return (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {sortedLanguages.map((lang) => {
                      const isSelected = language === lang.code;
                      const isDefault = activeDefault === lang.code;
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          onClick={() => handleLanguageSelect(lang.code)}
                          className={`p-2 rounded-lg border text-left transition-all duration-150 cursor-pointer relative flex items-center justify-between active:scale-[0.99] ${
                            isSelected
                              ? 'bg-primary text-white border-primary shadow-xs'
                              : 'bg-white dark:bg-slate-800/90 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200/90 dark:border-slate-700/90'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-sm shrink-0 select-none" role="img" aria-label={lang.name}>
                              {lang.flag}
                            </span>
                            <div className="min-w-0">
                              <span className="text-xs font-semibold block leading-tight truncate">
                                {lang.nativeName}
                              </span>
                              <span className={`text-[11px] block truncate ${isSelected ? 'text-blue-100 font-medium' : 'text-slate-400 dark:text-slate-400'}`}>
                                {lang.name} {isDefault ? '• Default' : ''}
                              </span>
                            </div>
                          </div>

                          {isSelected ? (
                            <div className="h-4 w-4 rounded-full bg-white text-blue-600 flex items-center justify-center shrink-0 ml-1 shadow-2xs">
                              <Check className="h-2.5 w-2.5 stroke-[3]" />
                            </div>
                          ) : (
                            <div className="h-3.5 w-3.5 rounded-full border border-slate-300 dark:border-slate-600 shrink-0 ml-1" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Footer CTA */}
          <div className="p-3.5 sm:p-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug flex-1 pr-1">
              {t('whatsNew.footer', 'Check back anytime from your profile settings')}
            </p>
            <button
              type="button"
              onClick={handleDismiss}
              className="px-5 h-10 bg-primary hover:bg-primary-dark text-white font-semibold text-sm rounded-xl transition-all active:scale-95 cursor-pointer shrink-0 whitespace-nowrap"
            >
              {t('common.confirm', 'Got It')}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
