import React, { useState, useEffect, useCallback } from 'react';
import { payrollAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const INDIAN_STATES = ['Karnataka', 'Maharashtra', 'Tamil Nadu', 'Telangana', 'Andhra Pradesh', 'Gujarat', 'Delhi'];

const RUN_BADGE = {
  Draft: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  Calculated: 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300',
  Submitted: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
  Approved: 'bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300',
  Finalized: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
};

const PAY_BADGE = {
  Pending: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  Processing: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
  Paid: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  Failed: 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
};

const PayrollWorkflowPanel = ({ filterMonth, setFilterMonth, filterYear, setFilterYear, formatCurrency, onRefreshParent }) => {
  const { showToast } = useAuth();
  const [stage, setStage] = useState('structures'); // 'structures' | 'inputs' | 'approvals' | 'payments'
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  // Stage 1: Salary Structures
  const [structures, setStructures] = useState([]);
  const [structModal, setStructModal] = useState(null); // employee object
  const [structForm, setStructForm] = useState({
    effectiveDate: new Date().toISOString().split('T')[0],
    annualCtc: 0,
    basicSalary: 18000,
    hra: 7000,
    otherAllowance: 5000,
    employerPf: 1800,
    employerEsi: 0,
    pfApplicable: true,
    esiApplicable: true,
    ptApplicable: true,
    tdsApplicable: true,
    state: 'Karnataka',
    prorationDays: 30,
    notes: ''
  });

  // Stage 2: Monthly Inputs & Calculation
  const [monthlyInputs, setMonthlyInputs] = useState([]);
  const [readiness, setReadiness] = useState(null);
  const [overrides, setOverrides] = useState({});
  const [calcErrors, setCalcErrors] = useState([]);

  // Stage 3 & 4: Payroll Register / Approvals / Payments
  const [periodPayrolls, setPeriodPayrolls] = useState([]);
  const [approvalComment, setApprovalComment] = useState('');
  const [returnReason, setReturnReason] = useState('');
  const [showReturnBox, setShowReturnBox] = useState(false);

  // Payments state
  const [batchRef, setBatchRef] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [paymentEdits, setPaymentEdits] = useState({});

  // Adjustment modal for locked records
  const [adjustTarget, setAdjustTarget] = useState(null);
  const [adjustForm, setAdjustForm] = useState({ amountDelta: 0, reason: '' });

  const loadStructures = useCallback(async () => {
    setLoading(true);
    try {
      const res = await payrollAPI.getStructures();
      if (res.data?.success) setStructures(res.data.items || []);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load salary structures.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const loadInputs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await payrollAPI.getMonthlyInputs({ month: filterMonth, year: filterYear });
      if (res.data?.success) {
        setMonthlyInputs(res.data.rows || []);
        setReadiness(res.data.readiness || null);
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load monthly inputs.', 'error');
    } finally {
      setLoading(false);
    }
  }, [filterMonth, filterYear, showToast]);

  const loadPeriodPayrolls = useCallback(async () => {
    setLoading(true);
    try {
      const res = await payrollAPI.getAll({ month: filterMonth, year: filterYear });
      if (res.data?.success) {
        const list = res.data.payrolls || [];
        setPeriodPayrolls(list);
        const initEdits = {};
        list.forEach((p) => {
          initEdits[p._id] = {
            paymentStatus: p.paymentStatus || (p.status === 'Paid' ? 'Paid' : 'Pending'),
            paymentReference: p.paymentReference || '',
            failureReason: p.paymentFailureReason || ''
          };
        });
        setPaymentEdits(initEdits);
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load payroll register.', 'error');
    } finally {
      setLoading(false);
    }
  }, [filterMonth, filterYear, showToast]);

  useEffect(() => {
    if (stage === 'structures') loadStructures();
    else if (stage === 'inputs') loadInputs();
    else loadPeriodPayrolls();
  }, [stage, filterMonth, filterYear, loadStructures, loadInputs, loadPeriodPayrolls]);

  const openStructureModal = (item) => {
    const existing = item.structure;
    const empMonthly = existing?.monthlyGross || Math.round((Number(item.employee.salary) || 360000) / 12);
    const defaultBasic = existing?.basicSalary ?? Math.round(empMonthly * 0.5);
    const defaultHra = existing?.hra ?? Math.round(empMonthly * 0.25);
    const defaultOther = existing?.otherAllowance ?? Math.max(0, empMonthly - defaultBasic - defaultHra);

    setStructModal(item.employee);
    setStructForm({
      effectiveDate: existing?.effectiveDate || new Date().toISOString().split('T')[0],
      annualCtc: existing?.annualCtc || Number(item.employee.salary) || empMonthly * 12,
      basicSalary: defaultBasic,
      hra: defaultHra,
      otherAllowance: defaultOther,
      employerPf: existing?.employerPf ?? Math.round(Math.min(defaultBasic, 15000) * 0.12),
      employerEsi: existing?.employerEsi ?? 0,
      pfApplicable: existing?.pfApplicable ?? true,
      esiApplicable: existing?.esiApplicable ?? true,
      ptApplicable: existing?.ptApplicable ?? true,
      tdsApplicable: existing?.tdsApplicable ?? true,
      state: existing?.state || 'Karnataka',
      prorationDays: existing?.prorationDays || 30,
      notes: existing?.notes || ''
    });
  };

  const handleSaveStructure = async (e) => {
    e.preventDefault();
    if (!structModal) return;
    setBusy(true);
    try {
      const res = await payrollAPI.upsertStructure({
        userId: structModal._id,
        ...structForm
      });
      if (res.data?.success) {
        showToast(`Salary structure saved for ${structModal.name}.`, 'success');
        setStructModal(null);
        loadStructures();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save salary structure.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCalculateRun = async () => {
    setBusy(true);
    setCalcErrors([]);
    try {
      const overrideList = Object.entries(overrides).map(([userId, val]) => ({ userId, ...val }));
      const res = await payrollAPI.runCalculate({
        month: filterMonth,
        year: Number(filterYear),
        overrides: overrideList
      });
      if (res.data?.success) {
        setCalcErrors(res.data.validationErrors || []);
        showToast(res.data.message, 'success');
        loadInputs();
        if (onRefreshParent) onRefreshParent();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Calculation failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitRun = async () => {
    setBusy(true);
    try {
      const res = await payrollAPI.submitRun({ month: filterMonth, year: Number(filterYear), comments: approvalComment });
      if (res.data?.success) {
        showToast(res.data.message, 'success');
        loadPeriodPayrolls();
        if (onRefreshParent) onRefreshParent();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Submit failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleApproveRun = async () => {
    setBusy(true);
    try {
      const res = await payrollAPI.approveRun({ month: filterMonth, year: Number(filterYear), comments: approvalComment });
      if (res.data?.success) {
        showToast(res.data.message, 'success');
        setApprovalComment('');
        loadPeriodPayrolls();
        if (onRefreshParent) onRefreshParent();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Approval failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleReturnRun = async (e) => {
    e.preventDefault();
    if (!returnReason.trim()) return;
    setBusy(true);
    try {
      const res = await payrollAPI.returnRun({ month: filterMonth, year: Number(filterYear), reason: returnReason.trim() });
      if (res.data?.success) {
        showToast(res.data.message, 'info');
        setShowReturnBox(false);
        setReturnReason('');
        loadPeriodPayrolls();
        if (onRefreshParent) onRefreshParent();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Return failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSavePayments = async () => {
    const approvedRows = periodPayrolls.filter((p) => p.runStatus === 'Approved' || p.runStatus === 'Finalized');
    if (approvedRows.length === 0) {
      showToast('Approve the payroll run before recording payments.', 'error');
      return;
    }
    setBusy(true);
    try {
      const items = approvedRows.map((p) => ({
        payrollId: p._id,
        paymentStatus: paymentEdits[p._id]?.paymentStatus || 'Pending',
        paymentReference: paymentEdits[p._id]?.paymentReference || batchRef,
        failureReason: paymentEdits[p._id]?.failureReason || ''
      }));
      const res = await payrollAPI.recordPayments({
        month: filterMonth,
        year: Number(filterYear),
        batchReference: batchRef,
        paymentDate,
        items
      });
      if (res.data?.success) {
        showToast(res.data.message, 'success');
        loadPeriodPayrolls();
        if (onRefreshParent) onRefreshParent();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to record payments.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handlePublishPayslips = async () => {
    setBusy(true);
    try {
      const res = await payrollAPI.publishPayslips({ month: filterMonth, year: Number(filterYear) });
      if (res.data?.success) {
        showToast(res.data.message, 'success');
        loadPeriodPayrolls();
        if (onRefreshParent) onRefreshParent();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to publish payslips.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRecordAdjustment = async (e) => {
    e.preventDefault();
    if (!adjustTarget) return;
    setBusy(true);
    try {
      const res = await payrollAPI.addAdjustment(adjustTarget._id, {
        amountDelta: Number(adjustForm.amountDelta),
        reason: adjustForm.reason
      });
      if (res.data?.success) {
        showToast(res.data.message, 'success');
        setAdjustTarget(null);
        setAdjustForm({ amountDelta: 0, reason: '' });
        loadPeriodPayrolls();
        if (onRefreshParent) onRefreshParent();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Adjustment failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleExportRegisterCSV = () => {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = [
      'Employee ID', 'Name', 'Department', 'Month', 'Year', 'Basic', 'Allowances', 'Gross',
      'Deductions', 'Net Pay', 'Run Status', 'Payment Status', 'Payment Ref', 'Payment Date', 'Published', 'Version'
    ];
    const rows = periodPayrolls.map((p) => [
      p.employeeCode || '', p.userName || '', p.department || '', p.month, p.year,
      p.basicSalary || 0, p.allowances || 0, p.grossSalary || 0, p.deductions || 0, p.netSalary || 0,
      p.runStatus || p.status || 'Draft', p.paymentStatus || 'Pending', p.paymentReference || '',
      p.paymentDate || '', p.payslipPublished ? 'Yes' : 'No', `v${p.version || 1}`
    ]);
    const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `payroll_register_${filterMonth}_${filterYear}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Exported payroll register (${rows.length} rows).`, 'success');
  };

  const calculatedCount = periodPayrolls.filter((p) => p.runStatus === 'Calculated' || p.runStatus === 'Draft').length;
  const submittedCount = periodPayrolls.filter((p) => p.runStatus === 'Submitted').length;
  const approvedCount = periodPayrolls.filter((p) => p.runStatus === 'Approved' || p.runStatus === 'Finalized').length;
  const paidCount = periodPayrolls.filter((p) => p.paymentStatus === 'Paid').length;

  return (
    <div className="flex flex-col gap-5">
      {/* Period Selector + Stage Stepper */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'structures', label: '1. Salary Structures' },
            { id: 'inputs', label: '2. Monthly Inputs & Calculate' },
            { id: 'approvals', label: '3. Register & Approvals' },
            { id: 'payments', label: '4. Payments & Publish' }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setStage(t.id)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                stage === t.id
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <select
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold"
          >
            {MONTHS.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          <select
            value={filterYear}
            onChange={(e) => setFilterYear(e.target.value)}
            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold"
          >
            {['2025', '2026', '2027'].map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </div>

      {/* STAGE 1: SALARY STRUCTURES */}
      {stage === 'structures' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col gap-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="font-bold text-base text-slate-900 dark:text-white">Employee Salary Structures</h2>
              <p className="text-xs text-slate-500">Keep annual CTC separate from monthly Gross. Every revision is effective-dated.</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400">
                  <th className="py-2.5 px-3">Employee</th>
                  <th className="py-2.5 px-3">Annual CTC</th>
                  <th className="py-2.5 px-3">Monthly Gross</th>
                  <th className="py-2.5 px-3">Basic / HRA / Other</th>
                  <th className="py-2.5 px-3">Statutory Rules</th>
                  <th className="py-2.5 px-3">Effective</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr><td colSpan={7} className="py-8 text-center text-slate-400">Loading salary structures...</td></tr>
                ) : structures.map((item) => {
                  const st = item.structure;
                  return (
                    <tr key={item.employee._id}>
                      <td className="py-3 px-3">
                        <span className="font-bold text-slate-900 dark:text-white block">{item.employee.name}</span>
                        <span className="text-[11px] text-slate-500">{item.employee.employeeCode} · {item.employee.department}</span>
                      </td>
                      <td className="py-3 px-3 font-mono font-semibold">{st ? formatCurrency(st.annualCtc) : '—'}</td>
                      <td className="py-3 px-3 font-mono font-semibold text-blue-600">{st ? formatCurrency(st.monthlyGross) : 'Not configured'}</td>
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                        {st ? `${formatCurrency(st.basicSalary)} / ${formatCurrency(st.hra)} / ${formatCurrency(st.otherAllowance)}` : '—'}
                      </td>
                      <td className="py-3 px-3 text-[11px]">
                        {st ? (
                          <div className="flex flex-wrap gap-1">
                            {st.pfApplicable && <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700">PF</span>}
                            {st.esiApplicable && <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700">ESI</span>}
                            {st.ptApplicable && <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700">PT ({st.state})</span>}
                            {st.tdsApplicable && <span className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-700">TDS</span>}
                          </div>
                        ) : (
                          <span className="text-rose-600 font-semibold">Missing</span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-500">{st ? st.effectiveDate : '—'}</td>
                      <td className="py-3 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => openStructureModal(item)}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold"
                        >
                          {st ? 'Revise' : 'Configure'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* STAGE 2: MONTHLY INPUTS & CALCULATE */}
      {stage === 'inputs' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-base text-slate-900 dark:text-white">
                Monthly Inputs — {filterMonth} {filterYear}
              </h2>
              <p className="text-xs text-slate-500">Verify LOP days, incentives, overtime, and unresolved attendance/leave corrections before calculating.</p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleCalculateRun}
              className="px-4 h-9 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm disabled:opacity-50"
            >
              {busy ? 'Calculating...' : `Calculate Draft Payroll (${filterMonth})`}
            </button>
          </div>

          {readiness && (readiness.missingStructures > 0 || readiness.pendingLeavesCount > 0 || readiness.pendingAdjustmentsCount > 0) && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex flex-wrap gap-4">
              {readiness.missingStructures > 0 && <span>⚠ {readiness.missingStructures} employee(s) missing salary structure</span>}
              {readiness.pendingLeavesCount > 0 && <span>⚠ {readiness.pendingLeavesCount} pending leave request(s) in period</span>}
              {readiness.pendingAdjustmentsCount > 0 && <span>⚠ {readiness.pendingAdjustmentsCount} pending attendance correction(s)</span>}
            </div>
          )}

          {calcErrors.length > 0 && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex flex-col gap-1">
              <strong className="font-bold">Validation Errors ({calcErrors.length}):</strong>
              {calcErrors.map((e, idx) => (
                <span key={idx}>• {e.name}: {e.error}</span>
              ))}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400">
                  <th className="py-2.5 px-2">Employee</th>
                  <th className="py-2.5 px-2">Monthly Gross</th>
                  <th className="py-2.5 px-2">Present / Leave</th>
                  <th className="py-2.5 px-2">LOP Days</th>
                  <th className="py-2.5 px-2">Incentives</th>
                  <th className="py-2.5 px-2">Other Ded.</th>
                  <th className="py-2.5 px-2">Flags</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {monthlyInputs.map((row) => {
                  const ov = overrides[row.userId] || {};
                  return (
                    <tr key={row.userId}>
                      <td className="py-2.5 px-2">
                        <span className="font-bold text-slate-900 dark:text-white block">{row.name}</span>
                        <span className="text-[11px] text-slate-500">{row.department} {row.locked ? '· 🔒 Locked' : ''}</span>
                      </td>
                      <td className="py-2.5 px-2 font-mono font-semibold">{row.hasStructure ? formatCurrency(row.monthlyGross) : '—'}</td>
                      <td className="py-2.5 px-2 font-mono">{row.presentDays}d / {row.approvedLeaveDays}d</td>
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          min="0"
                          max="31"
                          step="0.5"
                          disabled={row.locked}
                          value={ov.lopDays ?? row.lopDays}
                          onChange={(e) => setOverrides((p) => ({ ...p, [row.userId]: { ...p[row.userId], lopDays: Number(e.target.value) } }))}
                          className="w-16 h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          min="0"
                          disabled={row.locked}
                          value={ov.incentives ?? row.incentives}
                          onChange={(e) => setOverrides((p) => ({ ...p, [row.userId]: { ...p[row.userId], incentives: Number(e.target.value) } }))}
                          className="w-24 h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          min="0"
                          disabled={row.locked}
                          value={ov.otherDeductions ?? row.otherDeductions}
                          onChange={(e) => setOverrides((p) => ({ ...p, [row.userId]: { ...p[row.userId], otherDeductions: Number(e.target.value) } }))}
                          className="w-24 h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        {row.warnings.length === 0 ? (
                          <span className="text-emerald-600 font-semibold">Ready</span>
                        ) : (
                          <span className="text-amber-600 text-[11px]">{row.warnings.join(', ')}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* STAGE 3: PAYROLL REGISTER & APPROVALS */}
      {stage === 'approvals' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-base text-slate-900 dark:text-white">
                Payroll Register & Approvals — {filterMonth} {filterYear}
              </h2>
              <p className="text-xs text-slate-500">
                Draft/Calc: {calculatedCount} · Submitted: {submittedCount} · Approved/Locked: {approvedCount} · Paid: {paidCount}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportRegisterCSV}
                className="px-3 h-9 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
              >
                Export Register CSV
              </button>
              {calculatedCount > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSubmitRun}
                  className="px-3.5 h-9 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold disabled:opacity-50"
                >
                  Submit for Approval
                </button>
              )}
              {submittedCount > 0 && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setShowReturnBox(true)}
                    className="px-3.5 h-9 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100"
                  >
                    Return for Correction
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleApproveRun}
                    className="px-3.5 h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    Approve & Lock Run
                  </button>
                </>
              )}
            </div>
          </div>

          {showReturnBox && (
            <form onSubmit={handleReturnRun} className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 flex flex-wrap items-center gap-2">
              <input
                type="text"
                required
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                placeholder="Enter reason for returning payroll to Draft..."
                className="flex-1 min-w-[220px] h-9 px-3 rounded-lg border border-rose-200 bg-white dark:bg-slate-900 text-xs"
              />
              <button type="submit" disabled={busy} className="px-3.5 h-9 rounded-lg bg-rose-600 text-white text-xs font-semibold">
                Confirm Return
              </button>
              <button type="button" onClick={() => setShowReturnBox(false)} className="px-3 h-9 text-xs text-slate-500">
                Cancel
              </button>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400">
                  <th className="py-2.5 px-2">Employee</th>
                  <th className="py-2.5 px-2">Gross</th>
                  <th className="py-2.5 px-2">Deductions</th>
                  <th className="py-2.5 px-2">Net Pay</th>
                  <th className="py-2.5 px-2">Run Status</th>
                  <th className="py-2.5 px-2">Payment Status</th>
                  <th className="py-2.5 px-2 text-right">Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {periodPayrolls.map((p) => (
                  <tr key={p._id}>
                    <td className="py-2.5 px-2">
                      <span className="font-bold text-slate-900 dark:text-white block">{p.userName}</span>
                      <span className="text-[11px] text-slate-500">
                        {p.department} · v{p.version || 1} {p.locked ? '· 🔒' : ''}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 font-mono">{formatCurrency(p.grossSalary)}</td>
                    <td className="py-2.5 px-2 font-mono text-rose-600">−{formatCurrency(p.deductions)}</td>
                    <td className="py-2.5 px-2 font-mono font-bold text-slate-900 dark:text-white">{formatCurrency(p.netSalary)}</td>
                    <td className="py-2.5 px-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${RUN_BADGE[p.runStatus] || RUN_BADGE.Draft}`}>
                        {p.runStatus || p.status || 'Draft'}
                      </span>
                    </td>
                    <td className="py-2.5 px-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${PAY_BADGE[p.paymentStatus] || PAY_BADGE.Pending}`}>
                        {p.paymentStatus || 'Pending'}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-right">
                      {p.locked && (
                        <button
                          type="button"
                          onClick={() => {
                            setAdjustTarget(p);
                            setAdjustForm({ amountDelta: 0, reason: '' });
                          }}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold hover:bg-slate-50"
                        >
                          + Adjustment
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* STAGE 4: FINANCE PAYMENTS & PAYSLIP PUBLISHING */}
      {stage === 'payments' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-base text-slate-900 dark:text-white">
                Payments & Payslip Publishing — {filterMonth} {filterYear}
              </h2>
              <p className="text-xs text-slate-500">
                Approving payroll does not mark salaries paid. Record Finance bank batch references and publish payslips to employees.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleSavePayments}
                className="px-3.5 h-9 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                Save Payment Status
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handlePublishPayslips}
                className="px-3.5 h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                Publish Payslips
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 text-xs">
            <input
              type="text"
              value={batchRef}
              onChange={(e) => setBatchRef(e.target.value)}
              placeholder="Bank Batch / UTR Reference (e.g. NEFT-2026-11-001)"
              className="flex-1 min-w-[220px] h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
            <input
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400">
                  <th className="py-2.5 px-2">Employee</th>
                  <th className="py-2.5 px-2">Net Pay</th>
                  <th className="py-2.5 px-2">Run Status</th>
                  <th className="py-2.5 px-2">Payment Status</th>
                  <th className="py-2.5 px-2">Bank Ref / UTR</th>
                  <th className="py-2.5 px-2">Payslip</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {periodPayrolls.map((p) => {
                  const canPay = p.runStatus === 'Approved' || p.runStatus === 'Finalized';
                  const edit = paymentEdits[p._id] || { paymentStatus: 'Pending', paymentReference: '', failureReason: '' };
                  return (
                    <tr key={p._id}>
                      <td className="py-2.5 px-2">
                        <span className="font-bold text-slate-900 dark:text-white block">{p.userName}</span>
                        <span className="text-[11px] font-mono text-slate-500">{p.bankAccount || 'No bank acct'}</span>
                      </td>
                      <td className="py-2.5 px-2 font-mono font-bold">{formatCurrency(p.netSalary)}</td>
                      <td className="py-2.5 px-2">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${RUN_BADGE[p.runStatus] || RUN_BADGE.Draft}`}>
                          {p.runStatus || 'Draft'}
                        </span>
                      </td>
                      <td className="py-2.5 px-2">
                        <select
                          disabled={!canPay}
                          value={edit.paymentStatus}
                          onChange={(e) =>
                            setPaymentEdits((prev) => ({
                              ...prev,
                              [p._id]: { ...edit, paymentStatus: e.target.value }
                            }))
                          }
                          className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs disabled:opacity-50"
                        >
                          <option value="Pending">Pending</option>
                          <option value="Processing">Processing</option>
                          <option value="Paid">Paid</option>
                          <option value="Failed">Failed</option>
                        </select>
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="text"
                          disabled={!canPay}
                          value={edit.paymentReference}
                          onChange={(e) =>
                            setPaymentEdits((prev) => ({
                              ...prev,
                              [p._id]: { ...edit, paymentReference: e.target.value }
                            }))
                          }
                          placeholder={batchRef || 'UTR / Ref'}
                          className="w-36 h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono disabled:opacity-50"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        {p.payslipPublished ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700">Published</span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-500">Unpublished</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Salary Structure Modal */}
      {structModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveStructure}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Salary Structure — {structModal.name}</h3>
                <p className="text-xs text-slate-500">Effective-dated compensation components (CTC separate from Monthly Gross).</p>
              </div>
              <button type="button" onClick={() => setStructModal(null)} className="text-slate-400 hover:text-slate-700">
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="p-5 overflow-y-auto grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">Effective Date</label>
                <input type="date" required value={structForm.effectiveDate} onChange={(e) => setStructForm({ ...structForm, effectiveDate: e.target.value })} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Annual CTC</label>
                <input type="number" min="0" value={structForm.annualCtc} onChange={(e) => setStructForm({ ...structForm, annualCtc: Number(e.target.value) })} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Basic Salary (Monthly)</label>
                <input type="number" min="0" required value={structForm.basicSalary} onChange={(e) => setStructForm({ ...structForm, basicSalary: Number(e.target.value) })} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono" />
              </div>
              <div>
                <label className="font-semibold block mb-1">HRA (Monthly)</label>
                <input type="number" min="0" value={structForm.hra} onChange={(e) => setStructForm({ ...structForm, hra: Number(e.target.value) })} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Other Allowance (Monthly)</label>
                <input type="number" min="0" value={structForm.otherAllowance} onChange={(e) => setStructForm({ ...structForm, otherAllowance: Number(e.target.value) })} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Proration Days</label>
                <input type="number" min="1" max="31" value={structForm.prorationDays} onChange={(e) => setStructForm({ ...structForm, prorationDays: Number(e.target.value) })} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono" />
              </div>
              <div>
                <label className="font-semibold block mb-1">State (for PT)</label>
                <select value={structForm.state} onChange={(e) => setStructForm({ ...structForm, state: e.target.value })} className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="flex flex-col justify-center">
                <span className="text-[11px] text-slate-500">Computed Monthly Gross</span>
                <span className="font-mono font-bold text-sm text-blue-600">
                  {formatCurrency((Number(structForm.basicSalary) || 0) + (Number(structForm.hra) || 0) + (Number(structForm.otherAllowance) || 0))}
                </span>
              </div>
              <div className="col-span-2 flex flex-wrap gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                {[
                  ['pfApplicable', 'PF (12%)'],
                  ['esiApplicable', 'ESI'],
                  ['ptApplicable', 'Professional Tax'],
                  ['tdsApplicable', 'TDS (New Regime)']
                ].map(([key, label]) => (
                  <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(structForm[key])}
                      onChange={(e) => setStructForm({ ...structForm, [key]: e.target.checked })}
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800">
              <button type="button" onClick={() => setStructModal(null)} className="px-4 h-9 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 h-9 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50">
                {busy ? 'Saving...' : 'Save Structure'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Versioned Adjustment Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <form onSubmit={handleRecordAdjustment} className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Record Payroll Adjustment</h3>
              <button type="button" onClick={() => setAdjustTarget(null)} className="text-slate-400">
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div className="p-5 flex flex-col gap-3 text-xs">
              <p className="text-slate-500">
                Creates version <strong>v{(adjustTarget.version || 1) + 1}</strong> for {adjustTarget.userName} without overwriting the original snapshot.
              </p>
              <div>
                <label className="font-semibold block mb-1">Amount Delta (+ for credit, − for deduction)</label>
                <input
                  type="number"
                  required
                  value={adjustForm.amountDelta}
                  onChange={(e) => setAdjustForm({ ...adjustForm, amountDelta: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Reason *</label>
                <input
                  type="text"
                  required
                  value={adjustForm.reason}
                  onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
                  placeholder="e.g., Missed overtime or LOP correction"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800">
              <button type="button" onClick={() => setAdjustTarget(null)} className="px-4 h-9 rounded-xl border border-slate-200 text-xs font-semibold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 h-9 rounded-xl bg-blue-600 text-white text-xs font-semibold">Save Adjustment</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default PayrollWorkflowPanel;
