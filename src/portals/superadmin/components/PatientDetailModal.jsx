import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  Phone,
  Mail,
  MapPin,
  HeartPulse,
  BedDouble,
  Clock,
  ShieldAlert,
  Stethoscope,
  LogOut,
  Calendar,
  Edit2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  CalendarCheck
} from 'lucide-react';
import { useHMS } from '../context/HMSContext.jsx';
import { superAdminAppointmentService } from '../../../services/superAdminAppointmentService.js';
import { formatPersonName, formatDoctorDisplayName } from '../../../utils/format.jsx';
import { SuperAdminBookAppointmentModal } from './SuperAdminBookAppointmentModal.jsx';

export const PatientDetailModal = ({ onOpenEdit }) => {
  const {
    selectedPatientForDetail,
    setSelectedPatientForDetail,
    dischargePatient,
    setPatientToEdit,
    fetchAppointments,
    getLatestAppointment, // optional (Admin portal passes its own); defaults to GET /superadmin/appointments
  } = useHMS();

  // Hooks must run before the early return, or React errors when a patient is opened.
  const [showDischargeConfirm, setShowDischargeConfirm] = useState(false);
  const [isDischarging, setIsDischarging] = useState(false);
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);

  // Department, doctor and reason live on appointments, not the patient profile: read the patient's latest one
  const detailPatientId = selectedPatientForDetail?.PatientId ?? selectedPatientForDetail?.patientId ?? selectedPatientForDetail?.id;
  const [latestVisit, setLatestVisit] = useState({ loading: false, apt: null });
  useEffect(() => {
    if (!detailPatientId) return;
    let alive = true;
    setLatestVisit({ loading: true, apt: null });
    const load = getLatestAppointment
      ? getLatestAppointment(detailPatientId)
      : superAdminAppointmentService.getAppointments({ patientId: detailPatientId, page: 1, pageSize: 1 }).then((res) => res.appointments?.[0]);
    load
      .then((apt) => alive && setLatestVisit({ loading: false, apt: apt || null }))
      .catch(() => alive && setLatestVisit({ loading: false, apt: null }));
    return () => {
      alive = false;
    };
  }, [detailPatientId]);

  if (!selectedPatientForDetail) return null;

  const p = selectedPatientForDetail;

  // Split name if first/last not explicitly present
  const firstName = p.firstName || p.FirstName || (p.name ? p.name.split(' ')[0] : '—');
  const lastName = p.lastName !== undefined && p.lastName !== null
    ? p.lastName
    : (p.LastName !== undefined && p.LastName !== null ? p.LastName : (p.name ? p.name.split(' ').slice(1).join(' ') : '—'));

  // Handle edit transition
  const handleEdit = () => {
    const targetPatient = p;
    setSelectedPatientForDetail(null);
    if (onOpenEdit) {
      onOpenEdit(targetPatient);
    } else if (setPatientToEdit) {
      setPatientToEdit(targetPatient);
    }
  };

  const handleClose = () => {
    setSelectedPatientForDetail(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[calc(100dvh-2rem)] flex flex-col">
        {/* Header - Standardized with dark slate-900 & teal brand icon */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-900 text-white shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">
            <div className="w-8 sm:w-9 h-8 sm:h-9 rounded-xl bg-teal-600 flex items-center justify-center text-white shrink-0">
              <User className="w-4 sm:w-5 h-4 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold text-white leading-tight truncate">
                  {formatPersonName(p.name || p.FullName || `${p.FirstName || ''} ${p.LastName || ''}`.trim())} · Patient Record
                </h2>
                <span className="font-mono text-[11px] text-teal-300 bg-teal-900/60 px-2 py-0.5 rounded border border-teal-700/60 shrink-0">
                  {p.mrn || p.PatientMRN || (p.id ? `LH-MRN-${p.id}` : '—')}
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate mt-0.5">
                Super Admin Clinical Intake Record · Lunar Hospitals
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body - Standardized to Register Patient Sections & Layout */}
        <div className="p-4 sm:p-6 space-y-6 overflow-y-auto flex-1 min-h-0">
          {/* Section 1: Patient Personal Details */}
          <div>
            <div className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-100">
              <span className="text-xs font-bold text-teal-800 uppercase tracking-wider flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-teal-600"></span>
                1. Patient Personal Details
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  First Name
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800">
                  {formatPersonName(firstName)}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Last Name
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800">
                  {lastName || '—'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Gender
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800">
                  {p.gender || p.Gender || '—'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Date of Birth
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-800">
                  {p.dob || p.dateOfBirth || p.DateOfBirth || '—'}
                </div>
                <div className="text-[10px] text-slate-500 mt-1">
                  Calculated Age: <span className="font-semibold text-slate-700">{p.age || '—'} years</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Contact Phone Number (+91)
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-800">
                  {p.phone || p.Phone || '—'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Email Address
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 truncate">
                  {p.email || p.Email || '—'}
                </div>
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Residential Address (India)
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800">
                  {p.address || p.Address || '—'}
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Accompanying Relative / Attendant Details */}
          <div className="p-4 bg-teal-50/50 rounded-xl border border-teal-100">
            <div className="flex items-center gap-2 pb-2 mb-3 border-b border-teal-200/60">
              <span className="w-2 h-2 rounded-full bg-teal-600"></span>
              <span className="text-xs font-bold text-teal-900 uppercase tracking-wider">
                2. Accompanying Relative / Attendant Details
              </span>
              <span className="text-[10px] text-teal-700 bg-teal-100 px-2 py-0.5 rounded-full font-medium ml-auto">
                Verified with Patient
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Relative Person Name
                </label>
                <div className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg font-medium text-slate-800">
                  {p.relative?.name || p.relativeName || p.RelativeName || '—'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Relationship to Patient
                </label>
                <div className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg font-medium text-slate-800">
                  {p.relative?.relationship || p.relativeRelation || p.relativeRelationship || p.RelativeRelationship || '—'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Relative Phone (+91)
                </label>
                <div className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg font-mono text-slate-800">
                  {p.relative?.phone || p.relativePhone || p.RelativePhone || '—'}
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Clinical Intake & Blood Group */}
          <div>
            <div className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-100">
              <HeartPulse className="w-4 h-4 text-teal-700" />
              <span className="text-xs font-bold text-teal-800 uppercase tracking-wider">
                3. Clinical Intake & Blood Group
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Blood Group
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800">
                  {p.bloodGroup || p.BloodGroup || '—'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Department / Speciality
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800">
                  {latestVisit.loading ? 'Loading...' : latestVisit.apt?.department && latestVisit.apt.department !== 'General Outpatient' ? latestVisit.apt.department : '—'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Attending Doctor
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800">
                  {latestVisit.loading ? 'Loading...' : latestVisit.apt?.doctorName || '—'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Admission Type
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800">
                  {p.admissionType || 'OPD'}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Assigned Ward Bed
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono text-teal-800">
                  {p.wardBed || 'OPD / No Bed Assigned'}
                </div>
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Reason for Visit
                  {latestVisit.apt && (
                    <span className="ml-1 font-normal text-slate-400">
                      (latest appointment #{latestVisit.apt.appointmentId}, {String(latestVisit.apt.status || '')})
                    </span>
                  )}
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 min-h-[3rem]">
                  {latestVisit.loading ? 'Loading...' : latestVisit.apt ? latestVisit.apt.reason || '—' : 'No appointments yet'}
                </div>
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Known Drug Allergies / Sensitivities
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800">
                  {p.allergies || 'None recorded'}
                </div>
              </div>
            </div>
          </div>

          {/* Section 4: Patient Record & System Identification */}
          <div className="p-4 bg-slate-900/[0.03] rounded-xl border border-slate-200">
            <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-teal-700" />
                <span className="text-xs font-bold text-teal-900 uppercase tracking-wider">
                  4. Patient System Identification & Admission State
                </span>
              </div>
              {/* Admin portal has no discharge API, so it doesn't pass dischargePatient */}
              {dischargePatient && p.status !== 'Discharged' && (
                <button
                  type="button"
                  onClick={() => setShowDischargeConfirm(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Discharge Patient</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Medical Record Number (MRN)
                </label>
                <div className="px-3 py-2 text-xs font-mono font-bold text-teal-800 bg-teal-50 border border-teal-200 rounded-lg">
                  {p.mrn}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Admission Status
                </label>
                <div className="px-3 py-2 text-xs font-semibold rounded-lg bg-white border border-slate-200">
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      p.status === 'Critical'
                        ? 'bg-rose-100 text-rose-800'
                        : p.status === 'Admitted'
                        ? 'bg-amber-100 text-amber-800'
                        : p.status === 'Discharged'
                        ? 'bg-slate-100 text-slate-600'
                        : 'bg-teal-100 text-teal-800'
                    }`}
                  >
                    {p.status}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Registered Date / Time
                </label>
                <div className="px-3 py-2 text-xs font-mono text-slate-700 bg-white border border-slate-200 rounded-lg">
                  {p.registeredAt || p.registrationDate || '30/10/2026, 02:29 pm'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Portal Login Username
                </label>
                <div className="px-3 py-2 text-xs font-mono text-slate-700 bg-white border border-slate-200 rounded-lg">
                  {p.username ? `@${p.username}` : 'No login registered'}
                </div>
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-4 border-t border-slate-100 shrink-0">
            <button
              type="button"
              onClick={handleClose}
              className="w-full sm:w-auto px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer text-center"
            >
              Close Patient Record
            </button>
            <button
              type="button"
              onClick={() => setIsBookModalOpen(true)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors shadow-sm cursor-pointer"
            >
              <CalendarCheck className="w-4 h-4" />
              <span>Book OPD Token</span>
            </button>
            <button
              type="button"
              onClick={handleEdit}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors shadow-sm cursor-pointer"
            >
              <Edit2 className="w-4 h-4" />
              <span>Edit Patient Record</span>
            </button>
          </div>
        </div>
      </div>

      {/* Shared Book Appointment Popup (Step 1 pre-filled with this patient) */}
      {isBookModalOpen && (
        <SuperAdminBookAppointmentModal
          isOpen={isBookModalOpen}
          initialPatient={p}
          onClose={() => setIsBookModalOpen(false)}
          onBooked={() => {
            setIsBookModalOpen(false);
            if (typeof fetchAppointments === 'function') {
              fetchAppointments();
            }
          }}
        />
      )}

      {/* Confirmation Alert Before Discharging (Matches Doctor Deactivation style) */}
      {showDischargeConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 p-4 sm:p-6 w-full max-w-md space-y-4 max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3 shrink-0">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <LogOut className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900">
                  Discharge Patient
                </h3>
                <p className="text-xs text-slate-500 truncate">
                  {formatPersonName(p.name || p.FullName)} · MRN: {p.mrn || p.PatientMRN}
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed overflow-y-auto flex-1 min-h-0">
              Are you sure you want to discharge <span className="font-semibold text-slate-900">{formatPersonName(p.name || p.FullName)}</span>? This action will update the patient's admission status.
            </p>

            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200/80 text-[11px] text-amber-800 space-y-1">
              <p className="font-semibold flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>Bed Allocation & Status Update Notice</span>
              </p>
              <p className="text-slate-600 leading-normal">
                This will set the patient's admission status to Discharged and release any assigned ward bed for sanitization while retaining all medical records and historical intake details.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 text-xs shrink-0">
              <button
                type="button"
                onClick={() => setShowDischargeConfirm(false)}
                disabled={isDischarging}
                className="px-4 py-2 font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (isDischarging) return;
                  setIsDischarging(true);
                  try {
                    const patientId = p.id || p.PatientId || p.patientId;
                    await dischargePatient(patientId);
                    setShowDischargeConfirm(false);
                    setSelectedPatientForDetail(null);
                  } catch (err) {
                    console.error('Failed to discharge patient:', err);
                  } finally {
                    setIsDischarging(false);
                  }
                }}
                disabled={isDischarging}
                className="px-4 py-2 font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isDischarging && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>{isDischarging ? 'Discharging...' : 'Confirm Discharge'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PatientDetailModal;
