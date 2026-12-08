import React from 'react';
import { Link, useNavigate } from 'react-router-dom';

const PrivacyPolicyPage = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 py-12 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-3xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 sm:p-10">
        {/* Navigation Bar / Back Button */}
        <div className="flex items-center justify-between pb-6 border-b border-slate-200 dark:border-slate-800 mb-6">
          <button
            onClick={() => navigate(-1)}
            type="button"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
          >
            <span className="material-symbols-outlined text-[16px]">arrow_back</span>
            <span>Back</span>
          </button>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">Document Version:</span>
            <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800">
              v1.0 (Placeholder)
            </span>
          </div>
        </div>

        {/* Title */}
        <div className="mb-8">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-semibold mb-3">
            <span className="material-symbols-outlined text-[16px]">shield</span>
            <span>Data Protection</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Privacy Policy</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Last updated: November 2026. This is standard placeholder legal text intended to be replaced with your organization's approved data privacy policy.
          </p>
        </div>

        {/* Notice Banner */}
        <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-300 text-xs mb-8 leading-relaxed">
          <strong>Privacy Commitment:</strong> This policy describes how our HRMS collects, utilizes, safeguards, and processes employee and organizational data in accordance with modern privacy standards.
        </div>

        {/* Content Sections */}
        <div className="space-y-6 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          <section>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
              1. Information We Collect
            </h2>
            <p>
              We collect information necessary for Human Resources management, including employee names, work emails, verified telephone numbers, organizational department assignments, biometric clock-in timestamps, leave requests, and payroll records.
            </p>
          </section>

          <section>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
              2. How Your Information Is Used
            </h2>
            <p>
              Collected data is used solely for legitimate organizational operations: processing payroll, managing employee attendance and shift schedules, evaluating leave approvals, maintaining audit logs, and authenticating secure role-based access.
            </p>
          </section>

          <section>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
              3. Data Security & Storage
            </h2>
            <p>
              Your data is stored securely using industry-standard hashing (bcrypt) for passwords and encrypted communication protocols. Passwords and sensitive credentials are never stored in plaintext or exposed to unauthorized parties.
            </p>
          </section>

          <section>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
              4. Data Retention & Access Control
            </h2>
            <p>
              Access to personal records is governed by strict Role-Based Access Control (RBAC). Only authorized Administrators and HR personnel can access confidential personnel files as required by their organizational responsibilities.
            </p>
          </section>

          <section>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
              5. Contact & Privacy Inquiries
            </h2>
            <p>
              If you have any questions regarding data processing or wish to request data updates, please contact your designated Company Administrator or HR Department.
            </p>
          </section>
        </div>

        {/* Footer */}
        <div className="mt-10 pt-6 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
          <Link to="/register" className="text-blue-600 dark:text-blue-400 font-semibold hover:underline">
            ← Return to Registration
          </Link>
          <Link to="/terms" className="text-blue-600 dark:text-blue-400 font-semibold hover:underline">
            Read Terms & Conditions →
          </Link>
        </div>
      </div>
    </div>
  );
};

export default PrivacyPolicyPage;