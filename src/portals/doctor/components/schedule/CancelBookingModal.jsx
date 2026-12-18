import React, { useState } from 'react';
import {
  X,
  AlertTriangle,
  Calendar,
  Clock,
  User,
  MapPin,
  Check,
} from 'lucide-react';

const CANCELLATION_REASONS = [
  'Patient requested cancellation',
  'Doctor emergency / unavailable',
  'Patient did not show up / unreachable',
  'Booking created in error / duplicate',
  'Rescheduled to a later date',
  'Other reason',
];

export const CancelBookingModal = ({
  event,
  isOpen,
  onClose,
  onConfirmCancel,
}) => {
  const [selectedReason, setSelectedReason] = useState(CANCELLATION_REASONS[0]);
  const [customNotes, setCustomNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen || !event) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    const reasonText = selectedReason === 'Other reason' && customNotes.trim()
      ? customNotes.trim()
      : (customNotes.trim() ? `${selectedReason} - ${customNotes.trim()}` : selectedReason);

    try {
      await onConfirmCancel(event.id, reasonText);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  const patientName = event.patientName || event.title || 'Patient';
  const eventDate = event.date || 'Today';
  const timeSlot = event.startTime && event.endTime
    ? `${event.startTime} – ${event.endTime}`
    : event.duration || '30 min';
  const location = event.location || 'OPD Suite';

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
      />

      {/* Modal Dialog Card (Compact Block, never full screen) */}
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200/90 overflow-hidden z-10 my-auto flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200">
        {/* Header - Fixed */}
        <div className="shrink-0 px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-rose-50/80 via-white to-white">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-rose-100 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0 shadow-2xs">
              <AlertTriangle className="w-4 h-4 text-rose-600" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 leading-tight">
                Cancel Booking
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Confirm appointment cancellation
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form with scrollable body and fixed footer */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          {/* Scrollable Content */}
          <div className="p-5 space-y-3.5 overflow-y-auto flex-1 min-h-0">
            {/* Compact Appointment Details Box */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5 truncate">
                  <User className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span className="truncate">{patientName}</span>
                  {event.patientId && (
                    <span className="text-[10px] font-mono text-slate-500 bg-white px-1.5 py-0.5 border border-slate-200 rounded">
                      {event.patientId}
                    </span>
                  )}
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 shrink-0">
                  {event.status || 'Pending'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 pt-0.5">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-slate-400" />
                  {eventDate}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3 h-3 text-slate-400" />
                  {timeSlot}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-slate-400" />
                  {location}
                </span>
              </div>
            </div>

            {/* Reason for Cancellation - Dropdown */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                Reason for Cancellation <span className="text-rose-500">*</span>
              </label>
              <select
                value={selectedReason}
                onChange={(e) => setSelectedReason(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 cursor-pointer shadow-2xs"
              >
                {CANCELLATION_REASONS.map((reason) => (
                  <option key={reason} value={reason}>
                    {reason}
                  </option>
                ))}
              </select>
            </div>

            {/* Additional Notes */}
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-slate-700">
                Additional Notes <span className="text-[10px] font-normal text-slate-400">(Optional)</span>
              </label>
              <textarea
                rows={2}
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                placeholder="Optional notes regarding this cancellation..."
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all resize-none"
              />
            </div>

            {/* Compact Warning Alert */}
            <div className="p-2.5 rounded-xl bg-amber-50/80 border border-amber-200 text-amber-800 text-[11px] flex items-start gap-2">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
              <span className="leading-snug">
                Cancelling this booking will mark the slot as cancelled on your schedule.
              </span>
            </div>
          </div>

          {/* Footer Actions - ALWAYS PINNED & VISIBLE AT BOTTOM */}
          <div className="shrink-0 px-5 py-3 border-t border-slate-100 bg-slate-50/90 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-2xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Confirming...' : 'Confirm'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
