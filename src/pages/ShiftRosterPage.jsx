import React, { useState, useEffect, useCallback } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import { shiftAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const ShiftRosterPage = () => {
  const { showToast } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [shifts, setShifts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name: '', startTime: '09:00', endTime: '18:00', gracePeriodMinutes: 15 });

  const loadShifts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await shiftAPI.getAll();
      if (res.data?.success) setShifts(res.data.shifts || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadShifts();
  }, [loadShifts]);

  const handleCreateShift = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    try {
      const res = await shiftAPI.create(form);
      if (res.data?.success) {
        showToast(`Shift "${form.name.trim()}" created.`, 'success');
        setForm({ name: '', startTime: '09:00', endTime: '18:00', gracePeriodMinutes: 15 });
        await loadShifts();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to create shift.', 'error');
    }
  };

  const handleToggle = async (id) => {
    try {
      await shiftAPI.toggleStatus(id);
      await loadShifts();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to toggle shift.', 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      await shiftAPI.delete(id);
      showToast('Shift removed.', 'info');
      await loadShifts();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to delete shift.', 'error');
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 font-sans">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar breadcrumb="HR Portal / Shift & Roster Management" onToggleMobileMenu={() => setMobileOpen((p) => !p)} />
        <main className="p-4 sm:p-6 lg:p-8 flex flex-col gap-6 max-w-7xl w-full mx-auto">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Shift & Roster Management</h1>
            <p className="text-xs text-slate-500 mt-0.5">Define morning, general, flexible, and night shifts with grace periods.</p>
          </div>

          <form onSubmit={handleCreateShift} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm grid grid-cols-1 sm:grid-cols-5 gap-3 items-end text-xs">
            <div>
              <label className="block font-semibold mb-1">Shift Name *</label>
              <input type="text" required placeholder="e.g. General Shift" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Start Time</label>
              <input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800" />
            </div>
            <div>
              <label className="block font-semibold mb-1">End Time</label>
              <input type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Grace (mins)</label>
              <input type="number" min={0} max={60} value={form.gracePeriodMinutes} onChange={(e) => setForm({ ...form, gracePeriodMinutes: Number(e.target.value) || 0 })} className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800" />
            </div>
            <button type="submit" className="h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold">+ Add Shift</button>
          </form>

          {loading ? (
            <div className="p-10 text-center text-xs text-slate-400">Loading shifts...</div>
          ) : shifts.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-xs text-slate-400">
              No shifts configured yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {shifts.map((s) => (
                <div key={s._id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col gap-3 text-xs">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white">{s.name}</h3>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${s.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{s.status}</span>
                  </div>
                  <p className="font-mono text-blue-600 font-bold text-sm">{s.startTime} – {s.endTime}</p>
                  <p className="text-slate-500">Late grace period: {s.gracePeriodMinutes || 15} mins</p>
                  <div className="flex justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button type="button" onClick={() => handleToggle(s._id)} className="text-blue-600 font-semibold hover:underline">Toggle</button>
                    <button type="button" onClick={() => handleDelete(s._id)} className="text-rose-600 font-semibold hover:underline">Delete</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default ShiftRosterPage;
