import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { leaveAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSearchParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import Avatar from '../components/Avatar';
import ApplyLeaveModal from '../components/ApplyLeaveModal';

const BALANCE_CATEGORIES = [
  { key: 'annual', label: 'Annual Leave', icon: 'beach_access', color: 'text-blue-600', bar: 'bg-blue-600', bg: 'bg-blue-50 dark:bg-blue-950/40', allowance: 18 },
  { key: 'sick', label: 'Sick Leave', icon: 'medical_services', color: 'text-rose-600', bar: 'bg-rose-500', bg: 'bg-rose-50 dark:bg-rose-950/40', allowance: 10 },
  { key: 'casual', label: 'Casual Leave', icon: 'coffee', color: 'text-amber-600', bar: 'bg-amber-500', bg: 'bg-amber-50 dark:bg-amber-950/40', allowance: 6 },
  { key: 'maternity', label: 'Parental / Maternity', icon: 'family_restroom', color: 'text-emerald-600', bar: 'bg-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-950/40', allowance: 90 }
];

const getStatusBadgeClass = (status) => {
  if (status === 'Approved') return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300';
  if (status === 'Rejected') return 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300';
  if (status === 'Cancelled') return 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300';
  return 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300';
};

const getCurrentFinancialYear = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth(); // 0-based: April is 3
  const startYear = month >= 3 ? year : year - 1;
  return `${startYear}-${String(startYear + 1).slice(-2)}`;
};

const getFinancialYearBounds = (fy) => {
  const match = String(fy || '').match(/^(\d{4})-(\d{2})$/);
  if (!match) return { start: '', end: '' };
  const startYear = Number(match[1]);
  const endYear = startYear + 1;
  return { start: `${startYear}-04-01`, end: `${endYear}-03-31` };
};

const getFinancialYearOptions = () => {
  const currentStart = Number(getCurrentFinancialYear().split('-')[0]);
  return [currentStart - 1, currentStart, currentStart + 1].map(
    (y) => `${y}-${String(y + 1).slice(-2)}`
  );
};

const formatHolidayDate = (dateStr) => {
  if (!dateStr) return '—';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
};

const getHolidayDayParts = (dateStr) => {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return { month: '—', day: '—', weekday: '—' };
  return {
    month: parsed.toLocaleDateString('en-US', { month: 'short' }).toUpperCase(),
    day: String(parsed.getDate()).padStart(2, '0'),
    weekday: parsed.toLocaleDateString('en-US', { weekday: 'long' })
  };
};

