import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { Bell, Check, Loader2, Trash2 } from 'lucide-react';
import { useVisiblePolling } from '../hooks/useVisiblePolling';
import { apiFetch } from '../utils/apiFetch';

const LOCALE_MAP: Record<string, string> = {
  en: 'en-US',
  ta: 'ta-IN',
  te: 'te-IN',
  kn: 'kn-IN',
  hi: 'hi-IN'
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
    <div className="relative shrink-0" ref={dropdownRef}>
      <button
        onClick={handleToggleDropdown}
        className="h-8.5 w-8.5 sm:h-9 sm:w-9 flex items-center justify-center text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white rounded-full bg-slate-100/80 hover:bg-slate-200/80 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 border border-slate-200/60 dark:border-slate-750 transition-all cursor-pointer relative focus:outline-none shrink-0 active:scale-95 shadow-2xs"
        title={t('navigation.notifications')}
        aria-label={t('navigation.notifications')}
      >
        <Bell className="h-4.5 w-4.5 sm:h-5 sm:w-5 stroke-[2.2]" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-rose-500 text-white font-black text-[7.5px] h-3.5 min-w-3.5 px-0.5 rounded-full flex items-center justify-center border-2 border-white dark:border-slate-900 shadow-xs animate-pulse">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {showDropdown && (
        <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-xl z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-950/50">
            <span className="text-xs font-black text-slate-800 dark:text-slate-200">{t('navigation.notifications')}</span>
            <div className="flex items-center space-x-2">
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllAsRead}
                  className="text-[10px] font-bold text-primary dark:text-indigo-400 hover:underline focus:outline-none"
                >
                  {t('common.save')}
                </button>
              )}
              {notifications.length > 0 && (
                <>
                  {unreadCount > 0 && <span className="text-slate-300 dark:text-slate-700 text-[10px]">|</span>}
                  <button
                    onClick={handleClearAll}
                    className="text-[10px] font-bold text-rose-600 dark:text-rose-400 hover:underline focus:outline-none"
                  >
                    {t('common.delete')}
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-50 dark:divide-slate-800/50">
            {loading ? (
              <div className="p-4 flex items-center justify-center text-slate-400 dark:text-slate-500 text-xs">
                <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                <span>{t('common.loading')}</span>
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-6 text-center text-slate-400 dark:text-slate-500 text-xs">
                {t('common.noData')}
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n._id}
                  className={`p-3.5 hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors text-xs relative group ${!n.isRead ? 'bg-blue-50/30 dark:bg-indigo-950/10' : ''}`}
                >
                  <div className="flex justify-between items-start space-x-2">
                    <div className="pr-4 flex-1">
                      <p className={`font-bold text-slate-800 dark:text-slate-200 ${!n.isRead ? 'text-primary dark:text-indigo-450' : ''}`}>
                        {n.title}
                      </p>
                      <p className="text-slate-500 dark:text-slate-400 mt-0.5 font-medium leading-relaxed">
                        {n.body}
                      </p>
                      <span className="text-[9px] text-slate-400 dark:text-slate-500 block mt-1.5">
                        {formatNotificationTime(n.createdAt)}
                      </span>
                    </div>
                    <div className="flex items-center space-x-1 shrink-0">
                      {!n.isRead && (
                        <button
                          onClick={(e) => handleMarkAsRead(n._id, e)}
                          className="p-1 hover:bg-slate-200/60 dark:hover:bg-slate-850 rounded-full text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-350 transition-all"
                          title={t('markAsReadTitle')}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        onClick={(e) => handleDelete(n._id, e)}
                        className="p-1 hover:bg-rose-100 dark:hover:bg-rose-950/30 rounded-full text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-450 transition-all"
                        title={t('common.delete')}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
