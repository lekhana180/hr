import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import { expenseAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const CATEGORIES = ['Travel', 'Meals', 'Lodging', 'Equipment', 'Internet / WFH', 'Medical', 'Other'];

const ExpensesPage = () => {
  const { user, showToast } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [expenses, setExpenses] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category: 'Travel',
    amount: '',
    expenseDate: new Date().toISOString().split('T')[0],
    description: '',
    receiptUrl: ''
  });

  const canReview = useMemo(() => {
    const role = (user?.role || '').toUpperCase();
    return role === 'SUPER_ADMIN' || role === 'ADMIN' || role.includes('HR') || role.includes('MANAGER');
  }, [user]);

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await expenseAPI.getAll(statusFilter !== 'All' ? { status: statusFilter } : undefined);
      if (res.data?.success) setExpenses(res.data.expenses || []);
    } catch {
      showToast('Failed to load expense claims.', 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, showToast]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await expenseAPI.create(form);
      if (res.data?.success) {
        showToast('Expense claim submitted for approval.', 'success');
        setShowModal(false);
        setForm({ title: '', category: 'Travel', amount: '', expenseDate: new Date().toISOString().split('T')[0], description: '', receiptUrl: '' });
        await loadExpenses();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to submit claim.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReview = async (id, status) => {
    setSubmitting(true);
    try {
      const res = await expenseAPI.review(id, { status });
      if (res.data?.success) {
        showToast(`Expense marked as ${status}.`, 'success');
        await loadExpenses();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Action failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const totalPending = expenses.filter((e) => e.status === 'Pending').reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const totalApproved = expenses.filter((e) => e.status === 'Approved' || e.status === 'Reimbursed').reduce((s, e) => s + (Number(e.amount) || 0), 0);

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 font-sans">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar breadcrumb="HR Portal / Expenses & Reimbursements" onToggleMobileMenu={() => setMobileOpen((p) => !p)} />
        <main className="p-4 sm:p-6 lg:p-8 flex flex-col gap-6 max-w-7xl w-full mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Expenses & Reimbursements</h1>
              <p className="text-xs text-slate-500 mt-0.5">Submit travel, meal, and WFH claims with Manager/HR approval and payout tracking.</p>
            </div>
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm self-start sm:self-auto"
            >
              + Submit Expense Claim
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
              <span className="text-xs text-slate-500">Total Claims</span>
              <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{expenses.length}</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
              <span className="text-xs text-slate-500">Pending Approval</span>
              <p className="text-2xl font-bold text-amber-500 mt-1 font-mono">₹{totalPending.toLocaleString()}</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
              <span className="text-xs text-slate-500">Approved / Reimbursed</span>
              <p className="text-2xl font-bold text-emerald-600 mt-1 font-mono">₹{totalApproved.toLocaleString()}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {['All', 'Pending', 'Approved', 'Reimbursed', 'Rejected'].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold ${
                  statusFilter === s ? 'bg-blue-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
            {loading ? (
              <div className="p-10 text-center text-xs text-slate-400">Loading expense claims...</div>
            ) : expenses.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-400">No expense claims found.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 text-[11px] font-semibold text-slate-400">
                      <th className="py-3 px-4">Employee</th>
                      <th className="py-3 px-4">Title & Category</th>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Amount</th>
                      <th className="py-3 px-4">Status</th>
                      {canReview && <th className="py-3 px-4 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {expenses.map((exp) => (
                      <tr key={exp._id}>
                        <td className="py-3 px-4">
                          <span className="font-bold text-slate-900 dark:text-white block">{exp.employeeName}</span>
                          <span className="text-[11px] text-slate-400">{exp.department}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-semibold text-slate-800 dark:text-slate-200 block">{exp.title}</span>
                          <span className="text-[11px] text-slate-400">{exp.category}{exp.description ? ` · ${exp.description}` : ''}</span>
                        </td>
                        <td className="py-3 px-4 font-mono">{exp.expenseDate}</td>
                        <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white">₹{Number(exp.amount).toLocaleString()}</td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            exp.status === 'Reimbursed' ? 'bg-blue-50 text-blue-700' :
                            exp.status === 'Approved' ? 'bg-emerald-50 text-emerald-700' :
                            exp.status === 'Rejected' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'
                          }`}>{exp.status}</span>
                        </td>
                        {canReview && (
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex gap-1.5">
                              {exp.status === 'Pending' && (
                                <>
                                  <button type="button" disabled={submitting} onClick={() => handleReview(exp._id, 'Approved')} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold">Approve</button>
                                  <button type="button" disabled={submitting} onClick={() => handleReview(exp._id, 'Rejected')} className="px-2.5 py-1 rounded-lg border border-rose-300 text-rose-600 text-[11px] font-semibold">Reject</button>
                                </>
                              )}
                              {exp.status === 'Approved' && (
                                <button type="button" disabled={submitting} onClick={() => handleReview(exp._id, 'Reimbursed')} className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-[11px] font-semibold">Mark Reimbursed</button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </main>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xl text-xs">
            <h3 className="font-bold text-base text-slate-900 dark:text-white mb-4">Submit Expense Claim</h3>
            <form onSubmit={handleSubmit} className="flex flex-col gap-3">
              <input type="text" required placeholder="Expense title (e.g. Client Visit Cab)" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
              <div className="grid grid-cols-2 gap-3">
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <input type="number" required min={1} placeholder="Amount (₹)" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
              </div>
              <input type="date" required value={form.expenseDate} onChange={(e) => setForm({ ...form, expenseDate: e.target.value })} className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
              <textarea rows={3} placeholder="Details / receipt reference" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700">Cancel</button>
                <button type="submit" disabled={submitting} className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">{submitting ? 'Submitting...' : 'Submit Claim'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExpensesPage;
