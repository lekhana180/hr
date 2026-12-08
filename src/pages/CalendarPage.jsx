import React, { useState, useEffect, useMemo } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import DatePicker from '../components/DatePicker';
import { calendarAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const CalendarPage = () => {
  const { user, showToast } = useAuth();
  const roleUpper = (user?.role || '').toUpperCase();
  const isAdminOrHR = roleUpper === 'ADMIN' || roleUpper.includes('ADMIN') || roleUpper.includes('HR');

  const [mobileOpen, setMobileOpen] = useState(false);
  const [view, setView] = useState('Month'); // 'Month' | 'Grid' | 'List'
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [showAddModal, setShowAddModal] = useState(false);

  // Month & Year Navigation State
  const today = new Date();
  const todayFormatted = `${String(today.getDate()).padStart(2, '0')}-${String(today.getMonth() + 1).padStart(2, '0')}-${today.getFullYear()}`;
  const [selectedMonth, setSelectedMonth] = useState(today.getMonth()); // 0-11
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const [calendarDate, setCalendarDate] = useState(todayFormatted);

  const handleCalendarDateChange = (dateStr, meta) => {
    setCalendarDate(dateStr);
    if (meta) {
      setSelectedMonth(meta.month - 1);
      setSelectedYear(meta.year);
    }
  };

  const [newEvent, setNewEvent] = useState({
    title: '',
    category: 'Company Event',
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
    time: '09:00 AM',
    description: '',
    color: '#2563EB'
  });

  const categories = [
    { name: 'All', color: 'bg-slate-500' },
    { name: 'Holidays', color: 'bg-emerald-500' },
    { name: 'Company Event', color: 'bg-blue-600' },
    { name: 'Employee Leave', color: 'bg-amber-500' },
    { name: 'Meetings', color: 'bg-purple-600' },
    { name: 'Birthdays', color: 'bg-pink-500' },
    { name: 'Work Anniversaries', color: 'bg-indigo-600' }
  ];

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const res = await calendarAPI.getAll();
      if (res.data?.success) {
        setEvents(res.data.events || []);
      }
    } catch (err) {
      console.error('Error fetching calendar events:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  const handlePrevMonth = () => {
    let newM = selectedMonth - 1;
    let newY = selectedYear;
    if (newM < 0) {
      newM = 11;
      newY = selectedYear - 1;
    }
    setSelectedMonth(newM);
    setSelectedYear(newY);
    setCalendarDate(`01-${String(newM + 1).padStart(2, '0')}-${newY}`);
  };

  const handleNextMonth = () => {
    let newM = selectedMonth + 1;
    let newY = selectedYear;
    if (newM > 11) {
      newM = 0;
      newY = selectedYear + 1;
    }
    setSelectedMonth(newM);
    setSelectedYear(newY);
    setCalendarDate(`01-${String(newM + 1).padStart(2, '0')}-${newY}`);
  };

  const handleResetToday = () => {
    const now = new Date();
    setSelectedMonth(now.getMonth());
    setSelectedYear(now.getFullYear());
    setCalendarDate(`${String(now.getDate()).padStart(2, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear()}`);
  };

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    if (!newEvent.title.trim()) {
      showToast('Event title is required.', 'error');
      return;
    }
    try {
      const res = await calendarAPI.create({
        ...newEvent,
        date: newEvent.startDate
      });
      if (res.data?.success) {
        showToast('Calendar event created successfully!', 'success');
        setShowAddModal(false);
        setNewEvent({
          title: '',
          category: 'Company Event',
          startDate: new Date().toISOString().split('T')[0],
          endDate: new Date().toISOString().split('T')[0],
          time: '09:00 AM',
          description: '',
          color: '#2563EB'
        });
        fetchEvents();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    }
  };

  const handleDeleteEvent = async (id, title) => {
    if (!window.confirm(`Are you sure you want to delete "${title || 'this event'}"?`)) return;
    try {
      const res = await calendarAPI.delete(id);
      if (res.data?.success) {
        showToast('Event deleted from calendar.', 'info');
        fetchEvents();
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message, 'error');
    }
  };

  // Filter events matching selected month/year and category
  const filteredEvents = useMemo(() => {
    const targetMonthStr = String(selectedMonth + 1).padStart(2, '0');
    const targetYearStr = String(selectedYear);

    return events.filter(evt => {
      if (categoryFilter !== 'All' && evt.category !== categoryFilter) return false;

      const dateStr = evt.startDate || evt.date || '';
      if (!dateStr) return true;

      // Match YYYY-MM
      return dateStr.startsWith(`${targetYearStr}-${targetMonthStr}`);
    });
  }, [events, selectedMonth, selectedYear, categoryFilter]);

  // Calendar Month Grid Generation
  const calendarGridDays = useMemo(() => {
    const firstDay = new Date(selectedYear, selectedMonth, 1).getDay(); // 0 is Sunday
    const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(selectedYear, selectedMonth, 0).getDate();

    const days = [];

    // Prev month padding days
    for (let i = firstDay - 1; i >= 0; i--) {
      days.push({
        dayNumber: daysInPrevMonth - i,
        isCurrentMonth: false,
        dateStr: ''
      });
    }

    // Current month days
    const targetMonthStr = String(selectedMonth + 1).padStart(2, '0');
    for (let d = 1; d <= daysInMonth; d++) {
      const dayStr = String(d).padStart(2, '0');
      const dateStr = `${selectedYear}-${targetMonthStr}-${dayStr}`;
      const dayEvents = events.filter(e => {
        if (categoryFilter !== 'All' && e.category !== categoryFilter) return false;
        const eDate = e.startDate || e.date || '';
        return eDate === dateStr;
      });

      days.push({
        dayNumber: d,
        isCurrentMonth: true,
        dateStr,
        events: dayEvents,
        isToday: dateStr === new Date().toISOString().split('T')[0]
      });
    }

    // Next month padding days to round to complete weeks (multiple of 7)
    const remaining = (7 - (days.length % 7)) % 7;
    for (let n = 1; n <= remaining; n++) {
      days.push({
        dayNumber: n,
        isCurrentMonth: false,
        dateStr: ''
      });
    }

    return days;
  }, [selectedYear, selectedMonth, events, categoryFilter]);

  const getCategoryBadgeClass = (category) => {
    switch (category) {
      case 'Holidays': return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200';
      case 'Company Event': return 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border-blue-200';
      case 'Employee Leave': return 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border-amber-200';
      case 'Meetings': return 'bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300 border-purple-200';
      case 'Birthdays': return 'bg-pink-50 text-pink-700 dark:bg-pink-950/40 dark:text-pink-300 border-pink-200';
      case 'Work Anniversaries': return 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300 border-indigo-200';
      default: return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200';
    }
  };

  const yearsRange = useMemo(() => {
    const list = [];
    const base = new Date().getFullYear();
    for (let y = base - 5; y <= base + 5; y++) {
      list.push(y);
    }
    return list;
  }, []);

  return (
    <div className="flex min-h-screen lg:h-screen bg-slate-50 dark:bg-slate-950 font-sans lg:overflow-hidden">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-hidden">
        <Navbar breadcrumb="AI Samrat / Calendar" onToggleMobileMenu={() => setMobileOpen(prev => !prev)} />

        <main className="p-6 lg:p-10 flex flex-col gap-6 max-w-7xl w-full mx-auto flex-1 min-h-0 lg:overflow-y-auto">
          {/* Header & Category Pills */}
          <div className="flex flex-col gap-3.5 border-b border-slate-200/80 dark:border-slate-800 pb-3 shrink-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {isAdminOrHR ? 'HR & Company Calendar' : 'Company Calendar'}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {isAdminOrHR
                    ? 'Company holidays, leaves, team events, birthdays, and work anniversaries.'
                    : 'Company holidays, team events, birthdays, and upcoming announcements.'}
                </p>
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                {/* Navigation Controls: Prev, Reusable Date Picker, Next, Today */}
                <div className="flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-1 shadow-2xs">
                  <button
                    type="button"
                    onClick={handlePrevMonth}
                    className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                    title="Previous Month"
                  >
                    <span className="material-symbols-outlined text-[18px]">chevron_left</span>
                  </button>
                  <DatePicker
                    selectedDate={calendarDate}
                    onDateChange={handleCalendarDateChange}
                    placeholder="DD-MM-YYYY"
                    align="right"
                  />
                  <button
                    type="button"
                    onClick={handleNextMonth}
                    className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                    title="Next Month"
                  >
                    <span className="material-symbols-outlined text-[18px]">chevron_right</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetToday}
                    className="px-2.5 py-1 text-xs font-semibold rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                  >
                    Today
                  </button>
                </div>

                {/* View Mode: Month Grid vs Event Cards */}
                <div className="flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-1 text-xs font-semibold shadow-2xs">
                  <button
                    onClick={() => setView('Grid')}
                    className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1 cursor-pointer ${
                      view === 'Grid'
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[15px]">calendar_view_month</span>
                    <span>Grid</span>
                  </button>
                  <button
                    onClick={() => setView('Month')}
                    className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1 cursor-pointer ${
                      view === 'Month'
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[15px]">view_agenda</span>
                    <span>Cards</span>
                  </button>
                </div>

                {isAdminOrHR && (
                  <button
                    onClick={() => setShowAddModal(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">add</span>
                    <span>+ Add Event</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Category Filter Pills */}
          <div className="flex items-center flex-wrap gap-2 py-0.5 shrink-0">
            {categories.map((c) => (
              <button
                key={c.name}
                type="button"
                onClick={() => setCategoryFilter(c.name)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  categoryFilter === c.name
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-2xs'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${c.color}`}></span>
                <span>{c.name}</span>
              </button>
            ))}
          </div>

          {/* VIEW MODE 1: Interactive Full Month Grid */}
          {view === 'Grid' ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden flex flex-col shrink-0">
              {/* Day of Week Headers */}
              <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-center py-2.5 text-xs font-bold text-slate-600 dark:text-slate-400">
                <span>Sun</span>
                <span>Mon</span>
                <span>Tue</span>
                <span>Wed</span>
                <span>Thu</span>
                <span>Fri</span>
                <span>Sat</span>
              </div>

              {/* 7-column Calendar Cells */}
              <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800/80">
                {calendarGridDays.map((cell, idx) => (
                  <div
                    key={idx}
                    className={`min-h-[105px] p-2 flex flex-col justify-between transition-colors ${
                      cell.isCurrentMonth
                        ? 'bg-white dark:bg-slate-900'
                        : 'bg-slate-50/50 dark:bg-slate-950/30 text-slate-300 dark:text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`text-xs font-bold inline-flex items-center justify-center w-6 h-6 rounded-full ${
                        cell.isToday
                          ? 'bg-blue-600 text-white font-extrabold shadow-xs'
                          : cell.isCurrentMonth
                          ? 'text-slate-800 dark:text-slate-200'
                          : 'text-slate-400 dark:text-slate-600'
                      }`}>
                        {cell.dayNumber}
                      </span>
                      {cell.events && cell.events.length > 0 && (
                        <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                          {cell.events.length} {cell.events.length === 1 ? 'event' : 'events'}
                        </span>
                      )}
                    </div>

                    {/* Day Event Chips */}
                    <div className="flex flex-col gap-1 mt-1 overflow-y-auto max-h-16">
                      {cell.events && cell.events.map((e, eIdx) => (
                        <div
                          key={eIdx}
                          title={`${e.title} (${e.category})`}
                          className="px-1.5 py-0.5 rounded text-[10px] font-semibold truncate border bg-slate-50 dark:bg-slate-800/70 text-slate-800 dark:text-slate-200"
                          style={{
                            borderLeftColor: e.color || '#2563EB',
                            borderLeftWidth: '3px'
                          }}
                        >
                          {e.title}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* VIEW MODE 2: Event Cards Grid */
            <>
              {loading && (
                <div className="flex items-center justify-center p-12 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-sm">
                  <span className="w-6 h-6 border-2 border-blue-600/30 border-t-blue-600 rounded-full animate-spin"></span>
                </div>
              )}

              {!loading && filteredEvents.length === 0 && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-12 text-center shadow-sm flex flex-col items-center justify-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[26px]">calendar_today</span>
                  </div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    No events scheduled for {MONTHS[selectedMonth]} {selectedYear}.
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                    {isAdminOrHR
                      ? 'No holidays, leaves, or company events match this period. Use the navigation buttons above to view other months or schedule a new event.'
                      : 'No holidays, leaves, or company events match this period. Use the navigation buttons above to view other months.'}
                  </p>
                  {isAdminOrHR && (
                    <button
                      onClick={() => setShowAddModal(true)}
                      className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                    >
                      <span className="material-symbols-outlined text-[16px]">add</span>
                      <span>Schedule Event</span>
                    </button>
                  )}
                </div>
              )}

              {!loading && filteredEvents.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredEvents.map((evt) => (
                    <div
                      key={evt._id || evt.id}
                      className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-4"
                    >
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${getCategoryBadgeClass(evt.category)}`}>
                            {evt.category}
                          </span>
                          {!evt.isSystem && isAdminOrHR ? (
                            <button
                              onClick={() => handleDeleteEvent(evt._id || evt.id, evt.title)}
                              title="Delete event"
                              className="text-slate-400 hover:text-rose-600 p-1 rounded transition-colors"
                            >
                              <span className="material-symbols-outlined text-[16px]">delete</span>
                            </button>
                          ) : (
                            <span className="text-[10px] text-slate-400 font-medium px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                              {evt.isSystem ? 'System' : 'Event'}
                            </span>
                          )}
                        </div>

                        <h3 className="font-bold text-base text-slate-900 dark:text-white mt-1">
                          {evt.title}
                        </h3>

                        {evt.description && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                            {evt.description}
                          </p>
                        )}
                      </div>

                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 font-mono">
                        <div className="flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-[15px] text-slate-400">calendar_today</span>
                          <span>
                            {evt.startDate || evt.date}
                            {evt.endDate && evt.endDate !== (evt.startDate || evt.date) ? ` → ${evt.endDate}` : ''}
                          </span>
                        </div>
                        {evt.time && (
                          <div className="flex items-center gap-1 text-slate-500">
                            <span className="material-symbols-outlined text-[14px] text-slate-400">schedule</span>
                            <span>{evt.time}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Add Event Modal */}
      {showAddModal && isAdminOrHR && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden flex flex-col">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900 dark:text-white">
                Add Calendar Event
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={handleCreateEvent} className="p-5 flex flex-col gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Event Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Annual Company Offsite / Memorial Day"
                  value={newEvent.title}
                  onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Category *
                </label>
                <select
                  value={newEvent.category}
                  onChange={(e) => setNewEvent({ ...newEvent, category: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                >
                  <option value="Company Event" className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white">Company Event</option>
                  <option value="Holidays" className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white">Holidays</option>
                  <option value="Meetings" className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white">Meetings</option>
                  <option value="Employee Leave" className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white">Employee Leave</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={newEvent.startDate}
                    onChange={(e) => setNewEvent({ ...newEvent, startDate: e.target.value, endDate: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    End Date
                  </label>
                  <input
                    type="date"
                    value={newEvent.endDate}
                    onChange={(e) => setNewEvent({ ...newEvent, endDate: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Time Window
                </label>
                <input
                  type="text"
                  placeholder="e.g. 10:00 AM - 12:00 PM or All Day"
                  value={newEvent.time}
                  onChange={(e) => setNewEvent({ ...newEvent, time: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Agenda or location details..."
                  value={newEvent.description}
                  onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
                  className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm"
                >
                  Save Event
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CalendarPage;
