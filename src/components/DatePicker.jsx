import React, { useState, useRef, useEffect, useMemo } from 'react';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

/**
 * Format a Date object or components to DD-MM-YYYY without timezone shifting
 */
export const formatDDMMYYYY = (day, monthIndex, year) => {
  const d = String(day).padStart(2, '0');
  const m = String(monthIndex + 1).padStart(2, '0');
  return `${d}-${m}-${year}`;
};

/**
 * Parse DD-MM-YYYY or YYYY-MM-DD into { day, monthIndex, year }
 */
export const parseCustomDate = (val) => {
  if (!val) return null;
  if (typeof val === 'string') {
    // DD-MM-YYYY
    const dmy = val.match(/^(\d{2})-(\d{2})-(\d{4})$/);
    if (dmy) {
      return {
        day: parseInt(dmy[1], 10),
        monthIndex: parseInt(dmy[2], 10) - 1,
        year: parseInt(dmy[3], 10)
      };
    }
    // YYYY-MM-DD
    const ymd = val.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (ymd) {
      return {
        day: parseInt(ymd[3], 10),
        monthIndex: parseInt(ymd[2], 10) - 1,
        year: parseInt(ymd[1], 10)
      };
    }
  }
  if (val instanceof Date && !isNaN(val)) {
    return {
      day: val.getDate(),
      monthIndex: val.getMonth(),
      year: val.getFullYear()
    };
  }
  return null;
};

