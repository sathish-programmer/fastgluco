import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { Bell, Check, CheckCheck, Loader2, Trash2, X, CreditCard, Package, CalendarClock, Activity, BellRing } from 'lucide-react';
import { useVisiblePolling } from '../hooks/useVisiblePolling';
import { apiFetch } from '../utils/apiFetch';

const LOCALE_MAP: Record<string, string> = {
  en: 'en-US',
  ta: 'ta-IN',
  te: 'te-IN',
  kn: 'kn-IN',
  hi: 'hi-IN'
};

/** Pick an icon and tint from the notification's type/title so each kind is easy to spot. */
const notificationKind = (n: any): { icon: React.ElementType; tile: string } => {
  const text = `${n?.type || ''} ${n?.title || ''}`.toLowerCase();
  if (/payment|paid|refund|invoice|subscription|premium/.test(text)) return { icon: CreditCard, tile: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400' };
  if (/order|ship|deliver|dispatch|courier|track/.test(text)) return { icon: Package, tile: 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400' };
  if (/appoint|consult|doctor|video|expert|booking|lab/.test(text)) return { icon: CalendarClock, tile: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400' };
  if (/glucose|spike|sugar|cgm|reading|health|habit|fasting/.test(text)) return { icon: Activity, tile: 'bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400' };
  return { icon: Bell, tile: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' };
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
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [confirmClear, setConfirmClear] = useState(false);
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

  // Let other parts of the app open the panel (e.g. What's New "Try it")
  useEffect(() => {
    const open = () => {
      fetchNotificationsRef.current?.();
      setFilter('all');
      setConfirmClear(false);
      setShowDropdown(true);
    };
    window.addEventListener('open_notifications', open);
    return () => window.removeEventListener('open_notifications', open);
  }, []);

  // Close on Escape; lock page scroll while the panel is open
  useEffect(() => {
    if (!showDropdown) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setShowDropdown(false); };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [showDropdown]);

  const fetchNotificationsRef = useRef<(() => Promise<void>) | null>(null);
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

  fetchNotificationsRef.current = fetchNotifications;

  const handleToggleDropdown = () => {
    if (!showDropdown) {
      fetchNotifications();
      setFilter('all');
      setConfirmClear(false);
    }
    setShowDropdown(!showDropdown);
  };

  const handleMarkAsRead = async (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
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
        setConfirmClear(false);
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
        className="h-8 w-8 flex items-center justify-center text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer relative focus:outline-none shrink-0 active:scale-95"
        title={t('navigation.notifications')}
        aria-label={t('navigation.notifications')}
      >
        <Bell className="h-5 w-5" strokeWidth={1.8} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1.5 bg-rose-500 text-white font-black text-[9px] leading-none h-4 min-w-4 px-1 rounded-full flex items-center justify-center border-2 border-white dark:border-slate-900 shadow-xs">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {showDropdown && createPortal(
        <div className="fixed inset-0 z-[1000] flex items-end sm:items-start sm:justify-end" role="dialog" aria-modal="true" aria-label={t('navigation.notifications')}>
          <button type="button" aria-label={t('common.close', 'Close')} className="absolute inset-0 bg-slate-900/40 dark:bg-black/60 cursor-default" onClick={() => setShowDropdown(false)} />
          <div className="relative w-full sm:w-[400px] sm:mt-[calc(env(safe-area-inset-top)+64px)] sm:mr-4 bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-100 dark:border-slate-800 flex flex-col max-h-[85vh] sm:max-h-[75vh] overflow-hidden animate-toast-in sm:animate-none">
            <div className="sm:hidden mx-auto mt-2 h-1 w-10 rounded-full bg-slate-200 dark:bg-slate-700" />
            {/* Header */}
            <div className="flex items-start justify-between gap-3 px-5 pt-3 pb-2">
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">{t('navigation.notifications')}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {unreadCount > 0
                    ? t('notifUi.unreadCount', { n: unreadCount }, '{{n}} new')
                    : t('notifUi.allCaughtUp', "You're all caught up")}
                </p>
              </div>
              <button type="button" onClick={() => setShowDropdown(false)} aria-label={t('common.close', 'Close')} className="h-9 w-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0 cursor-pointer active:scale-95">
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Tabs + mark all read */}
            <div className="flex items-center gap-2 px-5 pb-3 border-b border-slate-100 dark:border-slate-800">
              {(['all', 'unread'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`h-8 px-3.5 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${filter === f ? 'bg-primary border-primary text-white' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'}`}
                >
                  {f === 'all' ? t('notifUi.all', 'All') : t('notifUi.unread', 'Unread')}
                  {f === 'unread' && unreadCount > 0 && <span className={`ml-1.5 ${filter === f ? 'text-white/80' : 'text-primary dark:text-blue-300'}`}>{unreadCount}</span>}
                </button>
              ))}
              {unreadCount > 0 && (
                <button type="button" onClick={handleMarkAllAsRead} className="ml-auto h-8 px-2 rounded-lg text-xs font-semibold text-primary dark:text-blue-300 flex items-center gap-1 cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-500/10">
                  <CheckCheck className="h-4 w-4" />
                  {t('notifUi.markAllRead', 'Mark all read')}
                </button>
              )}
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto overscroll-contain">
              {(() => {
                if (loading && notifications.length === 0) {
                  return (
                    <div className="py-12 flex items-center justify-center text-slate-400 dark:text-slate-500 text-sm">
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      <span>{t('common.loading')}</span>
                    </div>
                  );
                }
                const list = filter === 'unread' ? notifications.filter((n) => !n.isRead) : notifications;
                if (list.length === 0) {
                  return (
                    <div className="py-14 px-6 text-center">
                      <div className="mx-auto h-14 w-14 rounded-2xl bg-blue-50 dark:bg-blue-500/10 text-primary dark:text-blue-300 flex items-center justify-center mb-3">
                        <BellRing className="h-7 w-7" />
                      </div>
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {filter === 'unread' ? t('notifUi.noUnread', 'No unread notifications') : t('notifUi.emptyTitle', 'No notifications yet')}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{t('notifUi.emptyBody', 'Order, appointment and health updates will show up here.')}</p>
                    </div>
                  );
                }
                const todayStr = new Date().toDateString();
                const groups: { label: string; items: any[] }[] = [
                  { label: t('dashboard.today', 'Today'), items: list.filter((n) => n.createdAt && new Date(n.createdAt).toDateString() === todayStr) },
                  { label: t('notifUi.earlier', 'Earlier'), items: list.filter((n) => !n.createdAt || new Date(n.createdAt).toDateString() !== todayStr) },
                ];
                return groups.filter((g) => g.items.length > 0).map((g) => (
                  <div key={g.label}>
                    <p className="px-5 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">{g.label}</p>
                    {g.items.map((n) => {
                      const kind = notificationKind(n);
                      const KindIcon = kind.icon;
                      return (
                        <div
                          key={n._id}
                          role="button"
                          tabIndex={0}
                          onClick={() => { if (!n.isRead) handleMarkAsRead(n._id); }}
                          onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !n.isRead) handleMarkAsRead(n._id); }}
                          className={`flex items-start gap-3 px-5 py-3 transition-colors cursor-pointer ${!n.isRead ? 'bg-blue-50/60 dark:bg-blue-500/[0.07]' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'}`}
                        >
                          <span className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${kind.tile}`}>
                            <KindIcon className="h-5 w-5" />
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start gap-2">
                              <p className={`flex-1 min-w-0 text-[13px] leading-snug ${!n.isRead ? 'font-bold text-slate-900 dark:text-white' : 'font-semibold text-slate-700 dark:text-slate-200'}`}>{n.title}</p>
                              {!n.isRead && <span className="mt-1.5 h-2 w-2 rounded-full bg-primary shrink-0" aria-label={t('notifUi.unread', 'Unread')} />}
                            </div>
                            {n.body && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed break-words">{n.body}</p>}
                            <div className="flex items-center justify-between mt-1.5">
                              <span className="text-[11px] text-slate-400 dark:text-slate-500">{formatNotificationTime(n.createdAt)}</span>
                              <div className="flex items-center gap-0.5 -mr-2">
                                {!n.isRead && (
                                  <button type="button" onClick={(e) => handleMarkAsRead(n._id, e)} className="h-8 w-8 rounded-full flex items-center justify-center text-slate-400 hover:text-primary hover:bg-blue-50 dark:hover:bg-blue-500/10 cursor-pointer" title={t('notifUi.markRead', 'Mark as read')} aria-label={t('notifUi.markRead', 'Mark as read')}>
                                    <Check className="h-4 w-4" />
                                  </button>
                                )}
                                <button type="button" onClick={(e) => handleDelete(n._id, e)} className="h-8 w-8 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer" title={t('common.delete')} aria-label={t('common.delete')}>
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ));
              })()}
            </div>

            {/* Footer: clear all (with confirm) */}
            {notifications.length > 0 && (
              <div className="px-5 pt-2.5 pb-[calc(env(safe-area-inset-bottom)+12px)] sm:pb-3 border-t border-slate-100 dark:border-slate-800">
                {confirmClear ? (
                  <div className="flex items-center gap-2">
                    <span className="flex-1 text-xs text-slate-600 dark:text-slate-300">{t('notifUi.clearConfirm', 'Delete all notifications?')}</span>
                    <button type="button" onClick={() => setConfirmClear(false)} className="h-9 px-3 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 cursor-pointer">{t('common.cancel', 'Cancel')}</button>
                    <button type="button" onClick={handleClearAll} className="h-9 px-3 rounded-xl text-xs font-semibold text-white bg-rose-600 cursor-pointer">{t('notifUi.clearAll', 'Clear all')}</button>
                  </div>
                ) : (
                  <button type="button" onClick={() => setConfirmClear(true)} className="w-full h-9 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center justify-center gap-1.5 cursor-pointer hover:bg-rose-50 dark:hover:bg-rose-500/10">
                    <Trash2 className="h-4 w-4" />
                    {t('notifUi.clearAll', 'Clear all')}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
