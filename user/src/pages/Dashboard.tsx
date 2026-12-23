import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useConsultation } from '../context/ConsultationContext';
import { SyncService } from '../services/syncService';
import { useToast } from '../context/ToastContext';
import { TrendingUp, Plus, FileUp, Info, Activity, RefreshCw, Maximize2, RotateCw, ChevronLeft, ChevronRight, Check, Droplets, AlertTriangle, Flame, Lightbulb, Calendar, CalendarRange, ZoomIn, ZoomOut, Download, Bot, X, Scale, HeartHandshake, Dumbbell, Salad } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine, ReferenceArea, CartesianGrid } from 'recharts';
import { motion } from 'framer-motion';
import { DailyLoggingChatbotModal } from '../components/DailyLoggingChatbotModal';
import { AskMitoDrawer } from '../components/AskMitoDrawer';
import { useLanguage } from '../context/LanguageContext';
import { apiFetch } from '../utils/apiFetch';
import { toLocalDateStr } from '../utils/localDate';

interface DashboardProps {
  onNavigateToTab: (tab: string) => void;
  features?: { exportReports?: boolean };
  onBackToTugOfWar?: () => void;
}

interface StabilityScoreGaugeProps {
  percentage: number;
  status: string;
}

const StabilityScoreGauge: React.FC<StabilityScoreGaugeProps> = ({ percentage, status }) => {
  const isPositive = status === 'Goal Achieved' || status === 'On Track';
  const clampedPercentage = Math.min(Math.max(percentage, 0), 100);

  return (
    <div className="relative flex items-center justify-center">
      <svg className="w-20 h-20 transform -rotate-90">
        <circle
          cx="40"
          cy="40"
          r="34"
          stroke="currentColor"
          strokeWidth="6"
          fill="transparent"
          className="text-slate-100 dark:text-slate-800"
        />
        <circle
          cx="40"
          cy="40"
          r="34"
          stroke="currentColor"
          strokeWidth="6"
          fill="transparent"
          strokeDasharray={213.6}
          strokeDashoffset={213.6 - (213.6 * clampedPercentage) / 100}
          strokeLinecap="round"
          className={`transition-all duration-1000 ease-out ${
            isPositive ? 'text-primary' : 'text-amber-500'
          }`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-none">
          {Math.round(clampedPercentage)}%
        </span>
        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
          Stable
        </span>
      </div>
    </div>
  );
};

const LOCALE_MAP: Record<string, string> = {
  en: 'en-US',
  ta: 'ta-IN',
  te: 'te-IN',
  kn: 'kn-IN',
  hi: 'hi-IN'
};

export const Dashboard: React.FC<DashboardProps> = ({ onNavigateToTab, features, onBackToTugOfWar }) => {
  const { token, user, apiUrl, branding, activeMode } = useAuth();
  const { showToast } = useToast();
  const { setPendingRecommendationId } = useConsultation();
  const { t, language } = useLanguage();
  const activeLocale = LOCALE_MAP[language] || 'en-US';

  const getTodayDateStr = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const [currentGlucose, setCurrentGlucose] = useState<number | null>(null);
  const [glucoseReadings, setGlucoseReadings] = useState<any[]>([]);
  const [todayCalories, setTodayCalories] = useState<number>(0);
  const [reportsCount, setReportsCount] = useState<number>(0);
  const [offlineMealsCount, setOfflineMealsCount] = useState<number>(0);
  const [timeInRange, setTimeInRange] = useState<number>(85);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [latestSummaryReport, setLatestSummaryReport] = useState<any | null>(null);
  const [reportsHistory, setReportsHistory] = useState<any[]>([]);
  const [dateRange, setDateRange] = useState<'day' | 'week' | 'month' | 'custom'>('day');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateStr());
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [showRangeModal, setShowRangeModal] = useState<boolean>(false);
  const [chartFitMode, setChartFitMode] = useState<'fit' | 'scroll'>('fit');
  const [exporting, setExporting] = useState(false);
  const [healthInsight, setHealthInsight] = useState<string>('Walking for 10-15 minutes after major meals helps clear circulating glucose, reducing the severity of peak spikes. Try swapping white rice for millets.');
  const [rangeFoodLogs, setRangeFoodLogs] = useState<any[]>([]);
  const [showGlucoseModal, setShowGlucoseModal] = useState(false);
  const [manualGlucose, setManualGlucose] = useState('');
  const [manualTimestamp, setManualTimestamp] = useState('');
  const [submittingGlucose, setSubmittingGlucose] = useState(false);
  const [isChartExpanded, setIsChartExpanded] = useState(false);
  const [isLandscape, setIsLandscape] = useState(false);
  const [todayWater, setTodayWater] = useState<number>(0);
  const [enableHydration, setEnableHydration] = useState<boolean>(true);
  const [enableWorkout, setEnableWorkout] = useState<boolean>(true);
  const [spikeThreshold, setSpikeThreshold] = useState<number>(user?.spikeThreshold ?? 90);
  const [hydrationGoal, setHydrationGoal] = useState<number>(3000);
  const [showActivityModal, setShowActivityModal] = useState(false);
  const [activityType, setActivityType] = useState('Walk');
  const [activityDuration, setActivityDuration] = useState('15');
  const [activitySteps, setActivitySteps] = useState('');
  const [activityCalories, setActivityCalories] = useState('');
  const [activityTimestamp, setActivityTimestamp] = useState('');
  const [showDieticianModal, setShowDieticianModal] = useState(false);
  const [dieticianModalDismissed, setDieticianModalDismissed] = useState(false);
  const [submittingActivity, setSubmittingActivity] = useState(false);
  const [activityLogs, setActivityLogs] = useState<any[]>([]);
  const [showAllActivities, setShowAllActivities] = useState(false);
  const [upcomingAppt, setUpcomingAppt] = useState<any | null>(null);
  const [isApptDismissed, setIsApptDismissed] = useState<boolean>(false);
  const [showChatbotModal, setShowChatbotModal] = useState<boolean>(false);
  const [showAskMito, setShowAskMito] = useState<boolean>(false);
  const [, setPendingHabitsCount] = useState<number>(0);

  useEffect(() => {
    const handleOpen = () => setShowChatbotModal(true);
    window.addEventListener('openDailyCheckinChatbot', handleOpen);
    return () => window.removeEventListener('openDailyCheckinChatbot', handleOpen);
  }, []);

  const getLocalizedInsight = (text: string) => {
    if (!text) return text;
    if (text.includes("Walking for 10-15 minutes after major meals")) return t('insight.walkingAfterMeals', text);
    if (text.includes("Staying hydrated is key!")) return t('insight.stayingHydrated', text);
    if (text.includes("Pair your carbohydrates with healthy fats or proteins")) return t('insight.pairCarbsWithProtein', text);
    if (text.includes("Getting 7-8 hours of quality sleep")) return t('insight.qualitySleepInsulin', text);
    if (text.includes("High stress releases cortisol")) return t('insight.stressCortisolGlucose', text);
    if (text.includes("Try to eat your meals in this order")) return t('insight.eatMealsInOrder', text);
    return text;
  };

  const handleDateStep = (direction: 'prev' | 'next') => {
    const parts = selectedDate.split('-');
    const cur = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    if (dateRange === 'day') {
      cur.setDate(cur.getDate() + (direction === 'next' ? 1 : -1));
    } else if (dateRange === 'week') {
      cur.setDate(cur.getDate() + (direction === 'next' ? 7 : -7));
    } else if (dateRange === 'month') {
      cur.setDate(cur.getDate() + (direction === 'next' ? 30 : -30));
    }
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    if (cur > today) {
      setSelectedDate(getTodayDateStr());
    } else {
      const y = cur.getFullYear();
      const m = String(cur.getMonth() + 1).padStart(2, '0');
      const d = String(cur.getDate()).padStart(2, '0');
      setSelectedDate(`${y}-${m}-${d}`);
    }
  };

  const isAtCurrentDate = () => {
    const todayStr = getTodayDateStr();
    return selectedDate >= todayStr;
  };

  // Find the exact uploaded report that covers the active selected date range
  const getActiveReportForPeriod = (reports: any[]) => {
    if (!reports || reports.length === 0) return null;
    const processedReports = reports.filter(r => r.status === 'Processed');
    if (processedReports.length === 0) return null;

    let qStart = selectedDate || getTodayDateStr();
    let qEnd = selectedDate || getTodayDateStr();

    if (dateRange === 'week') {
      const endD = new Date(selectedDate || new Date());
      const startD = new Date(endD);
      startD.setDate(startD.getDate() - 6);
      qStart = startD.toISOString().split('T')[0];
      qEnd = endD.toISOString().split('T')[0];
    } else if (dateRange === 'month') {
      const endD = new Date(selectedDate || new Date());
      const startD = new Date(endD);
      startD.setDate(startD.getDate() - 29);
      qStart = startD.toISOString().split('T')[0];
      qEnd = endD.toISOString().split('T')[0];
    } else if (dateRange === 'custom') {
      if (customStartDate && customEndDate) {
        qStart = new Date(customStartDate).toISOString().split('T')[0];
        qEnd = new Date(customEndDate).toISOString().split('T')[0];
      }
    }

    // 1. Check for report whose endDateString matches qEnd exactly
    const exactEndMatch = processedReports.find(r => {
      const e = r.pdfSummaryDateRange?.endDateString || (r.pdfSummaryDateRange?.endDate ? new Date(r.pdfSummaryDateRange.endDate).toISOString().split('T')[0] : '');
      return e === qEnd;
    });
    if (exactEndMatch) return exactEndMatch;

    // 2. Check for report that overlaps with [qStart, qEnd]
    const overlapping = processedReports.find(r => {
      const s = r.pdfSummaryDateRange?.startDateString || (r.pdfSummaryDateRange?.startDate ? new Date(r.pdfSummaryDateRange.startDate).toISOString().split('T')[0] : '');
      const e = r.pdfSummaryDateRange?.endDateString || (r.pdfSummaryDateRange?.endDate ? new Date(r.pdfSummaryDateRange.endDate).toISOString().split('T')[0] : '');
      if (!s || !e) return false;
      return qStart <= e && qEnd >= s;
    });
    if (overlapping) return overlapping;

    return processedReports[0];
  };

  useEffect(() => {
    if (reportsHistory.length > 0) {
      const activeReport = getActiveReportForPeriod(reportsHistory);
      setLatestSummaryReport(activeReport);
    }
  }, [reportsHistory, dateRange, selectedDate, customStartDate, customEndDate]);

  // Helper to check if a specific date or active date range overlaps with the latest uploaded report
  const isPeriodOverlappingReport = (report: any): boolean => {
    if (!report) return false;
    const range = report.pdfSummaryDateRange;
    if (!range) return false;
    let s = range.startDateString;
    let e = range.endDateString;
    if (!s && range.startDate) {
      s = new Date(range.startDate).toISOString().split('T')[0];
      e = new Date(range.endDate || range.startDate).toISOString().split('T')[0];
    }
    if (!s || !e) return false;

    if (dateRange === 'day') {
      const qDate = selectedDate || toLocalDateStr();
      return qDate >= s && qDate <= e;
    }
    if (dateRange === 'week') {
      const endD = new Date(selectedDate || new Date());
      const startD = new Date(endD);
      startD.setDate(startD.getDate() - 6);
      const sQ = startD.toISOString().split('T')[0];
      const eQ = endD.toISOString().split('T')[0];
      return sQ <= e && eQ >= s;
    }
    if (dateRange === 'month') {
      const endD = new Date(selectedDate || new Date());
      const startD = new Date(endD);
      startD.setDate(startD.getDate() - 29);
      const sQ = startD.toISOString().split('T')[0];
      const eQ = endD.toISOString().split('T')[0];
      return sQ <= e && eQ >= s;
    }
    if (dateRange === 'custom') {
      if (!customStartDate || !customEndDate) return false;
      const sQ = new Date(customStartDate).toISOString().split('T')[0];
      const eQ = new Date(customEndDate).toISOString().split('T')[0];
      return sQ <= e && eQ >= s;
    }
    return false;
  };

  const hasActiveReportData = (report: any): boolean => {
    if (!report) return false;
    return isPeriodOverlappingReport(report) && !!(
      report.pdfSummaryAverageGlucose != null ||
      report.pdfSummaryTimeInRange != null ||
      report.glucoseVariability != null ||
      (report.dailySummaries && report.dailySummaries.length > 0) ||
      (report.hourlyPatternSummaries && report.hourlyPatternSummaries.length > 0)
    );
  };

  // Dynamically calculate glucose stability hours below spikeThreshold (defaults to 90)
  const calculateStabilityHours = () => {
    const targetHoursPerDay = 17;
    const unitText = dateRange === 'day' ? t('dash.hours24h', 'hours / 24h') : t('dash.hoursDayAvg', 'hours / day (avg)');
    const defaultTargetText = t('dash.stabilityTarget', { threshold: spikeThreshold }, `Target: Stay below ${spikeThreshold} mg/dL for 17 hrs a day`);

    // 1. If we have readings in database for the queried period (Day, Week, Month, or Custom)
    if (glucoseReadings.length > 0) {
      const belowCount = glucoseReadings.filter(r => r.value <= spikeThreshold).length;
      const totalCount = glucoseReadings.length;
      const percentage = Math.round((belowCount / totalCount) * 100);
      const hoursPerDay = parseFloat(((belowCount / totalCount) * 24).toFixed(1));

      let status = 'Need Attention';
      if (hoursPerDay >= targetHoursPerDay) {
        status = 'Goal Achieved';
      } else if (hoursPerDay >= targetHoursPerDay * 0.7) {
        status = 'On Track';
      }

      return {
        hours: hoursPerDay,
        percentage,
        status,
        unitText,
        label: defaultTargetText,
        hasData: true,
        source: 'TIMESTAMPED_READINGS'
      };
    }

    // 2. If no point readings, but the queried period overlaps with an uploaded summary report
    if (hasActiveReportData(latestSummaryReport)) {
      const tir = latestSummaryReport.pdfSummaryTimeInRange != null ? latestSummaryReport.pdfSummaryTimeInRange : 76;
      const hoursPerDay = parseFloat(((tir / 100) * 24).toFixed(1));
      let status = 'Need Attention';
      if (hoursPerDay >= targetHoursPerDay) {
        status = 'Goal Achieved';
      } else if (hoursPerDay >= targetHoursPerDay * 0.7) {
        status = 'On Track';
      }

      return {
        hours: hoursPerDay,
        percentage: tir,
        status,
        unitText,
        label: defaultTargetText,
        hasData: true,
        source: 'PDF_AGP_SUMMARY'
      };
    }

    // 3. Otherwise, No Data
    const periodLabel = dateRange === 'day' ? (selectedDate === getTodayDateStr() ? 'today' : `this date (${selectedDate})`) : dateRange === 'week' ? 'this week' : 'this month';
    return {
      hours: '--',
      percentage: 0,
      status: 'No Data',
      unitText,
      label: `No glucose logged for ${periodLabel}. Upload a CGM report or log a reading to track stability.`,
      hasData: false,
      source: 'NO_DATA'
    };
  };

  const stability = calculateStabilityHours();

  const calculateAverageGlucose = () => {
    if (glucoseReadings.length === 0) return null;
    const sum = glucoseReadings.reduce((acc, r) => acc + r.value, 0);
    return Math.round(sum / glucoseReadings.length);
  };

  const chartScrollRef = React.useRef<HTMLDivElement>(null);
  const fullscreenScrollRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chartScrollRef.current) {
      chartScrollRef.current.scrollLeft = 0;
    }
  }, [glucoseReadings, dateRange]);

  useEffect(() => {
    if (user?.spikeThreshold) {
      setSpikeThreshold(user.spikeThreshold);
    }
  }, [user]);

  useEffect(() => {
    if (glucoseReadings.length > 0) {
      const stability = calculateStabilityHours();
      if (stability.hasData && typeof stability.hours === 'number' && stability.hours < 14 && !dieticianModalDismissed) {
        setShowDieticianModal(true);
      }
    }
  }, [glucoseReadings, dieticianModalDismissed]);

  useEffect(() => {
    if (isChartExpanded && fullscreenScrollRef.current) {
      setTimeout(() => {
        if (fullscreenScrollRef.current) {
          fullscreenScrollRef.current.scrollLeft = fullscreenScrollRef.current.scrollWidth;
        }
      }, 100);
    }
  }, [isChartExpanded, glucoseReadings]);

  useEffect(() => {
    fetchDashboardData();
    // Count offline queued items
    setOfflineMealsCount(SyncService.getPendingCount(user?.id));
  }, [token, dateRange, selectedDate, customStartDate, customEndDate]);

  const fetchDashboardData = async () => {
    if (!token) return;
    try {
      // 1. Fetch Glucose Readings
      const queryDateStr = selectedDate || toLocalDateStr();
      let start = new Date(queryDateStr);
      start.setHours(0, 0, 0, 0);
      let end = new Date(queryDateStr);
      end.setHours(23, 59, 59, 999);
      
      if (dateRange === 'week') {
        start.setDate(start.getDate() - 7);
      } else if (dateRange === 'month') {
        start.setMonth(start.getMonth() - 1);
      } else if (dateRange === 'custom') {
        start = new Date(customStartDate);
        start.setHours(0, 0, 0, 0);
        end = new Date(customEndDate);
        end.setHours(23, 59, 59, 999);
      }

      const glucoseUrl = `${apiUrl}/glucose?startDate=${start.toISOString()}&endDate=${end.toISOString()}`;
      const authHeaders = { 'Authorization': `Bearer ${token}` };

      // Date windows
      const startOfDay = new Date(selectedDate);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(selectedDate);
      endOfDay.setHours(23, 59, 59, 999);

      let foodRangeStart = new Date(selectedDate);
      foodRangeStart.setHours(0, 0, 0, 0);
      let foodRangeEnd = new Date(selectedDate);
      foodRangeEnd.setHours(23, 59, 59, 999);
      if (dateRange === 'week') {
        foodRangeStart.setDate(foodRangeStart.getDate() - 7);
      } else if (dateRange === 'month') {
        foodRangeStart.setMonth(foodRangeStart.getMonth() - 1);
      }
      let foodRangeUrl = `${apiUrl}/food-logs?startDate=${foodRangeStart.toISOString()}&endDate=${foodRangeEnd.toISOString()}`;

      let activityRangeStart = new Date(selectedDate);
      activityRangeStart.setHours(0, 0, 0, 0);
      let activityRangeEnd = new Date(selectedDate);
      activityRangeEnd.setHours(23, 59, 59, 999);
      if (dateRange === 'week') {
        activityRangeStart.setDate(activityRangeStart.getDate() - 7);
      } else if (dateRange === 'month') {
        activityRangeStart.setMonth(activityRangeStart.getMonth() - 1);
      }
      let activityUrl = `${apiUrl}/activity-logs?startDate=${activityRangeStart.toISOString()}&endDate=${activityRangeEnd.toISOString()}`;

      let wfMode = 'STANDARD';
      if (activeMode === 'TREATMENT') wfMode = 'CANCER_PATIENT';
      else if (activeMode === 'SECONDARY_PREVENTION') wfMode = 'SECONDARY_PREVENTION';

      // Resolves to parsed JSON when the response is OK, otherwise undefined.
      const getJsonIfOk = async (url: string, init?: Parameters<typeof apiFetch>[1]): Promise<any> => {
        const res = await apiFetch(url, init);
        return res.ok ? res.json() : undefined;
      };

      // All dashboard requests are independent: fire them in parallel. Each section below
      // renders from its own result, so one failing/timing-out request doesn't block the rest.
      const [
        glucoseR, foodR, reportsR, rangeFoodR, insightR, configR, activityR, apptR, habitsR, wfR
      ] = await Promise.allSettled([
        getJsonIfOk(glucoseUrl, { headers: authHeaders }),                                           // 1. Glucose readings
        getJsonIfOk(`${apiUrl}/food-logs?startDate=${startOfDay.toISOString()}&endDate=${endOfDay.toISOString()}`, { headers: authHeaders }), // 2. Today's food logs
        getJsonIfOk(`${apiUrl}/reports`, { headers: authHeaders }),                                    // 3. Reports (also used for check-in count)
        getJsonIfOk(foodRangeUrl, { headers: authHeaders }),                                           // Food logs for chart overlays
        getJsonIfOk(`${apiUrl}/health-insights/current`, { headers: authHeaders }),                    // 4. Health insight
        getJsonIfOk(`${apiUrl}/config/public`, { auth: false }),                                       // 4.5 Public config
        getJsonIfOk(activityUrl, { headers: authHeaders }),                                            // 6. Activity logs (history card)
        getJsonIfOk(`${apiUrl}/patient/appointments`, { headers: authHeaders }),                       // 7. Appointments
        getJsonIfOk(`${apiUrl}/habits?type=all&days=1`, { headers: authHeaders }),                     // 8. Today's habit logs
        getJsonIfOk(`${apiUrl}/daily-logging-workflows/active?mode=${wfMode}`, { headers: authHeaders }) // 8b. Active workflow
      ]);
      const valueOf = (r: PromiseSettledResult<any>): any => (r.status === 'fulfilled' ? r.value : undefined);
      const logRejected = (r: PromiseSettledResult<any>, label: string) => {
        if (r.status === 'rejected') console.error(`Error fetching ${label}:`, r.reason);
      };

      // 1. Glucose Readings
      try {
        const data = valueOf(glucoseR);
        if (data !== undefined) {
          setGlucoseReadings(data);
          if (data.length > 0) {
            // Take the latest reading as current glucose
            const latest = data[data.length - 1];
            setCurrentGlucose(latest.value);

            // Calculate actual Time in Range (70 to 140 mg/dL is standard)
            const inRange = data.filter((r: any) => r.value >= 70 && r.value <= 140).length;
            setTimeInRange(Math.round((inRange / data.length) * 100));
          } else {
            setGlucoseReadings([]);
            setCurrentGlucose(null);
            setTimeInRange(0);
          }
        }
        logRejected(glucoseR, 'glucose readings');
      } catch (glucoseErr) {
        console.error('Error processing glucose readings:', glucoseErr);
      }

      // 2. Today's food logs
      try {
        const meals = valueOf(foodR);
        if (meals !== undefined) {
          const calories = meals.reduce((sum: number, m: any) => sum + (m.calories * m.quantity), 0);
          setTodayCalories(Math.round(calories));
        }
        logRejected(foodR, 'food logs');
      } catch (foodErr) {
        console.error('Error processing food logs:', foodErr);
      }

      // 3. Report count and latest summary report
      const reportsHistoryData: any = valueOf(reportsR);
      try {
        if (reportsHistoryData !== undefined) {
          setReportsCount(reportsHistoryData.length);
          setReportsHistory(reportsHistoryData);
          const matchingReport = getActiveReportForPeriod(reportsHistoryData);
          setLatestSummaryReport(matchingReport);
        }
        logRejected(reportsR, 'reports');
      } catch (reportErr) {
        console.error('Error processing reports:', reportErr);
      }

      // Food logs for chart overlays
      if (valueOf(rangeFoodR) !== undefined) {
        setRangeFoodLogs(valueOf(rangeFoodR));
      }
      logRejected(rangeFoodR, 'range food logs');

      // 4. Current active Health Insight
      const insightData = valueOf(insightR);
      if (insightData && insightData.content) {
        setHealthInsight(insightData.content);
      }
      logRejected(insightR, 'health insight');

      // 4.5. Public configurations
      const configData = valueOf(configR);
      if (configData !== undefined) {
        setEnableHydration(configData.enableHydrationTracker ?? true);
        setHydrationGoal(configData.hydrationDailyLimitMl ?? 3000);
        setEnableWorkout(configData.enableWorkoutTracker ?? true);
      }
      logRejected(configR, 'public config');

      // 5. Fetch water logged today from localStorage
      const dateString = dateRange === 'day' ? selectedDate : toLocalDateStr();
      const storedWaterKey = `fastgluco_water_${user?.id || 'guest'}_${dateString}`;
      const savedWater = localStorage.getItem(storedWaterKey);
      setTodayWater(savedWater ? parseInt(savedWater) : 0);

      // 7. Upcoming confirmed appointments
      try {
        const activities = valueOf(activityR);
        if (Array.isArray(activities)) {
          setActivityLogs([...activities].sort((a: any, b: any) => new Date(b.loggedAt).getTime() - new Date(a.loggedAt).getTime()));
        }
        logRejected(activityR, 'activity logs');
      } catch (err) {
        console.error('Error processing activity logs:', err);
      }

      try {
        const appts = valueOf(apptR);
        if (appts !== undefined) {
          const confirmedFuture = appts
            .filter((a: any) => a.status === 'confirmed')
            .sort((a: any, b: any) => new Date(`${a.date}T${a.time}`).getTime() - new Date(`${b.date}T${b.time}`).getTime())[0];

          if (confirmedFuture) {
            const dismissedId = localStorage.getItem(`dismissed_appt_${confirmedFuture._id}`);
            setIsApptDismissed(!!dismissedId);
          }
          setUpcomingAppt(confirmedFuture || null);
        }
        logRejected(apptR, 'upcoming appointments');
      } catch (apptErr) {
        console.error('Error fetching upcoming appointments:', apptErr);
      }

      // 8. Today's Habit Logs to determine pending check-in count
      try {
        const habitsData = valueOf(habitsR);
        logRejected(habitsR, 'today habits count');
        if (habitsData !== undefined) {
          const todayStr = new Date().toDateString();
          const todayLogs = habitsData.filter((h: any) =>
            new Date(h.timestamp || h.createdAt).toDateString() === todayStr
          );
          if (todayLogs.length > 0) {
            localStorage.setItem('mito_last_habit_log_date', todayStr);
          }
          const envHabit = todayLogs.find((h: any) => (h.type || '').toUpperCase() === 'ENVIRONMENTAL');
          const envAnswers = envHabit?.value?.answers || {};

          let activeSteps: string[] = [];
          const wfData = valueOf(wfR);
          if (wfData !== undefined) {
            activeSteps = (wfData?.steps || []).filter((s: any) => s.isEnabled).map((s: any) => s.stepId || s.id || s.title);
          }
          if (activeSteps.length === 0) {
            activeSteps = activeMode === 'TREATMENT'
              ? ['stillness', 'joy', 'stress', 'sleep', 'report_upload']
              : ['sleep', 'movement', 'fasting', 'stillness', 'stress'];
          }

          let reportsLoggedToday = false;
          if (reportsHistoryData !== undefined) {
            reportsLoggedToday = (reportsHistoryData || []).some((r: any) => new Date(r.createdAt || r.uploadedAt).toDateString() === todayStr);
          }

          const checkStepCompleted = (stepId: string): boolean => {
            const s = (stepId || '').toLowerCase();
            if (todayLogs.some((h: any) => (h.value?.stepId && h.value.stepId.toLowerCase() === s) || (h.type && h.type.toLowerCase() === s))) {
              return true;
            }
            if (s === 'stress' || s === 'caregiver_stress') return todayLogs.some((h: any) => (h.type || '').toUpperCase() === 'STRESS');
            if (s === 'stress_breath_rate') return todayLogs.some((h: any) => h.value?.stepId === 'stress_breath_rate' || h.value?.breathCount !== undefined || h.value?.breathRate !== undefined);
            if (s === 'sleep') return todayLogs.some((h: any) => (h.type || '').toUpperCase() === 'SLEEP');
            if (s === 'sleep_latency') return todayLogs.some((h: any) => h.value?.stepId === 'sleep_latency' || (h.value?.difficultyFallingAsleep !== undefined && h.value?.difficultyFallingAsleep !== null));
            if (s === 'snoring' || s === 'sleep_snoring') return todayLogs.some((h: any) => h.value?.stepId === 'snoring' || h.value?.stepId === 'sleep_snoring' || (h.value?.snoring !== undefined && h.value?.snoring !== null));
            if (s === 'fasting') return todayLogs.some((h: any) => (h.type || '').toUpperCase() === 'FASTING');
            if (s === 'movement') return todayLogs.some((h: any) => (h.type || '').toUpperCase() === 'MOVEMENT');
            if (s === 'stillness') return todayLogs.some((h: any) => (h.type || '').toUpperCase() === 'STILLNESS');
            if (s === 'joy') return todayLogs.some((h: any) => (h.type || '').toUpperCase() === 'JOY');
            if (s === 'joy_stillness') return todayLogs.some((h: any) => ['JOY', 'STILLNESS'].includes((h.type || '').toUpperCase()));
            if (s === 'smoking') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('SMOKING'));
            if (s === 'alcohol') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('ALCOHOL'));
            if (s === 'substances') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('SUBSTANCE'));
            if (s === 'antioxidants') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('ANTIOXIDANT') || (h.type || '').toUpperCase() === 'REPAIR_HABIT');
            if (s === 'kitchen' || s === 'env_kitchen') return todayLogs.some((h: any) => ((h.type || '').toUpperCase().includes('KITCHEN') && (h.value?.answers?.kitchenQ1 !== undefined || (typeof h.value === 'object' && h.value?.score !== undefined && !h.value?.answers?.kitchenQ4 && !h.value?.answers?.kitchenQ5))) || envAnswers.kitchenQ1 !== undefined);
            if (s === 'kitchen_high_temp' || s === 'cooking_temp') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('KITCHEN') && h.value?.answers?.kitchenQ4 !== undefined);
            if (s === 'kitchen_smoked_fish' || s === 'smoked_fish') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('KITCHEN') && h.value?.answers?.kitchenQ5 !== undefined);
            if (s === 'gut_health') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('GASTRIC') || (h.type || '').toUpperCase().includes('DENTAL'));
            if (s === 'genetics' || s === 'genetics_substances') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('GENETIC'));
            if (s === 'damage_habits') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('DAMAGE'));
            if (s === 'repair_habits') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('REPAIR'));
            if (s === 'screening') return todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('SCREEN'));
            if (s === 'report_upload' || s.includes('report')) return reportsLoggedToday || todayLogs.some((h: any) => (h.type || '').toUpperCase().includes('REPORT') || h.value?.stepId === 'report_upload');
            if (s === 'env_air') return (envAnswers.airQ1 !== undefined && envAnswers.airQ1 !== null) || (envAnswers.airQ2 !== undefined && envAnswers.airQ2 !== null) || (envAnswers.airQ3 !== undefined && envAnswers.airQ3 !== null);
            if (s === 'env_water') return envAnswers.waterQ1 !== undefined && envAnswers.waterQ1 !== null;
            if (s === 'env_pesticides') return envAnswers.pesticidesQ1 !== undefined && envAnswers.pesticidesQ1 !== null;
            if (s === 'env_microplastics') return envAnswers.microplasticsQ1 !== undefined && envAnswers.microplasticsQ1 !== null;
            return false;
          };

          const pendingCount = activeSteps.filter(s => !checkStepCompleted(s)).length;
          setPendingHabitsCount(pendingCount);
        }
      } catch (habitErr) {
        console.error('Error fetching today habits count:', habitErr);
      }
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
    }
  };

  const handleSyncOffline = async () => {
    if (!token) return;
    const count = await SyncService.syncOfflineQueue(token, apiUrl, user?.id);
    // Reflect what is actually still queued (partial syncs keep failed items)
    setOfflineMealsCount(SyncService.getPendingCount(user?.id));
    if (count > 0) {
      setSyncMessage(`Synced ${count} offline meals successfully!`);
      fetchDashboardData();
      setTimeout(() => setSyncMessage(null), 4000);
    }
  };

  const handleExportCSV = async () => {
    if (!token) return;
    setExporting(true);
    try {
      const start = new Date(selectedDate);
      start.setHours(0, 0, 0, 0);
      const end = new Date(selectedDate);
      end.setHours(23, 59, 59, 999);
      
      if (dateRange === 'week') {
        start.setDate(start.getDate() - 7);
      } else if (dateRange === 'month') {
        start.setMonth(start.getMonth() - 1);
      }

      const response = await apiFetch(`${apiUrl}/glucose/export?startDate=${start.toISOString()}&endDate=${end.toISOString()}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!response.ok) throw new Error('Export failed');
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const safeAppName = branding.appName.replace(/[^a-z0-9]/gi, '_');
      a.download = `${safeAppName}_Report-${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      showToast('Failed to export data.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleLogGlucose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !manualGlucose) return;

    const value = parseFloat(manualGlucose);
    if (isNaN(value) || value <= 0) {
      showToast('Please enter a valid glucose value.', 'error');
      return;
    }

    setSubmittingGlucose(true);
    try {
      const timestamp = manualTimestamp ? new Date(manualTimestamp).toISOString() : new Date().toISOString();
      const response = await apiFetch(`${apiUrl}/glucose/manual`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ value, timestamp })
      });

      const data = await response.json();
      if (response.ok) {
        showToast('Glucose reading logged successfully!', 'success');
        setShowGlucoseModal(false);
        setManualGlucose('');
        setManualTimestamp('');
        fetchDashboardData(); // Refresh chart & readings
      } else {
        showToast(data.message || 'Failed to log glucose.', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Error logging glucose.', 'error');
    } finally {
      setSubmittingGlucose(false);
    }
  };

  const handleAddWater = (amount: number) => {
    const dateString = dateRange === 'day' ? selectedDate : toLocalDateStr();
    const key = `fastgluco_water_${user?.id || 'guest'}_${dateString}`;
    const newAmount = todayWater + amount;
    setTodayWater(newAmount);
    localStorage.setItem(key, newAmount.toString());
    showToast(`Logged ${amount}ml of water!`, 'success');
  };

  const handleLogActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSubmittingActivity(true);
    try {
      const response = await apiFetch(`${apiUrl}/activity-logs`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          type: activityType,
          durationMinutes: parseInt(activityDuration, 10),
          steps: activitySteps ? parseInt(activitySteps, 10) : undefined,
          caloriesBurned: activityCalories ? parseInt(activityCalories, 10) : undefined,
          loggedAt: activityTimestamp ? new Date(activityTimestamp).toISOString() : new Date().toISOString(),
          source: 'Manual'
        })
      });

      if (response.ok) {
        showToast('Activity logged successfully!', 'success');
        setShowActivityModal(false);
        setActivitySteps('');
        setActivityCalories('');
        setActivityTimestamp('');
        fetchDashboardData();
      } else {
        const data = await response.json();
        showToast(data.message || 'Failed to log activity.', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Error connecting to server.', 'error');
    } finally {
      setSubmittingActivity(false);
    }
  };

  const handleDeleteActivity = async (id: string) => {
    if (!token || !id) return;
    if (!window.confirm(t('dashboard.deleteActivityConfirm', 'Delete this activity?'))) return;
    try {
      const response = await apiFetch(`${apiUrl}/activity-logs/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setActivityLogs(prev => prev.filter(a => a._id !== id));
      showToast(t('dashboard.activityDeleted', 'Activity deleted'), 'info');
    } catch (err) {
      console.error('Failed to delete activity', err);
      showToast(t('dashboard.activityDeleteFailed', 'Could not delete the activity. Please try again.'), 'error');
    }
  };

  // Format time labels for chart axis
  const formatChartData = () => {
    let sourceReadings = [...glucoseReadings];

    // If point readings count is 0, but queried date or period overlaps with report data, render the AGP curve
    if (sourceReadings.length === 0 && hasActiveReportData(latestSummaryReport)) {
      const repAvg = latestSummaryReport.pdfSummaryAverageGlucose || 90;
      const hourlyPatterns = latestSummaryReport.hourlyPatternSummaries || [];

      if (dateRange === 'day') {
        const refDateStr = selectedDate || getTodayDateStr();
        const ds = latestSummaryReport.dailySummaries?.find((s: any) => s.dateString === refDateStr || s.date?.toString().startsWith(refDateStr));
        const dayAvg = ds?.averageGlucose || repAvg;
        const scaleFactor = dayAvg / repAvg;

        hourlyPatterns.forEach((hp: any) => {
          const hourMap: { [k: string]: number } = {
            '12am': 0, '2am': 2, '4am': 4, '6am': 6, '8am': 8, '10am': 10,
            '12pm': 12, '2pm': 14, '4pm': 16, '6pm': 18, '8pm': 20, '10pm': 22
          };
          const h = hourMap[hp.hourLabel] !== undefined ? hourMap[hp.hourLabel] : 0;
          const ptDate = new Date(`${refDateStr}T00:00:00`);
          ptDate.setHours(h, 0, 0, 0);

          sourceReadings.push({
            timestamp: ptDate.toISOString(),
            value: Math.round(hp.medianGlucose * scaleFactor),
            isHourlyPatternSummary: true,
            hourLabel: hp.hourLabel,
            timeLabel: hp.hourLabel
          });
        });
      } else {
        // Multi-day timeline for Week, Month, or Custom
        let startD = new Date(selectedDate);
        let endD = new Date(selectedDate);

        if (dateRange === 'week') {
          startD.setDate(startD.getDate() - 6);
        } else if (dateRange === 'month') {
          startD.setDate(startD.getDate() - 29);
        } else if (dateRange === 'custom' && customStartDate && customEndDate) {
          startD = new Date(customStartDate);
          endD = new Date(customEndDate);
        }

        const cur = new Date(startD);
        cur.setHours(0, 0, 0, 0);
        endD.setHours(23, 59, 59, 999);

        while (cur <= endD) {
          const dKey = cur.toISOString().split('T')[0];
          const ds = latestSummaryReport.dailySummaries?.find((s: any) => s.dateString === dKey || s.date?.toString().startsWith(dKey));
          const dayAvg = ds?.averageGlucose || repAvg;
          const scaleFactor = dayAvg / repAvg;
          const dateLabel = cur.toLocaleDateString(activeLocale, { day: 'numeric', month: 'short' });

          // Plot 12 2-hourly pattern points per day across the full 24h cycle
          const dayHourOffsets = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22];
          dayHourOffsets.forEach((h, hIdx) => {
            const hourIdx = hIdx % (hourlyPatterns.length || 12);
            const baseMedian = hourlyPatterns[hourIdx]?.medianGlucose || repAvg;
            const ptDate = new Date(cur);
            ptDate.setHours(h, 0, 0, 0);

            sourceReadings.push({
              timestamp: ptDate.toISOString(),
              value: Math.round(baseMedian * scaleFactor),
              isHourlyPatternSummary: false,
              timeLabel: dateLabel,
              hourLabel: `${dateLabel} ${hourlyPatterns[hourIdx]?.hourLabel || `${h}:00`}`
            });
          });

          cur.setDate(cur.getDate() + 1);
        }
      }
    }

    const formattedReadings = sourceReadings.map(r => {
      if (!r.timestamp) return { ...r, timestampMs: 0 };
      try {
        const date = new Date(r.timestamp);
        if (isNaN(date.getTime())) return { ...r, timestampMs: 0 };
        return {
          ...r,
          timestampMs: date.getTime(),
          timeLabel: r.timeLabel || (dateRange === 'day' ? date.toLocaleTimeString(activeLocale, { hour: '2-digit', minute: '2-digit' }) : date.toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' })),
          displayLabel: date.toLocaleString(activeLocale, { dateStyle: 'short', timeStyle: 'short' }),
          meal: null as any
        };
      } catch (e) {
        return { ...r, timestampMs: 0 };
      }
    });

    // Match food logs that occurred close to the glucose reading (up to 75 mins on summary charts)
    rangeFoodLogs.forEach(food => {
      const foodTime = new Date(food.loggedAt).getTime();
      let closestPoint: any = null;
      let minDiff = 75 * 60 * 1000; // 75 mins window for AGP 2-hour points

      formattedReadings.forEach(pt => {
        if (pt.timestampMs) {
          const diff = Math.abs(pt.timestampMs - foodTime);
          if (diff < minDiff) {
            minDiff = diff;
            closestPoint = pt;
          }
        }
      });

      if (closestPoint) {
        closestPoint.meal = {
          name: food.name,
          mealType: food.mealType,
          calories: Math.round((food.calories || 0) * (food.quantity || 1)),
          carbs: Math.round((food.carbs || 0) * (food.quantity || 1)),
          protein: Math.round((food.protein || 0) * (food.quantity || 1)),
          fat: Math.round((food.fat || 0) * (food.quantity || 1)),
          quantity: food.quantity || 1,
          photoUrl: food.photoUrl
        };
      }
    });

    return formattedReadings;
  };

  const CustomDot = (props: any) => {
    const { cx, cy, payload } = props;
    if (payload && payload.meal) {
      return (
        <g key={payload._id || payload.timestamp}>
          {/* Pulse ring for meal spikes */}
          <circle cx={cx} cy={cy} r={8} fill="#EF4444" opacity={0.3} />
          {/* Inner solid marker dot */}
          <circle cx={cx} cy={cy} r={4.5} fill="#EF4444" stroke="#FFFFFF" strokeWidth={1.5} />
        </g>
      );
    }
    return null;
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      const val = data.value;
      const isStable = val <= spikeThreshold && val >= 70;
      const isLow = val < 70;

      // Format clean date & time (e.g., "26 Aug 2026 • 10:00 AM" or "27 Mar 2025 • 01:30 AM")
      const dateObj = data.timestamp ? new Date(data.timestamp) : (label ? new Date(label) : null);
      let dateString = '';
      if (dateObj && !isNaN(dateObj.getTime())) {
        dateString = `${dateObj.toLocaleDateString(activeLocale, { day: 'numeric', month: 'short', year: 'numeric' })} • ${dateObj.toLocaleTimeString(activeLocale, { hour: '2-digit', minute: '2-digit' })}`;
      } else if (data.hourLabel) {
        dateString = `${data.hourLabel} • ${t('dashboard.glucoseReading', 'Glucose Reading')}`;
      } else {
        dateString = t('dashboard.glucoseReading', 'Glucose Reading');
      }

      return (
        <div className="bg-slate-900/95 border border-slate-700/60 text-white p-3 rounded-2xl shadow-2xl min-w-[210px] max-w-[260px] pointer-events-none">
          {/* Header: Date/Time + Status Badge */}
          <div className="flex items-center justify-between gap-2 mb-2 pb-1.5 border-b border-slate-800">
            <span className="text-[11px] font-bold text-slate-300 truncate">{dateString}</span>
            <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
              isLow ? 'bg-sky-500/20 text-sky-400 border border-sky-500/30' :
              isStable ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' :
              'bg-rose-500/20 text-rose-400 border border-rose-500/30'
            }`}>
              {isLow ? 'Low' : isStable ? 'Stable' : 'Spike'}
            </span>
          </div>

          {/* Reading Line */}
          <div className="flex items-baseline justify-between mb-1">
            <span className="text-xs font-semibold text-slate-400">{t('dash.glucoseLevel', 'Glucose Level:')}</span>
            <div className="flex items-baseline gap-1">
              <span className="text-base font-semibold text-white tracking-tight">{val}</span>
              <span className="text-[11px] font-bold text-slate-400">mg/dL</span>
            </div>
          </div>

          {/* Target Reference Info */}
          <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-800/80">
            <span>{t('dash.targetRange', { max: spikeThreshold })}</span>
            <span className="text-slate-500 font-medium">{t('dash.libreviewCgm', 'LibreView CGM')}</span>
          </div>

          {/* Meal details if logged */}
          {data.meal && (
            <div className="pt-2 border-t border-slate-800 mt-2">
              <span className="text-[11px] text-slate-400 font-bold block mb-1">{t('dash.loggedMeal', 'Logged Meal')}</span>
              <p className="text-xs font-bold text-rose-400 truncate mb-1.5" title={data.meal.name}>🍴 {data.meal.name}</p>
              <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-300 bg-slate-950/60 p-2 rounded-xl border border-slate-800">
                <div>{t('foodLog.calories', 'Calories')}: <span className="font-bold text-white">{data.meal.calories ?? 0} kcal</span></div>
                <div>{t('foodLog.carbs', 'Carbs')}: <span className="font-bold text-white">{data.meal.carbs ?? 0}g</span></div>
                <div>{t('foodLog.protein', 'Protein')}: <span className="font-bold text-white">{data.meal.protein ?? 0}g</span></div>
                <div>{t('foodLog.fat', 'Fat')}: <span className="font-bold text-white">{data.meal.fat ?? 0}g</span></div>
              </div>
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <>
      {/* Ask Mito & Clinical Consultations Drawer */}
      <AskMitoDrawer
        isOpen={showAskMito}
        onClose={() => setShowAskMito(false)}
        onNavigateToTab={onNavigateToTab}
      />

      <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="pb-36 pt-2 px-3 max-w-5xl mx-auto font-sans antialiased text-slate-800 dark:text-slate-100"
    >
      {/* Welcome Header */}
      <motion.div 
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1, duration: 0.4 }}
        className="flex items-center justify-between gap-2.5 mb-5"
      >
        <div className="min-w-0 flex-1 pr-2">
          <span className="text-xs text-slate-500 dark:text-slate-400 block">
            {new Date().toLocaleDateString(activeLocale, { weekday: 'long', day: 'numeric', month: 'short' })}
          </span>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-50 mt-0.5 tracking-tight truncate leading-snug max-w-[210px] min-[380px]:max-w-[260px] sm:max-w-none">
            {(() => {
              const h = new Date().getHours();
              if (h >= 5 && h < 12) return t('dashboard.goodMorning', 'Good Morning');
              if (h >= 12 && h < 18) return t('dashboard.goodAfternoon', 'Good Afternoon');
              return t('dashboard.goodEvening', 'Good Evening');
            })()},{' '}
            <span className="text-primary dark:text-blue-400">
              {user?.name?.split(' ')[0] || 'Patient'}
            </span>
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => fetchDashboardData()}
            className="h-9 w-9 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 border border-slate-200/70 dark:border-slate-800 rounded-xl flex items-center justify-center transition-colors active:scale-95 cursor-pointer shrink-0"
            title="Refresh Data"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
          <div className="h-9 w-9 bg-primary text-white rounded-xl flex items-center justify-center font-semibold text-sm shrink-0">
            {user?.name ? user.name.charAt(0).toUpperCase() : 'P'}
          </div>
        </div>
      </motion.div>

      {/* Cellular Defense Strength Hero Banner (Clean Medical Health Card) */}
      {onBackToTugOfWar && (
        <motion.button
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.4 }}
          whileHover={{ scale: 1.005 }}
          whileTap={{ scale: 0.99 }}
          onClick={onBackToTugOfWar}
          className="w-full mb-4 rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:shadow-none p-4 flex items-center justify-between gap-2.5 text-left hover:border-blue-300 dark:hover:border-blue-700 transition-colors duration-200 cursor-pointer group"
        >
          <div className="flex-1 min-w-0 flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-blue-50 dark:bg-blue-500/15 flex items-center justify-center shrink-0 text-primary dark:text-blue-400">
              <Scale className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mb-0.5">
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t('dash.cellularDefenseStrength', 'Cellular Defense Strength')}</span>
                <span className="flex items-center gap-1 text-[11px] font-medium bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full shrink-0">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  {t('dash.live', 'Live')}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug truncate">
                See how daily habits shift the balance between repair & damage
              </p>
            </div>
          </div>

          <div className="h-8 w-8 rounded-lg text-slate-400 group-hover:text-primary dark:text-slate-500 dark:group-hover:text-blue-400 flex items-center justify-center shrink-0 transition-colors">
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </div>
        </motion.button>
      )}




      {/* Offline sync message */}
      {offlineMealsCount > 0 && (
        <div className="mb-4 p-4 bg-teal-50/70 dark:bg-teal-500/10 border border-teal-200/80 dark:border-teal-500/25 rounded-2xl flex items-center justify-between gap-2.5 animate-slide-in">
          <div className="flex items-center space-x-3 text-teal-800 dark:text-teal-200 text-sm font-medium">
            <Info className="h-5 w-5 text-teal-600 shrink-0" />
            <span>{t('dash.offlineMealsQueued', { count: offlineMealsCount }, `${offlineMealsCount} meal log(s) queued offline.`)}</span>
          </div>
          <button
            onClick={handleSyncOffline}
            className="bg-secondary hover:bg-secondary-dark text-white text-sm font-semibold px-4 h-10 rounded-xl transition-colors active:scale-95 shrink-0"
          >
            {t('dash.syncNow', 'Sync Now')}
          </button>
        </div>
      )}

      {syncMessage && (
        <div className="mb-4 p-4 bg-emerald-50/70 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-sm font-medium rounded-2xl border border-emerald-200/80 dark:border-emerald-500/25 animate-slide-in">
          {syncMessage}
        </div>
      )}

      {/* Upcoming Confirmed Appointment Alert Banner */}
      {upcomingAppt && !isApptDismissed && (
        <div className="bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 rounded-2xl p-4 mb-4 flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5">
            <div className="h-9 w-9 bg-emerald-100 dark:bg-emerald-500/15 rounded-xl text-emerald-600 dark:text-emerald-400 shrink-0 flex items-center justify-center">
              <Calendar className="h-5 w-5" />
            </div>
            <div>
              <h4 className="font-semibold text-emerald-800 dark:text-emerald-300 text-sm">{t('dash.upcomingApptScheduled', 'Upcoming Consultation Scheduled')}</h4>
              <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1 leading-relaxed">
                {t('dash.yourApptWith', 'Your appointment with')} <strong>Dr. {upcomingAppt.doctorId?.name || t('common.specialist', 'Specialist')}</strong> {t('appointmentScheduledOn')} <strong>{upcomingAppt.date}</strong> {t('appointmentAtTime')} <strong>{upcomingAppt.time}</strong>.
              </p>
              {upcomingAppt.meetingLink && (
                <a
                  href={upcomingAppt.meetingLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center mt-3 h-10 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 px-4 rounded-xl transition-colors"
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
            className="h-8 w-8 flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800 rounded-lg transition-colors shrink-0"
            title="Dismiss Alert"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Primary Metrics Hub (Stacked: Hero Stability card + Grid for secondary metrics) */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.5 }}
        className="flex flex-col gap-2.5 mb-4"
      >

        {/* Stability Card (Full-width, premium layout) */}
        <motion.div 
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className="rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:shadow-none p-4 flex items-center justify-between gap-4"
        >
          {/* Shared Progress Ring Gauge */}
          <StabilityScoreGauge 
            percentage={stability.percentage} 
            status={stability.status} 
          />

          {/* Details */}
          <div className="flex flex-col justify-between flex-grow text-left py-0.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t('dash.stabilityScore', 'Stability Score')}</span>
              <span className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full ${
                  stability.status === 'Goal Achieved'
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : stability.status === 'On Track'
                      ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                      : stability.status === 'No Data'
                        ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                }`}>
                {stability.status === 'Goal Achieved' && <Check className="h-3 w-3 text-emerald-500 stroke-[3]" />}
                {stability.status === 'On Track' && <Activity className="h-3 w-3 text-amber-500" />}
                {stability.status === 'No Data' && <Activity className="h-3 w-3 text-slate-400" />}
                {stability.status !== 'Goal Achieved' && stability.status !== 'On Track' && stability.status !== 'No Data' && <AlertTriangle className="h-3 w-3 text-rose-500" />}
                <span>{stability.status === 'Goal Achieved' ? t('dash.goalMet', 'Goal Met') : stability.status === 'On Track' ? t('dash.onTrack', 'On Track') : stability.status === 'No Data' ? t('dash.noData', 'No Data') : t('dash.attention', 'Attention')}</span>
              </span>
            </div>
            <div className="mt-1 flex items-baseline space-x-1">
              <span className="text-xl font-semibold text-slate-900 dark:text-slate-100 leading-tight">{stability.hours}</span>
              <span className="text-xs text-slate-500 dark:text-slate-400">{stability.unitText}</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 border-t border-slate-100 dark:border-slate-800 pt-1.5">
              {stability.label}
            </p>
          </div>
        </motion.div>

        {/* Supporting Metrics (Glucose & In Range side-by-side) */}
        <div className="grid grid-cols-2 gap-2.5">
          {/* Glucose Card */}
          {(() => {
            let displayGlucose: number | null = null;
            let cardLabel = 'Avg Glucose';
            let cardSubtitle = 'Status';

            if (hasActiveReportData(latestSummaryReport)) {
              displayGlucose = latestSummaryReport.pdfSummaryAverageGlucose || 90;
              cardLabel = 'Avg Glucose';
              cardSubtitle = 'LibreView PDF Summary';
            } else if (glucoseReadings.length > 0) {
              displayGlucose = dateRange === 'day' ? (currentGlucose || calculateAverageGlucose()) : calculateAverageGlucose();
              cardLabel = dateRange === 'day' ? 'Daily Reading' : dateRange === 'week' ? '7-Day Avg' : dateRange === 'month' ? '30-Day Avg' : 'Avg Glucose';
              cardSubtitle = dateRange === 'day' ? `${selectedDate} Reading` : 'Calculated from Readings';
            }

            const isLow = displayGlucose && displayGlucose < 70;
            const isStable = displayGlucose && displayGlucose <= spikeThreshold && displayGlucose >= 70;
            const isSpikeWarning = displayGlucose && displayGlucose > spikeThreshold && displayGlucose <= spikeThreshold + 40;

            let cardStyle = 'bg-pink-50/70 border-pink-200/80 dark:bg-pink-500/10 dark:border-pink-500/25';
            if (displayGlucose) {
              if (isLow) cardStyle = 'bg-pink-50/70 border-pink-200/80 dark:bg-pink-500/10 dark:border-pink-500/25';
              else if (isStable) cardStyle = 'bg-pink-50/70 border-pink-200/80 dark:bg-pink-500/10 dark:border-pink-500/25';
              else if (isSpikeWarning) cardStyle = 'bg-pink-50/70 border-pink-200/80 dark:bg-pink-500/10 dark:border-pink-500/25';
              else cardStyle = 'bg-pink-50/70 border-pink-200/80 dark:bg-pink-500/10 dark:border-pink-500/25';
            }

            return (
              <div className={`p-3.5 rounded-2xl border ${cardStyle} flex flex-col justify-between min-w-0 transition-colors`}>
                <div className="flex justify-between items-center gap-2">
                  <span className="text-xs font-semibold text-pink-700 dark:text-pink-300 truncate">
                    {cardLabel}
                  </span>
                  <Activity className="h-4 w-4 text-pink-500 dark:text-pink-400 shrink-0" />
                </div>

                <div className="my-2 flex items-baseline gap-1">
                  <span className="text-xl font-semibold text-slate-900 dark:text-slate-100 tracking-tight leading-none">{displayGlucose || '--'}</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">mg/dL</span>
                </div>

                <div className="pt-2 border-t border-pink-200/60 dark:border-pink-500/20 flex flex-col items-start gap-1.5">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    {cardSubtitle}
                  </span>
                  {(() => {
                    if (!displayGlucose) return <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400 bg-white/70 dark:bg-slate-800 px-2 py-0.5 rounded-full">No data</span>;
                    if (isLow) return (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 dark:text-sky-300 bg-sky-100 dark:bg-sky-500/15 px-2 py-0.5 rounded-full">
                        <Droplets className="h-3 w-3 text-sky-500" />
                        Low
                      </span>
                    );
                    if (isStable) return (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-500/15 px-2 py-0.5 rounded-full">
                        <Check className="h-3 w-3 text-emerald-500 stroke-[3]" />
                        Stable
                      </span>
                    );
                    if (isSpikeWarning) return (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-500/15 px-2 py-0.5 rounded-full">
                        <AlertTriangle className="h-3 w-3 text-amber-500" />
                        Warn
                      </span>
                    );
                    return (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-500/15 px-2 py-0.5 rounded-full">
                        <Flame className="h-3 w-3 text-rose-500" />
                        Spike
                      </span>
                    );
                  })()}
                </div>
              </div>
            );
          })()}

          {/* In Range */}
          {(() => {
            let displayTir: number | null = null;
            let inRangeSubtitle = 'Status';

            if (hasActiveReportData(latestSummaryReport)) {
              displayTir = latestSummaryReport.pdfSummaryTimeInRange || 76;
              inRangeSubtitle = 'LibreView PDF Summary';
            } else if (glucoseReadings.length > 0) {
              const inRangeCount = glucoseReadings.filter(r => r.value >= 70 && r.value <= 180).length;
              displayTir = timeInRange != null ? timeInRange : Math.round((inRangeCount / glucoseReadings.length) * 100);
              inRangeSubtitle = dateRange === 'day' ? `${selectedDate} In Range` : 'Calculated from Readings';
            }

            return (
              <motion.div className="p-3.5 rounded-2xl border bg-emerald-50/70 border-emerald-200/80 dark:bg-emerald-500/10 dark:border-emerald-500/25 flex flex-col justify-between min-w-0 transition-colors">
                <div className="flex justify-between items-center gap-2">
                  <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 truncate">{t('dash.inRange', 'In Range')}</span>
                  <TrendingUp className="h-4 w-4 text-emerald-500 dark:text-emerald-400 shrink-0" />
                </div>

                <div className="my-2 flex items-baseline gap-1">
                  <span className="text-xl font-semibold text-slate-900 dark:text-slate-100 tracking-tight leading-none">{displayTir != null ? displayTir : '--'}%</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">time</span>
                </div>

                <div className="pt-2 border-t border-emerald-200/60 dark:border-emerald-500/20 flex flex-col items-start gap-1.5">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    {inRangeSubtitle}
                  </span>
                  <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-500/15 px-2 py-0.5 rounded-full">70–180 mg/dL</span>
                </div>
              </motion.div>
            );
          })()}
        </div>

      </motion.div>

      {/* Glucose Trend Area Chart */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.5 }}
        className="bg-white/90 dark:bg-slate-900/90 p-3.5 sm:p-4 rounded-3xl border border-white/80 dark:border-slate-800 shadow-soft hover:shadow-md transition-all duration-300 mb-5"
      >
        {(() => {
          const chartData = formatChartData();
          const chartValues = chartData.map(d => d.value).filter(v => typeof v === 'number' && !isNaN(v));
          const chartMin = chartValues.length > 0 ? Math.min(...chartValues) : null;
          const chartMax = chartValues.length > 0 ? Math.max(...chartValues) : null;
          const chartAvg = chartValues.length > 0 ? Math.round(chartValues.reduce((a, b) => a + b, 0) / chartValues.length) : null;
          const inTargetCount = chartValues.filter(v => v >= 70 && v <= spikeThreshold).length;
          const chartTirPct = chartValues.length > 0 ? Math.round((inTargetCount / chartValues.length) * 100) : null;
          const hasData = chartValues.length > 0 || hasActiveReportData(latestSummaryReport);

          return (
            <>
              <div className="mb-3.5 flex flex-col gap-2.5">
                {/* Row 1: Title & compact date stepper pill */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="relative flex h-2 w-2 shrink-0">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {t('dashboard.glucoseCurve', 'Glucose Curve')}
                    </h3>
                  </div>

                  {/* Date stepper pill */}
                  <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl">
                    <button
                      onClick={() => handleDateStep('prev')}
                      className="h-8 w-8 flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-colors active:scale-95 cursor-pointer"
                      title="Previous"
                      aria-label="Previous"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>

                    <div className="flex items-center gap-1.5 px-1 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                      <Calendar className="h-3.5 w-3.5 text-primary shrink-0" />
                      {dateRange === 'week' ? (
                        <span>
                          {(() => {
                            const endD = new Date(selectedDate);
                            const startD = new Date(selectedDate);
                            startD.setDate(startD.getDate() - 6);
                            return `${startD.toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' })} – ${endD.toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' })}`;
                          })()}
                        </span>
                      ) : dateRange === 'month' ? (
                        <span>
                          {(() => {
                            const endD = new Date(selectedDate);
                            const startD = new Date(selectedDate);
                            startD.setDate(startD.getDate() - 29);
                            return `${startD.toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' })} – ${endD.toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' })}`;
                          })()}
                        </span>
                      ) : dateRange === 'custom' && customStartDate && customEndDate ? (
                        <button onClick={() => setShowRangeModal(true)} className="hover:underline cursor-pointer">
                          {new Date(customStartDate).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' })} – {new Date(customEndDate).toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' })}
                        </button>
                      ) : (
                        <input
                          type="date"
                          value={selectedDate}
                          onChange={(e) => setSelectedDate(e.target.value)}
                          className="bg-transparent focus:outline-none border-none cursor-pointer p-0 w-[104px] text-xs font-semibold text-slate-800 dark:text-slate-100 dark:[color-scheme:dark]"
                        />
                      )}
                    </div>

                    <button
                      onClick={() => handleDateStep('next')}
                      disabled={isAtCurrentDate()}
                      className={`h-8 w-8 flex items-center justify-center rounded-lg transition-colors ${
                        isAtCurrentDate()
                          ? 'opacity-30 cursor-not-allowed text-slate-400'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 active:scale-95 cursor-pointer'
                      }`}
                      title="Next"
                      aria-label="Next"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Row 2: Full-width segmented period switcher */}
                <div className="grid grid-cols-4 gap-0.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                  {(['day', 'week', 'month', 'custom'] as const).map((mode) => (
                    <button
                      key={mode}
                      onClick={() => mode === 'custom' ? setShowRangeModal(true) : setDateRange(mode)}
                      className={`h-8 min-w-0 flex items-center justify-center gap-1 px-1 text-xs font-medium whitespace-nowrap rounded-lg transition-colors cursor-pointer ${
                        dateRange === mode
                          ? 'bg-white dark:bg-slate-700 text-primary dark:text-white shadow-sm font-semibold'
                          : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                      }`}
                    >
                      {mode === 'custom' && <CalendarRange className="h-3.5 w-3.5 shrink-0" />}
                      <span className="truncate">
                        {mode === 'day' ? t('dashboard.day', 'Day') : mode === 'week' ? t('dashboard.week', 'Week') : mode === 'month' ? t('dashboard.month', 'Month') : t('dashboard.customShort', 'Custom')}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Row 3: View actions (icon buttons) */}
                <div className="flex items-center justify-end gap-1.5 -mt-1">
                  <button
                    onClick={() => setChartFitMode(prev => prev === 'fit' ? 'scroll' : 'fit')}
                    className={`h-9 w-9 flex items-center justify-center rounded-xl transition-colors active:scale-95 cursor-pointer ${
                      chartFitMode === 'fit'
                        ? 'bg-primary/10 text-primary dark:text-primary-light'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                    title={chartFitMode === 'fit' ? t('fitView') : t('zoomView')}
                    aria-label={chartFitMode === 'fit' ? t('fitView') : t('zoomView')}
                  >
                    {chartFitMode === 'fit' ? (
                      <ZoomOut className="h-4 w-4" />
                    ) : (
                      <ZoomIn className="h-4 w-4" />
                    )}
                  </button>

                  <button
                    onClick={() => setIsChartExpanded(true)}
                    className="h-9 w-9 flex items-center justify-center bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl transition-colors active:scale-95 cursor-pointer"
                    title={t('expandFullView')}
                    aria-label={t('expandFullView')}
                  >
                    <Maximize2 className="h-4 w-4" />
                  </button>

                  {features?.exportReports && (
                    <button
                      onClick={handleExportCSV}
                      disabled={exporting}
                      className="h-9 w-9 flex items-center justify-center bg-primary hover:bg-primary-dark text-white rounded-xl transition-colors active:scale-95 cursor-pointer disabled:opacity-60"
                      title={t('dashboard.exportCsv', 'Export CSV')}
                      aria-label={t('dashboard.exportCsv', 'Export CSV')}
                    >
                      {exporting ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                    </button>
                  )}
                </div>

                {/* Live metrics */}
                {hasData && (
                  <div className="grid grid-cols-4 gap-1.5">
                    <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl px-2 py-1.5 min-w-0">
                      <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">Avg</span>
                      <div className="flex flex-wrap items-baseline gap-x-0.5">
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                          {hasActiveReportData(latestSummaryReport) && latestSummaryReport.pdfSummaryAverageGlucose != null
                            ? latestSummaryReport.pdfSummaryAverageGlucose
                            : (chartAvg || '--')}
                        </span>
                        <span className="text-[11px] font-medium text-slate-400">mg/dL</span>
                      </div>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl px-2 py-1.5 min-w-0">
                      <span className="block text-[11px] font-medium text-sky-600 dark:text-sky-400 truncate">Min</span>
                      <div className="flex flex-wrap items-baseline gap-x-0.5">
                        <span className="text-sm font-semibold text-sky-600 dark:text-sky-400 tabular-nums">
                          {chartMin || '--'}
                        </span>
                        <span className="text-[11px] font-medium text-slate-400">mg/dL</span>
                      </div>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl px-2 py-1.5 min-w-0">
                      <span className="block text-[11px] font-medium text-rose-600 dark:text-rose-400 truncate">Peak</span>
                      <div className="flex flex-wrap items-baseline gap-x-0.5">
                        <span className={`text-sm font-semibold tabular-nums ${(chartMax || 0) > spikeThreshold ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-slate-100'}`}>
                          {chartMax || '--'}
                        </span>
                        <span className="text-[11px] font-medium text-slate-400">mg/dL</span>
                      </div>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl px-2 py-1.5 min-w-0">
                      <span className="block text-[11px] font-medium text-emerald-600 dark:text-emerald-400 truncate">In target</span>
                      <div className="flex flex-wrap items-baseline gap-x-0.5">
                        <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {hasActiveReportData(latestSummaryReport) && latestSummaryReport.pdfSummaryTimeInRange != null
                            ? latestSummaryReport.pdfSummaryTimeInRange
                            : (chartTirPct ?? '--')}%
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {!hasData ? (
                <div className="w-full flex flex-col items-center justify-center text-center bg-slate-50/60 dark:bg-slate-800/30 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700/70 px-4 py-6">
                  <div className="h-10 w-10 mb-3 flex items-center justify-center rounded-2xl bg-blue-50 dark:bg-primary/15 text-primary">
                    <Activity className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {t('dashboard.noDataAvailableFor', 'No Data Available for')} {
                      dateRange === 'day' 
                        ? (selectedDate === getTodayDateStr() ? t('dashboard.today', 'Today') : `${t('dashboard.selectedDate', 'Selected Date')} (${selectedDate})`) 
                        : dateRange === 'week' 
                          ? t('dashboard.thisWeek', 'This Week') 
                          : dateRange === 'month'
                            ? t('dashboard.thisMonth', 'This Month')
                            : t('common.customRange', 'Custom Range')
                    }
                  </p>
                  <p className="text-xs leading-snug text-slate-500 dark:text-slate-400 mt-1 text-center max-w-[260px] mb-4">{t('dash.uploadCgmPrompt', 'Upload a CGM CSV or PDF report to view continuous glucose insights.')}</p>
                  <button
                    onClick={() => onNavigateToTab('Reports')}
                    className="h-10 px-4 bg-primary hover:bg-primary-dark text-white font-semibold text-sm rounded-xl transition-colors active:scale-[0.98] flex items-center gap-2 cursor-pointer"
                  >
                    <FileUp className="h-4 w-4" />
                    <span>{t('uploadCgmReport')}</span>
                  </button>
                </div>
              ) : (
                <div ref={chartScrollRef} className="h-64 w-full overflow-x-auto no-scrollbar scroll-smooth">
                  <div
                    style={{
                      width: chartFitMode === 'fit'
                        ? '100%'
                        : (dateRange === 'day' ? '180%' : dateRange === 'week' ? '220%' : dateRange === 'custom' ? `${Math.max(160, Math.min(500, glucoseReadings.length * 18))}%` : '300%'),
                      minWidth: '100%'
                    }}
                    className="h-full"
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -34, bottom: 0 }}>
                        <defs>
                          <linearGradient id="glucoseGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#2563EB" stopOpacity={0.32} />
                            <stop offset="95%" stopColor="#2563EB" stopOpacity={0.01} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" opacity={0.5} />

                        {/* Shaded In-Target Zone (70 to Spike Threshold) */}
                        <ReferenceArea
                          y1={70}
                          y2={spikeThreshold}
                          fill="#10B981"
                          fillOpacity={0.05}
                        />

                        <XAxis
                          dataKey="timeLabel"
                          tickFormatter={(value) => value}
                          tick={{ fontSize: 9, fill: '#64748B', fontWeight: 700 }}
                          axisLine={false}
                          tickLine={false}
                          minTickGap={chartFitMode === 'fit' ? 25 : 12}
                        />
                        <YAxis
                          domain={[40, 180]}
                          tick={{ fontSize: 9, fill: '#64748B', fontWeight: 700 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip content={<CustomTooltip />} />

                        <ReferenceLine
                          y={spikeThreshold}
                          stroke="#0D9488"
                          strokeDasharray="3 3"
                          strokeWidth={1.5}
                          label={{ value: `Spike Limit: ${spikeThreshold}`, fill: '#0D9488', fontSize: 8, position: 'insideTopLeft', fontWeight: '800' }}
                        />

                        <Area
                          type="monotone"
                          dataKey="value"
                          stroke="#2563EB"
                          strokeWidth={2.5}
                          dot={<CustomDot />}
                          fillOpacity={1}
                          fill="url(#glucoseGradient)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </>
          );
        })()}
      </motion.div>

      {/* Stacked Daily Trackers (All displayed together as important cards) */}
      <div className="space-y-4 mb-4">
        {/* Calorie Tracker Card */}
        <div className="rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:shadow-none p-4 transition-colors duration-300">
          <div className="flex items-center gap-2.5 mb-3">
            <div className="h-9 w-9 rounded-xl bg-orange-50 dark:bg-orange-500/15 text-orange-500 dark:text-orange-400 flex items-center justify-center shrink-0">
              <Flame className="h-5 w-5" />
            </div>
            <h4 className="flex-1 min-w-0 text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {t('caloriesTracker')}
            </h4>
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 shrink-0">
              {todayCalories} <span className="text-xs text-slate-500 dark:text-slate-400 font-normal">/ {user?.dailyCalorieTarget || 2000} kcal</span>
            </span>
          </div>
          <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2">
            <div
              className="bg-orange-500 h-2 rounded-full transition-all duration-500"
              style={{ width: `${Math.min((todayCalories / (user?.dailyCalorieTarget || 2000)) * 100, 100)}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-3 leading-relaxed">
            {t('dashboard.mifflinDisclaimer', '* Calorie targets are estimated using the standard Mifflin-St Jeor equation. These are estimates only; please consult a physician for personalized medical advice.')}{' '}
            <a href="https://pubmed.ncbi.nlm.nih.gov/15883556/" target="_blank" rel="noreferrer" className="text-primary hover:underline" onClick={(e) => e.stopPropagation()}>[Source]</a>
          </p>
        </div>

        {/* Hydration Tracker Card */}
        {enableHydration && (
          <div className="rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:shadow-none p-4 transition-colors duration-300">
            <div className="flex items-center gap-2.5 mb-3">
              <div className="h-9 w-9 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-500 dark:text-sky-400 flex items-center justify-center shrink-0">
                <Droplets className="h-5 w-5" />
              </div>
              <h4 className="flex-1 min-w-0 text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                {t('hydrationProgress')}
              </h4>
              <span className="text-sm font-semibold text-sky-600 dark:text-sky-400 shrink-0">
                {todayWater} <span className="text-xs text-slate-500 dark:text-slate-400 font-normal">/ {hydrationGoal} ml</span>
              </span>
            </div>
            <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 mb-4">
              <div
                className="bg-sky-500 h-2 rounded-full transition-all duration-500"
                style={{ width: `${Math.min((todayWater / hydrationGoal) * 100, 100)}%` }}
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => handleAddWater(250)}
                className="flex-1 h-10 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold rounded-xl transition-colors active:scale-95"
              >
                +250ml
              </button>
              <button
                onClick={() => handleAddWater(500)}
                className="flex-1 h-10 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold rounded-xl transition-colors active:scale-95"
              >
                +500ml
              </button>
              <button
                onClick={() => {
                  const dateString = dateRange === 'day' ? selectedDate : toLocalDateStr();
                  const key = `fastgluco_water_${user?.id || 'guest'}_${dateString}`;
                  setTodayWater(0);
                  localStorage.removeItem(key);
                }}
                className="px-4 h-10 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl transition-colors text-sm font-medium active:scale-95"
              >
                {t('common.reset', 'Reset')}
              </button>
            </div>
          </div>
        )}

        {/* Caregiver Stress Card */}
        <motion.div 
          className="rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:shadow-none p-4"
        >
          <div className="flex items-center gap-2.5 mb-3">
            <div className="h-9 w-9 rounded-xl bg-teal-50 dark:bg-teal-500/15 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
              <HeartHandshake className="h-5 w-5" />
            </div>
            <h4 className="flex-1 min-w-0 text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
              {t('caregiverStressSupport')}
            </h4>
            <span className="text-[11px] font-medium text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-500/15 px-2 py-0.5 rounded-full shrink-0">
              {t('dashboard.mentalHealthBadge', 'Mental Health')}
            </span>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex-1">
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {t('dashboard.caregiverStressDesc', 'Caring for a loved one with cancer can be challenging. Connect with a psycho-oncologist to support your mental well-being and get professional guidance.')}
              </p>
            </div>
            <button
              onClick={() => {
                setPendingRecommendationId('pending_Psycho-Oncologist_Caregiver stress support');
                onNavigateToTab('Book Appointment');
              }}
              className="w-full sm:w-auto min-h-10 bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm px-4 py-2.5 rounded-xl transition-colors shrink-0"
            >
              {t('dashboard.consultPsychoOncologist', 'Consult & Connect to a Psycho-Oncologist')}
            </button>
          </div>
        </motion.div>

        {/* AI Insights Card */}
        <motion.div 
          className="rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:shadow-none p-4"
        >
          <div className="flex items-center gap-2.5 mb-3">
            <div className="h-9 w-9 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-500 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Lightbulb className="h-5 w-5" />
            </div>
            <h4 className="flex-1 min-w-0 text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {t('lifestyleInsight')}
            </h4>
            <span className="text-[11px] font-medium text-primary dark:text-blue-300 bg-blue-50 dark:bg-blue-500/15 px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0">
              <Lightbulb className="h-3 w-3" />
              <span>{t('aiCoach')}</span>
            </span>
          </div>
          <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 p-3.5 rounded-xl">
            <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
              {getLocalizedInsight(healthInsight)}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-3 pt-2 border-t border-slate-200/70 dark:border-slate-700 leading-relaxed">
              {t('dashboard.geminiAiDisclaimer', '* Insights are generated by a third-party AI provider (Google Gemini) based on your input. Do not use this as a substitute for professional medical advice. Always consult a doctor before making medical decisions.')}
            </p>
          </div>
        </motion.div>
      </div>

      {/* Quick Access Control Buttons */}
      <div className={`grid grid-cols-2 sm:${enableWorkout ? 'grid-cols-4' : 'grid-cols-3'} gap-2.5 mb-4`}>
        <button
          onClick={() => onNavigateToTab('Food Log')}
          className="rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:shadow-none hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold py-4 px-3 active:scale-95 transition-colors duration-200 flex flex-col items-center gap-2"
        >
          <div className="h-9 w-9 flex items-center justify-center bg-blue-50 dark:bg-blue-500/15 rounded-xl text-primary dark:text-blue-400">
            <Plus className="h-5 w-5" />
          </div>
          <span>{t('addFoodBtn')}</span>
        </button>

        <button
          onClick={() => setShowGlucoseModal(true)}
          className="rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:shadow-none hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold py-4 px-3 active:scale-95 transition-colors duration-200 flex flex-col items-center gap-2"
        >
          <div className="h-9 w-9 flex items-center justify-center bg-pink-50 dark:bg-pink-500/15 rounded-xl text-pink-500 dark:text-pink-400">
            <Activity className="h-5 w-5" />
          </div>
          <span>{t('logGlucoseBtn')}</span>
        </button>

        {enableWorkout && (
          <button
            onClick={() => setShowActivityModal(true)}
            className="rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:shadow-none hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold py-4 px-3 active:scale-95 transition-colors duration-200 flex flex-col items-center gap-2"
          >
            <div className="h-9 w-9 flex items-center justify-center bg-amber-50 dark:bg-amber-500/15 rounded-xl text-amber-500 dark:text-amber-400">
              <Dumbbell className="h-5 w-5" />
            </div>
            <span>{t('workoutBtn')}</span>
          </button>
        )}

        <button
          onClick={() => onNavigateToTab('Reports')}
          className="rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:shadow-none hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold py-4 px-3 active:scale-95 transition-colors duration-200 flex flex-col items-center gap-2"
        >
          <div className="h-9 w-9 flex items-center justify-center bg-cyan-50 dark:bg-cyan-500/15 rounded-xl text-cyan-600 dark:text-cyan-400">
            <FileUp className="h-5 w-5" />
          </div>
          <span>{t('cgmCsvBtn')}</span>
        </button>
      </div>

      {/* Activity history: logged workouts for the selected day / week / month */}
      {enableWorkout && (
        <div className="rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:shadow-none p-4 mb-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-500 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Dumbbell className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{t('dashboard.activityHistory', 'Activity history')}</h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {dateRange === 'week' ? t('dashboard.last7Days', 'Last 7 days') : dateRange === 'month' ? t('dashboard.lastMonth', 'Last month') : new Date(`${selectedDate}T00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                  {activityLogs.length > 0 && ` · ${activityLogs.reduce((sum, a) => sum + (Number(a.durationMinutes) || 0), 0)} ${t('dashboard.minTotal', 'min total')}`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowActivityModal(true)}
              className="shrink-0 h-8 px-3 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-primary dark:text-blue-300 text-xs font-semibold flex items-center gap-1 hover:bg-blue-100 dark:hover:bg-blue-500/25 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" /> {t('dashboard.logActivity', 'Log')}
            </button>
          </div>
          {activityLogs.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-3">{t('dashboard.noActivities', 'No activities logged for this period yet.')}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-slate-100 dark:divide-slate-800">
              {(showAllActivities ? activityLogs : activityLogs.slice(0, 5)).map((a: any) => (
                <li key={a._id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {a.type} · {a.durationMinutes} {t('common.minShort', 'min')}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {new Date(a.loggedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}, {new Date(a.loggedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      {a.steps ? ` · ${Number(a.steps).toLocaleString()} ${t('dashboard.steps', 'steps')}` : ''}
                      {a.caloriesBurned ? ` · ${a.caloriesBurned} kcal` : ''}
                      {a.source && a.source !== 'Manual' ? ` · ${a.source === 'GoogleFit' ? 'Google Fit' : 'Apple Health'}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteActivity(a._id)}
                    className="shrink-0 p-1.5 text-slate-400 hover:text-rose-500 rounded-lg transition-colors"
                    aria-label={t('common.delete', 'Delete')}
                    title={t('common.delete', 'Delete')}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {activityLogs.length > 5 && (
            <button
              type="button"
              onClick={() => setShowAllActivities(v => !v)}
              className="w-full mt-2 text-xs font-semibold text-primary dark:text-blue-300 py-1.5"
            >
              {showAllActivities ? t('common.showLess', 'Show less') : t('dashboard.showAllActivities', `Show all ${activityLogs.length}`)}
            </button>
          )}
        </div>
      )}

      <div
        onClick={() => onNavigateToTab('Reports')}
        className="rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.15)] dark:shadow-none p-4 flex items-center justify-between gap-2.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors duration-200 group"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 flex items-center justify-center bg-blue-50 dark:bg-blue-500/15 text-primary dark:text-blue-400 rounded-xl shrink-0">
            <FileUp className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{t('dash.uploadedReports', 'Uploaded Reports')}</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">{t('dash.cgmHistoryDetails', 'CGM history & sync details')}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className="bg-blue-50 dark:bg-blue-500/15 px-2.5 py-1 rounded-full text-primary dark:text-blue-300 flex items-baseline gap-1">
            <span className="text-sm font-semibold leading-none">{reportsCount}</span>
            <span className="text-[11px] font-medium">{t('dash.filesCount', 'files')}</span>
          </div>
          <ChevronRight className="h-5 w-5 text-slate-300 dark:text-slate-600 group-hover:text-primary transition-colors" />
        </div>
      </div>

      {showGlucoseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 w-full max-w-sm border border-slate-200/70 dark:border-slate-800 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.35)] animate-scaleIn text-slate-800 dark:text-slate-100">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">{t('dash.logGlucoseReading', 'Log Glucose Reading')}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
              {t('dash.logManualReadingPrompt', 'Enter a manual blood glucose reading from your glucometer.')}
            </p>

            <form onSubmit={handleLogGlucose} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  {t('dash.glucoseLevel', 'Glucose Level')} (mg/dL)
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  placeholder="e.g. 105"
                  value={manualGlucose}
                  onChange={(e) => setManualGlucose(e.target.value)}
                  className="w-full h-10 text-sm font-medium text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors dark:[color-scheme:dark]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Time of Reading (Optional)
                </label>
                <input
                  type="datetime-local"
                  value={manualTimestamp}
                  onChange={(e) => setManualTimestamp(e.target.value)}
                  className="w-full h-10 text-sm font-medium text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors dark:[color-scheme:dark]"
                />
                <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 block">
                  Leave empty to use current time
                </span>
              </div>

              <div className="flex space-x-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowGlucoseModal(false)}
                  className="flex-1 h-10 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold rounded-xl transition-colors"
                >
                  {t('common.cancel', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submittingGlucose}
                  className="flex-1 h-10 bg-primary hover:bg-primary-dark text-white text-sm font-semibold rounded-xl transition-colors flex items-center justify-center disabled:opacity-50"
                >
                  {submittingGlucose ? t('common.saving', 'Saving...') : t('dash.saveGlucose', 'Save Glucose')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showDieticianModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 w-full max-w-sm border border-slate-200/70 dark:border-slate-800 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.35)] animate-scaleIn text-slate-800 dark:text-slate-100 text-center">
            <div className="mx-auto h-10 w-10 bg-amber-50 dark:bg-amber-500/15 text-amber-500 dark:text-amber-400 rounded-xl flex items-center justify-center mb-3">
              <Salad className="h-6 w-6" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">{t('dash.consultDietician', 'Consult a Dietician')}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-5">
              {t('dash.cgm14HoursWarning', 'Your CGM data shows you are not able to achieve a blood sugar level of <90 mg/dL for at least 14 hours. We highly recommend consulting a dietician.')}
            </p>
            <div className="flex flex-col gap-2">
              <button
                onClick={() => {
                  setShowDieticianModal(false);
                  setPendingRecommendationId(`pending_Dietician_High glucose levels (unable to maintain <90 mg/dL for 14 hours)`);
                  onNavigateToTab('Book Appointment');
                }}
                className="w-full h-10 bg-primary hover:bg-primary-dark text-white text-sm font-semibold rounded-xl transition-colors"
              >
                {t('dash.bookDieticianConsult', 'Book Dietician Consult')}
              </button>
              <button
                onClick={() => {
                  setShowDieticianModal(false);
                  setDieticianModalDismissed(true);
                }}
                className="w-full h-10 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold rounded-xl transition-colors"
              >
                {t('dash.dismiss', 'Dismiss')}
              </button>
            </div>
          </div>
        </div>
      )}

      {showRangeModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50 animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-5 w-full sm:max-w-sm border border-slate-200/70 dark:border-slate-800 shadow-[0_-8px_30px_-12px_rgba(15,23,42,0.25)] animate-scaleIn text-slate-800 dark:text-slate-100">
            <div className="flex items-start gap-2.5 mb-1">
              <div className="h-9 w-9 shrink-0 flex items-center justify-center bg-blue-50 dark:bg-primary/15 rounded-2xl text-primary">
                <CalendarRange className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t('dash.selectDateRange', 'Select Date Range')}</h3>
                <p className="text-xs leading-snug text-slate-500 dark:text-slate-400 mt-0.5">{t('dash.chooseDatesFilter', 'Choose start and end dates to filter your glucose readings.')}</p>
              </div>
            </div>

            <div className="space-y-3.5 my-5">
              {(() => {
                const defaultStart = latestSummaryReport?.pdfSummaryDateRange?.startDateString || (() => {
                  const d = new Date();
                  d.setDate(d.getDate() - 7);
                  return d.toISOString().split('T')[0];
                })();
                const defaultEnd = latestSummaryReport?.pdfSummaryDateRange?.endDateString || getTodayDateStr();

                return (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                        Start Date (From)
                      </label>
                      <input
                        type="date"
                        value={customStartDate || defaultStart}
                        onChange={(e) => setCustomStartDate(e.target.value)}
                        className="w-full h-10 text-sm font-medium text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors dark:[color-scheme:dark]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                        End Date (To)
                      </label>
                      <input
                        type="date"
                        value={customEndDate || defaultEnd}
                        onChange={(e) => setCustomEndDate(e.target.value)}
                        className="w-full h-10 text-sm font-medium text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors dark:[color-scheme:dark]"
                      />
                    </div>
                  </>
                );
              })()}
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowRangeModal(false)}
                className="flex-1 h-10 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const defaultStart = latestSummaryReport?.pdfSummaryDateRange?.startDateString || (() => {
                    const d = new Date();
                    d.setDate(d.getDate() - 7);
                    return d.toISOString().split('T')[0];
                  })();
                  const defaultEnd = latestSummaryReport?.pdfSummaryDateRange?.endDateString || getTodayDateStr();

                  if (!customStartDate) setCustomStartDate(defaultStart);
                  if (!customEndDate) setCustomEndDate(defaultEnd);
                  setDateRange('custom');
                  setShowRangeModal(false);
                }}
                className="flex-1 h-10 bg-primary hover:bg-primary-dark text-white text-sm font-semibold rounded-xl transition-colors"
              >
                Apply range
              </button>
            </div>
          </div>
        </div>
      )}

      {showActivityModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 w-full max-w-sm border border-slate-200/70 dark:border-slate-800 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.35)] animate-scaleIn text-slate-800 dark:text-slate-100 max-h-[90vh] overflow-y-auto">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">{t('dash.logWorkoutSteps', 'Log Workout / Steps')}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
              Record physical activity to correlate with your glucose response curve.
            </p>

            <form onSubmit={handleLogActivity} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Activity Type
                </label>
                <select
                  value={activityType}
                  onChange={(e) => setActivityType(e.target.value)}
                  className="w-full h-10 text-sm font-medium text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors dark:[color-scheme:dark]"
                >
                  <option value="Walk">{t('workoutWalk')}</option>
                  <option value="Run">{t('workoutRun')}</option>
                  <option value="Cycling">{t('workoutCycling')}</option>
                  <option value="Gym">{t('workoutGym')}</option>
                  <option value="Yoga">{t('workoutYoga')}</option>
                  <option value="Swimming">{t('workoutSwimming')}</option>
                  <option value="Other">{t('workoutOther')}</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Duration (mins)
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    min="1"
                    value={activityDuration}
                    onChange={(e) => setActivityDuration(e.target.value)}
                    className="w-full h-10 text-sm font-medium text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors dark:[color-scheme:dark]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Steps (Optional)
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="e.g. 3000"
                    value={activitySteps}
                    onChange={(e) => setActivitySteps(e.target.value)}
                    className="w-full h-10 text-sm font-medium text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors dark:[color-scheme:dark]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Est. Calories
                  </label>
                  <input
                    type="number"
                    step="any"
                    placeholder="e.g. 150"
                    value={activityCalories}
                    onChange={(e) => setActivityCalories(e.target.value)}
                    className="w-full h-10 text-sm font-medium text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors dark:[color-scheme:dark]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Time (Optional)
                  </label>
                  <input
                    type="datetime-local"
                    value={activityTimestamp}
                    onChange={(e) => setActivityTimestamp(e.target.value)}
                    className="w-full h-10 text-xs font-medium text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors dark:[color-scheme:dark]"
                  />
                </div>
              </div>

              <div className="flex space-x-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowActivityModal(false)}
                  className="flex-1 h-10 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold rounded-xl transition-colors"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submittingActivity}
                  className="flex-1 h-10 bg-primary hover:bg-primary-dark text-white text-sm font-semibold rounded-xl transition-colors flex items-center justify-center disabled:opacity-50"
                >
                  {submittingActivity ? t('common.saving') : t('saveActivity')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isChartExpanded && (
        <div
          className="fixed inset-0 z-[9999] bg-slate-950 flex flex-col p-4 md:p-5 transition-all duration-300 animate-fadeIn"
          style={isLandscape ? {
            position: 'fixed',
            top: '50%',
            left: '50%',
            width: '100vh',
            height: '100vw',
            transform: 'translate(-50%, -50%) rotate(90deg)',
            transformOrigin: 'center',
          } : {}}
        >
          {/* Header */}
          <div className="flex justify-between items-center mb-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-semibold text-white">{t('dash.glucoseProfileFullView', 'Glucose Profile (Full View)')}</h3>
                <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded-full bg-primary/20 text-primary-light border border-primary/30">
                  {dateRange === 'day' ? selectedDate : dateRange === 'week' ? '7-Day AGP' : dateRange === 'month' ? '30-Day AGP' : 'Custom Period'}
                </span>
              </div>
              <p className="text-xs text-slate-400 font-semibold mt-0.5">{t('dash.cgmTrendCurveDesc', 'Continuous glucose trend curve with target zone reference.')}</p>
            </div>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setIsLandscape(!isLandscape)}
                className="p-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white rounded-xl transition-all flex items-center space-x-1.5 active:scale-95 cursor-pointer"
                title={t('rotateViewTitle')}
              >
                <RotateCw className="h-4 w-4" />
                <span className="text-xs font-semibold hidden sm:inline">{t('rotateViewTitle')}</span>
              </button>
              <button
                onClick={() => {
                  setIsChartExpanded(false);
                  setIsLandscape(false);
                }}
                className="p-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white rounded-xl transition-all active:scale-95 cursor-pointer"
                title={t('closeFullViewTitle')}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 bg-slate-900/60 rounded-3xl border border-slate-800/80 p-4 sm:p-4 flex flex-col justify-center shadow-2xl overflow-hidden">
            {(() => {
              const fullData = formatChartData();
              const hasFullData = fullData.length > 0 && fullData.some(d => d.value != null);

              if (!hasFullData) {
                return (
                  <div className="text-center text-slate-500 py-12 font-bold">
                    {t('common.noDataFound')}
                  </div>
                );
              }

              return (
                <div ref={fullscreenScrollRef} className="flex-1 h-full min-h-[280px] w-full overflow-x-auto no-scrollbar scroll-smooth">
                  <div style={{ width: dateRange === 'day' ? '100%' : dateRange === 'week' ? '180%' : '260%', minWidth: '100%' }} className="h-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={fullData} margin={{ top: 20, right: 20, left: -20, bottom: 20 }}>
                        <defs>
                          <linearGradient id="glucoseGradientFullscreen" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.35} />
                            <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.01} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1E293B" opacity={0.8} />

                        {/* In-Target Zone (70 to Spike Threshold) */}
                        <ReferenceArea
                          y1={70}
                          y2={spikeThreshold}
                          fill="#10B981"
                          fillOpacity={0.06}
                        />

                        <XAxis
                          dataKey="timeLabel"
                          tickFormatter={(value) => value}
                          tick={{ fontSize: 10, fill: '#94A3B8', fontWeight: 700 }}
                          axisLine={false}
                          tickLine={false}
                          minTickGap={15}
                        />
                        <YAxis
                          domain={[40, 200]}
                          tick={{ fontSize: 10, fill: '#94A3B8', fontWeight: 700 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip content={<CustomTooltip />} />
                        <ReferenceLine
                          y={spikeThreshold}
                          stroke="#14B8A6"
                          strokeDasharray="4 4"
                          strokeWidth={1.5}
                          label={{ value: `Spike limit: ${spikeThreshold}`, fill: '#14B8A6', fontSize: 10, position: 'insideTopLeft', fontWeight: '800' }}
                        />

                        <Area
                          type="monotone"
                          dataKey="value"
                          stroke="#3B82F6"
                          strokeWidth={3}
                          dot={<CustomDot />}
                          fillOpacity={1}
                          fill="url(#glucoseGradientFullscreen)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </motion.div>

      {/* ── Floating AI Check-in FAB Trigger Button & Callout ── */}
      <div className="fixed bottom-24 sm:bottom-22 right-3.5 sm:right-6 z-40 flex items-center gap-2 select-none pointer-events-auto">
        {/* Floating Speech Callout beside Robo */}
        <div
          onClick={() => setShowChatbotModal(true)}
          className="group relative flex items-center gap-2 bg-white dark:bg-slate-900 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-2xl shadow-[0_6px_20px_-6px_rgba(15,23,42,0.18)] border border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-600 transition-all cursor-pointer active:scale-95 animate-in fade-in slide-in-from-right-4 duration-300"
          title={`${t('dashboard.tooTiredToLog', 'Too tired to log?')} ${t('dashboard.letRoboDo', 'Let the robo do it')}`}
        >
          <div className="h-7 w-7 rounded-lg bg-blue-50 dark:bg-blue-500/15 flex items-center justify-center text-primary dark:text-blue-300 shrink-0">
            <Lightbulb className="h-4 w-4" />
          </div>
          <div className="flex flex-col text-left leading-tight">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {t('dashboard.tooTiredToLog', 'Too tired to log?')}
            </span>
            <span className="text-[11px] sm:text-xs font-semibold text-primary dark:text-blue-300 whitespace-nowrap">
              {t('dashboard.letRoboDo', 'Let the robo do it')}
            </span>
          </div>

          {/* Right-pointing bubble tail */}
          <div className="absolute -right-1 top-1/2 -translate-y-1/2 w-2.5 h-2.5 bg-white dark:bg-slate-900 rotate-45 border-t border-r border-slate-200 dark:border-slate-700 pointer-events-none" />
        </div>

        {/* Robo FAB Button */}
        <button
          onClick={() => setShowChatbotModal(true)}
          className="relative bg-primary hover:bg-primary-dark text-white p-3 sm:p-3.5 rounded-full shadow-[0_10px_25px_-5px_rgba(37,99,235,0.45)] flex items-center justify-center border-2 border-white dark:border-slate-800 active:scale-95 transition-all cursor-pointer group shrink-0"
          title={`${t('dashboard.tooTiredToLog', 'Too tired to log?')} ${t('dashboard.letRoboDo', 'Let the robo do it')}`}
          aria-label="Open AI Daily Check-in Assistant"
        >
          <Bot className="h-5 w-5 sm:h-6 sm:w-6 text-white group-hover:rotate-12 transition-transform duration-300" />
          <span className="absolute -top-0.5 -right-0.5 flex h-3 w-3">
            <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500 border-2 border-white dark:border-slate-900"></span>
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
        onRefreshDashboard={() => fetchDashboardData()}
      />
    </>
  );
};
