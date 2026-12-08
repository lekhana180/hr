import React, { useState, useEffect, useMemo } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import { useAuth } from '../context/AuthContext';
import { taskAPI } from '../services/api';

const STATUS_OPTIONS = ['Todo', 'In Progress', 'In Review', 'Done'];

const normalizeTask = (t) => {
  const doc = t._doc || {};
  return {
    _id: t._id || doc._id,
    title: t.title || doc.title || '',
    description: t.description || doc.description || '',
    assignedTo: t.assignedTo || doc.assignedTo || '',
    assigneeName: t.assigneeName || doc.assigneeName || '',
    assigneeAvatar: t.assigneeAvatar || doc.assigneeAvatar || '',
    assigneeRole: t.assigneeRole || doc.assigneeRole || '',
    squadName: t.squadName || doc.squadName || '',
    priority: t.priority || doc.priority || 'Medium',
    status: t.status || doc.status || 'Todo',
    dueDate: t.dueDate || doc.dueDate || '',
    createdAt: t.createdAt || doc.createdAt || '',
    updatedAt: t.updatedAt || doc.updatedAt || ''
  };
};

const TasksPage = () => {
  const { user, showToast } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  const fetchTasks = async () => {
    setLoading(true);
    try {
      const res = await taskAPI.getAll();
      if (res.data?.success) {
        const raw = res.data.tasks || [];
        const normalized = raw.map(normalizeTask);
        // Strict isolation: only show tasks assigned to this logged-in employee
        const myTasks = normalized.filter(t =>
          (user?._id && String(t.assignedTo) === String(user._id)) ||
          (user?.employeeCode && String(t.assignedTo) === String(user.employeeCode)) ||
          (user?.name && t.assigneeName && t.assigneeName.toLowerCase() === user.name.toLowerCase())
        );
        setTasks(myTasks);
      }
    } catch (err) {
      console.error('Error fetching tasks:', err);
      showToast(err.response?.data?.message || err.message || 'Failed to fetch tasks.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, [user]);

  const handleStatusChange = async (taskId, newStatus) => {
    setUpdatingId(taskId);
    try {
      const res = await taskAPI.updateStatus(taskId, newStatus);
      if (res.data?.success) {
        showToast(`Task status updated to "${newStatus}"!`, 'success');
        // Refresh task list after status update
        await fetchTasks();
      } else {
        throw new Error(res.data?.message || 'Failed to update task status.');
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message || 'Error updating task status.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  // Status mapping for filter tabs
  const filteredTasks = useMemo(() => {
    return tasks.filter(t => {
      // 1. Status Filter
      if (statusFilter === 'Pending') {
        if (t.status !== 'Todo' && t.status !== 'To Do') return false;
      } else if (statusFilter === 'In Progress') {
        if (t.status !== 'In Progress' && t.status !== 'In Review') return false;
      } else if (statusFilter === 'Completed') {
        if (t.status !== 'Done' && t.status !== 'Completed') return false;
      }

      // 2. Search Query (Title, Project name, or Description)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const titleMatch = t.title?.toLowerCase().includes(q);
        const descMatch = t.description?.toLowerCase().includes(q);
        const squadMatch = t.squadName?.toLowerCase().includes(q);
        if (!titleMatch && !descMatch && !squadMatch) return false;
      }

      return true;
    });
  }, [tasks, statusFilter, searchQuery]);

  // Priority color badges
  const getPriorityBadgeClass = (priority) => {
    switch (priority) {
      case 'Critical':
        return 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800';
      case 'High':
        return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800';
      case 'Medium':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800';
      case 'Low':
      default:
        return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700';
    }
  };

  // Status badge classes
  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'Done':
      case 'Completed':
        return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
      case 'In Review':
        return 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200 dark:border-purple-800';
      case 'In Progress':
        return 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800';
      case 'Todo':
      case 'To Do':
      default:
        return 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800';
    }
  };

  // Counts for summary cards
  const pendingCount = tasks.filter(t => t.status === 'Todo' || t.status === 'To Do').length;
  const inProgressCount = tasks.filter(t => t.status === 'In Progress' || t.status === 'In Review').length;
  const completedCount = tasks.filter(t => t.status === 'Done' || t.status === 'Completed').length;

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 font-sans">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          breadcrumb="Employee Portal / My Tasks"
          onToggleMobileMenu={() => setMobileOpen(prev => !prev)}
        />

        <main className="p-6 lg:p-10 flex flex-col gap-6 max-w-7xl w-full mx-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-4">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  My Assigned Project Tasks
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                  {tasks.length} {tasks.length === 1 ? 'Task' : 'Tasks'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                View, track, and update status for deliverables and project tasks assigned by your Team Leader.
              </p>
            </div>

            {/* Quick Refresh Button */}
            <button
              onClick={fetchTasks}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 shadow-sm transition disabled:opacity-50"
              title="Refresh task list"
            >
              <span className={`material-symbols-outlined text-[16px] ${loading ? 'animate-spin' : ''}`}>
                refresh
              </span>
              <span>Refresh</span>
            </button>
          </div>

          {/* Metric Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Total Assigned
              </span>
              <span className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {tasks.length}
              </span>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col">
              <span className="text-[11px] font-semibold text-amber-500 uppercase tracking-wider">
                Pending / To Do
              </span>
              <span className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
                {pendingCount}
              </span>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col">
              <span className="text-[11px] font-semibold text-blue-500 uppercase tracking-wider">
                In Progress
              </span>
              <span className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">
                {inProgressCount}
              </span>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col">
              <span className="text-[11px] font-semibold text-emerald-500 uppercase tracking-wider">
                Completed
              </span>
              <span className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                {completedCount}
              </span>
            </div>
          </div>

          {/* Filters & Search Toolbar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            {/* Filter Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              {[
                { id: 'All', label: 'All Tasks', count: tasks.length },
                { id: 'Pending', label: 'Pending', count: pendingCount },
                { id: 'In Progress', label: 'In Progress', count: inProgressCount },
                { id: 'Completed', label: 'Completed', count: completedCount }
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                    statusFilter === tab.id
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                    statusFilter === tab.id
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}>
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>

            {/* Search Input */}
            <div className="relative w-full sm:w-72">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-slate-400 pointer-events-none">
                search
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tasks, project..."
                className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <span className="material-symbols-outlined text-[16px]">close</span>
                </button>
              )}
            </div>
          </div>

          {/* Task List / Content View */}
          {loading ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-12 text-center flex flex-col items-center justify-center gap-3">
              <span className="w-7 h-7 border-2 border-blue-600/30 border-t-blue-600 rounded-full animate-spin"></span>
              <span className="text-xs text-slate-500 font-medium">Loading your assigned tasks...</span>
            </div>
          ) : tasks.length === 0 ? (
            /* Proper Empty State: No tasks assigned */
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-12 text-center flex flex-col items-center justify-center gap-3 shadow-sm">
              <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center">
                <span className="material-symbols-outlined text-[32px]">task_alt</span>
              </div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white">
                No Project Tasks Assigned
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                You currently have no project tasks assigned by your Team Leader{user?.manager ? ` (${user.manager})` : ''}. When project tasks are assigned to you, they will appear here.
              </p>
            </div>
          ) : filteredTasks.length === 0 ? (
            /* Empty Filter Match */
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-8 text-center flex flex-col items-center justify-center gap-2">
              <span className="material-symbols-outlined text-[28px] text-slate-400">filter_list_off</span>
              <h4 className="font-semibold text-sm text-slate-800 dark:text-slate-200">
                No matching tasks found
              </h4>
              <p className="text-xs text-slate-400">
                Try selecting a different filter or clearing your search query.
              </p>
              <button
                onClick={() => { setStatusFilter('All'); setSearchQuery(''); }}
                className="mt-2 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 transition"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            /* Task Cards Grid */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredTasks.map((t) => (
                <div
                  key={t._id}
                  className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-4 hover:border-slate-300 dark:hover:border-slate-700 transition"
                >
                  <div className="flex flex-col gap-3">
                    {/* Top Row: Project Badge & Priority */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      {t.squadName ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                          <span className="material-symbols-outlined text-[14px] text-blue-600">rocket_launch</span>
                          <span>{t.squadName}</span>
                        </span>
                      ) : <span />}

                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getPriorityBadgeClass(t.priority)}`}>
                        {t.priority} Priority
                      </span>
                    </div>

                    {/* Title & Description */}
                    <div>
                      <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white leading-snug">
                        {t.title}
                      </h3>
                      {t.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-3">
                          {t.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Task Meta Details Grid */}
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-col gap-3 text-xs">
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      {/* Assigned By */}
                      <div>
                        <span className="text-slate-400 block font-medium">Assigned By (TL)</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {t.assignedByName || user?.manager || 'Team Leader'}
                        </span>
                      </div>

                      {/* Deadline */}
                      <div>
                        <span className="text-slate-400 block font-medium">Deadline</span>
                        <span className="font-semibold font-mono text-slate-800 dark:text-slate-200 flex items-center gap-1">
                          <span className="material-symbols-outlined text-[13px] text-slate-400">event</span>
                          <span>{t.dueDate || 'Not specified'}</span>
                        </span>
                      </div>

                      {/* Assigned Date */}
                      <div>
                        <span className="text-slate-400 block font-medium">Assigned Date</span>
                        <span className="font-mono text-slate-600 dark:text-slate-400">
                          {t.createdAt ? new Date(t.createdAt).toLocaleDateString() : 'Recent'}
                        </span>
                      </div>

                      {/* Current Status Pill */}
                      <div>
                        <span className="text-slate-400 block font-medium">Current Status</span>
                        <span className={`inline-flex items-center px-2 py-0.2 rounded-full text-[10px] font-semibold border ${getStatusBadgeClass(t.status)}`}>
                          {t.status}
                        </span>
                      </div>
                    </div>

                    {/* Status Update Control Row */}
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between gap-3">
                      <span className="text-[11px] font-semibold text-slate-500">
                        Update Task Status:
                      </span>
                      <div className="relative">
                        <select
                          disabled={updatingId === t._id}
                          value={t.status}
                          onChange={(e) => handleStatusChange(t._id, e.target.value)}
                          className={`h-8 pl-3 pr-7 rounded-xl text-xs font-semibold border appearance-none cursor-pointer transition focus:outline-none ${getStatusBadgeClass(t.status)} ${
                            updatingId === t._id ? 'opacity-50 pointer-events-none' : ''
                          }`}
                        >
                          <option value="Todo">Todo / To Do</option>
                          <option value="In Progress">In Progress</option>
                          <option value="In Review">In Review</option>
                          <option value="Done">Done / Completed</option>
                        </select>
                        <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-[16px] pointer-events-none">
                          expand_more
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default TasksPage;
