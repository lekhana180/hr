import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import Avatar from '../components/Avatar';
import WebPunchCard from '../components/WebPunchCard';
import { attendanceAPI, shiftAPI, authAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSearchParams } from 'react-router-dom';

const REGULARIZATION_REASONS = [
  'Approved late arrival (traffic / commute)',
  'Client meeting / Off-site work',
  'Biometric terminal sync delay / Badge glitch',
  'Work from Home / Remote check-in',
  'Medical / Personal emergency (approved by manager)'
];

const getStatusBadgeClass = (status) => {
  const s = (status || '').toLowerCase();
  if (s === 'present') return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300';
  if (s === 'late') return 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300';
  if (s === 'on leave') return 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300';
  if (s === 'early exit') return 'bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300';
  return 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300';
};

const AttendancePage = () => {
  const { showToast, user } = useAuth();
  const [searchParams] = useSearchParams();

const canManageTeam = useMemo(() => {
    const role = (user?.role || '').toUpperCase();
    return (
      role === 'SUPER_ADMIN' ||
      role === 'ADMIN' ||
      role.includes('HR') ||
      role.includes('MANAGER')
    );
  }, [user]);

  const [activeTab, setActiveTab] = useState(
    searchParams.get('tab') || (canManageTeam ? 'team' : 'my')
  ); // 'my' | 'schedule' | 'team' | 'regularizations'
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [summary, setSummary] = useState(null);
  const [logs, setLogs] = useState([]);
  const [myLogs, setMyLogs] = useState([]);
  const [mySummary, setMySummary] = useState({ totalDays: 0, presentDays: 0, lateDays: 0, regularizedDays: 0 });
  const [myAdjustments, setMyAdjustments] = useState([]);
  const [adjustments, setAdjustments] = useState([]);

  // Shift & Work Schedule state
  const [shifts, setShifts] = useState([]);
  const [company, setCompany] = useState(null);
  const [scheduleLoading, setScheduleLoading] = useState(false);

  // Synchronize tab based on permissions
  useEffect(() => {
    if (!canManageTeam && activeTab === 'team') {
      setActiveTab('my');
    }
  }, [canManageTeam, activeTab]);

  // Filters
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || 'All');
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [deptFilter, setDeptFilter] = useState(searchParams.get('department') || 'All');
  const [dateFilter, setDateFilter] = useState(new Date().toISOString().split('T')[0]);
  const [endDateFilter, setEndDateFilter] = useState(new Date().toISOString().split('T')[0]);

