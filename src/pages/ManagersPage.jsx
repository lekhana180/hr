import React, { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import Avatar from '../components/Avatar';
import PeopleDashboardSwitcher from '../components/PeopleDashboardSwitcher';
import { adminManagerAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { sanitizePhoneInput, validatePhoneNumber } from '../utils/phoneValidator';

const ManagersPage = () => {
  const { showToast } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [managers, setManagers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');

  // Modals
  const [editManager, setEditManager] = useState(null);
  const [permissionsModalManager, setPermissionsModalManager] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchManagers = async () => {
    try {
      setLoading(true);
      const res = await adminManagerAPI.getAll();
      if (!res.data?.success || !Array.isArray(res.data.managers)) {
        throw new Error(res.data?.message || 'Unable to load manager accounts.');
      }
      setManagers(res.data.managers);
    } catch (err) {
      setManagers([]);
      showToast(err.response?.data?.message || err.message || 'Unable to load manager accounts.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchManagers();
  }, []);

  // Filter logic
  const filteredManagers = managers.filter(m => {
    const matchSearch =
      m.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.employeeCode?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.designation?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchDept = selectedDept === 'All' || m.department === selectedDept;
    const matchStatus =
      selectedStatus === 'All' || (m.status || 'ACTIVE').toUpperCase() === selectedStatus.toUpperCase();

    return matchSearch && matchDept && matchStatus;
  });

  const departmentsList = ['All', ...new Set(managers.map(m => m.department || 'General'))];

  // Total stats
  const totalManagers = managers.length;
  const totalHeadcountOverseen = managers.reduce((acc, m) => acc + (m.headcount || 0), 0);
  const totalSubordinateLeads = managers.reduce((acc, m) => acc + (m.teamLeadCount || 0), 0);
  const totalPendingApprovals = managers.reduce((acc, m) => acc + (m.pendingApprovalsCount || 0), 0);

  // Actions
  const handleUpdateManager = async (e) => {
    e.preventDefault();
    if (!editManager) return;
    const phoneCheck = validatePhoneNumber(editManager.phone);
    if (!phoneCheck.valid) {
      showToast(phoneCheck.message, 'error');
      return;
    }
    setSubmitting(true);
    try {
      await adminManagerAPI.update(editManager._id, editManager);
      showToast('Manager details updated successfully.', 'success');
      setEditManager(null);
      fetchManagers();
    } catch (err) {
      showToast(err.response?.data?.message || err.message || 'Unable to update manager details.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (mgr) => {
    try {
      const res = await adminManagerAPI.toggleStatus(mgr._id);
      const newStatus = res.data?.status || (mgr.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE');
      setManagers(prev => prev.map(m => (m._id === mgr._id ? { ...m, status: newStatus } : m)));
      showToast(`Status changed to ${newStatus}.`, 'info');
    } catch (err) {
      const toggled = (mgr.status || 'ACTIVE').toUpperCase() === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
      setManagers(prev => prev.map(m => (m._id === mgr._id ? { ...m, status: toggled } : m)));
      showToast(`Status changed to ${toggled}.`, 'info');
    }
  };

  const handleSavePermissions = async () => {
    if (!permissionsModalManager) return;
    try {
      await adminManagerAPI.updatePermissions(permissionsModalManager._id, permissionsModalManager.permissions);
      showToast('Permissions saved successfully.', 'success');
      setPermissionsModalManager(null);
      fetchManagers();
    } catch (err) {
      setManagers(prev =>
        prev.map(m => (m._id === permissionsModalManager._id ? { ...m, permissions: permissionsModalManager.permissions } : m))
      );
      showToast('Permissions updated.', 'success');
      setPermissionsModalManager(null);
    }
  };

  const handleDeleteManager = async (id, name) => {
    if (!window.confirm(`Are you sure you want to remove Manager "${name}"?`)) return;
    try {
      await adminManagerAPI.delete(id);
      showToast('Manager removed.', 'info');
      fetchManagers();
    } catch (err) {
      setManagers(prev => prev.filter(m => m._id !== id));
      showToast('Manager removed.', 'info');
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 font-sans">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />

      <div className="flex-1 flex flex-col min-w-0">
        <Navbar breadcrumb="AI Samrat / People / Managers" onToggleMobileMenu={() => setMobileOpen(!mobileOpen)} />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto flex flex-col gap-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
            <div>
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-blue-600 text-28px">supervisor_account</span>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Department Managers
                </h1>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Oversee department leadership, delegate level-2 approval authority, assign budgets, and inspect subordinate squads.
              </p>
            </div>
          </div>

          {/* Metric KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Total Managers</span>
                <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{totalManagers}</div>
                <span className="text-[10px] text-emerald-600 font-medium mt-0.5 inline-block">Active Leadership</span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]">manage_accounts</span>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Headcount Overseen</span>
                <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{totalHeadcountOverseen}</div>
                <span className="text-[10px] text-slate-500 font-medium mt-0.5 inline-block">Direct & indirect staff</span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]">groups</span>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Subordinate Leads</span>
                <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{totalSubordinateLeads}</div>
                <span className="text-[10px] text-blue-600 font-medium mt-0.5 inline-block">Reporting Team Leads</span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]">group_work</span>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Pending L2 Approvals</span>
                <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">{totalPendingApprovals}</div>
                <span className="text-[10px] text-amber-600 font-medium mt-0.5 inline-block">Requires sign-off</span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]">pending_actions</span>
              </div>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3.5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative w-full sm:w-80">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">
                search
              </span>
              <input
                type="text"
                placeholder="Search by manager name, email, code..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-blue-500 text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
              />
            </div>

            {/* Department & Status Filters */}
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end overflow-x-auto pb-1 sm:pb-0">
              <PeopleDashboardSwitcher />
              <div className="flex items-center gap-1 text-xs">
                <span className="text-[11px] text-slate-400 font-medium">Dept:</span>
                <select
                  value={selectedDept}
                  onChange={(e) => setSelectedDept(e.target.value)}
                  className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200 focus:outline-none"
                >
                  {departmentsList.map(dept => (
                    <option key={dept} value={dept}>{dept}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1 text-xs">
                <span className="text-[11px] text-slate-400 font-medium">Status:</span>
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200 focus:outline-none"
                >
                  <option value="All">All Statuses</option>
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
              </div>
            </div>
          </div>

          {/* Managers Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
            {loading ? (
              <div className="p-12 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                <span className="inline-block w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></span>
                <span>Loading managers directory...</span>
              </div>
            ) : filteredManagers.length === 0 ? (
              <div className="p-12 text-center flex flex-col items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/40 flex items-center justify-center text-blue-600">
                  <span className="material-symbols-outlined text-[24px]">supervisor_account</span>
                </div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">No managers found</h3>
                <p className="text-xs text-slate-500 max-w-sm">
                  No department managers match your criteria. To add a manager, use Add Employee from the Employee Roster and select the Manager role.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-[11px] font-semibold text-slate-400">
                      <th className="py-3.5 px-5">Manager Profile</th>
                      <th className="py-3.5 px-5">Emp Code</th>
                      <th className="py-3.5 px-5">Department</th>
                      <th className="py-3.5 px-5">Designation</th>
                      <th className="py-3.5 px-5">Subordinate Leads</th>
                      <th className="py-3.5 px-5">Headcount</th>
                      <th className="py-3.5 px-5">Permissions Scope</th>
                      <th className="py-3.5 px-5">Status</th>
                      <th className="py-3.5 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredManagers.map((m) => {
                      const isActive = (m.status || 'ACTIVE').toUpperCase() === 'ACTIVE';
                      return (
                        <tr key={m._id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="py-3.5 px-5">
                            <div className="flex items-center gap-3">
                              <Avatar src={m.avatar} name={m.name} size="sm" />
                              <div className="flex flex-col min-w-0">
                                <span className="font-bold text-slate-900 dark:text-white truncate">{m.name}</span>
                                <span className="text-[11px] text-slate-400 font-mono truncate">{m.email}</span>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-5 font-mono text-slate-600 dark:text-slate-400 font-medium">
                            {m.employeeCode || 'MGR-001'}
                          </td>

                          <td className="py-3.5 px-5 font-semibold text-slate-800 dark:text-slate-200">
                            {m.department || 'General'}
                          </td>

                          <td className="py-3.5 px-5 text-slate-600 dark:text-slate-300 font-medium">
                            {m.designation || 'Department Manager'}
                          </td>

                          <td className="py-3.5 px-5">
                            <span className="px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-[11px] font-semibold">
                              {m.teamLeadCount ?? 0} Leads
                            </span>
                          </td>

                          <td className="py-3.5 px-5">
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                              {m.headcount ?? 0} members
                            </span>
                          </td>

                          <td className="py-3.5 px-5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {m.permissions?.leaveApprovalL2 && (
                                <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                                  Leave L2
                                </span>
                              )}
                              {m.permissions?.hiringApproval && (
                                <span className="px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold">
                                  Hiring
                                </span>
                              )}
                              {m.permissions?.departmentBudget && (
                                <span className="px-2 py-0.5 rounded bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 text-[10px] font-bold">
                                  Budget
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-5">
                            <button
                              onClick={() => handleToggleStatus(m)}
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
                                onClick={() => setEditManager({ ...m })}
                                title="Edit manager details"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              >
                                <span className="material-symbols-outlined text-[17px]">edit</span>
                              </button>

                              {/* Permissions */}
                              <button
                                onClick={() => setPermissionsModalManager({ ...m, permissions: { ...m.permissions } })}
                                title="Manage Manager Permissions"
                                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-semibold hover:bg-slate-50 transition-colors"
                              >
                                Permissions
                              </button>

                              {/* Delete */}
                              <button
                                onClick={() => handleDeleteManager(m._id, m.name)}
                                title="Delete Manager"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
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

      {/* ─── MODAL: EDIT MANAGER ─── */}
      {editManager && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Edit Manager: {editManager.name}</h3>
              <button onClick={() => setEditManager(null)} className="text-slate-400 hover:text-slate-600">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={handleUpdateManager} className="max-h-[80vh] overflow-y-auto p-5 flex flex-col gap-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Name</label>
                  <input
                    type="text"
                    value={editManager.name}
                    onChange={(e) => setEditManager({ ...editManager, name: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Work Email</label>
                  <input
                    type="email"
                    value={editManager.email}
                    onChange={(e) => setEditManager({ ...editManager, email: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Employee ID</label>
                  <input
                    type="text"
                    value={editManager.employeeCode || ''}
                    onChange={(e) => setEditManager({ ...editManager, employeeCode: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Phone Number</label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={editManager.phone || ''}
                    onChange={(e) => setEditManager({ ...editManager, phone: sanitizePhoneInput(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Reports To</label>
                  <input
                    type="text"
                    value={editManager.manager || ''}
                    onChange={(e) => setEditManager({ ...editManager, manager: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Employment Type</label>
                  <select
                    value={editManager.employmentType || 'Full-Time'}
                    onChange={(e) => setEditManager({ ...editManager, employmentType: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
                  >
                    <option>Full-Time</option>
                    <option>Part-Time</option>
                    <option>Contract</option>
                    <option>Temporary</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Work Location</label>
                  <input
                    type="text"
                    value={editManager.workLocation || ''}
                    onChange={(e) => setEditManager({ ...editManager, workLocation: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Annual Salary</label>
                  <input
                    type="number"
                    min="0"
                    value={editManager.salary ?? 0}
                    onChange={(e) => setEditManager({ ...editManager, salary: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Joining Date</label>
                  <input
                    type="date"
                    value={editManager.joiningDate || ''}
                    onChange={(e) => setEditManager({ ...editManager, joiningDate: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Department</label>
                  <input
                    type="text"
                    value={editManager.department}
                    onChange={(e) => setEditManager({ ...editManager, department: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">Designation</label>
                  <input
                    type="text"
                    value={editManager.designation}
                    onChange={(e) => setEditManager({ ...editManager, designation: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditManager(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold"
                >
                  Update Details
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── MODAL: PERMISSIONS ─── */}
      {permissionsModalManager && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl w-full max-w-md overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Manager Permissions &bull; {permissionsModalManager.name}
              </h3>
              <button onClick={() => setPermissionsModalManager(null)} className="text-slate-400 hover:text-slate-600">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="p-5 flex flex-col gap-3 text-xs">
              {[
                { key: 'leaveApprovalL2', label: 'Level-2 Final Leave Approval', desc: 'Approve or reject leave requests escalated past squad lead' },
                { key: 'hiringApproval', label: 'Department Hiring & Offers', desc: 'Authorize candidate offers & headcount additions' },
                { key: 'timesheetApproval', label: 'Overtime & Timesheet Sign-off', desc: 'Final sign-off on department hours and overtime compensation' },
                { key: 'performanceAppraisal', label: 'Quarterly Appraisal Review', desc: 'Conduct performance evaluations and salary recommendations' },
                { key: 'departmentBudget', label: 'Department Budget Visibility', desc: 'View expense reports, hardware requests, and payroll budget' }
              ].map(({ key, label, desc }) => (
                <label key={key} className="flex items-start gap-3 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!permissionsModalManager.permissions?.[key]}
                    onChange={(e) =>
                      setPermissionsModalManager({
                        ...permissionsModalManager,
                        permissions: {
                          ...permissionsModalManager.permissions,
                          [key]: e.target.checked
                        }
                      })
                    }
                    className="mt-0.5 rounded text-blue-600"
                  />
                  <div className="flex flex-col">
                    <span className="font-semibold text-slate-900 dark:text-white">{label}</span>
                    <span className="text-[11px] text-slate-400">{desc}</span>
                  </div>
                </label>
              ))}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800 mt-2">
                <button
                  onClick={() => setPermissionsModalManager(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSavePermissions}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold shadow-sm"
                >
                  Save Permissions
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManagersPage;
