import React, { useState, useEffect } from 'react';
import { EVENT_TYPES } from '../../data/mockScheduleData';
import { useDoctorStore } from '../../stores/useDoctorStore';
import {
  X,
  Clock,
  MapPin,
  User,
  Calendar,
  Bell,
  CheckCircle2,
  XCircle,
  FileText,
  RotateCcw,
  Stethoscope,
  ChevronRight,
  Save,
  AlertTriangle,
} from 'lucide-react';

export const EventDetailsDrawer = ({
  event,
  isOpen,
  onClose,
  onUpdateEvent,
  onReschedule,
  onCancelEvent,
  onStartConsultation,
}) => {
  if (!isOpen || !event) return null;

  const { activeDoctor } = useDoctorStore();
  const typeConfig = EVENT_TYPES[event.type] || EVENT_TYPES.consultation;
  const [notes, setNotes] = useState(event.notes || '');
  const [reminder, setReminder] = useState(event.reminder || '30m');
  const [isEditingNotes, setIsEditingNotes] = useState(false);
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [smsAlerts, setSmsAlerts] = useState(true);
  const [whatsappAlerts, setWhatsappAlerts] = useState(false);

  useEffect(() => {
    setNotes(event.notes || '');
    setReminder(event.reminder || '30m');
    setIsEditingNotes(false);
  }, [event]);

  const handleSaveNotes = () => {
    onUpdateEvent(event.id, { notes, reminder });
    setIsEditingNotes(false);
  };

  const handleStatusChange = (newStatus) => {
    onUpdateEvent(event.id, { status: newStatus });
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-300"
      />

      {/* Flyout panel */}
      <div className="absolute inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col border-l border-gray-200 animate-in slide-in-from-right duration-250">
          {/* Header */}
          <div className="px-6 py-5 border-b border-gray-200 flex items-center justify-between bg-gray-50/70">
            <div className="flex items-center gap-2">
              <span
                style={{
                  backgroundColor: typeConfig.chipBg,
                  color: typeConfig.chipText,
                  borderColor: typeConfig.chipBorder,
                }}
                className="px-2.5 py-1 rounded-[6px] border text-xs font-bold flex items-center gap-1.5"
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: typeConfig.swatch }}
                />
                <span>{typeConfig.label}</span>
              </span>

              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                  event.status === 'Completed'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : event.status === 'Cancelled'
                    ? 'bg-rose-50 text-rose-800 border-rose-200'
                    : 'bg-blue-50 text-blue-800 border-blue-200'
                }`}
              >
                {event.status}
              </span>
            </div>

            <button
              onClick={onClose}
              aria-label="Close drawer"
              className="w-8 h-8 rounded-lg border border-gray-200 hover:bg-gray-100 text-gray-500 hover:text-gray-800 flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body Content */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Title & Timing */}
            <div className="space-y-3">
              <h2 className="text-xl font-black text-gray-900 leading-snug">
                {event.title}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 flex items-start gap-2.5">
                  <Calendar className="w-4 h-4 text-blue-800 mt-0.5 shrink-0" />
                  <div>
                    <span className="font-semibold text-gray-500 block text-[10px] uppercase">Date</span>
                    <span className="font-bold text-gray-900">{event.date}</span>
                  </div>
                </div>

                <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-blue-800 mt-0.5 shrink-0" />
                  <div>
                    <span className="font-semibold text-gray-500 block text-[10px] uppercase">Time Slot</span>
                    <span className="font-bold text-gray-900">
                      {event.allDay ? 'All Day Event' : `${event.startTime} – ${event.endTime}`}
                    </span>
                  </div>
                </div>
              </div>

              {event.location && (
                <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 flex items-center gap-2.5 text-xs">
                  <MapPin className="w-4 h-4 text-teal-700 shrink-0" />
                  <div>
                    <span className="font-semibold text-gray-500 block text-[10px] uppercase">Room / Suite</span>
                    <span className="font-bold text-gray-900">{event.location}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Patient Information (if applicable) */}
            {event.patientName && (
              <div className="bg-blue-50/50 rounded-2xl p-4 border border-blue-100 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-900 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-blue-700" />
                    <span>Associated Patient</span>
                  </span>
                  {event.patientId && (
                    <span className="text-[10px] font-mono font-bold text-blue-800 bg-white px-2 py-0.5 rounded-md border border-blue-200">
                      {event.patientId}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-black text-sm text-gray-900">{event.patientName}</h4>
                    <p className="text-xs text-gray-500 mt-0.5">Cardiology Outpatient Follow-up</p>
                  </div>

                  {event.patientId && onStartConsultation && (
                    <button
                      onClick={() => onStartConsultation(event.patientId)}
                      className="px-3 py-1.5 bg-[#1E40AF] hover:bg-blue-800 text-white rounded-lg text-xs font-bold transition-all shadow-xs flex items-center gap-1"
                    >
                      <Stethoscope className="w-3.5 h-3.5" />
                      <span>Start Consult</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Clinical Notes */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-gray-500" />
                  <span>Clinical Notes & Agenda</span>
                </label>
                {!isEditingNotes && (
                  <button
                    onClick={() => setIsEditingNotes(true)}
                    className="text-xs text-[#1E40AF] font-semibold hover:underline"
                  >
                    Edit
                  </button>
                )}
              </div>

              {isEditingNotes ? (
                <div className="space-y-2">
                  <textarea
                    rows={4}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Add clinical observations, lab review orders, or instructions..."
                    className="w-full text-xs p-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-[#1E40AF] focus:border-transparent outline-none leading-relaxed resize-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => setIsEditingNotes(false)}
                      className="px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-100 rounded-lg border border-gray-300 font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleSaveNotes}
                      className="px-3 py-1.5 text-xs bg-[#1E40AF] text-white rounded-lg font-bold hover:bg-blue-800 flex items-center gap-1"
                    >
                      <Save className="w-3 h-3" />
                      <span>Save Notes</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 bg-gray-50 rounded-xl border border-gray-200 text-xs text-gray-700 leading-relaxed italic">
                  {notes ? `"${notes}"` : 'No clinical notes attached.'}
                </div>
              )}
            </div>

            {/* Reminder Setting */}
            <div className="space-y-3 pt-2 border-t border-gray-100">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-gray-500" />
                  <span>Reminder Alert</span>
                </span>
                <select
                  value={reminder}
                  onChange={(e) => {
                    setReminder(e.target.value);
                    onUpdateEvent(event.id, { reminder: e.target.value });
                  }}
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

              {/* Notification Channels (UI Toggles) */}
              <div className="bg-gray-50/80 rounded-xl p-3 border border-gray-200 space-y-2 text-xs">
                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">
                  Broadcast Channels
                </span>
                <div className="flex items-center justify-between">
                  <span className="text-gray-700 font-medium">In-App Toast Notification</span>
                  <input type="checkbox" checked readOnly className="rounded text-[#1E40AF]" />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-700 font-medium">Email Alert ({activeDoctor?.email || 'doctor@lunarhospitals.com'})</span>
                  <input
                    type="checkbox"
                    checked={emailAlerts}
                    onChange={(e) => setEmailAlerts(e.target.checked)}
                    className="rounded text-[#1E40AF] cursor-pointer"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-700 font-medium">SMS Dispatch</span>
                  <input
                    type="checkbox"
                    checked={smsAlerts}
                    onChange={(e) => setSmsAlerts(e.target.checked)}
                    className="rounded text-[#1E40AF] cursor-pointer"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-700 font-medium">WhatsApp Notification</span>
                  <input
                    type="checkbox"
                    checked={whatsappAlerts}
                    onChange={(e) => setWhatsappAlerts(e.target.checked)}
                    className="rounded text-[#1E40AF] cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="p-6 border-t border-gray-200 bg-gray-50/70 space-y-2">
            <button
              onClick={() => onReschedule(event)}
              className="w-full py-2.5 px-3 bg-white hover:bg-gray-50 border border-gray-300 rounded-lg text-xs font-bold text-gray-800 transition-colors flex items-center justify-center gap-1.5 shadow-2xs"
            >
              <RotateCcw className="w-3.5 h-3.5 text-gray-600" />
              <span>Reschedule</span>
            </button>

            {event.status !== 'Cancelled' && (
              <button
                onClick={() => onCancelEvent(event)}
                className="w-full py-2 px-3 text-rose-700 hover:bg-rose-50 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5 border border-transparent hover:border-rose-200"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Cancel Booking</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
