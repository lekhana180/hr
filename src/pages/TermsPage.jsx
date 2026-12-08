import React from 'react';
import { Link, useNavigate } from 'react-router-dom';

const TermsPage = () => {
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
            <span className="material-symbols-outlined text-[16px]">gavel</span>
            <span>Legal Agreement</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Terms & Conditions</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Last updated: November 2026. This is standard placeholder legal text intended to be replaced with your organization's approved legal policy.
          </p>
        </div>

        {/* Notice Banner */}
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs mb-8 leading-relaxed">
          <strong>Notice:</strong> This agreement governs access to and use of this Human Resource Management System (HRMS). All administrators, employees, and authorized personnel must comply with applicable organizational policies.
        </div>

        {/* Content Sections */}
        <div className="space-y-6 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          <section>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
              1. Acceptance of Terms
            </h2>
            <p>
              By registering an organization account, logging in, or using this platform, you agree to comply with and be bound by these Terms & Conditions. If you do not agree to these terms, you must not access or use the application.
            </p>
          </section>

          <section>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
              2. Organization Accounts & Administrator Authority
            </h2>
            <p>
              The individual registering the company or organization confirms that they possess lawful authority to bind the organization. Administrators are responsible for managing employee access, role permissions, and company workforce data.
            </p>
          </section>

          <section>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
              3. User Accounts & Security
            </h2>
            <p>
              Users must keep account credentials strictly confidential. You are solely responsible for all activities conducted under your credentials. Notify your administrator immediately upon discovering unauthorized account access.
            </p>
          </section>

          <section>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
              4. Data Privacy & Confidentiality
            </h2>
            <p>
              All workforce data—including attendance logs, payroll details, personal records, and leaves—is confidential and protected under our{' '}
              <Link to="/privacy-policy" className="text-blue-600 dark:text-blue-400 font-semibold underline">
                Privacy Policy
              </Link>.
            </p>
          </section>

          <section>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
              5. Acceptable Use Policy
            </h2>
            <p>
              Users agree not to disrupt, compromise, or reverse-engineer the platform, nor upload harmful code or unauthorized software. Unlawful or abusive behavior will result in immediate suspension.
            </p>
          </section>

          <section>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
              6. Modifications to Terms
            </h2>
            <p>
              The organization reserves the right to revise these Terms & Conditions periodically. Continued use of the platform after updates constitutes acceptance of revised terms.
            </p>
          </section>
        </div>

        {/* Footer */}
        <div className="mt-10 pt-6 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
          <Link to="/register" className="text-blue-600 dark:text-blue-400 font-semibold hover:underline">
            ← Return to Registration
          </Link>
          <Link to="/privacy-policy" className="text-blue-600 dark:text-blue-400 font-semibold hover:underline">
            Read Privacy Policy →
          </Link>
        </div>
      </div>
    </div>
  );
};

export default TermsPage;