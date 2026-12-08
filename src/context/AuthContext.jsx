import React, { createContext, useContext, useState, useEffect } from 'react';
import { authAPI, API_SERVER_URL } from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(
    localStorage.getItem('aisamrat_token') || localStorage.getItem('peopleos_token')
  );
  const [loading, setLoading] = useState(true);
  const [darkMode, setDarkMode] = useState(
    (localStorage.getItem('aisamrat_dark') || localStorage.getItem('peopleos_dark')) === 'true'
  );
  const [toast, setToast] = useState(null);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const toastTimeoutRef = React.useRef(null);

  const dismissToast = () => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToast(null);
  };

  const showToast = (message, type = 'info') => {
    let cleanMessage = message;
    if (typeof message === 'object' && message !== null) {
      cleanMessage = message.response?.data?.message || message.message || 'An unexpected error occurred.';
    }
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToast({ message: String(cleanMessage || 'Notification'), type });
    toastTimeoutRef.current = setTimeout(() => {
      setToast(null);
    }, 4500);
  };

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('aisamrat_dark', darkMode);
  }, [darkMode]);

  const toggleDarkMode = () => setDarkMode(prev => !prev);

  useEffect(() => {
    const fetchMe = async () => {
      if (token) {
        try {
          const res = await authAPI.getMe();
          if (res.data?.success && res.data.user) {
            setUser(res.data.user);
            setMustChangePassword(!!res.data.user.mustChangePassword);
          } else {
            logout();
          }
        } catch (err) {
          logout();
        }
      }
      setLoading(false);
    };

    fetchMe();
  }, [token]);

  const login = async (email, password, allowedRoles) => {
    try {
      const res = await authAPI.login({ email, password });
      if (res.data?.success) {
        const role = (res.data.user?.role || '').trim().toUpperCase().replace(/[\s-]+/g, '_');
        if (allowedRoles && !allowedRoles.includes(role)) {
          const portal = allowedRoles.includes('MANAGER') ? 'manager' : 'Team Lead';
          throw new Error(`This sign-in page is only for ${portal} accounts.`);
        }
        localStorage.setItem('aisamrat_token', res.data.token);
        localStorage.removeItem('peopleos_token');
        setToken(res.data.token);
        setUser(res.data.user);
        setMustChangePassword(!!res.data.user.mustChangePassword);
        showToast(`Welcome, ${res.data.user.name}.`, 'success');
        return res.data.user;
      }
      throw new Error(res.data?.message || 'Authentication failed');
    } catch (err) {
      let message = `Cannot connect to backend server${API_SERVER_URL ? ` (${API_SERVER_URL})` : ''}. Please verify the server is running.`;
      if (err.response) {
        message =
          err.response?.data?.message ||
          err.response?.data?.error ||
          (err.response?.status === 401 ? 'Invalid work email or password.' : null) ||
          'Authentication failed. Please check your credentials.';
      } else if (err.message && !err.message.toLowerCase().includes('network')) {
        message = err.message;
      }
      throw new Error(message);
    }
  };

  const register = async (formData) => {
    try {
      const res = await authAPI.register(formData);
      if (res.data?.success) {
        localStorage.setItem('aisamrat_token', res.data.token);
        localStorage.removeItem('peopleos_token');
        setToken(res.data.token);
        setUser(res.data.user);
        setMustChangePassword(false);
        showToast('Organization account registered successfully.', 'success');
        return res.data.user;
      }
      throw new Error(res.data?.message || 'Registration failed');
    } catch (err) {
      const message =
        err.response?.data?.message ||
        err.response?.data?.error ||
        (err.response?.status === 409 ? 'An account with this email already exists. Please sign in.' : null) ||
        (err.response?.status === 400 ? 'Please verify all required registration details.' : null) ||
        (err.code === 'ERR_NETWORK' || !err.response ? 'Unable to connect to the server. Please try again.' : null) ||
        err.message ||
        'Something went wrong while creating your account. Please try again.';
      throw new Error(message);
    }
  };

  const changePassword = async (currentPassword, newPassword, confirmPassword) => {
    try {
      const res = await authAPI.changePassword({
        currentPassword,
        newPassword,
        confirmPassword: confirmPassword || newPassword
      });
      if (res.data?.success) {
        setMustChangePassword(false);
        if (user) {
          setUser({ ...user, mustChangePassword: false, status: 'ACTIVE' });
        }
        showToast('Password updated successfully! Welcome to your workspace.', 'success');
        return res.data;
      }
      throw new Error(res.data?.message || 'Failed to update password');
    } catch (err) {
      const message = err.response?.data?.message || err.message || 'Failed to update password.';
      throw new Error(message);
    }
  };

  const logout = () => {
    localStorage.removeItem('aisamrat_token');
    localStorage.removeItem('peopleos_token');
    setToken(null);
    setUser(null);
    setMustChangePassword(false);
  };

  return (
    <AuthContext.Provider value={{
      user,
      token,
      loading,
      mustChangePassword,
      login,
      register,
      changePassword,
      logout,
      updateUser: (updatedFields) => setUser(prev => prev ? ({ ...prev, ...updatedFields }) : updatedFields),
      darkMode,
      toggleDarkMode,
      toast,
      showToast,
      dismissToast
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
