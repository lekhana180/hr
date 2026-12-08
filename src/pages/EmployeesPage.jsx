import React, { useState, useEffect, useRef } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import Avatar from '../components/Avatar';
import { employeeAPI, adminHRAPI } from '../services/api';
import { getRoleCategory } from '../utils/roleRouting';
import { sanitizePhoneInput, validatePhoneNumber } from '../utils/phoneValidator';
import { sanitizePersonNameInput, validatePersonName } from '../utils/inputSanitizer';
import { useAuth } from '../context/AuthContext';
import AddEmployeeModal from '../components/AddEmployeeModal';
import BulkImportEmployeesModal from '../components/BulkImportEmployeesModal';
import EmployeeDetailModal from '../components/EmployeeDetailModal';
import { useSearchParams, useNavigate } from 'react-router-dom';

const EmployeesPage = () => {
  const { showToast } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [deptFilter, setDeptFilter] = useState(searchParams.get('department') || 'All');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || 'All');
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const filterMenuRef = useRef(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [showBulkImportModal, setShowBulkImportModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');
  const [importing, setImporting] = useState(false);
  const [selectedEmp, setSelectedEmp] = useState(null);
  const [profileTab, setProfileTab] = useState('overview');
  const [editEmp, setEditEmp] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Quick Invite Form
  const [inviteData, setInviteData] = useState({
    name: '',
    email: '',
    department: 'Engineering',
    designation: 'Software Engineer',
    role: 'EMPLOYEE',
    employmentType: 'Full-Time',
    workLocation: 'In-Office (HQ)',
    salary: 85000
  });

  const fetchEmployees = async () => {
    setLoading(true);
    try {
      const res = await employeeAPI.getAll();
      if (res.data?.success) {
        setEmployees(res.data.employees || []);
      }
    } catch (err) {
      console.error('Failed to load employees:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
    const qStatus = searchParams.get('status');
    if (qStatus) setStatusFilter(qStatus);
    const qDept = searchParams.get('department');
    if (qDept) setDeptFilter(qDept);
    const qSearch = searchParams.get('search');
    if (qSearch !== null) setSearch(qSearch);
    if (searchParams.get('action') === 'add') {
      setShowAddModal(true);
    }
  }, [searchParams]);

  const handleToggleStatus = async (emp) => {
    const empId = emp._id || emp.id;
    const isCurrentlyActive = (emp.status || 'ACTIVE').toLowerCase() === 'active';
    const newStatus = isCurrentlyActive ? 'INACTIVE' : 'ACTIVE';
    try {
      const res = await employeeAPI.updateStatus(empId, newStatus);
      if (res.data?.success) {
        setEmployees(prev =>
          prev.map(item => ((item._id || item.id) === empId ? { ...item, status: newStatus } : item))
        );
        showToast(
          `Employee ${emp.name} ${newStatus === 'INACTIVE' ? 'deactivated' : 'activated'} successfully.`,
          'success'
        );
        fetchEmployees();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    }
  };

  const handleResendInvitation = async (emp) => {
    const id = emp._id || emp.id;
    const isHRUser = getRoleCategory(emp.role) === 'HR';
    try {
      let res;
      if (isHRUser) {
        try {
          res = await adminHRAPI.resendInvitation(id);
        } catch (hrErr) {
          // Fallback to general employee resend if user isn't matched by HR endpoint
          if (hrErr.response?.status === 404 || hrErr.response?.status === 403) {
            res = await employeeAPI.resendInvitation(id);
          } else {
            throw hrErr;
          }
        }
      } else {
        res = await employeeAPI.resendInvitation(id);
      }

      if (res.data?.success) {
        if (res.data.emailSent) {
          showToast(`Invitation email sent successfully to ${emp.email}!`, 'success');
        } else {
          showToast(res.data.message || `Could not deliver email: ${res.data.emailError}`, 'warning');
        }
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    }
  };

  const handleBulkImport = async (e) => {
    e.preventDefault();
    if (!importJsonText.trim()) {
      showToast('Please provide data to import.', 'error');
      return;
    }

    let records = [];
    try {
      // Check if user pasted JSON
      if (importJsonText.trim().startsWith('[')) {
        records = JSON.parse(importJsonText);
      } else {
        // Parse CSV text
        const lines = importJsonText.trim().split('\n').map(l => l.trim()).filter(Boolean);
        if (lines.length > 1) {
          const headers = lines[0].split(',').map(h => h.trim().replace(/^["']|["']$/g, ''));
          for (let i = 1; i < lines.length; i++) {
            const values = lines[i].split(',').map(v => v.trim().replace(/^["']|["']$/g, ''));
            const obj = {};
            headers.forEach((h, idx) => {
              obj[h] = values[idx] || '';
            });
            records.push(obj);
          }
        } else {
          showToast('Invalid CSV format. Please include header row and at least one data row.', 'error');
          return;
        }
      }
    } catch {
      showToast('Could not parse input. Please ensure it is valid JSON array or CSV.', 'error');
      return;
    }

    if (!Array.isArray(records) || records.length === 0) {
      showToast('No records found to import.', 'error');
      return;
    }

    setImporting(true);
    try {
      const res = await employeeAPI.bulkImport({ employees: records });
      if (res.data?.success) {
        showToast(res.data.message || `Imported ${res.data.successCount} employees successfully!`, 'success');
        setShowImportModal(false);
        setImportJsonText('');
        fetchEmployees();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      setImportJsonText(event.target.result || '');
      showToast(`Loaded ${file.name}. Review and click "Import Employees" below.`, 'info');
    };
    reader.readAsText(file);
  };

  const handleQuickInvite = async (e) => {
    e.preventDefault();
    const nameCheck = validatePersonName(inviteData.name, 'Full name');
    if (!nameCheck.valid) {
      showToast(nameCheck.message, 'error');
      return;
    }
    if (!inviteData.email) {
      showToast('Work email is required.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await employeeAPI.create(inviteData);
      if (res.data?.success) {
        if (res.data.emailSent) {
          showToast(`Invitation sent to ${inviteData.email}!`, 'success');
        } else {
          showToast(
            `Employee created! Note: Email could not be delivered (${res.data.emailError || 'Configure SMTP in server/.env'}).`,
            'warning'
          );
        }
        setShowInviteModal(false);
        setInviteData({
          name: '',
          email: '',
          department: 'Engineering',
          designation: 'Software Engineer',
          role: 'EMPLOYEE',
          employmentType: 'Full-Time',
          workLocation: 'In-Office (HQ)',
          salary: 85000
        });
        fetchEmployees();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editEmp) return;
    const nameCheck = validatePersonName(editEmp.name, 'Full name');
    if (!nameCheck.valid) {
      showToast(nameCheck.message, 'error');
      return;
    }
    const phoneCheck = validatePhoneNumber(editEmp.phone);
    if (!phoneCheck.valid) {
      showToast(phoneCheck.message, 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await employeeAPI.update(editEmp._id || editEmp.id, {
        name: editEmp.name,
        email: editEmp.email,
        personalEmail: editEmp.personalEmail,
        employeeCode: editEmp.employeeCode,
        phone: editEmp.phone,
        department: editEmp.department,
        designation: editEmp.designation,
        role: editEmp.role || 'EMPLOYEE',
        salary: Number(editEmp.salary) || 0,
        status: editEmp.status,
        workLocation: editEmp.workLocation,
        employmentType: editEmp.employmentType,
        joiningDate: editEmp.joiningDate,
        avatar: editEmp.avatar || ''
      });
      if (res.data?.success) {
        showToast('Employee profile and company email updated successfully.', 'success');
        setEditEmp(null);
        fetchEmployees();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (filterMenuRef.current && !filterMenuRef.current.contains(event.target)) {
        setShowFilterPanel(false);
      }
    };
    if (showFilterPanel) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showFilterPanel]);

  const resetAllFilters = () => {
    setSearch('');
    setDeptFilter('All');
    setStatusFilter('All');
  };

  const filteredEmployees = employees.filter(emp => {
    const matchesSearch =
      !search.trim() ||
      (emp.name && emp.name.toLowerCase().includes(search.toLowerCase())) ||
      (emp.email && emp.email.toLowerCase().includes(search.toLowerCase())) ||
      (emp.employeeCode && emp.employeeCode.toLowerCase().includes(search.toLowerCase())) ||
      (emp.designation && emp.designation.toLowerCase().includes(search.toLowerCase()));

    const matchesDept = deptFilter === 'All' || emp.department === deptFilter;
    const currentStatus = emp.status || 'Active';
    const matchesStatus = statusFilter === 'All' || currentStatus.toLowerCase() === statusFilter.toLowerCase();

    return matchesSearch && matchesDept && matchesStatus;
  });

  const defaultDepartments = ['Engineering', 'Product & Design', 'People & HR', 'QA & Cloud', 'Operations', 'Marketing', 'Finance'];
  const departments = [
    'All',
    ...Array.from(new Set([...defaultDepartments, ...employees.map(e => e.department).filter(Boolean)]))
  ];

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 font-sans">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          breadcrumb="AI Samrat / Employees"
          onToggleMobileMenu={() => setMobileOpen(prev => !prev)}
        />

        <main className="p-4 sm:p-6 lg:p-8 flex flex-col gap-6 max-w-7xl w-full mx-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Employees
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                AI Samrat company workforce directory, credentials, and employment records.
              </p>
            </div>

            <div className="flex items-center gap-2.5 self-start sm:self-auto flex-wrap">
              <button
                type="button"
                onClick={() => setShowBulkImportModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shadow-2xs"
              >
                <span className="material-symbols-outlined text-[16px] text-emerald-600">upload_file</span>
                <span>Import</span>
              </button>

              <button
                onClick={() => setShowInviteModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shadow-2xs"
              >
                <span className="material-symbols-outlined text-[16px] text-blue-600">forward_to_inbox</span>
                <span>Invite Employee</span>
              </button>

              <button
                onClick={() => setShowAddModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm shadow-blue-600/30 transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]">person_add</span>
                <span>+ Add Employee</span>
              </button>
            </div>
          </div>

          {/* Search and Filters Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3 shadow-sm">
            <div className="relative flex-1">
              <span className="material-symbols-outlined absolute left-3 top-2.5 text-[18px] text-slate-400">
                search
              </span>
              <input
                type="text"
                placeholder="Search employees by name, email, employee ID, or designation..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full h-9 pl-9 pr-4 rounded-xl bg-slate-50 dark:bg-slate-800 border-none text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-600"
              />
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 font-medium focus:outline-none"
              >
                {departments.map(d => (
                  <option key={d} value={d}>
                    {d === 'All' ? 'All Departments' : d}
                  </option>
                ))}
              </select>

              {/* Filter Dropdown (Next to All Departments) */}
              <div className="relative" ref={filterMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowFilterPanel(prev => !prev)}
                  className={`h-9 px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                    showFilterPanel
                      ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500 text-blue-700 dark:text-blue-300'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/70'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">badge</span>
                  <span>All Roles</span>
                  <span
                    className="material-symbols-outlined text-[16px] text-slate-400 transition-transform duration-150"
                    style={{ transform: showFilterPanel ? 'rotate(180deg)' : 'rotate(0deg)' }}
                  >
                    expand_more
                  </span>
                </button>

                {showFilterPanel && (
                  <div className="absolute right-0 mt-1.5 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[10px] shadow-lg ring-1 ring-slate-900/5 py-1 z-40">
                    {[
                      { label: 'Employee Roster', path: '/employees', icon: 'badge', active: true },
                      { label: 'HR', path: '/admin/hr', icon: 'manage_accounts' },
                      { label: 'Managers', path: '/admin/managers', icon: 'supervisor_account' },
                      { label: 'Team Leads', path: '/admin/team-leads', icon: 'groups' }
                    ].map((item) => (
                      <button
                        key={item.path}
                        type="button"
                        onClick={() => {
                          setShowFilterPanel(false);
                          if (!item.active) navigate(item.path);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs transition-colors text-left ${
                          item.active
                            ? 'bg-blue-50/80 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 font-semibold'
                            : 'text-slate-700 dark:text-slate-200 font-medium hover:bg-slate-50 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span className={`material-symbols-outlined text-[16px] shrink-0 ${
                            item.active ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'
                          }`}>
                            {item.icon}
                          </span>
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.active && (
                          <span className="material-symbols-outlined text-[15px] text-blue-600 dark:text-blue-400 shrink-0">
                            check
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 font-medium focus:outline-none"
              >
                <option value="All">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
                <option value="On Leave">On Leave</option>
              </select>
            </div>
          </div>

          {/* Loading State */}
          {loading && (
            <div className="flex items-center justify-center p-12 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-sm">
              <div className="flex flex-col items-center gap-2">
                <span className="w-6 h-6 border-2 border-blue-600/30 border-t-blue-600 rounded-full animate-spin"></span>
                <span className="text-xs text-slate-400">Loading AI Samrat workforce...</span>
              </div>
            </div>
          )}

          {/* Empty State */}
          {!loading && employees.length === 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-12 text-center shadow-sm flex flex-col items-center justify-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center">
                <span className="material-symbols-outlined text-[26px]">groups</span>
              </div>
              <div className="max-w-sm">
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  No employees in database yet
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Start building your AI Samrat team by adding your first employee or sending an invitation.
                </p>
              </div>
              <div className="flex items-center gap-2 mt-2">
                <button
                  onClick={() => setShowInviteModal(true)}
                  className="px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Invite Employee
                </button>
                <button
                  onClick={() => setShowAddModal(true)}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-sm"
                >
                  + Add Employee
                </button>
              </div>
            </div>
          )}

          {/* Professional Table (Requirement 3) */}
          {!loading && employees.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200/80 dark:border-slate-800 text-[11px] font-semibold text-slate-400 bg-slate-50/50 dark:bg-slate-800/40">
                      <th className="py-3.5 px-5 font-semibold">Employee</th>
                      <th className="py-3.5 px-5 font-semibold">Employee ID</th>
                      <th className="py-3.5 px-5 font-semibold">Department</th>
                      <th className="py-3.5 px-5 font-semibold">Designation</th>
                      <th className="py-3.5 px-5 font-semibold">Status</th>
                      <th className="py-3.5 px-5 font-semibold">Joining Date</th>
                      <th className="py-3.5 px-5 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {filteredEmployees.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 px-5 text-center">
                          <div className="flex flex-col items-center gap-2 text-slate-500 dark:text-slate-400">
                            <span className="material-symbols-outlined text-[28px] text-slate-400">filter_alt_off</span>
                            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                              No employees match the selected filters
                            </p>
                            <button
                              type="button"
                              onClick={resetAllFilters}
                              className="mt-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
                            >
                              Clear Filters
                            </button>
                          </div>
                        </td>
                      </tr>
                    ) : filteredEmployees.map((emp) => {
                      const isActive = (emp.status || 'Active').toLowerCase() === 'active';
                      return (
                        <tr
                          key={emp._id || emp.id}
                          onClick={() => setSelectedEmp(emp)}
                          className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                        >
                          {/* Employee Column */}
                          <td className="py-3.5 px-5">
                            <div className="flex items-center gap-3">
                              <Avatar src={emp.avatar} name={emp.name} size="sm" />
                              <div className="min-w-0">
                                <span
                                  onClick={() => {
                                    setSelectedEmp(emp);
                                    setProfileTab('overview');
                                  }}
                                  className="font-bold text-slate-900 dark:text-white block truncate cursor-pointer hover:text-blue-600 transition-colors"
                                  title="Click to view 360 employee profile"
                                >
                                  {emp.name}
                                </span>
                                <span className="text-[11px] text-slate-400 font-mono truncate block">
                                  {emp.email}
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* Employee ID Column */}
                          <td className="py-3.5 px-5 font-mono text-slate-600 dark:text-slate-300 font-medium">
                            {emp.employeeCode || emp.code || 'EMP-001'}
                          </td>

                          {/* Department Column */}
                          <td className="py-3.5 px-5 font-medium text-slate-700 dark:text-slate-300">
                            {emp.department || 'General'}
                          </td>

                          {/* Designation Column */}
                          <td className="py-3.5 px-5 text-slate-600 dark:text-slate-300">
                            {emp.designation || 'Staff'}
                          </td>

                          {/* Status Column */}
                          <td className="py-3.5 px-5">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${isActive
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                  : (emp.status === 'On Leave'
                                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                                    : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300')
                                }`}
                            >
                              {emp.status || 'Active'}
                            </span>
                          </td>

                          {/* Joining Date Column */}
                          <td className="py-3.5 px-5 font-mono text-slate-500">
                            {emp.joiningDate || emp.joinDate || '2026-11-01'}
                          </td>

                          {/* Actions Column */}
                          <td className="py-3.5 px-5 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="inline-flex items-center gap-1">
                              {/* View Profile */}
                              <button
                                type="button"
                                title="View Employee Profile"
                                onClick={() => setSelectedEmp(emp)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              >
                                <span className="material-symbols-outlined text-[17px]">visibility</span>
                              </button>

                              {/* Edit Employee */}
                              <button
                                type="button"
                                title="Edit Employee Details"
                                onClick={() => setEditEmp(emp)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              >
                                <span className="material-symbols-outlined text-[17px]">edit</span>
                              </button>

                              {/* Activate / Deactivate Toggle */}
                              <button
                                type="button"
                                title={isActive ? 'Deactivate Employee' : 'Activate Employee'}
                                onClick={() => handleToggleStatus(emp)}
                                className={`p-1.5 rounded-lg transition-colors ${isActive
                                    ? 'text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30'
                                    : 'text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
                                  }`}
                              >
                                <span className="material-symbols-outlined text-[17px]">
                                  {isActive ? 'person_off' : 'person_check'}
                                </span>
                              </button>

                              {/* Resend Invitation */}
                              <button
                                type="button"
                                title="Resend Invitation Email"
                                onClick={() => handleResendInvitation(emp)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30 transition-colors"
                              >
                                <span className="material-symbols-outlined text-[17px]">forward_to_inbox</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          1. QUICK INVITE EMPLOYEE MODAL
         ───────────────────────────────────────────────────────────── */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden flex flex-col">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  Invite Employee to AI Samrat
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Sends onboarding credentials and invitation link via email.
                </p>
              </div>
              <button
                onClick={() => setShowInviteModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={handleQuickInvite} className="p-5 flex flex-col gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={inviteData.name}
                  onChange={(e) => setInviteData({ ...inviteData, name: sanitizePersonNameInput(e.target.value) })}
                  placeholder="e.g. Rahul Sharma"
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Work Email <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={inviteData.email}
                  onChange={(e) => setInviteData({ ...inviteData, email: e.target.value })}
                  placeholder="rahul@aisamrat.com"
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Department
                  </label>
                  <select
                    value={inviteData.department}
                    onChange={(e) => setInviteData({ ...inviteData, department: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  >
                    <option value="Engineering">Engineering</option>
                    <option value="Product & Design">Product & Design</option>
                    <option value="People & HR">People & HR</option>
                    <option value="QA & Cloud">QA & Cloud</option>
                    <option value="Operations">Operations</option>
                    <option value="Marketing">Marketing</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Designation
                  </label>
                  <input
                    type="text"
                    value={inviteData.designation}
                    onChange={(e) => setInviteData({ ...inviteData, designation: e.target.value })}
                    placeholder="e.g. Frontend Engineer"
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="p-3 bg-blue-50/60 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/40 rounded-xl text-[11px] text-blue-700 dark:text-blue-300">
                A secure temporary credential will be generated automatically and emailed to the new joiner.
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm disabled:opacity-50"
                >
                  {submitting ? 'Sending Invite...' : 'Send Invitation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          2. EDIT EMPLOYEE MODAL (Comprehensive Admin Controls)
         ───────────────────────────────────────────────────────────── */}
      {editEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center font-bold text-sm">
                  {(editEmp.name || 'E').charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    Edit Employee: {editEmp.name}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Modify profile, company credentials, system role, department, and compensation.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setEditEmp(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-5 flex flex-col gap-4 text-xs overflow-y-auto">
              {/* Profile Photo Upload Section */}
              <div className="flex items-center gap-4 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <Avatar src={editEmp.avatar} name={editEmp.name} size="lg" />
                <div className="flex-1 min-w-0">
                  <span className="block font-semibold text-slate-800 dark:text-slate-200 text-xs mb-1">
                    Profile Picture
                  </span>
                  <div className="flex items-center gap-2">
                    <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-[11px] transition-colors flex items-center gap-1.5 shadow-2xs">
                      <span className="material-symbols-outlined text-[15px]">upload</span>
                      <span>Upload Photo</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          if (!file.type.startsWith('image/')) {
                            showToast('Please select a valid image file.', 'error');
                            return;
                          }
                          const reader = new FileReader();
                          reader.onload = () => {
                            setEditEmp(prev => ({ ...prev, avatar: reader.result }));
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                    </label>
                    {editEmp.avatar && (
                      <button
                        type="button"
                        onClick={() => setEditEmp(prev => ({ ...prev, avatar: '' }))}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-rose-500 hover:border-rose-300 text-[11px] font-medium transition-colors"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <span className="block text-[10px] text-slate-400 mt-1">
                    Saved to server/uploads/avatars/ folder. Displays initial letters if empty.
                  </span>
                </div>
              </div>

              {/* Row 1: Name and Employee ID */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editEmp.name}
                    onChange={(e) => setEditEmp({ ...editEmp, name: sanitizePersonNameInput(e.target.value) })}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Employee ID / Code
                  </label>
                  <input
                    type="text"
                    value={editEmp.employeeCode || ''}
                    onChange={(e) => setEditEmp({ ...editEmp, employeeCode: e.target.value })}
                    placeholder="e.g. AIS-001 or 101"
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-blue-600"
                  />
                  <span className="text-[10px] text-slate-400">Used for biometric sync & payroll</span>
                </div>
              </div>

              {/* Row 2: Company Email & Personal Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Company / Work Email <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={editEmp.email || ''}
                    onChange={(e) => setEditEmp({ ...editEmp, email: e.target.value })}
                    placeholder="name@company.com"
                    className="w-full h-9 px-3 rounded-xl border border-blue-300 dark:border-blue-800 bg-blue-50/20 dark:bg-blue-950/20 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-blue-600"
                  />
                  <span className="text-[10px] text-blue-600 dark:text-blue-400 font-medium">Official login username for portal access</span>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Personal Email (Optional)
                  </label>
                  <input
                    type="email"
                    value={editEmp.personalEmail || ''}
                    onChange={(e) => setEditEmp({ ...editEmp, personalEmail: e.target.value })}
                    placeholder="personal@gmail.com"
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              {/* Row 3: Phone Number & System Role */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={editEmp.phone || ''}
                    onChange={(e) => setEditEmp({ ...editEmp, phone: sanitizePhoneInput(e.target.value) })}
                    placeholder="+91 98765 43210"
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Role / System Access
                  </label>
                  <select
                    value={editEmp.role || 'EMPLOYEE'}
                    onChange={(e) => setEditEmp({ ...editEmp, role: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 font-semibold"
                  >
                    <option value="EMPLOYEE">Employee (Self-Service)</option>
                    <option value="TEAM_LEAD">Team Lead</option>
                    <option value="MANAGER">Manager</option>
                    <option value="HR">HR Executive</option>
                    <option value="HR Admin">HR Admin</option>
                    <option value="ADMIN">Administrator</option>
                  </select>
                </div>
              </div>

              {/* Row 4: Department & Designation */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Department
                  </label>
                  <select
                    value={editEmp.department || 'Engineering'}
                    onChange={(e) => setEditEmp({ ...editEmp, department: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  >
                    <option value="Engineering">Engineering</option>
                    <option value="Product & Design">Product & Design</option>
                    <option value="People & HR">People & HR</option>
                    <option value="QA & Cloud">QA & Cloud</option>
                    <option value="Operations">Operations</option>
                    <option value="Marketing">Marketing</option>
                    <option value="Sales">Sales</option>
                    <option value="Finance">Finance</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Designation / Title
                  </label>
                  <input
                    type="text"
                    value={editEmp.designation || ''}
                    onChange={(e) => setEditEmp({ ...editEmp, designation: e.target.value })}
                    placeholder="e.g. Senior Software Engineer"
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              {/* Row 5: Employment Status & Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Employment Status
                  </label>
                  <select
                    value={editEmp.status || 'ACTIVE'}
                    onChange={(e) => setEditEmp({ ...editEmp, status: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 font-semibold"
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive (Suspended)</option>
                    <option value="On Leave">On Leave</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Employment Type
                  </label>
                  <select
                    value={editEmp.employmentType || 'Full-Time'}
                    onChange={(e) => setEditEmp({ ...editEmp, employmentType: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  >
                    <option value="Full-Time">Full-Time</option>
                    <option value="Part-Time">Part-Time</option>
                    <option value="Contract">Contract</option>
                    <option value="Internship">Internship</option>
                  </select>
                </div>
              </div>

              {/* Row 6: Work Location, Joining Date & Salary */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Work Location
                  </label>
                  <input
                    type="text"
                    value={editEmp.workLocation || 'In-Office (HQ)'}
                    onChange={(e) => setEditEmp({ ...editEmp, workLocation: e.target.value })}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Joining Date
                  </label>
                  <input
                    type="date"
                    value={editEmp.joiningDate ? editEmp.joiningDate.slice(0, 10) : ''}
                    onChange={(e) => setEditEmp({ ...editEmp, joiningDate: e.target.value })}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Base Salary / Rate
                  </label>
                  <input
                    type="number"
                    value={editEmp.salary !== undefined ? editEmp.salary : 0}
                    onChange={(e) => setEditEmp({ ...editEmp, salary: Number(e.target.value) })}
                    placeholder="0"
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditEmp(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition disabled:opacity-50"
                >
                  {submitting ? 'Saving Changes...' : 'Save All Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          3. EMPLOYEE 360° DETAILS MODAL (Details, Documents, Bank, Salary)
         ───────────────────────────────────────────────────────────── */}
      {selectedEmp && (
        <EmployeeDetailModal
          employee={selectedEmp}
          onClose={() => setSelectedEmp(null)}
          onUpdated={fetchEmployees}
          onResendInvitation={handleResendInvitation}
          onEditEmployee={(empObj) => setEditEmp(empObj)}
        />
      )}

      {/* 4. Full Add Employee Stepper Modal */}
      <AddEmployeeModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSuccess={fetchEmployees}
      />

      {/* 5. Bulk Upload Employees (CSV / TXT) Modal */}
      <BulkImportEmployeesModal
        isOpen={showBulkImportModal}
        onClose={() => setShowBulkImportModal(false)}
        onSuccess={fetchEmployees}
      />
    </div>
  );
};

export default EmployeesPage;
