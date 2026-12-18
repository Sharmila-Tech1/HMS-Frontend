import React from 'react';
import { X, Calendar, Plus } from 'lucide-react';
import { EventChip } from './EventChip';

export const DayEventsModal = ({
  isOpen,
  onClose,
  date,
  events = [],
  onSelectEvent,
  onAddNewEvent,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
      />

      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden z-10 animate-in zoom-in-95 duration-200">
        <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between bg-gray-50/70">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 text-[#1E40AF] flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-gray-900 leading-tight">
                {date ? new Date(date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' }) : 'Day Schedule'}
              </h3>
              <p className="text-[11px] text-gray-500">
                {events.length} events scheduled
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-lg border border-gray-200 hover:bg-gray-100 text-gray-500 hover:text-gray-800 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-2.5 max-h-[60vh] overflow-y-auto">
          {events.length === 0 ? (
            <div className="text-center py-8 text-gray-400 text-xs">
              No events scheduled on this date.
            </div>
          ) : (
            events.map((ev) => (
              <EventChip
                key={ev.id}
                event={ev}
                onClick={(item) => {
                  onSelectEvent(item);
                  onClose();
                }}
              />
            ))
          )}
        </div>

        <div className="p-4 border-t border-gray-200 bg-gray-50 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              onClose();
              onAddNewEvent && onAddNewEvent(date);
            }}
            className="px-3.5 py-1.5 text-xs font-bold text-[#1E40AF] hover:bg-blue-50 rounded-lg border border-blue-200 flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Event on this Day</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-gray-700 bg-white hover:bg-gray-100 rounded-lg border border-gray-300 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
