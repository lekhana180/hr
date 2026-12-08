import React, { useState } from 'react';
import { projectAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const ProjectProposalModal = ({ isOpen, onClose, onSuccess }) => {
  const { showToast } = useAuth();
  const [form, setForm] = useState({
    title: '',
    description: '',
    startDate: new Date().toISOString().slice(0, 10),
    dueDate: '',
    sprintName: ''
  });
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const update = (event) => setForm(current => ({ ...current, [event.target.name]: event.target.value }));
  const submit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      const response = await projectAPI.propose(form);
      if (!response.data?.success) throw new Error(response.data?.message || 'Project proposal could not be submitted.');
      showToast('Project proposal sent to your manager.', 'success');
      onSuccess?.();
      onClose();
      setForm({ title: '', description: '', startDate: new Date().toISOString().slice(0, 10), dueDate: '', sprintName: '' });
    } catch (error) {
      showToast(error.response?.data?.message || error.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy/60 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-light-surface dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline rounded-lg shadow-xl p-6">
        <div className="flex items-center justify-between border-b border-light-outline-variant dark:border-dark-outline pb-3 mb-4">
          <h3 className="font-headline font-semibold text-base">Submit a Project Proposal</h3>
          <button type="button" onClick={onClose} aria-label="Close proposal dialog">
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
        <form onSubmit={submit} className="flex flex-col gap-3">
          <label className="text-xs font-semibold">
            Project title *
            <input name="title" required maxLength={120} value={form.title} onChange={update} className="mt-1 w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs" />
          </label>
          <label className="text-xs font-semibold">
            Proposal details
            <textarea name="description" rows={3} maxLength={3000} value={form.description} onChange={update} className="mt-1 w-full p-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs resize-none" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-semibold">
              Start date
              <input name="startDate" type="date" value={form.startDate} onChange={update} className="mt-1 w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs" />
            </label>
            <label className="text-xs font-semibold">
              Target deadline
              <input name="dueDate" type="date" min={form.startDate} value={form.dueDate} onChange={update} className="mt-1 w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs" />
            </label>
          </div>
          <label className="text-xs font-semibold">
            Sprint
            <input name="sprintName" maxLength={80} value={form.sprintName} onChange={update} placeholder="e.g. Sprint 1" className="mt-1 w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs" />
          </label>
          <div className="flex justify-end gap-2 border-t border-light-outline-variant dark:border-dark-outline pt-3">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-md border border-light-outline text-xs">Cancel</button>
            <button type="submit" disabled={submitting} className="px-4 py-2 rounded-md bg-light-primary text-white text-xs font-semibold disabled:opacity-50">
              {submitting ? 'Submitting...' : 'Send proposal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ProjectProposalModal;
