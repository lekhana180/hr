import React, { useState, useEffect, useCallback } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import WebPunchCard from '../components/WebPunchCard';
import { useAuth } from '../context/AuthContext';
import { employeeAPI, attendanceAPI, leaveAPI, calendarAPI } from '../services/api';
import { useNavigate } from 'react-router-dom';

const SectionError = ({ message, onRetry }) => (
  <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 flex items-center justify-between gap-3 text-xs">
    <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300">
      <span className="material-symbols-outlined text-[18px]">error</span>
      <span>{message || 'Failed to load data.'}</span>
    </div>
    <button
      type="button"
      onClick={onRetry}
      className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold shrink-0"
    >
      Retry
    </button>
  </div>
);

const HRDashboard = () => {
  const { user, showToast } = useAuth();
  const navigate = useNavigate();

  const [employeeCounts, setEmployeeCounts] = useState(null);
  const [attendanceLogs, setAttendanceLogs] = useState([]);
  const [attendanceSummary, setAttendanceSummary] = useState(null);
  const [pendingLeaves, setPendingLeaves] = useState([]);
  const [pendingAdjustments, setPendingAdjustments] = useState([]);
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [queueTab, setQueueTab] = useState('leaves'); // 'leaves' | 'corrections'
  const [processingId, setProcessingId] = useState(null);

  const [sectionErrors, setSectionErrors] = useState({
    employees: null,
    attendance: null,
    summary: null,
    leaves: null,
    adjustments: null,
    events: null
  });

  // Rejection confirmation modal state (for leaves & attendance corrections)
  const [rejectModal, setRejectModal] = useState(null); // { kind: 'leave' | 'adjustment', item }
  const [rejectReason, setRejectReason] = useState('');
  const [submittingReject, setSubmittingReject] = useState(false);

  const [mobileOpen, setMobileOpen] = useState(false);

  const extractErrMsg = (reason, fallback) =>
    reason?.response?.data?.message || reason?.message || fallback;

  const fetchSection = useCallback(async (section) => {
    try {
      if (section === 'employees') {
        const res = await employeeAPI.getAll({ limit: 1 });
        if (!res.data?.success) throw new Error(res.data?.message || 'Failed to load employee counts.');
        setEmployeeCounts(
          res.data.counts || {
            total: res.data.total ?? 0,
            active: res.data.total ?? 0,
            inactive: 0,
            suspended: 0
          }
        );
        setSectionErrors((prev) => ({ ...prev, employees: null }));
      } else if (section === 'attendance') {
        const res = await attendanceAPI.getToday();
        if (!res.data?.success) throw new Error(res.data?.message || 'Failed to load attendance logs.');
        setAttendanceLogs(res.data.logs || []);
        setSectionErrors((prev) => ({ ...prev, attendance: null }));
      } else if (section === 'summary') {
        const res = await attendanceAPI.getSummary();
        if (!res.data?.success) throw new Error(res.data?.message || 'Failed to load attendance summary.');
        setAttendanceSummary(res.data);
        setSectionErrors((prev) => ({ ...prev, summary: null }));
      } else if (section === 'leaves') {
        const res = await leaveAPI.getAll({ status: 'Pending' });
        if (!res.data?.success) throw new Error(res.data?.message || 'Failed to load pending leaves.');
        const pending = (res.data.leaves || []).filter((l) => l.status === 'Pending');
        setPendingLeaves(pending);
        setSectionErrors((prev) => ({ ...prev, leaves: null }));
      } else if (section === 'adjustments') {
        const res = await attendanceAPI.getAdjustments();
        if (!res.data?.success) throw new Error(res.data?.message || 'Failed to load attendance corrections.');
        const pending = (res.data.adjustments || []).filter((a) => a.status === 'Pending');
        setPendingAdjustments(pending);
        setSectionErrors((prev) => ({ ...prev, adjustments: null }));
      } else if (section === 'events') {
        const res = await calendarAPI.getAll();
        if (!res.data?.success) throw new Error(res.data?.message || 'Failed to load company events.');
        setUpcomingEvents(res.data.events || []);
        setSectionErrors((prev) => ({ ...prev, events: null }));
      }
    } catch (err) {
      setSectionErrors((prev) => ({
        ...prev,
        [section]: extractErrMsg(err, `Failed to load ${section}.`)
      }));
    }
  }, []);

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    const results = await Promise.allSettled([
      employeeAPI.getAll({ limit: 1 }),
      attendanceAPI.getToday(),
      attendanceAPI.getSummary(),
      leaveAPI.getAll({ status: 'Pending' }),
      attendanceAPI.getAdjustments(),
      calendarAPI.getAll()
    ]);

    const nextErrors = {
      employees: null,
      attendance: null,
      summary: null,
      leaves: null,
      adjustments: null,
      events: null
    };

    const [empRes, attRes, sumRes, leavesRes, adjRes, calRes] = results;

    if (empRes.status === 'fulfilled' && empRes.value.data?.success) {
      setEmployeeCounts(
        empRes.value.data.counts || {
          total: empRes.value.data.total ?? 0,
          active: empRes.value.data.total ?? 0,
          inactive: 0,
          suspended: 0
        }
      );
    } else {
      nextErrors.employees = extractErrMsg(
        empRes.status === 'rejected' ? empRes.reason : empRes.value?.data,
        'Could not load employee headcount.'
      );
    }

    if (attRes.status === 'fulfilled' && attRes.value.data?.success) {
      setAttendanceLogs(attRes.value.data.logs || []);
    } else {
      nextErrors.attendance = extractErrMsg(
        attRes.status === 'rejected' ? attRes.reason : attRes.value?.data,
        'Could not load today\'s attendance logs.'
      );
    }

    if (sumRes.status === 'fulfilled' && sumRes.value.data?.success) {
      setAttendanceSummary(sumRes.value.data);
    } else {
      nextErrors.summary = extractErrMsg(
        sumRes.status === 'rejected' ? sumRes.reason : sumRes.value?.data,
        'Could not load attendance summary.'
      );
    }

    if (leavesRes.status === 'fulfilled' && leavesRes.value.data?.success) {
      setPendingLeaves((leavesRes.value.data.leaves || []).filter((l) => l.status === 'Pending'));
    } else {
      nextErrors.leaves = extractErrMsg(
        leavesRes.status === 'rejected' ? leavesRes.reason : leavesRes.value?.data,
        'Could not load pending leave requests.'
      );
    }

    if (adjRes.status === 'fulfilled' && adjRes.value.data?.success) {
      setPendingAdjustments((adjRes.value.data.adjustments || []).filter((a) => a.status === 'Pending'));
    } else {
      nextErrors.adjustments = extractErrMsg(
        adjRes.status === 'rejected' ? adjRes.reason : adjRes.value?.data,
        'Could not load attendance correction requests.'
      );
    }

    if (calRes.status === 'fulfilled' && calRes.value.data?.success) {
      setUpcomingEvents(calRes.value.data.events || []);
    } else {
      nextErrors.events = extractErrMsg(
        calRes.status === 'rejected' ? calRes.reason : calRes.value?.data,
        'Could not load upcoming company events.'
      );
    }

    setSectionErrors(nextErrors);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const handleApproveLeave = async (leaveId) => {
    setProcessingId(leaveId);
    try {
      const res = await leaveAPI.approve(leaveId);
      if (res.data?.success) {
        setPendingLeaves((prev) => prev.filter((l) => (l._id || l.id) !== leaveId));
        showToast('Leave request approved.', 'success');
        fetchSection('summary');
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message || 'Failed to approve leave.', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleApproveAdjustment = async (adjId) => {
    setProcessingId(adjId);
    try {
      const res = await attendanceAPI.approveAdjustment(adjId, 'Approved', 'Approved via HR Dashboard');
      if (res.data?.success) {
        setPendingAdjustments((prev) => prev.filter((a) => (a._id || a.id) !== adjId));
        showToast('Attendance correction approved.', 'success');
        fetchSection('attendance');
        fetchSection('summary');
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message || 'Failed to approve correction.', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const openRejectModal = (kind, item) => {
    setRejectModal({ kind, item });
    setRejectReason('');
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!rejectModal) return;
    const trimmed = rejectReason.trim();
    if (!trimmed) {
      showToast('Please enter a clear reason for rejection.', 'error');
      return;
    }

    setSubmittingReject(true);
    const id = rejectModal.item._id || rejectModal.item.id;
    try {
      if (rejectModal.kind === 'leave') {
        const res = await leaveAPI.reject(id, trimmed);
        if (res.data?.success) {
          setPendingLeaves((prev) => prev.filter((l) => (l._id || l.id) !== id));
          showToast('Leave request rejected and employee notified.', 'info');
          setRejectModal(null);
          setRejectReason('');
        }
      } else {
        const res = await attendanceAPI.approveAdjustment(id, 'Rejected', trimmed);
        if (res.data?.success) {
          setPendingAdjustments((prev) => prev.filter((a) => (a._id || a.id) !== id));
          showToast('Attendance correction rejected.', 'info');
          setRejectModal(null);
          setRejectReason('');
        }
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message || 'Rejection failed.', 'error');
    } finally {
      setSubmittingReject(false);
    }
  };

  const hrName = user?.name || 'HR Manager';
  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const activeEmployeesCount = employeeCounts?.active ?? null;
  const totalEmployeesCount = employeeCounts?.total ?? null;
  const presentCount = attendanceSummary?.present ?? null;
  const onLeaveCount = attendanceSummary?.onLeave ?? null;
  const lateCount = attendanceSummary?.late ?? null;
  const totalPendingApprovals =
    sectionErrors.leaves && sectionErrors.adjustments
      ? null
      : pendingLeaves.length + pendingAdjustments.length;

  const attendanceExceptions = attendanceLogs.filter(
    (l) => l.status === 'Late' || l.missingPunch || l.status === 'Early Exit'
  );

  return (
    <div className="flex min-h-screen lg:h-screen bg-slate-50 dark:bg-slate-950 font-sans lg:overflow-hidden">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-hidden">
        <Navbar
          breadcrumb="HR Portal / Home"
          onToggleMobileMenu={() => setMobileOpen((prev) => !prev)}
        />

        <main className="p-6 lg:p-10 flex flex-col gap-6 max-w-7xl w-full mx-auto flex-1 min-h-0 lg:overflow-y-auto">
          {/* Top Section */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Good morning, {hrName}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {todayFormatted} · {user?.companyName || 'People & HR'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('/hr/employees')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]">groups</span>
                <span>Employees</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/hr/payslips')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]">receipt_long</span>
                <span>Payslips</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/hr/attendance')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm shadow-blue-600/30 transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]">fingerprint</span>
                <span>Attendance</span>
              </button>
            </div>
          </div>

          {/* Web Punch Card */}
          <WebPunchCard onPunchChange={fetchDashboardData} />

          {/* Summary KPI Banner Error (if employees or summary failed) */}
          {(sectionErrors.employees || sectionErrors.summary) && (
            <SectionError
              message={sectionErrors.employees || sectionErrors.summary}
              onRetry={() => {
                if (sectionErrors.employees) fetchSection('employees');
                if (sectionErrors.summary) fetchSection('summary');
              }}
            />
          )}

          {/* 5 Clickable Operational KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            <button
              type="button"
              onClick={() => navigate('/hr/employees?status=Active')}
              className="text-left bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-blue-400 rounded-2xl p-5 shadow-sm flex flex-col justify-between transition-all"
            >
              <span className="text-xs text-slate-500 font-medium">Active Employees</span>
              <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {sectionErrors.employees ? '—' : loading && activeEmployeesCount === null ? '...' : activeEmployeesCount}
              </p>
              <span className="text-[11px] text-slate-400 mt-2">
                {totalEmployeesCount !== null ? `${totalEmployeesCount} total in roster` : 'Server-wide count'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/hr/attendance?status=Present')}
              className="text-left bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-emerald-400 rounded-2xl p-5 shadow-sm flex flex-col justify-between transition-all"
            >
              <span className="text-xs text-slate-500 font-medium">Present Today</span>
              <p className="text-2xl font-bold text-emerald-600 mt-1">
                {sectionErrors.summary ? '—' : loading && presentCount === null ? '...' : presentCount}
              </p>
              <span className="text-[11px] text-slate-400 mt-2">
                {attendanceSummary?.attendanceRate ? `${attendanceSummary.attendanceRate} attendance` : 'Biometric & Web punches'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/hr/leaves?status=Approved')}
              className="text-left bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-blue-400 rounded-2xl p-5 shadow-sm flex flex-col justify-between transition-all"
            >
              <span className="text-xs text-slate-500 font-medium">On Leave</span>
              <p className="text-2xl font-bold text-blue-600 mt-1">
                {sectionErrors.summary ? '—' : loading && onLeaveCount === null ? '...' : onLeaveCount}
              </p>
              <span className="text-[11px] text-slate-400 mt-2">Approved time off today</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/hr/attendance?status=Late')}
              className="text-left bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-amber-400 rounded-2xl p-5 shadow-sm flex flex-col justify-between transition-all"
            >
              <span className="text-xs text-slate-500 font-medium">Late Arrivals</span>
              <p className="text-2xl font-bold text-amber-500 mt-1">
                {sectionErrors.summary ? '—' : loading && lateCount === null ? '...' : lateCount}
              </p>
              <span className="text-[11px] text-slate-400 mt-2">Clocked after 09:30 AM</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/hr/leaves?status=Pending')}
              className="text-left bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-rose-400 rounded-2xl p-5 shadow-sm flex flex-col justify-between transition-all"
            >
              <span className="text-xs text-slate-500 font-medium">Pending Approvals</span>
              <p className="text-2xl font-bold text-rose-600 mt-1">
                {totalPendingApprovals === null ? '—' : loading ? '...' : totalPendingApprovals}
              </p>
              <span className="text-[11px] text-slate-400 mt-2">
                {pendingLeaves.length} leave · {pendingAdjustments.length} corrections
              </span>
            </button>
          </div>

          {/* Grid Layout: Today's Attendance & Unified Pending Queue */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left 2 Cols: Today's Attendance Snapshot */}
            <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    Today's Attendance
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Live punches from biometric terminals and Web Punch.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => navigate('/hr/attendance')}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  View All Punches →
                </button>
              </div>

              {sectionErrors.attendance ? (
                <SectionError
                  message={sectionErrors.attendance}
                  onRetry={() => fetchSection('attendance')}
                />
              ) : attendanceLogs.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-400">
                  No attendance punches logged yet for today.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400">
                        <th className="py-2.5 px-3 font-semibold">Employee</th>
                        <th className="py-2.5 px-3 font-semibold">Punch In</th>
                        <th className="py-2.5 px-3 font-semibold">Punch Out</th>
                        <th className="py-2.5 px-3 font-semibold">Source</th>
                        <th className="py-2.5 px-3 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {attendanceLogs.slice(0, 6).map((log) => (
                        <tr
                          key={log._id || log.id}
                          onClick={() => navigate(`/hr/attendance?search=${encodeURIComponent(log.userName || '')}`)}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                        >
                          <td className="py-3 px-3 font-medium text-slate-900 dark:text-white">
                            {log.userName}
                          </td>
                          <td className="py-3 px-3 font-mono font-semibold text-blue-600">
                            {log.checkIn || '—'}
                          </td>
                          <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-300">
                            {log.checkOut || '—'}
                          </td>
                          <td className="py-3 px-3 text-slate-500 font-mono text-[11px]">
                            {log.machineId || log.source || 'WEB'}
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                log.status === 'Present'
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                  : log.status === 'Late'
                                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                                    : 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                              }`}
                            >
                              {log.status || 'Present'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Right 1 Col: Unified Action Queue (Leaves + Attendance Corrections) */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  Pending Action Queue
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      queueTab === 'leaves'
                        ? '/hr/leaves?status=Pending'
                        : '/hr/attendance?tab=regularizations'
                    )
                  }
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 shrink-0"
                >
                  View All →
                </button>
              </div>

              {/* Queue Switcher */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setQueueTab('leaves')}
                  className={`py-1.5 rounded-lg transition-colors ${
                    queueTab === 'leaves'
                      ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Leaves ({pendingLeaves.length})
                </button>
                <button
                  type="button"
                  onClick={() => setQueueTab('corrections')}
                  className={`py-1.5 rounded-lg transition-colors ${
                    queueTab === 'corrections'
                      ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Corrections ({pendingAdjustments.length})
                </button>
              </div>

              {queueTab === 'leaves' ? (
                sectionErrors.leaves ? (
                  <SectionError
                    message={sectionErrors.leaves}
                    onRetry={() => fetchSection('leaves')}
                  />
                ) : pendingLeaves.length === 0 ? (
                  <div className="p-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-400">
                    No pending leave applications requiring approval.
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {pendingLeaves.slice(0, 4).map((l) => {
                      const id = l._id || l.id;
                      const busy = processingId === id;
                      return (
                        <div
                          key={id}
                          className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex flex-col gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => navigate('/hr/leaves?status=Pending')}
                            className="text-left flex items-center justify-between text-xs hover:text-blue-600"
                          >
                            <span className="font-bold text-slate-900 dark:text-white">{l.userName}</span>
                            <span className="text-[11px] font-semibold text-blue-600">{l.leaveType || l.type}</span>
                          </button>
                          <span className="text-[11px] text-slate-500 font-mono">
                            {l.startDate} → {l.endDate} ({l.daysCount || l.days || 1} day)
                          </span>
                          {l.reason && (
                            <p className="text-[11px] text-slate-600 dark:text-slate-400 italic line-clamp-2">
                              "{l.reason}"
                            </p>
                          )}
                          <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => openRejectModal('leave', l)}
                              className="px-2.5 py-1 rounded text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-50"
                            >
                              Reject
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleApproveLeave(id)}
                              className="px-3 py-1 rounded bg-blue-600 text-white text-[11px] font-semibold hover:bg-blue-700 disabled:opacity-50"
                            >
                              {busy ? '...' : 'Approve'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    {pendingLeaves.length > 4 && (
                      <button
                        type="button"
                        onClick={() => navigate('/hr/leaves?status=Pending')}
                        className="w-full py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30"
                      >
                        View all {pendingLeaves.length} pending leave requests →
                      </button>
                    )}
                  </div>
                )
              ) : sectionErrors.adjustments ? (
                <SectionError
                  message={sectionErrors.adjustments}
                  onRetry={() => fetchSection('adjustments')}
                />
              ) : pendingAdjustments.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-400">
                  No pending attendance correction requests.
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {pendingAdjustments.slice(0, 4).map((adj) => {
                    const id = adj._id || adj.id;
                    const busy = processingId === id;
                    return (
                      <div
                        key={id}
                        className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex flex-col gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => navigate('/hr/attendance?tab=regularizations')}
                          className="text-left flex items-center justify-between text-xs hover:text-blue-600"
                        >
                          <span className="font-bold text-slate-900 dark:text-white">{adj.userName || 'Employee'}</span>
                          <span className="text-[11px] font-mono text-amber-600">{adj.date}</span>
                        </button>
                        <span className="text-[11px] text-slate-500">
                          Requested: {adj.checkInTime || '--'} – {adj.checkOutTime || '--'} ({adj.requestedStatus || 'Present'})
                        </span>
                        {adj.reason && (
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 italic line-clamp-2">
                            "{adj.reason}"
                          </p>
                        )}
                        <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => openRejectModal('adjustment', adj)}
                            className="px-2.5 py-1 rounded text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-50"
                          >
                            Reject
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleApproveAdjustment(id)}
                            className="px-3 py-1 rounded bg-blue-600 text-white text-[11px] font-semibold hover:bg-blue-700 disabled:opacity-50"
                          >
                            {busy ? '...' : 'Approve'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  {pendingAdjustments.length > 4 && (
                    <button
                      type="button"
                      onClick={() => navigate('/hr/attendance?tab=regularizations')}
                      className="w-full py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30"
                    >
                      View all {pendingAdjustments.length} attendance corrections →
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Bottom Grid: Attendance Exceptions & Upcoming Company Events */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Live Attendance Exceptions */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  Attendance Exceptions Today
                </h3>
                <button
                  type="button"
                  onClick={() => navigate('/hr/attendance?status=Late')}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  Review Exceptions →
                </button>
              </div>

              {sectionErrors.attendance ? (
                <SectionError
                  message={sectionErrors.attendance}
                  onRetry={() => fetchSection('attendance')}
                />
              ) : attendanceExceptions.length === 0 ? (
                <div className="p-6 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-400">
                  No late arrivals or missing punches recorded today.
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {attendanceExceptions.slice(0, 4).map((rec) => (
                    <button
                      key={rec._id || rec.id}
                      type="button"
                      onClick={() => navigate(`/hr/attendance?search=${encodeURIComponent(rec.userName || '')}`)}
                      className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-amber-300 flex items-center justify-between text-left text-xs transition-colors"
                    >
                      <div>
                        <span className="font-semibold text-slate-900 dark:text-white block">
                          {rec.userName}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {rec.department || 'General'} · In: {rec.checkIn || '—'} · Out: {rec.checkOut || '—'}
                        </span>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 shrink-0">
                        {rec.status === 'Late' ? 'Late' : rec.missingPunch ? 'Missing Out' : rec.status}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Upcoming Events */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  Upcoming Company Events
                </h3>
                <button
                  type="button"
                  onClick={() => navigate('/calendar')}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  Open Calendar →
                </button>
              </div>

              {sectionErrors.events ? (
                <SectionError
                  message={sectionErrors.events}
                  onRetry={() => fetchSection('events')}
                />
              ) : upcomingEvents.length === 0 ? (
                <div className="p-6 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-400">
                  No upcoming company events scheduled this month.
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {upcomingEvents.slice(0, 4).map((evt) => (
                    <div
                      key={evt._id || evt.id}
                      className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-900 dark:text-white block">
                          {evt.title}
                        </span>
                        <span className="text-[11px] text-slate-500 font-mono">
                          {evt.startDate}
                        </span>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
                        {evt.category}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </main>
      </div>

      {/* Rejection Reason Confirmation Modal */}
      {rejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <form
            onSubmit={handleConfirmReject}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {rejectModal.kind === 'leave' ? 'Reject Leave Request' : 'Reject Attendance Correction'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {rejectModal.item.userName} ·{' '}
                  {rejectModal.kind === 'leave'
                    ? `${rejectModal.item.startDate} → ${rejectModal.item.endDate}`
                    : rejectModal.item.date}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRejectModal(null)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="p-5 flex flex-col gap-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Reason for rejection (shared with employee) *
              </label>
              <textarea
                rows={3}
                required
                autoFocus
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Enter the actual reason (e.g., critical release deadline, insufficient coverage)..."
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40">
              <button
                type="button"
                onClick={() => setRejectModal(null)}
                className="px-4 h-9 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingReject || !rejectReason.trim()}
                className="px-4 h-9 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {submittingReject ? 'Rejecting...' : 'Confirm Reject'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default HRDashboard;
