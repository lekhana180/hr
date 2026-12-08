import React, { useState, useEffect } from 'react';
import { authAPI, attendanceAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const AttendanceSettingsCard = () => {
  const { showToast } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [devices, setDevices] = useState([]);

  const [settings, setSettings] = useState({
    shiftStartTime: '09:00',
    shiftEndTime: '18:00',
    lateThresholdMinutes: 15,
    halfDayHours: 4,
    standardHoursPerDay: 8,
    weeklyOffDays: ['Saturday', 'Sunday'],
    allowLateRegularization: true,
    requireRemarkForLateRegularization: true
  });

  useEffect(() => {
    let mounted = true;

    Promise.all([
      authAPI.getCompany().catch(() => ({ data: {} })),
      attendanceAPI.getDevices().catch(() => ({ data: {} }))
    ]).then(([compRes, devRes]) => {
      if (!mounted) return;

      if (compRes.data?.success && compRes.data.company?.attendanceSettings) {
        const att = compRes.data.company.attendanceSettings;
        setSettings({
          shiftStartTime: att.shiftStartTime || '09:00',
          shiftEndTime: att.shiftEndTime || '18:00',
          lateThresholdMinutes: att.lateThresholdMinutes ?? 15,
          halfDayHours: att.halfDayHours ?? 4,
          standardHoursPerDay: att.standardHoursPerDay ?? 8,
          weeklyOffDays: Array.isArray(att.weeklyOffDays) && att.weeklyOffDays.length > 0
            ? att.weeklyOffDays
            : ['Saturday', 'Sunday'],
          allowLateRegularization: att.allowLateRegularization ?? true,
          requireRemarkForLateRegularization: att.requireRemarkForLateRegularization ?? true
        });
      }

      if (devRes.data?.success && Array.isArray(devRes.data.devices)) {
        setDevices(devRes.data.devices);
      }
    }).finally(() => {
      if (mounted) setLoading(false);
    });

    return () => {
      mounted = false;
    };
  }, []);

  const toggleDay = (day) => {
    setSettings(prev => {
      const current = prev.weeklyOffDays || ['Saturday', 'Sunday'];
      const next = current.includes(day)
        ? current.filter(d => d !== day)
        : [...current, day];
      return { ...prev, weeklyOffDays: next };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authAPI.updateCompany({
        attendanceSettings: {
          ...settings,
          workDaysPerWeek: 7 - (settings.weeklyOffDays?.length || 2)
        }
      });
      if (res.data?.success) {
        showToast('Attendance settings saved successfully.', 'success');
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message || 'Failed to save attendance settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col gap-6 animate-pulse">
        <div className="h-6 w-48 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="h-4 w-96 bg-slate-100 dark:bg-slate-800/60 rounded" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-4">
          <div className="h-11 bg-slate-100 dark:bg-slate-800 rounded-xl" />
          <div className="h-11 bg-slate-100 dark:bg-slate-800 rounded-xl" />
          <div className="h-11 bg-slate-100 dark:bg-slate-800 rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col gap-6 max-w-4xl">
      {/* Title & Subtitle */}
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          Attendance Settings
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Configure shift timings, late-arrival grace periods, regularization rules, and weekly offs.
        </p>
      </div>

      <form onSubmit={handleSave} className="flex flex-col gap-6">
        {/* Row 1: Shift Start Time, Shift End Time, Late Grace Period (mins) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Shift Start Time
            </label>
            <div className="relative">
              <input
                type="time"
                value={settings.shiftStartTime}
                onChange={(e) => setSettings(prev => ({ ...prev, shiftStartTime: e.target.value }))}
                className="w-full h-11 px-3.5 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-medium focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
              />
              <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-[18px]">
                schedule
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Shift End Time
            </label>
            <div className="relative">
              <input
                type="time"
                value={settings.shiftEndTime}
                onChange={(e) => setSettings(prev => ({ ...prev, shiftEndTime: e.target.value }))}
                className="w-full h-11 px-3.5 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-medium focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
              />
              <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-[18px]">
                schedule
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Late Grace Period (mins)
            </label>
            <input
              type="number"
              min="0"
              max="120"
              value={settings.lateThresholdMinutes}
              onChange={(e) => setSettings(prev => ({ ...prev, lateThresholdMinutes: Number(e.target.value) }))}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-medium focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
            />
          </div>
        </div>

        {/* Row 2: Half-Day Threshold (hrs), Full-Day Threshold (hrs) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Half-Day Threshold (hrs)
            </label>
            <input
              type="number"
              min="1"
              max="12"
              step="0.5"
              value={settings.halfDayHours}
              onChange={(e) => setSettings(prev => ({ ...prev, halfDayHours: Number(e.target.value) }))}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-medium focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Full-Day Threshold (hrs)
            </label>
            <input
              type="number"
              min="1"
              max="24"
              step="0.5"
              value={settings.standardHoursPerDay}
              onChange={(e) => setSettings(prev => ({ ...prev, standardHoursPerDay: Number(e.target.value) }))}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-medium focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
            />
          </div>
        </div>

        {/* Row 3: Weekly Off Days */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Weekly Off Days
          </label>
          <div className="flex items-center gap-2.5 flex-wrap">
            {DAYS_OF_WEEK.map((day) => {
              const isSelected = (settings.weeklyOffDays || ['Saturday', 'Sunday']).includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleDay(day)}
                  className={`px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 4: Regularization Rules Card */}
        <div className="border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 rounded-2xl p-4 flex flex-col gap-3">
          <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.allowLateRegularization ?? true}
              onChange={(e) => setSettings(prev => ({ ...prev, allowLateRegularization: e.target.checked }))}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
            />
            <span>Allow late-comer attendance regularization requests</span>
          </label>

          <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.requireRemarkForLateRegularization ?? true}
              onChange={(e) => setSettings(prev => ({ ...prev, requireRemarkForLateRegularization: e.target.checked }))}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
            />
            <span>Require remark / reason when regularizing late arrivals</span>
          </label>
        </div>

        {/* Row 5: Connected Biometric Devices Card */}
        <div className="border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 rounded-2xl p-4 flex flex-col gap-2.5">
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Connected Biometric Devices ({devices.length > 0 ? devices.length : 1})
          </span>
          <div className="flex items-center gap-2 flex-wrap">
            {devices.length > 0 ? (
              devices.map((d) => (
                <div
                  key={d._id || d.deviceId}
                  className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700 rounded-lg px-3 py-1.5 font-mono text-xs text-slate-800 dark:text-slate-200 shadow-2xs"
                >
                  {d.deviceName} ({d.ipAddress}:{d.port})
                </div>
              ))
            ) : (
              <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700 rounded-lg px-3 py-1.5 font-mono text-xs text-slate-800 dark:text-slate-200 shadow-2xs">
                Main Gate eSSL AiFace Terminal (192.168.1.201:4370)
              </div>
            )}
          </div>
        </div>

        {/* Row 6: Save Button */}
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-sm transition-all disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
          >
            {saving ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <span>Save Attendance Settings</span>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AttendanceSettingsCard;
