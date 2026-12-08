import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { resolveAssetUrl } from '../services/api';
import { getRoleCategory, getRoleDashboardPath } from '../utils/roleRouting';

const Sidebar = ({ mobileOpen, setMobileOpen }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const role = user?.role || 'Admin';
  const roleUpper = (role || '').toUpperCase();
  const roleLabel = ['TEAM_LEAD', 'TEAM_LEADER'].includes(roleUpper.replace(/[\s-]+/g, '_'))
    ? 'TEAM LEADER'
    : roleUpper.replace('_', ' ');

  // Helper to determine which group owns the current route
  const getGroupFromPath = (path) => {
    if (path.startsWith('/employees') || path.startsWith('/admin/hr') || path.startsWith('/admin/managers') || path.startsWith('/admin/team-leads') || path.startsWith('/managers') || path.startsWith('/team-leads')) return 'People';
    if (path.startsWith('/departments') || path.startsWith('/hierarchy') || path.startsWith('/equipment') || path.startsWith('/assets')) return 'Organization';
    if (path.startsWith('/attendance') || path.startsWith('/calendar')) return 'Calendar';
    if (path.startsWith('/roles') || path.startsWith('/audit-logs')) return 'Governance';
    return null;
  };

  // Helper to check if current route belongs under Employee Roster dashboards
  const isPeopleDashboardPath = (path) =>
    path.startsWith('/employees') ||
    path.startsWith('/admin/hr') ||
    path.startsWith('/admin/managers') ||
    path.startsWith('/admin/team-leads') ||
    path.startsWith('/managers') ||
    path.startsWith('/team-leads');

  // Initialize with the group of the active route (or null if on dashboard/top-level page)
  const [activeGroup, setActiveGroup] = useState(() => getGroupFromPath(location.pathname));

  // When clicking or navigating to any sub-option, maintain that section open while keeping others collapsed
  useEffect(() => {
    const matched = getGroupFromPath(location.pathname);
    if (matched) {
      setActiveGroup(matched);
    }
  }, [location.pathname]);

  const isPeopleDashboardActive = isPeopleDashboardPath(location.pathname);

  const toggleGroup = (group) => {
    setActiveGroup(prev => (prev === group ? null : group));
  };

  const closeMobile = () => {
    if (setMobileOpen) setMobileOpen(false);
  };

  // Check role and portal context
  const roleCategory = getRoleCategory(user?.role);
  const isSuperAdmin = roleUpper === 'SUPER_ADMIN' || roleUpper === 'SUPER ADMIN';
  const isHRRole = roleCategory === 'HR';
  const isAdminOnly = roleCategory === 'ADMIN';
  const isHRPortal = isHRRole || location.pathname === '/hr' || location.pathname.startsWith('/hr/');

  const hrPortalNavItems = [
    { to: '/hr', label: 'Home', icon: 'home', end: true },
    { to: '/hr/employees', label: 'Employees', icon: 'groups' },
    { to: '/hr/hierarchy', label: 'Org Hierarchy', icon: 'account_tree' },
    { to: '/hr/attendance', label: 'Attendance', icon: 'schedule' },
    { to: '/hr/shifts', label: 'Shifts & Roster', icon: 'work_history' },
    { to: '/hr/leaves', label: 'Leave Management', icon: 'event_available' },
    { to: '/hr/payroll', label: 'Payroll', icon: 'payments' },
    { to: '/hr/payslips', label: 'Payslip', icon: 'receipt_long' },
    { to: '/hr/expenses', label: 'Expenses', icon: 'account_balance_wallet' },
    { to: '/hr/performance', label: 'Performance', icon: 'trending_up' },
    { to: '/hr/policies', label: 'Policies & Docs', icon: 'description' },
    { to: '/hr/helpdesk', label: 'Help Desk', icon: 'support_agent' },
    { to: '/hr/offboarding', label: 'Exit & Assets', icon: 'exit_to_app' },
    { to: '/hr/settings', label: 'Settings', icon: 'settings' }
  ];

  const companyDisplayName = user?.companyName || user?.company
    ? (user.companyName || user.company)
        .split(/[_\s-]+/)
        .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ')
    : 'Enterprise HRMS';

  const companyLogoUrl = resolveAssetUrl(user?.companyLogo || '');

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          onClick={closeMobile}
          className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-sm md:hidden"
        />
      )}

      {/* Fixed Sticky Sidebar Container */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 h-screen max-h-screen bg-[#0A1128] text-slate-300 flex flex-col justify-between p-4 border-r border-slate-800/80 transition-transform duration-200 ease-in-out select-none md:sticky md:top-0 md:h-screen md:max-h-screen md:translate-x-0 shrink-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col gap-3 overflow-hidden flex-1 min-h-0">
          {/* Brand Header */}
          <div className="flex items-center justify-between px-2 pt-2 pb-1 border-b border-slate-800/60 pb-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              {companyLogoUrl ? (
                <div className="w-9 h-9 rounded-xl bg-white dark:bg-slate-800 border border-slate-700/60 flex items-center justify-center p-0.5 shadow-sm shrink-0">
                  <img src={companyLogoUrl} alt={companyDisplayName} className="w-full h-full object-contain rounded-lg" />
                </div>
              ) : (
                <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-sm shrink-0">
                  <span className="material-symbols-outlined text-[20px]">diversity_3</span>
                </div>
              )}
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-sm text-white tracking-tight leading-none truncate" title={companyDisplayName}>
                    {companyDisplayName}
                  </span>
                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold leading-none ${
                    isHRPortal
                      ? 'bg-emerald-400/20 text-emerald-300 border border-emerald-400/30'
                      : isSuperAdmin
                        ? 'bg-amber-400/20 text-amber-300 border border-amber-400/30'
                        : 'bg-blue-400/20 text-blue-300 border border-blue-400/30'
                  }`}>
                    {isHRPortal ? 'HR' : isSuperAdmin ? 'SUPER' : isAdminOnly ? 'ADMIN' : 'PRO'}
                  </span>
                </div>
                <span className="text-[11px] text-slate-400 truncate mt-1">
                  {isHRPortal ? 'HR Portal' : 'Enterprise HRMS'}
                </span>
              </div>
            </div>

            {/* Mobile close button */}
            <button
              onClick={closeMobile}
              className="md:hidden p-1 text-slate-400 hover:text-white"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="flex flex-col gap-1 overflow-y-auto flex-1 pr-1 custom-sidebar-scroll">
            {isHRPortal ? (
              /* Dedicated HR Portal Navigation */
              <>
                {hrPortalNavItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={Boolean(item.end)}
                    onClick={closeMobile}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all ${
                        isActive
                          ? 'bg-blue-600 text-white font-semibold shadow-md shadow-blue-600/20'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                      }`
                    }
                  >
                    <span className="material-symbols-outlined text-[19px] shrink-0">{item.icon}</span>
                    <span>{item.label}</span>
                  </NavLink>
                ))}

                {isAdminOnly && (
                  <div className="pt-3 mt-2 border-t border-slate-800/70">
                    <NavLink
                      to="/admin"
                      onClick={closeMobile}
                      className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800/50 transition-all"
                    >
                      <span className="material-symbols-outlined text-[19px] shrink-0">arrow_back</span>
                      <span>Back to Admin Center</span>
                    </NavLink>
                  </div>
                )}
              </>
            ) : isAdminOnly ? (
              <>
                {/* 1. Dashboard */}
                <NavLink
                  to="/admin"
                  onClick={closeMobile}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all ${
                      isActive
                        ? 'bg-blue-600 text-white font-semibold shadow-md shadow-blue-600/20'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                    }`
                  }
                >
                  <span className="material-symbols-outlined text-[19px] shrink-0">dashboard</span>
                  <span>Dashboard</span>
                </NavLink>

                {/* 2. People Group */}
                <div className="flex flex-col mt-1">
                  <button
                    type="button"
                    onClick={() => toggleGroup('People')}
                    className="flex items-center justify-between px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-200 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[16px] text-blue-400">group</span>
                      <span>People</span>
                    </div>
                    <span className="material-symbols-outlined text-[16px] text-slate-500 transition-transform duration-200" style={{ transform: activeGroup === 'People' ? 'rotate(180deg)' : 'rotate(0deg)' }}>
                      expand_more
                    </span>
                  </button>

                  {activeGroup === 'People' && (
                    <div className="flex flex-col gap-0.5 pl-3 border-l border-slate-800/70 ml-4 my-1">
                      <NavLink
                        to="/employees"
                        onClick={closeMobile}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                            isActive || isPeopleDashboardActive
                              ? 'bg-blue-600/90 text-white font-semibold'
                              : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
                          }`
                        }
                      >
                        <span className="material-symbols-outlined text-[17px] shrink-0">badge</span>
                        <span>Employee Roster</span>
                      </NavLink>
                    </div>
                  )}
                </div>

                {/* 3. Organization Group */}
                <div className="flex flex-col mt-1">
                  <button
                    type="button"
                    onClick={() => toggleGroup('Organization')}
                    className="flex items-center justify-between px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-200 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[16px] text-indigo-400">domain</span>
                      <span>Organization</span>
                    </div>
                    <span className="material-symbols-outlined text-[16px] text-slate-500 transition-transform duration-200" style={{ transform: activeGroup === 'Organization' ? 'rotate(180deg)' : 'rotate(0deg)' }}>
                      expand_more
                    </span>
                  </button>

                  {activeGroup === 'Organization' && (
                    <div className="flex flex-col gap-0.5 pl-3 border-l border-slate-800/70 ml-4 my-1">
                      <NavLink
                        to="/departments"
                        onClick={closeMobile}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                            isActive
                              ? 'bg-blue-600/90 text-white font-semibold'
                              : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
                          }`
                        }
                      >
                        <span className="material-symbols-outlined text-[17px] shrink-0">apartment</span>
                        <span>Departments</span>
                      </NavLink>
                      <NavLink
                        to="/hierarchy"
                        onClick={closeMobile}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                            isActive
                              ? 'bg-blue-600/90 text-white font-semibold'
                              : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
                          }`
                        }
                      >
                        <span className="material-symbols-outlined text-[17px] shrink-0">account_tree</span>
                        <span>Org Hierarchy</span>
                      </NavLink>
                      <NavLink
                        to="/equipment"
                        onClick={closeMobile}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                            isActive
                              ? 'bg-blue-600/90 text-white font-semibold'
                              : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
                          }`
                        }
                      >
                        <span className="material-symbols-outlined text-[17px] shrink-0">devices</span>
                        <span>Assets & Devices</span>
                      </NavLink>
                    </div>
                  )}
                </div>

                {/* 4. Calendar Group */}
                <div className="flex flex-col mt-1">
                  <button
                    type="button"
                    onClick={() => toggleGroup('Calendar')}
                    className="flex items-center justify-between px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-200 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[16px] text-emerald-400">calendar_month</span>
                      <span>Calendar</span>
                    </div>
                    <span className="material-symbols-outlined text-[16px] text-slate-500 transition-transform duration-200" style={{ transform: activeGroup === 'Calendar' ? 'rotate(180deg)' : 'rotate(0deg)' }}>
                      expand_more
                    </span>
                  </button>

                  {activeGroup === 'Calendar' && (
                    <div className="flex flex-col gap-0.5 pl-3 border-l border-slate-800/70 ml-4 my-1">
                      <NavLink
                        to="/calendar"
                        onClick={closeMobile}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                            isActive
                              ? 'bg-blue-600/90 text-white font-semibold'
                              : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
                          }`
                        }
                      >
                        <span className="material-symbols-outlined text-[17px] shrink-0">calendar_month</span>
                        <span>Company Calendar</span>
                      </NavLink>
                    </div>
                  )}
                </div>

                {/* 5. Leaves */}
                <NavLink
                  to="/leaves"
                  onClick={closeMobile}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all mt-1 ${
                      isActive
                        ? 'bg-blue-600 text-white font-semibold shadow-md shadow-blue-600/20'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                    }`
                  }
                >
                  <span className="material-symbols-outlined text-[19px] shrink-0">event_available</span>
                  <span>Leave Approvals</span>
                </NavLink>

                {/* 6. Payroll */}
                <NavLink
                  to="/payroll"
                  onClick={closeMobile}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all mt-1 ${
                      isActive
                        ? 'bg-blue-600 text-white font-semibold shadow-md shadow-blue-600/20'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                    }`
                  }
                >
                  <span className="material-symbols-outlined text-[19px] shrink-0">payments</span>
                  <span>Payroll & Disbursal</span>
                </NavLink>

                {/* 7. Recruitment */}
                <NavLink
                  to="/recruitment"
                  onClick={closeMobile}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all mt-1 ${
                      isActive
                        ? 'bg-blue-600 text-white font-semibold shadow-md shadow-blue-600/20'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                    }`
                  }
                >
                  <span className="material-symbols-outlined text-[19px] shrink-0">work</span>
                  <span>Recruitment</span>
                </NavLink>

                {/* 8. Security & Governance Group */}
                <div className="flex flex-col mt-1">
                  <button
                    type="button"
                    onClick={() => toggleGroup('Governance')}
                    className="flex items-center justify-between px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-200 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[16px] text-amber-400">security</span>
                      <span>Governance</span>
                    </div>
                    <span className="material-symbols-outlined text-[16px] text-slate-500 transition-transform duration-200" style={{ transform: activeGroup === 'Governance' ? 'rotate(180deg)' : 'rotate(0deg)' }}>
                      expand_more
                    </span>
                  </button>

                  {activeGroup === 'Governance' && (
                    <div className="flex flex-col gap-0.5 pl-3 border-l border-slate-800/70 ml-4 my-1">
                      <NavLink
                        to="/roles"
                        onClick={closeMobile}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                            isActive
                              ? 'bg-blue-600/90 text-white font-semibold'
                              : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
                          }`
                        }
                      >
                        <span className="material-symbols-outlined text-[17px] shrink-0">policy</span>
                        <span>Roles & RBAC</span>
                      </NavLink>
                      <NavLink
                        to="/audit-logs"
                        onClick={closeMobile}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                            isActive
                              ? 'bg-blue-600/90 text-white font-semibold'
                              : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
                          }`
                        }
                      >
                        <span className="material-symbols-outlined text-[17px] shrink-0">history</span>
                        <span>Audit Logs</span>
                      </NavLink>
                    </div>
                  )}
                </div>

                {/* 10. Company Settings */}
                <NavLink
                  to="/settings"
                  onClick={closeMobile}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all mt-1 ${
                      isActive
                        ? 'bg-blue-600 text-white font-semibold shadow-md shadow-blue-600/20'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                    }`
                  }
                >
                  <span className="material-symbols-outlined text-[19px] shrink-0">settings</span>
                  <span>Company Settings</span>
                </NavLink>
              </>
            ) : (
              /* Non-Admin Employee / Manager navigation */
              <>
                <NavLink
                  to={getRoleDashboardPath(user?.role)}
                  onClick={closeMobile}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all ${
                      isActive ? 'bg-blue-600 text-white font-semibold shadow-md shadow-blue-600/20' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                    }`
                  }
                >
                  <span className="material-symbols-outlined text-[19px] shrink-0">dashboard</span>
                  <span>Dashboard</span>
                </NavLink>
                <NavLink
                  to="/leaves"
                  onClick={closeMobile}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all ${
                      isActive ? 'bg-blue-600 text-white font-semibold shadow-md shadow-blue-600/20' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                    }`
                  }
                >
                  <span className="material-symbols-outlined text-[19px] shrink-0">event_available</span>
                  <span>Leave</span>
                </NavLink>
                <NavLink
                  to="/calendar"
                  onClick={closeMobile}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all ${
                      isActive ? 'bg-blue-600 text-white font-semibold shadow-md shadow-blue-600/20' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                    }`
                  }
                >
                  <span className="material-symbols-outlined text-[19px] shrink-0">calendar_month</span>
                  <span>Calendar</span>
                </NavLink>
                <NavLink
                  to="/tasks"
                  onClick={closeMobile}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all ${
                      isActive ? 'bg-blue-600 text-white font-semibold shadow-md shadow-blue-600/20' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                    }`
                  }
                >
                  <span className="material-symbols-outlined text-[19px] shrink-0">task_alt</span>
                  <span>My Tasks</span>
                </NavLink>
                <NavLink
                  to="/payroll"
                  onClick={closeMobile}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all ${
                      isActive ? 'bg-blue-600 text-white font-semibold shadow-md shadow-blue-600/20' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                    }`
                  }
                >
                  <span className="material-symbols-outlined text-[19px] shrink-0">receipt_long</span>
                  <span>My Payslips</span>
                </NavLink>
                <NavLink
                  to="/help"
                  onClick={closeMobile}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all ${
                      isActive ? 'bg-blue-600 text-white font-semibold shadow-md shadow-blue-600/20' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                    }`
                  }
                >
                  <span className="material-symbols-outlined text-[19px] shrink-0">support_agent</span>
                  <span>HR Help & Support</span>
                </NavLink>
                <NavLink
                  to="/settings"
                  onClick={closeMobile}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all ${
                      isActive ? 'bg-blue-600 text-white font-semibold shadow-md shadow-blue-600/20' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                    }`
                  }
                >
                  <span className="material-symbols-outlined text-[19px] shrink-0">manage_accounts</span>
                  <span>Personal Settings</span>
                </NavLink>
              </>
            )}
            <NavLink
              to="/messages"
              onClick={closeMobile}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all mt-1 ${
                  isActive ? 'bg-blue-600 text-white font-semibold shadow-md shadow-blue-600/20' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                }`
              }
            >
              <span className="material-symbols-outlined text-[19px] shrink-0">forum</span>
              <span>Messages</span>
            </NavLink>
            <NavLink
              to="/notifications"
              onClick={closeMobile}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all ${
                  isActive ? 'bg-blue-600 text-white font-semibold shadow-md shadow-blue-600/20' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                }`
              }
            >
              <span className="material-symbols-outlined text-[19px] shrink-0">notifications</span>
              <span>Notifications</span>
            </NavLink>
          </nav>
        </div>

        {/* User Card at Bottom of Sidebar */}
        <div className="pt-3 border-t border-slate-800/80 mt-auto shrink-0">
          <div className="flex items-center justify-between p-2 rounded-xl bg-slate-900/60 border border-slate-800/80">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-sm">
                {(user?.name || user?.email || 'U').charAt(0).toUpperCase()}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-semibold text-white truncate leading-tight">
                  {user?.name || 'Administrator'}
                </span>
                <span className="text-[10px] text-amber-400/90 font-medium truncate">
                  {roleLabel}
                </span>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
              title="Sign Out"
            >
              <span className="material-symbols-outlined text-[18px]">logout</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
