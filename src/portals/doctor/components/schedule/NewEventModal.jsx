import React, { useState, useEffect } from 'react';
import { EVENT_TYPES } from '../../data/mockScheduleData';
import { useDoctorStore } from '../../stores/useDoctorStore';
import { X, Calendar, Clock, MapPin, User, FileText, Bell, Plus } from 'lucide-react';

export const NewEventModal = ({
  isOpen,
  onClose,
  onAddEvent,
  initialDate,
  initialStartTime = '09:00',
  initialEndTime = '10:00',
}) => {
  if (!isOpen) return null;

  const { activeDoctor } = useDoctorStore();
  const todayIso = new Date().toISOString().split('T')[0];
  const [title, setTitle] = useState('');
  const [type, setType] = useState('consultation');
  const [date, setDate] = useState(initialDate || todayIso);
  const [startTime, setStartTime] = useState(initialStartTime);
  const [endTime, setEndTime] = useState(initialEndTime);
  const [allDay, setAllDay] = useState(false);
  const [patientName, setPatientName] = useState('');
  const [patientId, setPatientId] = useState('');
  const [location, setLocation] = useState(activeDoctor?.opdCabin || 'OPD Suite 201');
  const [notes, setNotes] = useState('');
  const [reminder, setReminder] = useState('30m');
  const [error, setError] = useState('');

  useEffect(() => {
    setDate(initialDate || new Date().toISOString().split('T')[0]);
    setStartTime(initialStartTime || '09:00');
    setEndTime(initialEndTime || '10:00');
    setTitle('');
    setPatientName('');
    setPatientId('');
    setError('');
  }, [initialDate, initialStartTime, initialEndTime, isOpen]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please provide an event or consultation title.');
      return;
    }

    const newEvt = {
      id: 'evt-' + Date.now(),
      title: title.trim(),
      type,
      date,
      startTime: allDay ? '00:00' : startTime,
      endTime: allDay ? '23:59' : endTime,
      allDay,
      patientName: patientName.trim() || null,
      patientId: patientId.trim() || (patientName ? `P-${Math.floor(100 + Math.random() * 900)}` : null),
      location: location.trim() || activeDoctor?.opdCabin || 'OPD Suite 201',
      status: 'Scheduled',
      notes: notes.trim(),
      reminder,
    };

    onAddEvent(newEvt);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden z-10 animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between bg-gray-50/70">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 text-[#1E40AF] flex items-center justify-center">
              <Plus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-black text-gray-900 leading-tight">
                New Calendar Booking
              </h3>
              <p className="text-[11px] text-gray-500">
                Schedule consultations, rounds, procedures, or personal blocks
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

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          {/* Title */}
          <div>
            <label className="text-xs font-bold text-gray-700 block mb-1">
              Title / Activity Name *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Consultation · Devendra Joshi, or TAVI Procedure Review"
              className="w-full text-xs p-2.5 rounded-lg border border-gray-300 focus:ring-2 focus:ring-[#1E40AF] focus:border-transparent outline-none"
              autoFocus
            />
          </div>

          {/* Event Type Swatches */}
          <div>
            <label className="text-xs font-bold text-gray-700 block mb-1.5">
              Event Type
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {Object.values(EVENT_TYPES).map((t) => (
                <button
                  type="button"
                  key={t.id}
                  onClick={() => setType(t.id)}
                  style={{
                    backgroundColor: type === t.id ? t.chipBg : '#FFFFFF',
                    borderColor: type === t.id ? t.swatch : '#E5E7EB',
                    color: type === t.id ? t.chipText : '#374151',
                  }}
                  className={`p-2 rounded-lg border text-left text-xs font-semibold flex items-center gap-2 transition-all ${
                    type === t.id ? 'ring-2 ring-offset-1 ring-blue-500/30' : 'hover:bg-gray-50'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: t.swatch }}
                  />
                  <span className="truncate text-[11px]">{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Date & All Day */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-gray-700 flex items-center gap-1 mb-1">
                <Calendar className="w-3.5 h-3.5 text-gray-400" />
                <span>Date</span>
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full text-xs p-2.5 rounded-lg border border-gray-300 focus:ring-2 focus:ring-[#1E40AF] outline-none"
              />
            </div>

            <div className="flex flex-col justify-end">
              <label className="flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer p-2.5 rounded-lg border border-gray-200 hover:bg-gray-50">
                <input
                  type="checkbox"
                  checked={allDay}
                  onChange={(e) => setAllDay(e.target.checked)}
                  className="rounded text-[#1E40AF] focus:ring-[#1E40AF]"
                />
                <span>All-Day Event</span>
              </label>
            </div>
          </div>

          {/* Time pickers (if not all day) */}
          {!allDay && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-gray-700 flex items-center gap-1 mb-1">
                  <Clock className="w-3.5 h-3.5 text-gray-400" />
                  <span>Start Time</span>
                </label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg border border-gray-300 focus:ring-2 focus:ring-[#1E40AF] outline-none font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-700 flex items-center gap-1 mb-1">
                  <Clock className="w-3.5 h-3.5 text-gray-400" />
                  <span>End Time</span>
                </label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg border border-gray-300 focus:ring-2 focus:ring-[#1E40AF] outline-none font-mono"
                />
              </div>
            </div>
          )}

          {/* Location & Room */}
          <div>
            <label className="text-xs font-bold text-gray-700 flex items-center gap-1 mb-1">
              <MapPin className="w-3.5 h-3.5 text-gray-400" />
              <span>Location / Suite</span>
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Room 4, OPD Suite 302, Hybrid OR-2, or Virtual Pod 1"
              className="w-full text-xs p-2.5 rounded-lg border border-gray-300 focus:ring-2 focus:ring-[#1E40AF] outline-none"
            />
          </div>

          {/* Patient Details (Optional for CME/Personal) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-gray-700 flex items-center gap-1 mb-1">
                <User className="w-3.5 h-3.5 text-gray-400" />
                <span>Patient Name (Optional)</span>
              </label>
              <input
                type="text"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="e.g. Ramesh Nair"
                className="w-full text-xs p-2.5 rounded-lg border border-gray-300 focus:ring-2 focus:ring-[#1E40AF] outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-gray-700 block mb-1">
                Patient UHID / ID
              </label>
              <input
                type="text"
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                placeholder="e.g. LH-2026-9481"
                className="w-full text-xs p-2.5 rounded-lg border border-gray-300 focus:ring-2 focus:ring-[#1E40AF] outline-none font-mono"
              />
            </div>
          </div>

          {/* Notes & Agenda */}
          <div>
            <label className="text-xs font-bold text-gray-700 flex items-center gap-1 mb-1">
              <FileText className="w-3.5 h-3.5 text-gray-400" />
              <span>Clinical Notes & Agenda</span>
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add key symptoms, required equipment, or preparation notes..."
              className="w-full text-xs p-2.5 rounded-lg border border-gray-300 focus:ring-2 focus:ring-[#1E40AF] outline-none resize-none leading-relaxed"
            />
          </div>

          {/* Reminder */}
          <div className="flex items-center justify-between pt-1">
            <span className="text-xs font-bold text-gray-700 flex items-center gap-1">
              <Bell className="w-3.5 h-3.5 text-gray-400" />
              <span>Reminder</span>
            </span>
            <select
              value={reminder}
              onChange={(e) => setReminder(e.target.value)}
              className="text-xs font-semibold bg-white border border-gray-300 rounded-lg px-2.5 py-1.5 text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#1E40AF]"
            >
              <option value="none">No reminder</option>
              <option value="at_time">At time of event</option>
              <option value="10m">10 minutes before</option>
              <option value="30m">30 minutes before</option>
              <option value="1h">1 hour before</option>
              <option value="1d">1 day before</option>
            </select>
          </div>

          {/* Submit buttons */}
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
              Create Booking
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
