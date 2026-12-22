import React, { useState, useEffect } from 'react';
import { useAuth, type FocusModeType, type UserNotificationPreferences, type NotificationChannelPreferences } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { LanguageSelector } from '../components/LanguageSelector';
import { ChevronRight, ArrowLeft, LogOut, Calculator, BookOpen, Save, CreditCard, Globe, Heart, Trash2, Moon, Sun, ShieldCheck, Bell, Mail, MessageSquare, Smartphone, Volume2, Check, Clock, Lock, User, HeartPulse, MapPin, Upload, Flame, Scale, Gauge, Pencil, Activity, Package, BadgeCheck , UserCog} from 'lucide-react';
import { motion } from 'framer-motion';
import { CURRENT_APP_VERSION } from '../components/WhatsNewModal';
import { Educational } from './Educational'; // import the sub-view
import { Subscription } from './Subscription';
import { FounderNoteModal } from '../components/FounderNoteModal';
import { Capacitor } from '@capacitor/core';
import {
  triggerTestNotification,
  scheduleDailyCheckinReminder,
  cancelDailyCheckinReminder,
  scheduleReportUploadReminders,
  scheduleHabitReminder,
  cancelHabitReminder,
  BREATHWORK_NOTIFICATION_ID
} from '../utils/notificationScheduler';
import { MotivationService } from '../services/motivationService';
import { sanitizeRichHtml } from '../utils/sanitizeHtml';
import { apiFetch } from '../utils/apiFetch';
import HealthBandPattern from '../components/ui/HealthBandPattern';

const defaultNotifPrefs: UserNotificationPreferences = {
  push: {
    dailyCheckin: true,
    dailyMotivation: true,
    habitReminders: true,
    healthInsights: true,
    reportUpload: false,
    orderUpdates: true
  },
  email: {
    dailyCheckin: false,
    dailyMotivation: false,
    habitReminders: false,
    healthInsights: true,
    reportUpload: true,
    orderUpdates: true
  },
  sms: {
    dailyCheckin: false,
    dailyMotivation: false,
    habitReminders: false,
    healthInsights: false,
    reportUpload: false,
    orderUpdates: true
  }
};

