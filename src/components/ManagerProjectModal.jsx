import React, { useState } from 'react';
import { projectAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const ManagerProjectModal = ({ isOpen, onClose, onSuccess, teamLeads = [] }) => {
  const { showToast } = useAuth();
  const [form, setForm] = useState({
    title: '',
    description: '',
    assignedTeamLeadId: '',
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
      const response = await projectAPI.create(form);
      if (!response.data?.success) throw new Error(response.data?.message || 'Project could not be created.');
      showToast('Project created and added to your department.', 'success');
      onSuccess?.();
      onClose();
      setForm({ title: '', description: '', assignedTeamLeadId: '', startDate: new Date().toISOString().slice(0, 10), dueDate: '', sprintName: '' });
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
          <h3 className="font-headline font-semibold text-base">Create Department Project</h3>
          <button type="button" onClick={onClose} aria-label="Close project dialog"><span className="material-symbols-outlined text-[20px]">close</span></button>
        </div>
        <form onSubmit={submit} className="flex flex-col gap-3">
          <label className="text-xs font-semibold">Project name *
            <input name="title" required maxLength={120} value={form.title} onChange={update} className="mt-1 w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs" />
          </label>
          <label className="text-xs font-semibold">Project scope
            <textarea name="description" rows={3} maxLength={3000} value={form.description} onChange={update} className="mt-1 w-full p-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs resize-none" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-semibold">Assign Team Lead
              <select name="assignedTeamLeadId" value={form.assignedTeamLeadId} onChange={update} className="mt-1 w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs">
                <option value="">Unassigned</option>
                {teamLeads.map(lead => <option key={lead._id} value={lead._id}>{lead.name}</option>)}
              </select>
            </label>
            <label className="text-xs font-semibold">Sprint
              <input name="sprintName" maxLength={80} value={form.sprintName} onChange={update} placeholder="Sprint 1" className="mt-1 w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs" />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-semibold">Start date
              <input name="startDate" type="date" value={form.startDate} onChange={update} className="mt-1 w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs" />
            </label>
            <label className="text-xs font-semibold">Deadline
              <input name="dueDate" type="date" min={form.startDate} value={form.dueDate} onChange={update} className="mt-1 w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs" />
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-light-outline-variant dark:border-dark-outline pt-3">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-md border border-light-outline text-xs">Cancel</button>
            <button type="submit" disabled={submitting} className="px-4 py-2 rounded-md bg-light-primary text-white text-xs font-semibold disabled:opacity-50">{submitting ? 'Creating...' : 'Create project'}</button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ManagerProjectModal;
