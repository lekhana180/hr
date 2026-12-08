import React, { useState } from 'react';
import { workRequestAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const WorkRequestModal = ({ isOpen, onClose, onSuccess }) => {
  const { showToast } = useAuth();
  const [type, setType] = useState('WFH');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [hours, setHours] = useState('1');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      const response = await workRequestAPI.create({
        type,
        startDate,
        endDate: type === 'OVERTIME' ? startDate : endDate,
        hours: type === 'OVERTIME' ? Number(hours) : 0,
        reason
      });
      if (!response.data?.success) throw new Error(response.data?.message || 'Request could not be submitted.');
      showToast(`${type === 'WFH' ? 'Work-from-home' : 'Overtime'} request submitted.`, 'success');
      onSuccess?.();
      onClose();
      setReason('');
    } catch (error) {
      showToast(error.response?.data?.message || error.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy/60 backdrop-blur-sm">
      <div className="w-full max-w-md bg-light-surface dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline rounded-lg shadow-xl p-6">
        <div className="flex items-center justify-between border-b border-light-outline-variant dark:border-dark-outline pb-3 mb-4">
          <h3 className="font-headline font-semibold text-base">Work Arrangement Request</h3>
          <button type="button" onClick={onClose} aria-label="Close request dialog">
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <label className="text-xs font-semibold">
            Request Type
            <select value={type} onChange={(event) => setType(event.target.value)} className="mt-1 w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs">
              <option value="WFH">Work from home</option>
              <option value="OVERTIME">Overtime</option>
            </select>
          </label>
          <div className={`grid ${type === 'WFH' ? 'grid-cols-2' : 'grid-cols-1'} gap-3`}>
            <label className="text-xs font-semibold">
              {type === 'WFH' ? 'Start date' : 'Overtime date'}
              <input required type="date" value={startDate} onChange={(event) => {
                const nextStartDate = event.target.value;
                setStartDate(nextStartDate);
                if (type === 'WFH' && endDate < nextStartDate) setEndDate(nextStartDate);
              }} className="mt-1 w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs" />
            </label>
            {type === 'WFH' ? (
              <label className="text-xs font-semibold">
                End date
                <input required type="date" min={startDate} value={endDate} onChange={(event) => setEndDate(event.target.value)} className="mt-1 w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs" />
              </label>
            ) : (
              <label className="text-xs font-semibold">
                Hours
                <input required type="number" min="0.5" max="24" step="0.5" value={hours} onChange={(event) => setHours(event.target.value)} className="mt-1 w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs" />
              </label>
            )}
          </div>
          <label className="text-xs font-semibold">
            Reason
            <textarea required rows={3} maxLength={1000} value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1 w-full p-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs resize-none" placeholder="Add details for your manager..." />
          </label>
          <div className="flex justify-end gap-2 border-t border-light-outline-variant dark:border-dark-outline pt-3">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-md border border-light-outline text-xs">Cancel</button>
            <button type="submit" disabled={submitting} className="px-4 py-2 rounded-md bg-light-primary text-white text-xs font-semibold disabled:opacity-50">
              {submitting ? 'Submitting...' : 'Submit request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default WorkRequestModal;
