import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { notificationAPI } from '../services/api';
import Avatar from './Avatar';
import { getRoleDisplayLabel } from '../utils/roleRouting';

const Navbar = ({ breadcrumb, onToggleMobileMenu, className = '' }) => {
  const { user, logout, darkMode, toggleDarkMode } = useAuth();
  const navigate = useNavigate();
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifMenuOpen, setNotifMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const notifRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    loadNotifications();
  }, []);

  // Proper Click Outside & Escape Key Listener
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (notifMenuOpen && notifRef.current && !notifRef.current.contains(event.target)) {
        setNotifMenuOpen(false);
      }
      if (profileMenuOpen && profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileMenuOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setNotifMenuOpen(false);
        setProfileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [notifMenuOpen, profileMenuOpen]);

  const loadNotifications = async () => {
    try {
      const res = await notificationAPI.getAll();
      if (res.data?.success) {
        setNotifications(res.data.notifications || []);
        setUnreadCount(res.data.unreadCount || 0);
      }
    } catch (e) {
      // Graceful fallback
    }
  };

  const handleMarkRead = async (id) => {
    try {
      await notificationAPI.markRead(id);
      setNotifications(prev => prev.map(n => n._id === id ? { ...n, isRead: true } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (e) {}
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationAPI.markAllRead();
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (e) {}
  };

  const handleNotificationClick = async (n) => {
    await handleMarkRead(n._id);
    setNotifMenuOpen(false);
    if (n.link) {
      navigate(n.link);
    } else if (n.type === 'LEAVE' || n.title?.toLowerCase().includes('leave')) {
      navigate('/leaves');
    } else if (n.type === 'EMPLOYEE' || n.title?.toLowerCase().includes('employee') || n.title?.toLowerCase().includes('welcome')) {
      navigate('/employees');
    } else {
      navigate('/notifications');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const displayRole = getRoleDisplayLabel(user?.role);

  return (
    <>
      <header className={`sticky top-0 z-40 shrink-0 bg-white/95 dark:bg-[#0A1128]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-8 py-3 transition-colors shadow-2xs ${className}`}>
        <div className="flex items-center justify-between gap-4">
          {/* Left: Mobile hamburger + Page Breadcrumb */}
          <div className="flex items-center gap-3">
            <button
              onClick={onToggleMobileMenu}
              type="button"
              className="md:hidden p-1.5 -ml-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <span className="material-symbols-outlined text-[20px]">menu</span>
            </button>
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {breadcrumb || user?.companyName || user?.company || 'Enterprise HRMS'}
            </span>
          </div>

          {/* Right: Dark Mode Pill, Notifications, Profile */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Theme Toggle Pill Button */}
            <button
              onClick={toggleDarkMode}
              type="button"
              aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-pressed={darkMode}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-700/60 transition-colors shadow-2xs"
            >
              <span className="material-symbols-outlined text-[15px] text-slate-500 dark:text-slate-300">
                {darkMode ? 'light_mode' : 'dark_mode'}
              </span>
              <span className="hidden sm:inline">{darkMode ? 'Light Mode' : 'Dark Mode'}</span>
            </button>

            {/* Notifications Button */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  setNotifMenuOpen(prev => !prev);
                }}
                title="Notifications"
                className="relative w-8 h-8 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-700/60 transition-colors shadow-2xs cursor-pointer"
              >
                <span className="material-symbols-outlined text-[17px]">notifications</span>
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-blue-600 text-[9px] font-bold text-white flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifMenuOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl py-2 z-50 animate-in fade-in">
                  <div className="flex items-center justify-between px-3.5 py-1.5 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        onClick={handleMarkAllRead}
                        className="text-[10px] text-blue-600 hover:underline font-semibold"
                      >
                        Mark all as read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {notifications.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-400">
                        No notifications found.
                      </div>
                    ) : (
                      notifications.map(n => (
                        <div
                          key={n._id}
                          onClick={() => handleNotificationClick(n)}
                          className={`p-3 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors ${
                            !n.isRead ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-slate-900 dark:text-white">{n.title}</span>
                            {!n.isRead && (
                              <span className="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0 mt-1"></span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                            {n.message}
                          </p>
                          <span className="text-[9px] text-slate-400 mt-1 block font-mono">
                            {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="pt-2 px-3 border-t border-slate-100 dark:border-slate-800 text-center">
                    <button
                      onClick={() => { setNotifMenuOpen(false); navigate('/notifications'); }}
                      className="text-[11px] font-semibold text-blue-600 hover:text-blue-700"
                    >
                      View all notifications →
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Pill */}
            <div className="relative" ref={profileRef}>
              <button
                onClick={() => {
                  setNotifMenuOpen(false);
                  setProfileMenuOpen(prev => !prev);
                }}
                type="button"
                className="flex items-center gap-2 p-1 pr-2.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors shadow-2xs cursor-pointer"
              >
                <Avatar src={user?.avatar} name={user?.name || 'Administrator'} size="sm" />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 hidden sm:inline">
                  {user?.name || 'Administrator'}
                </span>
                {user?.role && (
                  <span className="hidden sm:inline px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                    {displayRole}
                  </span>
                )}
                <span className="material-symbols-outlined text-[16px] text-slate-400">expand_more</span>
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg py-1.5 z-50 animate-in fade-in">
                  <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{user?.name}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{user?.email}</p>
                    <div className="flex items-center justify-between mt-1 text-[10px] text-slate-400">
                      <span className="capitalize">{user?.company || 'Enterprise HRMS'}</span>
                      <span className="font-semibold text-blue-600">{displayRole}</span>
                    </div>
                  </div>

                  <div className="py-1 text-xs">
                    <button
                      onClick={() => { setProfileMenuOpen(false); navigate('/settings?tab=my-profile'); }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px] text-slate-400">person</span>
                      <span>View Profile & Photo</span>
                    </button>
                    <button
                      onClick={() => { setProfileMenuOpen(false); navigate('/settings'); }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px] text-slate-400">settings</span>
                      <span>Account Settings</span>
                    </button>
                    <button
                      onClick={() => { setProfileMenuOpen(false); navigate('/settings?tab=security'); }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px] text-slate-400">security</span>
                      <span>Security</span>
                    </button>
                    <button
                      onClick={() => { setProfileMenuOpen(false); navigate('/settings?tab=security'); }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px] text-slate-400">password</span>
                      <span>Change Password</span>
                    </button>
                  </div>

                  <div className="pt-1 border-t border-slate-100 dark:border-slate-800">
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors font-medium"
                    >
                      <span className="material-symbols-outlined text-[16px]">logout</span>
                      <span>Logout</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>
    </>
  );
};

export default Navbar;
