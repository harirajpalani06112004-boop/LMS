import React, { useState, useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import type { RootState } from '../../store';
import api from '../../services/api';
import { Bell, Check, CheckCheck, Loader2, X, Trash2, Inbox } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { formatDisplayDateTime } from '../../utils/dateTimeUtils';

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  is_read: boolean;
  type?: string;
  link?: string;
  created_at: string;
}

export interface NotificationCenterProps {
  customTrigger?: (unreadCount: number, toggleOpen: () => void, isOpen: boolean) => React.ReactNode;
  dropdownPlacement?: 'top-left' | 'top-right' | 'right' | 'bottom-right' | 'sidebar';
  isCollapsed?: boolean;
}

const playChimeSound = () => {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    const now = ctx.currentTime;
    osc.frequency.setValueAtTime(659.25, now); // E5
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.12); // A5
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.28);
    osc.start(now);
    osc.stop(now + 0.28);
  } catch {
    // Ignore audio autoplay restrictions
  }
};

const isLiveNotification = (n: NotificationItem): boolean => {
  const t = (n.type || '').toLowerCase();
  const text = `${n.title || ''} ${n.message || ''}`.toLowerCase();
  return (
    t === 'live' ||
    t === 'live_class' ||
    t === 'meet' ||
    t === 'mentoring' ||
    text.includes('live class') ||
    text.includes('live session') ||
    text.includes('meeting') ||
    text.includes('mentor session') ||
    text.includes('doubt clearing') ||
    text.includes('doubt session') ||
    text.includes('meet room')
  );
};

