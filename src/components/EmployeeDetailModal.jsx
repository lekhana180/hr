import React, { useState, useEffect, useMemo } from 'react';
import Avatar from './Avatar';
import { employeeAPI, resolveAssetUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';

const maskAccountNumber = (acct = '') => {
  const clean = String(acct).trim();
  if (!clean) return 'Not Provided';
  if (clean.length <= 4) return clean;
  return `${'•'.repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
};

const EmployeeDetailModal = ({ employee, onClose, onUpdated, onResendInvitation, onEditEmployee }) => {
  const { user, showToast } = useAuth();
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'documents' | 'bank' | 'salary'
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [emp, setEmp] = useState(employee);
  const [payrolls, setPayrolls] = useState([]);
  const [managerInfo, setManagerInfo] = useState(null);
  const [companyInfo, setCompanyInfo] = useState({ name: 'AI Samrat', currency: 'INR', currencySymbol: '₹' });

  // Bank details reveal & edit state
  const [showAccountNumber, setShowAccountNumber] = useState(false);
  const [editingBank, setEditingBank] = useState(false);
  const [bankForm, setBankForm] = useState({
    bankName: '',
    accountHolderName: '',
    accountNumber: '',
    ifscCode: '',
    branchName: '',
    accountType: 'Savings',
    panNumber: '',
    uanNumber: '',
    pfNumber: ''
  });

  // Add Document inline form state
  const [addingDoc, setAddingDoc] = useState(false);
  const [docForm, setDocForm] = useState({
    name: '',
    category: 'Identity',
    documentNumber: '',
    status: 'Verified'
  });

  const canManage = useMemo(() => {
    const role = (user?.role || '').toUpperCase();
    return role === 'SUPER_ADMIN' || role === 'ADMIN' || role.includes('HR');
  }, [user]);

  const formatCurrency = (val) => {
    const num = Number(val) || 0;
    try {
      return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: companyInfo.currency || 'INR',
        maximumFractionDigits: 2
      }).format(num);
    } catch {
      return `${companyInfo.currencySymbol || '₹'}${num.toLocaleString()}`;
    }
  };

  useEffect(() => {
    if (!employee?._id && !employee?.id) return;
    let cancelled = false;
    const empId = employee._id || employee.id;

    const loadDetails = async () => {
      setLoading(true);
      try {
        const res = await employeeAPI.getById(empId);
        if (!cancelled && res.data?.success && res.data.employee) {
          const full = res.data.employee;
          setEmp(full);
          setPayrolls(res.data.payrolls || []);
          setManagerInfo(res.data.managerInfo || null);
          if (res.data.company) setCompanyInfo(res.data.company);

          const bd = full.bankDetails || {};
          setBankForm({
            bankName: bd.bankName || '',
            accountHolderName: bd.accountHolderName || full.name || '',
            accountNumber: bd.accountNumber || full.bankAccount || '',
            ifscCode: bd.ifscCode || '',
            branchName: bd.branchName || '',
            accountType: bd.accountType || 'Savings',
            panNumber: full.panNumber || '',
            uanNumber: full.uanNumber || '',
            pfNumber: full.pfNumber || ''
          });
        }
      } catch (err) {
        if (!cancelled) {
          showToast(err.response?.data?.message || 'Failed to load full employee profile.', 'error');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadDetails();
    return () => { cancelled = true; };
  }, [employee, showToast]);

  if (!employee) return null;

  const handleSaveBankDetails = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        bankAccount: bankForm.accountNumber.trim(),
        panNumber: bankForm.panNumber.trim().toUpperCase(),
        uanNumber: bankForm.uanNumber.trim(),
        pfNumber: bankForm.pfNumber.trim(),
        bankDetails: {
          bankName: bankForm.bankName.trim(),
          accountHolderName: bankForm.accountHolderName.trim(),
          accountNumber: bankForm.accountNumber.trim(),
          ifscCode: bankForm.ifscCode.trim().toUpperCase(),
          branchName: bankForm.branchName.trim(),
          accountType: bankForm.accountType
        }
      };
      const res = await employeeAPI.update(emp._id || emp.id, payload);
      if (res.data?.success) {
        setEmp(res.data.employee || { ...emp, ...payload });
        setEditingBank(false);
        showToast('Bank & statutory details updated.', 'success');
        if (onUpdated) onUpdated();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update bank details.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddDocument = async (e) => {
    e.preventDefault();
    if (!docForm.name.trim()) return;
    setSaving(true);
    try {
      const newDoc = {
        id: `doc_${Date.now()}`,
        name: docForm.name.trim(),
        category: docForm.category,
        documentNumber: docForm.documentNumber.trim(),
        status: docForm.status,
        uploadedAt: new Date().toISOString().split('T')[0],
        uploadedBy: user?.name || 'HR'
      };
      const nextDocs = [...(Array.isArray(emp.documents) ? emp.documents : []), newDoc];
      const res = await employeeAPI.update(emp._id || emp.id, { documents: nextDocs });
      if (res.data?.success) {
        setEmp(res.data.employee || { ...emp, documents: nextDocs });
        setAddingDoc(false);
        setDocForm({ name: '', category: 'Identity', documentNumber: '', status: 'Verified' });
        showToast('Document added to employee profile.', 'success');
        if (onUpdated) onUpdated();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to add document.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveDocument = async (docIdx) => {
    setSaving(true);
    try {
      const nextDocs = (emp.documents || []).filter((_, idx) => idx !== docIdx);
      const res = await employeeAPI.update(emp._id || emp.id, { documents: nextDocs });
      if (res.data?.success) {
        setEmp(res.data.employee || { ...emp, documents: nextDocs });
        showToast('Document removed.', 'info');
        if (onUpdated) onUpdated();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to remove document.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const documents = Array.isArray(emp.documents) ? emp.documents : [];
  const emergency = emp.emergencyContact && typeof emp.emergencyContact === 'object' ? emp.emergencyContact : {};
  const leaveBalance = emp.leaveBalance && typeof emp.leaveBalance === 'object' ? emp.leaveBalance : {};
  const annualSalary = Number(emp.salary) || 0;
  const monthlySalary = annualSalary / 12;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Profile Header */}
        <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <Avatar src={emp.avatar} name={emp.name} size="lg" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-lg text-slate-900 dark:text-white truncate">{emp.name}</h3>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                    (emp.status || 'Active').toLowerCase() === 'active'
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                      : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                  }`}
                >
                  {emp.status || 'Active'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5 truncate">
                {emp.designation || 'Staff'} · {emp.department || 'General'} · {companyInfo.name}
              </p>
              <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                {emp.employeeCode || 'EMP-001'} · {emp.email}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close employee profile"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Section Tabs */}
        <div className="px-5 sm:px-6 pt-3 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto">
          {[
            { id: 'overview', label: 'All Details', icon: 'badge' },
            { id: 'documents', label: `Documents (${documents.length})`, icon: 'folder_copy' },
            { id: 'bank', label: 'Bank & Statutory', icon: 'account_balance' },
            { id: 'salary', label: 'Salary & Payroll', icon: 'payments' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-t-xl text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'border-blue-600 text-blue-600 bg-blue-50/50 dark:bg-blue-950/30'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 text-xs">
          {loading ? (
            <div className="py-12 text-center text-slate-400 flex flex-col items-center gap-2">
              <span className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
              <span>Loading complete employee record...</span>
            </div>
          ) : (
            <>
              {/* TAB 1: ALL DETAILS */}
              {activeTab === 'overview' && (
                <div className="flex flex-col gap-5">
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white mb-2.5">
                      Personal & Contact Information
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                      <div>
                        <span className="text-[10px] text-slate-400 block">Full Name</span>
                        <span className="font-semibold text-slate-900 dark:text-white">{emp.name || '—'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Work Email</span>
                        <span className="font-mono text-slate-800 dark:text-slate-200 break-all">{emp.email || '—'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Personal Email</span>
                        <span className="font-mono text-slate-800 dark:text-slate-200 break-all">{emp.personalEmail || 'Not provided'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Phone</span>
                        <span className="font-mono text-slate-800 dark:text-slate-200">{emp.phone || 'Not provided'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Date of Birth</span>
                        <span className="font-mono text-slate-800 dark:text-slate-200">{emp.dateOfBirth || 'Not provided'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Gender</span>
                        <span className="text-slate-800 dark:text-slate-200">{emp.gender || 'Not specified'}</span>
                      </div>
                      <div className="sm:col-span-2 lg:col-span-3">
                        <span className="text-[10px] text-slate-400 block">Residential Address</span>
                        <span className="text-slate-800 dark:text-slate-200">{emp.address || 'Not provided'}</span>
                      </div>
                      {(emergency.name || emergency.phone) && (
                        <div className="sm:col-span-2 lg:col-span-3 pt-2 border-t border-slate-200 dark:border-slate-700">
                          <span className="text-[10px] text-slate-400 block">Emergency Contact</span>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {emergency.name || '—'} {emergency.relation ? `(${emergency.relation})` : ''} · {emergency.phone || '—'}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white mb-2.5">
                      Organization & Employment Details
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                      <div>
                        <span className="text-[10px] text-slate-400 block">Organization</span>
                        <span className="font-semibold text-blue-600">{companyInfo.name}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Employee Code</span>
                        <span className="font-mono font-semibold text-slate-900 dark:text-white">{emp.employeeCode || '—'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Role</span>
                        <span className="font-semibold text-slate-900 dark:text-white">{emp.role || 'EMPLOYEE'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Department</span>
                        <span className="font-semibold text-slate-900 dark:text-white">{emp.department || 'General'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Designation</span>
                        <span className="font-semibold text-slate-900 dark:text-white">{emp.designation || 'Staff'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Reporting Manager</span>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {managerInfo ? `${managerInfo.name} (${managerInfo.designation})` : emp.manager || 'Top Level / Unassigned'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Employment Type</span>
                        <span className="text-slate-800 dark:text-slate-200">{emp.employmentType || 'Full-Time'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Work Location</span>
                        <span className="text-slate-800 dark:text-slate-200">{emp.workLocation || 'In-Office (HQ)'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Joining Date</span>
                        <span className="font-mono text-slate-800 dark:text-slate-200">{emp.joiningDate || '—'}</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white mb-2.5">Leave Balances</h4>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        { label: 'Annual', val: leaveBalance.annual ?? 18, color: 'text-blue-600' },
                        { label: 'Sick', val: leaveBalance.sick ?? 10, color: 'text-rose-600' },
                        { label: 'Casual', val: leaveBalance.casual ?? 6, color: 'text-amber-600' },
                        { label: 'Maternity / Parental', val: leaveBalance.maternity ?? 90, color: 'text-emerald-600' }
                      ].map((item) => (
                        <div key={item.label} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-center">
                          <span className="text-[10px] text-slate-400 block">{item.label}</span>
                          <span className={`text-lg font-extrabold ${item.color}`}>{item.val}d</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: DOCUMENTS */}
              {activeTab === 'documents' && (
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white">Collected Documents</h4>
                      <p className="text-[11px] text-slate-500">Identity, employment, payroll, and compliance records for {emp.name}.</p>
                    </div>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => setAddingDoc((prev) => !prev)}
                        className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                      >
                        {addingDoc ? 'Cancel' : '+ Add Document'}
                      </button>
                    )}
                  </div>

                  {addingDoc && (
                    <form
                      onSubmit={handleAddDocument}
                      className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
                    >
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Document Name *</label>
                        <input
                          type="text"
                          required
                          value={docForm.name}
                          onChange={(e) => setDocForm({ ...docForm, name: e.target.value })}
                          placeholder="e.g. Aadhaar Card"
                          className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Category</label>
                        <select
                          value={docForm.category}
                          onChange={(e) => setDocForm({ ...docForm, category: e.target.value })}
                          className="w-full h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                        >
                          <option value="Identity">Identity</option>
                          <option value="Employment">Employment</option>
                          <option value="Payroll">Payroll</option>
                          <option value="Education">Education</option>
                          <option value="Compliance">Compliance</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Reference / ID No.</label>
                        <input
                          type="text"
                          value={docForm.documentNumber}
                          onChange={(e) => setDocForm({ ...docForm, documentNumber: e.target.value })}
                          placeholder="Optional"
                          className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={saving}
                        className="h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
                      >
                        {saving ? 'Saving...' : 'Save'}
                      </button>
                    </form>
                  )}

                  {documents.length === 0 ? (
                    <div className="p-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-slate-400">
                      No documents uploaded or collected for {emp.name} yet.
                    </div>
                  ) : (
                    <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-[11px] font-semibold text-slate-400">
                            <th className="py-2.5 px-4">Document</th>
                            <th className="py-2.5 px-4">Category</th>
                            <th className="py-2.5 px-4">Ref / File</th>
                            <th className="py-2.5 px-4">Status</th>
                            {canManage && <th className="py-2.5 px-4 text-right">Action</th>}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {documents.map((doc, idx) => {
                            const docObj = typeof doc === 'string' ? { name: doc } : doc;
                            return (
                              <tr key={docObj.id || `${docObj.name}-${idx}`}>
                                <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">{docObj.name || 'Document'}</td>
                                <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{docObj.category || 'General'}</td>
                                <td className="py-3 px-4 font-mono text-slate-500">
                                  {docObj.url ? (
                                    <a href={resolveAssetUrl(docObj.url)} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">
                                      View File
                                    </a>
                                  ) : (
                                    docObj.documentNumber || docObj.uploadedAt || 'Collected'
                                  )}
                                </td>
                                <td className="py-3 px-4">
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                                    {docObj.status || 'Verified'}
                                  </span>
                                </td>
                                {canManage && (
                                  <td className="py-3 px-4 text-right">
                                    <button
                                      type="button"
                                      disabled={saving}
                                      onClick={() => handleRemoveDocument(idx)}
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
                  )}
                </div>
              )}

              {/* TAB 3: BANK & STATUTORY DETAILS */}
              {activeTab === 'bank' && (
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white">Bank & Statutory Details</h4>
                      <p className="text-[11px] text-slate-500">Payroll disbursement account and tax identifiers.</p>
                    </div>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => setEditingBank((prev) => !prev)}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800"
                      >
                        {editingBank ? 'Cancel Edit' : 'Edit Bank Details'}
                      </button>
                    )}
                  </div>

                  {editingBank ? (
                    <form onSubmit={handleSaveBankDetails} className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Bank Name</label>
                        <input
                          type="text"
                          value={bankForm.bankName}
                          onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })}
                          placeholder="e.g. HDFC Bank"
                          className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Account Holder Name</label>
                        <input
                          type="text"
                          value={bankForm.accountHolderName}
                          onChange={(e) => setBankForm({ ...bankForm, accountHolderName: e.target.value })}
                          className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Account Number</label>
                        <input
                          type="text"
                          value={bankForm.accountNumber}
                          onChange={(e) => setBankForm({ ...bankForm, accountNumber: e.target.value })}
                          className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">IFSC / Routing Code</label>
                        <input
                          type="text"
                          value={bankForm.ifscCode}
                          onChange={(e) => setBankForm({ ...bankForm, ifscCode: e.target.value })}
                          placeholder="e.g. HDFC0001234"
                          className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono uppercase"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Branch Name</label>
                        <input
                          type="text"
                          value={bankForm.branchName}
                          onChange={(e) => setBankForm({ ...bankForm, branchName: e.target.value })}
                          className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">PAN / Tax ID</label>
                        <input
                          type="text"
                          value={bankForm.panNumber}
                          onChange={(e) => setBankForm({ ...bankForm, panNumber: e.target.value })}
                          placeholder="ABCDE1234F"
                          className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono uppercase"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">UAN Number</label>
                        <input
                          type="text"
                          value={bankForm.uanNumber}
                          onChange={(e) => setBankForm({ ...bankForm, uanNumber: e.target.value })}
                          className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">PF Number</label>
                        <input
                          type="text"
                          value={bankForm.pfNumber}
                          onChange={(e) => setBankForm({ ...bankForm, pfNumber: e.target.value })}
                          className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono"
                        />
                      </div>
                      <div className="sm:col-span-2 flex justify-end pt-2">
                        <button
                          type="submit"
                          disabled={saving}
                          className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
                        >
                          {saving ? 'Saving...' : 'Save Bank Details'}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                      <div>
                        <span className="text-[10px] text-slate-400 block">Bank Name</span>
                        <span className="font-semibold text-slate-900 dark:text-white">{bankForm.bankName || 'Not provided'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Account Holder</span>
                        <span className="font-semibold text-slate-900 dark:text-white">{bankForm.accountHolderName || emp.name}</span>
                      </div>
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] text-slate-400">Account Number</span>
                          {bankForm.accountNumber && (
                            <button
                              type="button"
                              onClick={() => setShowAccountNumber((p) => !p)}
                              className="text-[10px] font-semibold text-blue-600 hover:underline"
                            >
                              {showAccountNumber ? 'Hide' : 'Show'}
                            </button>
                          )}
                        </div>
                        <span className="font-mono font-semibold text-slate-900 dark:text-white">
                          {showAccountNumber ? bankForm.accountNumber : maskAccountNumber(bankForm.accountNumber)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">IFSC / Routing Code</span>
                        <span className="font-mono text-slate-800 dark:text-slate-200">{bankForm.ifscCode || 'Not provided'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Branch</span>
                        <span className="text-slate-800 dark:text-slate-200">{bankForm.branchName || 'Not provided'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Account Type</span>
                        <span className="text-slate-800 dark:text-slate-200">{bankForm.accountType || 'Savings'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">PAN / Tax ID</span>
                        <span className="font-mono font-semibold text-slate-900 dark:text-white">{bankForm.panNumber || 'Not provided'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">UAN Number</span>
                        <span className="font-mono text-slate-800 dark:text-slate-200">{bankForm.uanNumber || 'Not provided'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">PF Number</span>
                        <span className="font-mono text-slate-800 dark:text-slate-200">{bankForm.pfNumber || 'Not provided'}</span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 4: SALARY & PAYROLL */}
              {activeTab === 'salary' && (
                <div className="flex flex-col gap-5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800">
                      <span className="text-[11px] text-blue-600 dark:text-blue-300 font-semibold">Annual CTC / Salary</span>
                      <p className="text-xl font-extrabold text-slate-900 dark:text-white mt-1 font-mono">
                        {formatCurrency(annualSalary)}
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                      <span className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">Estimated Monthly Gross</span>
                      <p className="text-xl font-extrabold text-slate-900 dark:text-white mt-1 font-mono">
                        {formatCurrency(monthlySalary)}
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                      <span className="text-[11px] text-slate-500 font-semibold">Recorded Payslips</span>
                      <p className="text-xl font-extrabold text-slate-900 dark:text-white mt-1">
                        {payrolls.length}
                      </p>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white mb-2.5">
                      Salary & Payroll History
                    </h4>
                    {payrolls.length === 0 ? (
                      <div className="p-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-slate-400">
                        No payroll statements generated for {emp.name} yet.
                      </div>
                    ) : (
                      <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead>
                              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-[11px] font-semibold text-slate-400">
                                <th className="py-2.5 px-4">Period</th>
                                <th className="py-2.5 px-4">Basic</th>
                                <th className="py-2.5 px-4">Allowances</th>
                                <th className="py-2.5 px-4">Deductions</th>
                                <th className="py-2.5 px-4">Net Salary</th>
                                <th className="py-2.5 px-4">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                              {payrolls.map((p) => (
                                <tr key={p._id}>
                                  <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white">
                                    {p.month} {p.year}
                                  </td>
                                  <td className="py-2.5 px-4 font-mono">{formatCurrency(p.basicSalary)}</td>
                                  <td className="py-2.5 px-4 font-mono text-emerald-600">{formatCurrency(p.allowances)}</td>
                                  <td className="py-2.5 px-4 font-mono text-rose-600">{formatCurrency(p.deductions)}</td>
                                  <td className="py-2.5 px-4 font-mono font-bold text-slate-900 dark:text-white">
                                    {formatCurrency(p.netSalary)}
                                  </td>
                                  <td className="py-2.5 px-4">
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                        p.status === 'Paid'
                                          ? 'bg-emerald-50 text-emerald-700'
                                          : 'bg-amber-50 text-amber-700'
                                      }`}
                                    >
                                      {p.status || 'Draft'}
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
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            {onResendInvitation && (
              <button
                type="button"
                onClick={() => onResendInvitation(emp)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-600 text-blue-600 dark:text-blue-400 text-xs font-semibold hover:bg-blue-50 dark:hover:bg-blue-950/30 transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]">forward_to_inbox</span>
                <span>Resend Invitation</span>
              </button>
            )}
            {canManage && onEditEmployee && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditEmployee(emp);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]">edit</span>
                <span>Edit Profile</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default EmployeeDetailModal;
