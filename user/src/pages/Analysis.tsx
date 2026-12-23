import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  ThumbsUp,
  ThumbsDown,
  CheckCircle2,
  XCircle,
  CreditCard,
  AlertTriangle,
  Calendar,
  CalendarRange,
  Activity,
  LineChart,
  Utensils,
  Lock
} from 'lucide-react';
import { motion } from 'framer-motion';
import { apiFetch } from '../utils/apiFetch';

interface AnalysisProps {
  onNavigateToTab?: (tab: string) => void;
  features?: any;
}

import { Capacitor } from '@capacitor/core';
import { toLocalDateStr, localDateStrDaysAgo } from '../utils/localDate';

const LOCALE_MAP: Record<string, string> = {
  en: 'en-US',
  ta: 'ta-IN',
  te: 'te-IN',
  kn: 'kn-IN',
  hi: 'hi-IN'
};

export const Analysis: React.FC<AnalysisProps> = ({ onNavigateToTab }) => {
  const { token, apiUrl, branding } = useAuth();
  const { t, language } = useLanguage();
  const activeLocale = LOCALE_MAP[language] || 'en-US';
  const isIOSAppStoreBlocked = Capacitor.getPlatform() === 'ios' && !branding.enableIOSExternalPayments;

  const [spikeLogs, setSpikeLogs] = useState<any[]>([]);
  const [topFoods, setTopFoods] = useState<{
    safe: any[];
    moderate: any[];
    avoid: any[];
    safeThreshold?: number;
    moderateThreshold?: number;
  }>({ safe: [], moderate: [], avoid: [] });
  const [loading, setLoading] = useState(true);
  const [submittingFeedbackId, setSubmittingFeedbackId] = useState<string | null>(null);
  const [showUpgradePrompt, setShowUpgradePrompt] = useState(false);

  const [range, setRange] = useState<string>('day');
  const [customFrom, setCustomFrom] = useState<string>('');
  const [customTo, setCustomTo] = useState<string>('');
  const [showAnalysisRangeModal, setShowAnalysisRangeModal] = useState<boolean>(false);

  useEffect(() => {
    fetchAnalysisData();
  }, [token, range, customFrom, customTo]);

  const fetchAnalysisData = async () => {
    if (!token) return;
    setLoading(true);
    try {
      let queryParam = `range=${range}`;
      if (range === 'custom' && customFrom && customTo) {
        queryParam = `startDate=${customFrom}&endDate=${customTo}`;
      }
      // 1. Fetch Food Spike Correlations
      const spikeRes = await apiFetch(`${apiUrl}/glucose/analysis?${queryParam}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (spikeRes.status === 402 || spikeRes.status === 403) {
        setShowUpgradePrompt(true);
        setLoading(false);
        return;
      }
      if (spikeRes.ok) {
        const data = await spikeRes.json();
        setSpikeLogs(data);
      }

      // 2. Fetch Top Foods Aggregates
      const topRes = await apiFetch(`${apiUrl}/glucose/top-foods?${queryParam}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (topRes.status === 402 || topRes.status === 403) {
        setShowUpgradePrompt(true);
        setLoading(false);
        return;
      }
      if (topRes.ok) {
        const data = await topRes.json();
        setTopFoods(data);
        setShowUpgradePrompt(false);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleFeedback = async (logId: string, isAccurate: boolean) => {
    if (!token) return;
    setSubmittingFeedbackId(logId);
    try {
      const response = await apiFetch(`${apiUrl}/food-logs/${logId}/feedback`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ isAccurate })
      });

      if (response.ok) {
        // Refresh local items
        fetchAnalysisData();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmittingFeedbackId(null);
    }
  };

  const cardCls = 'rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)]';

  if (showUpgradePrompt) {
    return (
      <div className="pb-24 pt-12 px-6 max-w-5xl mx-auto bg-slate-50 dark:bg-slate-950 min-h-[80vh] flex flex-col items-center justify-center text-center transition-colors duration-300">
        <div className={`${cardCls} w-full max-w-sm p-5 flex flex-col items-center`}>
          <div className="h-10 w-10 bg-blue-50 dark:bg-blue-500/10 text-primary dark:text-primary-light rounded-xl flex items-center justify-center mb-4">
            <CreditCard className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {isIOSAppStoreBlocked ? t('analysis.featureUnavailable', 'Feature Unavailable') : t('analysis.analyticsLocked', 'Advanced Analytics Locked')}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mt-1.5 mb-5 leading-relaxed">
            {isIOSAppStoreBlocked 
              ? t('analysis.iosUnavailable', 'This feature is currently unavailable on iOS.')
              : t('analysis.lockedDesc', 'Advanced glucose trends, food spikes analysis, and classification are available on our premium plans.')}
          </p>
          {!isIOSAppStoreBlocked && (
            <button
              onClick={() => {
                if (onNavigateToTab) {
                  onNavigateToTab('Subscription');
                }
              }}
              className="w-full h-10 px-4 bg-primary hover:bg-primary-dark text-white text-sm font-semibold rounded-xl whitespace-nowrap transition-colors"
            >
              {t('analysis.viewSubscriptionPlans', 'View Subscription Plans')}
            </button>
          )}
        </div>
      </div>
    );
  }

  const foodGroups = [
    {
      key: 'safe',
      items: topFoods.safe ?? [],
      Icon: CheckCircle2,
      chip: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400',
      pill: 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/25',
      title: t('analysis.topSafeFoodsTitle', { threshold: topFoods.safeThreshold ?? 90 }, `Top Safe Foods (Peak ≤ ${topFoods.safeThreshold ?? 90} mg/dL)`),
      empty: t('analysis.noFoodsSafe', 'No foods registered as safe yet.')
    },
    {
      key: 'moderate',
      items: topFoods.moderate ?? [],
      Icon: AlertTriangle,
      chip: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400',
      pill: 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/25',
      title: t('analysis.topModerateFoodsTitle', { min: (topFoods.safeThreshold ?? 90) + 1, max: topFoods.moderateThreshold ?? 110 }, `Top Moderate Foods (${(topFoods.safeThreshold ?? 90) + 1} - ${topFoods.moderateThreshold ?? 110} mg/dL)`),
      empty: t('analysis.noFoodsModerate', 'No foods registered as moderate yet.')
    },
    {
      key: 'avoid',
      items: topFoods.avoid ?? [],
      Icon: XCircle,
      chip: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400',
      pill: 'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/25',
      title: t('analysis.topAvoidFoodsTitle', { threshold: topFoods.moderateThreshold ?? 110 }, `Top Avoid Foods (Peak > ${topFoods.moderateThreshold ?? 110} mg/dL)`),
      empty: t('analysis.noFoodsAvoid', 'No foods registered to avoid yet.')
    }
  ];

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="pb-24 pt-4 px-4 max-w-5xl mx-auto bg-slate-50 dark:bg-slate-950 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100"
    >
      <motion.div 
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1, duration: 0.4 }}
        className="mb-5 flex items-start gap-2.5"
      >
        <div className="h-9 w-9 shrink-0 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-primary dark:text-primary-light flex items-center justify-center">
          <Activity className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">{t('analysis.title', 'Food Analysis & Spike Intelligence')}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
            {t('analysis.subtitle', 'Machine learning correlation between your meals and glucose spikes.')}
          </p>
        </div>
      </motion.div>

      {showUpgradePrompt ? (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2, duration: 0.4 }}
          className={`${cardCls} p-5 text-center`}
        >
          <div className="h-10 w-10 bg-blue-50 dark:bg-blue-500/10 rounded-xl mx-auto flex items-center justify-center mb-4">
            <Lock className="h-6 w-6 text-primary dark:text-primary-light" />
          </div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1.5">{t('analysis.premiumFeature', 'Premium Feature')}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-5 max-w-sm mx-auto leading-relaxed">
            {t('analysis.premiumSubscriptionRequired', 'AI Food Analysis requires a premium subscription. Upgrade to see which exact foods are spiking your glucose.')}
          </p>
          {!isIOSAppStoreBlocked && (
            <button
              onClick={() => {
                if (onNavigateToTab) {
                  onNavigateToTab('Subscription');
                }
              }}
              className="h-10 px-4 bg-primary hover:bg-primary-dark text-white rounded-xl font-semibold text-sm whitespace-nowrap transition-colors"
            >
              {t('analysis.viewSubscriptionPlans', 'View Subscription Plans')}
            </button>
          )}
        </motion.div>
      ) : loading ? (
        <div className={`${cardCls} text-center py-12 text-sm text-slate-500 dark:text-slate-400 font-medium animate-pulse`}>
          {t('common.loading')}
        </div>
      ) : (
        <div className="space-y-6">
          <div>
            {/* Period selector */}
            <div className="flex bg-slate-100 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl p-1 mb-4">
              {[
                { id: 'day', label: t('common.today', 'Today') },
                { id: 'week', label: t('common.7Days', '7 Days') },
                { id: 'month', label: t('common.30Days', '30 Days') },
                { id: 'custom', label: t('analysis.customShort', 'Custom') }
              ].map(({ id, label }) => {
                const isActive = range === id;
                return (
                  <button
                    key={id}
                    onClick={() => {
                      if (id === 'custom') {
                        setShowAnalysisRangeModal(true);
                      } else {
                        setRange(id);
                        setCustomFrom('');
                        setCustomTo('');
                      }
                    }}
                    aria-label={id === 'custom' ? t('common.customRange', 'Custom Range') : undefined}
                    className={`flex-1 min-w-0 h-9 px-1 inline-flex items-center justify-center gap-1 text-xs font-semibold whitespace-nowrap rounded-lg transition-colors ${
                      isActive
                        ? 'bg-primary text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {id === 'custom' && <CalendarRange className="h-3.5 w-3.5 shrink-0" />}
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Custom Range Active Badge */}
            {range === 'custom' && customFrom && customTo && (
              <div className="flex items-center justify-between gap-2.5 bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200/80 dark:border-blue-500/25 rounded-xl px-3 py-2.5 mb-4">
                <div className="flex items-center gap-2 min-w-0 text-xs text-slate-700 dark:text-slate-300">
                  <Calendar className="h-4 w-4 shrink-0 text-primary dark:text-primary-light" />
                  <span className="min-w-0">{t('filteredRangeLabel')} <strong className="font-semibold text-slate-900 dark:text-slate-100">{new Date(customFrom).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric', year: 'numeric' })} – {new Date(customTo).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric', year: 'numeric' })}</strong></span>
                </div>
                <button
                  onClick={() => setShowAnalysisRangeModal(true)}
                  className="shrink-0 h-8 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-primary dark:text-primary-light whitespace-nowrap hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  {t('common.change', 'Change')}
                </button>
              </div>
            )}

            <div className="mb-3 flex items-center gap-2.5">
              <div className="h-8 w-8 shrink-0 rounded-lg bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Utensils className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t('analysis.foodClassification', 'Foods by glucose impact')}</h3>
            </div>

            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.4 }}
              className="grid grid-cols-1 gap-2.5"
            >
              {foodGroups.map(({ key, items, Icon, chip, pill, title, empty }) => (
                <div key={key} className={`${cardCls} overflow-hidden`}>
                  <div className="flex items-center gap-2.5 px-4 pt-4 pb-3">
                    <div className={`h-9 w-9 shrink-0 rounded-xl flex items-center justify-center ${chip}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">{title}</h4>
                  </div>
                  {items.length === 0 ? (
                    <p className="px-4 pb-4 text-xs text-slate-500 dark:text-slate-400">{empty}</p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
                      {items.slice(0, 5).map((food, i) => (
                        <div key={i} className="min-h-[42px] px-4 py-2.5 flex justify-between items-center gap-2.5">
                          <span className="min-w-0 truncate text-sm font-medium text-slate-800 dark:text-slate-200">{food.name}</span>
                          <span className={`shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-full border whitespace-nowrap ${pill}`}>
                            {t('analysis.foodCountPeak', { count: food.count, peak: food.avgPeak }, `${food.count} logs • ${food.avgPeak} mg/dL peak`)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </motion.div>
          </div>

          {/* Section 2: Meal-Spike Correlation */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.4 }}
          >
            <div className="mb-3 flex items-center gap-2.5">
              <div className="h-8 w-8 shrink-0 rounded-lg bg-pink-50 dark:bg-pink-500/10 text-pink-600 dark:text-pink-400 flex items-center justify-center">
                <LineChart className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t('analysis.mealSpikeAnalyzer', 'Meal Spike Analyzer')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">{t('analysis.mealSpikeCaption', 'Glucose before and after each logged meal')}</p>
              </div>
            </div>

            <div className="space-y-3">
              {spikeLogs.length === 0 ? (
                <div className={`${cardCls} p-5 flex flex-col items-center text-center`}>
                  <div className="h-9 w-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center mb-3">
                    <LineChart className="h-5 w-5" />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs leading-relaxed">
                    {t('analysis.noMealAnalysisAvailable', 'No meal analysis available. Upload a report and log food to view spikes.')}
                  </p>
                </div>
              ) : (
                spikeLogs.map((log) => {
                  const analysis = log.glucoseAnalysis;
                  return (
                    <motion.div
                      key={log._id}
                      whileHover={{ scale: 1.01 }}
                      className={`${cardCls} p-4`}
                    >
                      <div className="flex justify-between items-start gap-2.5 mb-3">
                        <div className="min-w-0">
                          <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{log.name}</h4>
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            {new Date(log.loggedAt).toLocaleDateString(activeLocale, { dateStyle: 'medium' })} • {t('foodLog.' + (log.mealType || '').toLowerCase(), log.mealType)}
                          </span>
                        </div>
                        <span className={`shrink-0 inline-flex items-center text-[11px] font-medium px-2 py-0.5 rounded-full border whitespace-nowrap ${
                          analysis.status === 'Safe' ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/25' :
                          analysis.status === 'Moderate' ? 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/25' :
                          'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/25'
                        }`}>
                          {analysis.status === 'Safe' ? t('food.status.safe', 'Safe') : analysis.status === 'Moderate' ? t('food.status.moderate', 'Moderate') : t('food.status.avoid', 'Avoid')}
                        </span>
                      </div>

                      {/* Detail Metrics */}
                      <div className="grid grid-cols-3 gap-2 mb-3">
                        <div className="rounded-xl border bg-slate-50 border-slate-200/80 dark:bg-slate-800/60 dark:border-slate-700 px-2.5 py-2">
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block truncate">{t('analysis.beforeMeal', 'Before Meal')}</span>
                          <span className="text-xl font-semibold text-slate-900 dark:text-slate-100 leading-tight">{analysis.beforeGlucose}</span>
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400">mg/dL</span>
                        </div>
                        <div className="rounded-xl border bg-pink-50/70 border-pink-200/80 dark:bg-pink-500/10 dark:border-pink-500/25 px-2.5 py-2">
                          <span className="text-[11px] font-medium text-pink-700 dark:text-pink-300 block truncate">{t('analysis.postPeak', 'Post Peak')}</span>
                          <span className="text-xl font-semibold text-slate-900 dark:text-slate-100 leading-tight">{analysis.peakGlucose}</span>
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400">mg/dL</span>
                        </div>
                        <div className={`rounded-xl border px-2.5 py-2 ${analysis.difference < 0 ? 'bg-emerald-50/70 border-emerald-200/80 dark:bg-emerald-500/10 dark:border-emerald-500/25' : analysis.difference > 20 ? 'bg-rose-50/70 border-rose-200/80 dark:bg-rose-500/10 dark:border-rose-500/25' : 'bg-slate-50 border-slate-200/80 dark:bg-slate-800/60 dark:border-slate-700'}`}>
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block truncate">{t('analysis.difference', 'Difference')}</span>
                          <span className={`text-xl font-semibold leading-tight ${analysis.difference < 0 ? 'text-emerald-600 dark:text-emerald-400' : analysis.difference > 20 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-slate-100'}`}>
                            {analysis.difference > 0 ? '+' : ''}{analysis.difference}
                          </span>
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400">mg/dL</span>
                        </div>
                      </div>

                      {/* User Feedback Panel */}
                      <div className="flex items-center justify-between gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                        <span className="min-w-0 text-xs text-slate-500 dark:text-slate-400">{t('analysis.spikeAccurateQ', 'Was this spike accurate?')}</span>

                        {log.feedback ? (
                          <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 whitespace-nowrap">
                            <span>{t('userResponseLabel')}</span>
                            <span className="inline-flex items-center gap-1 font-semibold text-primary dark:text-primary-light">
                              {log.feedback.isAccurate ? <ThumbsUp className="h-3.5 w-3.5" /> : <ThumbsDown className="h-3.5 w-3.5" />}
                              {log.feedback.isAccurate ? t('yesLabel') : t('noLabel')}
                            </span>
                          </span>
                        ) : (
                          <div className="shrink-0 flex items-center gap-2">
                            <button
                              onClick={() => handleFeedback(log._id, true)}
                              disabled={submittingFeedbackId === log._id}
                              className="h-8 px-3 bg-white dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap transition-colors disabled:opacity-50"
                            >
                              <ThumbsUp className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span>{t('yesLabel')}</span>
                            </button>
                            <button
                              onClick={() => handleFeedback(log._id, false)}
                              disabled={submittingFeedbackId === log._id}
                              className="h-8 px-3 bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-500/10 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap transition-colors disabled:opacity-50"
                            >
                              <ThumbsDown className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                              <span>{t('noLabel')}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  );
                })
              )}
            </div>
          </motion.div>
        </div>
      )}

      {showAnalysisRangeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 w-full max-w-sm border border-slate-200/70 dark:border-slate-800 shadow-xl animate-scaleIn text-slate-800 dark:text-slate-100">
            <div className="flex items-start gap-2.5 mb-2">
              <div className="h-9 w-9 shrink-0 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-primary dark:text-primary-light flex items-center justify-center">
                <CalendarRange className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t('analysis.selectFoodRange', 'Select Food Analysis Range')}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t('analysis.chooseDatesDesc', 'Choose dates to analyze top safe/avoid foods and meal spikes.')}</p>
              </div>
            </div>

            <div className="space-y-4 my-5">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  {t('common.startDateFrom', 'Start Date (From)')}
                </label>
                <input
                  type="date"
                  value={customFrom || localDateStrDaysAgo(13)}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="w-full h-10 text-sm font-medium text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  {t('common.endDateTo', 'End Date (To)')}
                </label>
                <input
                  type="date"
                  value={customTo || toLocalDateStr()}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="w-full h-10 text-sm font-medium text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
                />
              </div>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowAnalysisRangeModal(false)}
                className="flex-1 h-10 px-3 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-sm font-semibold rounded-xl whitespace-nowrap transition-colors"
              >
                {t('common.cancel', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!customFrom) setCustomFrom(localDateStrDaysAgo(13));
                  if (!customTo) setCustomTo(toLocalDateStr());
                  setRange('custom');
                  setShowAnalysisRangeModal(false);
                }}
                className="flex-1 h-10 px-3 bg-primary hover:bg-primary-dark text-white text-sm font-semibold rounded-xl whitespace-nowrap transition-colors"
              >
                {t('common.applyRange', 'Apply Range')}
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
};
