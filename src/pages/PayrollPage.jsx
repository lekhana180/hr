import React, { useState, useEffect, useMemo } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import PayrollWorkflowPanel from '../components/PayrollWorkflowPanel';
import { useAuth } from '../context/AuthContext';
import { payrollAPI, authAPI } from '../services/api';

const PayrollPage = () => {
  const { user, showToast } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  // Dynamic Organization Currency loaded from database
  const [currency, setCurrency] = useState(user?.currency || 'INR');
  const [currencySymbol, setCurrencySymbol] = useState(user?.currencySymbol || '₹');
  const [companyName, setCompanyName] = useState('AI Samarat');
  const [companyAddress, setCompanyAddress] = useState('Nallurhalli Whitefield India');

  const formatCurrency = (val) => {
    const num = Math.abs(Number(val)) < 0.0001 ? 0 : Number(val);
    try {
      return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: currency || 'INR',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }).format(num);
    } catch (e) {
      return `${currencySymbol || '$'}${num.toFixed(2)}`;
    }
  };

  // User slips & active selection
  const [slips, setSlips] = useState([]);
  const [selectedSlipId, setSelectedSlipId] = useState('');

  // Admin/HR Management views
  const [activeTab, setActiveTab] = useState('my-payslip'); // 'my-payslip' | 'company'
  const [summary, setSummary] = useState(null);
  const [allPayrolls, setAllPayrolls] = useState([]);
  const [filterMonth, setFilterMonth] = useState('November');
  const [filterYear, setFilterYear] = useState('2026');
  const [searchEmployee, setSearchEmployee] = useState('');

  // Print / View Slip Modal
  const [inspectSlip, setInspectSlip] = useState(null);

  // Edit Payroll Record Modal State
  const [editingPayroll, setEditingPayroll] = useState(null);
  const [editFormData, setEditFormData] = useState({
    basicSalary: 0,
    allowances: 0,
    deductions: 0,
    status: 'Paid',
    paymentMethod: 'Bank Transfer',
    paymentDate: '',
    bankAccount: '',
    notes: ''
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Bulk Import Payroll Modal State
  const [showImportModal, setShowImportModal] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');
  const [importing, setImporting] = useState(false);

  const isAdminOrHR = useMemo(() => {
    const role = (user?.role || '').toUpperCase();
    return (
      role === 'ADMIN' ||
      role === 'HR' ||
      role === 'HR ADMIN' ||
      role === 'HR_ADMIN' ||
      role.includes('HR')
    );
  }, [user]);

  // Fetch company currency and profile from database
  useEffect(() => {
    authAPI.getCompany().then(res => {
      if (res.data?.success && res.data.company) {
        if (res.data.company.name) setCompanyName(res.data.company.name);
        if (res.data.company.address) setCompanyAddress(res.data.company.address);
        if (res.data.company.currency) setCurrency(res.data.company.currency);
        if (res.data.company.currencySymbol) setCurrencySymbol(res.data.company.currencySymbol);
      }
    }).catch(() => {});
  }, []);

  // Fetch current user's payslips from database
  const fetchMySlips = async () => {
    try {
      const res = await payrollAPI.getMySlips();
      if (res.data?.success) {
        if (res.data.currency) setCurrency(res.data.currency);
        if (res.data.currencySymbol) setCurrencySymbol(res.data.currencySymbol);

        const rawData = res.data.slips || [];
        // Deduplicate slips by month and year to ensure clean period options
        const seen = new Set();
        const data = [];
        for (const s of rawData) {
          const key = `${s.month}_${s.year}`;
          if (!seen.has(key)) {
            seen.add(key);
            data.push(s);
          }
        }
        setSlips(data);
        if (data.length > 0 && !selectedSlipId) {
          setSelectedSlipId(String(data[0]._id));
        }
      }
    } catch (err) {
      console.error('Failed to fetch personal payslips:', err);
    }
  };

  // Fetch company summary & all payrolls for Admin/HR
  const fetchCompanyPayroll = async () => {
    if (!isAdminOrHR) return;
    try {
      const [sumRes, allRes] = await Promise.all([
        payrollAPI.getSummary({ month: filterMonth, year: filterYear }),
        payrollAPI.getAll({ month: filterMonth, year: filterYear })
      ]);

      if (sumRes.data?.success) {
        setSummary(sumRes.data.summary);
        if (sumRes.data.summary?.currency) setCurrency(sumRes.data.summary.currency);
        if (sumRes.data.summary?.currencySymbol) setCurrencySymbol(sumRes.data.summary.currencySymbol);
      }
      if (allRes.data?.success) {
        setAllPayrolls(allRes.data.payrolls || []);
      }
    } catch (err) {
      console.error('Failed to fetch company payroll data:', err);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      await Promise.all([fetchMySlips(), fetchCompanyPayroll()]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filterMonth, filterYear]);

  // Current active slip to display in the main dashboard view
  const currentSlip = useMemo(() => {
    if (inspectSlip && isAdminOrHR) return inspectSlip;
    if (!slips || slips.length === 0) return null;
    return slips.find(s => String(s._id) === String(selectedSlipId)) || slips[0];
  }, [slips, selectedSlipId, inspectSlip, isAdminOrHR]);

  const numberToWords = (num, curr = 'INR') => {
    const n = Math.round(Number(num) || 0);
    if (n === 0) return `${(curr === 'INR' || curr === '₹') ? 'Indian Rupee ' : ''}Zero Only`;

    const a = [
      '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
      'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'
    ];
    const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

    const convertChunk = (val) => {
      let str = '';
      if (val >= 100) {
        str += a[Math.floor(val / 100)] + ' Hundred ';
        val %= 100;
      }
      if (val >= 20) {
        str += b[Math.floor(val / 10)] + (val % 10 ? '-' + a[val % 10] : '') + ' ';
      } else if (val > 0) {
        str += a[val] + ' ';
      }
      return str;
    };

    let result = '';
    let rem = n;

    const crore = Math.floor(rem / 10000000);
    rem %= 10000000;
    if (crore > 0) result += convertChunk(crore) + 'Crore ';

    const lakh = Math.floor(rem / 100000);
    rem %= 100000;
    if (lakh > 0) result += convertChunk(lakh) + 'Lakh ';

    const thousand = Math.floor(rem / 1000);
    rem %= 1000;
    if (thousand > 0) result += convertChunk(thousand) + 'Thousand ';

    const hundred = rem;
    if (hundred > 0) result += convertChunk(hundred);

    const currencyPrefix = (curr === 'INR' || curr === '₹') ? 'Indian Rupee ' : curr === 'USD' ? 'US Dollar ' : '';
    return `${currencyPrefix}${result.trim()} Only`;
  };

  const getPaidDays = (slip) => {
    const monthMap = {
      January: 31, February: 28, March: 31, April: 30, May: 31, June: 30,
      July: 31, August: 31, September: 30, October: 31, November: 30, December: 31
    };
    const year = Number(slip?.year) || 2026;
    const monthName = slip?.month || 'November';
    if (monthName === 'February') {
      return (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)) ? 29 : 28;
    }
    return monthMap[monthName] || 31;
  };

  const getFormattedPayDate = (slip) => {
    if (slip?.paymentDate && typeof slip.paymentDate === 'string' && slip.paymentDate.trim() !== '') {
      const raw = slip.paymentDate.trim();
      if (raw.includes('/')) return raw;
      if (raw.includes('-')) {
        const parts = raw.split('-');
        if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
      }
      return raw;
    }
    const monthMap = {
      January: '01', February: '02', March: '03', April: '04', May: '05', June: '06',
      July: '07', August: '08', September: '09', October: '10', November: '11', December: '12'
    };
    const m = monthMap[slip?.month] || '11';
    const y = slip?.year || 2026;
    return `01/${m}/${y}`;
  };

  const earningsList = useMemo(() => {
    if (!currentSlip) return [];
    if (currentSlip.earningsBreakdown && currentSlip.earningsBreakdown.length > 0 && currentSlip.earningsBreakdown.some(e => Number(e.amount) > 0)) {
      return currentSlip.earningsBreakdown.map(e => ({
        label: e.label === 'Base Salary' ? 'Basic' : e.label,
        amount: Number(e.amount) || 0
      }));
    }
    const list = [{ label: 'Basic', amount: Number(currentSlip.basicSalary) || 0 }];
    if (Number(currentSlip.allowances) > 0 || !currentSlip.deductions) {
      list.push({ label: 'House Rent Allowance', amount: Number(currentSlip.allowances) || 0 });
    }
    return list;
  }, [currentSlip]);

  const deductionsList = useMemo(() => {
    if (!currentSlip) return [];
    if (currentSlip.deductionsBreakdown && currentSlip.deductionsBreakdown.length > 0 && currentSlip.deductionsBreakdown.some(d => Number(d.amount) > 0)) {
      return currentSlip.deductionsBreakdown.map(d => ({
        label: d.label,
        amount: Number(d.amount) || 0
      }));
    }
    const totalDed = Number(currentSlip.deductions) || 0;
    if (totalDed > 0) {
      const half = Math.round(totalDed / 2);
      return [
        { label: 'Income Tax', amount: half },
        { label: 'Provident Fund', amount: totalDed - half }
      ];
    }
    return [
      { label: 'Income Tax', amount: 0 },
      { label: 'Provident Fund', amount: 0 }
    ];
  }, [currentSlip]);

  const tableRows = useMemo(() => {
    const max = Math.max(earningsList.length, deductionsList.length, 2);
    return Array.from({ length: max }, (_, i) => ({
      earning: earningsList[i] || null,
      deduction: deductionsList[i] || null
    }));
  }, [earningsList, deductionsList]);

  // Handle Process Payroll (Admin / HR)
  const handleProcessPayroll = async () => {
    setActionLoading(true);
    try {
      const res = await payrollAPI.process({ month: filterMonth, year: filterYear });
      if (res.data?.success) {
        showToast(res.data.message || `Payroll processed for ${filterMonth} ${filterYear}!`, 'success');
        await loadData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Generate Batch for Month (Admin / HR)
  const handleGenerateBatch = async () => {
    setActionLoading(true);
    try {
      const res = await payrollAPI.generateBatch({ month: filterMonth, year: filterYear });
      if (res.data?.success) {
        showToast(res.data.message || `Batch generated successfully!`, 'success');
        await loadData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleOpenEditPayroll = (p) => {
    setEditingPayroll(p);
    setEditFormData({
      basicSalary: p.basicSalary || 0,
      allowances: p.allowances || 0,
      deductions: p.deductions || 0,
      status: p.status || 'Draft',
      paymentMethod: p.paymentMethod || 'Bank Transfer',
      paymentDate: p.paymentDate || '',
      bankAccount: p.bankAccount || '',
      notes: p.notes || ''
    });
  };

  const handleSavePayrollEdit = async (e) => {
    e.preventDefault();
    if (!editingPayroll) return;
    setSavingEdit(true);
    try {
      const res = await payrollAPI.update(editingPayroll._id, editFormData);
      if (res.data?.success) {
        showToast('Payroll record updated successfully.', 'success');
        if (inspectSlip && String(inspectSlip._id) === String(editingPayroll._id)) {
          setInspectSlip(res.data.payroll);
        }
        setEditingPayroll(null);
        await loadData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleBulkImportPayroll = async (e) => {
    e.preventDefault();
    if (!importJsonText.trim()) {
      showToast('Please provide payroll records to import.', 'error');
      return;
    }

    let records = [];
    try {
      if (importJsonText.trim().startsWith('[')) {
        records = JSON.parse(importJsonText);
      } else {
        const lines = importJsonText.trim().split('\n').map(l => l.trim()).filter(Boolean);
        if (lines.length > 1) {
          const headers = lines[0].split(',').map(h => h.trim().replace(/^["']|["']$/g, ''));
          for (let i = 1; i < lines.length; i++) {
            const values = lines[i].split(',').map(v => v.trim().replace(/^["']|["']$/g, ''));
            const obj = {};
            headers.forEach((h, idx) => {
              obj[h] = values[idx] || '';
            });
            records.push(obj);
          }
        } else {
          showToast('Invalid CSV format. Please include header row and data rows.', 'error');
          return;
        }
      }
    } catch {
      showToast('Could not parse input. Please ensure it is a valid JSON array or CSV.', 'error');
      return;
    }

    if (!Array.isArray(records) || records.length === 0) {
      showToast('No records found to import.', 'error');
      return;
    }

    setImporting(true);
    try {
      const res = await payrollAPI.bulkImport({
        month: filterMonth,
        year: Number(filterYear),
        records
      });
      if (res.data?.success) {
        showToast(res.data.message || `Imported ${res.data.importedCount} payroll records successfully!`, 'success');
        setShowImportModal(false);
        setImportJsonText('');
        await loadData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      setImportJsonText(event.target.result || '');
      showToast(`Loaded ${file.name}. Review and click "Import Payroll Records".`, 'info');
    };
    reader.readAsText(file);
  };

  // Filter company table
  const filteredCompanyPayrolls = useMemo(() => {
    if (!searchEmployee.trim()) return allPayrolls;
    const q = searchEmployee.toLowerCase();
    return allPayrolls.filter(
      p =>
        (p.userName && p.userName.toLowerCase().includes(q)) ||
        (p.employeeCode && p.employeeCode.toLowerCase().includes(q)) ||
        (p.department && p.department.toLowerCase().includes(q)) ||
        (p.designation && p.designation.toLowerCase().includes(q))
    );
  }, [allPayrolls, searchEmployee]);

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 font-sans">
      {/* Print CSS Rules */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 12mm;
          }
          body {
            background: #ffffff !important;
            color: #0f172a !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .no-print, nav, aside, header {
            display: none !important;
          }
          main {
            padding: 0 !important;
            margin: 0 !important;
            max-width: 100% !important;
            width: 100% !important;
          }
          .print-sheet {
            border: 1px solid #e2e8f0 !important;
            box-shadow: none !important;
            border-radius: 12px !important;
            padding: 24px !important;
            margin: 0 auto !important;
            width: 100% !important;
            max-width: 100% !important;
            background: #ffffff !important;
            color: #0f172a !important;
          }
        }
      `}</style>

      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          breadcrumb={isAdminOrHR ? 'AI Samrat / Payroll' : 'Employee Portal / My Payslips'}
          onToggleMobileMenu={() => setMobileOpen(prev => !prev)}
          className="no-print"
        />

        <main className="p-6 lg:p-10 flex flex-col gap-6 max-w-7xl w-full">
          {/* Header */}
          <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-4">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {isAdminOrHR ? 'Payroll & Payslips' : 'My Payslips'}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  {currency} ({currencySymbol})
                </span>
                {isAdminOrHR && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                    HR & Finance Admin
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {isAdminOrHR
                  ? `Review monthly pay runs, inspect live earnings, tax withholdings, and verify disbursement status in ${currency} (${currencySymbol}).`
                  : `View and download your monthly salary slips, earnings breakdown, and deductions in ${currency} (${currencySymbol}).`}
              </p>
            </div>

            {/* Actions & Period Selector */}
            <div className="flex items-center gap-3 flex-wrap">
              {/* Tab switcher for Admin/HR */}
              {isAdminOrHR && (
                <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">
                  <button
                    onClick={() => {
                      setActiveTab('my-payslip');
                      setInspectSlip(null);
                    }}
                    className={`px-3 py-1.5 rounded-lg transition-all ${
                      activeTab === 'my-payslip' && !inspectSlip
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    My Payslip
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab('company');
                      setInspectSlip(null);
                    }}
                    className={`px-3 py-1.5 rounded-lg transition-all ${
                      activeTab === 'company'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Company Pay Runs ({allPayrolls.length})
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab('workflow');
                      setInspectSlip(null);
                    }}
                    className={`px-3 py-1.5 rounded-lg transition-all ${
                      activeTab === 'workflow'
                        ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Monthly Workflow
                  </button>
                </div>
              )}

              {/* Dynamic Period Dropdown from Database */}
              {activeTab === 'my-payslip' && slips.length > 0 && (
                <div className="relative">
                  <select
                    value={selectedSlipId}
                    onChange={(e) => {
                      setSelectedSlipId(e.target.value);
                      setInspectSlip(null);
                    }}
                    className="h-9 pl-3 pr-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-blue-600 appearance-none shadow-sm cursor-pointer"
                  >
                    {slips.map(s => (
                      <option key={s._id} value={s._id}>
                        {s.month} {s.year} {s.status === 'Paid' ? `(Paid ${s.paymentDate || ''})` : `(${s.status || 'Draft'})`}
                      </option>
                    ))}
                  </select>
                  <span className="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 text-[18px] text-slate-400 pointer-events-none">
                    expand_more
                  </span>
                </div>
              )}

              {/* Edit Payslip Action for Admin / HR */}
              {isAdminOrHR && currentSlip && (
                <button
                  onClick={() => handleOpenEditPayroll(currentSlip)}
                  className="h-9 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition"
                  title="Edit compensation, allowances, deductions, and payment details"
                >
                  <span className="material-symbols-outlined text-[16px]">edit</span>
                  <span>Edit Payroll Record</span>
                </button>
              )}

              {/* Print Payslip Button */}
              {currentSlip && (
                <button
                  onClick={handlePrint}
                  className="h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 shadow-sm transition"
                  title="Print or save as PDF"
                >
                  <span className="material-symbols-outlined text-[16px]">print</span>
                  <span>Print Slip</span>
                </button>
              )}
            </div>
          </div>

          {/* Inspect specific employee banner if previewing */}
          {inspectSlip && (
            <div className="no-print bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl p-3 px-4 flex items-center justify-between text-xs text-amber-800 dark:text-amber-200">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-amber-600">visibility</span>
                <span>
                  Viewing detailed payslip for <strong>{inspectSlip.userName || inspectSlip.userId}</strong> ({inspectSlip.month} {inspectSlip.year})
                </span>
              </div>
              <button
                onClick={() => setInspectSlip(null)}
                className="text-xs font-semibold underline text-amber-900 dark:text-amber-100 hover:text-amber-700"
              >
                Back to My Slip
              </button>
            </div>
          )}

          {/* Loading Skeleton */}
          {loading ? (
            <div className="flex flex-col gap-6 animate-pulse">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                {[1, 2, 3].map(i => (
                  <div key={i} className="h-32 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
                ))}
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="h-64 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
                <div className="h-64 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
              </div>
            </div>
          ) : activeTab === 'workflow' && isAdminOrHR ? (
            <PayrollWorkflowPanel
              filterMonth={filterMonth}
              setFilterMonth={setFilterMonth}
              filterYear={filterYear}
              setFilterYear={setFilterYear}
              formatCurrency={formatCurrency}
              onRefreshParent={() => {
                fetchCompanyPayroll();
                fetchMySlips();
              }}
            />
          ) : activeTab === 'company' && isAdminOrHR ? (
            /* ADMIN / HR COMPANY VIEW */
            <div className="flex flex-col gap-6">
              {/* Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
                  <span className="text-xs text-slate-500 font-medium">Total Disbursed ({filterMonth})</span>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                    {formatCurrency(summary?.totalDisbursed || 0)}
                  </p>
                  <span className="text-[11px] text-slate-400 font-medium mt-1 inline-block">
                    {summary?.processedCount || 0} of {summary?.employeeCount || 0} Employees Paid
                  </span>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
                  <span className="text-xs text-slate-500 font-medium">Total Tax Withheld</span>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                    {formatCurrency(summary?.totalTax || 0)}
                  </p>
                  <span className="text-[11px] text-slate-400 mt-1 inline-block">
                    Federal, State & Statutory
                  </span>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
                  <span className="text-xs text-slate-500 font-medium">Allowances & Benefits</span>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                    {formatCurrency(summary?.totalBenefits || 0)}
                  </p>
                  <span className="text-[11px] text-slate-400 mt-1 inline-block">
                    Stipends & Health Coverage
                  </span>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
                  <div>
                    <span className="text-xs text-slate-500 font-medium">Pay Run Status</span>
                    <div className="mt-1 flex items-center gap-2">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                        summary?.status === 'Paid'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                          : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                      }`}>
                        {summary?.status || 'Draft'}
                      </span>
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-400 mt-2">
                    Next Date: {summary?.nextPayDate || '—'}
                  </span>
                </div>
              </div>

              {/* Company Payroll Controls */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
                <div className="flex items-center gap-3 flex-wrap">
                  {/* Month Filter */}
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="text-slate-500 font-medium flex items-center gap-1">
                      <span className="material-symbols-outlined text-[15px] text-blue-600">calendar_month</span>
                      <span>Period:</span>
                    </span>
                    <select
                      value={filterMonth}
                      onChange={(e) => setFilterMonth(e.target.value)}
                      className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
                    >
                      {[
                        'January', 'February', 'March', 'April', 'May', 'June',
                        'July', 'August', 'September', 'October', 'November', 'December'
                      ].map(m => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                    <select
                      value={filterYear}
                      onChange={(e) => setFilterYear(e.target.value)}
                      className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer font-mono"
                    >
                      {[2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030].map(y => (
                        <option key={y} value={String(y)}>{y}</option>
                      ))}
                    </select>
                  </div>

                  {/* Search */}
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-[16px] text-slate-400">
                      search
                    </span>
                    <input
                      type="text"
                      placeholder="Search employee..."
                      value={searchEmployee}
                      onChange={(e) => setSearchEmployee(e.target.value)}
                      className="h-8 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 focus:outline-none w-48"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowImportModal(true)}
                    className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1 transition shadow-2xs"
                    title="Bulk import payroll via CSV/JSON"
                  >
                    <span className="material-symbols-outlined text-[15px] text-emerald-600">upload_file</span>
                    <span>Bulk Import</span>
                  </button>

                  <button
                    onClick={handleGenerateBatch}
                    disabled={actionLoading}
                    className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1 transition disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-[15px]">refresh</span>
                    <span>Reset / Refresh Batch</span>
                  </button>

                  <button
                    onClick={handleProcessPayroll}
                    disabled={actionLoading}
                    className="h-8 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1 shadow-sm transition disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-[16px]">check_circle</span>
                    <span>{actionLoading ? 'Processing...' : 'Process & Pay Batch'}</span>
                  </button>
                </div>
              </div>

              {/* Employee Payroll Records Table */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
                <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                    Company Payroll Records ({filteredCompanyPayrolls.length})
                  </h3>
                  <span className="text-xs text-slate-400">
                    Showing payroll records for {filterMonth} {filterYear} in {currency} ({currencySymbol})
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100 dark:border-slate-800">
                      <tr>
                        <th className="py-3 px-4">Employee</th>
                        <th className="py-3 px-4">Department</th>
                        <th className="py-3 px-4">Base Salary</th>
                        <th className="py-3 px-4">Allowances</th>
                        <th className="py-3 px-4">Deductions</th>
                        <th className="py-3 px-4">Net Salary</th>
                        <th className="py-3 px-4">Disbursement</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {filteredCompanyPayrolls.length === 0 ? (
                        <tr>
                          <td colSpan="9" className="text-center py-8 text-slate-400">
                            No payroll records found for this period. Click "Reset / Refresh Batch" to generate clean zero-balance records.
                          </td>
                        </tr>
                      ) : (
                        filteredCompanyPayrolls.map((p) => (
                          <tr key={p._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition">
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 font-bold flex items-center justify-center text-xs">
                                  {(p.userName || 'U')[0].toUpperCase()}
                                </div>
                                <div>
                                  <p className="font-semibold text-slate-900 dark:text-white">{p.userName}</p>
                                  <p className="text-[11px] text-slate-400 font-mono">{p.employeeCode || p.designation}</p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                              {p.department || 'General'}
                            </td>
                            <td className="py-3 px-4 font-mono font-medium text-slate-700 dark:text-slate-300">
                              {formatCurrency(p.basicSalary || 0)}
                            </td>
                            <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 font-medium">
                              +{formatCurrency(p.allowances || 0)}
                            </td>
                            <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 font-medium">
                              {Number(p.deductions) > 0 ? `-${formatCurrency(p.deductions)}` : formatCurrency(0)}
                            </td>
                            <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white">
                              {formatCurrency(p.netSalary || 0)}
                            </td>
                            <td className="py-3 px-4 text-slate-500">
                              <span>{p.paymentMethod || '—'}</span>
                              {p.bankAccount && <span className="block text-[10px] text-slate-400">{p.bankAccount}</span>}
                            </td>
                            <td className="py-3 px-4">
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                p.status === 'Paid'
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                              }`}>
                                {p.status || 'Draft'}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => handleOpenEditPayroll(p)}
                                  className="px-2.5 py-1 rounded bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-xs font-semibold transition"
                                >
                                  Edit
                                </button>
                                <button
                                  onClick={() => {
                                    setInspectSlip(p);
                                    setActiveTab('my-payslip');
                                  }}
                                  className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium transition"
                                >
                                  View
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : !currentSlip ? (
            /* EMPTY STATE */
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-12 text-center flex flex-col items-center gap-3">
              <span className="material-symbols-outlined text-[48px] text-slate-300 dark:text-slate-600">
                receipt_long
              </span>
              <h3 className="font-bold text-base text-slate-900 dark:text-white">
                No Payroll Records Found
              </h3>
              <p className="text-xs text-slate-500 max-w-sm">
                No payslip records have been generated for your account yet.
              </p>
            </div>
          ) : (
            /* OFFICIAL PAYSLIP SHEET (MATCHING TEMPLATE) */
            <div className="print-sheet bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 sm:p-10 shadow-sm max-w-4xl w-full mx-auto flex flex-col gap-6 text-slate-800 dark:text-slate-100">
              {/* 1. Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {companyName}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {companyAddress}
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <span className="text-xs text-slate-500 dark:text-slate-400 block font-medium">
                    Payslip For the Month
                  </span>
                  <span className="text-xl font-bold text-slate-900 dark:text-white mt-0.5 block">
                    {currentSlip.month} {currentSlip.year}
                  </span>
                </div>
              </div>

              {/* 2. Employee Summary (Left) & Total Net Pay Card (Right) */}
              <div className="flex flex-col md:flex-row justify-between gap-6 items-start">
                {/* Employee Summary Left */}
                <div className="flex-1 w-full flex flex-col gap-2.5">
                  <h3 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    EMPLOYEE SUMMARY
                  </h3>
                  <div className="grid grid-cols-[140px_1fr] gap-y-2 text-xs">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Employee Name</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      : &nbsp; {currentSlip.userName || user?.name || 'Varshini R'}
                    </span>

                    <span className="text-slate-500 dark:text-slate-400 font-medium">Employee ID</span>
                    <span className="font-semibold text-slate-900 dark:text-white font-mono">
                      : &nbsp; {currentSlip.employeeCode || user?.employeeCode || '1234'}
                    </span>

                    <span className="text-slate-500 dark:text-slate-400 font-medium">Pay Period</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      : &nbsp; {currentSlip.month} {currentSlip.year}
                    </span>

                    <span className="text-slate-500 dark:text-slate-400 font-medium">Pay Date</span>
                    <span className="font-semibold text-slate-900 dark:text-white font-mono">
                      : &nbsp; {getFormattedPayDate(currentSlip)}
                    </span>
                  </div>
                </div>

                {/* Total Net Pay Mint Green Card Right */}
                <div className="w-full md:w-72 bg-[#EAF8F1] dark:bg-emerald-950/30 border border-[#BEE7CE] dark:border-emerald-800/80 rounded-2xl p-5 flex flex-col">
                  <div className="text-right">
                    <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-mono block tracking-tight">
                      {formatCurrency(currentSlip.netSalary || 0)}
                    </span>
                    <span className="text-xs text-slate-600 dark:text-slate-400 font-medium block mt-0.5">
                      Total Net Pay
                    </span>
                  </div>

                  <div className="border-b border-dashed border-[#BEE7CE] dark:border-emerald-800 my-3.5" />

                  <div className="flex flex-col gap-1.5 text-xs">
                    <div className="flex justify-between items-center text-slate-700 dark:text-slate-300">
                      <span className="font-medium">Paid Days</span>
                      <span className="font-bold font-mono">: &nbsp; {getPaidDays(currentSlip)}</span>
                    </div>
                    <div className="flex justify-between items-center text-slate-700 dark:text-slate-300">
                      <span className="font-medium">LOP Days</span>
                      <span className="font-bold font-mono">: &nbsp; 0</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. Earnings & Deductions Table */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden mt-1">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 text-slate-600 dark:text-slate-400 uppercase tracking-wider font-bold">
                      <th className="py-3 px-4 text-left w-1/3 border-r border-slate-200 dark:border-slate-800">EARNINGS</th>
                      <th className="py-3 px-4 text-right w-1/6 border-r border-slate-200 dark:border-slate-800">AMOUNT</th>
                      <th className="py-3 px-4 text-left w-1/3 border-r border-slate-200 dark:border-slate-800">DEDUCTIONS</th>
                      <th className="py-3 px-4 text-right w-1/6">AMOUNT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                    {tableRows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition">
                        {/* Earnings Column */}
                        <td className="py-3 px-4 text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-800">
                          {row.earning?.label || ''}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 dark:text-white border-r border-slate-100 dark:border-slate-800">
                          {row.earning ? formatCurrency(row.earning.amount) : ''}
                        </td>

                        {/* Deductions Column */}
                        <td className="py-3 px-4 text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-800">
                          {row.deduction?.label || ''}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 dark:text-white">
                          {row.deduction ? formatCurrency(row.deduction.amount) : ''}
                        </td>
                      </tr>
                    ))}

                    {/* Subtotal / Gross Row */}
                    <tr className="bg-slate-50 dark:bg-slate-800/60 font-bold border-t border-slate-200 dark:border-slate-700">
                      <td className="py-3 px-4 text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-700">
                        Gross Earnings
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-700">
                        {formatCurrency(currentSlip.grossSalary || ((currentSlip.basicSalary || 0) + (currentSlip.allowances || 0)))}
                      </td>
                      <td className="py-3 px-4 text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-700">
                        Total Deductions
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-900 dark:text-white">
                        {formatCurrency(currentSlip.deductions || 0)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* 4. TOTAL NET PAYABLE Banner */}
              <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden flex flex-col sm:flex-row items-stretch">
                <div className="flex-1 p-3.5 sm:p-4 bg-white dark:bg-slate-900 flex flex-col justify-center">
                  <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white uppercase tracking-wider">
                    TOTAL NET PAYABLE
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Gross Earnings - Total Deductions
                  </span>
                </div>
                <div className="bg-[#EAF8F1] dark:bg-emerald-950/40 px-6 sm:px-8 py-3 sm:py-0 flex items-center justify-end sm:justify-center border-t sm:border-t-0 sm:border-l border-emerald-100 dark:border-emerald-800/80">
                  <span className="text-xl sm:text-2xl font-extrabold font-mono text-slate-900 dark:text-white">
                    {formatCurrency(currentSlip.netSalary || 0)}
                  </span>
                </div>
              </div>

              {/* 5. Amount In Words */}
              <div className="text-right text-xs text-slate-600 dark:text-slate-300 font-medium">
                <span>Amount In Words : </span>
                <strong className="text-slate-900 dark:text-white font-semibold">
                  {numberToWords(currentSlip.netSalary || 0, currency)}
                </strong>
              </div>

              <div className="border-b border-slate-200/80 dark:border-slate-800 mt-2" />

              {/* 6. Footer Note */}
              <div className="text-center text-[11px] text-slate-400 dark:text-slate-500">
                -- This is a system-generated document. --
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Bulk Import Payroll Modal */}
      {showImportModal && isAdminOrHR && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">upload_file</span>
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                    Bulk Import Payroll ({filterMonth} {filterYear})
                  </h3>
                  <span className="text-[11px] text-slate-400">
                    Upload CSV/JSON file with employee compensation details
                  </span>
                </div>
              </div>
              <button
                onClick={() => setShowImportModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <form onSubmit={handleBulkImportPayroll} className="p-5 flex flex-col gap-4 text-xs">
              <div className="flex flex-col gap-1.5">
                <label className="font-semibold text-slate-700 dark:text-slate-300">
                  Upload CSV or JSON file:
                </label>
                <input
                  type="file"
                  accept=".csv,.json,text/csv,application/json"
                  onChange={handleFileUpload}
                  className="block w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 dark:file:bg-blue-950 dark:file:text-blue-300 cursor-pointer"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">
                    Or Paste CSV / JSON Records:
                  </label>
                  <button
                    type="button"
                    onClick={() => setImportJsonText(`email,basicSalary,allowances,deductions,status,paymentMethod\n${user?.email || 'admin@example.com'},100000,5000,10000,Paid,Bank Transfer`)}
                    className="text-[10px] text-blue-600 hover:underline font-semibold"
                  >
                    Load Sample CSV
                  </button>
                </div>
                <textarea
                  rows={8}
                  value={importJsonText}
                  onChange={(e) => setImportJsonText(e.target.value)}
                  placeholder="email,basicSalary,allowances,deductions,status&#10;user@example.com,85000,3000,7500,Paid"
                  className="w-full p-3 font-mono text-[11px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 resize-none"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 text-[11px] text-slate-500">
                <strong>Headers Supported:</strong> <code>email</code> or <code>employeeCode</code>, <code>basicSalary</code>, <code>allowances</code>, <code>deductions</code>, <code>status</code> (Paid/Draft), <code>paymentMethod</code>, <code>paymentDate</code>.
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={importing || !importJsonText.trim()}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition disabled:opacity-50"
                >
                  {importing ? 'Importing...' : 'Import Payroll'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Edit Payroll Modal */}
      {editingPayroll && isAdminOrHR && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  Edit Payroll Record: {editingPayroll.userName}
                </h3>
                <span className="text-[11px] text-slate-400">
                  {editingPayroll.month} {editingPayroll.year} · {editingPayroll.department}
                </span>
              </div>
              <button
                onClick={() => setEditingPayroll(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <form onSubmit={handleSavePayrollEdit} className="p-5 flex flex-col gap-4 text-xs overflow-y-auto">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Base Salary ({currencySymbol}) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={editFormData.basicSalary}
                    onChange={(e) => setEditFormData({ ...editFormData, basicSalary: Number(e.target.value) })}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Allowances ({currencySymbol})
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editFormData.allowances}
                    onChange={(e) => setEditFormData({ ...editFormData, allowances: Number(e.target.value) })}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Deductions ({currencySymbol})
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editFormData.deductions}
                    onChange={(e) => setEditFormData({ ...editFormData, deductions: Number(e.target.value) })}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              {/* Calculated Net Take Home Preview */}
              <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/40 flex items-center justify-between text-xs font-semibold">
                <span className="text-blue-700 dark:text-blue-300">Net Take-Home Pay:</span>
                <span className="font-mono text-base font-bold text-blue-700 dark:text-blue-300">
                  {formatCurrency(Math.max(0, Number(editFormData.basicSalary) + Number(editFormData.allowances) - Number(editFormData.deductions)))}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Payment Status
                  </label>
                  <select
                    value={editFormData.status}
                    onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value })}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  >
                    <option value="Paid">Paid</option>
                    <option value="Draft">Draft</option>
                    <option value="Ready to Process">Ready to Process</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Payment Method
                  </label>
                  <input
                    type="text"
                    value={editFormData.paymentMethod}
                    onChange={(e) => setEditFormData({ ...editFormData, paymentMethod: e.target.value })}
                    placeholder="e.g. Bank Transfer / NEFT"
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Disbursement Date
                  </label>
                  <input
                    type="date"
                    value={editFormData.paymentDate}
                    onChange={(e) => setEditFormData({ ...editFormData, paymentDate: e.target.value })}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Bank Account / Ref
                  </label>
                  <input
                    type="text"
                    value={editFormData.bankAccount}
                    onChange={(e) => setEditFormData({ ...editFormData, bankAccount: e.target.value })}
                    placeholder="e.g. HDFC •••• 4092"
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={editFormData.notes}
                  onChange={(e) => setEditFormData({ ...editFormData, notes: e.target.value })}
                  placeholder="Optional notes or remarks"
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingPayroll(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition disabled:opacity-50"
                >
                  {savingEdit ? 'Saving...' : 'Save Payroll Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default PayrollPage;
