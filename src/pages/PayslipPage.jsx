import React, { useState, useEffect, useMemo } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import { useAuth } from '../context/AuthContext';
import { payrollAPI, authAPI, employeeAPI } from '../services/api';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const YEARS = ['2025', '2026', '2027'];

const PayslipPage = () => {
  const { user, showToast } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeView, setActiveView] = useState('directory'); // 'directory' | 'my-slips'

  const [currency, setCurrency] = useState(user?.currency || 'USD');
  const [currencySymbol, setCurrencySymbol] = useState(user?.currencySymbol || '$');
  const [companyName, setCompanyName] = useState(user?.companyName || 'AI Samrat');

  const [filterMonth, setFilterMonth] = useState('November');
  const [filterYear, setFilterYear] = useState('2026');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [allPayrolls, setAllPayrolls] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('ALL');
  const [mySlips, setMySlips] = useState([]);
  const [selectedSlip, setSelectedSlip] = useState(null);
  const [form16Modal, setForm16Modal] = useState(null);

  const handleOpenForm16 = async () => {
    try {
      const targetUserId = selectedSlip?.userId || (selectedEmployeeId !== 'ALL' ? selectedEmployeeId : undefined);
      const res = await payrollAPI.getForm16(targetUserId ? { userId: targetUserId, fy: '2026-27' } : { fy: '2026-27' });
      if (res.data?.success) {
        setForm16Modal(res.data.form16);
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to generate Form 16 summary.', 'error');
    }
  };

  const isHRorAdmin = useMemo(() => {
    const role = (user?.role || '').toUpperCase();
    return (
      role === 'SUPER_ADMIN' ||
      role === 'ADMIN' ||
      role.includes('HR')
    );
  }, [user]);

  useEffect(() => {
    if (!isHRorAdmin) {
      setActiveView('my-slips');
    }
  }, [isHRorAdmin]);

  const formatCurrency = (val) => {
    const num = Math.abs(Number(val)) < 0.0001 ? 0 : Number(val);
    try {
      return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: currency || 'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }).format(num);
    } catch {
      return `${currencySymbol || '$'}${num.toFixed(2)}`;
    }
  };

  useEffect(() => {
    authAPI.getCompany().then((res) => {
      if (res.data?.success && res.data.company) {
        if (res.data.company.currency) setCurrency(res.data.company.currency);
        if (res.data.company.currencySymbol) setCurrencySymbol(res.data.company.currencySymbol);
        if (res.data.company.name) setCompanyName(res.data.company.name);
      }
    }).catch(() => {});
  }, []);

  const buildPreviewSlipFromEmployee = (emp) => {
    const annual = Number(emp.salary) || 0;
    const monthly = Math.round((annual / 12) * 100) / 100;
    return {
      _id: `preview_${emp._id}`,
      userId: String(emp._id),
      employeeName: emp.name,
      employeeCode: emp.employeeCode || 'EMP',
      department: emp.department || 'General',
      designation: emp.designation || 'Staff',
      month: filterMonth,
      year: Number(filterYear),
      basicSalary: monthly,
      allowances: 0,
      deductions: 0,
      grossSalary: monthly,
      netSalary: monthly,
      status: 'Draft',
      paymentDate: 'Pending',
      paymentMethod: 'Direct Bank Transfer',
      earningsBreakdown: [{ label: 'Basic Salary (Monthly)', amount: monthly }],
      deductionsBreakdown: [{ label: 'Deductions', amount: 0 }],
      isPreview: true
    };
  };

  const loadPayslips = async () => {
    setLoading(true);
    try {
      const requests = [payrollAPI.getMySlips().catch(() => ({ data: { slips: [] } }))];
      if (isHRorAdmin) {
        requests.push(
          payrollAPI.getAll({ month: filterMonth, year: filterYear }).catch(() => ({ data: { payrolls: [] } })),
          employeeAPI.getAll().catch(() => ({ data: { employees: [] } }))
        );
      }

      const [myRes, allRes, empRes] = await Promise.all(requests);

      if (myRes.data?.success) {
        if (myRes.data.currency) setCurrency(myRes.data.currency);
        if (myRes.data.currencySymbol) setCurrencySymbol(myRes.data.currencySymbol);
        const slips = myRes.data.slips || [];
        setMySlips(slips);
        if (!isHRorAdmin && slips.length > 0 && !selectedSlip) {
          setSelectedSlip(slips[0]);
        }
      }

      const empList = empRes?.data?.success ? (empRes.data.employees || []) : [];
      if (isHRorAdmin) {
        setEmployees(empList);
      }

      if (allRes?.data?.success || empList.length > 0) {
        const payrollRows = allRes?.data?.payrolls || [];
        const payrollByUserId = new Map(
          payrollRows.map((p) => [String(p.userId || p.user?._id || ''), p])
        );

        // Merge saved payroll rows with any employees who don't yet have a slip for this period
        const merged = [...payrollRows];
        for (const emp of empList) {
          if (!payrollByUserId.has(String(emp._id))) {
            merged.push(buildPreviewSlipFromEmployee(emp));
          }
        }

        setAllPayrolls(merged);
        if (merged.length > 0) {
          setSelectedSlip((prev) => {
            if (selectedEmployeeId !== 'ALL') {
              return (
                merged.find((r) => String(r.userId || r.user?._id) === String(selectedEmployeeId)) ||
                merged[0]
              );
            }
            if (!prev) return merged[0];
            return merged.find((r) => String(r._id) === String(prev._id)) || merged[0];
          });
        } else {
          setSelectedSlip(null);
        }
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load payslips.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayslips();
  }, [filterMonth, filterYear, isHRorAdmin]);

  const filteredPayrolls = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allPayrolls.filter((item) => {
      const matchesEmployee =
        selectedEmployeeId === 'ALL' ||
        String(item.userId || item.user?._id || '') === String(selectedEmployeeId);
      const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
      const empName = (item.employeeName || item.user?.name || '').toLowerCase();
      const empCode = (item.employeeCode || item.user?.employeeCode || '').toLowerCase();
      const dept = (item.department || item.user?.department || '').toLowerCase();
      const matchesQuery = !q || empName.includes(q) || empCode.includes(q) || dept.includes(q);
      return matchesEmployee && matchesStatus && matchesQuery;
    });
  }, [allPayrolls, selectedEmployeeId, statusFilter, searchQuery]);

  const handleSelectEmployeeDropdown = (empId) => {
    setSelectedEmployeeId(empId);
    if (empId === 'ALL') {
      setSelectedSlip(allPayrolls[0] || null);
      return;
    }
    const matched = allPayrolls.find((p) => String(p.userId || p.user?._id || '') === String(empId));
    if (matched) {
      setSelectedSlip(matched);
    }
  };

  const activeList = activeView === 'directory' && isHRorAdmin ? filteredPayrolls : mySlips;

  const totalNet = useMemo(
    () => activeList.reduce((acc, item) => acc + (Number(item.netSalary) || 0), 0),
    [activeList]
  );

  const paidCount = useMemo(
    () => activeList.filter((item) => item.status === 'Paid').length,
    [activeList]
  );

  const handlePrintSlip = () => {
    if (!selectedSlip) return;
    window.print();
  };

  const getStatusBadge = (status) => {
    if (status === 'Paid') {
      return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
    }
    if (status === 'Ready to Process') {
      return 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border-blue-200 dark:border-blue-800';
    }
    return 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border-amber-200 dark:border-amber-800';
  };

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 font-sans">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          breadcrumb="HR Portal / Payslips"
          onToggleMobileMenu={() => setMobileOpen((prev) => !prev)}
        />

        <main className="p-6 lg:p-10 flex flex-col gap-6 max-w-7xl w-full">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-4 print:hidden">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Payslips
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Review, verify, and print employee salary statements for {filterMonth} {filterYear}.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isHRorAdmin && (
                <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveView('directory');
                      setSelectedSlip(filteredPayrolls[0] || null);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      activeView === 'directory'
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Employee Payslips
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveView('my-slips');
                      setSelectedSlip(mySlips[0] || null);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      activeView === 'my-slips'
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    My Payslips
                  </button>
                </div>
              )}

              {isHRorAdmin && activeView === 'directory' && (
                <select
                  value={selectedEmployeeId}
                  onChange={(e) => handleSelectEmployeeDropdown(e.target.value)}
                  aria-label="Select employee to view and print payslip"
                  className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 max-w-[220px]"
                >
                  <option value="ALL">Select Employee (All)</option>
                  {employees.map((emp) => (
                    <option key={emp._id} value={emp._id}>
                      {emp.name} ({emp.employeeCode || emp.department || 'EMP'})
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={handleOpenForm16}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]">description</span>
                <span>Form 16</span>
              </button>

              <button
                type="button"
                onClick={handlePrintSlip}
                disabled={!selectedSlip}
                title={
                  selectedSlip
                    ? `Print payslip for ${selectedSlip.employeeName || selectedSlip.user?.name || user?.name}`
                    : 'Select an employee first'
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[16px]">print</span>
                <span>
                  {selectedSlip
                    ? `Print (${(selectedSlip.employeeName || selectedSlip.user?.name || user?.name || 'Slip').split(' ')[0]})`
                    : 'Print / Save PDF'}
                </span>
              </button>
            </div>
          </div>

          {/* Summary KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 print:hidden">
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
              <span className="text-xs text-slate-500 font-medium">Total Payslips</span>
              <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {activeList.length}
              </p>
              <span className="text-[11px] text-slate-400 mt-1 block">
                {activeView === 'directory' ? `${filterMonth} ${filterYear}` : 'Personal history'}
              </span>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
              <span className="text-xs text-slate-500 font-medium">Issued / Paid</span>
              <p className="text-2xl font-bold text-emerald-600 mt-1">
                {paidCount}
              </p>
              <span className="text-[11px] text-slate-400 mt-1 block">
                {activeList.length - paidCount} draft or pending
              </span>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
              <span className="text-xs text-slate-500 font-medium">Total Net Disbursed</span>
              <p className="text-2xl font-bold text-blue-600 mt-1">
                {formatCurrency(totalNet)}
              </p>
              <span className="text-[11px] text-slate-400 mt-1 block">
                Currency: {currency}
              </span>
            </div>
          </div>

          {/* Filters (Directory view) */}
          {activeView === 'directory' && isHRorAdmin && (
            <div className="flex flex-wrap items-center gap-3 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm print:hidden">
              <div className="relative flex-1 min-w-[200px]">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">
                  search
                </span>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by employee name, code, or department..."
                  className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                />
              </div>

              <select
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
                aria-label="Filter by month"
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
              >
                {MONTHS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>

              <select
                value={filterYear}
                onChange={(e) => setFilterYear(e.target.value)}
                aria-label="Filter by year"
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
              >
                {YEARS.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
              >
                <option value="ALL">All Statuses</option>
                <option value="Paid">Paid</option>
                <option value="Ready to Process">Ready to Process</option>
                <option value="Draft">Draft</option>
              </select>
            </div>
          )}

          {/* Main Split View: Payslip List + Formatted Statement */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left List */}
            <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col gap-3 print:hidden">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-sm text-slate-900 dark:text-white">
                  {activeView === 'directory' ? 'Payslip Directory' : 'My Salary Statements'}
                </h2>
                <span className="text-[11px] text-slate-400">{activeList.length} records</span>
              </div>

              {loading ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  Loading payslips...
                </div>
              ) : activeList.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-400">
                  No payslips found for the selected period. Generate a payroll batch from the Payroll page.
                </div>
              ) : (
                <div className="flex flex-col gap-2 max-h-[540px] overflow-y-auto pr-1">
                  {activeList.map((slip) => {
                    const isSelected = selectedSlip && String(selectedSlip._id) === String(slip._id);
                    const displayName = slip.employeeName || slip.user?.name || user?.name || 'Employee';
                    const displayDept = slip.department || slip.user?.department || 'General';
                    return (
                      <button
                        key={slip._id}
                        type="button"
                        onClick={() => setSelectedSlip(slip)}
                        className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                          isSelected
                            ? 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-500 ring-1 ring-blue-500/30'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {displayName}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {displayDept} · {slip.month} {slip.year}
                          </p>
                        </div>

                        <div className="flex flex-col items-end shrink-0 gap-1">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {formatCurrency(slip.netSalary)}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getStatusBadge(slip.status)}`}
                          >
                            {slip.status || 'Draft'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Payslip Preview Statement */}
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 lg:p-8 shadow-sm">
              {!selectedSlip ? (
                <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-center gap-2 text-slate-400">
                  <span className="material-symbols-outlined text-[40px]">receipt_long</span>
                  <p className="text-xs font-medium">Select a payslip from the list to view full statement details.</p>
                </div>
              ) : (
                <div className="flex flex-col gap-6">
                  {/* Statement Header */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                        Official Salary Statement
                      </span>
                      <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                        {companyName}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Pay Period: {selectedSlip.month} {selectedSlip.year}
                      </p>
                    </div>
                    <span
                      className={`self-start px-3 py-1 rounded-full text-xs font-semibold border ${getStatusBadge(selectedSlip.status)}`}
                    >
                      {selectedSlip.status || 'Draft'}
                    </span>
                  </div>

                  {/* Employee Metadata */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 text-xs">
                    <div>
                      <span className="text-[11px] text-slate-400 block">Employee</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {selectedSlip.employeeName || selectedSlip.user?.name || user?.name || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400 block">Employee Code</span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-white">
                        {selectedSlip.employeeCode || selectedSlip.user?.employeeCode || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400 block">Department</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {selectedSlip.department || selectedSlip.user?.department || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400 block">Payment Date</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {selectedSlip.paymentDate || 'Pending'}
                      </span>
                    </div>
                  </div>

                  {/* Earnings & Deductions Breakdown */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-600 mb-3">
                        Earnings
                      </h3>
                      <div className="space-y-2 text-xs">
                        {(selectedSlip.earningsBreakdown?.length > 0
                          ? selectedSlip.earningsBreakdown
                          : [
                              { label: 'Basic Salary', amount: selectedSlip.basicSalary || 0 },
                              { label: 'Allowances', amount: selectedSlip.allowances || 0 }
                            ]
                        ).map((row, idx) => (
                          <div key={`${row.label}-${idx}`} className="flex justify-between text-slate-700 dark:text-slate-300">
                            <span>{row.label}</span>
                            <span className="font-mono font-semibold">{formatCurrency(row.amount)}</span>
                          </div>
                        ))}
                        <div className="pt-2 mt-2 border-t border-slate-200 dark:border-slate-800 flex justify-between font-bold text-slate-900 dark:text-white">
                          <span>Gross Earnings</span>
                          <span className="font-mono">
                            {formatCurrency(
                              selectedSlip.grossSalary ??
                                (Number(selectedSlip.basicSalary) || 0) + (Number(selectedSlip.allowances) || 0)
                            )}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-rose-600 mb-3">
                        Deductions
                      </h3>
                      <div className="space-y-2 text-xs">
                        {(selectedSlip.deductionsBreakdown?.length > 0
                          ? selectedSlip.deductionsBreakdown
                          : [{ label: 'Total Deductions', amount: selectedSlip.deductions || 0 }]
                        ).map((row, idx) => (
                          <div key={`${row.label}-${idx}`} className="flex justify-between text-slate-700 dark:text-slate-300">
                            <span>{row.label}</span>
                            <span className="font-mono font-semibold">{formatCurrency(row.amount)}</span>
                          </div>
                        ))}
                        <div className="pt-2 mt-2 border-t border-slate-200 dark:border-slate-800 flex justify-between font-bold text-slate-900 dark:text-white">
                          <span>Total Deductions</span>
                          <span className="font-mono">{formatCurrency(selectedSlip.deductions || 0)}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Net Pay Footer */}
                  <div className="p-4 rounded-xl bg-blue-600 text-white flex items-center justify-between">
                    <div>
                      <span className="text-[11px] uppercase tracking-wider text-blue-100 font-semibold">
                        Net Payable Amount
                      </span>
                      <p className="text-[11px] text-blue-100 mt-0.5">
                        {selectedSlip.paymentMethod || 'Direct Bank Transfer'}
                      </p>
                    </div>
                    <span className="text-2xl font-extrabold font-mono">
                      {formatCurrency(selectedSlip.netSalary || 0)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>

      {form16Modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl text-xs flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">Form 16 — Annual Tax Certificate</h3>
                <p className="text-[11px] text-slate-500">FY {form16Modal.financialYear} (AY {form16Modal.assessmentYear}) · {form16Modal.taxRegime}</p>
              </div>
              <button type="button" onClick={() => setForm16Modal(null)} className="text-slate-400 hover:text-slate-600">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
              <div><span className="text-[10px] text-slate-400 block">Employer</span><span className="font-bold">{form16Modal.employer?.name}</span></div>
              <div><span className="text-[10px] text-slate-400 block">TAN</span><span className="font-mono font-bold">{form16Modal.employer?.tan}</span></div>
              <div><span className="text-[10px] text-slate-400 block">Employee</span><span className="font-bold">{form16Modal.employee?.name}</span></div>
              <div><span className="text-[10px] text-slate-400 block">PAN</span><span className="font-mono font-bold">{form16Modal.employee?.pan}</span></div>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800"><span>Gross Annual Salary</span><span className="font-mono font-bold">{formatCurrency(form16Modal.grossSalary)}</span></div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800"><span>Standard Deduction</span><span className="font-mono">{formatCurrency(form16Modal.standardDeduction)}</span></div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800"><span>Net Taxable Income</span><span className="font-mono font-bold">{formatCurrency(form16Modal.netTaxableIncome)}</span></div>
              <div className="flex justify-between py-1 text-blue-600 font-bold"><span>Total Annual Tax / TDS</span><span className="font-mono">{formatCurrency(form16Modal.totalTaxPayable)}</span></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => window.print()} className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">Print Form 16</button>
              <button type="button" onClick={() => setForm16Modal(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PayslipPage;
