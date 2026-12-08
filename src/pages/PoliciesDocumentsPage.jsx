import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import { policyAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const POLICY_CATEGORIES = ['HR Policy', 'Leave & Attendance', 'Code of Conduct', 'IT & Security', 'Payroll & Benefits', 'POSH / Compliance'];

const PoliciesDocumentsPage = () => {
  const { user, showToast } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ title: '', category: 'HR Policy', version: '1.0', mandatory: true, content: '' });

  const isHROrAdmin = useMemo(() => {
    const role = (user?.role || '').toUpperCase();
    return role === 'SUPER_ADMIN' || role === 'ADMIN' || role.includes('HR');
  }, [user]);

  const loadPolicies = useCallback(async () => {
    setLoading(true);
    try {
      const res = await policyAPI.getAll();
      if (res.data?.success) setPolicies(res.data.policies || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPolicies();
  }, [loadPolicies]);

  const handlePublish = async (e) => {
    e.preventDefault();
    try {
      const res = await policyAPI.create(form);
      if (res.data?.success) {
        showToast('Policy published.', 'success');
        setShowModal(false);
        setForm({ title: '', category: 'HR Policy', version: '1.0', mandatory: true, content: '' });
        await loadPolicies();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to publish policy.', 'error');
    }
  };

  const handleAcknowledge = async (id) => {
    try {
      const res = await policyAPI.acknowledge(id);
      if (res.data?.success) {
        showToast('Policy acknowledged.', 'success');
        await loadPolicies();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to acknowledge.', 'error');
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 font-sans">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar breadcrumb="HR Portal / Policies & Documents" onToggleMobileMenu={() => setMobileOpen((p) => !p)} />
        <main className="p-4 sm:p-6 lg:p-8 flex flex-col gap-6 max-w-7xl w-full mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Policies & Compliance Documents</h1>
              <p className="text-xs text-slate-500 mt-0.5">Centralized handbook, compliance policies, version control, and employee acknowledgments.</p>
            </div>
            {isHROrAdmin && (
              <button type="button" onClick={() => setShowModal(true)} className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold self-start sm:self-auto">
                + Publish Policy
              </button>
            )}
          </div>

          {loading ? (
            <div className="p-10 text-center text-xs text-slate-400">Loading policies...</div>
          ) : policies.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-xs text-slate-400">
              No company policies published yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {policies.map((p) => (
                <div key={p._id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700">{p.category}</span>
                      <span className="text-[11px] font-mono text-slate-400">v{p.version} · {p.effectiveDate}</span>
                    </div>
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white mt-2">{p.title}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 whitespace-pre-line">{p.content}</p>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <span className="text-[11px] text-slate-400">{p.acknowledgedCount || 0} employee(s) acknowledged</span>
                    {p.isAcknowledgedByMe ? (
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-semibold">Acknowledged</span>
                    ) : (
                      <button type="button" onClick={() => handleAcknowledge(p._id)} className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold">
                        Acknowledge Policy
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xl text-xs">
            <h3 className="font-bold text-base text-slate-900 dark:text-white mb-4">Publish Company Policy</h3>
            <form onSubmit={handlePublish} className="flex flex-col gap-3">
              <input type="text" required placeholder="Policy Title (e.g. Work From Home Policy)" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
              <div className="grid grid-cols-2 gap-3">
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                  {POLICY_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <input type="text" placeholder="Version (1.0)" value={form.version} onChange={(e) => setForm({ ...form, version: e.target.value })} className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
              </div>
              <textarea rows={5} required placeholder="Policy summary / guidelines..." value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">Publish</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default PoliciesDocumentsPage;
