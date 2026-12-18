import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Calendar,
  Clock,
  DollarSign,
  Plus,
  Trash2,
  Edit2,
  X,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Stethoscope,
  Shield,
  ShieldAlert,
  Info
} from 'lucide-react';
import { useAuth } from '../../features/auth/hooks/useAuth';
import {
  doctorAvailabilityService,
  extractAvailabilityError
} from '../../services/doctorAvailabilityService';
import { clearInFlightRequests } from '../../axios/axios';

const DAYS_OF_WEEK = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export const DoctorAvailabilityModal = ({
  isOpen,
  onClose,
  doctor,
  onAvailabilityChanged,
}) => {
  const { user } = useAuth();

  // Role permissions check
  const canManage = useMemo(() => {
    if (!user) return false;
    const r = (user.role || '').toLowerCase();
    const rn = (user.roleName || '').toLowerCase();
    return (
      r === 'super_admin' ||
      r === 'superadmin' ||
      r === 'admin' ||
      rn === 'superadmin' ||
      rn === 'admin'
    );
  }, [user]);

  // Extract User ID (login account identifier) for display/context
  const doctorUserId = useMemo(() => {
    if (!doctor) return null;
    const uid = doctor.UserId ?? doctor.userId;
    return uid !== undefined && uid !== null && uid !== '' ? String(uid) : null;
  }, [doctor]);

  // Resolve actual backend database DoctorId
  // NEVER assume UserId and DoctorId are interchangeable.
  const resolvedBackendDoctorId = useMemo(() => {
    if (!doctor) return null;
    // 1. Explicit backend DoctorId, doctorId, DoctorID, or numeric id
    const raw =
      doctor.DoctorId ??
      doctor.doctorId ??
      doctor.DoctorID ??
      (typeof doctor.id === 'number' && Number.isFinite(doctor.id) && doctor.id > 0 ? doctor.id : null) ??
      (typeof doctor.Id === 'number' && Number.isFinite(doctor.Id) && doctor.Id > 0 ? doctor.Id : null);
    if (raw !== undefined && raw !== null && raw !== '') {
      const num = Number(raw);
      if (Number.isFinite(num) && num > 0) return String(num);
      if (typeof raw === 'string' && raw.trim() !== '') return raw.trim();
    }
    // Strictly DO NOT fall back to doctor.userId or doctor.id!
    return null;
  }, [doctor]);

  const [activeDoctorId, setActiveDoctorId] = useState(resolvedBackendDoctorId);
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  // Form State (for Create & Edit)
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState(null);
  const [formData, setFormData] = useState({
    dayOfWeek: 'Monday',
    startTime: '09:00',
    endTime: '13:00',
    slotMinutes: 30,
    consultationFee: 500,
  });
  const [formFieldErrors, setFormFieldErrors] = useState({});
  const [formError, setFormError] = useState(null); // { type, status, title, message }
  const [submittingForm, setSubmittingForm] = useState(false);

  // Delete Confirmation State
  const [slotToDelete, setSlotToDelete] = useState(null);
  const [submittingDelete, setSubmittingDelete] = useState(false);

  // Sync activeDoctorId when doctor prop changes
  useEffect(() => {
    setActiveDoctorId(resolvedBackendDoctorId);
  }, [resolvedBackendDoctorId]);

  const showFeedback = (text, type = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  const broadcastScheduleUpdate = useCallback(() => {
    try {
      clearInFlightRequests();
      sessionStorage.removeItem('hms_db_doctors_cache_v2');
      window.dispatchEvent(
        new CustomEvent('hms_doctors_updated', {
          detail: { doctorId: activeDoctorId, source: 'availability' },
        })
      );
    } catch { /* ignore */ }
  }, [activeDoctorId]);

  // Fetch doctor availability (GET /doctor-availability/:doctorId)
  const fetchAvailability = useCallback(async () => {
    if (!activeDoctorId) {
      setSlots([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await doctorAvailabilityService.getDoctorAvailability(activeDoctorId, { forceRefresh: true });
      // Sort Monday to Sunday, then by startTime
      const sorted = [...data].sort((a, b) => {
        const dayA = DAYS_OF_WEEK.indexOf(a.DayOfWeek);
        const dayB = DAYS_OF_WEEK.indexOf(b.DayOfWeek);
        if (dayA !== dayB) return dayA - dayB;
        return (a.StartTime || '').localeCompare(b.StartTime || '');
      });
      setSlots(sorted);
    } catch (err) {
      const { status, message } = extractAvailabilityError(
        err,
        'Failed to load doctor availability.'
      );
      setError({ status, message });
      setSlots([]);
    } finally {
      setLoading(false);
    }
  }, [activeDoctorId]);

  useEffect(() => {
    if (isOpen) {
      fetchAvailability();
    }
  }, [isOpen, fetchAvailability]);

  // Open Create Form
  const handleOpenCreate = () => {
    if (!activeDoctorId) {
      showFeedback('Cannot create schedule: Doctor profile is not registered in the backend database.', 'error');
      return;
    }
    setEditingSlot(null);
    setFormData({
      dayOfWeek: 'Monday',
      startTime: '09:00',
      endTime: '13:00',
      slotMinutes: 30,
      consultationFee: doctor?.consultationFee ?? doctor?.Fee ?? doctor?.fee ?? 500,
    });
    setFormFieldErrors({});
    setFormError(null);
    setIsFormOpen(true);
  };

  // Open Edit Form
  const handleOpenEdit = (slot) => {
    setEditingSlot(slot);
    setFormData({
      dayOfWeek: slot.DayOfWeek || 'Monday',
      startTime: slot.StartTime || '09:00',
      endTime: slot.EndTime || '13:00',
      slotMinutes: slot.SlotMinutes || 30,
      consultationFee: slot.ConsultationFee ?? 500,
    });
    setFormFieldErrors({});
    setFormError(null);
    setIsFormOpen(true);
  };

  // Validate form fields
  const validateForm = () => {
    const errors = {};
    if (!formData.dayOfWeek || !DAYS_OF_WEEK.includes(formData.dayOfWeek)) {
      errors.dayOfWeek = 'Select a valid day of the week (Monday–Sunday).';
    }

    const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
    if (!formData.startTime || !timeRegex.test(formData.startTime)) {
      errors.startTime = 'Start time must be in 24-hour HH:mm format (e.g. 09:00).';
    }
    if (!formData.endTime || !timeRegex.test(formData.endTime)) {
      errors.endTime = 'End time must be in 24-hour HH:mm format (e.g. 13:00).';
    } else if (formData.startTime && formData.endTime <= formData.startTime) {
      errors.endTime = 'End time must be after start time.';
    }

    const slotNum = Number(formData.slotMinutes);
    if (!Number.isInteger(slotNum) || slotNum < 5 || slotNum > 240) {
      errors.slotMinutes = 'Slot duration must be between 5 and 240 minutes.';
    }

    const feeNum = Number(formData.consultationFee);
    if (Number.isNaN(feeNum) || feeNum < 0) {
      errors.consultationFee = 'Consultation fee must be 0 or greater.';
    } else {
      const parts = String(formData.consultationFee).split('.');
      if (parts[1] && parts[1].length > 2) {
        errors.consultationFee = 'Consultation fee can have at most 2 decimal places.';
      }
    }

    setFormFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Submit slot (Create or Update)
  const handleSaveSlot = async (e) => {
    e.preventDefault();
    setFormError(null);
    if (!validateForm()) return;

    if (!activeDoctorId && !editingSlot) {
      setFormError({
        type: 'missingDoctor',
        status: 400,
        title: 'Missing Doctor Profile',
        message: 'Cannot create availability schedule without a valid backend DoctorId.',
      });
      return;
    }

    setSubmittingForm(true);
    try {
      if (editingSlot) {
        // Update slot (PUT /doctor-availability/:availabilityId)
        const res = await doctorAvailabilityService.updateDoctorAvailability(
          editingSlot.AvailabilityId,
          {
            doctorId: activeDoctorId,
            dayOfWeek: formData.dayOfWeek,
            startTime: formData.startTime,
            endTime: formData.endTime,
            slotMinutes: formData.slotMinutes,
            consultationFee: formData.consultationFee,
          }
        );
        showFeedback(res.message || 'Availability slot updated successfully.');
      } else {
        // Create slot (POST /doctor-availability)
        const res = await doctorAvailabilityService.createDoctorAvailability({
          doctorId: activeDoctorId,
          dayOfWeek: formData.dayOfWeek,
          startTime: formData.startTime,
          endTime: formData.endTime,
          slotMinutes: formData.slotMinutes,
          consultationFee: formData.consultationFee,
        });
        showFeedback(res.message || 'Availability slot created successfully.');
      }

      setIsFormOpen(false);
      setEditingSlot(null);
      broadcastScheduleUpdate();
      await fetchAvailability();
      if (onAvailabilityChanged) onAvailabilityChanged();
    } catch (err) {
      const { status, message, fieldErrors } = extractAvailabilityError(
        err,
        'Failed to save availability slot.'
      );

      if (status === 409) {
        // HTTP 409: overlapping schedule, or future appointments block the change (server message says which)
        setFormError({
          type: 'conflict',
          status: 409,
          title: 'Schedule Change Blocked (HTTP 409)',
          message: message || 'Availability overlaps with an existing schedule for this doctor.',
        });
      } else if (status === 404) {
        // HTTP 404: Doctor not found in backend database
        setFormError({
          type: 'notFound',
          status: 404,
          title: 'Doctor Not Found (HTTP 404)',
          message: message || `Doctor #${activeDoctorId} was not found in the live database.`,
        });
      } else if (status === 422 && Object.keys(fieldErrors).length > 0) {
        setFormFieldErrors(fieldErrors);
        setFormError({
          type: 'validation',
          status: 422,
          title: 'Validation Error (HTTP 422)',
          message: message || 'Please correct the highlighted form errors.',
        });
      } else {
        setFormError({
          type: 'general',
          status: status || 500,
          title: `Schedule Error (HTTP ${status || 500})`,
          message: message || 'Failed to save availability slot.',
        });
      }
    } finally {
      setSubmittingForm(false);
    }
  };

  // Delete slot (DELETE /doctor-availability/:availabilityId)
  const handleConfirmDelete = async () => {
    if (!slotToDelete) return;
    setSubmittingDelete(true);
    try {
      const res = await doctorAvailabilityService.deleteDoctorAvailability(
        slotToDelete.AvailabilityId
      );
      showFeedback(res.message || 'Availability slot deleted successfully.');
      setSlotToDelete(null);
      broadcastScheduleUpdate();
      await fetchAvailability();
      if (onAvailabilityChanged) onAvailabilityChanged();
    } catch (err) {
      const { message } = extractAvailabilityError(err, 'Failed to delete availability slot.');
      showFeedback(message, 'error');
      setSlotToDelete(null);
    } finally {
      setSubmittingDelete(false);
    }
  };

  if (!isOpen) return null;

  const doctorDisplayName =
    doctor?.DoctorName ||
    doctor?.doctorName ||
    doctor?.name ||
    (doctor?.FirstName ? `${doctor.FirstName} ${doctor.LastName || ''}`.trim() : null) ||
    `Physician #${activeDoctorId}`;

  const doctorSpecialty =
    doctor?.Specialization ||
    doctor?.specialization ||
    doctor?.specialty ||
    doctor?.Specialty ||
    'Clinical Specialist';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-6 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-600 flex items-center justify-center font-bold text-white shadow-md">
              <Calendar className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white">{doctorDisplayName}</h3>
                {activeDoctorId ? (
                  <span className="font-mono text-xs text-teal-300 bg-teal-900/50 px-2 py-0.5 rounded border border-teal-700/50">
                    Doctor ID #{activeDoctorId}
                  </span>
                ) : doctorUserId ? (
                  <span className="font-mono text-xs text-amber-300 bg-amber-950/60 px-2 py-0.5 rounded border border-amber-700/50">
                    User Auth #{doctorUserId} · No Doctor Profile
                  </span>
                ) : (
                  <span className="font-mono text-xs text-slate-300 bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
                    Local Record (No Backend Profile)
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-300">
                {doctorSpecialty} · Doctor Availability & OPD Schedule
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Feedback Alert Toast */}
        {toastMessage && (
          <div
            className={`px-4 py-2.5 text-xs font-semibold flex items-center justify-between shrink-0 ${
              toastMessage.type === 'error'
                ? 'bg-rose-50 text-rose-800 border-b border-rose-200'
                : 'bg-emerald-50 text-emerald-800 border-b border-emerald-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {toastMessage.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-rose-600" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              )}
              <span>{toastMessage.text}</span>
            </div>
            <button
              onClick={() => setToastMessage(null)}
              className="p-0.5 text-slate-400 hover:text-slate-600 rounded"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Subheader / Controls */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500 font-medium">Database Doctor ID:</span>
              {activeDoctorId ? (
                <span className="px-2 py-0.5 font-mono font-bold text-teal-800 bg-teal-50 border border-teal-200 rounded text-xs">
                  #{activeDoctorId}
                </span>
              ) : (
                <span className="px-2 py-0.5 font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded text-[11px]">
                  Missing Backend Profile
                </span>
              )}
              {doctorUserId && (
                <span className="text-[11px] text-slate-400 font-mono">
                  (User Auth ID: #{doctorUserId})
                </span>
              )}
            </div>

            {activeDoctorId && (
              <button
                onClick={fetchAvailability}
                disabled={loading}
                title="Refresh Schedule"
                className="p-1.5 text-slate-500 hover:text-teal-700 bg-white border border-slate-200 hover:bg-slate-100 rounded transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-teal-600' : ''}`} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!canManage ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-600 bg-slate-200 rounded-md">
                <Info className="w-3.5 h-3.5 text-slate-500" />
                Read-only Schedule View
              </span>
            ) : !activeDoctorId ? (
              <button
                disabled
                title="Availability scheduling requires an active backend doctor profile."
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-400 bg-slate-100 border border-slate-200 rounded-lg cursor-not-allowed"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Slot</span>
              </button>
            ) : (
              <button
                onClick={handleOpenCreate}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors shadow-2xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Slot</span>
              </button>
            )}
          </div>
        </div>

        {/* Content Area */}
        <div className="p-6 space-y-4 overflow-y-auto flex-1">
          {/* Read-Only Notice for non-superadmin/admin */}
          {!canManage && (
            <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 text-xs flex items-center gap-2.5">
              <Info className="w-4 h-4 shrink-0 text-sky-600" />
              <span>
                You are viewing this schedule with signed-in privileges. Only Super Admin and Admin can create, modify, or delete availability slots.
              </span>
            </div>
          )}

          {/* Missing Doctor Profile Notice */}
          {!activeDoctorId && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-2">
              <div className="flex items-center gap-2 font-bold text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Doctor Profile Missing in Backend Database</span>
              </div>
              <p className="text-[11px] text-amber-800 leading-relaxed">
                {doctorUserId
                  ? `This physician has a registered portal login account (User Auth ID #${doctorUserId}), but no clinical doctor profile (DoctorId) exists in the backend database. Availability scheduling requires an active doctor profile.`
                  : 'This physician does not have a database DoctorId associated with their profile. Availability schedules can only be viewed or created for doctors with registered backend clinical profiles.'}
              </p>
            </div>
          )}

          {/* Error on Top of List */}
          {error && activeDoctorId && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs space-y-2">
              <div className="flex items-center gap-2 font-bold">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>
                  {error.status === 404
                    ? `Doctor #${activeDoctorId} Not Found (HTTP 404)`
                    : `Availability Schedule Error (HTTP ${error.status || 500})`}
                </span>
              </div>
              <p className="text-[11px] text-rose-700 leading-relaxed">
                {error.status === 404
                  ? `Doctor ID #${activeDoctorId} was not found in the live backend database. Verify the clinical profile exists in the database before querying availability.`
                  : error.message}
              </p>
              {error.status === 500 && (
                <button
                  onClick={fetchAvailability}
                  className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded transition-colors"
                >
                  Retry Request
                </button>
              )}
            </div>
          )}

          {/* Loading State */}
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-500">
              <RefreshCw className="w-7 h-7 animate-spin text-teal-600 mx-auto mb-2" />
              <p className="font-semibold text-slate-700">Loading Doctor Availability...</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Fetching registered OPD consultation slots</p>
            </div>
          ) : !error && slots.length === 0 ? (
            /* Empty State */
            <div className="py-10 text-center bg-slate-50 rounded-2xl border border-slate-200 p-6">
              <Clock className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <h4 className="text-sm font-bold text-slate-800">No Availability Slots Configured</h4>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                Doctor #{activeDoctorId} currently has no active consultation hours scheduled.
              </p>
              {canManage && (
                <button
                  onClick={handleOpenCreate}
                  className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create First Slot</span>
                </button>
              )}
            </div>
          ) : (
            /* Slots List */
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400 px-1">
                <span>Configured Slots ({slots.length})</span>
                <span className="text-[11px] font-normal text-slate-500 lowercase">
                  Sorted Monday–Sunday by start time
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {slots.map((slot) => {
                  return (
                    <div
                      key={slot.AvailabilityId}
                      className="p-3.5 bg-slate-50 hover:bg-slate-100/80 rounded-xl border border-slate-200 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      {/* Left: Day & Time */}
                      <div className="flex items-center gap-3">
                        <div className="px-2.5 py-1.5 bg-teal-50 border border-teal-200 rounded-lg text-center shrink-0 w-24">
                          <span className="text-xs font-bold text-teal-900 block truncate">
                            {slot.DayOfWeek}
                          </span>
                        </div>

                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            <span className="text-sm font-bold font-mono text-slate-900">
                              {slot.StartTime} – {slot.EndTime}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">
                              (24h format)
                            </span>
                          </div>
                          <div className="flex items-center gap-3 text-xs text-slate-500">
                            <span>
                              Slot: <strong className="text-slate-700 font-mono">{slot.SlotMinutes} mins</strong>
                            </span>
                            <span>•</span>
                            <span className="flex items-center gap-0.5">
                              Tariff: <strong className="text-teal-800 font-mono">₹{slot.ConsultationFee}</strong>
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Right: Actions (SuperAdmin & Admin only) */}
                      {canManage && (
                        <div className="flex items-center gap-1.5 self-end sm:self-auto shrink-0">
                          <button
                            onClick={() => handleOpenEdit(slot)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-teal-700 bg-white border border-teal-200 hover:bg-teal-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            onClick={() => setSlotToDelete(slot)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-rose-600 bg-white border border-rose-200 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Delete</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-between items-center shrink-0 text-xs">
          <span className="text-slate-500 text-[11px]">
            API: /doctor-availability/:doctorId
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            Close Schedule
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MODAL / OVERLAY: CREATE OR UPDATE SLOT */}
      {/* ========================================================================= */}
      {isFormOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 w-full max-w-md space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-teal-600" />
                <h4 className="text-sm font-bold text-slate-900">
                  {editingSlot
                    ? `Update Slot #${editingSlot.AvailabilityId}`
                    : `Add Slot for Doctor #${activeDoctorId}`}
                </h4>
              </div>
              <button
                onClick={() => setIsFormOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Classified Error Banner */}
            {formError && (
              <div
                className={`p-3.5 border rounded-xl text-xs flex items-start gap-2.5 ${
                  formError.status === 409
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                {formError.status === 409 ? (
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <strong className="block font-bold">{formError.title}</strong>
                  <span className="text-[11px] leading-relaxed block mt-0.5">{formError.message}</span>
                </div>
              </div>
            )}

            <form onSubmit={handleSaveSlot} className="space-y-3.5 text-xs">
              {/* Day of Week */}
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Day of Week <span className="text-rose-500">*</span>
                </label>
                <select
                  value={formData.dayOfWeek}
                  onChange={(e) => setFormData({ ...formData, dayOfWeek: e.target.value })}
                  className={`w-full p-2.5 bg-slate-50 border rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
                    formFieldErrors.dayOfWeek ? 'border-rose-400' : 'border-slate-200 focus:border-teal-600'
                  }`}
                >
                  {DAYS_OF_WEEK.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                {formFieldErrors.dayOfWeek && (
                  <p className="text-[11px] text-rose-600 mt-1">{formFieldErrors.dayOfWeek}</p>
                )}
              </div>

              {/* Start Time & End Time */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Start Time (24h) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="09:00"
                    value={formData.startTime}
                    onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                    className={`w-full p-2.5 font-mono bg-slate-50 border rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
                      formFieldErrors.startTime ? 'border-rose-400' : 'border-slate-200 focus:border-teal-600'
                    }`}
                  />
                  {formFieldErrors.startTime && (
                    <p className="text-[11px] text-rose-600 mt-1">{formFieldErrors.startTime}</p>
                  )}
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Format: HH:mm (e.g. 09:00)</span>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    End Time (24h) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="13:00"
                    value={formData.endTime}
                    onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                    className={`w-full p-2.5 font-mono bg-slate-50 border rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
                      formFieldErrors.endTime ? 'border-rose-400' : 'border-slate-200 focus:border-teal-600'
                    }`}
                  />
                  {formFieldErrors.endTime && (
                    <p className="text-[11px] text-rose-600 mt-1">{formFieldErrors.endTime}</p>
                  )}
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Must be after Start Time</span>
                </div>
              </div>

              {/* Slot Minutes & Consultation Fee */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Slot Duration (mins) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="5"
                    max="240"
                    step="5"
                    required
                    value={formData.slotMinutes}
                    onChange={(e) => setFormData({ ...formData, slotMinutes: e.target.value })}
                    className={`w-full p-2.5 font-mono bg-slate-50 border rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
                      formFieldErrors.slotMinutes ? 'border-rose-400' : 'border-slate-200 focus:border-teal-600'
                    }`}
                  />
                  {formFieldErrors.slotMinutes && (
                    <p className="text-[11px] text-rose-600 mt-1">{formFieldErrors.slotMinutes}</p>
                  )}
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Range: 5–240 minutes</span>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Consultation Fee (₹) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={formData.consultationFee}
                    onChange={(e) => setFormData({ ...formData, consultationFee: e.target.value })}
                    className={`w-full p-2.5 font-mono bg-slate-50 border rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
                      formFieldErrors.consultationFee ? 'border-rose-400' : 'border-slate-200 focus:border-teal-600'
                    }`}
                  />
                  {formFieldErrors.consultationFee && (
                    <p className="text-[11px] text-rose-600 mt-1">{formFieldErrors.consultationFee}</p>
                  )}
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Zero or greater, max 2 decimals</span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  disabled={submittingForm}
                  className="px-4 py-2 font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingForm}
                  className="px-4 py-2 font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors flex items-center gap-1.5"
                >
                  {submittingForm && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingSlot ? 'Update Slot' : 'Create Slot'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL / CONFIRM DELETE SLOT */}
      {/* ========================================================================= */}
      {slotToDelete && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-xl border border-rose-200 p-6 w-full max-w-sm space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">Delete Availability Slot?</h4>
                <p className="text-xs text-rose-600 font-semibold">
                  Slot #{slotToDelete.AvailabilityId} · {slotToDelete.DayOfWeek}
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Remove the {slotToDelete.DayOfWeek} consultation slot ({slotToDelete.StartTime} – {slotToDelete.EndTime}) from Doctor #{activeDoctorId}? The backend executes a soft delete to preserve historical records.
            </p>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 text-xs">
              <button
                type="button"
                onClick={() => setSlotToDelete(null)}
                disabled={submittingDelete}
                className="px-4 py-2 font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={submittingDelete}
                className="px-4 py-2 font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors flex items-center gap-1.5"
              >
                {submittingDelete && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>Delete Slot</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DoctorAvailabilityModal;
