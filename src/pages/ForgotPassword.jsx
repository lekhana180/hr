import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authAPI } from '../services/api';
import { PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH, validatePassword } from '../utils/passwordValidator';
import PasswordRequirements from '../components/PasswordRequirements';

const ForgotPassword = () => {
  const [searchParams] = useSearchParams();
  const resetToken = searchParams.get('token');
  const resetEmail = searchParams.get('email') || '';
  const portal = searchParams.get('portal');
  const signInPath = portal === 'manager'
    ? '/manager-login'
    : portal === 'team-lead'
      ? '/team-lead-login'
      : '/login';

  const [email, setEmail] = useState(() => searchParams.get('email') || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRequestReset = async (e) => {
    e.preventDefault();
    if (!email) return;
    setLoading(true);
    setError('');
    try {
      await authAPI.forgotPassword(email);
      setSubmitted(true);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to process password reset.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async (e) => {
    e.preventDefault();
    const validation = validatePassword(newPassword, confirmPassword);
    if (!validation.valid) {
      setError(validation.message);
      return;
    }

    setLoading(true);
    setError('');
    try {
      await authAPI.resetPassword({
        email: resetEmail || email,
        token: resetToken,
        newPassword,
        confirmPassword
      });
      setResetSuccess(true);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Invalid or expired reset token.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4 lg:p-10">
      <div className="w-full max-w-4xl bg-[#0F172A] border border-slate-800 rounded-3xl shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[520px]">
        {/* Left Navy Panel matching screenshot */}
        <div className="lg:col-span-5 bg-[#0A1128] p-8 lg:p-10 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-800 relative">
          <div className="flex flex-col gap-10">
            {/* Brand Header */}
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md">
                <span className="material-symbols-outlined text-[20px]">diversity_3</span>
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-white text-base tracking-tight leading-none">
                  AI Samrat
                </span>
                <span className="text-[11px] text-slate-400 mt-1">People & Workforce Management</span>
              </div>
            </div>

            {/* Headline */}
            <div className="flex flex-col gap-3 my-auto">
              <h1 className="text-3xl font-extrabold text-white tracking-tight leading-tight">
                Recover account access.
              </h1>
              <p className="text-xs text-slate-400 leading-relaxed">
                Enter your work email and we will send a one-time reset link tied to your role directory.
              </p>
            </div>
          </div>

          {/* Left Footer */}
          <div className="pt-6 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500 font-medium">
            <span>AI Samrat</span>
            <span>v4.2</span>
          </div>
        </div>

        {/* Right White Card Panel matching screenshot */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 p-8 lg:p-12 flex flex-col justify-center">
          <div className="max-w-md mx-auto w-full flex flex-col gap-6">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {resetToken ? 'Reset Your Password' : 'Forgot your password?'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {resetToken
                  ? 'Enter your new secure password below.'
                  : 'We will email a 15-minute reset link to your work address.'}
              </p>
            </div>

            {error && (
              <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-xl text-red-700 dark:text-red-400 text-xs font-medium">
                {error}
              </div>
            )}

            {resetSuccess ? (
              <div className="p-5 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-2xl flex flex-col items-center text-center gap-3">
                <span className="material-symbols-outlined text-emerald-600 text-[32px]">check_circle</span>
                <span className="font-bold text-sm text-emerald-900 dark:text-emerald-200">
                  Password Reset Complete
                </span>
                <p className="text-xs text-emerald-700 dark:text-emerald-400">
                  Your password has been securely updated. You can now sign in to AI Samrat.
                </p>
                <Link
                  to={signInPath}
                  className="mt-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl shadow-sm transition-colors"
                >
                  Sign In to AI Samrat
                </Link>
              </div>
            ) : submitted ? (
              <div className="p-5 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-2xl flex flex-col items-center text-center gap-3">
                <span className="material-symbols-outlined text-blue-600 text-[32px]">mark_email_read</span>
                <span className="font-bold text-sm text-slate-900 dark:text-white">
                  Reset Link Dispatched
                </span>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  If an account exists for <strong className="font-mono">{email}</strong>, a one-time password reset link has been dispatched to your inbox.
                </p>
                <Link
                  to={signInPath}
                  className="text-blue-600 hover:underline font-semibold text-xs mt-2"
                >
                  Back to Sign In
                </Link>
              </div>
            ) : resetToken ? (
              /* Token Reset Form */
              <form onSubmit={handleConfirmReset} className="flex flex-col gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="new-password"
                      className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      New Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                      aria-pressed={showNewPassword}
                      className="text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-medium"
                    >
                      {showNewPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  <input
                    id="new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={PASSWORD_MIN_LENGTH}
                    maxLength={PASSWORD_MAX_LENGTH}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="confirm-new-password"
                      className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Confirm New Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      aria-pressed={showConfirmPassword}
                      className="text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-medium"
                    >
                      {showConfirmPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  <input
                    id="confirm-new-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={PASSWORD_MIN_LENGTH}
                    maxLength={PASSWORD_MAX_LENGTH}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                  />
                </div>

                <PasswordRequirements
                  password={newPassword}
                  confirmPassword={confirmPassword}
                />

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl transition-all shadow-md shadow-blue-600/20 flex items-center justify-center gap-2 mt-2 disabled:opacity-50"
                >
                  {loading ? 'Updating Password...' : 'Save New Password'}
                </button>
              </form>
            ) : (
              /* Request Reset Form */
              <form onSubmit={handleRequestReset} className="flex flex-col gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Work Email
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">
                      mail
                    </span>
                    <input
                      type="email"
                      required
                      autoFocus
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Marcus@example.com"
                      className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl transition-all shadow-md shadow-blue-600/20 flex items-center justify-center gap-2 mt-2 disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[18px]">send</span>
                  <span>{loading ? 'Sending...' : 'Send Reset Link'}</span>
                </button>
              </form>
            )}

            <div className="text-center pt-2 text-xs text-slate-500">
              Remembered it?{' '}
              <Link to={signInPath} className="text-blue-600 font-semibold hover:underline">
                Back to Sign In
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;
