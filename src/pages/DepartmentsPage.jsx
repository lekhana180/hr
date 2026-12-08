import React, { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import Avatar from '../components/Avatar';
import { departmentAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const DepartmentsPage = () => {
  const { showToast, user } = useAuth();
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [newDept, setNewDept] = useState({ name: '', code: '', headName: '', budget: 50000, description: '' });
  const [editingDept, setEditingDept] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [actionId, setActionId] = useState(null);
  const [expandedDeptId, setExpandedDeptId] = useState(null);

  const canManage = ['ADMIN', 'HR', 'HR ADMIN', 'HR_ADMIN'].includes((user?.role || '').toUpperCase());
  const isAdmin = ['ADMIN', 'Admin'].includes(user?.role || '');

  useEffect(() => {
    loadDepartments();
  }, []);

  const loadDepartments = async () => {
    setLoading(true);
    try {
      const res = await departmentAPI.getAll();
      if (res.data?.success) {
        setDepartments(res.data.departments || []);
      }
    } catch (err) {
      console.error(err);
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateDepartment = async (e) => {
    e.preventDefault();
    if (!newDept.name.trim()) return;
    setSubmitting(true);
    try {
      const res = await departmentAPI.create(newDept);
      if (res.data?.success) {
        showToast(`Department "${newDept.name}" created successfully.`, 'success');
        setModalOpen(false);
        setNewDept({ name: '', code: '', headName: '', budget: 50000, description: '' });
        loadDepartments();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEdit = (dept) => {
    setEditingDept({
      _id: dept._id,
      name: dept.name || '',
      code: dept.code || '',
      headName: dept.headName || '',
      budget: dept.budget || 50000,
      description: dept.description || '',
      status: dept.status || 'ACTIVE'
    });
    setEditModalOpen(true);
  };

  const handleUpdateDepartment = async (e) => {
    e.preventDefault();
    if (!editingDept || !editingDept.name.trim()) return;
    setSubmitting(true);
    try {
      const res = await departmentAPI.update(editingDept._id, editingDept);
      if (res.data?.success) {
        showToast(`Department "${editingDept.name}" updated successfully.`, 'success');
        setEditModalOpen(false);
        setEditingDept(null);
        loadDepartments();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (dept) => {
    setActionId(dept._id);
    try {
      const res = await departmentAPI.toggleStatus(dept._id);
      if (res.data?.success) {
        const newStatus = res.data.department.status;
        showToast(`Department "${dept.name}" marked as ${newStatus}.`, 'success');
        loadDepartments();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setActionId(null);
    }
  };

  const handleDeleteDepartment = async (dept) => {
    const staffCount = dept.headcount ?? dept.employeeCount ?? 0;
    if (staffCount > 0) {
      showToast(`Cannot delete "${dept.name}": ${staffCount} employee(s) assigned. Deactivate or reassign them first.`, 'warning');
      return;
    }

    if (!window.confirm(`Are you sure you want to permanently delete department "${dept.name}"? This action cannot be undone.`)) {
      return;
    }

    setActionId(dept._id);
    try {
      const res = await departmentAPI.delete(dept._id);
      if (res.data?.success) {
        showToast(res.data.message || `Department "${dept.name}" deleted.`, 'success');
        loadDepartments();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setActionId(null);
    }
  };

  const totalStaff = departments.reduce((acc, d) => acc + (d.staff ? d.staff.length : (d.headcount ?? d.employeeCount ?? 0)), 0);
  const activeCount = departments.filter(d => (d.status || 'ACTIVE') === 'ACTIVE').length;

  return (
    <div className="flex min-h-screen lg:h-screen bg-slate-50 dark:bg-slate-950 font-sans lg:overflow-hidden">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-hidden">
        <Navbar
          breadcrumb="AI Samrat / Departments"
          onToggleMobileMenu={() => setMobileOpen(prev => !prev)}
        />

        <main className="p-6 lg:p-10 flex flex-col gap-6 max-w-7xl w-full mx-auto flex-1 min-h-0 lg:overflow-y-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Department Management
              </h1>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1 block">
                {activeCount} Active Departments ({departments.length} Total) · {totalStaff} Total Staff
              </span>
            </div>

            {canManage && (
              <button
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-md shadow-blue-600/20 transition-all cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-[16px]">add</span>
                <span>+ Add Department</span>
              </button>
            )}
          </div>

          {loading ? (
            <div className="flex items-center justify-center p-12 text-slate-400 text-xs">
              <span className="inline-block w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mr-2"></span>
              Loading departments...
            </div>
          ) : departments.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-12 text-center flex flex-col items-center justify-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center">
                <span className="material-symbols-outlined text-[26px]">apartment</span>
              </div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">No departments found</h3>
              <p className="text-xs text-slate-500 max-w-sm">
                Get started by creating your organization's departments to organize employees and reporting hierarchies.
              </p>
              {canManage && (
                <button
                  onClick={() => setModalOpen(true)}
                  className="mt-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors"
                >
                  Create First Department
                </button>
              )}
            </div>
          ) : (
            /* Department Cards Grid */
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {departments.map((dept) => {
                const isActive = (dept.status || 'ACTIVE') === 'ACTIVE';
                const staffCount = dept.headcount ?? dept.employeeCount ?? 0;
                const isWorking = actionId === dept._id;

                return (
                  <div
                    key={dept._id || dept.id}
                    className={`bg-white dark:bg-slate-900 border rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between gap-4 ${
                      isActive ? 'border-slate-200/90 dark:border-slate-800' : 'border-amber-200 dark:border-amber-900/40 opacity-80 bg-amber-50/20'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-bold text-base text-slate-900 dark:text-white">
                              {dept.name}
                            </h3>
                            {dept.code && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                {dept.code}
                              </span>
                            )}
                          </div>
                          {dept.description && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                              {dept.description}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-col items-end gap-1">
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            staffCount > 0
                              ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                          }`}>
                            {staffCount} Staff
                          </span>
                          <span className={`text-[10px] font-semibold uppercase tracking-wider ${
                            isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                          }`}>
                            {dept.status || 'ACTIVE'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 pt-3 mt-3 border-t border-slate-100 dark:border-slate-800/80">
                        <Avatar src={dept.leadAvatar} name={dept.headName || 'Lead'} size="sm" />
                        <div className="flex flex-col">
                          <span className="text-[11px] text-slate-400">Department Lead</span>
                          <span className="text-xs font-semibold text-slate-900 dark:text-white">
                            {dept.headName || 'Not Assigned'}
                          </span>
                        </div>
                        {dept.budget > 0 && (
                          <div className="ml-auto text-right">
                            <span className="text-[11px] text-slate-400 block">Annual Budget</span>
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                              ₹{dept.budget.toLocaleString('en-IN')}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Department Team Members / Staff List */}
                      <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                            <span className="material-symbols-outlined text-[14px] text-blue-600">group</span>
                            <span>Staff ({staffCount})</span>
                          </span>
                          {staffCount > 0 ? (
                            <button
                              type="button"
                              onClick={() => setExpandedDeptId(expandedDeptId === dept._id ? null : dept._id)}
                              className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline font-semibold cursor-pointer"
                            >
                              {expandedDeptId === dept._id ? 'Collapse' : 'View Staff'}
                            </button>
                          ) : (
                            <span className="text-[10px] text-slate-400 italic">No assigned staff</span>
                          )}
                        </div>

                        {expandedDeptId === dept._id && staffCount > 0 && (
                          <div className="flex flex-col gap-2 pt-1 max-h-48 overflow-y-auto pr-1">
                            {dept.staff.map(member => (
                              <div
                                key={member._id}
                                className="flex items-center gap-2.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 max-w-full min-w-0"
                              >
                                <Avatar src={member.avatar} name={member.name} size="sm" className="shrink-0" />
                                <div className="flex flex-col min-w-0 flex-1">
                                  <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                    {member.name}
                                  </span>
                                  <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    {member.designation || 'Staff'}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Admin Action Controls */}
                    {canManage && (
                      <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs">
                        <button
                          onClick={() => handleOpenEdit(dept)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 font-medium transition-colors"
                        >
                          <span className="material-symbols-outlined text-[15px]">edit</span>
                          <span>Edit</span>
                        </button>

                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleToggleStatus(dept)}
                            disabled={isWorking}
                            className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                              isActive
                                ? 'text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                                : 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                            }`}
                          >
                            {isActive ? 'Deactivate' : 'Activate'}
                          </button>

                          {isAdmin && (
                            <button
                              onClick={() => handleDeleteDepartment(dept)}
                              disabled={isWorking}
                              className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                              title={staffCount > 0 ? "Cannot delete department with active staff" : "Delete department"}
                            >
                              <span className="material-symbols-outlined text-[16px]">delete</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </main>
      </div>

      {/* Add Department Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">Add New Department</h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <form onSubmit={handleCreateDepartment} className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Department Name *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newDept.name}
                  onChange={(e) => setNewDept({ ...newDept, name: e.target.value })}
                  placeholder="e.g. Engineering, Marketing, Finance"
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Department Code
                  </label>
                  <input
                    type="text"
                    value={newDept.code}
                    onChange={(e) => setNewDept({ ...newDept, code: e.target.value.toUpperCase() })}
                    placeholder="e.g. ENG"
                    maxLength={10}
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs font-mono uppercase text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Budget (Annual USD)
                  </label>
                  <input
                    type="number"
                    value={newDept.budget}
                    onChange={(e) => setNewDept({ ...newDept, budget: Number(e.target.value) })}
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Department Lead / Head Name
                </label>
                <input
                  type="text"
                  value={newDept.headName}
                  onChange={(e) => setNewDept({ ...newDept, headName: e.target.value })}
                  placeholder="e.g. Marcus Vance"
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={newDept.description}
                  onChange={(e) => setNewDept({ ...newDept, description: e.target.value })}
                  placeholder="Department scope and primary functions..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors disabled:opacity-50"
                >
                  {submitting ? 'Creating...' : 'Create Department'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Department Modal */}
      {editModalOpen && editingDept && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">Edit Department</h3>
              <button
                onClick={() => { setEditModalOpen(false); setEditingDept(null); }}
                className="text-slate-400 hover:text-slate-600"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <form onSubmit={handleUpdateDepartment} className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Department Name *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={editingDept.name}
                  onChange={(e) => setEditingDept({ ...editingDept, name: e.target.value })}
                  placeholder="e.g. Engineering"
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Department Code
                  </label>
                  <input
                    type="text"
                    value={editingDept.code}
                    onChange={(e) => setEditingDept({ ...editingDept, code: e.target.value.toUpperCase() })}
                    placeholder="e.g. ENG"
                    maxLength={10}
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs font-mono uppercase text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Status
                  </label>
                  <select
                    value={editingDept.status}
                    onChange={(e) => setEditingDept({ ...editingDept, status: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="INACTIVE">INACTIVE</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Department Lead
                  </label>
                  <input
                    type="text"
                    value={editingDept.headName}
                    onChange={(e) => setEditingDept({ ...editingDept, headName: e.target.value })}
                    placeholder="e.g. Marcus Vance"
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Budget (Annual USD)
                  </label>
                  <input
                    type="number"
                    value={editingDept.budget}
                    onChange={(e) => setEditingDept({ ...editingDept, budget: Number(e.target.value) })}
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={editingDept.description}
                  onChange={(e) => setEditingDept({ ...editingDept, description: e.target.value })}
                  placeholder="Department scope and primary functions..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => { setEditModalOpen(false); setEditingDept(null); }}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default DepartmentsPage;