const DatePicker = ({
  selectedDate = '', // 'DD-MM-YYYY' or 'YYYY-MM-DD'
  onDateChange,
  placeholder = 'DD-MM-YYYY',
  disabled = false,
  align = 'left', // 'left' | 'right'
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  // Parse currently selected date
  const parsedSelected = useMemo(() => {
    return parseCustomDate(selectedDate);
  }, [selectedDate]);

  // Calendar view state (which month/year is currently being viewed)
  const today = useMemo(() => new Date(), []);
  const [viewYear, setViewYear] = useState(() => {
    return parsedSelected ? parsedSelected.year : today.getFullYear();
  });
  const [viewMonth, setViewMonth] = useState(() => {
    return parsedSelected ? parsedSelected.monthIndex : today.getMonth();
  });

  // Sync view when selectedDate changes from outside
  useEffect(() => {
    if (parsedSelected) {
      setViewYear(parsedSelected.year);
      setViewMonth(parsedSelected.monthIndex);
    }
  }, [selectedDate]);

  // Close popup on outside click
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [isOpen]);

  // Month navigation: static, zero-animation
  const handlePrevMonth = (e) => {
    e.stopPropagation();
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear(prev => prev - 1);
    } else {
      setViewMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = (e) => {
    e.stopPropagation();
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear(prev => prev + 1);
    } else {
      setViewMonth(prev => prev + 1);
    }
  };

  // Day selection
  const handleSelectDay = (day, monthIdx, yr) => {
    const formatted = formatDDMMYYYY(day, monthIdx, yr);
    const isoDate = `${yr}-${String(monthIdx + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    if (onDateChange) {
      onDateChange(formatted, {
        dateStr: formatted,
        isoDate,
        day,
        month: monthIdx + 1,
        monthName: MONTH_NAMES[monthIdx],
        year: yr
      });
    }
    setIsOpen(false);
  };

  // Quick Today
  const handleToday = (e) => {
    e.stopPropagation();
    const d = today.getDate();
    const m = today.getMonth();
    const y = today.getFullYear();
    setViewMonth(m);
    setViewYear(y);
    handleSelectDay(d, m, y);
  };

  // Clear
  const handleClear = (e) => {
    e.stopPropagation();
    if (onDateChange) {
      onDateChange('', null);
    }
    setIsOpen(false);
  };

  // Generate calendar grid (fixed 42 cells = 6 rows x 7 cols to eliminate layout jumping)
  const calendarCells = useMemo(() => {
    const firstDayIndex = new Date(viewYear, viewMonth, 1).getDay(); // 0 is Sunday
    const daysInCurrentMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    const cells = [];

    // Leading days from previous month
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      const prevMonthIdx = viewMonth === 0 ? 11 : viewMonth - 1;
      const prevYear = viewMonth === 0 ? viewYear - 1 : viewYear;
      cells.push({
        day: d,
        monthIndex: prevMonthIdx,
        year: prevYear,
        isCurrentMonth: false
      });
    }

    // Days in current month
    for (let i = 1; i <= daysInCurrentMonth; i++) {
      cells.push({
        day: i,
        monthIndex: viewMonth,
        year: viewYear,
        isCurrentMonth: true
      });
    }

    // Trailing days from next month to fill fixed 42 cells (6 rows)
    const remaining = 42 - cells.length;
    for (let i = 1; i <= remaining; i++) {
      const nextMonthIdx = viewMonth === 11 ? 0 : viewMonth + 1;
      const nextYear = viewMonth === 11 ? viewYear + 1 : viewYear;
      cells.push({
        day: i,
        monthIndex: nextMonthIdx,
        year: nextYear,
        isCurrentMonth: false
      });
    }

    return cells;
  }, [viewYear, viewMonth]);

  // Display text in input
  const displayValue = parsedSelected
    ? formatDDMMYYYY(parsedSelected.day, parsedSelected.monthIndex, parsedSelected.year)
    : '';

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      {/* Date Field Trigger */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(prev => !prev)}
        className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-slate-300 dark:hover:border-slate-600 focus:outline-none flex items-center justify-between gap-2.5 shadow-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed select-none min-w-[145px]"
        aria-label="Select Date"
      >
        <span className={displayValue ? 'text-slate-900 dark:text-white' : 'text-slate-400 font-normal'}>
          {displayValue || placeholder}
        </span>
        <span className="material-symbols-outlined text-[17px] text-slate-400 dark:text-slate-400 shrink-0">
          calendar_today
        </span>
      </button>

      {/* Static Calendar Popup Overlay (no motion, no animation, overlays content without pushing) */}
      {isOpen && (
        <div
          className={`absolute z-50 top-full mt-1.5 w-[270px] bg-[#282a30] text-white rounded-2xl shadow-2xl border border-[#3b3e47] p-3.5 select-none ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
          style={{ transform: 'none', transition: 'none' }}
        >
          {/* Header: Month, Year ▾ on left, ↑ and ↓ arrows on right */}
          <div className="flex items-center justify-between pb-2.5 border-b border-[#3b3e47]/70">
            <div className="flex items-center gap-1 font-semibold text-xs text-slate-100">
              <span>{MONTH_NAMES[viewMonth]}, {viewYear}</span>
              <span className="material-symbols-outlined text-[16px] text-slate-400">
                arrow_drop_down
              </span>
            </div>

            {/* Navigation buttons: ↑ for previous month, ↓ for next month */}
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-slate-700/70 text-slate-300 hover:text-white transition-none cursor-pointer"
                title="Previous Month"
                aria-label="Previous Month"
              >
                <span className="material-symbols-outlined text-[17px]">arrow_upward</span>
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-slate-700/70 text-slate-300 hover:text-white transition-none cursor-pointer"
                title="Next Month"
                aria-label="Next Month"
              >
                <span className="material-symbols-outlined text-[17px]">arrow_downward</span>
              </button>
            </div>
          </div>

          {/* Weekday labels */}
          <div className="grid grid-cols-7 text-center text-[11px] font-medium text-slate-300 my-2">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>

          {/* Date Grid: Exactly 7 columns x 6 rows */}
          <div className="grid grid-cols-7 gap-y-1 gap-x-0.5 text-center text-xs">
            {calendarCells.map((cell, idx) => {
              const isSelected =
                parsedSelected &&
                parsedSelected.day === cell.day &&
                parsedSelected.monthIndex === cell.monthIndex &&
                parsedSelected.year === cell.year;

              return (
                <button
                  key={`${cell.year}-${cell.monthIndex}-${cell.day}-${idx}`}
                  type="button"
                  onClick={() => handleSelectDay(cell.day, cell.monthIndex, cell.year)}
                  className={`h-7 w-7 mx-auto flex items-center justify-center rounded text-xs transition-none cursor-pointer ${
                    isSelected
                      ? 'border border-white bg-transparent text-white font-bold'
                      : cell.isCurrentMonth
                      ? 'text-slate-100 hover:bg-slate-700/60 font-medium'
                      : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800/40'
                  }`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          {/* Footer Bar: Clear on left, Today on right */}
          <div className="flex items-center justify-between pt-3 mt-2 border-t border-[#3b3e47]/70 text-xs">
            <button
              type="button"
              onClick={handleClear}
              className="text-blue-400 hover:text-blue-300 font-medium text-xs cursor-pointer transition-none"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={handleToday}
              className="text-blue-400 hover:text-blue-300 font-medium text-xs cursor-pointer transition-none"
            >
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default DatePicker;
