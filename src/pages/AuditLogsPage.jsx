import React, { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import { auditLogAPI } from '../services/api';

const AuditLogsPage = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    loadLogs();
  }, []);

  const loadLogs = async () => {
    try {
      const res = await auditLogAPI.getAll();
      if (res.data?.success) {
        setLogs(res.data.logs || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen lg:h-screen bg-slate-50 dark:bg-slate-950 font-sans lg:overflow-hidden">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-hidden">
        <Navbar
          breadcrumb="AI Samrat / Audit Logs"
          onToggleMobileMenu={() => setMobileOpen(prev => !prev)}
        />

        <main className="p-6 lg:p-10 flex flex-col gap-6 max-w-7xl w-full mx-auto flex-1 min-h-0 lg:overflow-y-auto">
          {/* Header */}
          <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Audit Logs
            </h1>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200/80 dark:border-slate-800 text-[11px] font-semibold text-slate-400">
                    <th className="py-3.5 px-6 font-semibold">Timestamp</th>
                    <th className="py-3.5 px-6 font-semibold">Actor</th>
                    <th className="py-3.5 px-6 font-semibold">Event</th>
                    <th className="py-3.5 px-6 font-semibold">IP Address</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {loading ? (
                    <tr>
                      <td colSpan="4" className="py-8 text-center text-slate-400">
                        Loading security audit log...
                      </td>
                    </tr>
                  ) : logs.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="py-8 text-center text-slate-400">
                        No audit events found. Actions taken across AI Samrat will appear here.
                      </td>
                    </tr>
                  ) : (
                    logs.map((row, idx) => (
                      <tr key={row._id || idx} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-4 px-6 font-mono text-slate-500">
                          {row.timestamp ? new Date(row.timestamp).toLocaleString() : 'N/A'}
                        </td>
                        <td className="py-4 px-6 font-bold text-slate-900 dark:text-white">
                          {row.userName || row.actor || 'System'}
                        </td>
                        <td className="py-4 px-6 text-slate-700 dark:text-slate-300 font-medium">
                          {row.action || row.event || 'Audit Event'}
                        </td>
                        <td className="py-4 px-6 font-mono text-slate-500">{row.ipAddress || row.ip || '127.0.0.1'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default AuditLogsPage;
