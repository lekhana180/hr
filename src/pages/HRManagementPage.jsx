import React, { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import Avatar from '../components/Avatar';
import PeopleDashboardSwitcher from '../components/PeopleDashboardSwitcher';
import { adminHRAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { sanitizePhoneInput, validatePhoneNumber } from '../utils/phoneValidator';
import { sanitizePersonNameInput, validatePersonName } from '../utils/inputSanitizer';

const HRManagementPage = () => {
  const { showToast } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [hrUsers, setHrUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [permissionModalUser, setPermissionModalUser] = useState(null);
  const [editUser, setEditUser] = useState(null);
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchHRUsers = async () => {
    try {
      setLoading(true);
      const res = await adminHRAPI.getAll();
      if (res.data?.success) {
        setHrUsers(res.data.users || []);
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load HR directory.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHRUsers();
  }, []);

  const handleUpdateUser = async (e) => {
    e.preventDefault();
    if (!editUser) return;
    const nameCheck = validatePersonName(editUser.name, 'Full name');
    if (!nameCheck.valid) {
      showToast(nameCheck.message, 'error');
      return;
    }
    const phoneCheck = validatePhoneNumber(editUser.phone);
    if (!phoneCheck.valid) {
      showToast(phoneCheck.message, 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await adminHRAPI.update(editUser._id, {
        name: editUser.name,
        email: editUser.email,
        phone: editUser.phone,
        department: editUser.department,
        designation: editUser.designation,
        role: editUser.role,
        status: editUser.status
      });
      if (res.data?.success) {
        showToast('Management user details updated.', 'success');
        setEditUser(null);
        fetchHRUsers();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (user) => {
    try {
      const res = await adminHRAPI.toggleStatus(user._id);
      if (res.data?.success) {
        showToast(res.data.message, 'success');
        fetchHRUsers();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    }
  };

  const handleResendInvite = async (user) => {
    try {
      const res = await adminHRAPI.resendInvitation(user._id);
      if (res.data?.success) {
        if (res.data.emailSent) {
          showToast(`Invitation email dispatched to ${user.email}.`, 'success');
        } else {
          showToast(`Email could not be delivered: ${res.data.emailError || 'Configure SMTP in server/.env'}`, 'warning');
        }
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    }
  };

  const handleDeleteHR = async (id, name) => {
    if (!window.confirm(`Are you sure you want to remove management account for ${name}?`)) return;
    try {
      const res = await adminHRAPI.delete(id);
      if (res.data?.success) {
        showToast('Management account removed.', 'info');
        fetchHRUsers();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    }
  };

  const handleSavePermissions = async (userId, permissions) => {
    try {
      const res = await adminHRAPI.updatePermissions(userId, permissions);
      if (res.data?.success) {
        showToast('Permissions updated and saved to database.', 'success');
        setPermissionModalUser(null);
        fetchHRUsers();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    }
  };

  const filteredUsers = hrUsers.filter(u => {
    // Keep HR Management strictly scoped to HR personnel (Managers have their own dedicated dashboard)
    if (!(u.role || '').toLowerCase().includes('hr')) return false;
    if (statusFilter !== 'All' && (u.status || 'ACTIVE').toUpperCase() !== statusFilter.toUpperCase()) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const matchName = (u.name || '').toLowerCase().includes(q);
      const matchEmail = (u.email || '').toLowerCase().includes(q);
      const matchDept = (u.department?.name || u.department || '').toLowerCase().includes(q);
      const matchCode = (u.employeeCode || u.employeeId || '').toLowerCase().includes(q);
      const matchRole = (u.role || '').toLowerCase().includes(q);
      const matchDesig = (u.designation || '').toLowerCase().includes(q);
      if (!matchName && !matchEmail && !matchDept && !matchCode && !matchRole && !matchDesig) return false;
    }
    return true;
  });

  return (
    <div className="flex min-h-screen lg:h-screen bg-slate-50 dark:bg-slate-950 font-sans lg:overflow-hidden">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />

      <div className="flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-hidden">
        <Navbar breadcrumb="AI Samrat / HR" onToggleMobileMenu={() => setMobileOpen(!mobileOpen)} />

        <main className="flex-1 min-h-0 lg:overflow-y-auto p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto flex flex-col gap-6">
          {/* Header & Search/Filter Section */}
          <div className="flex flex-col gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  HR Management
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Administer HR personnel, delegate module permissions, and manage HR access.
                </p>
              </div>
            </div>

            {/* Search & Filter Bar */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-2.5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">search</span>
                <input
                  type="text"
                  placeholder="Search HR by name, email, department, designation..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                <PeopleDashboardSwitcher />
                {['All', 'ACTIVE', 'INACTIVE'].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setStatusFilter(tab)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                      statusFilter === tab
                        ? 'bg-blue-600 text-white shadow-2xs'
                        : 'bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60'
                    }`}
                  >
                    {tab === 'All' ? 'All HR' : tab === 'ACTIVE' ? 'Active' : 'Inactive'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Table / Empty State */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
            {loading ? (
              <div className="p-12 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                <span className="inline-block w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></span>
                <span>Loading management directory...</span>
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="p-12 text-center flex flex-col items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/40 flex items-center justify-center text-blue-600">
                  <span className="material-symbols-outlined text-[24px]">manage_accounts</span>
                </div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">No HR users found</h3>
                <p className="text-xs text-slate-500 max-w-sm">
                  To onboard an HR account, use Add Employee from the Employee Roster and select the HR role.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-[11px] font-semibold text-slate-400">
                      <th className="py-3.5 px-5">Personnel</th>
                      <th className="py-3.5 px-5">Employee ID</th>
                      <th className="py-3.5 px-5">Assigned Role</th>
                      <th className="py-3.5 px-5">Department</th>
                      <th className="py-3.5 px-5">Designation</th>
                      <th className="py-3.5 px-5">Status</th>
                      <th className="py-3.5 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredUsers.map((u) => {
                      const isActive = (u.status || 'Active').toLowerCase() === 'active';
                      return (
                        <tr key={u._id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="py-3.5 px-5">
                            <div className="flex items-center gap-3">
                              <Avatar src={u.avatar} name={u.name} size="sm" />
                              <div className="flex flex-col min-w-0">
                                <span className="font-bold text-slate-900 dark:text-white truncate">{u.name}</span>
                                <span className="text-[11px] text-slate-400 font-mono truncate">{u.email}</span>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-5 font-mono text-slate-600 dark:text-slate-400 font-medium">
                            {u.employeeCode || 'MGT-001'}
                          </td>

                          <td className="py-3.5 px-5">
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
                              {u.role || 'HR'}
                            </span>
                          </td>

                          <td className="py-3.5 px-5 text-slate-700 dark:text-slate-300">
                            {u.department || 'Human Resources'}
                          </td>

                          <td className="py-3.5 px-5 text-slate-600 dark:text-slate-300 font-medium">
                            {u.designation || 'HR Specialist'}
                          </td>

                          <td className="py-3.5 px-5">
                            <button
                              onClick={() => handleToggleStatus(u)}
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold transition-colors ${
                                isActive
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 hover:bg-emerald-100'
                                  : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 hover:bg-rose-100'
                              }`}
                            >
                              {isActive ? 'Active' : 'Inactive'}
                            </button>
                          </td>

                          <td className="py-3.5 px-5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {/* Edit details */}
                              <button
                                onClick={() => setEditUser(u)}
                                title="Edit user details & role"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              >
                                <span className="material-symbols-outlined text-[17px]">edit</span>
                              </button>

                              {/* Resend invite */}
                              <button
                                onClick={() => handleResendInvite(u)}
                                title="Resend invitation email"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              >
                                <span className="material-symbols-outlined text-[17px]">forward_to_inbox</span>
                              </button>

                              {/* Permissions */}
                              <button
                                onClick={() => setPermissionModalUser(u)}
                                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-semibold hover:bg-slate-50 transition-colors"
                              >
                                Permissions
                              </button>

                              {/* Delete */}
                              <button
                                onClick={() => handleDeleteHR(u._id, u.name)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                                title="Remove management account"
                              >
                                <span className="material-symbols-outlined text-[17px]">delete</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          1. EDIT MANAGEMENT USER MODAL
         ───────────────────────────────────────────────────────────── */}
      {editUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  Edit Management User: {editUser.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Update role assignment, designation, and active status.
                </p>
              </div>
              <button onClick={() => setEditUser(null)} className="text-slate-400 hover:text-slate-600">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={handleUpdateUser} className="flex flex-col gap-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editUser.name}
                    onChange={(e) => setEditUser({ ...editUser, name: sanitizePersonNameInput(e.target.value) })}
                    className="w-full h-9 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Company / Work Email <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={editUser.email || ''}
                    onChange={(e) => setEditUser({ ...editUser, email: e.target.value })}
                    className="w-full h-9 px-3 rounded-xl border border-blue-300 dark:border-blue-700 bg-blue-50/20 dark:bg-blue-950/20 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={editUser.phone || ''}
                    onChange={(e) => setEditUser({ ...editUser, phone: sanitizePhoneInput(e.target.value) })}
                    placeholder="+91 98765 43210"
                    className="w-full h-9 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Role Assignment
                  </label>
                  <select
                    value={editUser.role || 'HR'}
                    onChange={(e) => setEditUser({ ...editUser, role: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 font-semibold"
                  >
                    <option value="HR">HR</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    value={editUser.department || ''}
                    onChange={(e) => setEditUser({ ...editUser, department: e.target.value })}
                    className="w-full h-9 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Designation
                  </label>
                  <input
                    type="text"
                    value={editUser.designation || ''}
                    onChange={(e) => setEditUser({ ...editUser, designation: e.target.value })}
                    className="w-full h-9 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditUser(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          3. HR & MANAGER PERMISSION MODAL
         ───────────────────────────────────────────────────────────── */}
      {permissionModalUser && (
        <HRPermissionModal
          user={permissionModalUser}
          onClose={() => setPermissionModalUser(null)}
          onSave={(perms) => handleSavePermissions(permissionModalUser._id, perms)}
        />
      )}
    </div>
  );
};

// Grouped Permission Component
const HRPermissionModal = ({ user, onClose, onSave }) => {
  const initialPerms = user.permissions || {
    employee: { view: true, add: true, edit: true, delete: false, import: true },
    attendance: { view: true, edit: false, reports: true },
    leave: { view: true, approve: true, policies: false },
    payroll: { view: true, manage: false },
    reports: { view: true, export: true },
    calendar: { view: true, manage: true },
    documents: { view: true, upload: true }
  };

  const [permissions, setPermissions] = useState(initialPerms);

  const toggle = (group, key) => {
    setPermissions(prev => ({
      ...prev,
      [group]: {
        ...prev[group],
        [key]: !prev[group]?.[key]
      }
    }));
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="font-bold text-base text-slate-900 dark:text-white">Module Permissions — {user.name}</h3>
            <p className="text-xs text-slate-400 mt-0.5">Control granular module access for this management user.</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          {/* Employee Management */}
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col gap-2">
            <span className="font-bold text-slate-800 dark:text-slate-200">Employee Management</span>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input type="checkbox" checked={permissions.employee?.view || false} onChange={() => toggle('employee', 'view')} />
              <span>View Employees</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input type="checkbox" checked={permissions.employee?.add || false} onChange={() => toggle('employee', 'add')} />
              <span>Add Employees</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input type="checkbox" checked={permissions.employee?.edit || false} onChange={() => toggle('employee', 'edit')} />
              <span>Edit Employees</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input type="checkbox" checked={permissions.employee?.delete || false} onChange={() => toggle('employee', 'delete')} />
              <span>Delete Employees</span>
            </label>
          </div>

          {/* Attendance */}
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col gap-2">
            <span className="font-bold text-slate-800 dark:text-slate-200">Attendance</span>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input type="checkbox" checked={permissions.attendance?.view || false} onChange={() => toggle('attendance', 'view')} />
              <span>View Attendance</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input type="checkbox" checked={permissions.attendance?.edit || false} onChange={() => toggle('attendance', 'edit')} />
              <span>Edit Attendance (Adjustments)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input type="checkbox" checked={permissions.attendance?.reports || false} onChange={() => toggle('attendance', 'reports')} />
              <span>Attendance Reports</span>
            </label>
          </div>

          {/* Leave */}
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col gap-2">
            <span className="font-bold text-slate-800 dark:text-slate-200">Leave</span>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input type="checkbox" checked={permissions.leave?.view || false} onChange={() => toggle('leave', 'view')} />
              <span>View Leave Requests</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input type="checkbox" checked={permissions.leave?.approve || false} onChange={() => toggle('leave', 'approve')} />
              <span>Approve / Reject Leave</span>
            </label>
          </div>

          {/* Payroll & Reports */}
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col gap-2">
            <span className="font-bold text-slate-800 dark:text-slate-200">Payroll & Reports</span>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input type="checkbox" checked={permissions.payroll?.view || false} onChange={() => toggle('payroll', 'view')} />
              <span>View Payroll</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input type="checkbox" checked={permissions.reports?.view || false} onChange={() => toggle('reports', 'view')} />
              <span>Export & View Reports</span>
            </label>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 font-semibold hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            onClick={() => onSave(permissions)}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm"
          >
            Save Permissions
          </button>
        </div>
      </div>
    </div>
  );
};

export default HRManagementPage;
