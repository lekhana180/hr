import React, { useState, useEffect, useMemo } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import { departmentAPI, dashboardAPI, employeeAPI, attendanceAPI, leaveAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const downloadCsv = (filename, headers, rows) => {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

const ReportsPage = () => {
  const { showToast } = useAuth();
  const todayStr = new Date().toISOString().split('T')[0];

  const [depts, setDepts] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [empCounts, setEmpCounts] = useState(null);
  const [attendanceRate, setAttendanceRate] = useState('0%');
  const [retentionRate, setRetentionRate] = useState('100%');
  const [retentionPeriod, setRetentionPeriod] = useState('CY 2026 (Jan 1 – Dec 31)');
  const [yearType, setYearType] = useState('CALENDAR');
  const [avgTimeToHire, setAvgTimeToHire] = useState('0 Days');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState('');
  const [loadError, setLoadError] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Filters for exports & breakdown
  const [deptFilter, setDeptFilter] = useState('All');
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(todayStr);

  useEffect(() => {
    loadReportsData();
  }, [yearType]);

  const loadReportsData = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [deptRes, dashRes, empRes] = await Promise.allSettled([
        departmentAPI.getAll(),
        dashboardAPI.getAdmin({ yearType }),
        employeeAPI.getAll({ limit: 500 })
      ]);

      if (empRes.status === 'fulfilled' && empRes.value.data?.success) {
        setEmployees(empRes.value.data.employees || []);
        setEmpCounts(empRes.value.data.counts || null);
      }

      if (deptRes.status === 'fulfilled' && deptRes.value.data?.success && deptRes.value.data.departments?.length > 0) {
        const colors = ['bg-blue-600', 'bg-emerald-600', 'bg-amber-500', 'bg-purple-600', 'bg-indigo-600', 'bg-rose-500'];
        const mapped = deptRes.value.data.departments.map((d, i) => ({
          name: d.name || d._doc?.name || 'General',
          count: d.headcount ?? d.employeeCount ?? 0,
          color: colors[i % colors.length]
        }));
        setDepts(mapped);
      } else {
        setDepts([]);
      }

      if (dashRes.status === 'fulfilled' && dashRes.value.data?.kpis) {
        const kpis = dashRes.value.data.kpis;
        if (kpis.attendanceRate !== undefined) {
          setAttendanceRate(`${String(kpis.attendanceRate).replace(/%+$/, '')}%`);
        }
        if (kpis.retentionRate !== undefined) {
          setRetentionRate(`${String(kpis.retentionRate).replace(/%+$/, '')}%`);
        }
        if (kpis.retentionPeriod) setRetentionPeriod(kpis.retentionPeriod);
        if (kpis.avgTimeToHire) setAvgTimeToHire(kpis.avgTimeToHire);
      }

      if (deptRes.status === 'rejected' && dashRes.status === 'rejected') {
        setLoadError('Failed to load workforce analytics. Please retry.');
      }
    } catch (e) {
      setLoadError(e.message || 'Failed to load reports.');
    } finally {
      setLoading(false);
    }
  };

  const departmentOptions = useMemo(() => {
    const names = new Set([...depts.map((d) => d.name), ...employees.map((e) => e.department).filter(Boolean)]);
    return ['All', ...Array.from(names).sort()];
  }, [depts, employees]);

  const visibleDepts = useMemo(
    () => (deptFilter === 'All' ? depts : depts.filter((d) => d.name === deptFilter)),
    [depts, deptFilter]
  );

  const totalHeadcount = visibleDepts.reduce((acc, d) => acc + d.count, 0);

  const handleExportHeadcount = async () => {
    setExporting('headcount');
    try {
      const res = await employeeAPI.getAll({
        limit: 500,
        ...(deptFilter !== 'All' ? { department: deptFilter } : {})
      });
      const list = res.data?.employees || [];
      downloadCsv(
        `headcount_report_${deptFilter}_${todayStr}.csv`,
        ['Employee ID', 'Name', 'Email', 'Department', 'Designation', 'Role', 'Location', 'Status', 'Joining Date'],
        list.map((e) => [
          e.employeeCode || '',
          e.name || '',
          e.email || '',
          e.department || 'General',
          e.designation || '',
          e.role || '',
          e.workLocation || '',
          e.status || 'ACTIVE',
          e.joiningDate || ''
        ])
      );
      showToast(`Exported ${list.length} employee record(s) to CSV.`, 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to export headcount report.', 'error');
    } finally {
      setExporting('');
    }
  };

  const handleExportAttendance = async () => {
    setExporting('attendance');
    try {
      const params = {
        ...(startDate && endDate && endDate >= startDate ? { startDate, endDate } : { date: startDate || todayStr }),
        ...(deptFilter !== 'All' ? { department: deptFilter } : {})
      };
      const res = await attendanceAPI.getToday(params);
      const list = res.data?.logs || [];
      downloadCsv(
        `attendance_report_${startDate}_to_${endDate}.csv`,
        ['Date', 'Employee ID', 'Name', 'Department', 'Check In', 'Check Out', 'Working Hours', 'Status', 'Source', 'Regularized By', 'Remark'],
        list.map((l) => [
          l.date || '',
          l.employeeCode || l.userCode || '',
          l.userName || '',
          l.department || 'General',
          l.checkIn || '--:--',
          l.checkOut || '--:--',
          l.workingHours || '',
          l.status || '',
          l.source || l.machineId || '',
          l.regularizedBy || '',
          l.remark || ''
        ])
      );
      showToast(`Exported ${list.length} attendance record(s) to CSV.`, 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to export attendance report.', 'error');
    } finally {
      setExporting('');
    }
  };

  const handleExportLeaves = async () => {
    setExporting('leaves');
    try {
      const res = await leaveAPI.getAll(deptFilter !== 'All' ? { department: deptFilter } : {});
      const list = (res.data?.leaves || []).filter((l) => {
        if (!startDate || !endDate) return true;
        return (!l.endDate || l.endDate >= startDate) && (!l.startDate || l.startDate <= endDate);
      });
      downloadCsv(
        `leave_report_${startDate}_to_${endDate}.csv`,
        ['Employee ID', 'Name', 'Department', 'Leave Type', 'Start Date', 'End Date', 'Days', 'Status', 'Reviewed By', 'Reason', 'Rejection Reason'],
        list.map((l) => [
          l.employeeCode || '',
          l.userName || '',
          l.department || 'General',
          l.leaveType || l.type || '',
          l.startDate || '',
          l.endDate || '',
          l.daysCount || l.days || 1,
          l.status || '',
          l.approvedBy || '',
          l.reason || '',
          l.rejectionReason || ''
        ])
      );
      showToast(`Exported ${list.length} leave record(s) to CSV.`, 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to export leave report.', 'error');
    } finally {
      setExporting('');
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          breadcrumb="AI Samrat / Reports"
          onToggleMobileMenu={() => setMobileOpen((prev) => !prev)}
        />

        <main className="p-6 lg:p-10 flex flex-col gap-6 max-w-7xl w-full">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Reports & Analytics
              </h1>
              <span className="text-xs font-semibold text-slate-400 mt-0.5 block">
                Live Workforce Analytics · {retentionPeriod}
              </span>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200/80 dark:border-slate-700 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setYearType('CALENDAR')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  yearType === 'CALENDAR'
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Calendar Year
              </button>
              <button
                type="button"
                onClick={() => setYearType('FINANCIAL')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  yearType === 'FINANCIAL'
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Financial Year
              </button>
            </div>
          </div>

          {loadError && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 flex items-center justify-between text-xs text-rose-700 dark:text-rose-300">
              <span>{loadError}</span>
              <button
                type="button"
                onClick={loadReportsData}
                className="px-3 py-1 rounded-lg bg-rose-600 text-white font-semibold"
              >
                Retry
              </button>
            </div>
          )}

          {/* Report Filters & CSV Export Bar */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                aria-label="Filter reports by department"
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium"
              >
                {departmentOptions.map((d) => (
                  <option key={d} value={d}>
                    {d === 'All' ? 'All Departments' : d}
                  </option>
                ))}
              </select>

              <input
                type="date"
                aria-label="Report start date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  if (e.target.value > endDate) setEndDate(e.target.value);
                }}
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium"
              />
              <span className="text-slate-400">to</span>
              <input
                type="date"
                aria-label="Report end date"
                min={startDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={exporting === 'headcount'}
                onClick={handleExportHeadcount}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[15px]">download</span>
                <span>{exporting === 'headcount' ? 'Exporting...' : 'Headcount CSV'}</span>
              </button>
              <button
                type="button"
                disabled={exporting === 'attendance'}
                onClick={handleExportAttendance}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[15px]">download</span>
                <span>{exporting === 'attendance' ? 'Exporting...' : 'Attendance CSV'}</span>
              </button>
              <button
                type="button"
                disabled={exporting === 'leaves'}
                onClick={handleExportLeaves}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[15px]">download</span>
                <span>{exporting === 'leaves' ? 'Exporting...' : 'Leave CSV'}</span>
              </button>
            </div>
          </div>

          {/* 4 Metric Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col gap-1.5">
              <span className="text-xs text-slate-500 font-medium">Active Workforce</span>
              <p className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                {empCounts ? empCounts.active : employees.length}
              </p>
              <span className="text-xs text-slate-400 mt-1">
                {empCounts ? `${empCounts.total} total · ${empCounts.inactive} inactive` : 'Live server roster'}
              </span>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col gap-1.5">
              <span className="text-xs text-slate-500 font-medium">Attendance Rate</span>
              <p className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">{attendanceRate}</p>
              <span className="text-xs font-semibold text-emerald-600 mt-1">Computed from live check-ins</span>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col gap-1.5">
              <span className="text-xs text-slate-500 font-medium">Annual Retention</span>
              <p className="text-3xl font-bold text-blue-600 tracking-tight">{retentionRate}</p>
              <span className="text-xs font-medium text-slate-400 mt-1">{retentionPeriod}</span>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col gap-1.5">
              <span className="text-xs text-slate-500 font-medium">Avg. Time to Hire</span>
              <p className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">{avgTimeToHire}</p>
              <span className="text-xs font-semibold text-emerald-600 mt-1">Active recruitment pipeline</span>
            </div>
          </div>

          {/* Headcount by Department Progress Bars */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col gap-6">
            <h3 className="font-bold text-base text-slate-900 dark:text-white">
              Headcount by Department
            </h3>

            {loading ? (
              <div className="py-8 text-center text-xs text-slate-400">Loading workforce breakdown...</div>
            ) : visibleDepts.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No department records found for this filter.
              </div>
            ) : (
              <div className="flex flex-col gap-5">
                {visibleDepts.map((d) => {
                  const pct = totalHeadcount > 0
                    ? Math.min(100, Math.round((d.count / totalHeadcount) * 100))
                    : 0;
                  return (
                    <div key={d.name} className="flex flex-col gap-2">
                      <div className="flex items-center justify-between text-xs font-medium">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{d.name}</span>
                        <span className="text-slate-500 font-mono font-semibold">{d.count} staff</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${d.color}`}
                          style={{ width: `${pct}%` }}
                        ></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default ReportsPage;