// Modals
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [remarkTarget, setRemarkTarget] = useState(null);
  const [remarkText, setRemarkText] = useState('');

  // Regularization modal (mode: 'direct' for HR/Admin/Manager updating late comers, 'request' for submitting a request)
  const [regularizeModal, setRegularizeModal] = useState(null); // { mode: 'direct' | 'request', record?: object }
  const [regForm, setRegForm] = useState({
    date: new Date().toISOString().split('T')[0],
    checkInTime: '09:00 AM',
    checkOutTime: '05:30 PM',
    status: 'Present',
    reason: REGULARIZATION_REASONS[0],
    remark: ''
  });

  const fetchAttendance = useCallback(async () => {
    setLoading(true);
    try {
const logsQuery =
        endDateFilter && endDateFilter >= dateFilter && endDateFilter !== dateFilter
          ? { startDate: dateFilter, endDate: endDateFilter }
          : { date: dateFilter };

      const [sumRes, logsRes, myRes, adjRes] = await Promise.all([
        canManageTeam ? attendanceAPI.getSummary({ date: dateFilter }).catch(() => ({ data: {} })) : Promise.resolve({ data: {} }),
        canManageTeam ? attendanceAPI.getToday(logsQuery).catch(() => ({ data: { logs: [] } })) : Promise.resolve({ data: { logs: [] } }),
        attendanceAPI.getMy().catch(() => ({ data: { history: [], logs: [], adjustments: [] } })),
        canManageTeam ? attendanceAPI.getAdjustments().catch(() => ({ data: { adjustments: [] } })) : Promise.resolve({ data: { adjustments: [] } })
      ]);

      if (sumRes.data?.success) setSummary(sumRes.data);
      if (logsRes.data?.success) setLogs(logsRes.data.logs || []);
      if (myRes.data?.success) {
        const personalHistory = myRes.data.history || myRes.data.logs || [];
        setMyLogs(personalHistory);
        if (myRes.data.summary) setMySummary(myRes.data.summary);
        setMyAdjustments(myRes.data.adjustments || []);
      }
      if (adjRes.data?.success) {
        setAdjustments(adjRes.data.adjustments || []);
      }
    } catch (err) {
      console.error('Failed to load attendance records:', err);
    } finally {
      setLoading(false);
    }
  }, [dateFilter, endDateFilter, canManageTeam]);

  useEffect(() => {
    fetchAttendance();
}, [fetchAttendance]);


  const fetchSchedule = async () => {
    setScheduleLoading(true);
    try {
      const [shiftRes, compRes] = await Promise.all([
        shiftAPI.getAll().catch(() => ({ data: { shifts: [] } })),
        authAPI.getCompany().catch(() => ({ data: { company: null } }))
      ]);
      if (shiftRes.data?.shifts) setShifts(shiftRes.data.shifts);
      if (compRes.data?.company) setCompany(compRes.data.company);
    } catch (err) {
      console.error('Failed to load schedule data:', err);
    } finally {
      setScheduleLoading(false);
    }
  };

  useEffect(() => {
    fetchSchedule();
  }, [user]);

  // Determine assigned shift strictly from API / Auth data (only when assigned by HR)
  const assignedShift = useMemo(() => {
    if (!shifts || shifts.length === 0) return null;
    // Check if shift details have been assigned and updated by HR
    const userShiftMatch = shifts.find(s =>
      (user?.shiftId && (String(s._id) === String(user.shiftId) || String(s.id) === String(user.shiftId))) ||
      (user?.shift && (String(s._id) === String(user.shift) || s.name?.toLowerCase() === String(user.shift).toLowerCase()))
    );
    if (userShiftMatch) return userShiftMatch;

    return null;
  }, [shifts, user]);

  const scheduleDetails = useMemo(() => {
    if (!assignedShift) return null;

    const workDaysPerWeek = company?.attendanceSettings?.workDaysPerWeek ?? 5;
    const standardHours = company?.attendanceSettings?.standardHoursPerDay ?? 8;
    const graceMinutes = assignedShift.gracePeriodMinutes ?? 15;
    const lateThreshold = company?.attendanceSettings?.lateThresholdMinutes ?? 15;
    const halfDayHours = company?.attendanceSettings?.halfDayHours ?? 4;

    const formatTime12h = (t) => {
      if (!t) return '—';
      const parts = t.split(':');
      let h = parseInt(parts[0], 10);
      const m = parts[1] || '00';
      const ampm = h >= 12 ? 'PM' : 'AM';
      h = h % 12 || 12;
      return `${h.toString().padStart(2, '0')}:${m} ${ampm}`;
    };

    let totalWindowHours = 0;
    if (assignedShift.startTime && assignedShift.endTime) {
      const [sh, sm] = assignedShift.startTime.split(':').map(Number);
      const [eh, em] = assignedShift.endTime.split(':').map(Number);
      let startMinutes = sh * 60 + sm;
      let endMinutes = eh * 60 + em;
      if (endMinutes < startMinutes) endMinutes += 24 * 60;
      totalWindowHours = Math.round(((endMinutes - startMinutes) / 60) * 10) / 10;
    }

    const breakHours = Math.max(0, totalWindowHours - standardHours);

    let workingDaysText = 'Monday – Friday';
    let weeklyOffText = 'Saturday & Sunday';
    if (workDaysPerWeek === 6) {
      workingDaysText = 'Monday – Saturday';
      weeklyOffText = 'Sunday';
    } else if (workDaysPerWeek === 7) {
      workingDaysText = 'Monday – Sunday';
      weeklyOffText = 'None';
    } else if (workDaysPerWeek < 5) {
      workingDaysText = `${workDaysPerWeek} Days / Week`;
      weeklyOffText = `${7 - workDaysPerWeek} Days / Week`;
    }

    const effectiveDate = user?.joiningDate
      ? new Date(user.joiningDate).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
      : assignedShift.createdAt
      ? new Date(assignedShift.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
      : 'Active';

    const daysOfWeek = [
      { name: 'Monday', short: 'Mon' },
      { name: 'Tuesday', short: 'Tue' },
      { name: 'Wednesday', short: 'Wed' },
      { name: 'Thursday', short: 'Thu' },
      { name: 'Friday', short: 'Fri' },
      { name: 'Saturday', short: 'Sat' },
      { name: 'Sunday', short: 'Sun' }
    ];

    const weeklyDays = daysOfWeek.map((day, idx) => {
      const isWorkingDay = idx < workDaysPerWeek;
      return {
        ...day,
        isWorkingDay,
        shiftName: isWorkingDay ? assignedShift.name : 'Weekly Off',
        timing: isWorkingDay
          ? `${formatTime12h(assignedShift.startTime)} – ${formatTime12h(assignedShift.endTime)}`
          : 'Off Duty / Rest Day',
        hours: isWorkingDay ? `${standardHours} hrs` : '0 hrs'
      };
    });

    return {
      shiftName: assignedShift.name,
      shiftStatus: assignedShift.status || 'ACTIVE',
      isDefault: Boolean(assignedShift.isDefault),
      startTimeFormatted: formatTime12h(assignedShift.startTime),
      endTimeFormatted: formatTime12h(assignedShift.endTime),
      rawStartTime: assignedShift.startTime,
      rawEndTime: assignedShift.endTime,
      totalWindowHours,
      standardHours,
      breakHours,
      graceMinutes,
      lateThreshold,
      halfDayHours,
      workDaysPerWeek,
      workingDaysText,
      weeklyOffText,
      effectiveDate,
      weeklyDays
    };
  }, [assignedShift, company, user]);


  const handleSyncMachine = async () => {
    setSyncing(true);
    try {
      const res = await attendanceAPI.syncBiometricMachine();
      if (res.data?.success) {
        showToast(res.data.message || 'Punches synchronized from Biometric Terminal!', 'success');
        await fetchAttendance();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setSyncing(false);
    }
  };

  const openRemarkModal = (record, e) => {
    if (e) e.stopPropagation();
    setRemarkTarget(record);
    setRemarkText(record.remark || '');
  };

  const handleSaveRemark = async (e) => {
    e.preventDefault();
    if (!remarkTarget) return;
    setSubmitting(true);
    try {
      const res = await attendanceAPI.updateRemark(remarkTarget._id, remarkText);
      if (res.data?.success) {
        showToast('Remark saved to attendance record.', 'success');
        setRemarkTarget(null);
        setRemarkText('');
        await fetchAttendance();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save remark.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openRegularizeModal = (mode, record = null, e = null) => {
    if (e) e.stopPropagation();
    setRegularizeModal({ mode, record });
    setRegForm({
      date: record?.date || dateFilter,
      checkInTime: record?.checkIn && record.checkIn !== '--:--' ? record.checkIn : '09:00 AM',
      checkOutTime: record?.checkOut && record.checkOut !== '--:--' ? record.checkOut : '05:30 PM',
      status: 'Present',
      reason: REGULARIZATION_REASONS[0],
      remark: record?.remark || ''
    });
  };

  const handleSubmitRegularization = async (e) => {
    e.preventDefault();
    if (!regularizeModal) return;
    setSubmitting(true);
    try {
      if (regularizeModal.mode === 'direct' && regularizeModal.record?._id) {
        const res = await attendanceAPI.regularize(regularizeModal.record._id, {
          checkInTime: regForm.checkInTime,
          checkOutTime: regForm.checkOutTime,
          status: regForm.status,
          reason: regForm.reason,
          remark: regForm.remark
        });
        if (res.data?.success) {
          showToast(res.data.message || 'Attendance regularized successfully.', 'success');
          setRegularizeModal(null);
          await fetchAttendance();
        }
      } else {
        const res = await attendanceAPI.requestAdjustment({
          attendanceId: regularizeModal.record?._id || undefined,
          employeeName: regularizeModal.record?.userName || user?.name || '',
          date: regForm.date,
          checkInTime: regForm.checkInTime,
          checkOutTime: regForm.checkOutTime,
          requestedStatus: regForm.status,
          reason: regForm.reason,
          remark: regForm.remark
        });
        if (res.data?.success) {
          showToast('Regularization request submitted for approval.', 'success');
          setRegularizeModal(null);
          await fetchAttendance();
        }
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to submit regularization.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewAdjustment = async (adjId, action) => {
    setSubmitting(true);
    try {
      const res = await attendanceAPI.approveAdjustment(adjId, action);
      if (res.data?.success) {
        showToast(res.data.message || `Request ${action.toLowerCase()}.`, action === 'Approved' ? 'success' : 'info');
        await fetchAttendance();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update request.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const departments = useMemo(() => {
    const set = new Set(logs.map((l) => l.department).filter(Boolean));
    return ['All', ...Array.from(set).sort()];
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      const name = (log.userName || log.employeeName || '').toLowerCase();
      const code = (log.userCode || log.employeeCode || log.employeeId || '').toLowerCase();
      const dept = (log.department || '').toLowerCase();
      const remark = (log.remark || '').toLowerCase();
      const matchesSearch = !q || name.includes(q) || code.includes(q) || dept.includes(q) || remark.includes(q);
      const matchesDept = deptFilter === 'All' || log.department === deptFilter;
      const matchesStatus =
        statusFilter === 'All' ||
        (statusFilter === 'Missing Punch'
          ? Boolean(log.missingPunch) || !log.checkOut || log.checkOut === '--:--' || log.checkOut === 'Active'
          : (log.status || 'Present').toLowerCase() === statusFilter.toLowerCase());
      return matchesSearch && matchesDept && matchesStatus;
    });
  }, [logs, search, deptFilter, statusFilter]);

  const lateComers = useMemo(
    () => logs.filter((l) => (l.status || '').toLowerCase() === 'late'),
    [logs]
  );

  const pendingAdjustmentsCount = useMemo(
    () => adjustments.filter((a) => a.status === 'Pending').length,
    [adjustments]
  );

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 font-sans">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar breadcrumb="AI Samrat / Attendance" onToggleMobileMenu={() => setMobileOpen((prev) => !prev)} />

        <main className="p-4 sm:p-6 lg:p-8 flex flex-col gap-6 max-w-7xl w-full mx-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {canManageTeam ? 'Attendance Management' : 'My Attendance'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
{canManageTeam
                  ? 'Track your attendance, review team attendance details, add remarks, and regularize late arrivals.'
                  : 'Personal punch history, working hours, and attendance dispute requests.'}
              </p>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap self-start sm:self-auto">
              <button
                type="button"
                onClick={() => openRegularizeModal('request', null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 shadow-2xs"
              >
                <span className="material-symbols-outlined text-[16px]">edit_calendar</span>
                <span>Request Regularization</span>
              </button>

{canManageTeam && (
                <button
                  type="button"
                  onClick={handleSyncMachine}
                  disabled={syncing}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm shadow-blue-600/30 transition-colors disabled:opacity-50"
                >
                  <span className={`material-symbols-outlined text-[16px] ${syncing ? 'animate-spin' : ''}`}>
                    sync
                  </span>
<span>{syncing ? 'Syncing...' : 'Sync Biometric'}</span>
                </button>
              )}
            </div>
          </div>

{/* Simple Web Punch Card */}
          <WebPunchCard onPunchChange={fetchAttendance} />

          {/* Navigation Sub-Tabs */}
          <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveTab('my')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 shrink-0 ${
                activeTab === 'my'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">person</span>
              <span>My Attendance</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('schedule')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 shrink-0 ${
                activeTab === 'schedule'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">calendar_clock</span>
              <span>My Work Schedule</span>
            </button>

            {canManageTeam && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab('team')}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 shrink-0 ${
                    activeTab === 'team'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">groups</span>
                  <span>Team Attendance</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('regularizations')}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 shrink-0 ${
                    activeTab === 'regularizations'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">rule</span>
                  <span>Late Comers & Regularization</span>
                  {(lateComers.length > 0 || pendingAdjustmentsCount > 0) && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                        activeTab === 'regularizations'
                          ? 'bg-white/20 text-white'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      }`}
                    >
                      {lateComers.length + pendingAdjustmentsCount}
                    </span>
                  )}
                </button>
              </>
            )}
          </div>

          {/* TAB 1: MY ATTENDANCE */}
          {activeTab === 'my' && (
            <div className="flex flex-col gap-6">
              {/* Personal KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
                  <span className="text-[11px] text-slate-500 font-semibold">Total Days Logged</span>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{mySummary.totalDays}</p>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
                  <span className="text-[11px] text-slate-500 font-semibold">On-Time Present</span>
                  <p className="text-2xl font-bold text-emerald-600 mt-1">{mySummary.presentDays}</p>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
                  <span className="text-[11px] text-slate-500 font-semibold">Late Arrivals</span>
                  <p className="text-2xl font-bold text-amber-500 mt-1">{mySummary.lateDays}</p>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
                  <span className="text-[11px] text-slate-500 font-semibold">Regularized</span>
                  <p className="text-2xl font-bold text-blue-600 mt-1">{mySummary.regularizedDays}</p>
                </div>
              </div>

              {/* Personal Attendance History */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-sm p-6 flex flex-col gap-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h3 className="font-bold text-base text-slate-900 dark:text-white">
                      My Attendance History ({user?.name || 'Employee'})
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Add personal remarks or submit a regularization request for late check-ins.
                    </p>
                  </div>
                </div>

                {loading ? (
                  <div className="py-10 text-center text-xs text-slate-400">Loading your attendance...</div>
                ) : myLogs.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                    No personal attendance punches recorded yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-400">
                          <th className="py-3 px-4">Date</th>
                          <th className="py-3 px-4">Check-In</th>
                          <th className="py-3 px-4">Check-Out</th>
                          <th className="py-3 px-4">Hours</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4">Remark</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {myLogs.map((log) => (
                          <tr key={log._id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                            <td className="py-3 px-4 font-mono font-medium text-slate-900 dark:text-white">{log.date}</td>
                            <td className="py-3 px-4 font-mono text-blue-600 font-semibold">{log.checkIn || '—'}</td>
                            <td className="py-3 px-4 font-mono text-slate-500">{log.checkOut || 'Active'}</td>
                            <td className="py-3 px-4 font-mono text-slate-500">{log.workingHours || '—'}</td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${getStatusBadgeClass(log.status)}`}>
                                  {log.status || 'Present'}
                                </span>
                                {log.isRegularized && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300">
                                    Regularized
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-[200px] truncate" title={log.remark || ''}>
                              {log.remark || <span className="text-slate-400 italic">No remark</span>}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={(e) => openRemarkModal(log, e)}
                                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                  {log.remark ? 'Edit Remark' : 'Add Remark'}
                                </button>
                                {(log.status === 'Late' || log.status === 'Early Exit' || log.status === 'Absent') && (
                                  <button
                                    type="button"
                                    onClick={(e) => openRegularizeModal('request', log, e)}
                                    className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-semibold"
                                  >
                                    Regularize
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* My Regularization Requests */}
              {myAdjustments.length > 0 && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-sm p-6 flex flex-col gap-3">
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                    My Regularization Requests
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-400">
                          <th className="py-2.5 px-4">Date</th>
                          <th className="py-2.5 px-4">Requested Time</th>
                          <th className="py-2.5 px-4">Reason</th>
                          <th className="py-2.5 px-4">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {myAdjustments.map((adj) => (
                          <tr key={adj._id}>
                            <td className="py-2.5 px-4 font-mono">{adj.date}</td>
                            <td className="py-2.5 px-4 font-mono">{adj.checkInTime} – {adj.checkOutTime}</td>
                            <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">{adj.reason}</td>
                            <td className="py-2.5 px-4">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                  adj.status === 'Approved'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : adj.status === 'Rejected'
                                      ? 'bg-rose-50 text-rose-700'
                                      : 'bg-amber-50 text-amber-700'
                                }`}
                              >
                                {adj.status}
                              </span>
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

          {/* TAB 2: TEAM MEMBERS ATTENDANCE */}
          {activeTab === 'team' && (
            <>
              {/* 4 Summary KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div
                  onClick={() => setStatusFilter(statusFilter === 'Present' ? 'All' : 'Present')}
                  className={`bg-white dark:bg-slate-900 border rounded-2xl p-4 shadow-sm cursor-pointer transition-all ${
                    statusFilter === 'Present' ? 'border-emerald-500 ring-1 ring-emerald-500' : 'border-slate-200/90 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <span className="text-[11px] text-slate-500 font-semibold">Present</span>
                  <p className="text-2xl font-bold text-emerald-600 mt-1">
                    {summary?.present ?? logs.filter((l) => (l.status || '').toLowerCase() === 'present').length}
                  </p>
                  <span className="text-[10px] text-slate-400 mt-1 block">Click to filter</span>
                </div>

                <div
                  onClick={() => setStatusFilter(statusFilter === 'Late' ? 'All' : 'Late')}
                  className={`bg-white dark:bg-slate-900 border rounded-2xl p-4 shadow-sm cursor-pointer transition-all ${
                    statusFilter === 'Late' ? 'border-amber-500 ring-1 ring-amber-500' : 'border-slate-200/90 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <span className="text-[11px] text-slate-500 font-semibold">Late Comers</span>
                  <p className="text-2xl font-bold text-amber-500 mt-1">
                    {summary?.late ?? lateComers.length}
                  </p>
                  <span className="text-[10px] text-slate-400 mt-1 block">Eligible for regularization</span>
                </div>

                <div
                  onClick={() => setStatusFilter(statusFilter === 'On Leave' ? 'All' : 'On Leave')}
                  className={`bg-white dark:bg-slate-900 border rounded-2xl p-4 shadow-sm cursor-pointer transition-all ${
                    statusFilter === 'On Leave' ? 'border-blue-500 ring-1 ring-blue-500' : 'border-slate-200/90 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <span className="text-[11px] text-slate-500 font-semibold">On Leave</span>
                  <p className="text-2xl font-bold text-blue-600 mt-1">
                    {summary?.onLeave ?? logs.filter((l) => (l.status || '').toLowerCase() === 'on leave').length}
                  </p>
                  <span className="text-[10px] text-slate-400 mt-1 block">Authorized leave</span>
                </div>

                <div
                  onClick={() => setStatusFilter(statusFilter === 'Absent' ? 'All' : 'Absent')}
                  className={`bg-white dark:bg-slate-900 border rounded-2xl p-4 shadow-sm cursor-pointer transition-all ${
                    statusFilter === 'Absent' ? 'border-rose-500 ring-1 ring-rose-500' : 'border-slate-200/90 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <span className="text-[11px] text-slate-500 font-semibold">Absent</span>
                  <p className="text-2xl font-bold text-rose-600 mt-1">
                    {summary?.absent ?? logs.filter((l) => (l.status || '').toLowerCase() === 'absent').length}
                  </p>
                  <span className="text-[10px] text-slate-400 mt-1 block">No check-in recorded</span>
                </div>
              </div>

              {/* Filters Bar */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3 shadow-sm">
                <div className="relative flex-1">
                  <span className="material-symbols-outlined absolute left-3 top-2.5 text-[18px] text-slate-400">
                    search
                  </span>
                  <input
                    type="text"
                    placeholder="Search team member by name, ID, department, or remark..."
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
                    {departments.map((d) => (
                      <option key={d} value={d}>{d === 'All' ? 'All Departments' : d}</option>
                    ))}
                  </select>

                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 font-medium focus:outline-none"
                  >
                    <option value="All">All Statuses</option>
                    <option value="Present">Present</option>
                    <option value="Late">Late</option>
                    <option value="Missing Punch">Missing Punch</option>
                    <option value="Early Exit">Early Exit</option>
                    <option value="On Leave">On Leave</option>
                    <option value="Absent">Absent</option>
                  </select>

                  <input
                    type="date"
                    aria-label="Start date"
                    value={dateFilter}
                    onChange={(e) => {
                      setDateFilter(e.target.value);
                      if (e.target.value > endDateFilter) setEndDateFilter(e.target.value);
                    }}
                    className="h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 font-medium focus:outline-none"
                  />
                  <span className="text-xs text-slate-400">to</span>
                  <input
                    type="date"
                    aria-label="End date"
                    min={dateFilter}
                    value={endDateFilter}
                    onChange={(e) => setEndDateFilter(e.target.value)}
                    className="h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 font-medium focus:outline-none"
                  />
                </div>
              </div>

              {/* Team Table */}
              {loading ? (
                <div className="p-12 text-center text-xs text-slate-400 flex flex-col items-center gap-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
                  <span className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></span>
                  <span>Loading team attendance records...</span>
                </div>
              ) : filteredLogs.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-12 text-center shadow-sm flex flex-col items-center justify-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[26px]">fingerprint</span>
                  </div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    No team attendance records for {dateFilter}
                  </h3>
                  <p className="text-xs text-slate-500 max-w-sm">
                    Sync biometric punches or pick another date to view team attendance details.
                  </p>
                  {canManageTeam && (
                    <button
                      type="button"
                      onClick={handleSyncMachine}
                      className="mt-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-semibold hover:bg-blue-700 shadow-sm"
                    >
                      Sync Biometric Terminal
                    </button>
                  )}
                </div>
              ) : (
                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200/80 dark:border-slate-800 text-[11px] font-semibold text-slate-400 bg-slate-50/50 dark:bg-slate-800/40">
                          <th className="py-3.5 px-4 font-semibold">Team Member</th>
                          <th className="py-3.5 px-4 font-semibold">Department</th>
                          <th className="py-3.5 px-4 font-semibold">Check-In</th>
                          <th className="py-3.5 px-4 font-semibold">Check-Out</th>
                          <th className="py-3.5 px-4 font-semibold">Hours</th>
                          <th className="py-3.5 px-4 font-semibold">Status</th>
                          <th className="py-3.5 px-4 font-semibold">Remark</th>
                          <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {filteredLogs.map((log) => {
                          const isLate = (log.status || '').toLowerCase() === 'late';
                          return (
                            <tr
                              key={log._id || log.id}
                              onClick={() => setSelectedRecord(log)}
                              className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                            >
                              <td className="py-3.5 px-4">
                                <div className="flex items-center gap-3">
                                  <Avatar src={log.userAvatar || log.avatar} name={log.userName || log.employeeName} size="sm" />
                                  <div className="min-w-0">
                                    <span className="font-bold text-slate-900 dark:text-white block truncate">
                                      {log.userName || log.employeeName}
                                    </span>
                                    <span className="text-[11px] text-slate-400 font-mono">
                                      {log.userCode || log.employeeCode || 'EMP'} · {log.designation || 'Staff'}
                                    </span>
                                  </div>
                                </div>
                              </td>

                              <td className="py-3.5 px-4 font-medium text-slate-700 dark:text-slate-300">
                                {log.department || 'General'}
                              </td>

                              <td className="py-3.5 px-4 font-mono font-semibold text-blue-600">
                                {log.checkIn || log.firstCheckIn || '—'}
                              </td>

                              <td className="py-3.5 px-4 font-mono text-slate-600 dark:text-slate-300">
                                {log.checkOut || log.lastCheckOut || 'Active'}
                              </td>

                              <td className="py-3.5 px-4 font-mono text-slate-500">
                                {log.workingHours || 'In session'}
                              </td>

                              <td className="py-3.5 px-4">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${getStatusBadgeClass(log.status)}`}>
                                    {log.status || 'Present'}
                                  </span>
                                  {log.isRegularized && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300">
                                      Regularized
                                    </span>
                                  )}
                                </div>
                              </td>

                              <td className="py-3.5 px-4 max-w-[180px]">
                                {log.remark ? (
                                  <span className="text-slate-700 dark:text-slate-300 block truncate" title={log.remark}>
                                    {log.remark}
                                  </span>
                                ) : (
                                  <span className="text-slate-400 italic">No remark</span>
                                )}
                              </td>

                              <td className="py-3.5 px-4 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    title="Add or Edit Remark"
                                    onClick={(e) => openRemarkModal(log, e)}
                                    className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                                  >
                                    Remark
                                  </button>

                                  {canManageTeam && (
                                    <button
                                      type="button"
                                      title="Regularize Attendance"
                                      onClick={(e) => openRegularizeModal('direct', log, e)}
                                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                                        isLate
                                          ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-xs'
                                          : 'border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40'
                                      }`}
                                    >
                                      Regularize
                                    </button>
                                  )}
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
            </>
)}

          {/* TAB 3: LATE COMERS & REGULARIZATION QUEUE */}
          {activeTab === 'regularizations' && canManageTeam && (
            <div className="flex flex-col gap-6">
              {/* Late Comers for Selected Date */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-sm p-6 flex flex-col gap-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-base text-slate-900 dark:text-white">
                      Late Comers ({dateFilter})
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Update late arrivals directly to Present, adjust punch times, and record a remark.
                    </p>
                  </div>
                  <input
                    type="date"
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                    className="h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 font-medium"
                  />
                </div>

                {lateComers.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                    No late comers recorded for {dateFilter}.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-400">
                          <th className="py-3 px-4">Employee</th>
                          <th className="py-3 px-4">Department</th>
                          <th className="py-3 px-4">Check-In</th>
                          <th className="py-3 px-4">Remark</th>
                          <th className="py-3 px-4 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {lateComers.map((log) => (
                          <tr key={log._id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                            <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                              {log.userName || log.employeeName}
                            </td>
                            <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{log.department}</td>
                            <td className="py-3 px-4 font-mono font-semibold text-amber-600">{log.checkIn}</td>
                            <td className="py-3 px-4 text-slate-500 max-w-[200px] truncate">
                              {log.remark || <span className="italic text-slate-400">No remark</span>}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={(e) => openRemarkModal(log, e)}
                                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                  Add Remark
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => openRegularizeModal('direct', log, e)}
                                  className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold"
                                >
                                  Regularize Late Comer
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

              </div>

              {/* Regularization Requests Queue */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-sm p-6 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-base text-slate-900 dark:text-white">
                      Regularization Requests
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Approve or reject employee-submitted late arrival and punch correction requests.
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 text-xs font-semibold">
                    {pendingAdjustmentsCount} Pending
                  </span>
                </div>

                {adjustments.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                    No regularization requests submitted yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-400">
                          <th className="py-3 px-4">Employee</th>
                          <th className="py-3 px-4">Date</th>
                          <th className="py-3 px-4">Requested Punch</th>
                          <th className="py-3 px-4">Reason & Remark</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Review</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {adjustments.map((adj) => (
                          <tr key={adj._id}>
                            <td className="py-3 px-4">
                              <span className="font-bold text-slate-900 dark:text-white block">{adj.employeeName}</span>
                              <span className="text-[11px] text-slate-400">{adj.department || 'General'}</span>
                            </td>
                            <td className="py-3 px-4 font-mono">{adj.date}</td>
                            <td className="py-3 px-4 font-mono">
                              <span className="text-blue-600 font-semibold">{adj.checkInTime}</span>
                              <span className="text-slate-400"> – {adj.checkOutTime}</span>
                            </td>
                            <td className="py-3 px-4 max-w-[260px]">
                              <p className="text-slate-700 dark:text-slate-300 font-medium">{adj.reason}</p>
                              {adj.remark && <p className="text-[11px] text-slate-400 mt-0.5">Remark: {adj.remark}</p>}
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                  adj.status === 'Approved'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : adj.status === 'Rejected'
                                      ? 'bg-rose-50 text-rose-700'
                                      : 'bg-amber-50 text-amber-700'
                                }`}
                              >
                                {adj.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right">
                              {adj.status === 'Pending' ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={() => handleReviewAdjustment(adj._id, 'Approved')}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold disabled:opacity-50"
                                  >
                                    Approve
                                  </button>
                                  <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={() => handleReviewAdjustment(adj._id, 'Rejected')}
                                    className="px-2.5 py-1 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-[11px] font-semibold disabled:opacity-50"
                                  >
                                    Reject
                                  </button>
                                </div>
                              ) : (
                                <span className="text-[11px] text-slate-400">
                                  By {adj.approvedBy || 'Manager'}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        
          {/* TAB 4: MY WORK SCHEDULE */}
          {activeTab === 'schedule' && (
            /* My Work Schedule Sub-Tab */
            <div className="flex flex-col gap-6">
              {scheduleLoading ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-12 text-center flex flex-col items-center justify-center gap-3">
                  <span className="w-7 h-7 border-2 border-blue-600/30 border-t-blue-600 rounded-full animate-spin"></span>
                  <span className="text-xs text-slate-500 font-medium">Loading your work schedule...</span>
                </div>
              ) : !assignedShift || !scheduleDetails ? (
                /* Proper Empty State: No Schedule Assigned */
                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-12 text-center flex flex-col items-center justify-center gap-3 shadow-sm">
                  <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[32px]">calendar_clock</span>
                  </div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    No Work Schedule Assigned
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                    You currently have no shift or work schedule assigned. Shift details will be reflected here once updated and assigned by HR.
                  </p>
                </div>
              ) : (
                <>
                  {/* Top Shift Overview Banner */}
                  <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                        <span className="material-symbols-outlined text-[26px]">schedule</span>
                      </div>
                      <div>
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                            {scheduleDetails.shiftName}
                          </h2>
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            {scheduleDetails.shiftStatus}
                          </span>
                          {scheduleDetails.isDefault && (
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                              Company Default
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          Assigned to {user?.name || 'Employee'} • {scheduleDetails.workingDaysText} • {scheduleDetails.startTimeFormatted} to {scheduleDetails.endTimeFormatted}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={fetchSchedule}
                      disabled={scheduleLoading}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 shadow-sm transition disabled:opacity-50 self-start sm:self-auto"
                      title="Refresh schedule"
                    >
                      <span className={`material-symbols-outlined text-[16px] ${scheduleLoading ? 'animate-spin' : ''}`}>
                        refresh
                      </span>
                      <span>Refresh Schedule</span>
                    </button>
                  </div>

                  {/* 6 Metric Cards: Shift Details */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col">
                      <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                        Assigned Shift
                      </span>
                      <span className="text-sm font-bold text-slate-900 dark:text-white mt-1 truncate">
                        {scheduleDetails.shiftName}
                      </span>
                      <span className="text-[10px] text-slate-400 mt-0.5">
                        {scheduleDetails.isDefault ? 'Default Shift' : 'Assigned Shift'}
                      </span>
                    </div>

                    <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col">
                      <span className="text-[11px] font-semibold text-blue-500 uppercase tracking-wider">
                        Shift Timings
                      </span>
                      <span className="text-sm font-bold text-slate-900 dark:text-white mt-1 truncate font-mono">
                        {scheduleDetails.startTimeFormatted} – {scheduleDetails.endTimeFormatted}
                      </span>
                      <span className="text-[10px] text-slate-400 mt-0.5">
                        {scheduleDetails.totalWindowHours}h Shift Window
                      </span>
                    </div>

                    <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col">
                      <span className="text-[11px] font-semibold text-emerald-500 uppercase tracking-wider">
                        Working Days
                      </span>
                      <span className="text-sm font-bold text-slate-900 dark:text-white mt-1 truncate">
                        {scheduleDetails.workingDaysText}
                      </span>
                      <span className="text-[10px] text-slate-400 mt-0.5">
                        {scheduleDetails.workDaysPerWeek} Days / Week
                      </span>
                    </div>

                    <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col">
                      <span className="text-[11px] font-semibold text-purple-500 uppercase tracking-wider">
                        Weekly Off
                      </span>
                      <span className="text-sm font-bold text-slate-900 dark:text-white mt-1 truncate">
                        {scheduleDetails.weeklyOffText}
                      </span>
                      <span className="text-[10px] text-slate-400 mt-0.5">
                        {7 - scheduleDetails.workDaysPerWeek} Rest Days / Week
                      </span>
                    </div>

                    <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col">
                      <span className="text-[11px] font-semibold text-amber-500 uppercase tracking-wider">
                        Break Duration
                      </span>
                      <span className="text-sm font-bold text-slate-900 dark:text-white mt-1 truncate">
                        {scheduleDetails.breakHours > 0 ? `${scheduleDetails.breakHours}h Break` : 'Standard Break'}
                      </span>
                      <span className="text-[10px] text-slate-400 mt-0.5">
                        {scheduleDetails.graceMinutes}m Grace Period
                      </span>
                    </div>

                    <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col">
                      <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                        Effective Date
                      </span>
                      <span className="text-sm font-bold text-slate-900 dark:text-white mt-1 truncate font-mono">
                        {scheduleDetails.effectiveDate}
                      </span>
                      <span className="text-[10px] text-slate-400 mt-0.5">
                        Schedule Start
                      </span>
                    </div>
                  </div>

                  {/* Weekly Schedule Grid View */}
                  <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col gap-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                      <div>
                        <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                          <span className="material-symbols-outlined text-[20px] text-blue-600">calendar_month</span>
                          <span>Weekly Schedule View</span>
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Weekly shift roster and rest day allocation based on organizational attendance rules.
                        </p>
                      </div>
                      <span className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 self-start sm:self-auto">
                        Standard {scheduleDetails.standardHours}h / Day
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
                      {scheduleDetails.weeklyDays.map((d) => (
                        <div
                          key={d.name}
                          className={`rounded-2xl p-4 border transition-all flex flex-col justify-between gap-3 ${
                            d.isWorkingDay
                              ? 'bg-blue-50/30 dark:bg-blue-950/20 border-blue-200/80 dark:border-blue-900/40 hover:border-blue-400'
                              : 'bg-slate-50/60 dark:bg-slate-800/30 border-slate-200/70 dark:border-slate-800/80'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-bold text-xs text-slate-900 dark:text-white">
                                {d.name}
                              </span>
                              <span className="text-[10px] text-slate-400 font-mono">
                                {d.short}
                              </span>
                            </div>
                            <div className="mt-2">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                  d.isWorkingDay
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                {d.isWorkingDay ? 'Work Day' : 'Weekly Off'}
                              </span>
                            </div>
                          </div>

                          <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800/60 flex flex-col gap-0.5">
                            <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 truncate font-mono">
                              {d.timing}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {d.hours}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Attendance & Shift Guidelines Card (Genuine settings from Company API) */}
                  <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col gap-3">
                    <h3 className="font-bold text-xs text-slate-400 uppercase tracking-wider">
                      Work Schedule Policies & Thresholds
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                      <div className="flex items-start gap-2.5">
                        <span className="material-symbols-outlined text-[18px] text-amber-500 mt-0.5">alarm_on</span>
                        <div>
                          <span className="font-semibold text-slate-700 dark:text-slate-300 block">Late Mark Threshold</span>
                          <span className="text-[11px] text-slate-500">{scheduleDetails.lateThreshold} mins after shift start ({scheduleDetails.graceMinutes}m grace)</span>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5">
                        <span className="material-symbols-outlined text-[18px] text-blue-500 mt-0.5">hourglass_bottom</span>
                        <div>
                          <span className="font-semibold text-slate-700 dark:text-slate-300 block">Half-Day Minimum</span>
                          <span className="text-[11px] text-slate-500">Minimum {scheduleDetails.halfDayHours} hours of logged session required</span>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5">
                        <span className="material-symbols-outlined text-[18px] text-indigo-500 mt-0.5">location_on</span>
                        <div>
                          <span className="font-semibold text-slate-700 dark:text-slate-300 block">Work Location</span>
                          <span className="text-[11px] text-slate-500">{user?.workLocation || 'In-Office (HQ)'}</span>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5">
                        <span className="material-symbols-outlined text-[18px] text-emerald-500 mt-0.5">badge</span>
                        <div>
                          <span className="font-semibold text-slate-700 dark:text-slate-300 block">Employment Type</span>
                          <span className="text-[11px] text-slate-500">{user?.employmentType || 'Full-Time'}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Punch Details Modal */}
      {selectedRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden p-6 flex flex-col gap-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-white">
                Attendance Details
              </h3>
              <button onClick={() => setSelectedRecord(null)} className="text-slate-400 hover:text-slate-600">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="space-y-2.5">
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Employee:</span>
                <span className="font-bold text-slate-900 dark:text-white">{selectedRecord.userName || selectedRecord.employeeName}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Department:</span>
                <span className="font-medium text-slate-700 dark:text-slate-300">{selectedRecord.department}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Date:</span>
                <span className="font-mono">{selectedRecord.date || dateFilter}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Check-In / Out:</span>
                <span className="font-mono font-semibold text-blue-600">
                  {selectedRecord.checkIn || '—'} / {selectedRecord.checkOut || 'Active'}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400">Status:</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeClass(selectedRecord.status)}`}>
                  {selectedRecord.status || 'Present'}
                </span>
              </div>
              <div className="py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-400 block mb-1">Remark:</span>
                <p className="text-slate-700 dark:text-slate-300">
                  {selectedRecord.remark || 'No remark added.'}
                </p>
                {selectedRecord.remarkBy && (
                  <span className="text-[10px] text-slate-400">Updated by {selectedRecord.remarkBy}</span>
                )}
              </div>
              {selectedRecord.isRegularized && (
                <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800">
                  <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 block">
                    Regularized by {selectedRecord.regularizedBy || 'HR/Manager'}
                  </span>
                  <p className="text-[11px] text-indigo-600 dark:text-indigo-400 mt-0.5">
                    {selectedRecord.regularizationReason}
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const rec = selectedRecord;
                  setSelectedRecord(null);
                  openRemarkModal(rec);
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {selectedRecord.remark ? 'Edit Remark' : 'Add Remark'}
              </button>
              {canManageTeam && (
                <button
                  type="button"
                  onClick={() => {
                    const rec = selectedRecord;
                    setSelectedRecord(null);
                    openRegularizeModal('direct', rec);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                >
                  Regularize
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Remark Modal */}
      {remarkTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden flex flex-col">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  Attendance Remark
                </h3>
                <p className="text-[11px] text-slate-500">
                  {remarkTarget.userName || remarkTarget.employeeName || user?.name} · {remarkTarget.date}
                </p>
              </div>
              <button onClick={() => setRemarkTarget(null)} className="text-slate-400 hover:text-slate-600">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={handleSaveRemark} className="p-5 flex flex-col gap-4 text-xs">
              <div>
                <label htmlFor="attendance-remark-input" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Remark (max 500 characters)
                </label>
                <textarea
                  id="attendance-remark-input"
                  rows={4}
                  maxLength={500}
                  value={remarkText}
                  onChange={(e) => setRemarkText(e.target.value)}
                  placeholder="Enter note (e.g. Approved late arrival due to client call, WFH approved, etc.)"
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                />
                <span className="text-[10px] text-slate-400 mt-1 block text-right">
                  {remarkText.length}/500
                </span>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRemarkTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Save Remark'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Regularize Late Comer / Request Regularization Modal */}
      {regularizeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden flex flex-col">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  {regularizeModal.mode === 'direct' ? 'Regularize Late Comer / Attendance' : 'Request Attendance Regularization'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {regularizeModal.record
                    ? `${regularizeModal.record.userName || regularizeModal.record.employeeName || user?.name} · ${regularizeModal.record.date}`
                    : 'Submit a punch correction or late arrival regularization'}
                </p>
              </div>
              <button onClick={() => setRegularizeModal(null)} className="text-slate-400 hover:text-slate-600">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={handleSubmitRegularization} className="p-5 flex flex-col gap-4 text-xs">
              {!regularizeModal.record && (
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={regForm.date}
                    onChange={(e) => setRegForm({ ...regForm, date: e.target.value })}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Updated Check-In
                  </label>
                  <input
                    type="text"
                    required
                    value={regForm.checkInTime}
                    onChange={(e) => setRegForm({ ...regForm, checkInTime: e.target.value })}
                    placeholder="09:00 AM"
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Updated Check-Out
                  </label>
                  <input
                    type="text"
                    required
                    value={regForm.checkOutTime}
                    onChange={(e) => setRegForm({ ...regForm, checkOutTime: e.target.value })}
                    placeholder="05:30 PM"
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Updated Status *
                </label>
                <select
                  value={regForm.status}
                  onChange={(e) => setRegForm({ ...regForm, status: e.target.value })}
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                >
                  <option value="Present">Present (Regularized)</option>
                  <option value="Late">Late</option>
                  <option value="Early Exit">Early Exit</option>
                  <option value="On Leave">On Leave</option>
                  <option value="Absent">Absent</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Regularization Reason *
                </label>
                <select
                  value={regForm.reason}
                  onChange={(e) => setRegForm({ ...regForm, reason: e.target.value })}
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                >
                  {REGULARIZATION_REASONS.map((reason) => (
                    <option key={reason} value={reason}>{reason}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Remark (optional)
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={regForm.remark}
                  onChange={(e) => setRegForm({ ...regForm, remark: e.target.value })}
                  placeholder="Add any extra context or approval note..."
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRegularizeModal(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 shadow-sm disabled:opacity-50"
                >
                  {submitting
                    ? 'Saving...'
                    : regularizeModal.mode === 'direct'
                      ? 'Confirm Regularization'
                      : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AttendancePage;
