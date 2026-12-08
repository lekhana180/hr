import React, { useState } from 'react';
import { announcementAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const DepartmentAnnouncementModal = ({ isOpen, onClose, onSuccess }) => {
  const { showToast } = useAuth();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const submit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      const response = await announcementAPI.create({ title, content, category: 'Department' });
      if (!response.data?.success) throw new Error(response.data?.message || 'Announcement could not be sent.');
      showToast('Department announcement sent to your team.', 'success');
      setTitle('');
      setContent('');
      onSuccess?.();
      onClose();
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
          <h3 className="font-headline font-semibold text-base">Department Announcement</h3>
          <button type="button" onClick={onClose} aria-label="Close announcement dialog"><span className="material-symbols-outlined text-[20px]">close</span></button>
        </div>
        <form onSubmit={submit} className="flex flex-col gap-3">
          <label className="text-xs font-semibold">Title *
            <input required maxLength={140} value={title} onChange={(event) => setTitle(event.target.value)} className="mt-1 w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs" />
          </label>
          <label className="text-xs font-semibold">Announcement *
            <textarea required rows={5} maxLength={3000} value={content} onChange={(event) => setContent(event.target.value)} className="mt-1 w-full p-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs resize-y" />
          </label>
          <div className="flex justify-end gap-2 border-t border-light-outline-variant dark:border-dark-outline pt-3">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-md border border-light-outline text-xs">Cancel</button>
            <button type="submit" disabled={submitting} className="px-4 py-2 rounded-md bg-light-primary text-white text-xs font-semibold disabled:opacity-50">{submitting ? 'Sending...' : 'Send announcement'}</button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default DepartmentAnnouncementModal;
