import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../services/api';

const NetworkStatusBanner = () => {
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [showBackOnline, setShowBackOnline] = useState(false);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    let timer = null;
    const handleOnline = () => {
      setIsOnline(true);
      setShowBackOnline(true);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        setShowBackOnline(false);
      }, 3500);
    };
    const handleOffline = () => {
      setIsOnline(false);
      setShowBackOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleRetry = async () => {
    setRetrying(true);
    try {
      await fetch(`${API_BASE_URL}/auth/me`, { method: 'HEAD', cache: 'no-store' });
      setIsOnline(true);
    } catch {
      setIsOnline(false);
    } finally {
      setTimeout(() => setRetrying(false), 500);
    }
  };

  if (showBackOnline && isOnline) {
    return (
      <div className="fixed top-0 left-0 right-0 z-[10000] bg-emerald-600 text-white text-xs font-semibold px-4 py-2 flex items-center justify-center gap-2 shadow-md animate-in fade-in duration-200">
        <span className="material-symbols-outlined text-[16px]">wifi</span>
        <span>Back online · Connection restored.</span>
      </div>
    );
  }

  if (isOnline) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-[10000] bg-rose-600 text-white text-xs font-semibold px-4 py-2.5 flex items-center justify-between shadow-md">
      <div className="flex items-center gap-2">
        <span className="material-symbols-outlined text-[18px]">wifi_off</span>
        <span>No internet connection. Some information may be unavailable until you&apos;re back online.</span>
      </div>
      <button
        onClick={handleRetry}
        disabled={retrying}
        className="px-3 py-1 rounded-md bg-white text-rose-700 hover:bg-slate-100 font-bold transition disabled:opacity-50 cursor-pointer"
      >
        {retrying ? 'Connecting...' : 'Retry'}
      </button>
    </div>
  );
};

export default NetworkStatusBanner;
