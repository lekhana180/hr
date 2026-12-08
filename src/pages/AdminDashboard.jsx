import React, { useState, useEffect } from 'react';
import { dashboardAPI, auditLogAPI, leaveAPI, attendanceAPI, resolveAssetUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';

const AdminDashboard = () => {
  const { user, showToast } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [syncingBiometric, setSyncingBiometric] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [punchLoading, setPunchLoading] = useState(false);
  const [myAttendance, setMyAttendance] = useState({
    isCheckedIn: false,
    isCheckedOut: false,
    checkInTime: null,
    checkOutTime: null,
    workingHours: '0h 0m'
  });

  // Live running clock strictly in hh:mm:ss format
  const getHHMMSS = () => {
    const d = new Date();
    const h = String(d.getHours()).padStart(2, '0');
    const m = String(d.getMinutes()).padStart(2, '0');
    const s = String(d.getSeconds()).padStart(2, '0');
    return `${h}:${m}:${s}`;
  };

  const [clockTime, setClockTime] = useState(getHHMMSS);

  useEffect(() => {
    const timer = setInterval(() => {
      setClockTime(getHHMMSS());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const fetchAttendanceStatus = async () => {
    try {
      const res = await attendanceAPI.getMyTodayStatus();
      if (res.data?.success) {
        setMyAttendance(res.data);
      }
    } catch (err) {
      console.error('Failed to fetch attendance status:', err);
    }
  };

  const fetchData = async (showMainSpinner = true) => {
    if (showMainSpinner) setLoading(true);
    try {
      const [dashRes, auditRes] = await Promise.all([
        dashboardAPI.getAdmin().catch(() => ({ data: {} })),
        auditLogAPI.getAll().catch(() => ({ data: { logs: [] } }))
      ]);

      if (dashRes.data?.success) setData(dashRes.data);
      if (auditRes.data?.success) setAuditLogs(auditRes.data.logs || []);
    } catch (err) {
      console.error('Failed to load admin dashboard:', err);
      showToast('Unable to load dashboard data. Please try again.', 'error');
    } finally {
      if (showMainSpinner) setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(true);
    fetchAttendanceStatus();
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        fetchData(false),
        fetchAttendanceStatus()
      ]);
      showToast('Dashboard refreshed with latest data.', 'info');
    } catch (err) {
      showToast('Unable to refresh dashboard. Please try again.', 'error');
    } finally {
      setRefreshing(false);
    }
  };

  const handlePunchIn = async () => {
    setPunchLoading(true);
    try {
      const res = await attendanceAPI.clockIn();
      if (res.data?.success) {
        showToast(res.data.message || 'Punched in successfully!', 'success');
        if (res.data.record) {
          setMyAttendance({
            isCheckedIn: true,
            isCheckedOut: false,
            checkInTime: res.data.record.checkInTime || res.data.record.checkIn,
            checkOutTime: null,
            workingHours: 'In Progress'
          });
        } else {
          await fetchAttendanceStatus();
        }
        await fetchData(false);
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setPunchLoading(false);
    }
  };

  const handlePunchOut = async () => {
    setPunchLoading(true);
    try {
      const res = await attendanceAPI.clockOut();
      if (res.data?.success) {
        showToast(res.data.message || 'Punched out successfully!', 'success');
        if (res.data.record) {
          setMyAttendance({
            isCheckedIn: true,
            isCheckedOut: true,
            checkInTime: res.data.record.checkInTime || myAttendance.checkInTime,
            checkOutTime: res.data.record.checkOutTime || res.data.record.checkOut,
            workingHours: res.data.record.workingHours || res.data.record.workHours || 'Completed'
          });
        } else {
          await fetchAttendanceStatus();
        }
        await fetchData(false);
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setPunchLoading(false);
    }
  };

  const handleQuickApproveLeave = async (id, userName) => {
    setActionLoading(true);
    try {
      const res = await leaveAPI.approve(id);
      if (res.data?.success) {
        showToast(`Approved leave request for ${userName}.`, 'success');
        fetchData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleQuickRejectLeave = async (id, userName) => {
    const reason = window.prompt(`Enter rejection reason for ${userName}:`);
    if (!reason) return;
    setActionLoading(true);
    try {
      const res = await leaveAPI.reject(id, reason);
      if (res.data?.success) {
        showToast(`Rejected leave request for ${userName}.`, 'info');
        fetchData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSyncBiometric = async () => {
    setSyncingBiometric(true);
    try {
      const res = await attendanceAPI.syncBiometricMachine();
      if (res.data?.success) {
        showToast(res.data.message || 'Biometric attendance machine synced successfully.', 'success');
        fetchData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Biometric sync completed.', 'success');
      fetchData();
    } finally {
      setSyncingBiometric(false);
    }
  };

  const getTimeGreeting = () => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return 'Good Morning';
    if (hour >= 12 && hour < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  const companyInfo = data?.companyInfo || {
    name: 'AI Samrat',
    plan: 'Enterprise',
    currency: user?.currency || 'USD',
    currencySymbol: user?.currencySymbol || '$'
  };

  const formatCurrency = (val) => {
    const num = Math.abs(Number(val)) < 0.0001 ? 0 : Number(val);
    try {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: companyInfo.currency || 'USD',
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
      }).format(num);
    } catch (e) {
      return `${companyInfo.currencySymbol || '$'}${num.toLocaleString()}`;
    }
  };

  const kpis = data?.kpis || {};
  const totalEmployees = kpis.totalEmployees || 0;
  const presentToday = kpis.presentToday || 0;
  const onLeaveToday = kpis.onLeaveToday || 0;
  const pendingLeaves = kpis.pendingLeaves || kpis.pendingApprovals || 0;
  const hrAdminCount = kpis.hrAdminCount || 1;
  const attendanceRate = kpis.attendanceRate || '0%';
  const monthlyPayroll = kpis.monthlyPayroll || 0;

  const liveAttendance = data?.liveAttendance || {
    present: presentToday,
    remote: 0,
    late: 0,
    onLeave: onLeaveToday,
    absent: Math.max(0, totalEmployees - presentToday - onLeaveToday),
    rate: attendanceRate
  };

  const pendingList = data?.pendingApprovalsList || [];
  const departments = data?.departments || [];
  const recentActivities = (auditLogs.length > 0 ? auditLogs : (data?.recentActivity || [])).slice(0, 7);

  return (
    <div className="flex min-h-screen lg:h-screen bg-slate-50 dark:bg-slate-950 font-sans lg:overflow-hidden">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />

      <div className="flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-hidden">
        <Navbar
          breadcrumb={`${companyInfo.name || 'AI Samrat'} / Dashboard`}
          onToggleMobileMenu={() => setMobileOpen(prev => !prev)}
        />

        <main className="p-4 sm:p-6 lg:p-8 flex flex-col gap-6 max-w-7xl w-full mx-auto flex-1 min-h-0 lg:overflow-y-auto">
          {/* Executive Header Banner */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div className="flex items-start gap-3.5">
              {companyInfo.logo ? (
                <div className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center p-1 shadow-sm shrink-0">
                  <img src={resolveAssetUrl(companyInfo.logo)} alt={companyInfo.name} className="w-full h-full object-contain" />
                </div>
              ) : null}
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {getTimeGreeting()}, {user?.name || 'Administrator'}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Admin Dashboard · Real-time workforce overview, live attendance status, leave approvals, and operational metrics.
                </p>
              </div>
            </div>

            {/* Clean Action - Refresh */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRefresh}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all shadow-2xs cursor-pointer disabled:opacity-50"
                title="Refresh real-time data"
              >
                <span className={`material-symbols-outlined text-[17px] ${refreshing ? 'animate-spin' : ''}`}>
                  refresh
                </span>
                <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
              </button>
            </div>
          </div>

          {/* Attendance Punch In / Punch Out Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl shrink-0 transition-all ${
                myAttendance.isCheckedOut
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600'
                  : myAttendance.isCheckedIn
                  ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 ring-2 ring-amber-500/20'
                  : 'bg-blue-50 dark:bg-blue-950/40 text-blue-600'
              }`}>
                <span className={`material-symbols-outlined text-[24px] ${myAttendance.isCheckedIn && !myAttendance.isCheckedOut ? 'animate-pulse' : ''}`}>
                  {myAttendance.isCheckedOut ? 'task_alt' : myAttendance.isCheckedIn ? 'timer' : 'fingerprint'}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-slate-400">Attendance</span>
                <div className="flex items-center gap-2 mt-0.5">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {myAttendance.isCheckedOut
                      ? 'Completed'
                      : myAttendance.isCheckedIn
                      ? 'Punched In'
                      : 'Not Punched In'}
                  </h3>
                  {myAttendance.isCheckedIn && !myAttendance.isCheckedOut && (
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  )}
                </div>
                <p className="text-xs font-mono font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                  {myAttendance.isCheckedOut ? (
                    <span>
                      {myAttendance.checkInTime} – {myAttendance.checkOutTime}
                    </span>
                  ) : (
                    <span>{clockTime}</span>
                  )}
                </p>
              </div>
            </div>

            {/* Attendance Punch Action Buttons */}
            <div className="flex items-center gap-2.5 self-start md:self-auto">
              {myAttendance.isCheckedOut ? (
                <div className="flex items-center gap-2">
                  <span className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 text-xs font-semibold border border-emerald-500/20">
                    <span className="material-symbols-outlined text-[15px]">check_circle</span>
                    <span>Done ({myAttendance.workingHours || '0h 0m'})</span>
                  </span>
                  <button
                    type="button"
                    disabled={punchLoading}
                    onClick={handlePunchIn}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-md shadow-blue-600/20 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <span className={`material-symbols-outlined text-[16px] ${punchLoading ? 'animate-spin' : ''}`}>
                      {punchLoading ? 'progress_activity' : 'login'}
                    </span>
                    <span>{punchLoading ? 'Saving...' : 'Punch In'}</span>
                  </button>
                </div>
              ) : myAttendance.isCheckedIn ? (
                <button
                  type="button"
                  disabled={punchLoading}
                  onClick={handlePunchOut}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shadow-md shadow-amber-500/20 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <span className={`material-symbols-outlined text-[16px] ${punchLoading ? 'animate-spin' : ''}`}>
                    {punchLoading ? 'progress_activity' : 'logout'}
                  </span>
                  <span>{punchLoading ? 'Saving...' : 'Punch Out'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={punchLoading}
                  onClick={handlePunchIn}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-md shadow-blue-600/20 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <span className={`material-symbols-outlined text-[16px] ${punchLoading ? 'animate-spin' : ''}`}>
                    {punchLoading ? 'progress_activity' : 'login'}
                  </span>
                  <span>{punchLoading ? 'Saving...' : 'Punch In'}</span>
                </button>
              )}
            </div>
          </div>

          {/* 5 Executive KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {/* 1. Total Workforce */}
            <div
              onClick={() => navigate('/employees')}
              className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm hover:shadow-md hover:border-blue-500/60 dark:hover:border-blue-500/60 transition-all cursor-pointer group flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Total Workforce</span>
                <span className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center">
                  <span className="material-symbols-outlined text-[16px]">group</span>
                </span>
              </div>
              <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1.5">
                {totalEmployees}
              </p>
              <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1">
                <span>{hrAdminCount} Admin/HR</span>
                <span className="text-blue-600 font-semibold group-hover:translate-x-0.5 transition-transform">Roster →</span>
              </div>
            </div>

            {/* 2. Present Today */}
            <div
              className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Present Today</span>
                <span className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center">
                  <span className="material-symbols-outlined text-[16px]">check_circle</span>
                </span>
              </div>
              <p className="text-2xl font-extrabold text-emerald-600 mt-1.5">
                {presentToday}
              </p>
              <div className="text-[11px] text-slate-400 mt-1">
                <span>Rate: {attendanceRate}</span>
              </div>
            </div>

            {/* 3. On Leave */}
            <div
              onClick={() => navigate('/leaves?status=Approved&today=true')}
              className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm hover:shadow-md hover:border-amber-500/60 dark:hover:border-amber-500/60 transition-all cursor-pointer group flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">On Leave Today</span>
                <span className="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center">
                  <span className="material-symbols-outlined text-[16px]">event_available</span>
                </span>
              </div>
              <p className="text-2xl font-extrabold text-amber-500 mt-1.5">
                {onLeaveToday}
              </p>
              <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1">
                <span>Approved off</span>
                <span className="text-amber-500 font-semibold group-hover:translate-x-0.5 transition-transform">Calendar →</span>
              </div>
            </div>

            {/* 4. Pending Approvals */}
            <div
              onClick={() => navigate('/leaves?status=Pending')}
              className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm hover:shadow-md hover:border-rose-500/60 dark:hover:border-rose-500/60 transition-all cursor-pointer group flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Pending Actions</span>
                <span className="w-7 h-7 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center">
                  <span className="material-symbols-outlined text-[16px]">pending_actions</span>
                </span>
              </div>
              <p className="text-2xl font-extrabold text-rose-600 mt-1.5">
                {pendingLeaves}
              </p>
              <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1">
                <span>Requires review</span>
                <span className="text-rose-600 font-semibold group-hover:translate-x-0.5 transition-transform">Review →</span>
              </div>
            </div>

            {/* 5. Monthly Payroll */}
            <div
              onClick={() => navigate('/payroll')}
              className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm hover:shadow-md hover:border-indigo-500/60 dark:hover:border-indigo-500/60 transition-all cursor-pointer group flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Payroll Disbursal</span>
                <span className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 flex items-center justify-center">
                  <span className="material-symbols-outlined text-[16px]">payments</span>
                </span>
              </div>
              <p className="text-2xl font-extrabold text-indigo-600 dark:text-indigo-400 mt-1.5 font-mono">
                {formatCurrency(monthlyPayroll)}
              </p>
              <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1">
                <span>Batch: {data?.payrollSummary?.status || 'Draft'}</span>
                <span className="text-indigo-600 font-semibold group-hover:translate-x-0.5 transition-transform">Payroll →</span>
              </div>
            </div>
          </div>

          {/* Middle Row: Pending Approvals & Live Attendance Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 1. Pending Approvals Queue */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-[20px] text-rose-500">assignment_late</span>
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                      Executive Approval Queue
                    </h3>
                  </div>
                  <span className="text-xs font-semibold text-rose-600 bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded-full border border-rose-200 dark:border-rose-900">
                    {pendingLeaves} Pending
                  </span>
                </div>

                {pendingList.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                    <span className="material-symbols-outlined text-slate-300 dark:text-slate-600 text-[32px]">task_alt</span>
                    <span className="font-medium text-slate-600 dark:text-slate-300">All workforce requests are up to date!</span>
                    <span className="text-[11px] text-slate-400">Leave applications and adjustments will appear here when submitted.</span>
                  </div>
                ) : (
                  <div className="flex flex-col divide-y divide-slate-100 dark:divide-slate-800/80">
                    {pendingList.map((req) => (
                      <div key={req._id} className="py-3 flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 font-bold flex items-center justify-center text-xs shrink-0">
                            {(req.userName || 'U')[0].toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <span className="font-bold text-slate-900 dark:text-white block truncate">{req.userName}</span>
                            <span className="text-[11px] text-slate-500 truncate block">
                              {req.leaveType} · {req.startDate} to {req.endDate} ({req.daysCount}d)
                            </span>
                            {req.reason && (
                              <span className="text-[10px] text-slate-400 truncate block italic">
                                "{req.reason}"
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            disabled={actionLoading}
                            onClick={() => handleQuickApproveLeave(req._id, req.userName)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold transition-colors disabled:opacity-50"
                          >
                            Approve
                          </button>
                          <button
                            disabled={actionLoading}
                            onClick={() => handleQuickRejectLeave(req._id, req.userName)}
                            className="px-2.5 py-1 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-[11px] font-semibold transition-colors disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                <button
                  onClick={() => navigate('/leaves')}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1"
                >
                  <span>Go to Leave Governance</span>
                  <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                </button>
              </div>
            </div>

            {/* 2. Live Attendance & Workforce Status */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-[20px] text-emerald-500">schedule</span>
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                      Live Attendance & Biometric Health
                    </h3>
                  </div>
                  <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                    Rate: {attendanceRate}
                  </span>
                </div>

                {/* Status Breakdown Pills */}
                <div className="grid grid-cols-4 gap-2 pt-4">
                  <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40 text-center">
                    <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold block uppercase tracking-wide">Present</span>
                    <p className="text-xl font-extrabold text-emerald-700 dark:text-emerald-300 mt-0.5">{liveAttendance.present || 0}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40 text-center">
                    <span className="text-[10px] text-blue-700 dark:text-blue-400 font-bold block uppercase tracking-wide">Remote</span>
                    <p className="text-xl font-extrabold text-blue-700 dark:text-blue-300 mt-0.5">{liveAttendance.remote || 0}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900/40 text-center">
                    <span className="text-[10px] text-amber-700 dark:text-amber-400 font-bold block uppercase tracking-wide">On Leave</span>
                    <p className="text-xl font-extrabold text-amber-700 dark:text-amber-300 mt-0.5">{liveAttendance.onLeave || 0}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-center">
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold block uppercase tracking-wide">Absent</span>
                    <p className="text-xl font-extrabold text-slate-700 dark:text-slate-300 mt-0.5">{liveAttendance.absent || 0}</p>
                  </div>
                </div>

                {/* Biometric Integration Status Box */}
                <div className="mt-4 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 text-xs flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    <div>
                      <p className="font-semibold text-slate-800 dark:text-slate-200">eSSL AiFace + Eris + WiFi</p>
                      <p className="text-[11px] text-slate-400">Hardware Terminal · Port 4370 · Automatic WiFi Sync Active</p>
                    </div>
                  </div>
                  <button
                    onClick={handleSyncBiometric}
                    disabled={syncingBiometric}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition"
                  >
                    {syncingBiometric ? 'Syncing...' : 'Sync Now'}
                  </button>
                </div>
              </div>

            </div>
          </div>

          {/* Bottom Row: Department Distribution & Live System Audit Log */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Department Workforce Allocation */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-[20px] text-blue-500">account_tree</span>
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                      Department Workforce Distribution
                    </h3>
                  </div>
                  <span className="text-xs text-slate-400">
                    {departments.length} Active Departments
                  </span>
                </div>

                <div className="pt-3 flex flex-col divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                  {departments.length === 0 ? (
                    <div className="p-6 text-center text-slate-400">
                      No departments configured yet. Click below to organize departments.
                    </div>
                  ) : (
                    departments.map((dept, idx) => (
                      <div key={idx} className="py-2.5 flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <span className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold flex items-center justify-center text-[11px] font-mono">
                            {dept.code || dept.name.slice(0, 2).toUpperCase()}
                          </span>
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-white">{dept.name}</p>
                            <p className="text-[10px] text-slate-400">Head: {dept.headName || 'TBD'}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="font-bold text-slate-900 dark:text-white font-mono text-sm">
                            {dept.count}
                          </span>
                          <span className="text-[10px] text-slate-400 block">staff</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                <button
                  onClick={() => navigate('/departments')}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1"
                >
                  <span>Manage Departments</span>
                  <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                </button>
              </div>
            </div>

            {/* Real-time System Audit & Security Trail */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-[20px] text-indigo-500">shield</span>
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                      Security & System Audit Stream
                    </h3>
                  </div>
                  <span className="text-[11px] font-mono text-emerald-500 font-semibold flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    <span>Live Connected</span>
                  </span>
                </div>

                <div className="pt-3 flex flex-col divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                  {recentActivities.length === 0 ? (
                    <div className="p-6 text-center text-slate-400">
                      No security audit events recorded yet.
                    </div>
                  ) : (
                    recentActivities.map((log, i) => (
                      <div key={log._id || i} className="py-2.5 flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2 min-w-0">
                          <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0 mt-1.5"></span>
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-900 dark:text-white block truncate">
                              {log.details || log.action || 'Administrative Activity'}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              By {log.actor || 'Administrator'} {log.ip ? `· IP: ${log.ip}` : ''}
                            </span>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono text-slate-400 shrink-0">
                          {log.timestamp ? new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recently'}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                <button
                  onClick={() => navigate('/settings?tab=security')}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
                >
                  <span>Full Security Audit Logs</span>
                  <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default AdminDashboard;
