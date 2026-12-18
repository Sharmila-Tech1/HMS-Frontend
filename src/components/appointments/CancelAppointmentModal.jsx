import React, { useEffect } from 'react';
import { CalendarX, RefreshCw, AlertCircle } from 'lucide-react';
import { formatPersonName } from '../../utils/format.jsx';

/**
 * CancelAppointmentModal
 *
 * Confirmation modal before cancelling an appointment.
 * Consistent with the Deactivation Confirmation popup in User Management.
 *
 * Requirements:
 * - Modal title: "Cancel Appointment?"
 * - Message: "Are you sure you want to cancel this appointment? This action will change the appointment status to Cancelled. The patient's appointment details will remain available for reference."
 * - Buttons:
 *   1. "Keep Appointment" - closes the modal without changing the appointment.
 *   2. "Yes, Cancel Appointment" - confirms cancellation and calls the existing cancellation API/service.
 * - Loading state with spinner while request is processing.
 * - Responsive and accessible across devices and viewports.
 */
export const CancelAppointmentModal = ({
  isOpen,
  appointment,
  onClose,
  onConfirm,
  isLoading = false,
  errorMessage = '',
}) => {
  // Close on Escape key if not currently submitting
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isLoading && onClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoading, onClose]);

  if (!isOpen || !appointment) return null;

  const aptId = appointment.appointmentId ?? appointment.id;
  const token = appointment.tokenNumber ?? appointment.token ?? aptId;
  const rawPatient =
    appointment.patientName ||
    (appointment.patientFirstName
      ? `${appointment.patientFirstName} ${appointment.patientLastName || ''}`.trim()
      : '') ||
    'Patient';
  const patientDisplayName = formatPersonName(rawPatient) || 'Patient';
  const tokenDisplay = String(token).startsWith('#') ? token : `#${token}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-appointment-modal-title"
      aria-describedby="cancel-appointment-modal-description"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isLoading && onClose) {
          onClose();
        }
      }}
    >
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-4 sm:p-6 w-full max-w-md space-y-4 max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden my-auto animate-in zoom-in-95 duration-150">
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-rose-100 text-rose-700">
            <CalendarX className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 id="cancel-appointment-modal-title" className="text-sm font-bold text-slate-900">
              Cancel Appointment?
            </h3>
            <p className="text-xs text-slate-500 truncate">
              Token: {tokenDisplay} · {patientDisplayName}
            </p>
          </div>
        </div>

        {errorMessage && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-start gap-2 shrink-0">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="flex-1 leading-normal">{errorMessage}</span>
          </div>
        )}

        <p
          id="cancel-appointment-modal-description"
          className="text-xs text-slate-600 leading-relaxed overflow-y-auto flex-1 min-h-0"
        >
          Are you sure you want to cancel this appointment? This action will change the appointment status to Cancelled. The patient&apos;s appointment details will remain available for reference.
        </p>

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-3 border-t border-slate-100 text-xs shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="px-4 py-2 font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer disabled:opacity-50 text-center"
          >
            Keep Appointment
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            aria-busy={isLoading}
            className="px-4 py-2 font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-sm text-center"
          >
            {isLoading && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
            <span>Yes, Cancel Appointment</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default CancelAppointmentModal;
