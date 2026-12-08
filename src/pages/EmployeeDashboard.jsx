import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { dashboardAPI, attendanceAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import ApplyLeaveModal from '../components/ApplyLeaveModal';
import WorkRequestModal from '../components/WorkRequestModal';

// Helper to compute live elapsed duration from check-in time string (e.g. "09:30 AM")
function calculateElapsedWorkingHours(checkInTimeStr) {
  if (!checkInTimeStr) return '0h 0m';
  try {
    const match = checkInTimeStr.match(/(\d+):(\d+)(?::\d+)?\s*(AM|PM)?/i);
    if (!match) return '0h 0m';
    let hours = parseInt(match[1], 10);
    const minutes = parseInt(match[2], 10);
    const meridiem = match[3]?.toUpperCase();

    if (meridiem === 'PM' && hours < 12) hours += 12;
    if (meridiem === 'AM' && hours === 12) hours = 0;

    const checkInDate = new Date();
    checkInDate.setHours(hours, minutes, 0, 0);

    const now = new Date();
    const diffMs = Math.max(0, now - checkInDate);
    const diffMins = Math.floor(diffMs / 60000);
    const h = Math.floor(diffMins / 60);
    const m = diffMins % 60;
    return `${h}h ${m}m`;
  } catch (e) {
    return '0h 0m';
  }
}

const EmployeeDashboard = () => {
  const { user, showToast } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [clockLoading, setClockLoading] = useState(false);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [elapsedTimerStr, setElapsedTimerStr] = useState('00:00:00');
  const [showWorkRequestModal, setShowWorkRequestModal] = useState(false);

  // Dedicated, authoritative attendance state synced directly with database
  const [attendance, setAttendance] = useState({
    isCheckedIn: false,
    isCheckedOut: false,
    checkInTime: null,
    checkOutTime: null,
    workingHours: '0h 0m',
    status: 'Not checked in'
  });

  const [liveHours, setLiveHours] = useState('0h 0m');
  const timerRef = useRef(null);

  const syncAttendanceFromRecord = (rec) => {
    if (!rec) return;
    const isCheckedIn = !!(rec.checkIn && rec.checkIn !== '—');
    const isCheckedOut = !!(rec.checkOut && rec.checkOut !== '—');
    const checkInTime = isCheckedIn ? (rec.checkIn || rec.firstCheckIn) : null;
    const checkOutTime = isCheckedOut ? (rec.checkOut || rec.lastCheckOut) : null;
    const workingHours = rec.workHours || rec.workingHours || (isCheckedOut ? '8h 30m' : '0h 0m');

    setAttendance({
      isCheckedIn,
      isCheckedOut,
      checkInTime,
      checkOutTime,
      workingHours,
      status: isCheckedOut ? 'Completed' : (isCheckedIn ? 'Checked In' : 'Not checked in')
    });
  };

  const fetchData = async () => {
    try {
      const [dashRes, todayRes] = await Promise.all([
        dashboardAPI.getEmployee().catch(err => {
          console.error('Failed to load dashboard:', err);
          return { data: {} };
        }),
        attendanceAPI.getMyToday().catch(err => {
          console.error('Failed to load today attendance:', err);
          return { data: {} };
        })
      ]);

      if (dashRes.data?.success) {
        setData(dashRes.data);
      }

      if (todayRes.data?.success) {
        const todayData = todayRes.data;
        const isCheckedIn = !!todayData.isCheckedIn;
        const isCheckedOut = !!todayData.isCheckedOut;
        setAttendance({
          isCheckedIn,
          isCheckedOut,
          checkInTime: todayData.checkInTime || null,
          checkOutTime: todayData.checkOutTime || null,
          workingHours: todayData.workingHours || (isCheckedOut ? '8h 30m' : '0h 0m'),
          status: isCheckedOut ? 'Completed' : (isCheckedIn ? 'Checked In' : 'Not checked in')
        });
      } else if (dashRes.data?.attendance) {
        const att = dashRes.data.attendance;
        setAttendance({
          isCheckedIn: !!att.isCheckedIn,
          isCheckedOut: !!att.isCheckedOut,
          checkInTime: att.checkInTime || null,
          checkOutTime: att.checkOutTime || null,
          workingHours: att.workingHours || (att.isCheckedOut ? '8h 30m' : '0h 0m'),
          status: att.isCheckedOut ? 'Completed' : (att.isCheckedIn ? 'Checked In' : 'Not checked in')
        });
      }
    } catch (err) {
      console.error('Failed to load employee dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Update live working hours while checked in but before checking out
  useEffect(() => {
    if (attendance.isCheckedIn && !attendance.isCheckedOut && attendance.checkInTime) {
      setLiveHours(calculateElapsedWorkingHours(attendance.checkInTime));
      timerRef.current = setInterval(() => {
        setLiveHours(calculateElapsedWorkingHours(attendance.checkInTime));
      }, 30000);
    } else {
      setLiveHours(attendance.workingHours || '0h 0m');
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [attendance.isCheckedIn, attendance.isCheckedOut, attendance.checkInTime, attendance.workingHours]);

  const handleClockIn = async () => {
    if (clockLoading || attendance.isCheckedIn) return;
    setClockLoading(true);
    try {
      const res = await attendanceAPI.clockIn();
      if (res.data?.success) {
        showToast(res.data.message || 'Clocked in successfully!', 'success');
        if (res.data.record) {
          syncAttendanceFromRecord(res.data.record);
        }
        await fetchData();
      }
    } catch (err) {
      const errorMsg = err.response?.data?.message || err.message || 'Clock-in failed. Please try again.';
      showToast(errorMsg, 'error');
      // If server returned record indicating already checked in, sync state
      if (err.response?.data?.record) {
        syncAttendanceFromRecord(err.response.data.record);
      }
      await fetchData();
    } finally {
      setClockLoading(false);
    }
  };

  const handleClockOut = async () => {
    if (clockLoading || !attendance.isCheckedIn || attendance.isCheckedOut) return;
    setClockLoading(true);
    try {
      const res = await attendanceAPI.clockOut();
      if (res.data?.success) {
        showToast(res.data.message || 'Clocked out successfully!', 'success');
        if (res.data.record) {
          syncAttendanceFromRecord(res.data.record);
        }
        await fetchData();
      }
    } catch (err) {
      const errorMsg = err.response?.data?.message || err.message || 'Clock-out failed. Please try again.';
      showToast(errorMsg, 'error');
      // If server returned record indicating already checked out, sync state
      if (err.response?.data?.record) {
        syncAttendanceFromRecord(err.response.data.record);
      }
      await fetchData();
    } finally {
      setClockLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen bg-light-surface-container-low dark:bg-dark-surface items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-light-primary border-t-transparent rounded-full animate-spin"></div>
          <span className="text-xs font-medium text-light-on-surface-variant">Loading Employee Portal...</span>
        </div>
      </div>
    );
  }

  const empUser = data?.user || user || {};
  const leaveBalance = empUser.leaveBalance || { annual: 0, sick: 0, casual: 0 };
  const announcements = data?.announcements || [];
  const nextHoliday = data?.nextHoliday || null;
  const latestPayslip = data?.latestPayslip || null;
  const leaveRequests = data?.myLeaves || data?.leaveRequests || [];

  return (
    <div className="flex min-h-screen lg:h-screen bg-light-surface-container-low dark:bg-dark-surface lg:overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-hidden">
        <Navbar onOpenApplyLeave={() => setShowLeaveModal(true)} />

        <main className="p-4 lg:p-8 flex flex-col gap-6 max-w-[1440px] w-full mx-auto flex-1 min-h-0 lg:overflow-y-auto">
          {/* Welcome Card & Live Clock In/Clock Out Header matching Stitch 7_employee_dashboard.html */}
          <div className="bg-light-surface dark:bg-dark-surface-container-low rounded-xl border border-light-outline-variant dark:border-dark-outline shadow-sm p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <h1 className="font-headline text-xl lg:text-2xl font-bold text-light-on-surface dark:text-dark-on-surface">
                  Good morning, {empUser.name ? empUser.name.split(' ')[0] : 'Employee'}
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-success-container text-on-success-container">
                  Employee Portal
                </span>
              </div>
              <p className="text-xs lg:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Check in for the day, view your leave balance, and download your salary slips anytime.
              </p>
            </div>

            {/* Attendance Clock In / Clock Out Action Widget */}
            <div className="flex flex-wrap items-center gap-4 bg-light-surface-container-low dark:bg-dark-surface p-3.5 rounded-xl border border-light-outline-variant dark:border-dark-outline shadow-2xs">
              <div className="flex flex-col min-w-[130px]">
                <span className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant font-medium">Today's Working Hours</span>
                <span className="font-mono text-xl font-bold text-light-on-surface dark:text-dark-on-surface tracking-tight">
                  {attendance.isCheckedIn && !attendance.isCheckedOut ? liveHours : (attendance.workingHours || '0h 0m')}
                </span>
                <div className="text-[11px] font-medium flex items-center gap-1 mt-0.5">
                  {attendance.isCheckedOut ? (
                    <span className="text-slate-600 dark:text-slate-400 flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0"></span>
                      <span>Checked out at {attendance.checkOutTime || '—'}</span>
                    </span>
                  ) : attendance.isCheckedIn ? (
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
                      <span>Checked in at {attendance.checkInTime}</span>
                    </span>
                  ) : (
                    <span className="text-slate-400 flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-slate-300 dark:bg-slate-600 shrink-0"></span>
                      <span>Not checked in today</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                {attendance.isCheckedOut ? (
                  <button
                    type="button"
                    disabled
                    aria-label="Attendance completed for today"
                    className="px-4 py-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-xs font-semibold cursor-not-allowed flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 shadow-2xs"
                  >
                    <span className="material-symbols-outlined text-[18px] text-emerald-500">done_all</span>
                    <span>Attendance Completed</span>
                  </button>
                ) : attendance.isCheckedIn ? (
                  <button
                    type="button"
                    disabled={clockLoading}
                    onClick={handleClockOut}
                    aria-label="Check out for today"
                    className="px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-white text-xs font-semibold disabled:opacity-50 transition-all flex items-center gap-1.5 shadow-sm shadow-amber-500/20"
                  >
                    <span className={`material-symbols-outlined text-[18px] ${clockLoading ? 'animate-spin' : ''}`}>
                      {clockLoading ? 'progress_activity' : 'logout'}
                    </span>
                    <span>{clockLoading ? 'Checking Out...' : 'Check Out'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={clockLoading}
                    onClick={handleClockIn}
                    aria-label="Check in for today"
                    className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-semibold disabled:opacity-50 transition-all flex items-center gap-1.5 shadow-sm shadow-emerald-600/20"
                  >
                    <span className={`material-symbols-outlined text-[18px] ${clockLoading ? 'animate-spin' : ''}`}>
                      {clockLoading ? 'progress_activity' : 'login'}
                    </span>
                    <span>{clockLoading ? 'Checking In...' : 'Check In'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowLeaveModal(true)}
                  className="px-3.5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs font-semibold transition-all flex items-center gap-1.5 shadow-sm shadow-blue-600/20"
                >
                  <span className="material-symbols-outlined text-[18px]">add_circle</span>
                  <span>Apply for Leave</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowWorkRequestModal(true)}
                  className="px-3.5 py-2.5 rounded-lg border border-light-outline dark:border-dark-outline text-xs font-semibold hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
                >
                  WFH / Overtime
                </button>
              </div>
            </div>
          </div>

          {/* 4 Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-light-surface dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant dark:border-dark-outline shadow-sm p-4 flex flex-col justify-between">
              <span className="text-xs text-light-on-surface-variant">Annual Leave Balance</span>
              <div className="flex items-baseline justify-between mt-2">
                <span className="font-headline text-2xl font-bold">{leaveBalance.annual ?? 0} Days</span>
                <span className="text-xs font-semibold text-success">Available</span>
              </div>
            </div>

            <div className="bg-light-surface dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant dark:border-dark-outline shadow-sm p-4 flex flex-col justify-between">
              <span className="text-xs text-light-on-surface-variant">Sick & Casual Leaves</span>
              <div className="flex items-baseline justify-between mt-2">
                <span className="font-headline text-2xl font-bold">{(leaveBalance.sick ?? 0) + (leaveBalance.casual ?? 0)} Days</span>
                <span className="text-xs font-semibold text-info">{leaveBalance.sick ?? 0} Sick · {leaveBalance.casual ?? 0} Casual</span>
              </div>
            </div>

            <div className="bg-light-surface dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant dark:border-dark-outline shadow-sm p-4 flex flex-col justify-between">
              <span className="text-xs text-light-on-surface-variant">Next Holiday</span>
              <div className="flex items-baseline justify-between mt-2">
                <span className="font-headline text-lg font-bold truncate">
                  {nextHoliday?.name || 'No upcoming holiday'}
                </span>
                <span className="text-xs font-mono font-semibold text-light-primary">
                  {nextHoliday?.date || '—'}
                </span>
              </div>
            </div>

            <div className="bg-light-surface dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant dark:border-dark-outline shadow-sm p-4 flex flex-col justify-between">
              <span className="text-xs text-light-on-surface-variant">Latest Salary Slip</span>
              <div className="flex items-baseline justify-between mt-2">
                <span className="font-headline text-2xl font-bold">
                  {latestPayslip?.netSalary != null ? `₹${Number(latestPayslip.netSalary).toLocaleString('en-IN')}` : '—'}
                </span>
                <span className={`text-xs font-semibold ${latestPayslip?.netSalary != null ? 'text-success' : 'text-slate-400'}`}>
                  {latestPayslip?.month ? `${latestPayslip.month} (Paid)` : 'No records yet'}
                </span>
              </div>
            </div>
          </div>

          {/* Row 2: Attendance / Leave History & Company Announcements */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* My Leave Requests & Attendance */}
            <div className="lg:col-span-2 bg-light-surface dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant dark:border-dark-outline shadow-sm p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[20px] text-light-primary">calendar_today</span>
                  <h2 className="font-headline font-semibold text-sm">My Leave History & Status</h2>
                </div>
                <button
                  onClick={() => setShowLeaveModal(true)}
                  className="text-xs font-semibold text-light-primary hover:underline"
                >
                  + New Request
                </button>
              </div>

              {leaveRequests.length === 0 ? (
                <div className="py-6 text-center text-xs text-light-on-surface-variant">
                  No leave applications submitted yet.
                </div>
              ) : (
                <div className="divide-y divide-light-outline-variant dark:divide-dark-outline">
                  {leaveRequests.map((req) => (
                    <div key={req._id} className="py-3 flex items-center justify-between text-xs">
                      <div className="flex flex-col">
                        <span className="font-semibold">{req.leaveType}</span>
                        <span className="text-[11px] text-light-on-surface-variant">
                          {req.startDate} to {req.endDate} ({req.daysCount} day{req.daysCount > 1 ? 's' : ''}) · Reason: {req.reason}
                        </span>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                        req.status === 'Approved'
                          ? 'bg-success-container text-on-success-container'
                          : (req.status === 'Rejected' ? 'bg-error-container text-on-error-container' : 'bg-gold-container text-on-gold-container')
                      }`}>
                        {req.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Company Announcements */}
            <div className="bg-light-surface dark:bg-dark-surface-container-low rounded-lg border border-light-outline-variant dark:border-dark-outline shadow-sm p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-[20px] text-light-primary">campaign</span>
                    <h2 className="font-headline font-semibold text-sm">Company Announcements</h2>
                  </div>
                  <span className="text-xs text-light-on-surface-variant">All Staff</span>
                </div>

                <div className="flex flex-col gap-3">
                  {announcements.length === 0 ? (
                    <div className="p-4 text-center text-xs text-light-on-surface-variant rounded-md border border-dashed border-light-outline-variant dark:border-dark-outline">
                      No company announcements published yet.
                    </div>
                  ) : (
                    announcements.map((a, i) => (
                      <div key={i} className="p-3 rounded-md border border-light-outline-variant dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface flex flex-col gap-1">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-xs text-light-on-surface dark:text-dark-on-surface">{a.title}</span>
                          <span className="text-[10px] text-light-on-surface-variant font-mono">{a.date}</span>
                        </div>
                        <p className="text-[11px] text-light-on-surface-variant leading-relaxed">{a.content}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="p-3 rounded-md bg-light-primary-container text-light-on-primary-container flex items-center justify-between text-xs">
                <span className="font-semibold">Need IT or HR support?</span>
                <button
                  onClick={() => navigate('/help')}
                  className="px-2.5 py-1 rounded bg-light-primary text-white text-[11px] font-semibold hover:opacity-90 transition"
                >
                  Contact Support
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>

      <ApplyLeaveModal
        isOpen={showLeaveModal}
        onClose={() => setShowLeaveModal(false)}
        onSuccess={fetchData}
      />
      <WorkRequestModal
        isOpen={showWorkRequestModal}
        onClose={() => setShowWorkRequestModal(false)}
        onSuccess={fetchData}
      />
    </div>
  );
};

export default EmployeeDashboard;
