import React, { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import { auditLogAPI } from '../services/api';

const RolesAuditPage = () => {
  const [recentEvents, setRecentEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  const permissions = [
    { role: 'Admin', access: 'Full Organization & Governance' },
    { role: 'HR', access: 'Payroll, Hiring & Records' },
    { role: 'Manager', access: 'Department Approvals' },
    { role: 'Team Lead', access: 'Squad Tasks & Timesheets' },
    { role: 'Employee', access: 'Self-Service & Payslips' }
  ];

  useEffect(() => {
    auditLogAPI.getAll().then(res => {
      if (res.data?.success && res.data.logs?.length > 0) {
        setRecentEvents(res.data.logs.slice(0, 5));
      }
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  return (
    <div className="flex min-h-screen lg:h-screen bg-slate-50 dark:bg-slate-950 font-sans lg:overflow-hidden">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-hidden">
        <Navbar
          breadcrumb="Security & Access Control"
          onToggleMobileMenu={() => setMobileOpen(prev => !prev)}
        />

        <main className="p-6 lg:p-10 flex flex-col gap-6 max-w-7xl w-full mx-auto flex-1 min-h-0 lg:overflow-y-auto">
          {/* Header */}
          <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Roles & Audit Logs
            </h1>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left Card: Role Permissions */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col gap-4">
              <h3 className="font-bold text-base text-slate-900 dark:text-white">
                Role Permissions
              </h3>
              <div className="flex flex-col divide-y divide-slate-100 dark:divide-slate-800/80">
                {permissions.map((p) => (
                  <div key={p.role} className="py-3.5 flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800 dark:text-slate-200">{p.role}</span>
                    <span className="text-slate-500 dark:text-slate-400 font-medium">{p.access}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Card: Recent Audit Events */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col gap-4">
              <h3 className="font-bold text-base text-slate-900 dark:text-white">
                Recent Audit Events
              </h3>
              <div className="flex flex-col divide-y divide-slate-100 dark:divide-slate-800/80">
                {loading ? (
                  <div className="py-6 text-center text-xs text-slate-400">Loading audit trail...</div>
                ) : recentEvents.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400">
                    No recent audit events recorded yet.
                  </div>
                ) : (
                  recentEvents.map((evt, i) => (
                    <div key={evt._id || i} className="py-3.5 flex items-center justify-between text-xs">
                      <span className="text-slate-700 dark:text-slate-300 font-medium">
                        {evt.action || evt.event || evt.title || 'Security event'}
                      </span>
                      <span className="text-slate-400 text-[11px] font-mono">
                        {evt.timestamp ? new Date(evt.timestamp).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : 'Recent'}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default RolesAuditPage;
