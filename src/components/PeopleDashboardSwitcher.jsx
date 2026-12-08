import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

const PEOPLE_DASHBOARDS = [
  { label: 'Employee Roster', path: '/employees', match: (p) => p === '/employees' || p === '/hr/employees' },
  { label: 'HR', path: '/admin/hr', match: (p) => p.startsWith('/admin/hr') },
  { label: 'Managers', path: '/admin/managers', match: (p) => p.startsWith('/admin/managers') || p.startsWith('/managers') },
  { label: 'Team Leads', path: '/admin/team-leads', match: (p) => p.startsWith('/admin/team-leads') || p.startsWith('/team-leads') }
];

const PeopleDashboardSwitcher = ({ className = '' }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const current =
    PEOPLE_DASHBOARDS.find((item) => item.match(location.pathname))?.path || '/employees';

  return (
    <div className={`inline-flex items-center gap-1.5 ${className}`}>
      <span className="material-symbols-outlined text-[16px] text-blue-600">badge</span>
      <select
        aria-label="Switch People Dashboard"
        value={current}
        onChange={(e) => {
          if (e.target.value && e.target.value !== location.pathname) {
            navigate(e.target.value);
          }
        }}
        className="h-9 px-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-xs font-semibold text-blue-700 dark:text-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer"
      >
        {PEOPLE_DASHBOARDS.map((item) => (
          <option key={item.path} value={item.path}>
            {item.label}
          </option>
        ))}
      </select>
    </div>
  );
};

export default PeopleDashboardSwitcher;
