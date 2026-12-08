import React from 'react';
import { useAuth } from '../context/AuthContext';

const Toast = () => {
  const { toast, dismissToast } = useAuth();
  if (!toast) return null;

  const styleMap = {
    success: {
      bg: 'bg-emerald-600 dark:bg-emerald-700 text-white border-emerald-500 shadow-emerald-950/20',
      icon: 'check_circle'
    },
    error: {
      bg: 'bg-rose-600 dark:bg-rose-700 text-white border-rose-500 shadow-rose-950/20',
      icon: 'error'
    },
    warning: {
      bg: 'bg-amber-500 dark:bg-amber-600 text-white border-amber-400 shadow-amber-950/20',
      icon: 'warning'
    },
    info: {
      bg: 'bg-blue-600 dark:bg-blue-700 text-white border-blue-500 shadow-blue-950/20',
      icon: 'info'
    }
  };

  const current = styleMap[toast.type] || styleMap.info;

  return (
    <div className="fixed top-6 right-6 z-[9999] max-w-sm sm:max-w-md w-full pointer-events-auto animate-in slide-in-from-top-3 duration-200">
      <div className={`flex items-start gap-3 p-3.5 rounded-xl shadow-xl border text-xs font-medium backdrop-blur-sm ${current.bg}`}>
        <span className="material-symbols-outlined text-[20px] shrink-0 mt-0.5">
          {current.icon}
        </span>
        <div className="flex-1 pr-1 break-words leading-relaxed text-[13px]">
          {toast.message}
        </div>
        <button
          type="button"
          onClick={dismissToast}
          title="Dismiss"
          className="text-white/80 hover:text-white p-0.5 rounded-lg hover:bg-white/10 transition-colors shrink-0 -mr-1 -mt-0.5"
        >
          <span className="material-symbols-outlined text-[18px]">close</span>
        </button>
      </div>
    </div>
  );
};

export default Toast;
