import React, { useState } from 'react';
import { taskAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const AssignTaskModal = ({ isOpen, onClose, onSuccess, members = [], projects = [] }) => {
  const { showToast } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assignedTo, setAssignedTo] = useState(members[0]?._id || '');
  const [priority, setPriority] = useState('High');
  const [projectId, setProjectId] = useState('');
  const [sprintName, setSprintName] = useState('');
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await taskAPI.create({
        title,
        description,
        assignedTo,
        projectId,
        sprintName,
        priority,
        dueDate,
        squadName: 'Core Platform Squad'
      });
      if (res.data.success) {
        showToast('Sprint task assigned successfully!', 'success');
        if (onSuccess) onSuccess();
        onClose();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy/60 backdrop-blur-sm animate-in fade-in">
      <div className="w-full max-w-md bg-light-surface dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline rounded-lg shadow-xl p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-light-outline-variant dark:border-dark-outline pb-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[22px] text-light-primary">add_task</span>
            <h3 className="font-headline font-semibold text-base">Assign Sprint Task</h3>
          </div>
          <button onClick={onClose} className="text-light-on-surface-variant hover:text-light-on-surface">
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Task Title *</label>
            <input
              type="text"
              required
              placeholder="e.g. Rate limiter on Auth endpoints"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs focus:outline-none focus:border-light-primary"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Assignee</label>
              <select
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs focus:outline-none focus:border-light-primary"
              >
                {members.map(m => (
                  <option key={m._id} value={m._id}>{m.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs focus:outline-none focus:border-light-primary"
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-semibold">
              Project
              <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="mt-1 w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs">
                <option value="">No project</option>
                {projects.filter(project => ['ACTIVE', 'ON_HOLD'].includes(project.status)).map(project => (
                  <option key={project._id} value={project._id}>{project.title}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold">
              Sprint
              <input value={sprintName} onChange={(e) => setSprintName(e.target.value)} maxLength={80} placeholder="Sprint name" className="mt-1 w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs" />
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Due Date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs focus:outline-none focus:border-light-primary"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-light-outline-variant dark:border-dark-outline">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md border border-light-outline text-xs font-medium hover:bg-light-surface-container"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-light-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[16px]">add</span>
              {submitting ? 'Assigning...' : 'Assign Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AssignTaskModal;
