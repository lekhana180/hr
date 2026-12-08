import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import { helpDeskAPI, announcementAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const TICKET_CATEGORIES = ['Payroll & Tax', 'Leave & Attendance', 'IT & Assets', 'Benefits & Insurance', 'Policy & Grievance', 'Other'];

const HelpDeskPage = () => {
  const { user, showToast } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('tickets'); // 'tickets' | 'announcements'
  const [tickets, setTickets] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [showTicketModal, setShowTicketModal] = useState(false);
  const [ticketForm, setTicketForm] = useState({ subject: '', category: 'Payroll & Tax', priority: 'Medium', description: '' });

  const [showAnnModal, setShowAnnModal] = useState(false);
  const [annForm, setAnnForm] = useState({ title: '', category: 'General', priority: 'Normal', content: '' });

  const isHROrAdmin = useMemo(() => {
    const role = (user?.role || '').toUpperCase();
    return role === 'SUPER_ADMIN' || role === 'ADMIN' || role.includes('HR');
  }, [user]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [tRes, aRes] = await Promise.all([
        helpDeskAPI.getAll().catch(() => ({ data: { tickets: [] } })),
        announcementAPI.getAll().catch(() => ({ data: { announcements: [] } }))
      ]);
      if (tRes.data?.success) setTickets(tRes.data.tickets || []);
      if (aRes.data?.success) setAnnouncements(aRes.data.announcements || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await helpDeskAPI.create(ticketForm);
      if (res.data?.success) {
        showToast(res.data.message || 'Ticket raised.', 'success');
        setShowTicketModal(false);
        setTicketForm({ subject: '', category: 'Payroll & Tax', priority: 'Medium', description: '' });
        await loadData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to create ticket.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateTicketStatus = async (id, status) => {
    try {
      const res = await helpDeskAPI.update(id, { status });
      if (res.data?.success) {
        showToast(`Ticket updated to ${status}.`, 'success');
        await loadData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update ticket.', 'error');
    }
  };

  const handleCreateAnnouncement = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await announcementAPI.create(annForm);
      if (res.data?.success) {
        showToast('Announcement published.', 'success');
        setShowAnnModal(false);
        setAnnForm({ title: '', category: 'General', priority: 'Normal', content: '' });
        await loadData();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to publish announcement.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 font-sans">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar breadcrumb="HR Portal / Help Desk & Announcements" onToggleMobileMenu={() => setMobileOpen((p) => !p)} />
        <main className="p-4 sm:p-6 lg:p-8 flex flex-col gap-6 max-w-7xl w-full mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">HR Help Desk & Announcements</h1>
              <p className="text-xs text-slate-500 mt-0.5">Raise HR support tickets with SLA tracking and broadcast company announcements.</p>
            </div>
            <div className="flex gap-2">
              {isHROrAdmin && (
                <button type="button" onClick={() => setShowAnnModal(true)} className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  + Publish Announcement
                </button>
              )}
              <button type="button" onClick={() => setShowTicketModal(true)} className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">
                + Raise Ticket
              </button>
            </div>
          </div>

          <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
            <button type="button" onClick={() => setActiveTab('tickets')} className={`px-4 py-2 rounded-xl text-xs font-semibold ${activeTab === 'tickets' ? 'bg-blue-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'}`}>
              Support Tickets ({tickets.length})
            </button>
            <button type="button" onClick={() => setActiveTab('announcements')} className={`px-4 py-2 rounded-xl text-xs font-semibold ${activeTab === 'announcements' ? 'bg-blue-600 text-white' : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'}`}>
              Announcements ({announcements.length})
            </button>
          </div>

          {activeTab === 'tickets' ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
              {loading ? (
                <div className="p-10 text-center text-xs text-slate-400">Loading tickets...</div>
              ) : tickets.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-400">No HR help desk tickets yet.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 text-[11px] font-semibold text-slate-400">
                        <th className="py-3 px-4">Ticket</th>
                        <th className="py-3 px-4">Employee</th>
                        <th className="py-3 px-4">Category & Priority</th>
                        <th className="py-3 px-4">SLA Due</th>
                        <th className="py-3 px-4">Status</th>
                        {isHROrAdmin && <th className="py-3 px-4 text-right">Update</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {tickets.map((t) => (
                        <tr key={t._id}>
                          <td className="py-3 px-4">
                            <span className="font-mono text-[11px] text-blue-600 font-bold">{t.ticketNumber}</span>
                            <p className="font-bold text-slate-900 dark:text-white">{t.subject}</p>
                            <p className="text-[11px] text-slate-400 line-clamp-1">{t.description}</p>
                          </td>
                          <td className="py-3 px-4">{t.employeeName}</td>
                          <td className="py-3 px-4">
                            <span>{t.category}</span>
                            <span className={`ml-2 px-1.5 py-0.5 rounded text-[10px] font-semibold ${t.priority === 'Urgent' || t.priority === 'High' ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>{t.priority}</span>
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                            {t.slaDueAt ? new Date(t.slaDueAt).toLocaleString() : '—'}
                          </td>
                          <td className="py-3 px-4">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              t.status === 'Resolved' || t.status === 'Closed' ? 'bg-emerald-50 text-emerald-700' :
                              t.status === 'In Progress' ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-700'
                            }`}>{t.status}</span>
                          </td>
                          {isHROrAdmin && (
                            <td className="py-3 px-4 text-right">
                              <select
                                value={t.status}
                                onChange={(e) => handleUpdateTicketStatus(t._id, e.target.value)}
                                className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px]"
                              >
                                <option value="Open">Open</option>
                                <option value="In Progress">In Progress</option>
                                <option value="Resolved">Resolved</option>
                                <option value="Closed">Closed</option>
                              </select>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {announcements.length === 0 ? (
                <div className="col-span-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-xs text-slate-400">
                  No announcements posted yet.
                </div>
              ) : (
                announcements.map((a) => (
                  <div key={a._id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700">{a.category || 'General'}</span>
                      <span className="text-[11px] text-slate-400">{a.date}</span>
                    </div>
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white">{a.title}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{a.content}</p>
                    <span className="text-[11px] text-slate-400 mt-1">Posted by {a.authorName || 'HR'}</span>
                  </div>
                ))
              )}
            </div>
          )}
        </main>
      </div>

      {showTicketModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xl text-xs">
            <h3 className="font-bold text-base text-slate-900 dark:text-white mb-4">Raise HR Support Ticket</h3>
            <form onSubmit={handleCreateTicket} className="flex flex-col gap-3">
              <input type="text" required placeholder="Subject" value={ticketForm.subject} onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })} className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
              <div className="grid grid-cols-2 gap-3">
                <select value={ticketForm.category} onChange={(e) => setTicketForm({ ...ticketForm, category: e.target.value })} className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                  {TICKET_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <select value={ticketForm.priority} onChange={(e) => setTicketForm({ ...ticketForm, priority: e.target.value })} className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                  {['Low', 'Medium', 'High', 'Urgent'].map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <textarea rows={4} required placeholder="Describe your query or issue..." value={ticketForm.description} onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })} className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowTicketModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700">Cancel</button>
                <button type="submit" disabled={submitting} className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">{submitting ? 'Submitting...' : 'Submit Ticket'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAnnModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xl text-xs">
            <h3 className="font-bold text-base text-slate-900 dark:text-white mb-4">Publish Company Announcement</h3>
            <form onSubmit={handleCreateAnnouncement} className="flex flex-col gap-3">
              <input type="text" required placeholder="Announcement title" value={annForm.title} onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })} className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
              <textarea rows={4} required placeholder="Announcement message..." value={annForm.content} onChange={(e) => setAnnForm({ ...annForm, content: e.target.value })} className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAnnModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700">Cancel</button>
                <button type="submit" disabled={submitting} className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">{submitting ? 'Publishing...' : 'Publish'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default HelpDeskPage;
