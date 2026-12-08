import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import { performanceAPI, employeeAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const PerformancePage = () => {
  const { user, showToast } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [goals, setGoals] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [reviewGoal, setReviewGoal] = useState(null);
  const [goalForm, setGoalForm] = useState({ userId: '', title: '', kpiMetric: '', weightage: 25, cycle: 'FY 2026-27 Q3', description: '' });
  const [reviewForm, setReviewForm] = useState({ progress: 50, selfRating: 4, selfReview: '', managerRating: 4, managerFeedback: '' });

  const isReviewer = useMemo(() => {
    const role = (user?.role || '').toUpperCase();
    return role === 'SUPER_ADMIN' || role === 'ADMIN' || role.includes('HR') || role.includes('MANAGER');
  }, [user]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [gRes, eRes] = await Promise.all([
        performanceAPI.getAll().catch(() => ({ data: { goals: [] } })),
        isReviewer ? employeeAPI.getAll().catch(() => ({ data: { employees: [] } })) : Promise.resolve({ data: { employees: [] } })
      ]);
      if (gRes.data?.success) setGoals(gRes.data.goals || []);
      if (eRes.data?.success) setEmployees(eRes.data.employees || []);
    } finally {
      setLoading(false);
    }
  }, [isReviewer]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateGoal = async (e) => {
    e.preventDefault();
    try {
      const res = await performanceAPI.create(goalForm);
      if (res.data?.success) {
        showToast('OKR / Goal added.', 'success');
        setShowGoalModal(false);
        setGoalForm({ userId: '', title: '', kpiMetric: '', weightage: 25, cycle: 'FY 2026-27 Q3', description: '' });
        await loadData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to create goal.', 'error');
    }
  };

  const openReviewModal = (g) => {
    setReviewGoal(g);
    setReviewForm({
      progress: g.progress ?? 0,
      selfRating: g.selfRating || 4,
      selfReview: g.selfReview || '',
      managerRating: g.managerRating || 4,
      managerFeedback: g.managerFeedback || ''
    });
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!reviewGoal) return;
    try {
      const payload = { progress: Number(reviewForm.progress) };
      const isOwner = String(reviewGoal.userId) === String(user?._id);
      if (isOwner) {
        payload.selfRating = Number(reviewForm.selfRating);
        payload.selfReview = reviewForm.selfReview;
      }
      if (isReviewer && (!isOwner || (user?.role || '').toUpperCase().includes('ADMIN'))) {
        payload.managerRating = Number(reviewForm.managerRating);
        payload.managerFeedback = reviewForm.managerFeedback;
      }
      const res = await performanceAPI.update(reviewGoal._id, payload);
      if (res.data?.success) {
        showToast('Appraisal updated.', 'success');
        setReviewGoal(null);
        await loadData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save appraisal.', 'error');
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 font-sans">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar breadcrumb="HR Portal / Performance & Appraisals" onToggleMobileMenu={() => setMobileOpen((p) => !p)} />
        <main className="p-4 sm:p-6 lg:p-8 flex flex-col gap-6 max-w-7xl w-full mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Performance & OKRs</h1>
              <p className="text-xs text-slate-500 mt-0.5">Track goals, KRAs, self-appraisals, and manager feedback across review cycles.</p>
            </div>
            <button type="button" onClick={() => setShowGoalModal(true)} className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold self-start sm:self-auto">
              + Add Goal / OKR
            </button>
          </div>

          {loading ? (
            <div className="p-10 text-center text-xs text-slate-400">Loading performance goals...</div>
          ) : goals.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-xs text-slate-400">
              No performance goals set for this cycle yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {goals.map((g) => (
                <div key={g._id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-semibold text-blue-600">{g.cycle} · {g.employeeName}</span>
                      <h3 className="font-bold text-sm text-slate-900 dark:text-white mt-0.5">{g.title}</h3>
                      {g.kpiMetric && <p className="text-[11px] text-slate-500 mt-0.5">KPI: {g.kpiMetric} (Weight: {g.weightage}%)</p>}
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700">{g.status}</span>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-slate-500">Progress</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">{g.progress || 0}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full bg-blue-600 rounded-full" style={{ width: `${g.progress || 0}%` }} />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                    <div>
                      <span className="text-slate-400 block">Self Rating</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">{g.selfRating ? `${g.selfRating} / 5` : 'Pending'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Manager Rating</span>
                      <span className="font-bold text-blue-600">{g.managerRating ? `${g.managerRating} / 5` : 'Pending'}</span>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button type="button" onClick={() => openReviewModal(g)} className="px-3 py-1.5 rounded-lg border border-blue-200 text-blue-600 text-xs font-semibold hover:bg-blue-50">
                      Update / Review
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>

      {showGoalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xl text-xs">
            <h3 className="font-bold text-base text-slate-900 dark:text-white mb-4">Add Performance Goal / OKR</h3>
            <form onSubmit={handleCreateGoal} className="flex flex-col gap-3">
              {isReviewer && employees.length > 0 && (
                <select value={goalForm.userId} onChange={(e) => setGoalForm({ ...goalForm, userId: e.target.value })} className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                  <option value="">Assign to Me ({user?.name})</option>
                  {employees.map((emp) => <option key={emp._id} value={emp._id}>{emp.name} ({emp.department})</option>)}
                </select>
              )}
              <input type="text" required placeholder="Goal Title (e.g. Reduce API latency by 30%)" value={goalForm.title} onChange={(e) => setGoalForm({ ...goalForm, title: e.target.value })} className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
              <div className="grid grid-cols-2 gap-3">
                <input type="text" placeholder="KPI Metric" value={goalForm.kpiMetric} onChange={(e) => setGoalForm({ ...goalForm, kpiMetric: e.target.value })} className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
                <input type="number" min={5} max={100} placeholder="Weight %" value={goalForm.weightage} onChange={(e) => setGoalForm({ ...goalForm, weightage: e.target.value })} className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowGoalModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">Save Goal</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {reviewGoal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xl text-xs">
            <h3 className="font-bold text-base text-slate-900 dark:text-white mb-3">Update Progress & Appraisal</h3>
            <p className="text-slate-500 mb-4">{reviewGoal.title}</p>
            <form onSubmit={handleSubmitReview} className="flex flex-col gap-3">
              <div>
                <label className="block font-semibold mb-1">Progress ({reviewForm.progress}%)</label>
                <input type="range" min={0} max={100} value={reviewForm.progress} onChange={(e) => setReviewForm({ ...reviewForm, progress: e.target.value })} className="w-full" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Self Rating (1–5)</label>
                  <input type="number" min={1} max={5} step="0.5" value={reviewForm.selfRating} onChange={(e) => setReviewForm({ ...reviewForm, selfRating: e.target.value })} className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800" />
                </div>
                {isReviewer && (
                  <div>
                    <label className="block font-semibold mb-1">Manager Rating (1–5)</label>
                    <input type="number" min={1} max={5} step="0.5" value={reviewForm.managerRating} onChange={(e) => setReviewForm({ ...reviewForm, managerRating: e.target.value })} className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800" />
                  </div>
                )}
              </div>
              <textarea rows={2} placeholder="Self appraisal notes..." value={reviewForm.selfReview} onChange={(e) => setReviewForm({ ...reviewForm, selfReview: e.target.value })} className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800" />
              {isReviewer && (
                <textarea rows={2} placeholder="Manager feedback..." value={reviewForm.managerFeedback} onChange={(e) => setReviewForm({ ...reviewForm, managerFeedback: e.target.value })} className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800" />
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setReviewGoal(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">Save Review</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default PerformancePage;
