import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import { offboardingAPI, employeeAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const ExitOffboardingPage = () => {
  const { user, showToast } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('exits'); // 'exits' | 'assets'
  const [exits, setExits] = useState([]);
  const [assets, setAssets] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showExitModal, setShowExitModal] = useState(false);
  const [exitForm, setExitForm] = useState({ userId: '', noticePeriodDays: 30, reason: '' });

  const [showAssetModal, setShowAssetModal] = useState(false);
  const [assetForm, setAssetForm] = useState({ assetTag: '', name: '', category: 'Laptop', serialNumber: '', assignedToUserId: '' });

  const isHROrAdmin = useMemo(() => {
    const role = (user?.role || '').toUpperCase();
    return role === 'SUPER_ADMIN' || role === 'ADMIN' || role.includes('HR');
  }, [user]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [exRes, asRes, emRes] = await Promise.all([
        offboardingAPI.getExits().catch(() => ({ data: { exits: [] } })),
        offboardingAPI.getAssets().catch(() => ({ data: { assets: [] } })),
        isHROrAdmin ? employeeAPI.getAll().catch(() => ({ data: { employees: [] } })) : Promise.resolve({ data: { employees: [] } })
      ]);
      if (exRes.data?.success) setExits(exRes.data.exits || []);
      if (asRes.data?.success) setAssets(asRes.data.assets || []);
      if (emRes.data?.success) setEmployees(emRes.data.employees || []);
    } finally {
      setLoading(false);
    }
  }, [isHROrAdmin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleInitiateExit = async (e) => {
    e.preventDefault();
    try {
      const res = await offboardingAPI.initiateExit(exitForm);
      if (res.data?.success) {
        showToast('Exit / offboarding initiated.', 'success');
        setShowExitModal(false);
        setExitForm({ userId: '', noticePeriodDays: 30, reason: '' });
        await loadData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to initiate exit.', 'error');
    }
  };

  const handleToggleClearance = async (exitReq, deptKey) => {
    const nextClearances = {
      ...(exitReq.clearances || {}),
      [deptKey]: !exitReq.clearances?.[deptKey]
    };
    try {
      const res = await offboardingAPI.updateClearance(exitReq._id, { clearances: nextClearances });
      if (res.data?.success) {
        showToast('Clearance status updated.', 'success');
        await loadData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Update failed.', 'error');
    }
  };

  const handleCreateAsset = async (e) => {
    e.preventDefault();
    try {
      const res = await offboardingAPI.createAsset(assetForm);
      if (res.data?.success) {
        showToast('Asset registered.', 'success');
        setShowAssetModal(false);
        setAssetForm({ assetTag: '', name: '', category: 'Laptop', serialNumber: '', assignedToUserId: '' });
        await loadData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to register asset.', 'error');
    }
  };

  const handleReturnAsset = async (assetId) => {
    try {
      const res = await offboardingAPI.returnAsset(assetId, { condition: 'Good' });
      if (res.data?.success) {
        showToast('Asset marked as returned.', 'success');
        await loadData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to return asset.', 'error');
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 font-sans">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar breadcrumb="HR Portal / Exit & Asset Clearance" onToggleMobileMenu={() => setMobileOpen((p) => !p)} />
        <main className="p-4 sm:p-6 lg:p-8 flex flex-col gap-6 max-w-7xl w-full mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Exit / Offboarding & Assets</h1>
              <p className="text-xs text-slate-500 mt-0.5">Manage resignations, IT/Admin/Finance/HR clearances, F&F settlement, and company asset return.</p>
            </div>
            <div className="flex gap-2">
              {isHROrAdmin && (
                <button type="button" onClick={() => setShowAssetModal(true)} className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold">
                  + Add Asset
                </button>
              )}
              <button type="button" onClick={() => setShowExitModal(true)} className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">
                + Initiate Exit
              </button>
            </div>
          </div>

          <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
            <button type="button" onClick={() => setActiveTab('exits')} className={`px-4 py-2 rounded-xl text-xs font-semibold ${activeTab === 'exits' ? 'bg-blue-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'}`}>
              Exit & Clearances ({exits.length})
            </button>
            <button type="button" onClick={() => setActiveTab('assets')} className={`px-4 py-2 rounded-xl text-xs font-semibold ${activeTab === 'assets' ? 'bg-blue-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'}`}>
              Company Assets ({assets.length})
            </button>
          </div>

          {activeTab === 'exits' ? (
            <div className="flex flex-col gap-4">
              {loading ? (
                <div className="p-10 text-center text-xs text-slate-400">Loading exit records...</div>
              ) : exits.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-xs text-slate-400">
                  No active exit or offboarding records.
                </div>
              ) : (
                exits.map((ex) => (
                  <div key={ex._id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col gap-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-sm text-slate-900 dark:text-white">{ex.employeeName} ({ex.employeeCode || 'EMP'})</h3>
                        <p className="text-slate-500">{ex.designation} · {ex.department} · Resigned: {ex.resignationDate} · LWD: <strong className="font-mono">{ex.lastWorkingDay}</strong></p>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${ex.status === 'Completed' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{ex.status}</span>
                    </div>

                    <p className="text-slate-600 dark:text-slate-300">Reason: {ex.reason}</p>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      {[
                        { key: 'it', label: 'IT Clearance' },
                        { key: 'admin', label: 'Admin & Assets' },
                        { key: 'finance', label: 'Finance / F&F' },
                        { key: 'hr', label: 'HR & Relieving' }
                      ].map((c) => {
                        const cleared = Boolean(ex.clearances?.[c.key]);
                        return (
                          <button
                            key={c.key}
                            type="button"
                            disabled={!isHROrAdmin}
                            onClick={() => handleToggleClearance(ex, c.key)}
                            className={`p-2.5 rounded-xl border text-left font-semibold transition-colors ${
                              cleared
                                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 text-emerald-700 dark:text-emerald-300'
                                : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'
                            }`}
                          >
                            {cleared ? '✓ ' : '○ '}{c.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
              {assets.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-400">No company assets tracked yet.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 text-[11px] font-semibold text-slate-400">
                        <th className="py-3 px-4">Asset Tag</th>
                        <th className="py-3 px-4">Item & Category</th>
                        <th className="py-3 px-4">Assigned To</th>
                        <th className="py-3 px-4">Status</th>
                        {isHROrAdmin && <th className="py-3 px-4 text-right">Action</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {assets.map((a) => (
                        <tr key={a._id}>
                          <td className="py-3 px-4 font-mono font-bold text-blue-600">{a.assetTag}</td>
                          <td className="py-3 px-4">
                            <span className="font-bold text-slate-900 dark:text-white block">{a.name}</span>
                            <span className="text-[11px] text-slate-400">{a.category}{a.serialNumber ? ` · SN: ${a.serialNumber}` : ''}</span>
                          </td>
                          <td className="py-3 px-4">{a.assignedToName || <span className="text-slate-400">Unassigned</span>}</td>
                          <td className="py-3 px-4">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${a.status === 'Assigned' ? 'bg-blue-50 text-blue-700' : 'bg-emerald-50 text-emerald-700'}`}>{a.status}</span>
                          </td>
                          {isHROrAdmin && (
                            <td className="py-3 px-4 text-right">
                              {a.status === 'Assigned' && (
                                <button type="button" onClick={() => handleReturnAsset(a._id)} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold">
                                  Mark Returned
                                </button>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {showExitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xl text-xs">
            <h3 className="font-bold text-base text-slate-900 dark:text-white mb-4">Initiate Exit / Resignation</h3>
            <form onSubmit={handleInitiateExit} className="flex flex-col gap-3.5">
              {isHROrAdmin && employees.length > 0 && (
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Employee
                  </label>
                  <select value={exitForm.userId} onChange={(e) => setExitForm({ ...exitForm, userId: e.target.value })} className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                    <option value="">Myself ({user?.name})</option>
                    {employees.map((emp) => <option key={emp._id} value={emp._id}>{emp.name} ({emp.department})</option>)}
                  </select>
                </div>
              )}

              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Notice Period (in days)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    max={180}
                    placeholder="e.g. 30"
                    value={exitForm.noticePeriodDays}
                    onChange={(e) => setExitForm({ ...exitForm, noticePeriodDays: e.target.value })}
                    className="w-full h-9 pl-3 pr-14 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                  <span className="absolute right-8 top-1/2 -translate-y-1/2 text-[11px] text-slate-400 pointer-events-none">
                    days
                  </span>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Estimated Last Working Day:{' '}
                  <strong className="font-mono text-slate-700 dark:text-slate-200">
                    {new Date(Date.now() + (Math.max(0, Number(exitForm.noticePeriodDays) || 0) * 86400000)).toISOString().split('T')[0]}
                  </strong>
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Reason for Exit / Resignation
                </label>
                <textarea rows={3} required placeholder="Reason for exit / resignation..." value={exitForm.reason} onChange={(e) => setExitForm({ ...exitForm, reason: e.target.value })} className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowExitModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-rose-600 text-white font-semibold">Initiate Exit</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAssetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xl text-xs">
            <h3 className="font-bold text-base text-slate-900 dark:text-white mb-4">Register Company Asset</h3>
            <form onSubmit={handleCreateAsset} className="flex flex-col gap-3">
              <input type="text" required placeholder="Asset Tag (e.g. LAP-042)" value={assetForm.assetTag} onChange={(e) => setAssetForm({ ...assetForm, assetTag: e.target.value })} className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800" />
              <input type="text" required placeholder="Asset Name (e.g. MacBook Pro 14)" value={assetForm.name} onChange={(e) => setAssetForm({ ...assetForm, name: e.target.value })} className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800" />
              <select value={assetForm.category} onChange={(e) => setAssetForm({ ...assetForm, category: e.target.value })} className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                {['Laptop', 'Mobile', 'Monitor', 'ID Card', 'Access Badge', 'Accessories', 'Other'].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select value={assetForm.assignedToUserId} onChange={(e) => setAssetForm({ ...assetForm, assignedToUserId: e.target.value })} className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                <option value="">Unassigned (In Stock)</option>
                {employees.map((emp) => <option key={emp._id} value={emp._id}>{emp.name} ({emp.department})</option>)}
              </select>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAssetModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">Add Asset</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExitOffboardingPage;
