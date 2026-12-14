import React from 'react';
import { ArrowRight, Bot } from 'lucide-react';
import { RoboAvatar } from './RoboAvatar';
import { useLanguage } from '../context/LanguageContext';

interface AiBannerQuickNudgeProps {
  onOpenAiCheckin?: () => void;
  title?: string;
  subtitle?: string;
  buttonText?: string;
}

export const AiBannerQuickNudge: React.FC<AiBannerQuickNudgeProps> = ({
  onOpenAiCheckin,
  title,
  subtitle,
  buttonText
}) => {
  const { t } = useLanguage();
  if (!onOpenAiCheckin) return null;

  const displayTitle = title || t('habits.aiBannerTitle', 'Log all daily habits 10x faster');
  const displaySubtitle = subtitle || t('habits.aiBannerSubtitle', 'Log habits & upload reports in under 60s via AI Assistant');

  return (
    <div className="bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200/80 dark:border-blue-500/25 rounded-2xl p-3.5 sm:p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-10 w-10 rounded-xl bg-white dark:bg-slate-900 border border-blue-100 dark:border-blue-500/25 flex items-center justify-center shrink-0 overflow-hidden p-0.5">
            <RoboAvatar size={34} isSpeaking={false} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                {displayTitle}
              </h4>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-white dark:bg-slate-900 text-primary dark:text-blue-300 border border-blue-200/80 dark:border-blue-500/25 px-2 py-0.5 rounded-full whitespace-nowrap">
                <Bot className="h-3 w-3" /> {t('habits.aiPoweredShort', 'AI powered')}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 truncate max-w-md">
              {displaySubtitle}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenAiCheckin}
          className="h-9 px-3.5 bg-primary hover:bg-primary-dark text-white font-semibold text-xs rounded-xl transition-colors shrink-0 cursor-pointer flex items-center gap-1.5 whitespace-nowrap active:scale-95"
        >
          <span>{buttonText || t('habits.tryAi', 'Try AI')}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