const LeavePage = () => {
  const { showToast, user } = useAuth();
  const [searchParams] = useSearchParams();

  const canApproveLeaves = useMemo(() => {
    const role = (user?.role || '').toUpperCase();
    return (
      role === 'SUPER_ADMIN' ||
      role === 'ADMIN' ||
      role.includes('HR') ||
      role.includes('MANAGER') ||
      role.includes('LEAD')
    );
  }, [user]);

  const canManageHolidays = useMemo(() => {
    const role = (user?.role || '').toUpperCase();
    return role === 'SUPER_ADMIN' || role === 'ADMIN' || role.includes('HR');
  }, [user]);

  const [activeTab, setActiveTab] = useState(
    searchParams.get('tab') || (canApproveLeaves ? 'requests' : 'my-leaves')
  ); // 'my-leaves' | 'balance' | 'holidays' | 'requests'
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [leaves, setLeaves] = useState([]);
  const [myLeavesHistory, setMyLeavesHistory] = useState([]);
  const [balance, setBalance] = useState({ annual: 18, sick: 10, casual: 6, maternity: 90 });
  const [usedBalance, setUsedBalance] = useState({ annual: 0, sick: 0, casual: 0, maternity: 0 });
  const [pendingBalance, setPendingBalance] = useState({ annual: 0, sick: 0, casual: 0, maternity: 0 });
  const [holidays, setHolidays] = useState([]);

  // Filters
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || 'All');
  const [myStatusFilter, setMyStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [selectedLeave, setSelectedLeave] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  const fyOptions = useMemo(() => getFinancialYearOptions(), []);
  const [selectedFY, setSelectedFY] = useState(getCurrentFinancialYear);
  const [holidayViewMode, setHolidayViewMode] = useState('cards'); // 'cards' | 'list'

  const [showHolidayModal, setShowHolidayModal] = useState(false);
  const [modalFY, setModalFY] = useState(getCurrentFinancialYear);
  const [holidayRows, setHolidayRows] = useState(() => {
    const defaultDate = new Date().toISOString().split('T')[0];
    return [{ title: '', date: defaultDate, type: 'Mandatory', description: '' }];
  });

  // Synchronize tab based on role
  useEffect(() => {
    if (!canApproveLeaves && activeTab === 'requests') {
      setActiveTab('my-leaves');
    }
  }, [canApproveLeaves, activeTab]);

  const isToday = searchParams.get('today') === 'true';

  useEffect(() => {
    const qStatus = searchParams.get('status');
    if (qStatus) {
      const formatted = qStatus.charAt(0).toUpperCase() + qStatus.slice(1).toLowerCase();
      setStatusFilter(formatted);
      setActiveTab('requests');
    }
  }, [searchParams]);

  const fetchAllLeaveData = useCallback(async () => {
    setLoading(true);
    try {
      const [allRes, balRes, holRes] = await Promise.all([
        leaveAPI.getAll().catch(() => ({ data: { leaves: [] } })),
        leaveAPI.getMyBalance().catch(() => ({ data: {} })),
        leaveAPI.getHolidays(selectedFY !== 'ALL' ? { fy: selectedFY } : undefined).catch(() => ({ data: { holidays: [] } }))
      ]);

      if (allRes.data?.success) {
        setLeaves(allRes.data.leaves || []);
      }
      if (balRes.data?.success) {
        if (balRes.data.balance) setBalance(balRes.data.balance);
        if (balRes.data.used) setUsedBalance(balRes.data.used);
        if (balRes.data.pending) setPendingBalance(balRes.data.pending);
        setMyLeavesHistory(balRes.data.history || []);
      }
      if (holRes.data?.success) {
        setHolidays(holRes.data.holidays || []);
      }
    } catch (err) {
      console.error('Failed to load leave management data:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedFY]);

  useEffect(() => {
    fetchAllLeaveData();
  }, [fetchAllLeaveData]);

  const handleApprove = async (id, name) => {
    setSubmitting(true);
    try {
      const res = await leaveAPI.approve(id);
      if (res.data?.success) {
        showToast(`Approved leave request for ${name}.`, 'success');
        await fetchAllLeaveData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setSubmitting(true);
    try {
      const res = await leaveAPI.reject(rejectTarget._id, rejectReason.trim() || 'Not approved by management');
      if (res.data?.success) {
        showToast(`Rejected leave request for ${rejectTarget.userName}.`, 'info');
        setRejectTarget(null);
        setRejectReason('');
        await fetchAllLeaveData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openAddHolidayListModal = () => {
    const targetFY = selectedFY !== 'ALL' ? selectedFY : getCurrentFinancialYear();
    const bounds = getFinancialYearBounds(targetFY);
    const today = new Date().toISOString().split('T')[0];
    const defaultDate = today >= bounds.start && today <= bounds.end ? today : bounds.start;
    setModalFY(targetFY);
    setHolidayRows([{ title: '', date: defaultDate, type: 'Mandatory', description: '' }]);
    setShowHolidayModal(true);
  };

  const handleModalFYChange = (nextFY) => {
    setModalFY(nextFY);
    const bounds = getFinancialYearBounds(nextFY);
    setHolidayRows((prev) =>
      prev.map((row) => ({
        ...row,
        date: row.date >= bounds.start && row.date <= bounds.end ? row.date : bounds.start
      }))
    );
  };

  const handleAddHolidayRow = () => {
    const bounds = getFinancialYearBounds(modalFY);
    setHolidayRows((prev) => [
      ...prev,
      { title: '', date: bounds.start, type: 'Mandatory', description: '' }
    ]);
  };

  const handleUpdateHolidayRow = (index, field, value) => {
    setHolidayRows((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  };

  const handleRemoveHolidayRow = (index) => {
    setHolidayRows((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== index) : prev));
  };

  const handleCreateHolidaysBulk = async (e) => {
    e.preventDefault();
    const validRows = holidayRows.filter((r) => r.title.trim() && r.date);
    if (validRows.length === 0) {
      showToast('Please enter at least one holiday name and date.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await leaveAPI.createHolidaysBulk({
        financialYear: modalFY,
        holidays: validRows
      });
      if (res.data?.success) {
        showToast(res.data.message || `Added ${validRows.length} holiday(s) for FY ${modalFY}.`, 'success');
        setShowHolidayModal(false);
        if (selectedFY !== 'ALL' && selectedFY !== modalFY) {
          setSelectedFY(modalFY);
        } else {
          await fetchAllLeaveData();
        }
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save holiday list.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteHoliday = async (holiday) => {
    try {
      const res = await leaveAPI.deleteHoliday(holiday._id);
      if (res.data?.success) {
        showToast(`Removed holiday "${holiday.title}".`, 'info');
        await fetchAllLeaveData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to delete holiday.', 'error');
    }
  };

  const myLeaves = useMemo(() => {
    const base = myLeavesHistory.length > 0
      ? myLeavesHistory
      : leaves.filter((l) => String(l.userId) === String(user?._id) || l.userEmail === user?.email);
    if (myStatusFilter === 'All') return base;
    return base.filter((l) => (l.status || '').toLowerCase() === myStatusFilter.toLowerCase());
  }, [myLeavesHistory, leaves, user, myStatusFilter]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leaves.filter((l) => {
      const matchesStatus = statusFilter === 'All' || (l.status || '').toLowerCase() === statusFilter.toLowerCase();
      const matchesQuery =
        !q ||
        (l.userName || '').toLowerCase().includes(q) ||
        (l.department || '').toLowerCase().includes(q) ||
        (l.leaveType || '').toLowerCase().includes(q) ||
        (l.reason || '').toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [leaves, statusFilter, searchQuery]);

  const pendingRequestsCount = useMemo(
    () => leaves.filter((l) => l.status === 'Pending').length,
    [leaves]
  );

  const todayStr = new Date().toISOString().split('T')[0];
  const upcomingHolidays = useMemo(() => holidays.filter((h) => h.date >= todayStr), [holidays, todayStr]);

  const totalRemainingDays = useMemo(
    () =>
      (Number(balance.annual) || 0) +
      (Number(balance.sick) || 0) +
      (Number(balance.casual) || 0),
    [balance]
  );

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 font-sans">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          breadcrumb="AI Samrat / Leave Management"
          onToggleMobileMenu={() => setMobileOpen((prev) => !prev)}
        />

        <main className="p-4 sm:p-6 lg:p-8 flex flex-col gap-6 max-w-7xl w-full mx-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {canApproveLeaves ? 'Leave Management' : 'My Leave & Balance'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {canApproveLeaves
                  ? 'Manage your leaves, check leave balances, view company holidays, and review team leave requests.'
                  : 'View your available leave quotas, track submitted requests, and apply for time-off.'}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
              {canManageHolidays && activeTab === 'holidays' && (
                <button
                  type="button"
                  onClick={openAddHolidayListModal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <span className="material-symbols-outlined text-[16px]">event</span>
                  <span>Add Holiday List</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowApplyModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm shadow-blue-600/30 transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]">add_circle</span>
                <span>Apply for Leave</span>
              </button>
            </div>
          </div>

          {/* 4 Required Section Tabs */}
          <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveTab('my-leaves')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 ${
                activeTab === 'my-leaves'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">person</span>
              <span>My Leaves</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('balance')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 ${
                activeTab === 'balance'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">account_balance_wallet</span>
              <span>Leave Balance</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  activeTab === 'balance'
                    ? 'bg-white/20 text-white'
                    : 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                }`}
              >
                {totalRemainingDays}d
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('holidays')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 ${
                activeTab === 'holidays'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">celebration</span>
              <span>Holidays</span>
              {upcomingHolidays.length > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    activeTab === 'holidays'
                      ? 'bg-white/20 text-white'
                      : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  }`}
                >
                  {upcomingHolidays.length}
                </span>
              )}
            </button>

            {canApproveLeaves && (
              <button
                type="button"
                onClick={() => setActiveTab('requests')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 ${
                  activeTab === 'requests'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">checklist</span>
                <span>Leave Requests</span>
                {pendingRequestsCount > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                      activeTab === 'requests'
                        ? 'bg-white/20 text-white'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                    }`}
                  >
                    {pendingRequestsCount}
                  </span>
                )}
              </button>
            )}
          </div>

          {/* TAB 1: MY LEAVES */}
          {activeTab === 'my-leaves' && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-2 flex-wrap">
                  {['All', 'Pending', 'Approved', 'Rejected'].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setMyStatusFilter(s)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                        myStatusFilter === s
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <span className="text-xs text-slate-400">{myLeaves.length} application(s)</span>
              </div>

              {loading ? (
                <div className="p-12 text-center text-xs text-slate-400 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
                  Loading your leave history...
                </div>
              ) : myLeaves.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-12 text-center shadow-sm flex flex-col items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[26px]">event_available</span>
                  </div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">No leave applications found</h3>
                  <p className="text-xs text-slate-500 max-w-sm">
                    You have not applied for any leaves{myStatusFilter !== 'All' ? ` with status "${myStatusFilter}"` : ''} yet.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowApplyModal(true)}
                    className="mt-1 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                  >
                    Apply for Leave
                  </button>
                </div>
              ) : (
                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200/80 dark:border-slate-800 text-[11px] font-semibold text-slate-400 bg-slate-50/50 dark:bg-slate-800/40">
                          <th className="py-3.5 px-5">Leave Type</th>
                          <th className="py-3.5 px-5">Duration</th>
                          <th className="py-3.5 px-5">Days</th>
                          <th className="py-3.5 px-5">Reason</th>
                          <th className="py-3.5 px-5">Status</th>
                          <th className="py-3.5 px-5">Reviewed By</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {myLeaves.map((l) => (
                          <tr
                            key={l._id}
                            onClick={() => setSelectedLeave(l)}
                            className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 cursor-pointer"
                          >
                            <td className="py-3.5 px-5 font-semibold text-slate-900 dark:text-white">{l.leaveType}</td>
                            <td className="py-3.5 px-5 font-mono text-slate-600 dark:text-slate-300">
                              {l.startDate} to {l.endDate}
                            </td>
                            <td className="py-3.5 px-5 font-mono font-semibold">{l.daysCount || 1}</td>
                            <td className="py-3.5 px-5 text-slate-600 dark:text-slate-300 max-w-xs truncate">{l.reason}</td>
                            <td className="py-3.5 px-5">
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeClass(l.status)}`}>
                                {l.status}
                              </span>
                            </td>
                            <td className="py-3.5 px-5 text-slate-500">
                              {l.approvedBy || <span className="italic text-slate-400">Awaiting review</span>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: LEAVE BALANCE */}
          {activeTab === 'balance' && (
            <div className="flex flex-col gap-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {BALANCE_CATEGORIES.map((cat) => {
                  const remaining = Number(balance[cat.key] ?? cat.allowance);
                  const used = Number(usedBalance[cat.key] || 0);
                  const pending = Number(pendingBalance[cat.key] || 0);
                  const total = Math.max(cat.allowance, remaining + used);
                  const pct = total > 0 ? Math.min(100, Math.round((remaining / total) * 100)) : 0;

                  return (
                    <div
                      key={cat.key}
                      className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col gap-4"
                    >
                      <div className="flex items-center justify-between">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${cat.bg} ${cat.color}`}>
                          <span className="material-symbols-outlined text-[20px]">{cat.icon}</span>
                        </div>
                        <span className="text-[11px] font-semibold text-slate-400">
                          {pct}% left
                        </span>
                      </div>

                      <div>
                        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          {cat.label}
                        </span>
                        <div className="flex items-baseline gap-1.5 mt-1">
                          <span className={`text-3xl font-extrabold ${cat.color}`}>{remaining}</span>
                          <span className="text-xs text-slate-400">/ {total} days</span>
                        </div>
                      </div>

                      <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className={`h-full rounded-full ${cat.bar}`} style={{ width: `${pct}%` }} />
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                        <div>
                          <span className="text-slate-400 block">Used</span>
                          <span className="font-bold text-slate-800 dark:text-slate-200">{used} day(s)</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block">Pending</span>
                          <span className="font-bold text-amber-600">{pending} day(s)</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                    Need time off?
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Approved leave days are automatically deducted from your matching leave category balance.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowApplyModal(true)}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm shrink-0"
                >
                  Apply for Leave
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: HOLIDAYS */}
          {activeTab === 'holidays' && (
            <div className="flex flex-col gap-5">
              {/* Financial Year Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
                  <span className="text-[11px] text-slate-500 font-semibold">
                    Total ({selectedFY === 'ALL' ? 'All FY' : `FY ${selectedFY}`})
                  </span>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{holidays.length}</p>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
                  <span className="text-[11px] text-slate-500 font-semibold">Upcoming</span>
                  <p className="text-2xl font-bold text-blue-600 mt-1">{upcomingHolidays.length}</p>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
                  <span className="text-[11px] text-slate-500 font-semibold">Mandatory</span>
                  <p className="text-2xl font-bold text-emerald-600 mt-1">
                    {holidays.filter((h) => (h.type || 'Mandatory') === 'Mandatory').length}
                  </p>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
                  <span className="text-[11px] text-slate-500 font-semibold">Optional / Regional</span>
                  <p className="text-2xl font-bold text-amber-500 mt-1">
                    {holidays.filter((h) => (h.type || 'Mandatory') !== 'Mandatory').length}
                  </p>
                </div>
              </div>

              {/* Controls Bar: Financial Year Selector + Cards/List Toggle + Add Holiday List */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="flex items-center gap-2">
                    <label htmlFor="fy-selector" className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Financial Year:
                    </label>
                    <select
                      id="fy-selector"
                      value={selectedFY}
                      onChange={(e) => setSelectedFY(e.target.value)}
                      className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                    >
                      {fyOptions.map((fy) => (
                        <option key={fy} value={fy}>
                          FY {fy} (Apr {fy.split('-')[0]} – Mar 20{fy.split('-')[1]})
                        </option>
                      ))}
                      <option value="ALL">All Financial Years</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 border border-slate-200 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => setHolidayViewMode('cards')}
                      title="Cards view"
                      aria-label="Cards view"
                      className={`inline-flex items-center justify-center p-1.5 rounded-lg transition-colors ${
                        holidayViewMode === 'cards'
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[18px]">grid_view</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setHolidayViewMode('list')}
                      title="List view"
                      aria-label="List view"
                      className={`inline-flex items-center justify-center p-1.5 rounded-lg transition-colors ${
                        holidayViewMode === 'list'
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[18px]">view_list</span>
                    </button>
                  </div>

                  {canManageHolidays && (
                    <button
                      type="button"
                      onClick={openAddHolidayListModal}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm"
                    >
                      <span className="material-symbols-outlined text-[16px]">playlist_add</span>
                      <span>Add Holiday List</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Holiday Content: Cards or List */}
              {loading ? (
                <div className="p-12 text-center text-xs text-slate-400 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
                  Loading holidays...
                </div>
              ) : holidays.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-12 text-center shadow-sm flex flex-col items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[26px]">celebration</span>
                  </div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    No holidays scheduled for {selectedFY === 'ALL' ? 'any financial year' : `FY ${selectedFY}`}
                  </h3>
                  <p className="text-xs text-slate-500 max-w-sm">
                    {canManageHolidays
                      ? 'Add your company holiday calendar by date for this financial year.'
                      : 'Company holidays published by HR will appear here.'}
                  </p>
                  {canManageHolidays && (
                    <button
                      type="button"
                      onClick={openAddHolidayListModal}
                      className="mt-1 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                    >
                      Add Holiday List for FY {selectedFY === 'ALL' ? getCurrentFinancialYear() : selectedFY}
                    </button>
                  )}
                </div>
              ) : holidayViewMode === 'cards' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {holidays.map((h) => {
                    const isUpcoming = h.date >= todayStr;
                    const parts = getHolidayDayParts(h.date);
                    return (
                      <div
                        key={h._id}
                        className={`p-4 rounded-2xl border bg-white dark:bg-slate-900 shadow-sm flex flex-col justify-between gap-3 transition-all ${
                          isUpcoming
                            ? 'border-slate-200/90 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600'
                            : 'border-slate-200/60 dark:border-slate-800/60 opacity-75'
                        }`}
                      >
                        <div className="flex items-start gap-3.5">
                          {/* Calendar Date Tile */}
                          <div
                            className={`w-12 h-14 rounded-xl flex flex-col items-center justify-center shrink-0 border ${
                              isUpcoming
                                ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                                : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'
                            }`}
                          >
                            <span className="text-[10px] font-bold tracking-wider">{parts.month}</span>
                            <span className="text-lg font-extrabold leading-none mt-0.5">{parts.day}</span>
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <h4 className="font-bold text-sm text-slate-900 dark:text-white truncate" title={h.title}>
                                {h.title}
                              </h4>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                                  (h.type || 'Mandatory') === 'Mandatory'
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                    : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                                }`}
                              >
                                {h.type || 'Mandatory'}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {parts.weekday} · <span className="font-mono">{h.date}</span>
                            </p>
                            {h.description && (
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 line-clamp-2">
                                {h.description}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2.5 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                          <span className={isUpcoming ? 'text-blue-600 font-semibold' : 'text-slate-400'}>
                            {isUpcoming ? 'Upcoming' : 'Completed'}
                          </span>
                          {canManageHolidays && (
                            <button
                              type="button"
                              onClick={() => handleDeleteHoliday(h)}
                              className="text-rose-600 hover:underline font-semibold"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200/80 dark:border-slate-800 text-[11px] font-semibold text-slate-400 bg-slate-50/50 dark:bg-slate-800/40">
                          <th className="py-3.5 px-5">Date</th>
                          <th className="py-3.5 px-5">Day</th>
                          <th className="py-3.5 px-5">Holiday Name</th>
                          <th className="py-3.5 px-5">Type</th>
                          <th className="py-3.5 px-5">Description</th>
                          <th className="py-3.5 px-5">Status</th>
                          {canManageHolidays && <th className="py-3.5 px-5 text-right">Action</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {holidays.map((h) => {
                          const isUpcoming = h.date >= todayStr;
                          const parts = getHolidayDayParts(h.date);
                          return (
                            <tr key={h._id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                              <td className="py-3.5 px-5 font-mono font-semibold text-slate-900 dark:text-white">
                                {h.date}
                              </td>
                              <td className="py-3.5 px-5 text-slate-600 dark:text-slate-300">
                                {parts.weekday}
                              </td>
                              <td className="py-3.5 px-5 font-bold text-slate-900 dark:text-white">
                                {h.title}
                              </td>
                              <td className="py-3.5 px-5">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                    (h.type || 'Mandatory') === 'Mandatory'
                                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                      : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                                  }`}
                                >
                                  {h.type || 'Mandatory'}
                                </span>
                              </td>
                              <td className="py-3.5 px-5 text-slate-500 dark:text-slate-400 max-w-xs truncate">
                                {h.description || '—'}
                              </td>
                              <td className="py-3.5 px-5">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                    isUpcoming
                                      ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                                  }`}
                                >
                                  {isUpcoming ? 'Upcoming' : 'Completed'}
                                </span>
                              </td>
                              {canManageHolidays && (
                                <td className="py-3.5 px-5 text-right">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteHoliday(h)}
                                    className="text-[11px] font-semibold text-rose-600 hover:underline"
                                  >
                                    Remove
                                  </button>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: LEAVE REQUESTS */}
          {activeTab === 'requests' && (
            <div className="flex flex-col gap-4">
              {/* Filter & Search Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-wrap">
                  {['All', 'Pending', 'Approved', 'Rejected'].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setStatusFilter(s)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                        statusFilter.toLowerCase() === s.toLowerCase()
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-64">
                  <span className="material-symbols-outlined absolute left-3 top-2 text-[17px] text-slate-400">
                    search
                  </span>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search employee or leave type..."
                    className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              {/* Requests Table */}
              {loading ? (
                <div className="p-12 text-center text-xs text-slate-400 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
                  Loading leave requests...
                </div>
              ) : filteredRequests.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-12 text-center shadow-sm flex flex-col items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[26px]">event_busy</span>
                  </div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    No {statusFilter !== 'All' ? statusFilter.toLowerCase() : ''} leave requests found
                  </h3>
                  <p className="text-xs text-slate-500 max-w-sm">
                    Employee leave requests submitted across the organization will appear here for review.
                  </p>
                </div>
              ) : (
                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200/80 dark:border-slate-800 text-[11px] font-semibold text-slate-400 bg-slate-50/50 dark:bg-slate-800/40">
                          <th className="py-3.5 px-5">Employee</th>
                          <th className="py-3.5 px-5">Leave Type</th>
                          <th className="py-3.5 px-5">Duration</th>
                          <th className="py-3.5 px-5">Reason</th>
                          <th className="py-3.5 px-5">Status</th>
                          <th className="py-3.5 px-5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {filteredRequests.map((l) => (
                          <tr
                            key={l._id}
                            onClick={() => setSelectedLeave(l)}
                            className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                          >
                            <td className="py-3.5 px-5">
                              <div className="flex items-center gap-3">
                                <Avatar src={l.userAvatar} name={l.userName} size="sm" />
                                <div>
                                  <span className="font-bold text-slate-900 dark:text-white block">{l.userName}</span>
                                  <span className="text-[11px] text-slate-400">
                                    {l.department || 'General'} · {l.designation || 'Staff'}
                                  </span>
                                </div>
                              </div>
                            </td>

                            <td className="py-3.5 px-5 font-semibold text-slate-800 dark:text-slate-200">
                              {l.leaveType}
                            </td>

                            <td className="py-3.5 px-5">
                              <span className="font-mono">{l.startDate} to {l.endDate}</span>
                              <span className="text-[11px] text-slate-400 block font-semibold">
                                ({l.daysCount} {l.daysCount === 1 ? 'day' : 'days'})
                              </span>
                            </td>

                            <td className="py-3.5 px-5 text-slate-600 dark:text-slate-300 max-w-xs truncate">
                              {l.reason || 'Personal leave'}
                            </td>

                            <td className="py-3.5 px-5">
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeClass(l.status)}`}>
                                {l.status}
                              </span>
                            </td>

                            <td className="py-3.5 px-5 text-right" onClick={(e) => e.stopPropagation()}>
                              {l.status === 'Pending' && canApproveLeaves ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={() => handleApprove(l._id, l.userName)}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold transition-colors disabled:opacity-50"
                                  >
                                    Approve
                                  </button>
                                  <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={() => {
                                      setRejectTarget(l);
                                      setRejectReason('');
                                    }}
                                    className="px-2.5 py-1 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 text-[11px] font-semibold transition-colors disabled:opacity-50"
                                  >
                                    Reject
                                  </button>
                                </div>
                              ) : (
                                <span className="text-[11px] text-slate-400">
                                  {l.approvedBy ? `By ${l.approvedBy}` : '—'}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Apply Leave Modal */}
      {showApplyModal && (
        <ApplyLeaveModal
          isOpen={showApplyModal}
          onClose={() => setShowApplyModal(false)}
          onSuccess={() => {
            setShowApplyModal(false);
            fetchAllLeaveData();
          }}
        />
      )}

      {/* Add Holiday List by Financial Year Modal */}
      {showHolidayModal && (() => {
        const fyBounds = getFinancialYearBounds(modalFY);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
              <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    Add Holiday List by Financial Year
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Add one or multiple holidays with dates falling within FY {modalFY} ({fyBounds.start} to {fyBounds.end}).
                  </p>
                </div>
                <button onClick={() => setShowHolidayModal(false)} className="text-slate-400 hover:text-slate-600">
                  <span className="material-symbols-outlined text-[20px]">close</span>
                </button>
              </div>

              <form onSubmit={handleCreateHolidaysBulk} className="p-5 flex flex-col gap-4 text-xs overflow-y-auto">
                <div className="flex items-center justify-between gap-3 flex-wrap p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div className="flex items-center gap-2">
                    <label htmlFor="modal-fy-select" className="font-semibold text-slate-700 dark:text-slate-300">
                      Financial Year *
                    </label>
                    <select
                      id="modal-fy-select"
                      value={modalFY}
                      onChange={(e) => handleModalFYChange(e.target.value)}
                      className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                    >
                      {fyOptions.map((fy) => (
                        <option key={fy} value={fy}>
                          FY {fy} (Apr {fy.split('-')[0]} – Mar 20{fy.split('-')[1]})
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddHolidayRow}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-semibold hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[15px]">add</span>
                    <span>Add Another Row</span>
                  </button>
                </div>

                <div className="flex flex-col gap-3">
                  {holidayRows.map((row, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
                    >
                      <div className="sm:col-span-4">
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                          Holiday Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={row.title}
                          onChange={(e) => handleUpdateHolidayRow(idx, 'title', e.target.value)}
                          placeholder="e.g. Diwali, Independence Day"
                          className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                          Date *
                        </label>
                        <input
                          type="date"
                          required
                          min={fyBounds.start}
                          max={fyBounds.end}
                          value={row.date}
                          onChange={(e) => handleUpdateHolidayRow(idx, 'date', e.target.value)}
                          className="w-full h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                          Type
                        </label>
                        <select
                          value={row.type}
                          onChange={(e) => handleUpdateHolidayRow(idx, 'type', e.target.value)}
                          className="w-full h-9 px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                        >
                          <option value="Mandatory">Mandatory</option>
                          <option value="Optional">Optional</option>
                          <option value="Regional">Regional</option>
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                          Note
                        </label>
                        <input
                          type="text"
                          maxLength={300}
                          value={row.description}
                          onChange={(e) => handleUpdateHolidayRow(idx, 'description', e.target.value)}
                          placeholder="Optional"
                          className="w-full h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                        />
                      </div>

                      <div className="sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          disabled={holidayRows.length === 1}
                          onClick={() => handleRemoveHolidayRow(idx)}
                          aria-label="Remove holiday row"
                          className="h-9 w-9 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-400 hover:text-rose-600 hover:border-rose-300 disabled:opacity-30"
                        >
                          <span className="material-symbols-outlined text-[17px]">delete</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-[11px] text-slate-400">
                    {holidayRows.length} holiday row(s) ready for FY {modalFY}
                  </span>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowHolidayModal(false)}
                      className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
                    >
                      {submitting ? 'Saving...' : `Save ${holidayRows.length} Holiday(s)`}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden flex flex-col">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900 dark:text-white">
                Reject Leave Request
              </h3>
              <button onClick={() => setRejectTarget(null)} className="text-slate-400 hover:text-slate-600">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={handleConfirmReject} className="p-5 flex flex-col gap-4 text-xs">
              <p className="text-slate-600 dark:text-slate-300">
                Provide a reason for rejecting <strong>{rejectTarget.userName}</strong>&apos;s {rejectTarget.leaveType} request ({rejectTarget.startDate} to {rejectTarget.endDate}).
              </p>
              <textarea
                rows={3}
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Enter rejection reason..."
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-rose-500"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold disabled:opacity-50"
                >
                  {submitting ? 'Rejecting...' : 'Confirm Reject'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Leave Detail Modal */}
      {selectedLeave && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 flex flex-col gap-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-white">Leave Request Details</h3>
              <button onClick={() => setSelectedLeave(null)} className="text-slate-400 hover:text-slate-600">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="space-y-2.5">
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Employee:</span>
                <span className="font-bold text-slate-900 dark:text-white">{selectedLeave.userName || user?.name}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Type:</span>
                <span className="font-semibold">{selectedLeave.leaveType}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Dates:</span>
                <span className="font-mono">{selectedLeave.startDate} to {selectedLeave.endDate} ({selectedLeave.daysCount}d)</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Status:</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeClass(selectedLeave.status)}`}>
                  {selectedLeave.status}
                </span>
              </div>
              <div className="py-1">
                <span className="text-slate-400 block mb-1">Reason:</span>
                <p className="text-slate-700 dark:text-slate-300">{selectedLeave.reason || 'Personal leave'}</p>
              </div>
{selectedLeave.rejectionReason && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300">
                  Rejection Reason: {selectedLeave.rejectionReason}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              {selectedLeave.status === 'Pending' && canApproveLeaves && (
                <>
                  <button
                    onClick={() => {
                      handleReject(selectedLeave._id, selectedLeave.userName);
                      setSelectedLeave(null);
                    }}
                    className="px-3 py-1.5 rounded-xl border border-rose-300 text-rose-600 hover:bg-rose-50 font-semibold"
                  >
                    Reject
                  </button>
                  <button
                    onClick={() => {
                      handleApprove(selectedLeave._id, selectedLeave.userName);
                      setSelectedLeave(null);
                    }}
                    className="px-4 py-1.5 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 font-semibold shadow-sm"
                  >
                    Approve
                  </button>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSelectedLeave(null)}
              className="mt-2 w-full py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default LeavePage;
