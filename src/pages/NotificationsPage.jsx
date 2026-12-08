import React, { useState, useEffect, useMemo } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import { notificationAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

const getNotificationMeta = (n) => {
  const typeStr = (n.type || '').toUpperCase();
  const titleLower = (n.title || '').toLowerCase();
  const msgLower = (n.message || '').toLowerCase();

  if (typeStr === 'LEAVE' || titleLower.includes('leave') || msgLower.includes('leave')) {
    return {
      label: 'Leave Update',
      icon: 'event_available',
      badgeClass: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
      iconClass: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40',
      link: '/leaves',
      actionLabel: 'View Leave Details'
    };
  }
  if (typeStr === 'ATTENDANCE' || titleLower.includes('attendance') || msgLower.includes('attendance') || titleLower.includes('punch') || titleLower.includes('check-in')) {
    return {
      label: 'Attendance',
      icon: 'schedule',
      badgeClass: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800',
      iconClass: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40',
      link: '/attendance',
      actionLabel: 'View Attendance'
    };
  }
  if (typeStr === 'TASK' || titleLower.includes('task') || msgLower.includes('task') || titleLower.includes('sprint') || titleLower.includes('project')) {
    return {
      label: 'Project Task',
      icon: 'task_alt',
      badgeClass: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800',
      iconClass: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40',
      link: '/tasks',
      actionLabel: 'View My Tasks'
    };
  }
  if (typeStr === 'ANNOUNCEMENT' || titleLower.includes('announcement') || msgLower.includes('announcement') || titleLower.includes('holiday') || titleLower.includes('event')) {
    return {
      label: 'Announcement',
      icon: 'campaign',
      badgeClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
      iconClass: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40',
      link: '/calendar',
      actionLabel: 'View Calendar'
    };
  }
  if (typeStr === 'SUCCESS' || titleLower.includes('welcome') || msgLower.includes('welcome') || titleLower.includes('registered')) {
    return {
      label: 'Onboarding / Welcome',
      icon: 'celebration',
      badgeClass: 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 border-teal-200 dark:border-teal-800',
      iconClass: 'text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/40',
      link: '/employee',
      actionLabel: 'Go to Dashboard'
    };
  }
  if (typeStr === 'ALERT' || typeStr === 'WARNING' || titleLower.includes('alert') || titleLower.includes('warning')) {
    return {
      label: 'System Alert',
      icon: 'warning',
      badgeClass: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800',
      iconClass: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40',
      link: null,
      actionLabel: null
    };
  }
  return {
    label: 'Notification',
    icon: 'notifications',
    badgeClass: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    iconClass: 'text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800',
    link: null,
    actionLabel: null
  };
};

const NotificationsPage = () => {
  const { user, showToast } = useAuth();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('All'); // 'All' | 'Unread' | 'Read'
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNotification, setSelectedNotification] = useState(null);
  const [markingId, setMarkingId] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const res = await notificationAPI.getAll();
      if (res.data?.success) {
        setNotifications(res.data.notifications || []);
      }
    } catch (err) {
      console.error('Failed to load notifications:', err);
      showToast(err.response?.data?.message || err.message || 'Failed to load notifications.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, [user]);

  const handleMarkRead = async (id, e) => {
    if (e) e.stopPropagation();
    setMarkingId(id);
    try {
      const res = await notificationAPI.markRead(id);
      if (res.data?.success) {
        setNotifications(prev => prev.map(n => n._id === id ? { ...n, isRead: true } : n));
        if (selectedNotification && selectedNotification._id === id) {
          setSelectedNotification(prev => ({ ...prev, isRead: true }));
        }
        showToast('Notification marked as read.', 'success');
      } else {
        throw new Error(res.data?.message || 'Failed to mark notification as read.');
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message || 'Error marking notification as read.', 'error');
    } finally {
      setMarkingId(null);
    }
  };

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      const res = await notificationAPI.markAllRead();
      if (res.data?.success) {
        setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
        showToast('All notifications marked as read.', 'success');
      } else {
        throw new Error(res.data?.message || 'Failed to mark all as read.');
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message || 'Error marking all as read.', 'error');
    } finally {
      setMarkingAll(false);
    }
  };

  const handleOpenDetails = async (n) => {
    setSelectedNotification(n);
    if (!n.isRead) {
      try {
        const res = await notificationAPI.markRead(n._id);
        if (res.data?.success) {
          setNotifications(prev => prev.map(item => item._id === n._id ? { ...item, isRead: true } : item));
          setSelectedNotification({ ...n, isRead: true });
        }
      } catch (err) {
        // silent mark as read fail on click
      }
    }
  };

  const unreadCount = useMemo(() => notifications.filter(n => !n.isRead).length, [notifications]);
  const readCount = useMemo(() => notifications.filter(n => n.isRead).length, [notifications]);

  const filtered = useMemo(() => {
    return notifications.filter(n => {
      if (filter === 'Unread' && n.isRead) return false;
      if (filter === 'Read' && !n.isRead) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const titleMatch = n.title?.toLowerCase().includes(q);
        const msgMatch = n.message?.toLowerCase().includes(q);
        const typeMatch = n.type?.toLowerCase().includes(q);
        if (!titleMatch && !msgMatch && !typeMatch) return false;
      }

      return true;
    });
  }, [notifications, filter, searchQuery]);

  const isEmployee = (user?.role || '').toUpperCase().includes('EMPLOYEE');
  const breadcrumb = isEmployee ? 'Employee Portal / Notifications' : 'AI Samrat / Notifications';

  return (
    <div className="flex min-h-screen lg:h-screen bg-slate-50 dark:bg-slate-950 font-sans lg:overflow-hidden">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-hidden">
        <Navbar
          breadcrumb={breadcrumb}
          onToggleMobileMenu={() => setMobileOpen(prev => !prev)}
        />

        <main className="p-4 sm:p-6 lg:p-8 flex flex-col gap-6 max-w-5xl w-full mx-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-4">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Notifications Center
                </h1>
                {unreadCount > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-600 text-white shadow-xs">
                    {unreadCount} unread
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Stay updated with leave status changes, attendance alerts, task assignments, and organizational announcements.
              </p>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  disabled={markingAll}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition shadow-2xs disabled:opacity-50"
                  title="Mark all notifications as read"
                >
                  <span className={`material-symbols-outlined text-[16px] ${markingAll ? 'animate-spin' : ''}`}>
                    {markingAll ? 'refresh' : 'done_all'}
                  </span>
                  <span>Mark All as Read</span>
                </button>
              )}

              <button
                onClick={fetchNotifications}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition shadow-2xs disabled:opacity-50"
                title="Refresh notifications"
              >
                <span className={`material-symbols-outlined text-[16px] ${loading ? 'animate-spin' : ''}`}>
                  refresh
                </span>
                <span className="hidden sm:inline">Refresh</span>
              </button>
            </div>
          </div>

          {/* Filter Tabs & Search Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              {[
                { id: 'All', label: 'All Notifications', count: notifications.length },
                { id: 'Unread', label: 'Unread', count: unreadCount },
                { id: 'Read', label: 'Read', count: readCount }
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setFilter(tab.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                    filter === tab.id
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                    filter === tab.id
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}>
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>

            {/* Search Input */}
            <div className="relative w-full sm:w-64">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[17px] text-slate-400 pointer-events-none">
                search
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notifications..."
                className="w-full h-9 pl-9 pr-8 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <span className="material-symbols-outlined text-[16px]">close</span>
                </button>
              )}
            </div>
          </div>

          {/* Notifications List */}
          {loading ? (
            <div className="p-12 text-center text-xs text-slate-400 flex flex-col items-center justify-center gap-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm">
              <span className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></span>
              <span>Loading notifications...</span>
            </div>
          ) : notifications.length === 0 ? (
            /* Proper Empty State: No notifications at all */
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-12 text-center shadow-sm flex flex-col items-center justify-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center">
                <span className="material-symbols-outlined text-[32px]">notifications_none</span>
              </div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white">
                No Notifications Found
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                You currently have no notifications. Updates on your leave requests, attendance, task assignments, and company announcements will appear here.
              </p>
            </div>
          ) : filtered.length === 0 ? (
            /* Filter Match Empty State */
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-8 text-center shadow-sm flex flex-col items-center justify-center gap-2">
              <span className="material-symbols-outlined text-[28px] text-slate-400">filter_list_off</span>
              <h4 className="font-semibold text-sm text-slate-800 dark:text-slate-200">
                No matching notifications
              </h4>
              <p className="text-xs text-slate-400">
                {filter === 'Unread' ? 'You have no unread notifications.' : filter === 'Read' ? 'You have no read notifications.' : 'No notifications match your search term.'}
              </p>
              <button
                onClick={() => { setFilter('All'); setSearchQuery(''); }}
                className="mt-2 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 transition"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-sm divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
              {filtered.map((n) => {
                const meta = getNotificationMeta(n);
                return (
                  <div
                    key={n._id}
                    onClick={() => handleOpenDetails(n)}
                    className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/50 ${
                      !n.isRead ? 'bg-blue-50/40 dark:bg-blue-950/25' : ''
                    }`}
                  >
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      {/* Icon Avatar */}
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border border-slate-200/60 dark:border-slate-700/60 ${meta.iconClass}`}>
                        <span className="material-symbols-outlined text-[19px]">{meta.icon}</span>
                      </div>

                      <div className="min-w-0 flex-1">
                        {/* Badges Row */}
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.2 rounded-md text-[10px] font-semibold border ${meta.badgeClass}`}>
                            <span>{meta.label}</span>
                          </span>

                          <span className={`px-2 py-0.2 rounded-md text-[10px] font-bold border ${
                            !n.isRead
                              ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                          }`}>
                            {!n.isRead ? 'Unread' : 'Read'}
                          </span>

                          <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500">
                            {new Date(n.createdAt).toLocaleDateString([], {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </span>
                        </div>

                        {/* Title */}
                        <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white leading-snug">
                          {n.title}
                        </h4>

                        {/* Message Preview */}
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">
                          {n.message}
                        </p>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => handleOpenDetails(n)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold transition"
                      >
                        View Details
                      </button>

                      {!n.isRead && (
                        <button
                          onClick={(e) => handleMarkRead(n._id, e)}
                          disabled={markingId === n._id}
                          title="Mark as read"
                          className="px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-600 dark:text-blue-400 text-[11px] font-semibold transition flex items-center gap-1"
                        >
                          <span className="material-symbols-outlined text-[15px]">done</span>
                          <span>Mark Read</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      </div>

      {/* View Notification Details Modal */}
      {selectedNotification && (() => {
        const meta = getNotificationMeta(selectedNotification);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl flex flex-col gap-4">
              {/* Modal Header */}
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${meta.badgeClass}`}>
                    <span className="material-symbols-outlined text-[14px]">{meta.icon}</span>
                    <span>{meta.label}</span>
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                    selectedNotification.isRead
                      ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                      : 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                  }`}>
                    {selectedNotification.isRead ? 'Read' : 'Unread'}
                  </span>
                </div>
                <button
                  onClick={() => setSelectedNotification(null)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
                >
                  <span className="material-symbols-outlined text-[20px]">close</span>
                </button>
              </div>

              {/* Title & Timestamp */}
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                  {selectedNotification.title}
                </h3>
                <span className="text-[11px] font-mono text-slate-400 mt-1 block">
                  {new Date(selectedNotification.createdAt).toLocaleString([], {
                    weekday: 'short',
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </span>
              </div>

              {/* Full Message Body */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                {selectedNotification.message}
              </div>

              {/* Modal Footer */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                {meta.link && (
                  <button
                    onClick={() => {
                      const target = meta.link;
                      setSelectedNotification(null);
                      navigate(target);
                    }}
                    className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition shadow-sm inline-flex items-center gap-1.5"
                  >
                    <span>{meta.actionLabel || 'Go to Page'}</span>
                    <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
                  </button>
                )}
                <button
                  onClick={() => setSelectedNotification(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

export default NotificationsPage;
