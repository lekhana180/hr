import React, { useState, useEffect, useRef } from 'react';
import { employeeAPI, adminManagerAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Avatar from './Avatar';
import { sanitizePhoneInput, validatePhoneNumber } from '../utils/phoneValidator';
import { sanitizePersonNameInput, validatePersonName, containsCodeInjection } from '../utils/inputSanitizer';
import { getRoleCategory } from '../utils/roleRouting';

const getInitialFormData = () => ({
  // Section 1: Personal
  fullName: '',
  dob: '',
  gender: 'Male',
  phone: '',
  personalEmail: '',
  address: '',
  pinCode: '',
  bloodGroup: 'O+',
  emergencyContactName: '',
  emergencyContactPhone: '',
  emergencyContactRelation: '',

  // Section 2: Employment
  employeeId: '',
  role: 'EMPLOYEE',
  department: 'Engineering',
  designation: 'Software Engineer',
  manager: '',
  joiningDate: new Date().toISOString().split('T')[0],
  employmentType: 'Full-Time',
  workLocation: 'In-Office (HQ)',
  status: 'Active',
  salary: 85000,

  // Section 3: Account
  workEmail: '',
  username: '',
  accessStatus: 'Enabled',

  // Section 4: Documents
  profilePhoto: '',
  documentType: 'National ID / Aadhaar',
  documentId: '',
  idDocumentName: '',
  employmentContractName: ''
});

const AddEmployeeModal = ({ isOpen, onClose, onSuccess, defaultManager = '', defaultDepartment = '' }) => {
  const { showToast, user } = useAuth();
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState(getInitialFormData());
  const [fieldErrors, setFieldErrors] = useState({});
  const [managers, setManagers] = useState([]);
  const [loadingManagers, setLoadingManagers] = useState(false);
  const [managerDropdownOpen, setManagerDropdownOpen] = useState(false);
  const [managerSearch, setManagerSearch] = useState('');
  const managerDropdownRef = useRef(null);
  const managerSearchInputRef = useRef(null);

  useEffect(() => {
    if (!managerDropdownOpen) return;
    const handleOutside = (event) => {
      if (managerDropdownRef.current && !managerDropdownRef.current.contains(event.target)) {
        setManagerDropdownOpen(false);
      }
    };
    const handleEsc = (event) => {
      if (event.key === 'Escape') {
        setManagerDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    const focusTimer = setTimeout(() => {
      managerSearchInputRef.current?.focus();
    }, 0);
    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [managerDropdownOpen]);

  useEffect(() => {
    if (isOpen) {
      let active = true;
      setStep(1);
      setFieldErrors({});
      setManagerDropdownOpen(false);
      setManagerSearch('');
      setFormData({
        ...getInitialFormData(),
        ...(defaultManager ? { manager: defaultManager } : {}),
        ...(defaultDepartment ? { department: defaultDepartment } : {})
      });
      // Auto-fetch next sequential employee code
      employeeAPI.getNextCode()
        .then(res => {
          if (active && res.data?.success && res.data.nextEmployeeCode) {
            setFormData(prev => ({ ...prev, employeeId: res.data.nextEmployeeCode }));
          }
        })
        .catch(() => {});

      // Fetch managers list for Reporting Manager dropdown
      setLoadingManagers(true);
      const loadManagers = async () => {
        let list = [];
        try {
          const res = await employeeAPI.getManagers();
          if (res.data?.success && Array.isArray(res.data.managers)) {
            list = res.data.managers;
          }
        } catch {
          // Fallback to /admin/managers when running against an older backend
        }

        if (list.length === 0) {
          try {
            const res = await adminManagerAPI.getAll();
            if (res.data?.success && Array.isArray(res.data.managers)) {
              list = res.data.managers;
            }
          } catch {
            // Fallback to employees directory if /admin/managers is restricted
          }
        }

        if (list.length === 0) {
          try {
            const empRes = await employeeAPI.getAll();
            const employees = empRes.data?.employees || empRes.data?.data || [];
            if (Array.isArray(employees)) {
              list = employees.filter((emp) => getRoleCategory(emp.role) === 'MANAGER');
            }
          } catch {
            // Keep empty fallback
          }
        }

        const seen = new Set();
        const normalized = [];
        list.forEach((m) => {
          const name = (m?.name || '').trim();
          if (!name) return;
          const key = name.toLowerCase();
          if (seen.has(key)) return;
          seen.add(key);
          normalized.push({
            _id: m._id || name,
            name,
            department: m.department || ''
          });
        });

        if (defaultManager && !seen.has(defaultManager.trim().toLowerCase())) {
          seen.add(defaultManager.trim().toLowerCase());
          normalized.unshift({ _id: defaultManager, name: defaultManager.trim(), department: '' });
        }

        if (normalized.length === 0) {
          const fallbackName = (user?.name || 'Administrator').trim();
          normalized.push({ _id: 'fallback-admin', name: fallbackName, department: user?.department || 'Administration' });
        }

        normalized.sort((a, b) => a.name.localeCompare(b.name));
        if (active) {
          setManagers(normalized);
          setLoadingManagers(false);
        }
      };

      loadManagers();
      return () => {
        active = false;
      };
    }
  }, [isOpen, defaultManager, defaultDepartment, user?.name, user?.department]);

  if (!isOpen) return null;

  const resetAndClose = () => {
    setFormData(getInitialFormData());
    setFieldErrors({});
    setManagerDropdownOpen(false);
    setManagerSearch('');
    setStep(1);
    onClose();
  };

  const filteredManagers = managers.filter((mgr) => {
    const q = managerSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      mgr.name.toLowerCase().includes(q) ||
      (mgr.department || '').toLowerCase().includes(q)
    );
  });

  const handleSelectManager = (name) => {
    setFormData((prev) => ({ ...prev, manager: name }));
    if (fieldErrors.manager) {
      setFieldErrors((prev) => ({ ...prev, manager: '' }));
    }
    setManagerDropdownOpen(false);
    setManagerSearch('');
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    let nextValue = value;
    if (name === 'phone' || name === 'emergencyContactPhone') {
      nextValue = sanitizePhoneInput(value);
    } else if (name === 'pinCode') {
      nextValue = value.replace(/\D/g, '');
    } else if (name === 'fullName' || name === 'emergencyContactName') {
      if (/[^a-zA-Z\s.'-]/.test(value)) {
        showToast('Name fields only accept letters and spaces (no symbols or code).', 'error');
      }
      nextValue = sanitizePersonNameInput(value);
    }
    if (fieldErrors[name]) {
      setFieldErrors(prev => ({ ...prev, [name]: '' }));
    }
    const domain = user?.companyDomain || (user?.email && user.email.split('@')[1]) || 'company.com';
    setFormData(prev => {
      const updated = { ...prev, [name]: nextValue };
      if (name === 'role') {
        const defaultDesignations = {
          EMPLOYEE: 'Software Engineer',
          HR: 'HR Specialist',
          Manager: 'Department Manager',
          'Team Lead': 'Team Lead'
        };
        const autoDesignationValues = ['', ...Object.values(defaultDesignations)];
        if (autoDesignationValues.includes(prev.designation)) {
          updated.designation = defaultDesignations[nextValue] || 'Software Engineer';
        }
        if (nextValue === 'HR' && prev.department === 'Engineering') {
          updated.department = 'Human Resources';
        }
      }
      if (name === 'fullName' && !prev.username) {
        const username = nextValue.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim().replace(/\s+/g, '.');
        updated.username = username;
        if (!prev.workEmail && username) {
          updated.workEmail = `${username}@${domain}`;
        }
      }
      return updated;
    });
  };

  const validateStep = (stepNum) => {
    const errors = {};
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (stepNum === 1) {
      const nameCheck = validatePersonName(formData.fullName, 'Full name');
      if (!nameCheck.valid) errors.fullName = nameCheck.message;

      if (!formData.dob) {
        errors.dob = 'Date of birth is required.';
      }

      if (!formData.gender) {
        errors.gender = 'Please select gender.';
      }

      if (!formData.phone.trim()) {
        errors.phone = 'Phone number is required.';
      } else {
        const phoneCheck = validatePhoneNumber(formData.phone);
        if (!phoneCheck.valid) errors.phone = phoneCheck.message;
      }

      if (!formData.personalEmail.trim()) {
        errors.personalEmail = 'Personal email is required.';
      } else if (!emailRegex.test(formData.personalEmail.trim())) {
        errors.personalEmail = 'Please enter a valid email address.';
      } else if (containsCodeInjection(formData.personalEmail)) {
        errors.personalEmail = 'Invalid characters in email.';
      }

      if (!formData.address.trim()) {
        errors.address = 'Residential address is required.';
      } else if (containsCodeInjection(formData.address)) {
        errors.address = 'Invalid characters in address.';
      }

      if (!formData.pinCode.trim()) {
        errors.pinCode = 'PIN / Postal code is required.';
      } else if (!/^\d+$/.test(formData.pinCode.trim())) {
        errors.pinCode = 'PIN / Postal code must contain only numbers.';
      }

      if (!formData.bloodGroup) {
        errors.bloodGroup = 'Please select blood group.';
      }

      const emNameCheck = validatePersonName(formData.emergencyContactName, 'Emergency contact name');
      if (!emNameCheck.valid) errors.emergencyContactName = emNameCheck.message;

      if (!formData.emergencyContactPhone.trim()) {
        errors.emergencyContactPhone = 'Emergency phone number is required.';
      } else {
        const emergencyPhoneCheck = validatePhoneNumber(formData.emergencyContactPhone);
        if (!emergencyPhoneCheck.valid) errors.emergencyContactPhone = emergencyPhoneCheck.message;
      }

      if (!formData.emergencyContactRelation) {
        errors.emergencyContactRelation = 'Please select a relationship.';
      }
    }

    if (stepNum === 2) {
      if (!formData.employeeId?.trim()) {
        errors.employeeId = 'Employee ID is required.';
      } else if (containsCodeInjection(formData.employeeId)) {
        errors.employeeId = 'Invalid characters in Employee ID.';
      }

      if (!formData.role?.trim()) {
        errors.role = 'Please select a role.';
      }

      if (!formData.department?.trim()) {
        errors.department = 'Department is required.';
      }

      if (!formData.designation?.trim()) {
        errors.designation = 'Designation is required.';
      } else if (containsCodeInjection(formData.designation)) {
        errors.designation = 'Invalid characters in designation.';
      }

      if (!formData.manager?.trim()) {
        errors.manager = 'Please select a reporting manager.';
      } else if (containsCodeInjection(formData.manager)) {
        errors.manager = 'Invalid characters in reporting manager.';
      }

      if (!formData.joiningDate) {
        errors.joiningDate = 'Joining date is required.';
      }

      if (!formData.employmentType) {
        errors.employmentType = 'Please select employment type.';
      }

      if (!formData.workLocation) {
        errors.workLocation = 'Please select work location.';
      }
    }

    if (stepNum === 3) {
      if (!formData.workEmail.trim()) {
        errors.workEmail = 'Company email is required.';
      } else if (!emailRegex.test(formData.workEmail.trim())) {
        errors.workEmail = 'Please enter a valid company email.';
      } else if (containsCodeInjection(formData.workEmail)) {
        errors.workEmail = 'Invalid characters in company email.';
      }

      if (!formData.username?.trim()) {
        errors.username = 'Username / Access ID is required.';
      } else if (containsCodeInjection(formData.username)) {
        errors.username = 'Invalid characters in username.';
      }

      if (!formData.accessStatus) {
        errors.accessStatus = 'Please select account status.';
      }

      if (String(formData.salary ?? '').trim() === '' || Number.isNaN(Number(formData.salary)) || Number(formData.salary) <= 0) {
        errors.salary = 'Please enter a valid annual base salary.';
      }
    }

    if (stepNum === 4) {
      if (!formData.profilePhoto) {
        errors.profilePhoto = 'Profile photo is required.';
      }

      if (!formData.documentType) {
        errors.documentType = 'Please select an identity document type.';
      }

      if (!formData.documentId?.trim()) {
        errors.documentId = 'Document ID / Number is required.';
      } else if (containsCodeInjection(formData.documentId)) {
        errors.documentId = 'Invalid characters in document ID.';
      }

      if (!formData.idDocumentName?.trim()) {
        errors.idDocumentName = 'Government ID reference is required.';
      } else if (containsCodeInjection(formData.idDocumentName)) {
        errors.idDocumentName = 'Invalid characters in government ID reference.';
      }

      if (!formData.employmentContractName?.trim()) {
        errors.employmentContractName = 'Employment contract reference is required.';
      } else if (containsCodeInjection(formData.employmentContractName)) {
        errors.employmentContractName = 'Invalid characters in contract reference.';
      }
    }

    setFieldErrors(errors);
    const errorMessages = Object.values(errors);
    if (errorMessages.length > 0) {
      showToast(errorMessages[0], 'error');
      return false;
    }
    return true;
  };

  const handleStepSelect = (targetStep) => {
    if (targetStep <= step) {
      setStep(targetStep);
      return;
    }
    for (let s = 1; s < targetStep; s += 1) {
      if (!validateStep(s)) {
        setStep(s);
        return;
      }
    }
    setStep(targetStep);
  };

  const handleNext = (e) => {
    e.preventDefault();
    if (step < 4) {
      if (!validateStep(step)) return;
      setStep(step + 1);
    } else {
      for (let s = 1; s <= 4; s += 1) {
        if (!validateStep(s)) {
          setStep(s);
          return;
        }
      }
      handleSubmit();
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const payload = {
        name: formData.fullName,
        email: formData.workEmail || formData.personalEmail,
        personalEmail: formData.personalEmail,
        employeeCode: formData.employeeId,
        role: formData.role || 'EMPLOYEE',
        department: formData.department,
        designation: formData.designation,
        phone: formData.phone,
        dateOfBirth: formData.dob,
        gender: formData.gender,
        address: formData.address,
        manager: formData.manager,
        joinDate: formData.joiningDate,
        joiningDate: formData.joiningDate,
        employmentType: formData.employmentType,
        workLocation: formData.workLocation,
        status: formData.status,
        salary: Number(formData.salary) || 0,
        username: formData.username,
        accessStatus: formData.accessStatus,
        avatar: formData.profilePhoto || '',
        bloodGroup: formData.bloodGroup,
        pinCode: formData.pinCode,
        emergencyContact: {
          name: formData.emergencyContactName,
          phone: formData.emergencyContactPhone,
          relationship: formData.emergencyContactRelation
        },
        identification: {
          documentType: formData.documentType,
          documentId: formData.documentId
        },
        documents: [
          { name: formData.idDocumentName || 'Government ID Verification', status: 'Verified' },
          { name: formData.employmentContractName || 'Signed Employment Contract', status: 'Pending Review' }
        ]
      };

      const res = await employeeAPI.create(payload);
      if (res.data?.success) {
        const roleLabels = {
          EMPLOYEE: 'Employee',
          HR: 'HR',
          Manager: 'Manager',
          'Team Lead': 'Team Lead'
        };
        const roleLabel = roleLabels[formData.role] || 'Employee';
        showToast(`${roleLabel} ${formData.fullName} onboarded successfully!`, 'success');
        if (onSuccess) onSuccess();
        resetAndClose();
      } else {
        showToast(res.data?.message || 'Failed to save employee record.', 'error');
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-base text-slate-900 dark:text-white">
              Add New Employee
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Create and persist a complete employee profile into the database.
            </p>
          </div>
          <button
            onClick={resetAndClose}
            type="button"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* 4-Step Stepper Header */}
        <div className="px-6 pt-3 pb-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
          <div className="grid grid-cols-4 gap-2 text-center">
            {[
              { num: 1, label: 'Personal' },
              { num: 2, label: 'Employment' },
              { num: 3, label: 'Account' },
              { num: 4, label: 'Documents' }
            ].map(s => (
              <button
                key={s.num}
                type="button"
                onClick={() => handleStepSelect(s.num)}
                className={`flex flex-col items-center gap-1 py-1 border-b-2 text-xs font-semibold transition-colors ${
                  step === s.num
                    ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                    : step > s.num
                    ? 'border-emerald-500 text-emerald-600'
                    : 'border-transparent text-slate-400'
                }`}
              >
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${
                  step === s.num
                    ? 'bg-blue-600 text-white'
                    : step > s.num
                    ? 'bg-emerald-500 text-white'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}>
                  {step > s.num ? '✓' : s.num}
                </span>
                <span className="hidden sm:inline">{s.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Form Body */}
        <div className="p-6 overflow-y-auto flex-1">
          {step === 1 && (
            <div className="flex flex-col gap-4 animate-in fade-in">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Section 1 — Personal Information
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="fullName"
                    required
                    placeholder="e.g. Clara Gomez"
                    value={formData.fullName}
                    onChange={handleChange}
                    className={`w-full h-10 px-3 rounded-lg border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none ${
                      fieldErrors.fullName ? 'border-rose-500 focus:border-rose-600' : 'border-slate-200 dark:border-slate-700 focus:border-blue-600'
                    }`}
                  />
                  {fieldErrors.fullName && <span className="text-[11px] text-rose-500 mt-1 block">{fieldErrors.fullName}</span>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Date of Birth <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    name="dob"
                    required
                    value={formData.dob}
                    onChange={handleChange}
                    className={`w-full h-10 px-3 rounded-lg border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none ${
                      fieldErrors.dob ? 'border-rose-500 focus:border-rose-600' : 'border-slate-200 dark:border-slate-700 focus:border-blue-600'
                    }`}
                  />
                  {fieldErrors.dob && <span className="text-[11px] text-rose-500 mt-1 block">{fieldErrors.dob}</span>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Gender <span className="text-rose-500">*</span>
                  </label>
                  <select
                    name="gender"
                    value={formData.gender}
                    onChange={handleChange}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Non-Binary">Non-Binary</option>
                    <option value="Prefer not to say">Prefer not to say</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Phone Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    name="phone"
                    required
                    placeholder="+1 (555) 234-5678"
                    value={formData.phone}
                    onChange={handleChange}
                    className={`w-full h-10 px-3 rounded-lg border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none ${
                      fieldErrors.phone ? 'border-rose-500 focus:border-rose-600' : 'border-slate-200 dark:border-slate-700 focus:border-blue-600'
                    }`}
                  />
                  {fieldErrors.phone && <span className="text-[11px] text-rose-500 mt-1 block">{fieldErrors.phone}</span>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Personal Email <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    name="personalEmail"
                    required
                    placeholder="clara@example.com"
                    value={formData.personalEmail}
                    onChange={handleChange}
                    className={`w-full h-10 px-3 rounded-lg border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none ${
                      fieldErrors.personalEmail ? 'border-rose-500 focus:border-rose-600' : 'border-slate-200 dark:border-slate-700 focus:border-blue-600'
                    }`}
                  />
                  {fieldErrors.personalEmail && <span className="text-[11px] text-rose-500 mt-1 block">{fieldErrors.personalEmail}</span>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Residential Address <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="address"
                    required
                    placeholder="742 Evergreen Terrace, Springfield"
                    value={formData.address}
                    onChange={handleChange}
                    className={`w-full h-10 px-3 rounded-lg border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none ${
                      fieldErrors.address ? 'border-rose-500 focus:border-rose-600' : 'border-slate-200 dark:border-slate-700 focus:border-blue-600'
                    }`}
                  />
                  {fieldErrors.address && <span className="text-[11px] text-rose-500 mt-1 block">{fieldErrors.address}</span>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    PIN / Postal Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    name="pinCode"
                    required
                    placeholder="e.g. 500081 or 94103"
                    value={formData.pinCode}
                    onChange={handleChange}
                    className={`w-full h-10 px-3 rounded-lg border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none ${
                      fieldErrors.pinCode ? 'border-rose-500 focus:border-rose-600' : 'border-slate-200 dark:border-slate-700 focus:border-blue-600'
                    }`}
                  />
                  {fieldErrors.pinCode && <span className="text-[11px] text-rose-500 mt-1 block">{fieldErrors.pinCode}</span>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Blood Group <span className="text-rose-500">*</span>
                  </label>
                  <select
                    name="bloodGroup"
                    value={formData.bloodGroup}
                    onChange={handleChange}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 font-semibold"
                  >
                    {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(bg => (
                      <option key={bg} value={bg}>{bg}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                  Emergency Contact
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Contact Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="emergencyContactName"
                      required
                      placeholder="e.g. Jane Gomez"
                      value={formData.emergencyContactName}
                      onChange={handleChange}
                      className={`w-full h-9 px-3 rounded-lg border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none ${
                        fieldErrors.emergencyContactName ? 'border-rose-500 focus:border-rose-600' : 'border-slate-200 dark:border-slate-700 focus:border-blue-600'
                      }`}
                    />
                    {fieldErrors.emergencyContactName && <span className="text-[10px] text-rose-500 mt-1 block">{fieldErrors.emergencyContactName}</span>}
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Phone Number <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="tel"
                      inputMode="tel"
                      name="emergencyContactPhone"
                      required
                      placeholder="+1 (555) 987-6543"
                      value={formData.emergencyContactPhone}
                      onChange={handleChange}
                      className={`w-full h-9 px-3 rounded-lg border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none ${
                        fieldErrors.emergencyContactPhone ? 'border-rose-500 focus:border-rose-600' : 'border-slate-200 dark:border-slate-700 focus:border-blue-600'
                      }`}
                    />
                    {fieldErrors.emergencyContactPhone && <span className="text-[10px] text-rose-500 mt-1 block">{fieldErrors.emergencyContactPhone}</span>}
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Relationship <span className="text-rose-500">*</span>
                    </label>
                    <select
                      name="emergencyContactRelation"
                      required
                      value={formData.emergencyContactRelation}
                      onChange={handleChange}
                      className={`w-full h-9 px-2.5 rounded-lg border bg-white dark:bg-slate-800 text-xs focus:outline-none ${
                        fieldErrors.emergencyContactRelation
                          ? 'border-rose-500 focus:border-rose-600'
                          : 'border-slate-200 dark:border-slate-700 focus:border-blue-600'
                      } ${
                        formData.emergencyContactRelation
                          ? 'text-slate-900 dark:text-white'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      <option value="" className="text-slate-400">Select</option>
                      <option value="Spouse" className="text-slate-900 dark:text-white">Spouse</option>
                      <option value="Parent" className="text-slate-900 dark:text-white">Parent</option>
                      <option value="Sibling" className="text-slate-900 dark:text-white">Sibling</option>
                      <option value="Child" className="text-slate-900 dark:text-white">Child</option>
                      <option value="Friend" className="text-slate-900 dark:text-white">Friend</option>
                      <option value="Other" className="text-slate-900 dark:text-white">Other</option>
                    </select>
                    {fieldErrors.emergencyContactRelation && <span className="text-[10px] text-rose-500 mt-1 block">{fieldErrors.emergencyContactRelation}</span>}
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="flex flex-col gap-4 animate-in fade-in">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Section 2 — Employment Information
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Employee ID <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="employeeId"
                    required
                    value={formData.employeeId}
                    onChange={handleChange}
                    className={`w-full h-10 px-3 rounded-lg border bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-mono focus:outline-none ${
                      fieldErrors.employeeId ? 'border-rose-500 focus:border-rose-600' : 'border-slate-200 dark:border-slate-700 focus:border-blue-600'
                    }`}
                  />
                  {fieldErrors.employeeId && <span className="text-[11px] text-rose-500 mt-1 block">{fieldErrors.employeeId}</span>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Role <span className="text-rose-500">*</span>
                  </label>
                  <select
                    name="role"
                    required
                    value={formData.role}
                    onChange={handleChange}
                    className={`w-full h-10 px-3 rounded-lg border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-semibold focus:outline-none ${
                      fieldErrors.role ? 'border-rose-500 focus:border-rose-600' : 'border-slate-200 dark:border-slate-700 focus:border-blue-600'
                    }`}
                  >
                    <option value="EMPLOYEE">Employee</option>
                    <option value="HR">HR</option>
                    <option value="Manager">Manager</option>
                    <option value="Team Lead">Team Lead</option>
                  </select>
                  {fieldErrors.role && <span className="text-[11px] text-rose-500 mt-1 block">{fieldErrors.role}</span>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Department <span className="text-rose-500">*</span>
                  </label>
                  <select
                    name="department"
                    required
                    value={formData.department}
                    onChange={handleChange}
                    className={`w-full h-10 px-3 rounded-lg border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none ${
                      fieldErrors.department ? 'border-rose-500 focus:border-rose-600' : 'border-slate-200 dark:border-slate-700 focus:border-blue-600'
                    }`}
                  >
                    <option value="Engineering">Engineering</option>
                    <option value="Human Resources">Human Resources</option>
                    <option value="Product">Product</option>
                    <option value="Product & Design">Product & Design</option>
                    <option value="People & HR">People & HR</option>
                    <option value="QA & Cloud">QA & Cloud</option>
                    <option value="Sales & Revenue">Sales & Revenue</option>
                    <option value="Operations">Operations</option>
                    <option value="Marketing">Marketing</option>
                    <option value="Finance">Finance</option>
                  </select>
                  {fieldErrors.department && <span className="text-[11px] text-rose-500 mt-1 block">{fieldErrors.department}</span>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Designation <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="designation"
                    required
                    placeholder="e.g. Senior Frontend Engineer"
                    value={formData.designation}
                    onChange={handleChange}
                    className={`w-full h-10 px-3 rounded-lg border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none ${
                      fieldErrors.designation ? 'border-rose-500 focus:border-rose-600' : 'border-slate-200 dark:border-slate-700 focus:border-blue-600'
                    }`}
                  />
                  {fieldErrors.designation && <span className="text-[11px] text-rose-500 mt-1 block">{fieldErrors.designation}</span>}
                </div>
                <div className="relative" ref={managerDropdownRef}>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Reporting Manager <span className="text-rose-500">*</span>
                  </label>
                  <div
                    className={`w-full h-10 rounded-lg border bg-white dark:bg-slate-800 text-xs flex items-center justify-between overflow-hidden transition-colors ${
                      fieldErrors.manager
                        ? 'border-rose-500'
                        : managerDropdownOpen
                        ? 'border-blue-600'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setManagerDropdownOpen((prev) => !prev)}
                      className={`flex-1 h-full px-3 text-left truncate focus:outline-none ${
                        formData.manager
                          ? 'text-slate-900 dark:text-white'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {formData.manager || (loadingManagers ? 'Loading managers...' : 'Select')}
                    </button>
                    <button
                      type="button"
                      title="Search managers"
                      onClick={() => {
                        setManagerDropdownOpen(true);
                        setTimeout(() => managerSearchInputRef.current?.focus(), 0);
                      }}
                      className="h-full px-2.5 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 border-l border-slate-100 dark:border-slate-700/80 flex items-center justify-center transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px]">search</span>
                    </button>
                    <button
                      type="button"
                      aria-label="Toggle managers dropdown"
                      onClick={() => setManagerDropdownOpen((prev) => !prev)}
                      className="h-full pr-2.5 pl-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center justify-center transition-colors"
                    >
                      <span
                        className={`material-symbols-outlined text-[18px] transition-transform ${
                          managerDropdownOpen ? 'rotate-180' : ''
                        }`}
                      >
                        expand_more
                      </span>
                    </button>
                  </div>

                  {managerDropdownOpen && (
                    <div className="absolute left-0 right-0 mt-1.5 z-50 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg overflow-hidden">
                      <div className="p-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1.5">
                        <div className="relative flex-1">
                          <span className="material-symbols-outlined text-[15px] text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                            search
                          </span>
                          <input
                            ref={managerSearchInputRef}
                            type="text"
                            value={managerSearch}
                            onChange={(e) => setManagerSearch(e.target.value)}
                            placeholder="Search manager name..."
                            className="w-full h-8 pl-8 pr-7 rounded-[8px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                          />
                          {managerSearch && (
                            <button
                              type="button"
                              onClick={() => {
                                setManagerSearch('');
                                managerSearchInputRef.current?.focus();
                              }}
                              aria-label="Clear search"
                              className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                            >
                              <span className="material-symbols-outlined text-[14px]">close</span>
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => managerSearchInputRef.current?.focus()}
                          className="h-8 px-2.5 rounded-[8px] bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors"
                        >
                          <span className="material-symbols-outlined text-[14px]">search</span>
                          <span>Search</span>
                        </button>
                      </div>

                      <div className="max-h-44 overflow-y-auto py-1">
                        {loadingManagers ? (
                          <div className="px-3 py-3 text-center text-xs text-slate-400">
                            Loading managers...
                          </div>
                        ) : filteredManagers.length === 0 ? (
                          <div className="px-3 py-3 text-center text-xs text-slate-400">
                            No managers found matching &ldquo;{managerSearch}&rdquo;
                          </div>
                        ) : (
                          filteredManagers.map((mgr) => {
                            const isSelected = formData.manager === mgr.name;
                            return (
                              <button
                                key={mgr._id}
                                type="button"
                                onClick={() => handleSelectManager(mgr.name)}
                                className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                                  isSelected
                                    ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-semibold'
                                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                                }`}
                              >
                                <span className="truncate">
                                  {mgr.name}
                                  {mgr.department && (
                                    <span className="ml-1.5 text-[11px] font-normal text-slate-400">
                                      ({mgr.department})
                                    </span>
                                  )}
                                </span>
                                {isSelected && (
                                  <span className="material-symbols-outlined text-[16px] text-blue-600 dark:text-blue-400 shrink-0">
                                    check
                                  </span>
                                )}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}

                  {fieldErrors.manager && <span className="text-[11px] text-rose-500 mt-1 block">{fieldErrors.manager}</span>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Joining Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    name="joiningDate"
                    required
                    value={formData.joiningDate}
                    onChange={handleChange}
                    className={`w-full h-10 px-3 rounded-lg border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none ${
                      fieldErrors.joiningDate ? 'border-rose-500 focus:border-rose-600' : 'border-slate-200 dark:border-slate-700 focus:border-blue-600'
                    }`}
                  />
                  {fieldErrors.joiningDate && <span className="text-[11px] text-rose-500 mt-1 block">{fieldErrors.joiningDate}</span>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Employment Type <span className="text-rose-500">*</span>
                  </label>
                  <select
                    name="employmentType"
                    required
                    value={formData.employmentType}
                    onChange={handleChange}
                    className={`w-full h-10 px-3 rounded-lg border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none ${
                      fieldErrors.employmentType ? 'border-rose-500 focus:border-rose-600' : 'border-slate-200 dark:border-slate-700 focus:border-blue-600'
                    }`}
                  >
                    <option value="Full-Time">Full-Time</option>
                    <option value="Part-Time">Part-Time</option>
                    <option value="Contract">Contract</option>
                    <option value="Intern">Intern</option>
                  </select>
                  {fieldErrors.employmentType && <span className="text-[11px] text-rose-500 mt-1 block">{fieldErrors.employmentType}</span>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Work Location <span className="text-rose-500">*</span>
                  </label>
                  <select
                    name="workLocation"
                    required
                    value={formData.workLocation}
                    onChange={handleChange}
                    className={`w-full h-10 px-3 rounded-lg border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none ${
                      fieldErrors.workLocation ? 'border-rose-500 focus:border-rose-600' : 'border-slate-200 dark:border-slate-700 focus:border-blue-600'
                    }`}
                  >
                    <option value="In-Office (HQ)">In-Office (HQ)</option>
                    <option value="Hybrid">Hybrid</option>
                    <option value="Remote">Remote</option>
                  </select>
                  {fieldErrors.workLocation && <span className="text-[11px] text-rose-500 mt-1 block">{fieldErrors.workLocation}</span>}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="flex flex-col gap-4 animate-in fade-in">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Section 3 — Account Access
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Company Email <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    name="workEmail"
                    required
                    value={formData.workEmail}
                    onChange={handleChange}
                    className={`w-full h-10 px-3 rounded-lg border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-mono focus:outline-none ${
                      fieldErrors.workEmail ? 'border-rose-500 focus:border-rose-600' : 'border-slate-200 dark:border-slate-700 focus:border-blue-600'
                    }`}
                  />
                  {fieldErrors.workEmail && <span className="text-[11px] text-rose-500 mt-1 block">{fieldErrors.workEmail}</span>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Username / Access ID <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="username"
                    required
                    value={formData.username}
                    onChange={handleChange}
                    className={`w-full h-10 px-3 rounded-lg border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-mono focus:outline-none ${
                      fieldErrors.username ? 'border-rose-500 focus:border-rose-600' : 'border-slate-200 dark:border-slate-700 focus:border-blue-600'
                    }`}
                  />
                  {fieldErrors.username && <span className="text-[11px] text-rose-500 mt-1 block">{fieldErrors.username}</span>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Account Status <span className="text-rose-500">*</span>
                  </label>
                  <select
                    name="accessStatus"
                    required
                    value={formData.accessStatus}
                    onChange={handleChange}
                    className={`w-full h-10 px-3 rounded-lg border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none ${
                      fieldErrors.accessStatus ? 'border-rose-500 focus:border-rose-600' : 'border-slate-200 dark:border-slate-700 focus:border-blue-600'
                    }`}
                  >
                    <option value="Enabled">Enabled (Active)</option>
                    <option value="Invited">Invite Sent (Pending Activation)</option>
                    <option value="Suspended">Suspended</option>
                  </select>
                  {fieldErrors.accessStatus && <span className="text-[11px] text-rose-500 mt-1 block">{fieldErrors.accessStatus}</span>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Annual Base Salary ($) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    name="salary"
                    required
                    min="1"
                    value={formData.salary}
                    onChange={handleChange}
                    className={`w-full h-10 px-3 rounded-lg border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none ${
                      fieldErrors.salary ? 'border-rose-500 focus:border-rose-600' : 'border-slate-200 dark:border-slate-700 focus:border-blue-600'
                    }`}
                  />
                  {fieldErrors.salary && <span className="text-[11px] text-rose-500 mt-1 block">{fieldErrors.salary}</span>}
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="flex flex-col gap-4 animate-in fade-in">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Section 4 — Documents & Identification
              </h4>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Profile Photo <span className="text-rose-500">*</span>
                </label>
                <div className={`flex items-center gap-3.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border ${
                  fieldErrors.profilePhoto ? 'border-rose-500' : 'border-slate-200 dark:border-slate-700'
                }`}>
                  <Avatar src={formData.profilePhoto} name={formData.fullName || 'New Employee'} size="md" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition-colors flex items-center gap-1.5 shadow-2xs">
                        <span className="material-symbols-outlined text-[15px]">upload</span>
                        <span>{formData.profilePhoto ? 'Change Photo' : 'Upload Photo'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            if (!file.type.startsWith('image/')) {
                              showToast('Please select an image file (PNG, JPG, etc.).', 'error');
                              return;
                            }
                            const reader = new FileReader();
                            reader.onload = () => {
                              setFormData(prev => ({ ...prev, profilePhoto: reader.result }));
                              setFieldErrors(prev => ({ ...prev, profilePhoto: '' }));
                            };
                            reader.readAsDataURL(file);
                          }}
                        />
                      </label>
                      {formData.profilePhoto && (
                        <button
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, profilePhoto: '' }))}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-rose-500 hover:border-rose-300 text-xs font-medium transition-colors"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <span className="block text-[11px] text-slate-400 mt-1">
                      Upload an employee photo (PNG, JPG, etc.).
                    </span>
                  </div>
                </div>
                {fieldErrors.profilePhoto && <span className="text-[11px] text-rose-500 mt-1 block">{fieldErrors.profilePhoto}</span>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Identity Document Type <span className="text-rose-500">*</span>
                  </label>
                  <select
                    name="documentType"
                    required
                    value={formData.documentType}
                    onChange={handleChange}
                    className={`w-full h-10 px-3 rounded-lg border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none font-semibold ${
                      fieldErrors.documentType ? 'border-rose-500 focus:border-rose-600' : 'border-slate-200 dark:border-slate-700 focus:border-blue-600'
                    }`}
                  >
                    <option value="National ID / Aadhaar">National ID / Aadhaar</option>
                    <option value="Passport">Passport</option>
                    <option value="Driving License">Driving License</option>
                    <option value="PAN Card">PAN Card</option>
                    <option value="Voter ID">Voter ID</option>
                  </select>
                  {fieldErrors.documentType && <span className="text-[11px] text-rose-500 mt-1 block">{fieldErrors.documentType}</span>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Document ID / Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="documentId"
                    required
                    placeholder="e.g. A12345678 or 12-digit UID"
                    value={formData.documentId}
                    onChange={handleChange}
                    className={`w-full h-10 px-3 rounded-lg border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none ${
                      fieldErrors.documentId ? 'border-rose-500 focus:border-rose-600' : 'border-slate-200 dark:border-slate-700 focus:border-blue-600'
                    }`}
                  />
                  {fieldErrors.documentId && <span className="text-[11px] text-rose-500 mt-1 block">{fieldErrors.documentId}</span>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Government ID Reference / Attachment <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="idDocumentName"
                    required
                    placeholder="Passport / State ID # 49204..."
                    value={formData.idDocumentName}
                    onChange={handleChange}
                    className={`w-full h-10 px-3 rounded-lg border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none ${
                      fieldErrors.idDocumentName ? 'border-rose-500 focus:border-rose-600' : 'border-slate-200 dark:border-slate-700 focus:border-blue-600'
                    }`}
                  />
                  {fieldErrors.idDocumentName && <span className="text-[11px] text-rose-500 mt-1 block">{fieldErrors.idDocumentName}</span>}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Employment Contract Reference <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="employmentContractName"
                    required
                    placeholder="Contract-2026-HQ.pdf"
                    value={formData.employmentContractName}
                    onChange={handleChange}
                    className={`w-full h-10 px-3 rounded-lg border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none ${
                      fieldErrors.employmentContractName ? 'border-rose-500 focus:border-rose-600' : 'border-slate-200 dark:border-slate-700 focus:border-blue-600'
                    }`}
                  />
                  {fieldErrors.employmentContractName && <span className="text-[11px] text-rose-500 mt-1 block">{fieldErrors.employmentContractName}</span>}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
          <button
            type="button"
            onClick={() => step > 1 ? setStep(step - 1) : resetAndClose()}
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {step === 1 ? 'Cancel' : 'Back'}
          </button>

          <button
            type="button"
            onClick={handleNext}
            disabled={submitting}
            className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            {submitting ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                <span>Saving to Database...</span>
              </>
            ) : step === 4 ? (
              <>
                <span className="material-symbols-outlined text-[16px]">check</span>
                <span>Complete Onboarding</span>
              </>
            ) : (
              <>
                <span>Continue</span>
                <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AddEmployeeModal;
