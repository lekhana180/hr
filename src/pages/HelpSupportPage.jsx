import React, { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import { useAuth } from '../context/AuthContext';
import { authAPI, employeeAPI } from '../services/api';

const SUPPORT_CATEGORIES = [
  {
    id: 'attendance',
    name: 'Attendance Issues',
    icon: 'schedule',
    badgeClass: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    iconClass: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40',
    description: 'Inquiries regarding biometric punches, attendance adjustments, and shift timings.'
  },
  {
    id: 'leave',
    name: 'Leave Issues',
    icon: 'event_available',
    badgeClass: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
    iconClass: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40',
    description: 'Inquiries regarding leave applications, annual allocations, and balance adjustments.'
  },
  {
    id: 'payroll',
    name: 'Payroll Queries',
    icon: 'receipt_long',
    badgeClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    iconClass: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40',
    description: 'Inquiries regarding salary slips, payments, tax deductions, and registered bank details.'
  },
  {
    id: 'technical',
    name: 'Technical Issues',
    icon: 'terminal',
    badgeClass: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800',
    iconClass: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40',
    description: 'Inquiries regarding portal credentials, system access, and hardware terminal connectivity.'
  },
  {
    id: 'general',
    name: 'General HR Queries',
    icon: 'help',
    badgeClass: 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200 dark:border-purple-800',
    iconClass: 'text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/40',
    description: 'General workforce policies, employee records, benefits, and administrative assistance.'
  }
];

const HelpSupportPage = () => {
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState(SUPPORT_CATEGORIES[0]);
  
  // Real contact information loaded dynamically from backend
  const [companyInfo, setCompanyInfo] = useState(null);
  const [hrContacts, setHrContacts] = useState([]);

  const fetchSupportData = async () => {
    setLoading(true);
    try {
      // 1. Fetch Company contact details
      const compRes = await authAPI.getCompany().catch(() => null);
      if (compRes?.data?.success && compRes.data.company) {
        setCompanyInfo(compRes.data.company);
      }

      // 2. Fetch genuine HR & Admin personnel
      const empRes = await employeeAPI.getAll().catch(() => null);
      if (empRes?.data?.success) {
        const allEmps = empRes.data.employees || [];
        const staff = allEmps.filter(e => {
          const role = (e.role || '').toUpperCase();
          const dept = (e.department || '').toLowerCase();
          return role.includes('HR') || dept.includes('hr') || dept.includes('human') || role === 'ADMIN';
        });
        setHrContacts(staff);
      }
    } catch (err) {
      console.warn('Failed to load support contacts:', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSupportData();
  }, [user]);

  const supportEmail = companyInfo?.email || user?.companyEmail || '';
  const supportPhone = companyInfo?.phone || '';

  const generateMailto = (categoryName, targetEmail) => {
    const to = targetEmail || supportEmail;
    if (!to) return '#';
    const subject = encodeURIComponent(`[${categoryName}] Support Request - ${user?.name || 'Employee'}`);
    const body = encodeURIComponent(
      `Hello Support Team,\n\nI have an inquiry regarding ${categoryName}.\n\nEmployee Name: ${user?.name || ''}\nEmployee ID: ${user?.employeeCode || user?._id || ''}\nDepartment: ${user?.department || ''}\n\nDescription of Issue:\n\n`
    );
    return `mailto:${to}?subject=${subject}&body=${body}`;
  };

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 font-sans">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          breadcrumb="Employee Portal / HR Help & Support"
          onToggleMobileMenu={() => setMobileOpen(prev => !prev)}
        />

        <main className="p-4 sm:p-6 lg:p-8 flex flex-col gap-6 max-w-6xl w-full mx-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-4">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  HR Help & Support
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                  Helpdesk
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Access official HR personnel, support contacts, and direct communication channels for attendance, leaves, payroll, and technical queries.
              </p>
            </div>

            <button
              onClick={fetchSupportData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-2xs transition disabled:opacity-50 self-start sm:self-auto"
              title="Refresh support information"
            >
              <span className={`material-symbols-outlined text-[16px] ${loading ? 'animate-spin' : ''}`}>
                refresh
              </span>
              <span>Refresh Contacts</span>
            </button>
          </div>

          {/* Genuine Organization Contact Info (Rendered only if available) */}
          {(supportEmail || supportPhone || companyInfo?.address) && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {supportEmail && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[22px]">mail</span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                      Support Email
                    </span>
                    <a
                      href={`mailto:${supportEmail}`}
                      className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 truncate block mt-0.5"
                    >
                      {supportEmail}
                    </a>
                  </div>
                </div>
              )}

              {supportPhone && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[22px]">phone</span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                      Helpline
                    </span>
                    <a
                      href={`tel:${supportPhone}`}
                      className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white hover:text-emerald-600 dark:hover:text-emerald-400 truncate block mt-0.5"
                    >
                      {supportPhone}
                    </a>
                  </div>
                </div>
              )}

              {companyInfo?.address && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[22px]">location_on</span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                      Office Location
                    </span>
                    <span className="font-semibold text-xs text-slate-700 dark:text-slate-300 truncate block mt-0.5">
                      {companyInfo.address}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Support Categories Section */}
          <div className="flex flex-col gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Support Categories
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Select an issue category to view contact options and reach the responsible department.
              </p>
            </div>

            {/* Category Selector Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {SUPPORT_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat)}
                  className={`p-3 rounded-2xl border text-left transition-all flex flex-col gap-2 ${
                    selectedCategory.id === cat.id
                      ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/30 shadow-sm'
                      : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${cat.iconClass}`}>
                    <span className="material-symbols-outlined text-[18px]">{cat.icon}</span>
                  </div>
                  <div>
                    <h3 className="font-bold text-xs text-slate-900 dark:text-white">
                      {cat.name}
                    </h3>
                  </div>
                </button>
              ))}
            </div>

            {/* Selected Category Action Card */}
            {selectedCategory && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${selectedCategory.badgeClass}`}>
                      <span className="material-symbols-outlined text-[15px]">{selectedCategory.icon}</span>
                      <span>{selectedCategory.name}</span>
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    {selectedCategory.description}
                  </p>
                </div>

                {supportEmail ? (
                  <a
                    href={generateMailto(selectedCategory.name, supportEmail)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition shrink-0 self-start sm:self-center"
                  >
                    <span className="material-symbols-outlined text-[16px]">send</span>
                    <span>Email Support for {selectedCategory.name}</span>
                  </a>
                ) : null}
              </div>
            )}
          </div>

          {/* Genuine HR & IT Support Contacts List */}
          <div className="flex flex-col gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Designated HR & IT Support Officers
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Official workforce administrators and HR personnel available for employee inquiries.
              </p>
            </div>

            {loading ? (
              <div className="p-10 text-center text-xs text-slate-400 flex flex-col items-center justify-center gap-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
                <span className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></span>
                <span>Loading support contacts...</span>
              </div>
            ) : hrContacts.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
                No dedicated HR personnel found on record.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {hrContacts.map((contact) => (
                  <div
                    key={contact._id}
                    className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col justify-between gap-3 hover:border-slate-300 dark:hover:border-slate-700 transition"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-sm">
                        {(contact.name || 'H').charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                          {contact.name}
                        </h3>
                        <span className="text-[11px] text-blue-600 dark:text-blue-400 font-medium block">
                          {contact.designation || contact.role}
                        </span>
                        <span className="text-[10px] text-slate-400 block">
                          {contact.department || 'Human Resources'}
                        </span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-1.5 text-xs">
                      {contact.email && (
                        <a
                          href={generateMailto(selectedCategory.name, contact.email)}
                          className="flex items-center gap-2 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 truncate text-[11px]"
                          title="Send email"
                        >
                          <span className="material-symbols-outlined text-[15px] text-slate-400">mail</span>
                          <span className="truncate">{contact.email}</span>
                        </a>
                      )}
                      {contact.phone && (
                        <a
                          href={`tel:${contact.phone}`}
                          className="flex items-center gap-2 text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 text-[11px]"
                          title="Call phone"
                        >
                          <span className="material-symbols-outlined text-[15px] text-slate-400">phone</span>
                          <span>{contact.phone}</span>
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* In-App Ticket Tracking Notice & Empty State */}
          <div className="flex flex-col gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                My Submitted Requests
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Track status and responses for support inquiries.
              </p>
            </div>

            {/* Proper Empty State: No Ticket API / In-App Tickets Exist */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-8 text-center shadow-sm flex flex-col items-center justify-center gap-2.5">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center">
                <span className="material-symbols-outlined text-[28px]">confirmation_number</span>
              </div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                No Support Tickets on Record
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
                In-app ticket persistence and tracking is currently not supported by the backend API.
                All inquiries are processed directly by your designated HR and IT personnel via the email and phone contacts above.
              </p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default HelpSupportPage;