const getActiveModeIsLive = (userRole?: string): boolean => {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname;
  if (
    path.startsWith('/admin/live') ||
    path.startsWith('/staff/live') ||
    path.startsWith('/live') ||
    path.startsWith('/live-student') ||
    path.includes('/student/live') ||
    path.includes('/student/meetings')
  ) {
    return true;
  }
  if (
    path.startsWith('/admin/course') ||
    path.startsWith('/staff/course') ||
    path.startsWith('/student/courses') ||
    path.startsWith('/student/assignments') ||
    path.startsWith('/student/certificates')
  ) {
    return false;
  }
  const key = userRole === 'SUPER_ADMIN' ? 'super_adminLiveMode' : 'staffLiveMode';
  return localStorage.getItem(key) === 'true';
};

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  customTrigger,
  dropdownPlacement = 'top-right',
  isCollapsed = false,
}) => {
  const { accessToken, user } = useSelector((state: RootState) => state.auth);
  const isAdmin = user?.role === 'SUPER_ADMIN' || (user?.role as any) === 'ADMIN';

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [popupNotification, setPopupNotification] = useState<NotificationItem | null>(null);
  const [activeIsLive, setActiveIsLive] = useState<boolean>(() => getActiveModeIsLive(user?.role));

  const dropdownRef = useRef<HTMLDivElement>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isFetchingRef = useRef(false);
  const seenIdsRef = useRef<Set<number>>(new Set());
  const dismissedPopupIdsRef = useRef<Set<number>>(new Set());
  const isFirstLoadRef = useRef(true);

  // Synchronize active mode (Live vs Course) to isolate popups and lists
  useEffect(() => {
    const handleModeSync = () => {
      const currentLive = getActiveModeIsLive(user?.role);
      setActiveIsLive((prev) => {
        if (prev !== currentLive) {
          // If popup notification belongs to another mode, or is a live notification for Admin, dismiss it immediately
          setPopupNotification((curr) => {
            if (curr && isAdmin && isLiveNotification(curr)) {
              return null;
            }
            if (curr && isLiveNotification(curr) !== currentLive) {
              return null;
            }
            return curr;
          });
          return currentLive;
        }
        return prev;
      });
    };

    window.addEventListener('storage', handleModeSync);
    window.addEventListener('popstate', handleModeSync);
    const interval = setInterval(handleModeSync, 5000);
    return () => {
      window.removeEventListener('storage', handleModeSync);
      window.removeEventListener('popstate', handleModeSync);
      clearInterval(interval);
    };
  }, [user?.role, isAdmin]);

  const fetchNotifications = async (triggerSound: boolean = false) => {
    if (!accessToken || !user?.email) return;
    if (isFetchingRef.current) return;
    if (typeof document !== 'undefined' && document.hidden) return;

    isFetchingRef.current = true;
    try {
      const res = await api.get('notifications/');
      const rawList: NotificationItem[] = Array.isArray(res.data) ? res.data : [];

      // Live mode notifications and popups are strictly for STAFF and STUDENT only.
      // Admin should NEVER receive or see live mode notifications or live popups.
      const currentLive = getActiveModeIsLive(user?.role);
      const fetched = rawList.filter((n) => {
        const isLive = isLiveNotification(n);
        if (isAdmin) {
          // Exclude ALL live mode / meeting notifications for Admin
          return !isLive;
        }
        return currentLive ? isLive : !isLive;
      });

      if (isFirstLoadRef.current) {
        isFirstLoadRef.current = false;
        // On initial load: find unread notifications belonging strictly to the current mode
        const unreadList = fetched.filter((n) => !n.is_read && !dismissedPopupIdsRef.current.has(n.id));
        if (unreadList.length > 0) {
          const latestUnread = unreadList[0];
          // Admin NEVER gets live notification popups
          if (!isAdmin || !isLiveNotification(latestUnread)) {
            setPopupNotification(latestUnread);
          }
        }
        fetched.forEach((n) => seenIdsRef.current.add(n.id));
      } else {
        // While logged in: detect newly arriving unread notifications for the active mode
        const newUnread = fetched.filter((n) => !n.is_read && !seenIdsRef.current.has(n.id) && !dismissedPopupIdsRef.current.has(n.id));
        if (newUnread.length > 0) {
          newUnread.forEach((n) => seenIdsRef.current.add(n.id));
          const toPopup = newUnread[0];
          // Admin NEVER gets live notification popups
          if (!isAdmin || !isLiveNotification(toPopup)) {
            setPopupNotification(toPopup);
            if (triggerSound) {
              playChimeSound();
            }
          }
        }
      }

      setNotifications(fetched);
      setUnreadCount(fetched.filter((n) => !n.is_read).length);
    } catch {
      // Ignore transient network errors
    } finally {
      isFetchingRef.current = false;
    }
  };

  useEffect(() => {
    if (!accessToken || !user?.email) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      setNotifications([]);
      setUnreadCount(0);
      setPopupNotification(null);
      return;
    }

    // Initial fetch on mount / login
    fetchNotifications(false);

    // Poll notifications every 30 seconds when active tab to minimize server bandwidth
    intervalRef.current = setInterval(() => {
      fetchNotifications(true);
    }, 30000);

    // Cross-tab real-time event channel
    let bc: BroadcastChannel | null = null;
    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        bc = new BroadcastChannel('lms_realtime_events');
        bc.onmessage = (event) => {
          if (event.data?.type === 'REFRESH_NOTIFICATIONS') {
            fetchNotifications(true);
          }
        };
      }
    } catch {
      // safe fallback
    }

    const handleOutsideClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);

    const handleToggleEvent = () => {
      setIsOpen((prev) => !prev);
    };
    window.addEventListener('toggle-notifications', handleToggleEvent);

    // Refresh immediately when tab gains focus or becomes visible
    const handleFocus = () => fetchNotifications(false);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleFocus);

    const handleLogout = () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      setNotifications([]);
      setUnreadCount(0);
      setPopupNotification(null);
    };
    window.addEventListener('auth-logout', handleLogout);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      bc?.close();
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('toggle-notifications', handleToggleEvent);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleFocus);
      window.removeEventListener('auth-logout', handleLogout);
    };
  }, [accessToken, user?.email]);

  const handleMarkAllRead = async () => {
    try {
      setLoading(true);
      await api.post('notifications/mark-all-read/');
      toast.success('All notifications marked as read.');
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
      if (popupNotification) {
        setPopupNotification(null);
      }
    } catch {
      toast.error('Failed to mark all read.');
    } finally {
      setLoading(false);
    }
  };

  const handleMarkRead = async (id: number) => {
    try {
      await api.post(`notifications/${id}/mark-read/`);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
      setUnreadCount((prev) => Math.max(0, prev - 1));
      if (popupNotification?.id === id) {
        setPopupNotification(null);
      }
    } catch {
      // Quiet fail on network blip
    }
  };

  const handleDismiss = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    dismissedPopupIdsRef.current.add(id);
    seenIdsRef.current.add(id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    setUnreadCount((prev) => {
      const wasDismissedUnread = notifications.find((n) => n.id === id && !n.is_read);
      return wasDismissedUnread ? Math.max(0, prev - 1) : prev;
    });
    if (popupNotification?.id === id) {
      setPopupNotification(null);
    }
    try {
      await api.delete(`notifications/${id}/`);
    } catch {
      // Quiet fail on network blip
    }
  };

  const handleClearAll = async () => {
    notifications.forEach((n) => {
      dismissedPopupIdsRef.current.add(n.id);
      seenIdsRef.current.add(n.id);
    });
    setNotifications([]);
    setUnreadCount(0);
    setPopupNotification(null);
    try {
      await api.delete('notifications/clear-all/');
      toast.success('All notifications cleared.');
    } catch {
      fetchNotifications(false);
    }
  };

  const handleClosePopup = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (popupNotification) {
      dismissedPopupIdsRef.current.add(popupNotification.id);
      seenIdsRef.current.add(popupNotification.id);
    }
    setPopupNotification(null);
  };

  const handlePopupMarkRead = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (popupNotification) {
      await handleMarkRead(popupNotification.id);
      setPopupNotification(null);
    }
  };

  const handlePopupOpenFull = () => {
    setIsOpen(true);
    setPopupNotification(null);
  };

  return (
    <>
      {/* ── TOP-RIGHT LIVE NOTIFICATION POPUP (Plain, Clean & Neat) ── */}
      <AnimatePresence>
        {popupNotification && (!isAdmin || !isLiveNotification(popupNotification)) && (
          <motion.div
            initial={{ opacity: 0, x: 28, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 24, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 380, damping: 26 }}
            className="fixed top-5 right-5 z-[999999] max-w-[360px] w-[calc(100vw-32px)] sm:w-[360px]"
          >
            <div className="bg-white dark:bg-[#181a20] text-slate-800 dark:text-slate-100 rounded-2xl p-4 shadow-[0_16px_40px_rgba(0,0,0,0.14)] border border-slate-200/90 dark:border-slate-800 backdrop-blur-xl select-none ring-1 ring-black/5 dark:ring-white/5">
              {/* Header */}
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800/80">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-bold tracking-wide uppercase">
                    <Bell size={10} className="text-slate-500" />
                    Notification
                  </span>
                </div>
                <button
                  onClick={handleClosePopup}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Close popup (X)"
                >
                  <X size={14} />
                </button>
              </div>

              {/* Body */}
              <div
                onClick={handlePopupOpenFull}
                className="pt-2.5 cursor-pointer group"
                title="Click to view all notifications"
              >
                <h5 className="font-bold text-xs sm:text-[13px] text-slate-900 dark:text-white leading-snug line-clamp-1 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors">
                  {popupNotification.title || 'Notification'}
                </h5>
                <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2 mt-1 font-normal">
                  {popupNotification.message}
                </p>
                <span className="text-[9px] text-slate-400 dark:text-slate-500 block pt-1.5 font-medium">
                  {formatDisplayDateTime(popupNotification.created_at)}
                </span>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-2.5 mt-2.5 border-t border-slate-100 dark:border-slate-800/80">
                <button
                  onClick={handlePopupMarkRead}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold transition-all flex items-center gap-1 cursor-pointer"
                >
                  <Check size={12} />
                  <span>Mark read</span>
                </button>
                <button
                  onClick={handlePopupOpenFull}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 text-[11px] font-bold transition-all cursor-pointer shadow-xs"
                >
                  View details
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── NOTIFICATION BUTTON & DROPDOWN FLYOUT ── */}
      <div className="relative text-xs z-[9999]" ref={dropdownRef}>
        {/* Trigger Button */}
        {customTrigger ? (
          customTrigger(unreadCount, () => setIsOpen(!isOpen), isOpen)
        ) : (
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="relative h-9 w-9 flex items-center justify-center bg-white/80 hover:bg-white border border-stone-200 rounded-xl transition-all text-stone-700 hover:text-stone-900 cursor-pointer shadow-xs"
            title="Notifications"
          >
            <Bell size={16} />
            {unreadCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[17px] h-4.5 px-1 bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[9px] font-bold rounded-full flex items-center justify-center shadow-xs">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>
        )}

        {/* In-Place Dropdown / Flyout Menu (Plain, Clean & Crisp) */}
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: dropdownPlacement === 'sidebar' ? 6 : -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.16 }}
              className={`
                absolute z-[10000] w-80 sm:w-92 bg-white dark:bg-[#181a20] text-slate-800 dark:text-slate-100 rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.18)] border border-slate-200 dark:border-slate-800 py-3 space-y-2 select-none ring-1 ring-black/5 dark:ring-white/5
                ${dropdownPlacement === 'sidebar' 
                  ? 'left-full bottom-0 ml-3' 
                  : 'right-0 mt-2'}
              `}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-4 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <h4 className="font-bold text-[13px] text-slate-900 dark:text-white">Notifications</h4>
                  {unreadCount > 0 && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {unreadCount}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {unreadCount > 0 && (
                    <button
                      onClick={handleMarkAllRead}
                      disabled={loading}
                      className="text-[11px] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:underline flex items-center gap-1 font-semibold cursor-pointer"
                    >
                      {loading ? <Loader2 className="animate-spin" size={11} /> : <CheckCheck size={12} />}
                      <span>Mark all read</span>
                    </button>
                  )}
                  {notifications.length > 0 && (
                    <button
                      onClick={handleClearAll}
                      className="text-[11px] text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:underline flex items-center gap-1 font-medium cursor-pointer"
                      title="Clear all notifications"
                    >
                      <Trash2 size={11} />
                      <span>Clear</span>
                    </button>
                  )}
                  <button
                    onClick={() => setIsOpen(false)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer ml-1"
                    title="Close notifications"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>

              {/* Notifications List (Plain & Neat - No Green) */}
              <div className="max-h-[340px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80 px-2 space-y-0.5">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => !n.is_read && handleMarkRead(n.id)}
                    className={`p-3 rounded-xl transition-all text-[11px] flex gap-2.5 justify-between items-start cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                      n.is_read 
                        ? 'opacity-65' 
                        : 'bg-slate-50/70 dark:bg-slate-800/30'
                    }`}
                  >
                    <div className="space-y-0.5 min-w-0 flex-1">
                      <h5 className={`leading-snug line-clamp-1 text-xs ${
                        n.is_read 
                          ? 'font-medium text-slate-700 dark:text-slate-300' 
                          : 'font-bold text-slate-900 dark:text-white'
                      }`}>
                        {n.title}
                      </h5>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2 font-normal pt-0.5">
                        {n.message}
                      </p>
                      <span className="text-[9px] text-slate-400 dark:text-slate-500 block pt-1 font-medium">
                        {formatDisplayDateTime(n.created_at)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 pt-0.5">
                      {!n.is_read && (
                        <button
                          onClick={(e) => { e.stopPropagation(); handleMarkRead(n.id); }}
                          className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-700/50 rounded-lg transition-colors cursor-pointer"
                          title="Mark as Read"
                        >
                          <Check size={13} strokeWidth={2} />
                        </button>
                      )}
                      <button
                        onClick={(e) => handleDismiss(n.id, e)}
                        className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition-colors cursor-pointer"
                        title="Dismiss"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  </div>
                ))}

                {notifications.length === 0 && (
                  <div className="py-9 px-4 text-center space-y-1 text-slate-500 dark:text-slate-400">
                    <Inbox size={22} className="mx-auto opacity-40 text-slate-400" />
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">No notifications on record</p>
                    <p className="text-[10px] opacity-75">You are all caught up with your updates.</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
};

export default NotificationCenter;