import React, { useRef, useEffect } from 'react';
import { Bell, CheckCheck, Clock, Calendar, ChevronRight, X } from 'lucide-react';
import { EVENT_TYPES } from '../../data/mockScheduleData';

export const RemindersPopover = ({
  isOpen,
  onClose,
  reminders = [],
  events = [],
  unreadCount = 0,
  onSelectEvent,
  onMarkAllRead,
}) => {
  const popoverRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        onClose();
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Derive reminders from events if reminders array is empty
  const activeReminders =
    reminders.length > 0
      ? reminders
      : events.filter(
          (e) =>
            e.reminder ||
            e.type === 'consultation' ||
            e.status === 'Scheduled' ||
            e.status === 'Confirmed'
        );

  const displayCount = unreadCount || activeReminders.filter((r) => !r.isRead).length;

  const formatReminderDate = (dStr) => {
    if (!dStr) return '';
    const today = new Date().toISOString().split('T')[0];
    if (dStr === today || dStr === '2026-10-08') return 'Today';
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    if (dStr === tomorrow.toISOString().split('T')[0]) return 'Tomorrow';
    return dStr;
  };

  return (
    <div
      ref={popoverRef}
      className="absolute right-0 top-12 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-gray-200 z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150"
    >
      {/* Header */}
      <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/70">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-[#1E40AF]" />
          <h4 className="text-xs font-black text-gray-900 uppercase tracking-wider">
            Upcoming Reminders
          </h4>
          {displayCount > 0 && (
            <span className="px-1.5 py-0.2 bg-rose-600 text-white rounded-full text-[10px] font-bold">
              {displayCount}
            </span>
          )}
        </div>

        {displayCount > 0 && onMarkAllRead && (
          <button
            onClick={onMarkAllRead}
            className="text-[11px] text-[#1E40AF] hover:underline font-semibold flex items-center gap-1 cursor-pointer"
          >
            <CheckCheck className="w-3 h-3" />
            <span>Mark all read</span>
          </button>
        )}
      </div>

      {/* Reminder Items */}
      <div className="max-h-80 overflow-y-auto divide-y divide-gray-100">
        {activeReminders.length === 0 ? (
          <div className="p-8 text-center text-xs text-gray-400">
            No upcoming reminders for today.
          </div>
        ) : (
          activeReminders.map((ev) => {
            const typeConfig = EVENT_TYPES[ev.type] || EVENT_TYPES.consultation;
            return (
              <div
                key={ev.id}
                onClick={() => {
                  if (onSelectEvent) onSelectEvent(ev);
                  onClose();
                }}
                className={`p-3.5 hover:bg-blue-50/40 transition-colors cursor-pointer flex items-start gap-3 ${
                  !ev.isRead ? 'bg-blue-50/20' : ''
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
                  style={{ backgroundColor: typeConfig.swatch }}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span
                      style={{
                        backgroundColor: typeConfig.chipBg,
                        color: typeConfig.chipText,
                        borderColor: typeConfig.chipBorder,
                      }}
                      className="px-1.5 py-0.5 rounded text-[10px] font-bold border truncate"
                    >
                      {typeConfig.label}
                    </span>
                    <span className="text-[10px] font-mono font-semibold text-gray-400 shrink-0">
                      {formatReminderDate(ev.date)}
                    </span>
                  </div>

                  <h5 className="text-xs font-bold text-gray-900 mt-1 truncate">
                    {ev.title || `Consultation - ${ev.patientName}`}
                  </h5>

                  <div className="flex items-center gap-2 text-[11px] text-gray-500 mt-0.5">
                    <span className="flex items-center gap-0.5 font-mono">
                      <Clock className="w-3 h-3 text-gray-400" />
                      <span>{ev.startTime} – {ev.endTime}</span>
                    </span>
                    {ev.location && (
                      <span className="truncate">• {ev.location}</span>
                    )}
                  </div>
                </div>

                <ChevronRight className="w-3.5 h-3.5 text-gray-400 mt-2 shrink-0" />
              </div>
            );
          })
        )}
      </div>

      {/* Footer */}
      <div className="p-3 bg-gray-50 border-t border-gray-100 text-center">
        <span className="text-[11px] text-gray-500 font-medium">
          Broadcast via In-App, Email & SMS
        </span>
      </div>
    </div>
  );
};
