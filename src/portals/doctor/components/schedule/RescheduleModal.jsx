import React, { useState, useEffect } from 'react';
import { X, Calendar, Clock, AlertTriangle, RotateCcw } from 'lucide-react';

export const RescheduleModal = ({
  event,
  isOpen,
  onClose,
  onConfirmReschedule,
  allEvents = [],
}) => {
  if (!isOpen || !event) return null;

  const todayIso = new Date().toISOString().split('T')[0];
  const [newDate, setNewDate] = useState(event.date || todayIso);
  const [newStartTime, setNewStartTime] = useState(event.startTime || '09:00');
  const [newEndTime, setNewEndTime] = useState(event.endTime || '10:00');
  const [conflictWarning, setConflictWarning] = useState(null);

  useEffect(() => {
    setNewDate(event.date || new Date().toISOString().split('T')[0]);
    setNewStartTime(event.startTime || '09:00');
    setNewEndTime(event.endTime || '10:00');
  }, [event]);

  // Check conflicts
  useEffect(() => {
    if (!newDate || !newStartTime || !newEndTime) return;

    const [sh, sm] = newStartTime.split(':').map(Number);
    const [eh, em] = newEndTime.split(':').map(Number);
    const newStartMin = sh * 60 + sm;
    const newEndMin = eh * 60 + em;

    const conflicting = allEvents.find((e) => {
      if (e.id === event.id || e.date !== newDate || e.allDay || e.status === 'Cancelled') {
        return false;
      }
      const [esh, esm] = e.startTime.split(':').map(Number);
      const [eeh, eem] = e.endTime.split(':').map(Number);
      const eStart = esh * 60 + esm;
      const eEnd = eeh * 60 + eem;

      return Math.max(newStartMin, eStart) < Math.min(newEndMin, eEnd);
    });

    if (conflicting) {
      setConflictWarning(
        `Overlap warning: "${conflicting.title}" is already scheduled on ${newDate} from ${conflicting.startTime} to ${conflicting.endTime} in ${conflicting.location || 'Suite'}.`
      );
    } else {
      setConflictWarning(null);
    }
  }, [newDate, newStartTime, newEndTime, event, allEvents]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onConfirmReschedule(event.id, {
      date: newDate,
      startTime: newStartTime,
      endTime: newEndTime,
      status: 'Scheduled',
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
      />

      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden z-10 animate-in zoom-in-95 duration-200">
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between bg-gray-50/70">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center">
              <RotateCcw className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-black text-gray-900 leading-tight">
                Reschedule Booking
              </h3>
              <p className="text-[11px] text-gray-500">
                Move "{event.title}" to a new date and time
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {conflictWarning && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900 flex items-start gap-2 leading-relaxed">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{conflictWarning}</span>
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-gray-700 flex items-center gap-1 mb-1">
              <Calendar className="w-3.5 h-3.5 text-gray-400" />
              <span>Target Date</span>
            </label>
            <input
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="w-full text-xs p-2.5 rounded-lg border border-gray-300 focus:ring-2 focus:ring-[#1E40AF] outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-gray-700 flex items-center gap-1 mb-1">
                <Clock className="w-3.5 h-3.5 text-gray-400" />
                <span>Start Time</span>
              </label>
              <input
                type="time"
                value={newStartTime}
                onChange={(e) => setNewStartTime(e.target.value)}
                className="w-full text-xs p-2.5 rounded-lg border border-gray-300 focus:ring-2 focus:ring-[#1E40AF] outline-none font-mono"
                required
              />
            </div>

            <div>
              <label className="text-xs font-bold text-gray-700 flex items-center gap-1 mb-1">
                <Clock className="w-3.5 h-3.5 text-gray-400" />
                <span>End Time</span>
              </label>
              <input
                type="time"
                value={newEndTime}
                onChange={(e) => setNewEndTime(e.target.value)}
                className="w-full text-xs p-2.5 rounded-lg border border-gray-300 focus:ring-2 focus:ring-[#1E40AF] outline-none font-mono"
                required
              />
            </div>
          </div>

          <div className="pt-3 border-t border-gray-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-gray-700 bg-white hover:bg-gray-100 rounded-lg border border-gray-300 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-bold text-white bg-[#1E40AF] hover:bg-blue-800 rounded-lg shadow-sm transition-all"
            >
              Save New Slot
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
