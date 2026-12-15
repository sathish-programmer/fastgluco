import React, { useState, useRef, useEffect } from 'react';
import type { ReactNode } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { triggerHaptic } from '../utils/hapticHelper';
import { useLanguage } from '../context/LanguageContext';

interface PullToRefreshProps {
  onRefresh: () => Promise<void>;
  children: ReactNode;
  disabled?: boolean;
}

export const PullToRefresh: React.FC<PullToRefreshProps> = ({ onRefresh, children, disabled = false }) => {
  const { t } = useLanguage();
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const touchStartY = useRef(0);
  const hasTriggeredThresholdHaptic = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const THRESHOLD = 72;
  const MAX_PULL = 115;

  useEffect(() => {
    const container = containerRef.current;
    if (!container || disabled) return;

    const handleTouchStart = (e: TouchEvent) => {
      // Only initiate pull when scroll is at the very top
      if (container.scrollTop <= 0) {
        touchStartY.current = e.touches[0].clientY;
        hasTriggeredThresholdHaptic.current = false;
      } else {
        touchStartY.current = 0;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!touchStartY.current || isRefreshing || container.scrollTop > 0) return;

      const currentY = e.touches[0].clientY;
      const diff = currentY - touchStartY.current;

      if (diff > 0) {
        // Smooth logarithmic resistance curve
        const pull = Math.min(MAX_PULL, diff * 0.45);
        setPullDistance(pull);

        if (pull >= THRESHOLD && !hasTriggeredThresholdHaptic.current) {
          triggerHaptic('medium');
          hasTriggeredThresholdHaptic.current = true;
        } else if (pull < THRESHOLD && hasTriggeredThresholdHaptic.current) {
          hasTriggeredThresholdHaptic.current = false;
        }

        if (e.cancelable && pull > 10) {
          e.preventDefault();
        }
      }
    };

    const handleTouchEnd = async () => {
      if (!touchStartY.current || isRefreshing) return;

      if (pullDistance >= THRESHOLD) {
        setIsRefreshing(true);
        triggerHaptic('medium');
        setPullDistance(THRESHOLD);

        const startTime = Date.now();
        try {
          await onRefresh();
          // Ensure smooth perceived sync feedback (at least 600ms)
          const elapsed = Date.now() - startTime;
          if (elapsed < 600) {
            await new Promise(resolve => setTimeout(resolve, 600 - elapsed));
          }
          triggerHaptic('success');
          setShowSuccess(true);
          setTimeout(() => {
            setShowSuccess(false);
          }, 1400);
        } catch {
          // ignore error
        } finally {
          setIsRefreshing(false);
          setPullDistance(0);
        }
      } else {
        setPullDistance(0);
      }
      touchStartY.current = 0;
    };

    container.addEventListener('touchstart', handleTouchStart, { passive: true });
    container.addEventListener('touchmove', handleTouchMove, { passive: false });
    container.addEventListener('touchend', handleTouchEnd);

    return () => {
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchmove', handleTouchMove);
      container.removeEventListener('touchend', handleTouchEnd);
    };
  }, [pullDistance, isRefreshing, disabled, onRefresh]);

  return (
    <div ref={containerRef} className="relative w-full h-full overflow-y-auto overscroll-none">
      {/* Pull indicator: drops from just below the notch / Dynamic Island */}
      <div
        className="fixed left-1/2 z-[999] pointer-events-none"
        style={{
          top: 'calc(env(safe-area-inset-top, 0px) + 4px)',
          transform: `translate(-50%, ${isRefreshing || showSuccess ? 12 : Math.max(-44, pullDistance * 0.7 - 44)}px) scale(${pullDistance > 8 || isRefreshing || showSuccess ? 1 : 0.7})`,
          opacity: pullDistance > 8 || isRefreshing || showSuccess ? 1 : 0,
          transition: pullDistance > 0 && !isRefreshing ? 'opacity 0.15s' : 'transform 0.3s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.2s',
        }}
      >
        <div
          className={`h-9 rounded-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 shadow-[0_6px_20px_rgba(15,23,42,0.14)] flex items-center justify-center gap-1.5 transition-all duration-300 ${showSuccess ? 'px-3' : 'w-9'}`}
        >
          {showSuccess ? (
            <>
              <CheckCircle2 className="w-4 h-4 text-emerald-500 animate-in zoom-in duration-150" />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">{t('common.updated', 'Updated')}</span>
            </>
          ) : isRefreshing ? (
            <svg className="text-primary animate-spin" style={{ width: 18, height: 18 }} viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.15" strokeWidth="3" />
              <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
          ) : (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              style={{ width: 18, height: 18, transform: `rotate(${Math.min(1, pullDistance / THRESHOLD) * 180}deg)` }}
              className={pullDistance >= THRESHOLD ? 'text-primary' : 'text-slate-400 dark:text-slate-500'}
            >
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.15" strokeWidth="3" />
              <circle
                cx="12"
                cy="12"
                r="9"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray="56.5"
                strokeDashoffset={56.5 * (1 - Math.min(1, pullDistance / THRESHOLD))}
                transform="rotate(-90 12 12)"
              />
            </svg>
          )}
        </div>
      </div>

      <div
        style={{
          transform: (pullDistance > 0 || isRefreshing) ? `translateY(${pullDistance}px)` : undefined,
          transition: isRefreshing ? 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)' : pullDistance === 0 ? 'transform 0.3s ease-out' : 'none'
        }}
      >
        {children}
      </div>
    </div>
  );
};
