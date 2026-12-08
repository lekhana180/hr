import React, { useState, useEffect, useCallback } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import Avatar from '../components/Avatar';
import MasterListManager from '../components/settings/MasterListManager';
import PasswordRequirements from '../components/PasswordRequirements';
import { useAuth } from '../context/AuthContext';
import { authAPI, departmentAPI, attendanceAPI, shiftAPI, payrollAPI, resolveAssetUrl } from '../services/api';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH, validatePassword } from '../utils/passwordValidator';
import { sanitizePhoneInput } from '../utils/phoneValidator';

const CURRENCY_OPTIONS = [
  { code: 'INR', symbol: '₹', label: 'INR (₹) — Indian Rupee' },
  { code: 'USD', symbol: '$', label: 'USD ($) — US Dollar' },
  { code: 'EUR', symbol: '€', label: 'EUR (€) — Euro' },
  { code: 'GBP', symbol: '£', label: 'GBP (£) — British Pound' },
  { code: 'AED', symbol: 'AED', label: 'AED (AED) — UAE Dirham' },
  { code: 'CAD', symbol: '$', label: 'CAD ($) — Canadian Dollar' },
  { code: 'AUD', symbol: '$', label: 'AUD ($) — Australian Dollar' },
  { code: 'SGD', symbol: '$', label: 'SGD ($) — Singapore Dollar' }
];

const EMPLOYEE_SETTINGS_SECTIONS = [
  { id: 'documents', label: 'My Documents', icon: 'folder' },
  { id: 'security', label: 'Profile & Security', icon: 'manage_accounts' }
];

const SETTINGS_SECTIONS = [
  { id: 'organization', label: 'Organization', icon: 'business' },
  { id: 'work-locations', label: 'Work Location', icon: 'location_on' },
  { id: 'salary-locations', label: 'Salary Location', icon: 'payments' },
  { id: 'departments', label: 'Department', icon: 'apartment' },
  { id: 'designations', label: 'Designation', icon: 'work' },
  { id: 'roles', label: 'Employee Roles', icon: 'admin_panel_settings' },
  { id: 'document-master', label: 'Document Master', icon: 'folder_copy' },
  { id: 'document-config', label: 'Document Configuration', icon: 'tune' },
  { id: 'attendance-settings', label: 'Attendance Settings', icon: 'schedule' },
  { id: 'leave-settings', label: 'Leave Management', icon: 'event_available' },
  { id: 'security', label: 'Account Security', icon: 'security' }
];

const DEFAULT_SETTINGS = {
  workLocations: [
    { id: 'wl_hq', name: 'Headquarters (HQ)', city: 'Bengaluru', type: 'HQ', timezone: 'Asia/Kolkata', status: 'Active' }
  ],
  salaryLocations: [
    { id: 'sl_in', name: 'India Payroll Zone', region: 'Karnataka', currency: 'INR', payCycle: 'Monthly', status: 'Active' }
  ],
  designations: [
    { id: 'des_se', title: 'Software Engineer', department: 'Engineering', level: 'L2', status: 'Active' },
    { id: 'des_hr', title: 'HR Executive', department: 'People & HR', level: 'L2', status: 'Active' },
    { id: 'des_mgr', title: 'Department Manager', department: 'Operations', level: 'L4', status: 'Active' }
  ],
  employeeRoles: [
    { id: 'role_admin', name: 'Admin', code: 'ADMIN', scope: 'Full Workspace Access', status: 'Active' },
    { id: 'role_hr', name: 'HR Manager', code: 'HR', scope: 'People, Attendance, Leave & Payroll', status: 'Active' },
    { id: 'role_mgr', name: 'Manager', code: 'MANAGER', scope: 'Team Attendance & Leave Approvals', status: 'Active' },
    { id: 'role_emp', name: 'Employee', code: 'EMPLOYEE', scope: 'Self-Service Portal', status: 'Active' }
  ],
  documentMaster: [
    { id: 'doc_id', name: 'Government ID (Aadhaar / Passport)', category: 'Identity', mandatory: true, status: 'Active' },
    { id: 'doc_pan', name: 'PAN / Tax ID Card', category: 'Payroll', mandatory: true, status: 'Active' },
    { id: 'doc_offer', name: 'Signed Offer Letter', category: 'Employment', mandatory: true, status: 'Active' },
    { id: 'doc_bank', name: 'Bank Passbook / Cancelled Cheque', category: 'Payroll', mandatory: true, status: 'Active' }
  ],
  documentConfig: {
    allowedFormats: ['PDF', 'JPG', 'PNG', 'DOCX'],
    maxFileSizeMb: 10,
    requireHrVerification: true,
    expiryReminderDays: 30,
    allowEmployeeUpload: true
  },
  attendanceSettings: {
    shiftStart: '09:00',
    shiftEnd: '18:00',
    graceMinutes: 15,
    halfDayHours: 4,
    fullDayHours: 8,
    allowLateRegularization: true,
    requireRemarkForLate: true,
    weeklyOffs: ['Saturday', 'Sunday']
  },
  leaveSettings: {
    annualQuota: 18,
    sickQuota: 10,
    casualQuota: 6,
    maternityQuota: 90,
    maxCarryForward: 5,
    allowEncashment: false,
    sandwichRule: false,
    approvalFlow: 'Manager -> HR',
    financialYearStartMonth: 'April'
  }
};

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const FORMAT_OPTIONS = ['PDF', 'JPG', 'PNG', 'DOCX', 'XLSX'];

