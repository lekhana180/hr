import React, { useMemo, useState } from 'react';
import { managerWorkspaceAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const PerformanceReviewModal = ({ isOpen, onClose, onSuccess, employees = [] }) => {
  const { showToast } = useAuth();
  const currentDate = new Date();
  const currentReviewPeriod = `Q${Math.ceil((currentDate.getMonth() + 1) / 3)} ${currentDate.getFullYear()}`;
  const [form, setForm] = useState({
    employeeId: '',
    employeeName: '',
    employeeEmail: '',
    employeeCode: '',
    employeeDesignation: '',
    reviewPeriod: currentReviewPeriod,
    ratings: { delivery: '', quality: '', collaboration: '', communication: '' }
  });
  const [employeeEntryMode, setEmployeeEntryMode] = useState('manual');
  const [employeeLookup, setEmployeeLookup] = useState('');
  const [showEmployeeSuggestions, setShowEmployeeSuggestions] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const matchingEmployees = useMemo(() => {
    const search = employeeLookup.trim().toLowerCase();
    if (!search) return [];
    return employees.filter(employee => {
      const email = employee.email || employee.latestReview?.employeeEmail || '';
      const code = employee.employeeCode || employee.latestReview?.employeeCode || '';
      return [employee.employeeName, employee.name, email, code, employee.designation, employee.role]
        .some(value => String(value || '').toLowerCase().includes(search));
    }).slice(0, 8);
  }, [employees, employeeLookup]);

  if (!isOpen) return null;

  const selectEmployee = (employee) => {
    const manualProfile = String(employee.employeeId || '').startsWith('manual:');
    const review = employee.latestReview || {};
    const employeeName = employee.employeeName || employee.name || review.employeeName || '';
    setEmployeeEntryMode(manualProfile ? 'manual' : 'existing');
    setForm(current => ({
      ...current,
      employeeId: manualProfile ? '' : String(employee.employeeId || employee._id || ''),
      employeeName,
      employeeEmail: employee.email || review.employeeEmail || '',
      employeeCode: employee.employeeCode || review.employeeCode || '',
      employeeDesignation: employee.designation || review.employeeDesignation || ''
    }));
    setEmployeeLookup(employeeName);
    setShowEmployeeSuggestions(false);
  };

  const setRating = (name, value) => setForm(current => ({
    ...current,
    ratings: { ...current.ratings, [name]: value === '' ? '' : Number(value) }
  }));

  const submit = async (event) => {
    event.preventDefault();
    if (employeeEntryMode === 'existing' && !form.employeeId) {
      showToast('Search for and choose an existing employee, or enter their details manually.', 'error');
      return;
    }
    if (employeeEntryMode === 'manual' && !form.employeeName.trim()) {
      showToast('Enter the employee name to save this review.', 'error');
      return;
    }
    if (!form.reviewPeriod.trim()) {
      showToast('Review period is required.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const { employeeId, employeeName, employeeEmail, employeeCode, employeeDesignation, ...reviewDetails } = form;
      const response = await managerWorkspaceAPI.createReview({
        ...reviewDetails,
        ...(employeeEntryMode === 'existing'
          ? { employeeId }
          : { employeeId: '', employeeName, employeeEmail, employeeCode, employeeDesignation })
      });
      if (!response.data?.success) throw new Error(response.data?.message || 'Performance review could not be saved.');
      showToast('Performance review saved.', 'success');
      onSuccess?.();
      onClose();
      setForm(current => ({
        ...current,
        employeeId: '',
        employeeName: '',
        employeeEmail: '',
        employeeCode: '',
        employeeDesignation: '',
        ratings: { delivery: '', quality: '', collaboration: '', communication: '' }
      }));
      setEmployeeEntryMode('manual');
      setEmployeeLookup('');
      setShowEmployeeSuggestions(false);
    } catch (error) {
      const message = error.response?.data?.message || error.message;
      showToast(
        /employeeId[\s\S]*required/i.test(message)
          ? 'Restart the backend server to load manual employee review support, then try again.'
          : message,
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy/60 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-2xl my-6 bg-light-surface dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline rounded-lg shadow-xl p-6">
        <div className="flex items-center justify-between border-b border-light-outline-variant dark:border-dark-outline pb-3 mb-4">
          <h3 className="font-headline font-semibold text-base">Employee Performance Review</h3>
          <button type="button" onClick={onClose} aria-label="Close review dialog"><span className="material-symbols-outlined text-[20px]">close</span></button>
        </div>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="relative">
            <label htmlFor="review-employee-search" className="block text-xs font-semibold">Employee name *</label>
            <input
              id="review-employee-search"
              type="search"
              value={employeeLookup}
              onChange={(event) => {
                const employeeName = event.target.value;
                setEmployeeLookup(employeeName);
                setShowEmployeeSuggestions(true);
                setEmployeeEntryMode('manual');
                setForm(current => ({ ...current, employeeId: '', employeeName }));
              }}
              placeholder="Search teammates or enter a new employee name"
              autoComplete="off"
              required
              maxLength={120}
              className="mt-1 w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs"
            />
            {employeeLookup.trim() && showEmployeeSuggestions && (
              <div className="absolute z-10 mt-1 w-full max-h-52 overflow-y-auto rounded-md border border-light-outline-variant dark:border-dark-outline bg-light-surface dark:bg-dark-surface shadow-lg">
                {matchingEmployees.map(employee => {
                  const manualProfile = String(employee.employeeId || '').startsWith('manual:');
                  const review = employee.latestReview || {};
                  return (
                    <button
                      key={employee.employeeId || employee._id}
                      type="button"
                      onClick={() => selectEmployee(employee)}
                      className="w-full px-3 py-2 text-left text-xs hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low"
                    >
                      <span className="block font-semibold">{employee.employeeName || employee.name}</span>
                      <span className="block text-[10px] text-light-on-surface-variant">
                        {employee.email || review.employeeEmail || 'No email'}
                        {(employee.employeeCode || review.employeeCode) ? ` · ${employee.employeeCode || review.employeeCode}` : ''}
                        {manualProfile ? ' · Previous manual review' : ` · ${employee.designation || employee.role || ''}`}
                      </span>
                    </button>
                  );
                })}
                {matchingEmployees.length === 0 && (
                  <p className="px-3 py-3 text-xs text-light-on-surface-variant">No match found. Continue entering a new employee.</p>
                )}
              </div>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-xs font-semibold">Employee email (optional)
              <input type="email" maxLength={254} value={form.employeeEmail} readOnly={employeeEntryMode === 'existing'} onChange={(event) => setForm(current => ({ ...current, employeeEmail: event.target.value }))} className="mt-1 w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs" />
            </label>
            <label className="text-xs font-semibold">Employee ID
              <input maxLength={60} value={form.employeeCode} readOnly={employeeEntryMode === 'existing'} onChange={(event) => setForm(current => ({ ...current, employeeCode: event.target.value }))} className="mt-1 w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs" />
            </label>
            <label className="text-xs font-semibold">Designation
              <input maxLength={100} value={form.employeeDesignation} readOnly={employeeEntryMode === 'existing'} onChange={(event) => setForm(current => ({ ...current, employeeDesignation: event.target.value }))} className="mt-1 w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs" />
            </label>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              ['delivery', 'Delivery'],
              ['quality', 'Quality'],
              ['collaboration', 'Collaboration'],
              ['communication', 'Communication']
            ].map(([key, label]) => (
              <label key={key} className="text-xs font-semibold">{label}
                <select required value={form.ratings[key]} onChange={(event) => setRating(key, event.target.value)} className="mt-1 w-full h-10 px-3 rounded-md border border-light-outline dark:border-dark-outline bg-light-surface dark:bg-dark-surface text-xs">
                  <option value="">Select rating</option>
                  {[1, 2, 3, 4, 5].map(rating => <option key={rating} value={rating}>{rating} / 5</option>)}
                </select>
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2 border-t border-light-outline-variant dark:border-dark-outline pt-3">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-md border border-light-outline text-xs">Cancel</button>
            <button type="submit" disabled={submitting} className="px-4 py-2 rounded-md bg-light-primary text-white text-xs font-semibold disabled:opacity-50">{submitting ? 'Saving...' : 'Save review'}</button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default PerformanceReviewModal;
