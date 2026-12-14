import React, { useState } from 'react';
import { Heart, Bot, FileUp, Utensils, ChevronRight, ChevronLeft, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

interface OnboardingTourProps {
  onComplete: () => void;
}

interface Slide {
  title: string;
  description: string;
  icon: React.ReactNode;
  bgTint: string;
  accentColor: string;
}

export const OnboardingTour: React.FC<OnboardingTourProps> = ({ onComplete }) => {
  const { branding } = useAuth();
  const { t } = useLanguage();
  const [currentSlide, setCurrentSlide] = useState(0);

  const slides: Slide[] = [
    {
      title: t('tourWelcomeTitle', 'Welcome to {appName}!').replace('{appName}', branding.appName),
      description: t('tourWelcomeDesc', 'Your premium {appTagline}. We help you monitor glucose spikes, log meals, and get intelligent clinical recommendations to optimize your metabolic health.').replace('{appTagline}', branding.appTagline || 'Preventive Lifestyle App'),
      icon: branding.appLogoUrl ? (
        <img src={branding.appLogoUrl} alt={branding.appName} className="h-16 w-auto object-contain max-w-[100px]" />
      ) : (
        <Heart className="h-14 w-14 text-rose-500 fill-rose-500" />
      ),
      bgTint: 'bg-rose-50 dark:bg-rose-500/10',
      accentColor: 'bg-rose-500'
    },
    {
      title: t('tourCgmTitle', 'CGM Report Analysis'),
      description: t('tourCgmDesc', 'Upload your Abbott CGM export CSV or PDF reports. Our parsing algorithms immediately digitize your historical readings and generate comprehensive visual charts.'),
      icon: <FileUp className="h-14 w-14 text-cyan-600 dark:text-cyan-400" />,
      bgTint: 'bg-cyan-50 dark:bg-cyan-500/10',
      accentColor: 'bg-cyan-600'
    },
    {
      title: t('tourFoodTitle', 'Glycemic Food Log'),
      description: t('tourFoodDesc', 'Track your meals and search through a rich food master. Log quantity and discover how specific foods impact your personal glucose spike thresholds.'),
      icon: <Utensils className="h-14 w-14 text-emerald-600 dark:text-emerald-400" />,
      bgTint: 'bg-emerald-50 dark:bg-emerald-500/10',
      accentColor: 'bg-emerald-600'
    },
    {
      title: t('tourAiTitle', 'AI Health Coach'),
      description: t('tourAiDesc', 'Interact with our integrated AI Coach for personalized feedback on your metrics. Receive advice tailored to your activity level, demographics, and health goals.'),
      icon: <Bot className="h-14 w-14 text-primary" />,
      bgTint: 'bg-blue-50 dark:bg-blue-500/10',
      accentColor: 'bg-primary'
    }
  ];

  const handleNext = () => {
    if (currentSlide < slides.length - 1) {
      setCurrentSlide(prev => prev + 1);
    } else {
      onComplete();
    }
  };

  const handleBack = () => {
    setCurrentSlide(prev => Math.max(prev - 1, 0));
  };

  const activeSlide = slides[currentSlide];

  return (
    <div className="fixed inset-0 bg-slate-900/60 z-[9999] flex items-center justify-center p-4 animate-fade-in">
      <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl overflow-hidden shadow-[0_12px_32px_-12px_rgba(15,23,42,0.35)] border border-slate-200/70 dark:border-slate-800 flex flex-col relative transition-all duration-300 transform scale-100">
        
        {/* Close/Skip button at top right */}
        <button
          onClick={onComplete}
          aria-label={t('common.close', 'Close')}
          className="absolute top-4 right-4 h-9 w-9 flex items-center justify-center bg-white/90 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-700 rounded-full border border-slate-200/70 dark:border-slate-700 transition-colors z-10"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Dynamic Graphic Header */}
        <div className={`h-44 ${activeSlide.bgTint} flex items-center justify-center transition-colors duration-500`}>
          <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/70 dark:border-slate-800 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)]">
            {activeSlide.icon}
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 flex-1 flex flex-col justify-between text-center min-h-[220px]">
          <div>
            <h3 className="text-xl font-semibold text-slate-900 dark:text-white mb-2">
              {activeSlide.title}
            </h3>
            <p className="text-slate-500 dark:text-slate-400 text-sm leading-relaxed px-1">
              {activeSlide.description}
            </p>
          </div>

          {/* Dots Indicator */}
          <div className="flex justify-center gap-2 my-6">
            {slides.map((_, index) => (
              <span
                key={index}
                className={`h-2.5 rounded-full transition-all duration-300 ${
                  index === currentSlide ? `w-6 ${activeSlide.accentColor}` : 'w-2.5 bg-slate-200 dark:bg-slate-700'
                }`}
              />
            ))}
          </div>

          {/* Navigation buttons */}
          <div className="flex items-center justify-between gap-3">
            <button
              onClick={onComplete}
              className="h-11 text-sm font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 px-3 whitespace-nowrap"
            >
              {t('common.skip', 'Skip')}
            </button>

            <div className="flex gap-2">
              {currentSlide > 0 && (
                <button
                  onClick={handleBack}
                  aria-label={t('common.back', 'Back')}
                  className="h-11 w-11 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl transition-all flex items-center justify-center"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}
              <button
                onClick={handleNext}
                className={`h-11 px-5 ${activeSlide.accentColor} hover:opacity-95 text-white font-semibold text-sm rounded-xl transition-all flex items-center gap-1.5 whitespace-nowrap`}
              >
                <span>{currentSlide === slides.length - 1 ? t('getStarted', 'Get Started') : t('common.next', 'Next')}</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
