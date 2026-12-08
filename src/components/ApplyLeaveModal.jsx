import React, { useState } from 'react';
import { leaveAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const ApplyLeaveModal = ({ isOpen, onClose, onSuccess }) => {
  const { showToast } = useAuth();
  const [leaveType, setLeaveType] = useState('Annual Leave');
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await leaveAPI.apply({
        leaveType,
        startDate,
        endDate,
        reason
      });
      if (res.data.success) {
        showToast('Leave request submitted successfully!', 'success');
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
      <div className="w-full max-w-md bg-light-surface dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline rounded-lg shadow-xl p-6 flex flex-col gap-5">
        <div className="flex items-center justify-between border-b border-light-outline-variant dark:border-dark-outline pb-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[22px] text-light-primary">beach_access</span>
            <h3 className="font-headline font-semibold text-base text-light-on-surface dark:text-dark-on-surface">Apply for Leave</h3>
          </div>
          <button
            onClick={onClose}
            className="text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="block text-xs font-semibold text-light-on-surface dark:text-dark-on-surface mb-1">
              Leave Type
            </label>
            <select
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value)}
              className="w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs font-medium text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary"
            >
              <option value="Annual Leave">Annual Leave</option>
              <option value="Sick Leave">Sick Leave</option>
              <option value="Casual Leave">Casual Leave</option>
              <option value="Emergency Leave">Emergency Leave</option>
              <option value="Maternity / Paternity Leave">Maternity / Paternity Leave</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-light-on-surface dark:text-dark-on-surface mb-1">
                Start Date
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-light-on-surface dark:text-dark-on-surface mb-1">
                End Date
              </label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-light-on-surface dark:text-dark-on-surface mb-1">
              Reason / Notes
            </label>
            <textarea
              rows={3}
              placeholder="Provide a brief explanation for your request..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full p-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:border-light-primary resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-light-outline-variant dark:border-dark-outline">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md border border-light-outline dark:border-dark-outline text-xs font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-light-primary text-white text-xs font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[16px]">send</span>
              {submitting ? 'Submitting...' : 'Send Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ApplyLeaveModal;
