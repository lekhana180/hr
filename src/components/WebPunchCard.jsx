import React, { useState, useEffect, useCallback } from 'react';
import { attendanceAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const WebPunchCard = ({ onPunchChange }) => {
  const { showToast } = useAuth();
  const [todayRecord, setTodayRecord] = useState(null);
  const [punching, setPunching] = useState(false);
  const [currentTime, setCurrentTime] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const loadTodayStatus = useCallback(async () => {
    try {
      const res = await attendanceAPI.getMy();
      if (res.data?.success) {
        setTodayRecord(res.data.today || null);
      }
    } catch {
      // Keep current state on transient error
    }
  }, []);

  useEffect(() => {
    loadTodayStatus();
  }, [loadTodayStatus]);

  const isPunchedIn = Boolean(todayRecord);
  const isPunchedOut = Boolean(
    todayRecord?.checkOut &&
    todayRecord.checkOut !== 'Active' &&
    todayRecord.checkOut !== '—' &&
    todayRecord.checkOut !== '--:--'
  );
  const isActive = isPunchedIn && !isPunchedOut;

  const handlePunchIn = async () => {
    setPunching(true);
    try {
      const res = await attendanceAPI.webPunchIn();
      if (res.data?.success) {
        setTodayRecord(res.data.attendance || { checkIn: currentTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }), checkOut: 'Active' });
        showToast(res.data.message || 'Punched in — session is now Active.', 'success');
        if (onPunchChange) onPunchChange();
      }
    } catch (err) {
      if (err.response?.status === 404) {
        showToast('Please restart the backend server (npm run server) to enable Web Punch.', 'error');
      } else {
        showToast(err.response?.data?.message || 'Web punch-in failed.', 'error');
      }
    } finally {
      setPunching(false);
    }
  };

  const handlePunchOut = async () => {
    setPunching(true);
    try {
      const res = await attendanceAPI.webPunchOut();
      if (res.data?.success) {
        setTodayRecord(res.data.attendance || todayRecord);
        showToast(res.data.message || 'Punched out successfully.', 'success');
        if (onPunchChange) onPunchChange();
      }
    } catch (err) {
      if (err.response?.status === 404) {
        showToast('Please restart the backend server (npm run server) to enable Web Punch.', 'error');
      } else {
        showToast(err.response?.data?.message || 'Web punch-out failed.', 'error');
      }
    } finally {
      setPunching(false);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-center gap-3.5">
        <div
          className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
            isActive
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600'
              : 'bg-blue-50 dark:bg-blue-950/40 text-blue-600'
          }`}
        >
          <span className="material-symbols-outlined text-[22px]">touch_app</span>
        </div>

        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-bold text-sm text-slate-900 dark:text-white">
              Web Punch
            </h2>
            {isActive ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Active
              </span>
            ) : isPunchedOut ? (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
                Completed
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                Inactive
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 mt-1 text-xs font-mono flex-wrap">
            <span className="font-bold text-blue-600">
              {currentTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
            {isActive && (
              <>
                <span className="text-slate-400">·</span>
                <span className="text-emerald-600 font-semibold">
                  In: {todayRecord.checkIn}
                </span>
              </>
            )}
            {isPunchedOut && (
              <>
                <span className="text-slate-400">·</span>
                <span className="text-slate-600 dark:text-slate-300">
                  In: {todayRecord.checkIn} · Out: {todayRecord.checkOut} ({todayRecord.workingHours})
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        {isActive ? (
          <button
            type="button"
            onClick={handlePunchOut}
            disabled={punching}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <span className="material-symbols-outlined text-[16px]">logout</span>
            <span>{punching ? 'Punching Out...' : 'Punch Out'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handlePunchIn}
            disabled={punching}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <span className="material-symbols-outlined text-[16px]">login</span>
            <span>{punching ? 'Punching In...' : 'Punch In'}</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default WebPunchCard;
