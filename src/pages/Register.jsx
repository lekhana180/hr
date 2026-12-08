import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  PASSWORD_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,
  validatePassword,
  getPasswordStrength
} from '../utils/passwordValidator';
import PasswordRequirements from '../components/PasswordRequirements';
import WorkforceIllustration from '../components/WorkforceIllustration';
import {
  COUNTRY_CODES,
  getCountryPhoneRule,
  getPhoneLengthForCountryCode,
  hasAlphabets,
  sanitizeLocalPhoneInput,
  validatePhoneNumber
} from '../utils/phoneValidator';
import { sanitizePersonNameInput, validatePersonName } from '../utils/inputSanitizer';

const extractErrorMessage = (err) => {
  if (!err) return 'Something went wrong while creating your account. Please try again.';

  const serverMsg = err.response?.data?.message || err.response?.data?.error || err.response?.data?.detail;
  if (serverMsg && typeof serverMsg === 'string') {
    return serverMsg;
  }

  if (err.response?.status === 409) {
    return 'This work email is already registered. Please sign in or use another email.';
  }
  if (err.response?.status === 400) {
    return 'Invalid registration details. Please check all required fields and try again.';
  }
  if (err.response?.status >= 500) {
    return 'Unable to connect to the server. Please try again in a few moments.';
  }

  if (err.code === 'ERR_NETWORK' || (!err.response && err.message?.toLowerCase().includes('network'))) {
    return 'Unable to connect to the server. Please check your internet connection.';
  }

  if (err.message && typeof err.message === 'string' && !err.message.includes('status code')) {
    return err.message;
  }

  return 'Something went wrong while creating your account. Please try again.';
};

const CURRENCY_OPTIONS = [
  { code: 'USD', symbol: '$', label: 'USD ($) — US Dollar' },
  { code: 'INR', symbol: '₹', label: 'INR (₹) — Indian Rupee' },
  { code: 'EUR', symbol: '€', label: 'EUR (€) — Euro' },
  { code: 'GBP', symbol: '£', label: 'GBP (£) — British Pound' },
  { code: 'AED', symbol: 'AED', label: 'AED (AED) — UAE Dirham' },
  { code: 'CAD', symbol: '$', label: 'CAD ($) — Canadian Dollar' },
  { code: 'AUD', symbol: '$', label: 'AUD ($) — Australian Dollar' },
  { code: 'SGD', symbol: '$', label: 'SGD ($) — Singapore Dollar' },
  { code: 'SAR', symbol: 'SAR', label: 'SAR (SAR) — Saudi Riyal' },
  { code: 'JPY', symbol: '¥', label: 'JPY (¥) — Japanese Yen' }
];

