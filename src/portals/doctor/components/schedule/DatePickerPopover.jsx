import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, X } from 'lucide-react';

const formatIso = (d) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const DatePickerPopover = ({
  isOpen,
  onClose,
  selectedDate = new Date(),
  onSelectDate,
  events = [],
  align = 'left',
}) => {
  const popoverRef = useRef(null);

  // Month currently displayed in the calendar
  const [viewMonth, setViewMonth] = useState(() => {
    const d = selectedDate instanceof Date && !isNaN(selectedDate) ? selectedDate : new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  // Sync viewMonth whenever selectedDate changes or popover opens
  useEffect(() => {
    if (isOpen) {
      const d = selectedDate instanceof Date && !isNaN(selectedDate) ? selectedDate : new Date();
      setViewMonth(new Date(d.getFullYear(), d.getMonth(), 1));
    }
  }, [isOpen, selectedDate]);

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target) &&
        !e.target.closest('[data-datepicker-trigger]')
      ) {
        onClose();
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside, true);
      document.addEventListener('touchstart', handleClickOutside, true);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside, true);
      document.removeEventListener('touchstart', handleClickOutside, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  // Set of dates that have events
  const eventDateSet = useMemo(() => {
    const set = new Set();
    if (Array.isArray(events)) {
      events.forEach((ev) => {
        if (ev.date) set.add(ev.date);
      });
    }
    return set;
  }, [events]);

  const todayIso = useMemo(() => formatIso(new Date()), []);
  const selectedIso = useMemo(() => formatIso(selectedDate), [selectedDate]);

  // Navigation handlers
  const handlePrevMonth = () => {
    setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const handleTodayClick = () => {
    const today = new Date();
    if (onSelectDate) onSelectDate(today);
    if (onClose) onClose();
  };

  // Calendar day cells matrix
  const matrix = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();

    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    const startDayIndex = firstDay.getDay(); // 0 is Sunday
    const totalDays = lastDay.getDate();

    const prevMonthLastDay = new Date(year, month, 0).getDate();
    const cells = [];

    // Previous month filler days
    for (let i = startDayIndex - 1; i >= 0; i--) {
      const d = prevMonthLastDay - i;
      const prevDate = new Date(year, month - 1, d);
      const iso = formatIso(prevDate);
      cells.push({
        dayNum: d,
        iso,
        dateObj: prevDate,
        isCurrentMonth: false,
      });
    }

    // Current month days
    for (let d = 1; d <= totalDays; d++) {
      const dateObj = new Date(year, month, d);
      const iso = formatIso(dateObj);
      cells.push({
        dayNum: d,
        iso,
        dateObj,
        isCurrentMonth: true,
      });
    }

    // Next month filler days (pad to 35 or 42)
    const totalSlots = cells.length > 35 ? 42 : 35;
    let nextDay = 1;
    while (cells.length < totalSlots) {
      const nextDate = new Date(year, month + 1, nextDay);
      const iso = formatIso(nextDate);
      cells.push({
        dayNum: nextDay,
        iso,
        dateObj: nextDate,
        isCurrentMonth: false,
      });
      nextDay++;
    }

    return cells;
  }, [viewMonth]);

  if (!isOpen) return null;

  const monthTitle = viewMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const weekDayLabels = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

  return (
    <>
      {/* Transparent backdrop across the entire viewport: clicking any area outside closes the calendar */}
      <div
        className="fixed inset-0 z-40 bg-transparent cursor-default"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
      />

      {/* Calendar dropdown container positioned right next to the trigger button */}
      <div
        ref={popoverRef}
        className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} top-full mt-2 w-72 sm:w-80 bg-white rounded-2xl shadow-2xl border border-slate-200/90 z-50 p-4 select-none`}
      >
      {/* Popover Header: Month + Year & Nav Chevrons */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <CalendarIcon className="w-4 h-4 text-emerald-600" />
          </div>
          <span className="text-sm font-bold text-slate-800">{monthTitle}</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handlePrevMonth}
            className="w-7 h-7 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer"
            title="Previous month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleNextMonth}
            className="w-7 h-7 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer"
            title="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Weekday Header */}
      <div className="grid grid-cols-7 gap-1 pt-3 pb-1 text-center">
        {weekDayLabels.map((wd) => (
          <span
            key={wd}
            className="text-[11px] font-bold text-slate-400 uppercase tracking-wider"
          >
            {wd}
          </span>
        ))}
      </div>

      {/* Calendar Days Grid */}
      <div className="grid grid-cols-7 gap-1 text-center">
        {matrix.map((cell) => {
          const isSelected = cell.iso === selectedIso;
          const isToday = cell.iso === todayIso;
          const hasEvents = eventDateSet.has(cell.iso);

          return (
            <button
              key={cell.iso}
              type="button"
              onClick={() => {
                if (onSelectDate) onSelectDate(cell.dateObj);
                if (onClose) onClose();
              }}
              className={`h-8 rounded-xl text-xs font-semibold flex flex-col items-center justify-center relative transition-all cursor-pointer ${
                isSelected
                  ? 'bg-emerald-600 text-white font-bold shadow-xs'
                  : isToday
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-300 font-bold hover:bg-emerald-100'
                  : cell.isCurrentMonth
                  ? 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  : 'text-slate-300 hover:bg-slate-50 hover:text-slate-500'
              }`}
            >
              <span>{cell.dayNum}</span>
              {hasEvents && (
                <span
                  className={`w-1 h-1 rounded-full absolute bottom-1 ${
                    isSelected ? 'bg-white' : 'bg-emerald-500'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Footer: Quick Jump to Today */}
      <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
        <button
          type="button"
          onClick={handleTodayClick}
          className="text-xs font-bold text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 px-2.5 py-1 rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5"
        >
          <CalendarIcon className="w-3.5 h-3.5" />
          <span>Jump to Today</span>
        </button>

        <button
          type="button"
          onClick={onClose}
          className="text-xs font-medium text-slate-400 hover:text-slate-600 hover:bg-slate-100 px-2 py-1 rounded-lg transition-colors cursor-pointer"
        >
          Close
        </button>
      </div>
    </div>
    </>
  );
};