const CompanySettingsPage = () => {
  const { user, showToast, updateUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const roleUpper = (user?.role || '').toUpperCase();
  const isAdmin = roleUpper === 'ADMIN' || roleUpper.includes('ADMIN') || roleUpper.includes('HR');

  const [mobileOpen, setMobileOpen] = useState(false);
const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState(() => {
    const qTab = searchParams.get('tab');
    if (!isAdmin) {
      return ['documents', 'security'].includes(qTab) ? qTab : 'documents';
    }
    return qTab || 'organization';
  });

  // Organization Profile
  const [companyData, setCompanyData] = useState({
    name: 'AI Samrat',
    legalName: 'AI Samrat Technologies Inc.',
    email: 'admin@aisamrat.com',
    phone: '',
    address: '',
    website: '',
    size: '50-200',
    currency: 'INR',
    currencySymbol: '₹'
  });

  // Structured Settings persisted in company.settings
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);

  // Departments (from Department collection)
  const [departments, setDepartments] = useState([]);
  const [deptForm, setDeptForm] = useState({ name: '', code: '', headName: '', budget: 100000 });

  // Biometric Devices (displayed under Attendance Settings)
  const [devices, setDevices] = useState([]);

  // Account Security (Change Password)
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    const qTab = searchParams.get('tab');
if (!isAdmin) {
      if (['documents', 'security'].includes(qTab)) {
        setActiveTab(qTab);
      } else {
        setActiveTab('documents');
      }
    } else if (qTab && SETTINGS_SECTIONS.some((s) => s.id === qTab)) {
      setActiveTab(qTab);
    }
  }, [searchParams, isAdmin]);

  const loadAllSettings = useCallback(async () => {
    try {
      const [compRes, deptRes, devRes] = await Promise.all([
        authAPI.getCompany().catch(() => ({ data: {} })),
        departmentAPI.getAll().catch(() => ({ data: { departments: [] } })),
        attendanceAPI.getDevices().catch(() => ({ data: { devices: [] } }))
      ]);

      if (compRes.data?.success && compRes.data.company) {
        const c = compRes.data.company;
        setCompanyData({
          name: c.name || 'AI Samrat',
          legalName: c.legalName || '',
          email: c.email || '',
          phone: c.phone || '',
          address: c.address || '',
          website: c.website || '',
          size: c.size || '50-200',
          currency: c.currency || 'INR',
          currencySymbol: c.currencySymbol || '₹'
        });

        const saved = c.settings || {};
        setSettings({
          workLocations: Array.isArray(saved.workLocations) ? saved.workLocations : DEFAULT_SETTINGS.workLocations,
          salaryLocations: Array.isArray(saved.salaryLocations) ? saved.salaryLocations : DEFAULT_SETTINGS.salaryLocations,
          designations: Array.isArray(saved.designations) ? saved.designations : DEFAULT_SETTINGS.designations,
          employeeRoles: Array.isArray(saved.employeeRoles) ? saved.employeeRoles : DEFAULT_SETTINGS.employeeRoles,
          documentMaster: Array.isArray(saved.documentMaster) ? saved.documentMaster : DEFAULT_SETTINGS.documentMaster,
          documentConfig: { ...DEFAULT_SETTINGS.documentConfig, ...(saved.documentConfig || {}) },
          attendanceSettings: { ...DEFAULT_SETTINGS.attendanceSettings, ...(saved.attendanceSettings || {}) },
          leaveSettings: { ...DEFAULT_SETTINGS.leaveSettings, ...(saved.leaveSettings || {}) }
        });
      }

      if (deptRes.data?.success) setDepartments(deptRes.data.departments || []);
      if (devRes.data?.success) setDevices(devRes.data.devices || []);
    } catch (err) {
      console.error('Failed to load settings:', err);
    }
}, []);

  useEffect(() => {
    loadAllSettings();
  }, [loadAllSettings]);

  
  useEffect(() => {
    if (activeTab === 'documents') {
      loadDocuments();
    }
  }, [activeTab]);

  const handleTabChange = (tabId) => {
    if (!isAdmin && !['documents', 'security'].includes(tabId)) {
      return;
    }
    setActiveTab(tabId);
    setSearchParams({ tab: tabId });
  };

  const persistSettingsKey = async (key, value, successMsg) => {
    setSaving(true);
    try {
      const nextSettings = { ...settings, [key]: value };
      const res = await authAPI.updateCompany({ settings: nextSettings });
      if (res.data?.success) {
        setSettings(nextSettings);
        showToast(successMsg || 'Settings saved successfully.', 'success');
        return true;
      }
      return false;
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save settings.', 'error');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveOrganization = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authAPI.updateCompany(companyData);
      if (res.data?.success) {
        showToast('Organization profile updated successfully.', 'success');
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update organization.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateDepartment = async (e) => {
    e.preventDefault();
    if (!deptForm.name.trim()) return;
    setSaving(true);
    try {
      const res = await departmentAPI.create({
        name: deptForm.name.trim(),
        code: deptForm.code.trim() || deptForm.name.trim().slice(0, 3).toUpperCase(),
        headName: deptForm.headName.trim() || 'TBD',
        budget: Number(deptForm.budget) || 100000
      });
      if (res.data?.success) {
        showToast(`Department "${deptForm.name.trim()}" created.`, 'success');
        setDeptForm({ name: '', code: '', headName: '', budget: 100000 });
        await loadAllSettings();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to create department.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    const validation = validatePassword(passwordData.newPassword, passwordData.confirmPassword);
    if (!validation.valid) {
      showToast(validation.message, 'error');
      return;
    }

    setChangingPassword(true);
    try {
      const res = await authAPI.changePassword({
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword,
        confirmPassword: passwordData.confirmPassword
      });
      if (res.data?.success) {
        showToast('Password changed successfully.', 'success');
        setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setChangingPassword(false);
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showToast('Image must be smaller than 5MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = async () => {
      try {
        setSaving(true);
        const res = await authAPI.uploadAvatar({ image: reader.result });
        if (res.data?.success) {
          updateUser({ avatar: res.data.avatar });
          showToast('Profile picture updated.', 'success');
        }
      } catch (err) {
        showToast(err.response?.data?.message || 'Failed to upload picture.', 'error');
      } finally {
        setSaving(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const toggleAllowedFormat = (fmt) => {
    const current = settings.documentConfig.allowedFormats || [];
    const next = current.includes(fmt) ? current.filter((f) => f !== fmt) : [...current, fmt];
    setSettings((prev) => ({
      ...prev,
      documentConfig: { ...prev.documentConfig, allowedFormats: next }
    }));
  };

  const toggleWeeklyOff = (day) => {
    const current = settings.attendanceSettings.weeklyOffs || [];
    const next = current.includes(day) ? current.filter((d) => d !== day) : [...current, day];
    setSettings((prev) => ({
      ...prev,
      attendanceSettings: { ...prev.attendanceSettings, weeklyOffs: next }
    }));
  };

const visibleSections = isAdmin ? SETTINGS_SECTIONS : EMPLOYEE_SETTINGS_SECTIONS;
  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 font-sans">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
breadcrumb={isAdmin ? 'AI Samrat / Settings' : 'Employee Portal / Personal Settings'}
          onToggleMobileMenu={() => setMobileOpen((prev) => !prev)}
        />

        <main className="p-4 sm:p-6 lg:p-8 flex flex-col gap-6 max-w-7xl w-full mx-auto">
          {/* Header */}
          <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
{isAdmin ? 'Company Settings & Administration' : 'Personal Settings'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isAdmin
                ? 'Configure organization details, locations, departments, designations, roles, documents, attendance, and leave policies.'
                : 'View and manage your personal documents, profile photo, and account security.'}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Settings Navigation */}
            <aside className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3 shadow-sm flex flex-col gap-1">
              {visibleSections.map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => handleTabChange(sec.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all text-left ${
                    activeTab === sec.id
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px] shrink-0">{sec.icon}</span>
                  <span className="truncate">{sec.label}</span>
                </button>
              ))}
            </aside>

{/* Right Active Section Panel */}
            <section className="lg:col-span-9 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
              {/* 1. ORGANIZATION */}
              {activeTab === 'organization' && isAdmin && (
                <form onSubmit={handleSaveOrganization} className="flex flex-col gap-5 text-xs">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">Organization</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Core organization identity, contact details, and default payroll currency.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Organization Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={companyData.name}
                        onChange={(e) => setCompanyData({ ...companyData, name: e.target.value })}
                        className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Legal Entity Name
                      </label>
                      <input
                        type="text"
                        value={companyData.legalName}
                        onChange={(e) => setCompanyData({ ...companyData, legalName: e.target.value })}
                        className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Official Email
                      </label>
                      <input
                        type="email"
                        value={companyData.email}
                        onChange={(e) => setCompanyData({ ...companyData, email: e.target.value })}
                        className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Phone Number
                      </label>
                      <input
                        type="text"
                        value={companyData.phone}
                        onChange={(e) => setCompanyData({ ...companyData, phone: sanitizePhoneInput(e.target.value) })}
                        className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Website
                      </label>
                      <input
                        type="text"
                        value={companyData.website}
                        onChange={(e) => setCompanyData({ ...companyData, website: e.target.value })}
                        placeholder="https://company.com"
                        className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Default Currency
                      </label>
                      <select
                        value={companyData.currency}
                        onChange={(e) => {
                          const found = CURRENCY_OPTIONS.find((c) => c.code === e.target.value);
                          setCompanyData({
                            ...companyData,
                            currency: e.target.value,
                            currencySymbol: found?.symbol || '$'
                          });
                        }}
                        className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                      >
                        {CURRENCY_OPTIONS.map((c) => (
                          <option key={c.code} value={c.code}>{c.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Registered Address
                      </label>
                      <textarea
                        rows={2}
                        value={companyData.address}
                        onChange={(e) => setCompanyData({ ...companyData, address: e.target.value })}
                        className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm disabled:opacity-50"
                    >
                      {saving ? 'Saving...' : 'Save Organization'}
                    </button>
                  </div>
                </form>
              )}

              {/* 2. WORK LOCATION */}
              {activeTab === 'work-locations' && (
                <MasterListManager
                  title="Work Location"
                  description="Manage physical offices, branch locations, and remote work sites."
                  items={settings.workLocations}
                  saving={saving}
                  onSaveList={(next) => persistSettingsKey('workLocations', next, 'Work locations updated.')}
                  emptyMessage="No work locations configured yet."
                  fields={[
                    { name: 'name', label: 'Location Name', required: true, primary: true, placeholder: 'e.g. Bengaluru HQ' },
                    { name: 'city', label: 'City / Address', required: true, placeholder: 'e.g. Bengaluru, KA' },
                    { name: 'type', label: 'Type', type: 'select', defaultValue: 'Branch', options: ['HQ', 'Branch', 'Remote', 'Client Site'] },
                    { name: 'timezone', label: 'Timezone', defaultValue: 'Asia/Kolkata', placeholder: 'Asia/Kolkata' }
                  ]}
                />
              )}

{/* 3. SALARY LOCATION */}
              {activeTab === 'salary-locations' && (
                <MasterListManager
                  title="Salary Location"
                  description="Configure payroll processing regions, tax jurisdictions, and pay cycles."
                  items={settings.salaryLocations}
                  saving={saving}
                  onSaveList={(next) => persistSettingsKey('salaryLocations', next, 'Salary locations updated.')}
                  emptyMessage="No salary locations configured yet."
                  fields={[
                    { name: 'name', label: 'Salary Location', required: true, primary: true, placeholder: 'e.g. Karnataka Payroll' },
                    { name: 'region', label: 'State / Tax Zone', required: true, placeholder: 'e.g. Karnataka / PT Zone 1' },
                    { name: 'currency', label: 'Currency', type: 'select', defaultValue: 'INR', options: CURRENCY_OPTIONS.map((c) => c.code) },
                    { name: 'payCycle', label: 'Pay Cycle', type: 'select', defaultValue: 'Monthly', options: ['Monthly', 'Bi-Weekly', 'Weekly'] }
                  ]}
                />
              )}

              {/* 4. DEPARTMENT */}
              {activeTab === 'departments' && (
                <div className="flex flex-col gap-5 text-xs">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">Department</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Create and manage organization departments synced with employee records.
                    </p>
                  </div>

                  <form
                    onSubmit={handleCreateDepartment}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
                  >
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Department Name *</label>
                      <input
                        type="text"
                        required
                        value={deptForm.name}
                        onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                        placeholder="e.g. Engineering"
                        className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Code</label>
                      <input
                        type="text"
                        value={deptForm.code}
                        onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })}
                        placeholder="ENG"
                        className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Department Head</label>
                      <input
                        type="text"
                        value={deptForm.headName}
                        onChange={(e) => setDeptForm({ ...deptForm, headName: e.target.value })}
                        placeholder="Head name"
                        className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Annual Budget</label>
                      <input
                        type="number"
                        min={0}
                        value={deptForm.budget}
                        onChange={(e) => setDeptForm({ ...deptForm, budget: e.target.value })}
                        className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={saving}
                      className="h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm disabled:opacity-50"
                    >
                      {saving ? 'Adding...' : '+ Add Dept'}
                    </button>
                  </form>

                  {departments.length === 0 ? (
                    <div className="p-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl text-slate-400">
                      No departments created yet.
                    </div>
                  ) : (
                    <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-[11px] font-semibold text-slate-400">
                            <th className="py-3 px-4">Department</th>
                            <th className="py-3 px-4">Code</th>
                            <th className="py-3 px-4">Head</th>
                            <th className="py-3 px-4">Employees</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {departments.map((d) => (
                            <tr key={d._id}>
                              <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">{d.name}</td>
                              <td className="py-3 px-4 font-mono text-slate-500">{d.code || '—'}</td>
                              <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{d.headName || 'TBD'}</td>
                              <td className="py-3 px-4 font-mono">{d.employeeCount ?? 0}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

{/* 5. DESIGNATION */}
              {activeTab === 'designations' && (
                <MasterListManager
                  title="Designation"
                  description="Define job titles, department mappings, and corporate career levels."
                  items={settings.designations}
                  saving={saving}
                  onSaveList={(next) => persistSettingsKey('designations', next, 'Designations updated.')}
                  emptyMessage="No designations configured yet."
                  fields={[
                    { name: 'title', label: 'Designation Title', required: true, primary: true, placeholder: 'e.g. Senior Software Engineer' },
                    { name: 'department', label: 'Department', type: 'select', defaultValue: departments[0]?.name || 'General', options: departments.map((d) => d.name) },
                    { name: 'level', label: 'Job Level / Band', placeholder: 'e.g. L3 / Mid-Senior' }
                  ]}
                />
              )}

              {/* 6. EMPLOYEE ROLES */}
              {activeTab === 'roles' && (
                <MasterListManager
                  title="Employee Roles"
                  description="Manage role definitions and access scopes across the HRMS platform."
                  items={settings.employeeRoles}
                  saving={saving}
                  onSaveList={(next) => persistSettingsKey('employeeRoles', next, 'Employee roles updated.')}
                  emptyMessage="No employee roles configured yet."
                  fields={[
                    { name: 'name', label: 'Role Name', required: true, primary: true, placeholder: 'e.g. HR Executive' },
                    { name: 'code', label: 'Role Code', required: true, placeholder: 'e.g. HR_EXECUTIVE' },
                    { name: 'scope', label: 'Access Scope', required: true, placeholder: 'e.g. Attendance & Leave Ops' }
                  ]}
                />
              )}

              {/* 7. DOCUMENT MASTER */}
              {activeTab === 'document-master' && (
                <MasterListManager
                  title="Document Master"
                  description="Define required and optional employee document types for onboarding and compliance."
                  items={settings.documentMaster}
                  saving={saving}
                  onSaveList={(next) => persistSettingsKey('documentMaster', next, 'Document master list updated.')}
                  emptyMessage="No document types configured yet."
                  fields={[
                    { name: 'name', label: 'Document Name', required: true, primary: true, placeholder: 'e.g. Aadhaar Card' },
                    { name: 'category', label: 'Category', type: 'select', defaultValue: 'Identity', options: ['Identity', 'Employment', 'Payroll', 'Education', 'Compliance'] },
                    { name: 'mandatory', label: 'Mandatory', type: 'checkbox', defaultValue: true }
                  ]}
                />
              )}

              {/* 8. DOCUMENT CONFIGURATION */}
              {activeTab === 'document-config' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    persistSettingsKey('documentConfig', settings.documentConfig, 'Document configuration saved.');
                  }}
                  className="flex flex-col gap-5 text-xs"
                >
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">Document Configuration</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Control allowed upload formats, file size limits, verification rules, and expiry reminders.
                    </p>
                  </div>

                  <div>
                    <span className="block font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Allowed File Formats
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {FORMAT_OPTIONS.map((fmt) => {
                        const active = (settings.documentConfig.allowedFormats || []).includes(fmt);
                        return (
                          <button
                            key={fmt}
                            type="button"
                            onClick={() => toggleAllowedFormat(fmt)}
                            className={`px-3 py-1.5 rounded-xl font-semibold border transition-colors ${
                              active
                                ? 'bg-blue-600 text-white border-blue-600'
                                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {fmt}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Max File Size (MB)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={settings.documentConfig.maxFileSizeMb}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            documentConfig: { ...prev.documentConfig, maxFileSizeMb: Number(e.target.value) || 5 }
                          }))
                        }
                        className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Expiry Reminder (Days Before)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={180}
                        value={settings.documentConfig.expiryReminderDays}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            documentConfig: { ...prev.documentConfig, expiryReminderDays: Number(e.target.value) || 0 }
                          }))
                        }
                        className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(settings.documentConfig.requireHrVerification)}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            documentConfig: { ...prev.documentConfig, requireHrVerification: e.target.checked }
                          }))
                        }
                        className="w-4 h-4 rounded text-blue-600"
                      />
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        Require HR verification before marking uploaded documents as approved
                      </span>
                    </label>
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(settings.documentConfig.allowEmployeeUpload)}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            documentConfig: { ...prev.documentConfig, allowEmployeeUpload: e.target.checked }
                          }))
                        }
                        className="w-4 h-4 rounded text-blue-600"
                      />
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        Allow employees to self-upload documents from their profile
                      </span>
                    </label>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm disabled:opacity-50"
                    >
                      {saving ? 'Saving...' : 'Save Document Configuration'}
                    </button>
                  </div>
                </form>
              )}

              {/* 9. ATTENDANCE SETTINGS */}
              {activeTab === 'attendance-settings' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    persistSettingsKey('attendanceSettings', settings.attendanceSettings, 'Attendance settings saved.');
                  }}
                  className="flex flex-col gap-5 text-xs"
                >
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">Attendance Settings</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Configure shift timings, late-arrival grace periods, regularization rules, and weekly offs.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Shift Start Time</label>
                      <input
                        type="time"
                        value={settings.attendanceSettings.shiftStart}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            attendanceSettings: { ...prev.attendanceSettings, shiftStart: e.target.value }
                          }))
                        }
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Shift End Time</label>
                      <input
                        type="time"
                        value={settings.attendanceSettings.shiftEnd}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            attendanceSettings: { ...prev.attendanceSettings, shiftEnd: e.target.value }
                          }))
                        }
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Late Grace Period (mins)</label>
                      <input
                        type="number"
                        min={0}
                        max={120}
                        value={settings.attendanceSettings.graceMinutes}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            attendanceSettings: { ...prev.attendanceSettings, graceMinutes: Number(e.target.value) || 0 }
                          }))
                        }
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Half-Day Threshold (hrs)</label>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={settings.attendanceSettings.halfDayHours}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            attendanceSettings: { ...prev.attendanceSettings, halfDayHours: Number(e.target.value) || 4 }
                          }))
                        }
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Full-Day Threshold (hrs)</label>
                      <input
                        type="number"
                        min={1}
                        max={16}
                        value={settings.attendanceSettings.fullDayHours}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            attendanceSettings: { ...prev.attendanceSettings, fullDayHours: Number(e.target.value) || 8 }
                          }))
                        }
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <span className="block font-semibold text-slate-700 dark:text-slate-300 mb-2">Weekly Off Days</span>
                    <div className="flex flex-wrap gap-2">
                      {WEEKDAYS.map((day) => {
                        const active = (settings.attendanceSettings.weeklyOffs || []).includes(day);
                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() => toggleWeeklyOff(day)}
                            className={`px-3 py-1.5 rounded-xl font-semibold border transition-colors ${
                              active
                                ? 'bg-blue-600 text-white border-blue-600'
                                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {day}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(settings.attendanceSettings.allowLateRegularization)}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            attendanceSettings: { ...prev.attendanceSettings, allowLateRegularization: e.target.checked }
                          }))
                        }
                        className="w-4 h-4 rounded text-blue-600"
                      />
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        Allow late-comer attendance regularization requests
                      </span>
                    </label>
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(settings.attendanceSettings.requireRemarkForLate)}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            attendanceSettings: { ...prev.attendanceSettings, requireRemarkForLate: e.target.checked }
                          }))
                        }
                        className="w-4 h-4 rounded text-blue-600"
                      />
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        Require remark / reason when regularizing late arrivals
                      </span>
                    </label>
                  </div>

                  {devices.length > 0 && (
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                      <span className="font-bold text-slate-800 dark:text-slate-200 block mb-2">
                        Connected Biometric Devices ({devices.length})
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {devices.map((dev) => (
                          <span
                            key={dev._id}
                            className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-mono"
                          >
                            {dev.deviceName} ({dev.ipAddress}:{dev.port})
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm disabled:opacity-50"
                    >
                      {saving ? 'Saving...' : 'Save Attendance Settings'}
                    </button>
                  </div>
                </form>
              )}

{/* 10. LEAVE MANAGEMENT SETTINGS */}
              {activeTab === 'leave-settings' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    persistSettingsKey('leaveSettings', settings.leaveSettings, 'Leave management settings saved.');
                  }}
                  className="flex flex-col gap-5 text-xs"
                >
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">Leave Management</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Configure annual leave quotas, carry-forward caps, approval workflows, and financial year cycle.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Annual Leave (days)</label>
                      <input
                        type="number"
                        min={0}
                        max={60}
                        value={settings.leaveSettings.annualQuota}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            leaveSettings: { ...prev.leaveSettings, annualQuota: Number(e.target.value) || 0 }
                          }))
                        }
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Sick Leave (days)</label>
                      <input
                        type="number"
                        min={0}
                        max={60}
                        value={settings.leaveSettings.sickQuota}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            leaveSettings: { ...prev.leaveSettings, sickQuota: Number(e.target.value) || 0 }
                          }))
                        }
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Casual Leave (days)</label>
                      <input
                        type="number"
                        min={0}
                        max={30}
                        value={settings.leaveSettings.casualQuota}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            leaveSettings: { ...prev.leaveSettings, casualQuota: Number(e.target.value) || 0 }
                          }))
                        }
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Parental / Maternity</label>
                      <input
                        type="number"
                        min={0}
                        max={365}
                        value={settings.leaveSettings.maternityQuota}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            leaveSettings: { ...prev.leaveSettings, maternityQuota: Number(e.target.value) || 0 }
                          }))
                        }
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>

              {/* MY DOCUMENTS (Inside Personal Settings) */}
              {activeTab === 'documents' && (() => {
                const allDocs = [...profileDocs, ...salaryDocs, ...policyDocs];
                const filtered = allDocs.filter(d => {
                  if (docCategory !== 'All Documents' && d.category !== docCategory) return false;
                  if (docSearch.trim()) {
                    const q = docSearch.toLowerCase();
                    if (!d.name.toLowerCase().includes(q) && !d.type.toLowerCase().includes(q) && !d.description.toLowerCase().includes(q)) return false;
                  }
                  return true;
                });

                const counts = { 'All Documents': allDocs.length };
                DOC_CATEGORIES.forEach(c => {
                  if (c !== 'All Documents') counts[c] = allDocs.filter(d => d.category === c).length;
                });

                const getCatBadgeClass = (category) => {
                  switch (category) {
                    case 'Offer / Appointment Letters':
                      return 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200 dark:border-purple-800';
                    case 'Employment Documents':
                      return 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800';
                    case 'Company Policies':
                      return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
                    case 'Salary Documents':
                      return 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800';
                    default:
                      return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700';
                  }
                };

                const getStatBadgeClass = (status) => {
                  const s = (status || '').toUpperCase();
                  if (s === 'VERIFIED' || s === 'PAID' || s === 'ACTIVE') {
                    return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
                  }
                  if (s.includes('PENDING') || s.includes('REVIEW')) {
                    return 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800';
                  }
                  return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700';
                };

                const getCatIcon = (category) => {
                  switch (category) {
                    case 'Offer / Appointment Letters': return 'assignment_turned_in';
                    case 'Employment Documents': return 'badge';
                    case 'Company Policies': return 'policy';
                    case 'Salary Documents': return 'receipt_long';
                    default: return 'description';
                  }
                };

                return (
                  <div className="flex flex-col gap-6 text-xs w-full max-w-5xl">
                    {/* Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-base text-slate-900 dark:text-white">
                            My Documents
                          </h3>
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-600 text-white">
                            {allDocs.length} Available
                          </span>
                        </div>
                        <p className="text-slate-500 text-[11px] mt-0.5">
                          View employment records, appointment letters, organizational policies, and verified salary compensation documents.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={loadDocuments}
                        disabled={loadingDocs}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 shadow-2xs transition self-start sm:self-auto"
                      >
                        <span className={`material-symbols-outlined text-[15px] ${loadingDocs ? 'animate-spin' : ''}`}>
                          refresh
                        </span>
                        <span>Refresh</span>
                      </button>
                    </div>

                    {/* Category Filter Pills & Search */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                        {DOC_CATEGORIES.map(cat => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setDocCategory(cat)}
                            className={`px-3 py-1 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                              docCategory === cat
                                ? 'bg-blue-600 text-white shadow-sm'
                                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                          >
                            <span>{cat}</span>
                            <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                              docCategory === cat
                                ? 'bg-white/20 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                            }`}>
                              {counts[cat] || 0}
                            </span>
                          </button>
                        ))}
                      </div>

                      <div className="relative w-full sm:w-60 shrink-0">
                        <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-[16px] text-slate-400 pointer-events-none">
                          search
                        </span>
                        <input
                          type="text"
                          value={docSearch}
                          onChange={(e) => setDocSearch(e.target.value)}
                          placeholder="Search documents..."
                          className="w-full h-8 pl-8 pr-7 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                        />
                        {docSearch && (
                          <button
                            type="button"
                            onClick={() => setDocSearch('')}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                          >
                            <span className="material-symbols-outlined text-[15px]">close</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Content List */}
                    {loadingDocs ? (
                      <div className="p-10 text-center text-xs text-slate-400 flex flex-col items-center justify-center gap-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
                        <span className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></span>
                        <span>Loading your documents...</span>
                      </div>
                    ) : allDocs.length === 0 ? (
                      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center shadow-sm flex flex-col items-center justify-center gap-2">
                        <span className="material-symbols-outlined text-[32px] text-blue-600">folder_off</span>
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white">No Documents Available</h4>
                        <p className="text-slate-400 text-[11px] max-w-sm">
                          No documents are currently on file for your account. Official appointment letters, policies, and payslips will appear here.
                        </p>
                      </div>
                    ) : filtered.length === 0 ? (
                      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center shadow-sm flex flex-col items-center justify-center gap-2">
                        <span className="material-symbols-outlined text-[24px] text-slate-400">filter_list_off</span>
                        <h4 className="font-bold text-sm text-slate-800 dark:text-slate-200">No documents found</h4>
                        <p className="text-slate-400 text-[11px]">No documents match this category filter or search query.</p>
                        <button
                          type="button"
                          onClick={() => { setDocCategory('All Documents'); setDocSearch(''); }}
                          className="mt-1 px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-xs font-semibold"
                        >
                          Reset Filters
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        {filtered.map(d => (
                          <div
                            key={d.id}
                            className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col justify-between gap-3 hover:border-slate-300 dark:hover:border-slate-700 transition"
                          >
                            <div className="flex flex-col gap-2.5">
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${getCatBadgeClass(d.category)}`}>
                                  <span className="material-symbols-outlined text-[13px]">{getCatIcon(d.category)}</span>
                                  <span>{d.category}</span>
                                </span>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getStatBadgeClass(d.status)}`}>
                                  {d.status}
                                </span>
                              </div>

                              <div>
                                <h4 className="font-bold text-sm text-slate-900 dark:text-white leading-snug">
                                  {d.name}
                                </h4>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                                  {d.description}
                                </p>
                              </div>
                            </div>

                            <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px]">
                              <div className="flex flex-col">
                                <span className="text-slate-400">Type: {d.type}</span>
                                <span className="font-mono text-slate-500">
                                  {d.uploadedDate ? new Date(d.uploadedDate).toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' }) : 'On Record'}
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedDocModal(d)}
                                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-semibold hover:bg-slate-100 transition flex items-center gap-1"
                                >
                                  <span className="material-symbols-outlined text-[14px]">visibility</span>
                                  <span>Preview</span>
                                </button>

                                {d.source === 'PAYSLIP' ? (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedDocModal(d)}
                                    className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold transition flex items-center gap-1 shadow-xs"
                                  >
                                    <span className="material-symbols-outlined text-[14px]">download</span>
                                    <span>Download</span>
                                  </button>
                                ) : d.fileUrl && (d.fileUrl.startsWith('http') || d.fileUrl.startsWith('/uploads/')) ? (
                                  <a
                                    href={resolveAssetUrl(d.fileUrl)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold transition flex items-center gap-1 shadow-xs"
                                  >
                                    <span className="material-symbols-outlined text-[14px]">download</span>
                                    <span>Download</span>
                                  </a>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Preview Modal */}
                    {selectedDocModal && (
                      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-xl w-full p-6 shadow-2xl flex flex-col gap-4 max-h-[85vh] overflow-y-auto">
                          <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${getCatBadgeClass(selectedDocModal.category)}`}>
                                <span className="material-symbols-outlined text-[13px]">{getCatIcon(selectedDocModal.category)}</span>
                                <span>{selectedDocModal.category}</span>
                              </span>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getStatBadgeClass(selectedDocModal.status)}`}>
                                {selectedDocModal.status}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setSelectedDocModal(null)}
                              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
                            >
                              <span className="material-symbols-outlined text-[20px]">close</span>
                            </button>
                          </div>

                          <div>
                            <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                              {selectedDocModal.name}
                            </h3>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-2 p-2.5 bg-slate-50 dark:bg-slate-800/40 rounded-xl text-[11px]">
                              <div>
                                <span className="text-slate-400 block font-medium">Type</span>
                                <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedDocModal.type}</span>
                              </div>
                              <div>
                                <span className="text-slate-400 block font-medium">Effective Date</span>
                                <span className="font-mono text-slate-800 dark:text-slate-200">
                                  {selectedDocModal.uploadedDate ? new Date(selectedDocModal.uploadedDate).toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' }) : 'On Record'}
                                </span>
                              </div>
                              <div>
                                <span className="text-slate-400 block font-medium">Status</span>
                                <span className="font-semibold text-emerald-600 dark:text-emerald-400">{selectedDocModal.status}</span>
                              </div>
                            </div>
                          </div>

                          {selectedDocModal.source === 'PAYSLIP' ? (
                            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col gap-2.5 text-xs">
                              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                                <span className="font-bold text-slate-900 dark:text-white">Monthly Salary Statement</span>
                                <span className="text-sm font-bold text-emerald-600">
                                  ₹{Number(selectedDocModal.raw?.netSalary || 0).toLocaleString('en-IN')}
                                </span>
                              </div>
                              <div className="grid grid-cols-2 gap-2 text-[11px]">
                                <div>
                                  <span className="text-slate-400 block">Period</span>
                                  <span className="font-semibold">{selectedDocModal.raw?.month} {selectedDocModal.raw?.year}</span>
                                </div>
                                <div>
                                  <span className="text-slate-400 block">Basic Salary</span>
                                  <span className="font-semibold">₹{Number(selectedDocModal.raw?.basicSalary || 0).toLocaleString('en-IN')}</span>
                                </div>
                              </div>
                              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => window.print()}
                                  className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1 shadow-xs"
                                >
                                  <span className="material-symbols-outlined text-[15px]">print</span>
                                  <span>Print / Save PDF</span>
                                </button>
                              </div>
                            </div>
                          ) : selectedDocModal.source === 'SYSTEM_POLICY' ? (
                            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 flex flex-col gap-2 text-xs">
                              <p className="text-slate-600 dark:text-slate-300 leading-relaxed text-[11px]">
                                {selectedDocModal.description}
                              </p>
                              <a
                                href={selectedDocModal.fileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-blue-600 font-semibold hover:underline text-[11px]"
                              >
                                <span>Read Full Policy</span>
                                <span className="material-symbols-outlined text-[14px]">open_in_new</span>
                              </a>
                            </div>
                          ) : (
                            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 flex flex-col gap-2 text-xs">
                              <p className="text-slate-600 dark:text-slate-300 leading-relaxed text-[11px]">
                                {selectedDocModal.description}
                              </p>
                              {selectedDocModal.fileUrl ? (
                                <a
                                  href={resolveAssetUrl(selectedDocModal.fileUrl)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-blue-600 font-semibold hover:underline text-[11px]"
                                >
                                  <span className="material-symbols-outlined text-[14px]">download</span>
                                  <span>Download Attachment</span>
                                </a>
                              ) : (
                                <div className="p-2.5 rounded-lg bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-[11px] text-blue-800 dark:text-blue-300 flex items-start gap-1.5">
                                  <span className="material-symbols-outlined text-[15px] shrink-0 mt-0.5">info</span>
                                  <span>
                                    Record verified in HR database. Standalone binary file storage is managed by corporate HR.
                                  </span>
                                </div>
                              )}
                            </div>
                          )}

                          <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
                            <button
                              type="button"
                              onClick={() => setSelectedDocModal(null)}
                              className="px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300"
                            >
                              Close
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Max Carry Forward (days)</label>
                      <input
                        type="number"
                        min={0}
                        max={60}
                        value={settings.leaveSettings.maxCarryForward}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            leaveSettings: { ...prev.leaveSettings, maxCarryForward: Number(e.target.value) || 0 }
                          }))
                        }
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Approval Workflow</label>
                      <select
                        value={settings.leaveSettings.approvalFlow}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            leaveSettings: { ...prev.leaveSettings, approvalFlow: e.target.value }
                          }))
                        }
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      >
                        <option value="Manager -> HR">Manager → HR</option>
                        <option value="Manager Only">Manager Only</option>
                        <option value="HR Only">HR Only</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Financial Year Start</label>
                      <select
                        value={settings.leaveSettings.financialYearStartMonth}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            leaveSettings: { ...prev.leaveSettings, financialYearStartMonth: e.target.value }
                          }))
                        }
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      >
                        <option value="April">April (Apr – Mar)</option>
                        <option value="January">January (Jan – Dec)</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(settings.leaveSettings.allowEncashment)}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            leaveSettings: { ...prev.leaveSettings, allowEncashment: e.target.checked }
                          }))
                        }
                        className="w-4 h-4 rounded text-blue-600"
                      />
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        Allow unused annual leave encashment at financial year end
                      </span>
                    </label>
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(settings.leaveSettings.sandwichRule)}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            leaveSettings: { ...prev.leaveSettings, sandwichRule: e.target.checked }
                          }))
                        }
                        className="w-4 h-4 rounded text-blue-600"
                      />
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        Apply sandwich leave policy for intervening weekends/holidays
                      </span>
                    </label>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm disabled:opacity-50"
                    >
                      {saving ? 'Saving...' : 'Save Leave Policy'}
                    </button>
                  </div>
                </form>
              )}

              {/* 11. ACCOUNT SECURITY & AVATAR */}
              {activeTab === 'security' && (
                <div className="flex flex-col gap-6 text-xs">
                  <div>
<h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      {isAdmin ? 'Account Security & Profile' : 'Personal Security & Password'}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Update your profile photo and account password.
                    </p>
                  </div>

                  <div className="flex items-center gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                    <Avatar src={user?.avatar} name={user?.name} size="lg" />
                    <div className="flex flex-col gap-1.5">
                      <span className="font-bold text-sm text-slate-900 dark:text-white">{user?.name}</span>
                      <span className="text-slate-500 font-mono">{user?.email}</span>
                      <label className="inline-flex items-center gap-1.5 text-blue-600 font-semibold cursor-pointer hover:underline mt-1">
                        <span>Upload Profile Picture</span>
                        <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                      </label>
                    </div>
                  </div>

                  <form onSubmit={handleChangePassword} className="flex flex-col gap-4 max-w-md">
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Current Password *
                      </label>
                      <input
                        type="password"
                        required
                        value={passwordData.currentPassword}
                        onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                        placeholder="••••••••••••"
                        className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        New Password *
                      </label>
                      <input
                        type="password"
                        required
                        minLength={PASSWORD_MIN_LENGTH}
                        maxLength={PASSWORD_MAX_LENGTH}
                        autoComplete="new-password"
                        value={passwordData.newPassword}
                        onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                        placeholder="••••••••••••"
                        className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Confirm New Password *
                      </label>
                      <input
                        type="password"
                        required
                        minLength={PASSWORD_MIN_LENGTH}
                        maxLength={PASSWORD_MAX_LENGTH}
                        autoComplete="new-password"
                        value={passwordData.confirmPassword}
                        onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                        placeholder="••••••••••••"
                        className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>

                    <PasswordRequirements
                      password={passwordData.newPassword}
                      confirmPassword={passwordData.confirmPassword}
                    />

                    <button
                      type="submit"
                      disabled={changingPassword}
                      className="w-full h-10 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm disabled:opacity-50"
                    >
                      {changingPassword ? 'Updating Password...' : 'Update Password'}
                    </button>
                  </form>
                </div>
              )}
            </section>
          </div>
        </main>
      </div>

    </div>
  );
};

export default CompanySettingsPage;