const Register = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [accountType, setAccountType] = useState('company');

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    countryCode: '+91',
    phone: '',
    companyName: '',
    companyEmailDomain: '',
    currency: 'USD',
    currencySymbol: '$',
    password: '',
    confirmPassword: '',
    role: 'ADMIN',
    agreeTerms: false
  });

  const [logoPreview, setLogoPreview] = useState('');
  const [logoBase64, setLogoBase64] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const activeCountryRule = getCountryPhoneRule(formData.countryCode);
  const maxPhoneDigits = getPhoneLengthForCountryCode(formData.countryCode);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (name === 'countryCode') {
      const nextMax = getPhoneLengthForCountryCode(value);
      setFormData(prev => ({
        ...prev,
        countryCode: value,
        phone: sanitizeLocalPhoneInput(prev.phone, nextMax)
      }));
      setFieldErrors(prev => ({ ...prev, phone: '' }));
      if (error) setError('');
      return;
    }

    if (name === 'name') {
      const hasInvalidNameChars = /[^a-zA-Z\s.'-]/.test(value);
      const cleanName = sanitizePersonNameInput(value);
      setFormData(prev => ({ ...prev, name: cleanName }));
      setFieldErrors(prev => ({
        ...prev,
        name: hasInvalidNameChars ? 'Full name must contain letters only (no code or special symbols).' : ''
      }));
      if (error) setError('');
      return;
    }

    if (name === 'phone') {
      const containedInvalid = hasAlphabets(value) || /[^\d\s-]/.test(value);
      const rawDigits = String(value || '').replace(/\D/g, '');
      const exceededLength = rawDigits.length > maxPhoneDigits;
      const digitsOnly = sanitizeLocalPhoneInput(value, maxPhoneDigits);
      setFormData(prev => ({ ...prev, phone: digitsOnly }));
      setFieldErrors(prev => ({
        ...prev,
        phone: containedInvalid
          ? 'Phone number must contain digits only (letters are not allowed).'
          : exceededLength
            ? `Maximum ${maxPhoneDigits} digits allowed for ${formData.countryCode}.`
            : ''
      }));
      if (error) setError('');
      return;
    }

    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
    if (fieldErrors[name]) {
      setFieldErrors(prev => ({ ...prev, [name]: '' }));
    }
    if (error) setError('');
  };

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate type: PNG, JPG/JPEG, WebP
    const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setFieldErrors(prev => ({
        ...prev,
        logo: 'Please upload a PNG, JPG, or WebP image.'
      }));
      return;
    }

    // Validate size: 5MB limit
    if (file.size > 5 * 1024 * 1024) {
      setFieldErrors(prev => ({
        ...prev,
        logo: 'Logo file size exceeds the 5MB limit.'
      }));
      return;
    }

    setFieldErrors(prev => ({ ...prev, logo: '' }));

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      setLogoPreview(result);
      setLogoBase64(result);
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = () => {
    setLogoPreview('');
    setLogoBase64('');
  };

  const strength = getPasswordStrength(formData.password);

  const validateForm = () => {
    const errors = {};

    // 1. Organization Name
    if (!formData.companyName.trim()) {
      errors.companyName = 'Organization name is required.';
    } else if (formData.companyName.trim().length < 2) {
      errors.companyName = 'Organization name must be at least 2 characters.';
    }

    // 2. Company Email Domain
    const domainRegex = /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;
    const cleanDomain = formData.companyEmailDomain.trim().toLowerCase().replace(/^@/, '');
    if (!formData.companyEmailDomain.trim()) {
      errors.companyEmailDomain = 'Company email domain is required (e.g. acme.com).';
    } else if (!domainRegex.test(cleanDomain)) {
      errors.companyEmailDomain = 'Please enter a valid company domain (e.g. acme.com).';
    }

    // 3. Full Name
    const nameCheck = validatePersonName(formData.name, 'Administrator full name');
    if (!nameCheck.valid) {
      errors.name = nameCheck.message;
    }

    // 4. Work Email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const cleanEmail = formData.email.trim().toLowerCase();
    if (!formData.email.trim()) {
      errors.email = 'Work email is required.';
    } else if (!emailRegex.test(cleanEmail)) {
      errors.email = 'Please enter a valid work email address.';
    } else if (cleanDomain && !cleanEmail.endsWith(`@${cleanDomain}`)) {
      errors.email = `Work email must use your company domain (@${cleanDomain}).`;
    }

    // 5. Phone validation
    const phoneCheck = validatePhoneNumber(formData.phone, { countryCode: formData.countryCode });
    if (!phoneCheck.valid) {
      errors.phone = phoneCheck.message;
    }

    // 6. Password (7-rule policy)
    const passwordCheck = validatePassword(formData.password, formData.password);
    if (!passwordCheck.valid) {
      errors.password = passwordCheck.message;
    }

    if (!formData.confirmPassword) {
      errors.confirmPassword = 'Please confirm your password.';
    } else if (formData.password !== formData.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    // 7. Terms agreement
    if (!formData.agreeTerms) {
      errors.agreeTerms = 'You must agree to the Terms & Conditions and Privacy Policy.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleCompleteRegistration = async (e) => {
    e.preventDefault();
    if (loading) return;

    setError('');
    if (!validateForm()) return;

    setLoading(true);

    try {
      const cleanDomain = formData.companyEmailDomain.trim().toLowerCase().replace(/^@/, '');
      const cleanPhone = formData.phone.trim().replace(/[\s-]/g, '');

      await register({
        name: formData.name.trim(),
        email: formData.email.trim().toLowerCase(),
        countryCode: formData.countryCode,
        phone: cleanPhone,
        companyName: formData.companyName.trim(),
        companyEmailDomain: cleanDomain,
        currency: formData.currency || 'USD',
        currencySymbol: formData.currencySymbol || '$',
        password: formData.password,
        logo: logoBase64 || '',
        agreeTerms: true,
        confirmPassword: formData.confirmPassword
      });
      navigate('/admin');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden bg-slate-50 dark:bg-[#070B14] flex flex-col md:flex-row font-sans">
      {/* ─────────────────────────────────────────────────────────────
          LEFT PANEL: Full-Bleed Animated Workforce Illustration
         ───────────────────────────────────────────────────────────── */}
      <div className="hidden md:flex md:w-1/2 lg:w-[48%] xl:w-[50%] h-full bg-slate-100/70 dark:bg-[#070B14] border-r border-slate-200 dark:border-slate-800/80 shrink-0 relative transition-colors overflow-hidden">
        <WorkforceIllustration />
      </div>

      {/* ─────────────────────────────────────────────────────────────
          MOBILE HEADER (< 768px)
         ───────────────────────────────────────────────────────────── */}
      <div className="md:hidden flex items-center justify-between px-5 py-3.5 bg-[#0A1128] border-b border-slate-800 text-white shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-sm">
            <span className="material-symbols-outlined text-[18px]">diversity_3</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-sm tracking-tight">PeopleOS HRMS</span>
          </div>
        </div>
        <Link to="/login" className="text-xs text-blue-400 font-semibold hover:underline">
          Sign In
        </Link>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          RIGHT REGISTRATION PANEL
         ───────────────────────────────────────────────────────────── */}
      <main className="flex-1 h-full overflow-y-auto bg-white dark:bg-slate-900 flex flex-col justify-between">
        <div className="w-full max-w-xl mx-auto py-8 sm:py-10 px-5 sm:px-8 lg:px-12 flex flex-col gap-6">
          {/* Header */}
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-[11px] font-semibold mb-2">
              <span className="material-symbols-outlined text-[14px]">shield_person</span>
              <span>Organization Setup</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Register Organization & Administrator
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Set up your company workspace and your primary <strong>Administrator</strong> account.
            </p>
          </div>

          {/* User-friendly Error Alert */}
          {error && (
            <div className="p-3.5 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-xl text-red-700 dark:text-red-400 text-xs font-medium flex items-start gap-2.5 animate-in fade-in">
              <span className="material-symbols-outlined text-[18px] text-red-600 dark:text-red-400 shrink-0 mt-0.5">
                error
              </span>
              <div className="flex-1">
                <span>{error}</span>
                {error.includes('already registered') && (
                  <div className="mt-1.5">
                    <Link to="/login" className="text-blue-600 dark:text-blue-400 font-semibold underline hover:text-blue-700">
                      Sign in to your account →
                    </Link>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Account Type Toggle Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                setAccountType('company');
                setError('');
              }}
              className={`p-3.5 rounded-xl border text-left flex items-start gap-3 transition-all ${
                accountType === 'company'
                  ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/20 ring-1 ring-blue-600'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
              }`}
            >
              <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]">apartment</span>
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-bold text-slate-900 dark:text-white">Register Organization</span>
                <span className="text-[11px] text-slate-500">Creates company & Admin role</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setAccountType('employee');
                setError('');
              }}
              className={`p-3.5 rounded-xl border text-left flex items-start gap-3 transition-all ${
                accountType === 'employee'
                  ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/20 ring-1 ring-blue-600'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
              }`}
            >
              <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]">person_add</span>
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-bold text-slate-900 dark:text-white">Join as Employee</span>
                <span className="text-[11px] text-slate-500">Invited by HR Administrator</span>
              </div>
            </button>
          </div>

          {accountType === 'employee' ? (
            <div className="p-6 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700/70 flex flex-col gap-4 animate-in fade-in">
              <div className="flex items-center gap-3 pb-2 border-b border-slate-200/80 dark:border-slate-700/60">
                <span className="material-symbols-outlined text-blue-600 text-[22px]">mark_email_read</span>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  Employee Onboarding & Access
                </h3>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Employee accounts are provisioned directly by your company's Administrator or HR Manager.
              </p>

              <div className="p-3.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-400 flex flex-col gap-2">
                <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 font-semibold">
                  <span className="material-symbols-outlined text-[16px] text-emerald-600">check_circle</span>
                  <span>Received an invitation email?</span>
                </div>
                <p className="text-[11px] pl-6 text-slate-500">
                  Your invitation email contains your initial temporary password. Sign in to your workspace, where you will be prompted to set your personal password.
                </p>
              </div>

              <div className="flex flex-col gap-2 pt-2">
                <Link
                  to="/login"
                  className="w-full h-10 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl transition-all shadow-md shadow-blue-600/20 flex items-center justify-center gap-2"
                >
                  <span className="material-symbols-outlined text-[18px]">login</span>
                  <span>Sign In with Credentials</span>
                </Link>

                <Link
                  to="/forgot-password"
                  className="w-full py-2 text-center text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-medium"
                >
                  Forgot or need to reset your password?
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleCompleteRegistration} className="flex flex-col gap-4 animate-in fade-in" noValidate>
              {/* 1. Organization Name & Company Email Domain */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Organization Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="companyName"
                    required
                    value={formData.companyName}
                    onChange={handleChange}
                    placeholder="Enter your organization name"
                    className={`w-full h-10 px-3.5 rounded-xl border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 ${
                      fieldErrors.companyName
                        ? 'border-red-400 focus:border-red-500 focus:ring-red-500'
                        : 'border-slate-200 dark:border-slate-800 focus:border-blue-600 focus:ring-blue-600'
                    }`}
                  />
                  {fieldErrors.companyName && (
                    <span className="text-[11px] text-red-500 mt-1 block">{fieldErrors.companyName}</span>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Company Email Domain <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="companyEmailDomain"
                    required
                    value={formData.companyEmailDomain}
                    onChange={handleChange}
                    placeholder="e.g. acme.com"
                    className={`w-full h-10 px-3.5 rounded-xl border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 ${
                      fieldErrors.companyEmailDomain
                        ? 'border-red-400 focus:border-red-500 focus:ring-red-500'
                        : 'border-slate-200 dark:border-slate-800 focus:border-blue-600 focus:ring-blue-600'
                    }`}
                  />
                  {fieldErrors.companyEmailDomain && (
                    <span className="text-[11px] text-red-500 mt-1 block">{fieldErrors.companyEmailDomain}</span>
                  )}
                </div>
              </div>

              {/* 2. Organization Logo Upload */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Organization Logo <span className="text-slate-400 font-normal">(PNG, JPG, WebP — max 5MB)</span>
                </label>
                <div className="flex items-center gap-3">
                  {logoPreview ? (
                    <div className="relative w-14 h-14 rounded-xl border border-slate-300 dark:border-slate-700 overflow-hidden bg-slate-50 dark:bg-slate-800 p-1 flex items-center justify-center shrink-0">
                      <img src={logoPreview} alt="Organization Logo Preview" className="w-full h-full object-contain" />
                      <button
                        type="button"
                        onClick={handleRemoveLogo}
                        className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center text-[10px] shadow-sm hover:bg-red-700"
                        title="Remove Logo"
                      >
                        ×
                      </button>
                    </div>
                  ) : (
                    <div className="w-14 h-14 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-400 shrink-0">
                      <span className="material-symbols-outlined text-[24px]">image</span>
                    </div>
                  )}

                  <div className="flex-1">
                    <input
                      type="file"
                      id="org-logo-upload"
                      accept="image/png,image/jpeg,image/jpg,image/webp"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                    <label
                      htmlFor="org-logo-upload"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 cursor-pointer transition-colors shadow-2xs"
                    >
                      <span className="material-symbols-outlined text-[16px]">upload_file</span>
                      <span>{logoPreview ? 'Change Logo' : 'Upload Organization Logo'}</span>
                    </label>
                    {fieldErrors.logo && (
                      <span className="text-[11px] text-red-500 mt-1 block">{fieldErrors.logo}</span>
                    )}
                  </div>
                </div>
              </div>

              {/* 3. Administrator Name & Work Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Administrator Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="name"
                    required
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="e.g. Marcus Vance"
                    className={`w-full h-10 px-3.5 rounded-xl border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 ${
                      fieldErrors.name
                        ? 'border-red-400 focus:border-red-500 focus:ring-red-500'
                        : 'border-slate-200 dark:border-slate-800 focus:border-blue-600 focus:ring-blue-600'
                    }`}
                  />
                  {fieldErrors.name && (
                    <span className="text-[11px] text-red-500 mt-1 block">{fieldErrors.name}</span>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Work Email <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    name="email"
                    required
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="Marcus@example.com"
                    className={`w-full h-10 px-3.5 rounded-xl border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 ${
                      fieldErrors.email
                        ? 'border-red-400 focus:border-red-500 focus:ring-red-500'
                        : 'border-slate-200 dark:border-slate-800 focus:border-blue-600 focus:ring-blue-600'
                    }`}
                  />
                  {fieldErrors.email && (
                    <span className="text-[11px] text-red-500 mt-1 block">{fieldErrors.email}</span>
                  )}
                </div>
              </div>

              {/* 4. Country Code Selector + Local Phone Number */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Phone Number
                  </label>
                  <span className="text-[11px] text-slate-400 font-mono">
                    {formData.phone.length}/{maxPhoneDigits} digits
                  </span>
                </div>
                <div className="flex gap-2">
                  {/* Country Code Dropdown */}
                  <div className="relative w-44 shrink-0">
                    <select
                      name="countryCode"
                      value={formData.countryCode}
                      onChange={handleChange}
                      className="w-full h-10 pl-3 pr-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 font-medium appearance-none cursor-pointer"
                    >
                      {COUNTRY_CODES.map((c, i) => (
                        <option key={`${c.code}-${c.country}-${i}`} value={c.code}>
                          {c.flag} {c.code} ({c.country})
                        </option>
                      ))}
                    </select>
                    <span className="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 text-[18px] text-slate-400 pointer-events-none">
                      expand_more
                    </span>
                  </div>

                  {/* Local Phone Number Input */}
                  <div className="flex-1">
                    <input
                      type="tel"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={maxPhoneDigits}
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      placeholder={activeCountryRule?.placeholder || '9876543210'}
                      className={`w-full h-10 px-3.5 rounded-xl border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 ${
                        fieldErrors.phone
                          ? 'border-red-400 focus:border-red-500 focus:ring-red-500'
                          : 'border-slate-200 dark:border-slate-800 focus:border-blue-600 focus:ring-blue-600'
                      }`}
                    />
                  </div>
                </div>
                {fieldErrors.phone && (
                  <span className="text-[11px] text-red-500 mt-1 block">{fieldErrors.phone}</span>
                )}
              </div>

              {/* 5. Currency Selection */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Currency Type <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <select
                    value={formData.currency}
                    onChange={(e) => {
                      const sel = CURRENCY_OPTIONS.find(c => c.code === e.target.value);
                      setFormData(prev => ({
                        ...prev,
                        currency: e.target.value,
                        currencySymbol: sel ? sel.symbol : '$'
                      }));
                    }}
                    className="w-full h-10 pl-3.5 pr-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 font-semibold appearance-none cursor-pointer"
                  >
                    {CURRENCY_OPTIONS.map(c => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-[18px] text-slate-400 pointer-events-none">
                    expand_more
                  </span>
                </div>
              </div>

              {/* 6. Password & Confirm Password (Single Visibility Toggle Each) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Password <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      required
                      value={formData.password}
                      onChange={handleChange}
                      placeholder="••••••••••••"
                      className={`w-full h-10 pl-3.5 pr-10 rounded-xl border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 ${
                        fieldErrors.password
                          ? 'border-red-400 focus:border-red-500 focus:ring-red-500'
                          : 'border-slate-200 dark:border-slate-800 focus:border-blue-600 focus:ring-blue-600'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(prev => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 flex items-center justify-center p-0.5"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        {showPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <span className="text-[11px] text-red-500 mt-1 block">{fieldErrors.password}</span>
                  )}

                  {/* Real-time Password Complexity Checklist */}
                  <div className="mt-2 p-2.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700/60 text-[11px] space-y-1.5">
                    <span className="font-semibold text-slate-700 dark:text-slate-300 block">Password must contain:</span>
                    <div className="grid grid-cols-2 gap-1 text-[11px]">
                      <div className={`flex items-center gap-1 ${/[a-zA-Z]/.test(formData.password) ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-400'}`}>
                        <span className="material-symbols-outlined text-[14px]">{/[a-zA-Z]/.test(formData.password) ? 'check_circle' : 'radio_button_unchecked'}</span>
                        <span>Letter</span>
                      </div>
                      <div className={`flex items-center gap-1 ${/\d/.test(formData.password) ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-400'}`}>
                        <span className="material-symbols-outlined text-[14px]">{/\d/.test(formData.password) ? 'check_circle' : 'radio_button_unchecked'}</span>
                        <span>Number</span>
                      </div>
                      <div className={`flex items-center gap-1 ${/[^a-zA-Z0-9]/.test(formData.password) ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-400'}`}>
                        <span className="material-symbols-outlined text-[14px]">{/[^a-zA-Z0-9]/.test(formData.password) ? 'check_circle' : 'radio_button_unchecked'}</span>
                        <span>Special character</span>
                      </div>
                      <div className={`flex items-center gap-1 ${(formData.password || '').length >= 8 ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-400'}`}>
                        <span className="material-symbols-outlined text-[14px]">{(formData.password || '').length >= 8 ? 'check_circle' : 'radio_button_unchecked'}</span>
                        <span>8+ characters</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Confirm Password <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      name="confirmPassword"
                      required
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      placeholder="••••••••••••"
                      className={`w-full h-10 pl-3.5 pr-10 rounded-xl border bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 ${
                        fieldErrors.confirmPassword
                          ? 'border-red-400 focus:border-red-500 focus:ring-red-500'
                          : 'border-slate-200 dark:border-slate-800 focus:border-blue-600 focus:ring-blue-600'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(prev => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 flex items-center justify-center p-0.5"
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        {showConfirmPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                  {fieldErrors.confirmPassword && (
                    <span className="text-[11px] text-red-500 mt-1 block">{fieldErrors.confirmPassword}</span>
                  )}
                </div>
              </div>

              {/* Password Strength Meter */}
              {formData.password && (
                <div className="flex flex-col gap-1 -mt-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">Password strength</span>
                    <span className={`font-semibold ${
                      strength.label === 'Strong'
                        ? 'text-emerald-600'
                        : strength.label === 'Good'
                          ? 'text-blue-600'
                          : strength.label === 'Fair'
                            ? 'text-amber-500'
                            : 'text-red-500'
                    }`}>
                      {strength.label}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${strength.color} transition-all duration-300`}
                      style={{ width: strength.percent }}
                    ></div>
                  </div>
                </div>
              )}

              <PasswordRequirements
                password={formData.password}
                confirmPassword={formData.confirmPassword}
              />

              {/* 7. Terms & Conditions and Privacy Policy Required Checkbox */}
              <div className="flex flex-col gap-1 pt-1">
                <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-600 dark:text-slate-400 select-none">
                  <input
                    type="checkbox"
                    name="agreeTerms"
                    checked={formData.agreeTerms}
                    onChange={handleChange}
                    className="w-4 h-4 mt-0.5 rounded text-blue-600 focus:ring-blue-500 border-slate-300 cursor-pointer"
                  />
                  <span className="leading-tight">
                    I agree to the{' '}
                    <Link to="/terms" target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 font-semibold underline hover:text-blue-700">
                      Terms & Conditions
                    </Link>{' '}
                    and{' '}
                    <Link to="/privacy-policy" target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 font-semibold underline hover:text-blue-700">
                      Privacy Policy
                    </Link>.
                  </span>
                </label>
                {fieldErrors.agreeTerms && (
                  <span className="text-[11px] text-red-500">{fieldErrors.agreeTerms}</span>
                )}
              </div>

              {/* Submit Button: Must remain disabled until the user agrees */}
              <button
                type="submit"
                disabled={loading || !formData.agreeTerms}
                className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl transition-all shadow-md shadow-blue-600/20 flex items-center justify-center gap-2 mt-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                    <span>Creating Admin Account...</span>
                  </>
                ) : (
                  <>
                    <span>Register Organization</span>
                    <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* Bottom Sign In Link */}
          <div className="text-center pt-2 text-xs text-slate-500 border-t border-slate-100 dark:border-slate-800">
            Already have an account?{' '}
            <Link to="/login" className="text-blue-600 font-semibold hover:underline">
              Sign In
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Register;
