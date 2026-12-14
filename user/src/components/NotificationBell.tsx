import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { createPortal } from 'react-dom';
import { Activity, Bell, BellOff, Check, CheckCheck, CreditCard, FileText, Loader2, Package, Stethoscope, Trash2, X } from 'lucide-react';
import { useVisiblePolling } from '../hooks/useVisiblePolling';
import { apiFetch } from '../utils/apiFetch';

const LOCALE_MAP: Record<string, string> = {
  en: 'en-US',
  ta: 'ta-IN',
  te: 'te-IN',
  kn: 'kn-IN',
  hi: 'hi-IN'
};

// Presentation only: icon chip colour by notification type (colour by meaning).
const getTypeChip = (type?: string): { Icon: React.ElementType; cls: string } => {
  const ty = type || '';
  if (ty === 'SpikeAlert') return { Icon: Activity, cls: 'bg-pink-50 text-pink-600 dark:bg-pink-500/15 dark:text-pink-300' };
  if (ty === 'ReportProcessed') return { Icon: FileText, cls: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300' };
  if (ty.indexOf('Subscription') === 0 || ty === 'RefundProcessed') return { Icon: CreditCard, cls: 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300' };
  if (ty.indexOf('Order') === 0) return { Icon: Package, cls: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' };
  if (ty.indexOf('Appointment') === 0 || ty === 'DoctorConsultation') return { Icon: Stethoscope, cls: 'bg-cyan-50 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-300' };
  return { Icon: Bell, cls: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300' };
};

export const NotificationBell: React.FC = () => {
  const { t, language } = useLanguage();
  const activeLocale = LOCALE_MAP[language] || 'en-US';
  const { token, apiUrl } = useAuth();
  const { showToast } = useToast();
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const notifiedIdsRef = useRef<Set<string>>(new Set());
  const isInitializedRef = useRef<boolean>(false);
  const pollRef = useRef<(() => Promise<void>) | null>(null);

  // Initialize and poll notifications
  useEffect(() => {
    if (!token) return;

    const fetchNotificationsData = async (isPolling: boolean = false) => {
      try {
        const res = await apiFetch(`${apiUrl}/notifications`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          const unread = data.filter((n: any) => !n.isRead);

          if (!isInitializedRef.current) {
            // First successful load (or first reconnect after being offline):
            // Mark all existing unread notifications as seen so we DO NOT flood the user with old toasts!
            unread.forEach((n: any) => notifiedIdsRef.current.add(n._id));
            isInitializedRef.current = true;
          } else if (isPolling) {
            // Only alert for genuinely NEW notifications that arrived while actively using the app
            const newUnread = unread.filter((n: any) => !notifiedIdsRef.current.has(n._id));
            if (newUnread.length > 0) {
              newUnread.forEach((n: any) => notifiedIdsRef.current.add(n._id));
              if (newUnread.length === 1) {
                showToast(`Notification: ${newUnread[0].title} - ${newUnread[0].body}`, 'info');
              } else {
                showToast(`You have ${newUnread.length} new notifications`, 'info');
              }
            }
          }

          setUnreadCount(unread.length);
          setNotifications(data);
        }
      } catch (e) {
        // Network offline or failed - don't mark as initialized until first successful fetch
      }
    };

    pollRef.current = () => fetchNotificationsData(true);

    // Initial load
    fetchNotificationsData(false);

    const handleFCMReceived = (e: any) => {
      const notif = e.detail || {};
      if (notif.title) {
        showToast(`${notif.title}: ${notif.body || ''}`, 'info');
      }
      fetchNotificationsData(true);
    };

    const handleOnline = () => {
      // Reconnected to internet: fetch cleanly without toast spam
      fetchNotificationsData(false);
    };

    window.addEventListener('fcm_notification_received', handleFCMReceived);
    window.addEventListener('online', handleOnline);

    return () => {
      pollRef.current = null;
      window.removeEventListener('fcm_notification_received', handleFCMReceived);
      window.removeEventListener('online', handleOnline);
    };
  }, [token, apiUrl, showToast]);

  // Poll every 60s while visible/foregrounded (refreshes immediately on resume).
  // The initial non-toasting load is done by the effect above.
  useVisiblePolling(() => pollRef.current?.(), 60000, !!token, { immediate: false });

  // Handle click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const res = await apiFetch(`${apiUrl}/notifications`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setNotifications(data);
        const unread = data.filter((n: any) => !n.isRead);
        setUnreadCount(unread.length);
      }
    } catch (e) {
      console.error('Error fetching notifications:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleDropdown = () => {
    if (!showDropdown) {
      fetchNotifications();
    }
    setShowDropdown(!showDropdown);
  };

  const handleMarkAsRead = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await apiFetch(`${apiUrl}/notifications/${id}/read`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        setNotifications(prev => prev.map(n => n._id === id ? { ...n, isRead: true } : n));
        setUnreadCount(prev => Math.max(0, prev - 1));
      }
    } catch (e) {
      console.error('Error marking notification as read:', e);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      const res = await apiFetch(`${apiUrl}/notifications/read-all`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        setNotifications(prev =>
          prev.map(n => ({ ...n, isRead: true }))
        );
        setUnreadCount(0);
      }
    } catch (e) {
      console.error('Error marking all as read:', e);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await apiFetch(`${apiUrl}/notifications/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const deleted = notifications.find(n => n._id === id);
        setNotifications(prev => prev.filter(n => n._id !== id));
        if (deleted && !deleted.isRead) {
          setUnreadCount(prev => Math.max(0, prev - 1));
        }
      }
    } catch (e) {
      console.error('Error deleting notification:', e);
    }
  };

  const handleClearAll = async () => {
    try {
      const res = await apiFetch(`${apiUrl}/notifications/clear-all`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        setNotifications([]);
        setUnreadCount(0);
      }
    } catch (e) {
      console.error('Error clearing all notifications:', e);
    }
  };

  const formatNotificationTime = (dateStr: string) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const now = new Date();
    
    // Check if it is today
    const isToday = date.toDateString() === now.toDateString();
    
    // Check if it is yesterday
    const yesterday = new Date();
    yesterday.setDate(now.getDate() - 1);
    const isYesterday = date.toDateString() === yesterday.toDateString();
    
    const timeStr = date.toLocaleTimeString(activeLocale, { hour: '2-digit', minute: '2-digit', hour12: true });
    
    if (isToday) {
      return `${t('dashboard.today')}, ${timeStr}`;
    } else if (isYesterday) {
      return `${t('common.yesterday', 'Yesterday')}, ${timeStr}`;
    } else {
      const dateStrFormatted = date.toLocaleDateString(activeLocale, { month: 'short', day: 'numeric' });
      return `${dateStrFormatted}, ${timeStr}`;
    }
  };

  return (
    <div className="relative shrink-0">
      <button
        onClick={handleToggleDropdown}
        className="h-[34px] w-[34px] min-[380px]:h-9 min-[380px]:w-9 min-[400px]:h-[38px] min-[400px]:w-[38px] flex items-center justify-center text-slate-700 hover:text-slate-900 dark:text-slate-200 dark:hover:text-white rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer relative focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 shrink-0 active:scale-95"
        title={t('navigation.notifications')}
        aria-label={t('navigation.notifications')}
        aria-expanded={showDropdown}
      >
        <Bell className="h-5 w-5 stroke-[2]" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-rose-500 text-white font-bold text-[11px] leading-none h-[18px] min-w-[18px] px-1 rounded-full flex items-center justify-center border-2 border-white dark:border-slate-900">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Rendered in a portal: the app header uses backdrop-blur, which would otherwise
          trap fixed-position children inside the header box. */}
      {showDropdown && createPortal(
        <div ref={dropdownRef}>
          {/* Transparent backdrop: tapping anywhere outside the panel closes it */}
          <div
            className="fixed inset-0 z-[55] bg-transparent"
            onClick={() => setShowDropdown(false)}
            aria-hidden="true"
          />

          <div
            role="dialog"
            aria-label={t('navigation.notifications')}
            className="fixed z-[60] left-3 right-3 top-[calc(env(safe-area-inset-top,0px)+64px)] sm:left-auto sm:right-[max(1rem,calc((100vw_-_64rem)/2_+_0.75rem))] sm:w-[360px] max-h-[70vh] flex flex-col bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-lg overflow-hidden text-left"
          >
            {/* Header row */}
            <div className="px-4 pt-3.5 pb-3 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="h-9 w-9 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-primary dark:text-blue-300 flex items-center justify-center shrink-0" aria-hidden="true">
                    <Bell className="h-[18px] w-[18px]" />
                  </span>
                  <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white truncate">
                    {t('navigation.notifications')}
                  </h3>
                  {unreadCount > 0 && (
                    <span className="shrink-0 inline-flex items-center h-5 px-2 rounded-full bg-blue-50 dark:bg-blue-500/15 text-primary dark:text-blue-300 text-[11px] font-semibold whitespace-nowrap">
                      {t('notifUi.unreadCount', { n: unreadCount }, '{{n}} new')}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setShowDropdown(false)}
                  className="sm:hidden h-8 w-8 -mr-1.5 flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white transition-colors"
                  aria-label={t('notifUi.close', 'Close')}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {(unreadCount > 0 || notifications.length > 0) && (
                <div className="mt-2.5 flex items-center gap-2">
                  {unreadCount > 0 && (
                    <button
                      onClick={handleMarkAllAsRead}
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-blue-50 hover:bg-blue-100 dark:bg-blue-500/15 dark:hover:bg-blue-500/25 text-xs font-semibold text-primary dark:text-blue-300 whitespace-nowrap focus:outline-none transition-colors"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      {t('notifUi.markAllRead', 'Mark all read')}
                    </button>
                  )}
                  {notifications.length > 0 && (
                    <button
                      onClick={handleClearAll}
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap focus:outline-none transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {t('notifUi.clearAll', 'Clear all')}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* List */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <div className="py-10 flex items-center justify-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{t('common.loading')}</span>
                </div>
              ) : notifications.length === 0 ? (
                <div className="px-6 py-10 flex flex-col items-center text-center" aria-label={t('common.noData')}>
                  <div className="h-12 w-12 rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300 flex items-center justify-center">
                    <BellOff className="h-5 w-5" />
                  </div>
                  <p className="mt-3 text-[15px] font-semibold text-slate-900 dark:text-white">
                    {t('notifUi.emptyTitle', "You're all caught up")}
                  </p>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {t('notifUi.emptyBody', 'Reminders and updates will appear here.')}
                  </p>
                </div>
              ) : (
                notifications.map((n) => {
                  const chip = getTypeChip(n.type);
                  const ChipIcon = chip.Icon;
                  return (
                  <div
                    key={n._id}
                    className={`relative flex items-start gap-3 px-4 py-3 transition-colors ${!n.isRead ? 'bg-blue-50 dark:bg-blue-500/10' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'}`}
                  >
                    <span className={`relative mt-0.5 h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${chip.cls}`} aria-hidden="true">
                      <ChipIcon size={18} />
                      {!n.isRead && (
                        <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-primary border-2 border-white dark:border-slate-900" />
                      )}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm leading-snug text-slate-900 dark:text-white ${!n.isRead ? 'font-semibold' : 'font-medium'}`}>
                        {n.title}
                      </p>
                      <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300 leading-snug line-clamp-2">
                        {n.body}
                      </p>
                      <span className="mt-1 block text-xs text-slate-500">
                        {formatNotificationTime(n.createdAt)}
                      </span>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0 -mr-1.5">
                      {!n.isRead && (
                        <button
                          onClick={(e) => handleMarkAsRead(n._id, e)}
                          className="h-8 w-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-primary hover:bg-white dark:text-slate-500 dark:hover:text-blue-300 dark:hover:bg-slate-800 transition-colors"
                          title={t('markAsReadTitle')}
                          aria-label={t('markAsReadTitle')}
                        >
                          <Check className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        onClick={(e) => handleDelete(n._id, e)}
                        className="h-8 w-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-500 dark:hover:text-rose-400 dark:hover:bg-rose-500/10 transition-colors"
                        title={t('common.delete')}
                        aria-label={t('common.delete')}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  );
                })
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