export const Profile: React.FC<{ onNavigateToTab?: (tab: string) => void }> = ({ onNavigateToTab }) => {
  const { user, token, apiUrl, logout, updateProfile, isLoading, error, branding, setActiveMode } = useAuth();
  const { showToast } = useToast();
  const { setTheme, isDark } = useTheme();
  const { t, language, currentLanguageOption } = useLanguage();
  const isIOSAppStoreBlocked = Capacitor.getPlatform() === 'ios' && !branding.enableIOSExternalPayments;

  // Tabs for profile section: 'settings' or 'education' or 'subscription' or 'notifications'
  const [subView, setSubView] = useState<'settings' | 'education' | 'subscription' | 'notifications'>('settings');

  // Input states
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [mobile, setMobile] = useState(user?.mobileNumber || '');
  const [age, setAge] = useState<string>(user?.age?.toString() || '30');
  const [height, setHeight] = useState<string>(user?.height?.toString() || '170');
  const [weight, setWeight] = useState<string>(user?.weight?.toString() || '70');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>(user?.gender || 'Male');
  const [activityLevel, setActivityLevel] = useState(user?.activityLevel || 'Moderately active');
  const [spikeThreshold, setSpikeThreshold] = useState<string>(user?.spikeThreshold?.toString() || '140');
  const [currency] = useState<'INR'>('INR');
  const [addressLine1, setAddressLine1] = useState(user?.addressLine1 || '');
  const [addressCity, setAddressCity] = useState(user?.addressCity || '');
  const [addressState, setAddressState] = useState(user?.addressState || '');
  const [addressPinCode, setAddressPinCode] = useState(user?.addressPinCode || '');

  // Dynamic Notification Preferences states
  const [notifPrefs, setNotifPrefs] = useState<UserNotificationPreferences>(() => {
    if (user?.notificationPreferences?.push) {
      return {
        push: { ...defaultNotifPrefs.push, ...user.notificationPreferences.push },
        email: { ...defaultNotifPrefs.email, ...user.notificationPreferences.email },
        sms: { ...defaultNotifPrefs.sms, ...user.notificationPreferences.sms }
      };
    }
    const saved = localStorage.getItem('mito_notification_preferences');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return {
          push: { ...defaultNotifPrefs.push, ...(parsed.push || {}) },
          email: { ...defaultNotifPrefs.email, ...(parsed.email || {}) },
          sms: { ...defaultNotifPrefs.sms, ...(parsed.sms || {}) }
        };
      } catch (e) {}
    }
    return defaultNotifPrefs;
  });

  const [checkinReminderTime, setCheckinReminderTime] = useState<string>(() => {
    return (user as any)?.checkinReminderTime || (user?.notificationPreferences as any)?.checkinReminderTime || localStorage.getItem('mito_checkin_reminder_time') || '20:00';
  });
  const [dailyMotivationTime, setDailyMotivationTime] = useState<string>(() => {
    return (user as any)?.dailyMotivationTime || (user?.notificationPreferences as any)?.dailyMotivationTime || localStorage.getItem('mito_daily_motivation_time') || '08:00';
  });
  const [habitsReminderTime, setHabitsReminderTime] = useState<string>(() => {
    return (user as any)?.habitsReminderTime || (user?.notificationPreferences as any)?.habitsReminderTime || localStorage.getItem('mito_habits_reminder_time') || '07:30';
  });
  const [biomarkersReminderTime, setBiomarkersReminderTime] = useState<string>(() => {
    return (user as any)?.biomarkersReminderTime || (user?.notificationPreferences as any)?.biomarkersReminderTime || localStorage.getItem('mito_biomarkers_reminder_time') || '14:00';
  });
  const [reportUploadReminderTime, setReportUploadReminderTime] = useState<string>(() => {
    return (user as any)?.reportUploadReminderTime || (user?.notificationPreferences as any)?.reportUploadReminderTime || localStorage.getItem('mito_report_reminder_time') || '10:00';
  });
  const [alarmSoundEnabled, setAlarmSoundEnabled] = useState<boolean>(() => {
    const local = localStorage.getItem('mito_alarm_sound_enabled');
    if (local !== null) return local === 'true';
    return (user?.notificationPreferences as any)?.alarmSoundEnabled !== false;
  });
  const [isTestingNotif, setIsTestingNotif] = useState(false);

  // Sync notification preferences whenever user profile updates/loads
  useEffect(() => {
    if (user?.notificationPreferences?.push) {
      setNotifPrefs({
        push: { ...defaultNotifPrefs.push, ...user.notificationPreferences.push },
        email: { ...defaultNotifPrefs.email, ...user.notificationPreferences.email },
        sms: { ...defaultNotifPrefs.sms, ...user.notificationPreferences.sms }
      });
    }
    const userReminderTime = (user as any)?.checkinReminderTime || (user?.notificationPreferences as any)?.checkinReminderTime;
    if (userReminderTime) {
      setCheckinReminderTime(userReminderTime);
    }
    const userMotivationTime = (user as any)?.dailyMotivationTime || (user?.notificationPreferences as any)?.dailyMotivationTime;
    if (userMotivationTime) {
      setDailyMotivationTime(userMotivationTime);
    }
    const userHabitsTime = (user as any)?.habitsReminderTime || (user?.notificationPreferences as any)?.habitsReminderTime;
    if (userHabitsTime) {
      setHabitsReminderTime(userHabitsTime);
    }
    const userBiomarkersTime = (user as any)?.biomarkersReminderTime || (user?.notificationPreferences as any)?.biomarkersReminderTime;
    if (userBiomarkersTime) {
      setBiomarkersReminderTime(userBiomarkersTime);
    }
    const userReportsTime = (user as any)?.reportUploadReminderTime || (user?.notificationPreferences as any)?.reportUploadReminderTime;
    if (userReportsTime) {
      setReportUploadReminderTime(userReportsTime);
    }
    const userAlarmSound = (user?.notificationPreferences as any)?.alarmSoundEnabled;
    if (userAlarmSound !== undefined) {
      setAlarmSoundEnabled(userAlarmSound !== false);
    }
  }, [user]);

  // Health Care Journey states
  const [cancerJourney, setCancerJourney] = useState<FocusModeType>(user?.cancerJourney || 'PREVENTION');
  const [showDisclaimer, setShowDisclaimer] = useState<boolean>(false);
  const [disclaimerAccepted, setDisclaimerAccepted] = useState(user?.cancerDisclaimerAccepted || false);

  // Account Deletion States
  const [showDeleteModal, setShowDeleteModal] = useState<boolean>(false);
  const [showSignOutModal, setShowSignOutModal] = useState<boolean>(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState<boolean>(false);
  const [showFounderModal, setShowFounderModal] = useState<boolean>(false);

  // LibreLinkUp states
  const [libreEmail, setLibreEmail] = useState(user?.libreEmail || '');
  const [librePassword, setLibrePassword] = useState('');
  const [libreRegion, setLibreRegion] = useState(user?.libreRegion || 'ap');
  const [libreActive, setLibreActive] = useState(user?.libreActive || false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  const [isEditing, setIsEditing] = useState(false);

  // Manage subView state signaling for Android hardware back button
  useEffect(() => {
    if (subView !== 'settings') {
      (window as any).profileSubViewActive = true;
    } else {
      (window as any).profileSubViewActive = false;
    }

    const handleBackEvent = () => {
      if (subView !== 'settings') {
        setSubView('settings');
      }
    };

    window.addEventListener('appBackButton', handleBackEvent);

    return () => {
      (window as any).profileSubViewActive = false;
      window.removeEventListener('appBackButton', handleBackEvent);
    };
  }, [subView]);

  const toggleChannelPref = (channel: 'push' | 'email' | 'sms', key: keyof NotificationChannelPreferences) => {
    setNotifPrefs(prev => ({
      ...prev,
      [channel]: {
        ...prev[channel],
        [key]: !prev[channel][key]
      }
    }));
  };


  const setOnlyChannel = (onlyChannel: 'push' | 'email' | 'sms') => {
    setNotifPrefs({
      push: {
        dailyCheckin: onlyChannel === 'push',
        habitReminders: onlyChannel === 'push',
        healthInsights: onlyChannel === 'push',
        reportUpload: onlyChannel === 'push',
        orderUpdates: onlyChannel === 'push'
      },
      email: {
        dailyCheckin: onlyChannel === 'email',
        habitReminders: onlyChannel === 'email',
        healthInsights: onlyChannel === 'email',
        reportUpload: onlyChannel === 'email',
        orderUpdates: onlyChannel === 'email'
      },
      sms: {
        dailyCheckin: onlyChannel === 'sms',
        habitReminders: onlyChannel === 'sms',
        healthInsights: onlyChannel === 'sms',
        reportUpload: onlyChannel === 'sms',
        orderUpdates: onlyChannel === 'sms'
      }
    });
    showToast(`Set alerts to ${onlyChannel === 'push' ? 'Push Notifications' : onlyChannel.toUpperCase()} only.`, 'info');
  };

  const setEverywhereStatus = (enabled: boolean) => {
    setNotifPrefs({
      push: { dailyCheckin: enabled, habitReminders: enabled, healthInsights: enabled, reportUpload: enabled, orderUpdates: enabled },
      email: { dailyCheckin: enabled, habitReminders: enabled, healthInsights: enabled, reportUpload: enabled, orderUpdates: enabled },
      sms: { dailyCheckin: enabled, habitReminders: enabled, healthInsights: enabled, reportUpload: enabled, orderUpdates: enabled }
    });
    showToast(enabled ? 'All notification channels enabled.' : 'All alerts muted.', 'info');
  };

  const isChannelFullyActive = (channel: 'push' | 'email' | 'sms') => {
    return Object.values(notifPrefs[channel]).every(Boolean);
  };

  // Orders & payments are transactional: push + email always stay on
  const withLockedOrderPrefs = (p: UserNotificationPreferences): UserNotificationPreferences => ({
    ...p,
    push: { ...p.push, orderUpdates: true },
    email: { ...p.email, orderUpdates: true }
  });
  const isPrefOn = (channel: 'push' | 'email' | 'sms', key: keyof NotificationChannelPreferences) =>
    channel === 'push' && key === 'dailyMotivation' ? notifPrefs.push.dailyMotivation !== false : notifPrefs[channel][key] === true;

  const NOTIF_CHANNELS: { id: 'push' | 'email' | 'sms'; label: string; icon: React.ElementType; onClass: string }[] = [
    { id: 'push', label: t('pushLabel'), icon: Smartphone, onClass: 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-500/10 dark:border-blue-500/30 dark:text-blue-300' },
    { id: 'email', label: t('emailLabel'), icon: Mail, onClass: 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-500/10 dark:border-blue-500/30 dark:text-blue-300' },
    { id: 'sms', label: t('smsLabel'), icon: MessageSquare, onClass: 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-500/10 dark:border-blue-500/30 dark:text-blue-300' }
  ];

  const notifRows: { key: keyof NotificationChannelPreferences; title: string; desc: string; time?: [string, (v: string) => void]; locked?: ('push' | 'email' | 'sms')[] }[] = [
    { key: 'dailyCheckin', title: t('notif.catDailyCheckinTitle', 'Daily Check-in'), desc: t('notif.catDailyCheckinDesc', 'A daily reminder to log your meals, habits and how you feel'), time: [checkinReminderTime, setCheckinReminderTime] },
    { key: 'dailyMotivation', title: t('notif.catDailyMotivationTitle', 'Daily Motivation'), desc: t('notif.catDailyMotivationDesc', 'One short health tip a day (skipped if you already saw it in the app)'), time: [dailyMotivationTime, setDailyMotivationTime] },
    { key: 'habitReminders', title: t('notif.catHabitsTitle', 'Habits & Breathwork'), desc: t('notif.catHabitsDesc', 'Fasting windows, box breathing and stillness reminders'), time: [habitsReminderTime, setHabitsReminderTime] },
    { key: 'healthInsights', title: t('notif.catBiomarkersTitle', 'Biomarkers & Spikes'), desc: t('notif.catBiomarkersDesc', 'Glucose spikes, blood pressure and cycle alerts'), time: [biomarkersReminderTime, setBiomarkersReminderTime] },
    { key: 'reportUpload', title: t('notif.catReportUploadTitle', 'Report Upload Reminders'), desc: t('notif.catReportUploadDesc', 'Reminders to upload new blood tests and reports'), time: [reportUploadReminderTime, setReportUploadReminderTime] },
    { key: 'orderUpdates', title: t('notif.catOrdersTitle', 'Orders & Deliveries'), desc: t('notif.catOrdersDesc', 'Order confirmation, shipping updates and receipts'), locked: ['push', 'email'] }
  ];

  // Unsaved-changes tracking for the Save button
  const notifSnapshot = JSON.stringify([withLockedOrderPrefs(notifPrefs), checkinReminderTime, dailyMotivationTime, habitsReminderTime, biomarkersReminderTime, reportUploadReminderTime, alarmSoundEnabled]);
  const [savedNotifSnapshot, setSavedNotifSnapshot] = useState<string>(notifSnapshot);
  const notifDirty = notifSnapshot !== savedNotifSnapshot;

  const isOnlyActiveChannel = (channel: 'push' | 'email' | 'sms') => {
    const isPushOn = Object.values(notifPrefs.push).some(Boolean);
    const isEmailOn = Object.values(notifPrefs.email).some(Boolean);
    const isSmsOn = Object.values(notifPrefs.sms).some(Boolean);
    if (channel === 'push') return isPushOn && !isEmailOn && !isSmsOn;
    if (channel === 'email') return isEmailOn && !isPushOn && !isSmsOn;
    if (channel === 'sms') return isSmsOn && !isPushOn && !isEmailOn;
    return false;
  };

  const handleTestNotification = async () => {
    setIsTestingNotif(true);
    try {
      await triggerTestNotification();
      showToast('Sent test notification! Sound & alert verified.', 'success');
    } catch (e) {
      showToast('Could not trigger test notification.', 'error');
    } finally {
      setTimeout(() => setIsTestingNotif(false), 800);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disclaimerAccepted) {
      showToast('You must accept the disclaimer to select this journey.', 'error');
      return;
    }

    // Save notification preferences locally and sync scheduler
    localStorage.setItem('mito_notification_preferences', JSON.stringify(withLockedOrderPrefs(notifPrefs)));
    localStorage.setItem('mito_checkin_reminder_enabled', notifPrefs.push.dailyCheckin ? 'true' : 'false');
    localStorage.setItem('mito_checkin_reminder_time', checkinReminderTime);
    localStorage.setItem('mito_report_reminder_enabled', notifPrefs.push.reportUpload ? 'true' : 'false');

    if (notifPrefs.push.dailyCheckin) {
      scheduleDailyCheckinReminder(checkinReminderTime);
    } else {
      cancelDailyCheckinReminder();
    }

    const success = await updateProfile({
      name,
      email,
      mobileNumber: mobile,
      age: parseInt(age, 10) || 30,
      height: parseFloat(height) || 170,
      weight: parseFloat(weight) || 70,
      gender,
      activityLevel,
      spikeThreshold: parseInt(spikeThreshold, 10) || 140,
      currency,
      addressLine1,
      addressCity,
      addressState,
      addressPinCode,
      libreEmail,
      // The API no longer returns the stored LibreLinkUp password: only send one when newly entered
      ...(librePassword ? { librePassword } : {}),
      libreRegion,
      libreActive,
      cancerJourney,
      cancerDisclaimerAccepted: disclaimerAccepted,
      cancerDisclaimerAcceptedAt: disclaimerAccepted ? new Date().toISOString() : undefined,
      notificationPreferences: {
        ...notifPrefs,
        checkinReminderTime,
        dailyMotivationTime,
        habitsReminderTime,
        biomarkersReminderTime,
        reportUploadReminderTime,
        alarmSoundEnabled
      },
      checkinReminderTime,
      dailyMotivationTime,
      dailyMotivationEnabled: notifPrefs.push.dailyMotivation !== false,
      habitsReminderTime,
      biomarkersReminderTime,
      reportUploadReminderTime,
      language
    } as any);
    if (success) {
      if (setActiveMode) {
        await setActiveMode(cancerJourney);
      }
      showToast(t('profile.savedSuccessfully'), 'success');
      return true;
    } else {
      showToast('Failed to update profile.', 'error');
      return false;
    }
  };

  const handleDeleteAccount = async () => {
    if (!token) return;
    setIsDeletingAccount(true);
    try {
      const response = await apiFetch(`${apiUrl}/users/profile`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!response.ok) {
        throw new Error('Failed to delete account');
      }
      showToast('Account successfully deleted.', 'success');
      logout();
    } catch (err) {
      console.error(err);
      showToast('Failed to delete account. Please try again later or contact support.', 'error');
      setIsDeletingAccount(false);
      setShowDeleteModal(false);
    }
  };

  const handleTriggerSync = async () => {
    if (!token) return;
    setIsSyncing(true);
    try {
      const response = await apiFetch(`${apiUrl}/users/profile/sync-libre`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await response.json();
      if (response.ok) {
        showToast(data.message || 'Sync completed successfully.', 'success');
      } else {
        showToast(data.message || 'Sync failed.', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Connection error during sync.', 'error');
    } finally {
      setIsSyncing(false);
    }
  };
  void handleTriggerSync;
  void setLibreEmail;
  void setLibrePassword;
  void setLibreRegion;
  void setLibreActive;
  void isSyncing;
  void showGuide;
  void setShowGuide;

  if (subView === 'education') {
    return (
      <div>
        <div className="bg-white px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <button
            onClick={() => setSubView('settings')}
            className="text-sm font-semibold text-primary"
          >
            ← {t('backToProfileAria')}
          </button>
          <span className="font-bold text-slate-800 text-sm">{t('profile.educationCenter', 'Education Center')}</span>
          <div className="w-12"></div>
        </div>
        <Educational />
      </div>
    );
  }

  if (subView === 'subscription') {
    return (
      <Subscription onBack={() => setSubView('settings')} />
    );
  }

  if (subView === 'notifications') {
    return (
      <div 
        className="pb-24 pt-4 px-4 max-w-4xl mx-auto bg-slate-50/70 dark:bg-slate-950/70 min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100"
        style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}
      >
        {/* Modern Subpage Top Header */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSubView('settings')}
              className="h-9 w-9 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Back to Profile"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white leading-tight">
                {t('notif.preferencesTitle', 'Notification Preferences')}
              </h1>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {t('notif.manageAlertsDesc', 'Manage alerts across Push, Email & SMS')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleTestNotification}
            disabled={isTestingNotif}
            className="h-10 px-3.5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Volume2 className="h-4 w-4 text-primary" />
            <span className="hidden sm:inline">{isTestingNotif ? t('notif.testing', 'Testing...') : t('notif.testAudio', 'Test Audio')}</span>
          </button>
        </div>

        {/* Quick Channel Selection Presets */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-4 border border-slate-200 dark:border-slate-800 shadow-sm mb-4">
          <div className="mb-3">
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              {t('notif.preferredDeliveryMode', 'Preferred Delivery Mode')}
            </span>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t('notif.selectPresetDesc', 'Select a 1-click delivery preset, or fine-tune individual alerts below:')}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <button
              type="button"
              onClick={() => setOnlyChannel('push')}
              className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                isOnlyActiveChannel('push')
                  ? 'bg-blue-50 dark:bg-blue-500/10 border-primary text-primary dark:text-blue-300'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Smartphone className="w-4 h-4" />
              <span>{t('pushOnly')}</span>
            </button>

            <button
              type="button"
              onClick={() => setOnlyChannel('email')}
              className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                isOnlyActiveChannel('email')
                  ? 'bg-blue-50 dark:bg-blue-500/10 border-primary text-primary dark:text-blue-300'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Mail className="w-4 h-4" />
              <span>{t('emailOnly')}</span>
            </button>

            <button
              type="button"
              onClick={() => setOnlyChannel('sms')}
              className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                isOnlyActiveChannel('sms')
                  ? 'bg-blue-50 dark:bg-blue-500/10 border-primary text-primary dark:text-blue-300'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              <span>{t('smsOnly')}</span>
            </button>

            <button
              type="button"
              onClick={() => setEverywhereStatus(true)}
              className={`p-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                isChannelFullyActive('push') && isChannelFullyActive('email') && isChannelFullyActive('sms')
                  ? 'bg-blue-50 dark:bg-blue-500/10 border-primary text-primary dark:text-blue-300'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <BadgeCheck className="w-4 h-4" />
              <span>{t('allChannels')}</span>
            </button>

            <button
              type="button"
              onClick={() => setEverywhereStatus(false)}
              className="col-span-2 sm:col-span-1 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-500 hover:text-rose-600 text-xs font-semibold flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              <span>{t('muteAll')}</span>
            </button>
          </div>
        </div>

        {/* Per-category channel choices */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm mb-5">
          <div className="px-4 pt-5 pb-3 flex items-start justify-between gap-2.5">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                {t('notif.alertsByCategory', 'Alerts by category')}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {t('notif.chooseChannelsDesc', 'Choose how you want to hear about each one.')}
              </p>
            </div>
            {notifDirty && (
              <span className="shrink-0 text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
                {t('notif.unsaved', 'Unsaved')}
              </span>
            )}
          </div>

          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {notifRows.map(row => {
              const anyOn = NOTIF_CHANNELS.some(ch => isPrefOn(ch.id, row.key));
              return (
                <li key={row.key} className="px-4 py-4">
                  <div className="flex items-center justify-between gap-2.5">
                    <p className="font-medium text-slate-900 dark:text-slate-100 text-sm min-w-0">{row.title}</p>
                    {row.time && (
                      <label className={`shrink-0 flex items-center gap-1 transition-opacity ${anyOn ? '' : 'opacity-40'}`}>
                        <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden />
                        <input
                          type="time"
                          aria-label={`${row.title} time`}
                          value={row.time[0]}
                          disabled={!anyOn}
                          onChange={(e) => row.time![1](e.target.value)}
                          className="px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 focus:ring-1 focus:ring-primary focus:outline-none disabled:cursor-not-allowed"
                        />
                      </label>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug mt-1">{row.desc}</p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {NOTIF_CHANNELS.map(ch => {
                      const locked = row.locked?.includes(ch.id);
                      const on = locked || isPrefOn(ch.id, row.key);
                      const Icon = ch.icon;
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          role="switch"
                          aria-checked={on}
                          disabled={locked}
                          onClick={() => toggleChannelPref(ch.id, row.key)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold transition-all active:scale-95 ${
                            on ? ch.onClass : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
                          } ${locked ? 'cursor-default opacity-80' : 'cursor-pointer'}`}
                        >
                          {on ? <Check className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
                          <span>{ch.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  {row.locked && (
                    <p className="mt-2 text-[11px] text-slate-400 flex items-center gap-1">
                      <Lock className="h-3 w-3 shrink-0" />
                      {t('notif.ordersAlwaysOn', 'Push and email are always on for orders and payments, so you never miss a receipt.')}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="px-4 pb-5">
          {/* Dedicated Save Button */}
          <button
            type="button"
            onClick={async () => {
              localStorage.setItem('mito_notification_preferences', JSON.stringify(withLockedOrderPrefs(notifPrefs)));
              localStorage.setItem('mito_checkin_reminder_enabled', notifPrefs.push.dailyCheckin ? 'true' : 'false');
              localStorage.setItem('mito_checkin_reminder_time', checkinReminderTime);
              localStorage.setItem('mito_daily_motivation_time', dailyMotivationTime);
              localStorage.setItem('mito_habits_reminder_enabled', notifPrefs.push.habitReminders ? 'true' : 'false');
              localStorage.setItem('mito_habits_reminder_time', habitsReminderTime);
              localStorage.setItem('mito_biomarkers_reminder_time', biomarkersReminderTime);
              localStorage.setItem('mito_report_reminder_time', reportUploadReminderTime);
              localStorage.setItem('mito_alarm_sound_enabled', alarmSoundEnabled ? 'true' : 'false');
              localStorage.setItem('mito_report_reminder_enabled', notifPrefs.push.reportUpload ? 'true' : 'false');

              if (notifPrefs.push.dailyCheckin) {
                scheduleDailyCheckinReminder(checkinReminderTime);
              } else {
                cancelDailyCheckinReminder();
              }

              // Synchronize habit reminders schedule
              if (notifPrefs.push.habitReminders) {
                scheduleHabitReminder(
                  BREATHWORK_NOTIFICATION_ID,
                  'Mito Reboot • Habits & Breathwork',
                  'Time for your mindful stillness and breathwork session to refresh your energy.',
                  habitsReminderTime
                );
              } else {
                cancelHabitReminder();
              }

              // Synchronize report upload reminders schedule
              scheduleReportUploadReminders();

              if (token) {
                MotivationService.updatePreferences(apiUrl, token, {
                  dailyMotivationTime,
                  dailyMotivationEnabled: notifPrefs.push.dailyMotivation !== false
                }).catch(() => {});
              }

              const success = await updateProfile({
                notificationPreferences: {
                  ...withLockedOrderPrefs(notifPrefs),
                  checkinReminderTime,
                  dailyMotivationTime,
                  habitsReminderTime,
                  biomarkersReminderTime,
                  reportUploadReminderTime,
                  alarmSoundEnabled
                },
                checkinReminderTime,
                dailyMotivationTime,
                dailyMotivationEnabled: notifPrefs.push.dailyMotivation !== false,
                habitsReminderTime,
                biomarkersReminderTime,
                reportUploadReminderTime
              } as any);

              setSavedNotifSnapshot(notifSnapshot);
              if (success) {
                showToast('Notification preferences saved successfully!', 'success');
              } else {
                showToast('Preferences saved locally.', 'info');
              }
            }}
            disabled={isLoading || !notifDirty}
            className="w-full h-10 bg-primary hover:bg-primary-dark text-white text-sm font-semibold rounded-xl flex items-center justify-center space-x-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {notifDirty ? <Save className="h-4 w-4" /> : <Check className="h-4 w-4" />}
            <span>{notifDirty ? t('saveNotificationPrefs') : t('notif.allSaved', 'All changes saved')}</span>
          </button>
          </div>
        </div>
      </div>
    );
  }

  const journeyLabel = (mode?: string) => {
    switch (mode) {
      case 'PREVENTION': return t('modes.preventionTitle', 'Cancer Prevention');
      case 'TREATMENT': return t('modes.treatmentTitle', 'Cancer Treatment');
      case 'SECONDARY_PREVENTION': return t('modes.secondaryPreventionTitle', 'Secondary Prevention');
      case 'AGEING': return t('modes.ageingTitle', 'Ageing & Longevity');
      case 'PCOD': return t('modes.pcodTitle', 'PCOD / PCOS Care');
      case 'DIABETES': return t('modes.diabetesTitle', 'Diabetes & Glucose');
      case 'HYPERTENSION': return t('modes.hypertensionTitle', 'Hypertension (HTN)');
      case 'PARKINSON': return t('modes.parkinsonTitle', "Parkinson's Care");
      case 'CARDIAC': return t('modes.cardiacTitle', 'Cardiac Health');
      default: return '';
    }
  };

  const initials = (user?.name || 'P')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('') || 'P';

  const bmiValue = (() => {
    const h = parseFloat(height) / 100;
    const w = parseFloat(weight);
    if (!h || !w || h <= 0) return null;
    return w / (h * h);
  })();
  const bmiInfo = bmiValue === null
    ? null
    : bmiValue < 18.5
      ? { label: t('profile.bmiUnder', 'Underweight'), cls: 'text-amber-600 dark:text-amber-400' }
      : bmiValue < 25
        ? { label: t('profile.bmiNormal', 'Healthy'), cls: 'text-emerald-600 dark:text-emerald-400' }
        : bmiValue < 30
          ? { label: t('profile.bmiOver', 'Overweight'), cls: 'text-amber-600 dark:text-amber-400' }
          : { label: t('profile.bmiObese', 'Obese'), cls: 'text-rose-600 dark:text-rose-400' };

  const inputCls =
    'w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/70 text-sm font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary focus:bg-white dark:focus:bg-slate-800 transition-colors';
  const selectCls = `${inputCls} cursor-pointer appearance-none bg-no-repeat bg-[right_0.85rem_center] bg-[length:14px] pr-9`;
  const selectArrow = { backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" };
  const labelCls = 'block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5';
  const cardCls = 'bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm';
  // Icon chip colours by meaning (shared mapping across screens)
  const chip = {
    billing: 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300',
    orders: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
    alerts: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300',
    files: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300',
    learn: 'bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300',
    support: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300',
    medical: 'bg-cyan-50 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-300',
    settings: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    glucose: 'bg-pink-50 text-pink-600 dark:bg-pink-500/15 dark:text-pink-300'
  };

  const SectionTitle = ({ icon: Icon, title, hint, tone = 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300' }: { icon: React.ElementType; title: string; hint?: string; tone?: string }) => (
    <div className="flex items-center gap-2.5 mb-4">
      <span className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${tone}`}>
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white leading-tight">{title}</h3>
        {hint && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">{hint}</p>}
      </div>
    </div>
  );

  const MenuRow = ({ icon: Icon, tone, title, subtitle, right, onClick }: { icon: React.ElementType; tone: string; title: string; subtitle?: string; right?: React.ReactNode; onClick: () => void }) => (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center gap-2.5 px-4 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 active:bg-slate-100 dark:active:bg-slate-800 transition-colors cursor-pointer"
    >
      <span className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${tone}`}>
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug">{title}</span>
        {subtitle && <span className="block text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">{subtitle}</span>}
      </span>
      {right}
      <ChevronRight className="h-4 w-4 text-slate-300 dark:text-slate-600 shrink-0" />
    </button>
  );

  const fadeUp = (delay: number) => ({
    initial: { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
    transition: { delay, duration: 0.35 }
  });


  const activityShort: Record<string, string> = {
    'Sedentary': t('profile.sedentary', 'Sedentary (no exercise)'),
    'Lightly active': t('profile.lightlyActive', 'Lightly active (1-2 days/wk)'),
    'Moderately active': t('profile.moderatelyActive', 'Moderately active (3-5 days/wk)'),
    'Very active': t('profile.veryActive', 'Very active (6-7 days/wk)')
  };
  const genderLabel = (g?: string) => g === 'Female' ? t('profile.female', 'Female') : g === 'Other' ? t('profile.other', 'Other') : t('profile.male', 'Male');

  const completionChecks = [name, email, mobile, age, height, weight, gender, activityLevel, ...(cancerJourney === 'PREVENTION' ? [addressLine1, addressCity, addressPinCode] : [])];
  const completion = Math.round((completionChecks.filter((v) => String(v ?? '').trim() !== '').length / completionChecks.length) * 100);
  // Tell the user which details are still missing (otherwise "73% complete" is a mystery)
  const missingLabels = [
    [name, t('profile.fieldName', 'Name')], [email, t('profile.fieldEmail', 'Email')], [mobile, t('profile.fieldMobile', 'Mobile')],
    [age, t('profile.fieldAge', 'Age')], [height, t('profile.fieldHeight', 'Height')], [weight, t('profile.fieldWeight', 'Weight')],
    [gender, t('profile.fieldGender', 'Gender')], [activityLevel, t('profile.fieldActivity', 'Activity level')],
    ...(cancerJourney === 'PREVENTION' ? [[addressLine1, t('profile.fieldAddress', 'Address')], [addressCity, t('profile.fieldCity', 'City')], [addressPinCode, t('profile.fieldPin', 'PIN code')]] : []),
  ].filter(([v]) => String(v ?? '').trim() === '').map(([, l]) => String(l));
  const ringR = 34;
  const ringC = 2 * Math.PI * ringR;

  // BMI scale 15 → 35 mapped onto the bar
  const bmiPos = bmiValue === null ? null : Math.min(100, Math.max(0, ((bmiValue - 15) / 20) * 100));

  const addressText = [addressLine1, addressCity, addressState, addressPinCode].filter((v) => String(v || '').trim()).join(', ');

  const resetEdits = () => {
    setName(user?.name || '');
    setEmail(user?.email || '');
    setMobile(user?.mobileNumber || '');
    setAge(user?.age?.toString() || '30');
    setHeight(user?.height?.toString() || '170');
    setWeight(user?.weight?.toString() || '70');
    setGender(user?.gender || 'Male');
    setActivityLevel(user?.activityLevel || 'Moderately active');
    setSpikeThreshold(user?.spikeThreshold?.toString() || '140');
    setAddressLine1(user?.addressLine1 || '');
    setAddressCity(user?.addressCity || '');
    setAddressState(user?.addressState || '');
    setAddressPinCode(user?.addressPinCode || '');
    setCancerJourney(user?.cancerJourney || 'PREVENTION');
    setDisclaimerAccepted(user?.cancerDisclaimerAccepted || false);
  };

  const InfoRow = ({ icon: Icon, label, value, tone = chip.settings }: { icon: React.ElementType; label: string; value: React.ReactNode; tone?: string }) => (
    <div className="flex items-center gap-2.5 px-4 py-3">
      <span className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${tone}`}>
        <Icon className="h-4 w-4" />
      </span>
      <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">{label}</span>
      <span
        className="ml-auto min-w-0 flex-1 text-sm font-medium text-slate-900 dark:text-slate-100 text-right break-words [overflow-wrap:anywhere]"
        title={typeof value === 'string' ? value : undefined}
      >
        {value || '—'}
      </span>
    </div>
  );

  const EditPill = () => (
    <button
      type="button"
      onClick={() => setIsEditing(true)}
      className="ml-auto inline-flex items-center gap-1 h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
    >
      <Pencil className="h-3.5 w-3.5" />
      {t('profile.edit', 'Edit')}
    </button>
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="pb-28 pt-3 px-4 max-w-2xl mx-auto min-h-screen font-sans antialiased text-slate-800 dark:text-slate-100"
    >
      {/* Hero */}
      <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="relative overflow-hidden bg-blue-50 dark:bg-slate-900 text-slate-900 dark:text-white -mx-4 -mt-3 px-4 pt-5 pb-14 rounded-b-[20px] border-b border-blue-100 dark:border-slate-800">
        <HealthBandPattern icon={UserCog} className="!text-primary dark:!text-blue-400" />
        <div className="relative flex items-center gap-4">
          {/* Avatar with profile-completion ring */}
          <div
            className="relative h-[72px] w-[72px] shrink-0"
          >
            <svg viewBox="0 0 80 80" className="absolute inset-0 -rotate-90">
              <circle cx="40" cy="40" r={ringR} fill="none" stroke="currentColor" strokeWidth="2.5" className="text-blue-200 dark:text-slate-700" />
              <circle cx="40" cy="40" r={ringR} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={ringC} strokeDashoffset={ringC * (1 - completion / 100)} className="text-primary dark:text-blue-400 transition-[stroke-dashoffset] duration-700" />
            </svg>
            <div className="absolute inset-[9px] rounded-full bg-primary text-white flex items-center justify-center text-base font-bold tracking-tight">
              {initials}
            </div>
            {completion < 100 && (
              <button
                type="button"
                onClick={() => {
                  setIsEditing(true);
                  setTimeout(() => document.getElementById('profile-missing-hint')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120);
                }}
                title={missingLabels.join(', ')}
                aria-label={`${t('profile.profilePercent', { pct: completion }, `Profile ${completion}% complete`)}. ${t('profile.missingPrefix', 'Add:')} ${missingLabels.join(', ')}`}
                className="absolute -bottom-1 left-1/2 -translate-x-1/2 h-5 px-1.5 rounded-full bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-500/50 text-amber-700 dark:text-amber-300 text-[10px] font-bold leading-none shadow-sm flex items-center"
              >
                {completion}%
              </button>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white leading-tight truncate">{user?.name || 'Patient'}</h2>
            {user?.cancerJourney && (
              <span className="inline-flex items-center gap-1 mt-1.5 px-2.5 py-0.5 rounded-full bg-white dark:bg-slate-800 border border-blue-100 dark:border-slate-700 text-primary dark:text-blue-300 text-xs font-medium max-w-full">
                <HeartPulse className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{journeyLabel(user.cancerJourney)}</span>
              </span>
            )}
          </div>
        </div>
      </motion.section>

      {/* Overlapping stats card */}
      <motion.section {...fadeUp(0.08)} className="relative z-10 -mt-10 mb-5 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-3 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.18)]">
        <div className="grid grid-cols-3 gap-2">
          {[
            { icon: Flame, label: t('profile.dailyTarget', 'Calories'), value: user?.dailyCalorieTarget || 2000, unit: 'kcal', tile: 'bg-orange-50 dark:bg-orange-500/10', ic: 'text-orange-500 dark:text-orange-400' },
            { icon: Scale, label: 'BMI', value: bmiValue ? bmiValue.toFixed(1) : '—', unit: '', tile: 'bg-blue-50 dark:bg-blue-500/10', ic: 'text-blue-600 dark:text-blue-400' },
            { icon: Gauge, label: t('profile.spikeShort', 'Spike limit'), value: user?.spikeThreshold || spikeThreshold, unit: 'mg/dL', tile: 'bg-pink-50 dark:bg-pink-500/10', ic: 'text-pink-500 dark:text-pink-400' }
          ].map((stat) => (
            <div key={stat.label} className={`rounded-2xl px-2 py-2.5 text-center min-w-0 ${stat.tile}`}>
              <stat.icon className={`h-4 w-4 mx-auto mb-1 ${stat.ic}`} />
              <p className="text-sm font-semibold text-slate-900 dark:text-white leading-tight tabular-nums truncate">{stat.value}{stat.unit && <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400"> {stat.unit}</span>}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">{stat.label}</p>
            </div>
          ))}
        </div>

        {!isEditing && (
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="mt-3 w-full h-10 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Pencil className="h-4 w-4" />
            {t('profile.editProfile', 'Edit profile')}
          </button>
        )}
      </motion.section>

      {/* Status banners */}
      {user?.pendingProfileEdits && (
        <div className="mb-4 p-3.5 bg-amber-50 dark:bg-amber-900/25 rounded-2xl border border-amber-200 dark:border-amber-800/50 flex items-start gap-2.5">
          <Clock className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">{t('profile.pendingReview', 'Pending Review')}</p>
          </div>
        </div>
      )}
      {error && (
        <div className="mb-4 p-3.5 bg-red-50 dark:bg-red-900/25 text-red-700 dark:text-red-300 text-sm font-semibold rounded-2xl border border-red-200 dark:border-red-800/50">
          {error}
        </div>
      )}

      {/* Quick menu */}
      <motion.section {...fadeUp(0.1)} className={`${cardCls} overflow-hidden mb-5 divide-y divide-slate-100 dark:divide-slate-800`}>
        {branding.enableSubscriptions !== false && !isIOSAppStoreBlocked && (
          <MenuRow
            icon={CreditCard}
            tone={chip.billing}
            title={t('profile.subscriptionBilling', 'My Subscription & Billing')}
            onClick={() => setSubView('subscription')}
          />
        )}
        <MenuRow
          icon={Package}
          tone={chip.orders}
          title={t('profile.myOrders', 'My Orders')}
          subtitle={t('profile.myOrdersHint', 'Track shop orders & lab tests')}
          onClick={() => onNavigateToTab?.('Shop Orders')}
        />
        <MenuRow
          icon={Bell}
          tone={chip.alerts}
          title={t('profile.notificationPreferences', 'Notification & Delivery Preferences')}
          onClick={() => setSubView('notifications')}
        />
        <MenuRow
          icon={Upload}
          tone={chip.files}
          title={t('profile.liveCgmTracking', 'Glucose Report Analysis')}
          subtitle={t('profile.cgmSubtext', 'CSV & PDF File Import')}
          right={
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-medium shrink-0">
              {t('common.ready', 'Available')}
            </span>
          }
          onClick={() => onNavigateToTab?.('Reports')}
        />
        <MenuRow
          icon={BookOpen}
          tone={chip.learn}
          title={t('profile.educationCenter', 'Educational Guides & Videos')}
          onClick={() => setSubView('education')}
        />
      </motion.section>

      {isEditing ? (
        <>
      {/* Editable profile */}
      <form
        onSubmit={async (e) => {
          const ok = await handleSave(e);
          if (ok) setIsEditing(false);
        }}
        className="space-y-5 mb-5"
      >
        {missingLabels.length > 0 && (
          <div id="profile-missing-hint" className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200/70 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-300">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500 shrink-0" />
            <span className="min-w-0"><span className="font-semibold">{t('profile.missingPrefix', 'Add:')}</span> {missingLabels.join(', ')}</span>
          </div>
        )}
        <motion.section {...fadeUp(0.15)} className={`${cardCls} p-4`}>
          <SectionTitle icon={User} title={t('profile.personalDetails', 'Personal details')} />
          <div className="space-y-4">
            <div>
              <label className={labelCls}>{t('profile.fullName', 'Full Name')}</label>
              <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className={inputCls} autoComplete="name" />
            </div>
            <div>
              <label className={labelCls}>{t('profile.emailAddress', 'Email Address')}</label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} autoComplete="email" />
            </div>
            <div>
              <label className={labelCls}>{t('profile.mobileNumber', 'Mobile Number')}</label>
              <input type="tel" required value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))} className={inputCls} inputMode="numeric" autoComplete="tel" />
            </div>
          </div>
        </motion.section>

        <motion.section {...fadeUp(0.2)} className={`${cardCls} p-4`}>
          <SectionTitle
            icon={HeartPulse}
            tone={chip.medical}
            title={t('profile.healthProfile', 'Health profile')}
            hint={t('profile.calorieRecommendationHint', 'Mifflin-St Jeor target calculated from your height, weight, and activity.')}
          />
          <div className="space-y-4">
            <div>
              <label className={labelCls}>{t('profile.cancerJourney', 'Cancer Care Journey')}</label>
              <select
                value={cancerJourney}
                onChange={(e: any) => {
                  setCancerJourney(e.target.value);
                  setDisclaimerAccepted(false);
                  setShowDisclaimer(true);
                }}
                className={selectCls}
                style={selectArrow}
              >
                <option value="PREVENTION">{t('modes.preventionTitle', 'Cancer Prevention')}</option>
                <option value="TREATMENT">{t('modes.treatmentTitle', 'Cancer Treatment')}</option>
                <option value="SECONDARY_PREVENTION">{t('modes.secondaryPreventionTitle', 'Secondary Prevention')}</option>
                <option value="AGEING">{t('modes.ageingTitle', 'Ageing & Longevity')}</option>
                <option value="PCOD">{t('modes.pcodTitle', 'PCOD / PCOS Care')}</option>
                <option value="DIABETES">{t('modes.diabetesTitle', 'Diabetes & Glucose')}</option>
                <option value="HYPERTENSION">{t('modes.hypertensionTitle', 'Hypertension (HTN)')}</option>
                <option value="PARKINSON">{t('modes.parkinsonTitle', "Parkinson's Care")}</option>
                <option value="CARDIAC">{t('modes.cardiacTitle', 'Cardiac Health')}</option>
              </select>
              <div className="mt-2 flex items-center justify-between gap-2 text-xs font-semibold">
                <span className={`inline-flex items-center gap-1 ${disclaimerAccepted ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500 dark:text-rose-400'}`}>
                  {disclaimerAccepted ? `✓ ${t('profile.disclaimerAccepted', 'Disclaimer Accepted')}` : `✗ ${t('profile.disclaimerNotAccepted', 'Disclaimer Declined / Not Accepted')}`}
                </span>
                <button type="button" onClick={() => setShowDisclaimer(true)} className="text-primary dark:text-blue-300 hover:underline cursor-pointer shrink-0">
                  {t('profile.readDisclaimer', 'Read Disclaimer')}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>{t('profile.gender', 'Gender')}</label>
                <select value={gender} onChange={(e: any) => setGender(e.target.value)} className={selectCls} style={selectArrow}>
                  <option value="Male">{t('profile.male', 'Male')}</option>
                  <option value="Female">{t('profile.female', 'Female')}</option>
                  <option value="Other">{t('profile.other', 'Other')}</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>{t('profile.age', 'Age')}</label>
                <input type="number" step="any" required value={age} onChange={(e) => setAge(e.target.value)} className={inputCls} inputMode="numeric" />
              </div>
              <div>
                <label className={labelCls}>{t('profile.height', 'Height (cm)')}</label>
                <input type="number" step="any" required value={height} onChange={(e) => setHeight(e.target.value)} className={inputCls} inputMode="decimal" />
              </div>
              <div>
                <label className={labelCls}>{t('profile.weight', 'Weight (kg)')}</label>
                <input type="number" step="any" required value={weight} onChange={(e) => setWeight(e.target.value)} className={inputCls} inputMode="decimal" />
              </div>
            </div>

            {bmiInfo && bmiValue !== null && (
              <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-3 text-xs">
                <span className="text-slate-500 dark:text-slate-400 font-medium">BMI</span>
                <span className="font-bold text-slate-800 dark:text-slate-100">
                  {bmiValue.toFixed(1)} <span className={`ml-1 text-xs font-semibold ${bmiInfo.cls}`}>{bmiInfo.label}</span>
                </span>
              </div>
            )}

            <div>
              <label className={labelCls}>{t('profile.activityLevel', 'Activity Level')}</label>
              <select value={activityLevel} onChange={(e: any) => setActivityLevel(e.target.value)} className={selectCls} style={selectArrow}>
                <option value="Sedentary">{t('profile.sedentary', 'Sedentary (no exercise)')}</option>
                <option value="Lightly active">{t('profile.lightlyActive', 'Lightly active (1-2 days/wk)')}</option>
                <option value="Moderately active">{t('profile.moderatelyActive', 'Moderately active (3-5 days/wk)')}</option>
                <option value="Very active">{t('profile.veryActive', 'Very active (6-7 days/wk)')}</option>
              </select>
            </div>

            <div>
              <label className={`${labelCls} flex items-center gap-1`}>
                <Calculator className="h-3.5 w-3.5" />
                {t('profile.spikeThreshold', 'Spike Threshold (mg/dL)')}
              </label>
              <input type="number" step="any" required value={spikeThreshold} onChange={(e) => setSpikeThreshold(e.target.value)} className={inputCls} inputMode="numeric" />
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                {t('profile.spikeThresholdHint', 'Values above this peak will mark meals as Moderate or Avoid. Default is 90 mg/dL.')}
              </p>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl bg-blue-50 dark:bg-blue-500/10 p-3.5">
              <BadgeCheck className="h-4 w-4 text-primary dark:text-blue-300 mt-0.5 shrink-0" />
              <div className="text-xs">
                <p className="font-semibold text-slate-800 dark:text-slate-100">
                  {t('profile.calorieRecommendation', 'My Calorie Recommendation')}:{' '}
                  {t('profile.kcalPerDay', { count: user?.dailyCalorieTarget || 2000 }, `${user?.dailyCalorieTarget || 2000} kcal / day`)}
                </p>
                <a href="https://pubmed.ncbi.nlm.nih.gov/15883556/" target="_blank" rel="noreferrer" className="text-xs text-primary dark:text-blue-300 hover:underline">
                  {t('profile.source', '[Source]')}
                </a>
              </div>
            </div>
          </div>
        </motion.section>

        {cancerJourney === 'PREVENTION' && (
          <motion.section {...fadeUp(0.25)} className={`${cardCls} p-4`}>
            <SectionTitle icon={MapPin} tone={chip.orders} title={t('profile.shippingAddress', 'Default Shipping Address')} />
            <div className="space-y-4">
              <div>
                <label className={labelCls}>{t('profile.streetAddress', 'Street Address')}</label>
                <input id="profile-address-line1" type="text" value={addressLine1} onChange={(e) => setAddressLine1(e.target.value)} placeholder={t('profile.streetAddressPlaceholder', 'e.g. Apartment, Suite, Road number')} className={inputCls} autoComplete="address-line1" />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className={labelCls}>{t('profile.city', 'City')}</label>
                  <input type="text" value={addressCity} onChange={(e) => setAddressCity(e.target.value)} placeholder={t('profile.cityPlaceholder', 'e.g. Bangalore')} className={inputCls} autoComplete="address-level2" />
                </div>
                <div>
                  <label className={labelCls}>{t('profile.state', 'State')}</label>
                  <input type="text" value={addressState} onChange={(e) => setAddressState(e.target.value)} placeholder={t('profile.statePlaceholder', 'e.g. Karnataka')} className={inputCls} autoComplete="address-level1" />
                </div>
              </div>
              <div>
                <label className={labelCls}>{t('profile.postalCode', 'Postal Code (PIN/ZIP)')}</label>
                <input type="text" value={addressPinCode} onChange={(e) => setAddressPinCode(e.target.value)} placeholder={t('profile.postalCodePlaceholder', 'e.g. 560001')} className={inputCls} inputMode="numeric" autoComplete="postal-code" />
              </div>
            </div>
          </motion.section>
        )}

        <div className="h-16" aria-hidden="true" />
        <div className="fixed inset-x-0 z-20 px-4 bottom-[calc(env(safe-area-inset-bottom)+74px)]">
          <div className="max-w-2xl mx-auto flex gap-2 p-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
            <button
              type="button"
              onClick={() => { resetEdits(); setIsEditing(false); }}
              disabled={isLoading}
              className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
            >
              {t('common.cancel', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="flex-1 h-10 bg-primary hover:bg-primary-dark text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              <span>{isLoading ? t('common.saving', 'Saving…') : t('profile.saveChanges', 'Save changes')}</span>
            </button>
          </div>
        </div>
      </form>

        </>
      ) : (
        <>
      {/* Profile (view mode) */}
      <motion.section {...fadeUp(0.15)} className={`${cardCls} overflow-hidden mb-5`}>
        <div className="flex items-center gap-2.5 px-4 pt-4 pb-3">
          <span className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${chip.billing}`}>
            <User className="h-[18px] w-[18px]" />
          </span>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{t('profile.personalDetails', 'Personal details')}</h3>
          <EditPill />
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
          <InfoRow icon={User} tone={chip.billing} label={t('profile.fullName', 'Full Name')} value={user?.name} />
          <InfoRow icon={Mail} tone={chip.files} label={t('profile.emailAddress', 'Email Address')} value={user?.email} />
          <InfoRow icon={Smartphone} tone={chip.learn} label={t('profile.mobileNumber', 'Mobile Number')} value={user?.mobileNumber} />
          {cancerJourney === 'PREVENTION' && (
            <InfoRow icon={MapPin} tone={chip.orders} label={t('profile.address', 'Address')} value={addressText || (
              <button
                type="button"
                onClick={() => {
                  setIsEditing(true);
                  setTimeout(() => {
                    const el = document.getElementById('profile-address-line1') as HTMLInputElement | null;
                    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    el?.focus({ preventScroll: true });
                  }, 150);
                }}
                className="text-primary dark:text-blue-300 font-semibold hover:underline cursor-pointer"
              >
                {t('profile.addAddress', 'Add address')}
              </button>
            )} />
          )}
        </div>
      </motion.section>

      <motion.section {...fadeUp(0.2)} className={`${cardCls} overflow-hidden mb-5`}>
        <div className="flex items-center gap-2.5 px-4 pt-4 pb-3">
          <span className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${chip.medical}`}>
            <HeartPulse className="h-[18px] w-[18px]" />
          </span>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{t('profile.healthProfile', 'Health profile')}</h3>
          <EditPill />
        </div>

        <div className="px-4 pb-4 grid grid-cols-2 gap-2.5">
          {[
            { icon: User, label: t('profile.ageShort', 'Age'), value: user?.age ?? age, unit: t('profile.yrs', 'yrs'), tile: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200' },
            { icon: Activity, label: t('profile.heightShort', 'Height'), value: user?.height ?? height, unit: 'cm', tile: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200' },
            { icon: Scale, label: t('profile.weightShort', 'Weight'), value: user?.weight ?? weight, unit: 'kg', tile: 'bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300' },
            { icon: HeartPulse, label: t('profile.gender', 'Gender'), value: genderLabel(user?.gender || gender), unit: '', tile: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200' },
            { icon: Flame, label: t('profile.dailyTarget', 'Calories'), value: user?.dailyCalorieTarget || 2000, unit: 'kcal', tile: 'col-span-2 bg-orange-50 text-orange-700 dark:bg-orange-500/10 dark:text-orange-300' }
          ].map((m) => (
            <div key={m.label} className={`rounded-2xl p-3 min-w-0 ${m.tile}`}>
              <div className="flex items-center gap-1.5 text-xs font-medium opacity-80 min-w-0">
                <m.icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{m.label}</span>
              </div>
              <p className="mt-1.5 text-base font-semibold leading-tight tabular-nums truncate">
                {m.value}
                {m.unit && <span className="ml-1 text-xs font-medium opacity-75">{m.unit}</span>}
              </p>
            </div>
          ))}
        </div>

        {bmiInfo && bmiPos !== null && bmiValue !== null && (
          <div className="mx-4 mb-4 rounded-2xl p-3 bg-blue-50 dark:bg-blue-500/10">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-medium text-blue-700 dark:text-blue-300 flex items-center gap-1.5"><Scale className="h-3.5 w-3.5" />{t('profile.bodyMassIndex', 'Body mass index')}</span>
              <span className="text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {bmiValue.toFixed(1)} <span className={`text-xs font-semibold ${bmiInfo.cls}`}>{bmiInfo.label}</span>
              </span>
            </div>
            <div className="relative mt-3 h-2 rounded-full bg-[linear-gradient(90deg,#fbbf24_0%,#fbbf24_17.5%,#34d399_17.5%,#34d399_50%,#fbbf24_50%,#fbbf24_75%,#fb7185_75%,#fb7185_100%)]">
              <span className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-4 w-4 rounded-full bg-white dark:bg-slate-100 ring-2 ring-slate-700 dark:ring-white/80" style={{ left: `${bmiPos}%` }} />
            </div>
            <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
              <span>15</span><span>18.5</span><span>25</span><span>30</span><span>35</span>
            </div>
          </div>
        )}

        <div className="border-t border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
          <InfoRow icon={Activity} tone={chip.orders} label={t('profile.activityLevel', 'Activity Level')} value={(activityShort[user?.activityLevel || activityLevel] || activityLevel).replace(/\s*\(.*\)\s*$/, '')} />
          <InfoRow icon={Gauge} tone={chip.glucose} label={t('profile.spikeShort', 'Spike limit')} value={`${user?.spikeThreshold || spikeThreshold} mg/dL`} />
          <InfoRow icon={ShieldCheck} tone={chip.medical} label={t('profile.disclaimerShort', 'Disclaimer')} value={
            <span className={disclaimerAccepted ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500 dark:text-rose-400'}>
              {disclaimerAccepted ? `✓ ${t('profile.accepted', 'Accepted')}` : t('profile.notAccepted', 'Not accepted')}
            </span>
          } />
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800 px-4 py-3 flex items-start gap-2.5">
          <BadgeCheck className="h-4 w-4 text-orange-500 dark:text-orange-300 mt-0.5 shrink-0" />
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <span className="font-semibold text-slate-800 dark:text-slate-100">
              {t('profile.kcalPerDay', { count: user?.dailyCalorieTarget || 2000 }, `${user?.dailyCalorieTarget || 2000} kcal / day`)}
            </span>{' '}
            · {t('profile.calorieRecommendationHint', 'Mifflin-St Jeor target calculated from your height, weight, and activity.')}{' '}
            <a href="https://pubmed.ncbi.nlm.nih.gov/15883556/" target="_blank" rel="noreferrer" className="text-primary dark:text-blue-300 hover:underline">{t('profile.source', '[Source]')}</a>
          </p>
        </div>
      </motion.section>

        </>
      )}

      {/* Preferences (applied instantly) */}
      <motion.section {...fadeUp(0.3)} className="mb-5">
        <h4 className="px-1 mb-2 text-sm font-semibold text-slate-900 dark:text-white">{t('profile.preferences', 'Preferences')}</h4>
        <div className={`${cardCls} overflow-hidden divide-y divide-slate-100 dark:divide-slate-800`}>
          <div className="px-4 py-3.5">
            <div className="flex items-center gap-2.5 mb-3">
              <span className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${chip.settings}`}>
                <Globe className="h-[18px] w-[18px]" />
              </span>
              <span className="flex-1 min-w-0 text-sm font-medium text-slate-900 dark:text-slate-100">{t('profile.appLanguage')}</span>
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md flex items-center gap-1.5 shrink-0">
                <span>{currentLanguageOption.flag}</span>
                <span>{currentLanguageOption.nativeName}</span>
              </span>
            </div>
            <LanguageSelector variant="cards" />
          </div>

          <div className="px-4 py-3.5">
            <div className="flex items-center gap-2.5 mb-3">
              <span className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${chip.settings}`}>
                {isDark ? <Moon className="h-[18px] w-[18px]" /> : <Sun className="h-[18px] w-[18px]" />}
              </span>
              <span className="text-sm font-medium text-slate-900 dark:text-slate-100">{t('profile.appAppearance')}</span>
            </div>
            <div className="grid grid-cols-2 gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`h-10 flex items-center justify-center gap-1.5 text-sm font-semibold rounded-lg transition-all ${!isDark ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 dark:text-slate-400'}`}
              >
                <Sun className="h-4 w-4" />
                {t('profile.light')}
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`h-10 flex items-center justify-center gap-1.5 text-sm font-semibold rounded-lg transition-all ${isDark ? 'bg-slate-700 text-white shadow-sm' : 'text-slate-500'}`}
              >
                <Moon className="h-4 w-4" />
                {t('profile.dark')}
              </button>
            </div>
          </div>

          <div className="px-4 py-3.5 flex items-center gap-2.5">
            <span className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 text-sm font-semibold ${chip.billing}`}>₹</span>
            <span className="flex-1 min-w-0 text-sm font-medium text-slate-900 dark:text-slate-100">{t('profile.currencyPreference', 'Currency Preference')}</span>
            <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">{t('currencyInr', 'Indian Rupee (₹ INR)')}</span>
          </div>
        </div>
      </motion.section>

      {/* About & legal */}
      <motion.section {...fadeUp(0.35)} className="mb-5">
        <h4 className="px-1 mb-2 text-sm font-semibold text-slate-900 dark:text-white">{t('profile.aboutAndLegal', 'About & Legal')}</h4>
        <div className={`${cardCls} overflow-hidden divide-y divide-slate-100 dark:divide-slate-800`}>
          <MenuRow
            icon={BadgeCheck}
            tone={chip.learn}
            title={t('profile.whatsNew', "What's New")}
            right={<span className="text-xs font-medium text-slate-400 shrink-0">{CURRENT_APP_VERSION}</span>}
            onClick={() => window.dispatchEvent(new CustomEvent('open_whats_new'))}
          />
          <MenuRow
            icon={Heart}
            tone={chip.support}
            title={t('founderMessageTitle', 'A Note from the Founder')}
            subtitle="Dr. Krithikaa Sekar • Founder & Chairman"
            onClick={() => setShowFounderModal(true)}
          />
          <MenuRow
            icon={ShieldCheck}
            tone={chip.settings}
            title={t('profile.termsOfUse', 'Terms of Use & Disclaimer')}
            onClick={() => onNavigateToTab?.('Terms of Service')}
          />
          <MenuRow
            icon={Lock}
            tone={chip.settings}
            title={t('profile.privacyPolicy', 'Privacy Policy')}
            onClick={() => onNavigateToTab?.('Privacy Policy')}
          />
        </div>
        {user?.termsAccepted && (
          <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400 px-1 mt-2">
            ✓ {t('profile.termsAcceptedOn', { date: user.termsAcceptedAt ? new Date(user.termsAcceptedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : 'File' })} (v{user.acceptedTermsVersion || '1.0'})
          </p>
        )}
      </motion.section>

      {/* Account actions */}
      <motion.section {...fadeUp(0.4)} className={`${cardCls} overflow-hidden divide-y divide-slate-100 dark:divide-slate-800 mb-6`}>
        <button
          type="button"
          onClick={() => setShowSignOutModal(true)}
          className="w-full flex items-center gap-2.5 px-4 py-3.5 text-left text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50/60 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
        >
          <span className="h-9 w-9 rounded-xl flex items-center justify-center bg-rose-50 dark:bg-rose-500/15 shrink-0">
            <LogOut className="h-[18px] w-[18px]" />
          </span>
          {t('auth.signOut')}
        </button>
        <button
          type="button"
          onClick={() => setShowDeleteModal(true)}
          className="w-full flex items-center gap-2.5 px-4 py-3.5 text-left text-sm font-medium text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
        >
          <span className="h-9 w-9 rounded-xl flex items-center justify-center bg-slate-100 dark:bg-slate-800 shrink-0">
            <Trash2 className="h-[18px] w-[18px]" />
          </span>
          {t('profile.requestAccountDeletion', 'Request Account Deletion')}
        </button>
      </motion.section>

      {/* Footer */}
      <div className="mb-6 text-center px-4 space-y-1">
        <p className="font-semibold text-xs text-slate-500 dark:text-slate-400">MitoReboot Private Limited</p>
        <p className="text-[11px] text-slate-400 dark:text-slate-500 leading-relaxed max-w-xs mx-auto">
          No 11/7, Krishna Residency, Flat No B-1, Basavanagudi, Bangalore South, Bangalore - 560004, Karnataka, India
        </p>
        <p className="text-[11px] text-slate-400 dark:text-slate-600 pt-1">
          © {new Date().getFullYear()} MitoReboot Private Limited. All rights reserved.
        </p>
      </div>

      {/* Brand wordmark watermark */}
      <div aria-hidden className="-mx-4 -mt-4 mb-2 overflow-hidden select-none pointer-events-none">
        <p className="text-center font-black tracking-tighter leading-none whitespace-nowrap pb-2 text-[clamp(44px,15.5vw,100px)] text-slate-200/70 dark:text-slate-800/70">
          Mito_Reboot
        </p>
      </div>

      {/* Disclaimer Modal Overlay */}
      {showDisclaimer && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-slate-900 rounded-2xl p-5 max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-lg"
          >
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3 flex items-center space-x-2">
              <Heart className="h-5 w-5 text-rose-500 dark:text-rose-400 fill-rose-500 dark:fill-rose-400/20" />
              <span>{t('profile.readDisclaimer', 'Medical Disclaimer')}</span>
            </h3>
            <div
              className="max-h-60 overflow-y-auto pr-1 text-xs text-slate-600 dark:text-slate-300 font-medium leading-relaxed mb-6 whitespace-pre-line"
              dangerouslySetInnerHTML={{
                __html: sanitizeRichHtml(language !== 'en'
                  ? (cancerJourney === 'TREATMENT'
                      ? t('disclaimer.cancerTreatmentText', branding.cancerTreatmentDisclaimer)
                      : cancerJourney === 'SECONDARY_PREVENTION'
                      ? t('disclaimer.cancerSecondaryText', branding.cancerSecondaryDisclaimer)
                      : t('disclaimer.cancerPreventionText', branding.cancerPreventionDisclaimer))
                  : (cancerJourney === 'TREATMENT'
                      ? branding.cancerTreatmentDisclaimer
                      : cancerJourney === 'SECONDARY_PREVENTION'
                      ? branding.cancerSecondaryDisclaimer
                      : branding.cancerPreventionDisclaimer))
              }}
            ></div>
            <div className="flex space-x-3">
              <button
                type="button"
                onClick={() => {
                  setDisclaimerAccepted(false);
                  setShowDisclaimer(false);
                  setCancerJourney(user?.cancerJourney || 'PREVENTION');
                }}
                className="flex-1 h-10 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-xl text-sm font-semibold cursor-pointer"
              >
                {t('common.cancel', 'Decline')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDisclaimerAccepted(true);
                  setShowDisclaimer(false);
                }}
                className="flex-1 h-10 bg-primary hover:bg-primary-dark text-white rounded-xl text-sm font-semibold cursor-pointer"
              >
                {t('common.confirm', 'I Understand & Accept')}
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Delete Account Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-slate-900 rounded-2xl p-5 max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-lg"
          >
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3 flex items-center space-x-2">
              <Trash2 className="h-5 w-5 text-rose-500 dark:text-rose-400" />
              <span>{t('profile.deleteAccountConfirmTitle', 'Delete Account')}</span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 font-medium leading-relaxed mb-6">
              {t('profile.deleteAccountConfirmDesc', 'Are you sure you want to permanently delete your account? All your food logs, CGM reports, subscriptions, and health analysis data will be permanently erased. This action cannot be undone.')}
            </p>
            <div className="flex space-x-3">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                disabled={isDeletingAccount}
                className="flex-1 h-10 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-xl text-sm font-semibold cursor-pointer"
              >
                {t('common.cancel', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={isDeletingAccount}
                className="flex-1 h-10 bg-rose-600 hover:bg-rose-600 dark:hover:bg-rose-700 text-white rounded-xl text-sm font-semibold disabled:opacity-50 cursor-pointer"
              >
                {isDeletingAccount ? t('profile.deleting', 'Deleting...') : t('auth.deleteAccount', 'Delete Account')}
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Sign Out Confirmation Modal */}
      {showSignOutModal && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-slate-900 rounded-2xl p-5 max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-lg"
          >
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3 flex items-center space-x-2">
              <LogOut className="h-5 w-5 text-rose-500 dark:text-rose-400" />
              <span>{t('auth.signOutConfirmTitle', 'Sign Out')}</span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 font-medium leading-relaxed mb-6">
              {t('auth.signOutConfirmDesc', 'Are you sure you want to sign out of your account?')}
            </p>
            <div className="flex space-x-3">
              <button
                type="button"
                onClick={() => setShowSignOutModal(false)}
                className="flex-1 h-10 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-xl text-sm font-semibold cursor-pointer"
              >
                {t('common.cancel', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSignOutModal(false);
                  logout();
                }}
                className="flex-1 h-10 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-sm font-semibold cursor-pointer"
              >
                {t('auth.signOut', 'Sign Out')}
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Founder Note Modal */}
      <FounderNoteModal
        isOpen={showFounderModal}
        onClose={() => setShowFounderModal(false)}
      />
    </motion.div>
  );
};
