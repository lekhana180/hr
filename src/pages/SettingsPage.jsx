import React from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import { useAuth } from '../context/AuthContext';

const SettingsPage = () => {
  const { user, showToast } = useAuth();

  return (
    <div className="flex min-h-screen lg:h-screen bg-slate-50 dark:bg-slate-950 font-sans lg:overflow-hidden">
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-hidden">
        <Navbar breadcrumb="AI Samrat / System Status" />

        <main className="p-6 lg:p-10 flex flex-col gap-6 max-w-7xl w-full mx-auto flex-1 min-h-0 lg:overflow-y-auto">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              System Settings & Profile
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Manage organization profile, active tenant settings, and secure cloud storage.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm flex flex-col gap-4">
              <h2 className="font-bold text-base text-slate-900 dark:text-white">Tenant Organization Details</h2>
              <div className="flex flex-col gap-3 text-xs">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block mb-1 font-semibold">Company Name</span>
                  <input
                    readOnly
                    value={user?.companyName || 'AI Samrat Organization'}
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block mb-1 font-semibold">Tenant Company ID</span>
                  <input
                    readOnly
                    value={user?.companyId || 'N/A'}
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-slate-700 dark:text-slate-300"
                  />
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block mb-1 font-semibold">Subscription Tier</span>
                  <input
                    readOnly
                    value="Enterprise Pro (Unlimited Users)"
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold text-amber-600 dark:text-amber-400"
                  />
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-4">
              <div>
                <h2 className="font-bold text-base text-slate-900 dark:text-white">Enterprise Cloud & Storage Architecture</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  AI Samrat operates with enterprise-grade cloud architecture as the single persistent source of truth. All records and transactions are strictly multi-tenant isolated.
                </p>
                <div className="mt-4 p-4 rounded-xl bg-[#0A1128] text-white text-xs flex flex-col gap-1.5 border border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="text-amber-300 font-semibold flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                      Production Cloud Storage Active
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">Strict Scoping</span>
                  </div>
                  <span className="text-slate-400 text-[11px] leading-relaxed">
                    Live enterprise database synchronization. All company records, employee profiles, attendance devices, and biometric synchronizations are stored natively with high availability.
                  </span>
                </div>
              </div>

              <div className="text-[11px] text-slate-400">
                AI Samrat Version 4.2 · People & Workforce Management
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default SettingsPage;
