import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authAPI, resolveAssetUrl } from '../services/api';
import WorkforceIllustration from '../components/WorkforceIllustration';
import { getRoleDashboardPath } from '../utils/roleRouting';

const Login = ({ managerOnly = false, teamLeadOnly = false }) => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [checkingSetup, setCheckingSetup] = useState(true);
  const [hasRegisteredCompany, setHasRegisteredCompany] = useState(true);
  const [companyBranding, setCompanyBranding] = useState({
    name: '',
    logo: ''
  });

  useEffect(() => {
    authAPI.getCompany()
      .then(res => {
        if (res.data?.success) {
          const registered = Boolean(res.data.hasCompany && res.data.company && res.data.company.name);
          setHasRegisteredCompany(registered);
          if (res.data.company) {
            setCompanyBranding({
              name: res.data.company.name || '',
              logo: res.data.company.logo || ''
            });
          }
        }
      })
      .catch(() => {
        setHasRegisteredCompany(true);
      })
      .finally(() => {
        setCheckingSetup(false);
      });
  }, []);

  const handleSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!email || !password) {
      setError('Please enter your work email and password.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const user = await login(email, password);
      // Automatically route to the dashboard matching the authenticated user's role
      navigate(getRoleDashboardPath(user?.role), { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to sign in. Please verify your credentials and try again.');
    } finally {
      setLoading(false);
    }
  };

  // 1. First-time landing screen when no company is registered yet
  if (!checkingSetup && !hasRegisteredCompany) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center items-center p-4">
        <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-8 flex flex-col items-center text-center gap-6">
          <div className="w-16 h-16 rounded-2xl bg-blue-600 flex items-center justify-center text-white shadow-lg shadow-blue-600/30">
            <span className="material-symbols-outlined text-[32px]">domain</span>
          </div>

          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Welcome to HRMS
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-sm">
              Welcome to your organization's human resources management platform. Get started by registering your company and setting up your primary administrator account.
            </p>
          </div>

          <button
            onClick={() => navigate('/register')}
            className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-xl transition-all shadow-md shadow-blue-600/25 flex items-center justify-center gap-2 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">add_business</span>
            <span>Register Company</span>
          </button>
        </div>
      </div>
    );
  }

  const portalTitle = managerOnly
    ? 'Manager Portal'
    : teamLeadOnly
      ? 'Team Lead Portal'
      : (companyBranding.name ? `Sign In to ${companyBranding.name}` : 'Sign In to HRMS');

  return (
    <div className="w-screen h-screen min-h-screen overflow-hidden bg-slate-50 dark:bg-[#070B14] text-slate-800 dark:text-slate-100 flex flex-col md:flex-row antialiased transition-colors relative">

      {/* ── Left Half: Full-Bleed Showcase with Animated Illustration ── */}
      <div className="hidden md:flex md:w-1/2 lg:w-[54%] xl:w-[56%] h-full bg-slate-100/70 dark:bg-[#070B14] border-r border-slate-200 dark:border-slate-800/80 shrink-0 relative transition-colors overflow-hidden">
        <WorkforceIllustration />
      </div>

      {/* ── Right Half: Dedicated Auth Chamber ── */}
      <div className="w-full md:w-1/2 lg:w-[46%] xl:w-[44%] h-full flex items-center justify-center p-6 sm:p-8 lg:p-12 overflow-y-auto relative">
        <div className="w-full max-w-md bg-white dark:bg-slate-900/95 border border-slate-200/90 dark:border-slate-800 rounded-3xl shadow-xl backdrop-blur-xl p-7 sm:p-9 flex flex-col gap-5 my-auto">

          {/* Brand Logo & Title */}
          <div className="flex flex-col items-center text-center gap-1.5">
            {companyBranding.logo ? (
              <div className="w-14 h-14 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center p-1.5 shadow-md">
                <img src={resolveAssetUrl(companyBranding.logo)} alt={companyBranding.name || 'Organization'} className="w-full h-full object-contain" />
              </div>
            ) : (
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 via-purple-600 to-blue-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/30">
                <span className="material-symbols-outlined text-[24px]">diversity_3</span>
              </div>
            )}
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-1">
              {portalTitle}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {managerOnly
                ? 'Sign in to access your department approvals and team metrics.'
                : teamLeadOnly
                  ? 'Sign in to manage sprint tasks, availability, and timesheets.'
                  : 'Enter your work credentials to access your dashboard.'}
            </p>
          </div>

          {error && (
            <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-rose-700 dark:text-rose-300 text-xs font-medium flex items-start gap-2">
              <span className="material-symbols-outlined text-[17px] text-rose-600 dark:text-rose-400 shrink-0 mt-0.5">error</span>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {managerOnly
                  ? 'Manager Work Email or Employee ID'
                  : teamLeadOnly
                    ? 'Team Lead Work Email or Employee ID'
                    : 'Work Email or Employee ID'}
              </label>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3.5 top-3 text-[18px] text-slate-400 pointer-events-none">mail</span>
                <input
                  type="text"
                  required
                  autoFocus
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full h-11 pl-11 pr-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 text-xs text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Password</label>
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline font-medium cursor-pointer"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3.5 top-3 text-[18px] text-slate-400 pointer-events-none">lock</span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full h-11 pl-11 pr-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 text-xs text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600"
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300 cursor-pointer"
                />
                <span className="text-slate-600 dark:text-slate-400">Remember me</span>
              </label>
              <Link
                to={managerOnly ? '/forgot-password?portal=manager' : teamLeadOnly ? '/forgot-password?portal=team-lead' : '/forgot-password'}
                className="text-indigo-600 dark:text-indigo-400 hover:underline font-semibold"
              >
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 bg-gradient-to-r from-indigo-600 via-indigo-500 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-semibold text-xs rounded-xl shadow-md shadow-indigo-600/25 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
              ) : (
                <>
                  <span>{managerOnly ? 'Sign In to Manager Portal' : teamLeadOnly ? 'Sign In to Team Lead Portal' : 'Sign In to Dashboard'}</span>
                  <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                </>
              )}
            </button>
          </form>

          {managerOnly || teamLeadOnly ? (
            <div className="text-center pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              Not a {managerOnly ? 'Manager' : 'Team Lead'}?{' '}
              <Link to="/login" className="text-indigo-600 dark:text-indigo-400 font-bold hover:underline">
                Standard Sign In →
              </Link>
            </div>
          ) : (
            <div className="text-center pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex flex-col gap-1.5">
              <div>
                New organization?{' '}
                <Link to="/register" className="text-indigo-600 dark:text-indigo-400 font-bold hover:underline">
                  Register Workspace →
                </Link>
              </div>
              <div className="text-[11px] text-slate-400 flex justify-center gap-3 pt-1">
                <Link to="/manager-login" className="hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline">
                  Manager Sign In
                </Link>
                <span>·</span>
                <Link to="/team-lead-login" className="hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline">
                  Team Lead Sign In
                </Link>
              </div>
            </div>
          )}

        </div>
      </div>

    </div>
  );
};

export default Login;
