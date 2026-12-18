import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Stethoscope,
  GraduationCap,
  Award,
  Phone,
  Mail,
  Building,
  DollarSign,
  Calendar,
  Clock,
  UserX,
  CheckCircle2,
  User,
  Edit2,
  RefreshCw,
  AlertCircle,
  ShieldAlert
} from 'lucide-react';
import { useHMS } from '../context/HMSContext.jsx';
import { doctorAvailabilityService } from '../../../services/doctorAvailabilityService.js';
import { DoctorAvailabilityModal } from '../../../components/doctors/DoctorAvailabilityModal';
import { superAdminAppointmentService } from '../../../services/superAdminAppointmentService.js';
import { formatPersonName, formatDoctorDisplayName } from '../../../utils/format.jsx';
import { DoctorAvatar } from '../../../components/doctors/DoctorAvatar.jsx';
import { resolveDoctorProfileImage } from '../utils/doctorFormValidation.js';

export const DoctorDetailModal = () => {
  const {
    selectedDoctorForDetail,
    setSelectedDoctorForDetail,
    setDoctorToEdit,
    setIsDoctorModalOpen,
    deactivateDoctor,
    getDoctorDetailsByKey,
    patients,
    formatINR,
  } = useHMS();

  const [liveDoc, setLiveDoc] = useState(null);
  const [isLoadingLive, setIsLoadingLive] = useState(false);
  const [fetchError, setFetchError] = useState(null);

  // Doctor Availability schedule (GET /doctor-availability/{doctorId})
  const [availabilitySlots, setAvailabilitySlots] = useState([]);
  const [loadingAvailability, setLoadingAvailability] = useState(false);
  const [availabilityError, setAvailabilityError] = useState(null);
  const [isScheduleOpen, setIsScheduleOpen] = useState(false); // shared schedule manager (same as Admin)
  // This doctor's open appointments from the server (GET /superadmin/appointments?doctorId=);
  // the context list is mock/cached and misses new bookings
  const [docAppointments, setDocAppointments] = useState([]);

  // Deactivation confirmation modal state
  const [showDeactivateConfirm, setShowDeactivateConfirm] = useState(false);
  const [isDeactivating, setIsDeactivating] = useState(false);

  const key =
    selectedDoctorForDetail?.DoctorId ||
    selectedDoctorForDetail?.doctorId ||
    selectedDoctorForDetail?.username ||
    selectedDoctorForDetail?.id;

  const loadDoctorDetails = useCallback(async () => {
    if (!key || !getDoctorDetailsByKey) return;
    setIsLoadingLive(true);
    setFetchError(null);
    try {
      const detailed = await getDoctorDetailsByKey(key);
      if (detailed) {
        setLiveDoc(detailed);
      }
      // Fetch availability slots using doctorId
      const targetDoctorId =
        detailed?.DoctorId ||
        detailed?.doctorId ||
        selectedDoctorForDetail?.DoctorId ||
        selectedDoctorForDetail?.doctorId ||
        selectedDoctorForDetail?.id;

      if (targetDoctorId) {
        setLoadingAvailability(true);
        setAvailabilityError(null);
        try {
          const slots = await doctorAvailabilityService.getDoctorAvailability(targetDoctorId);
          setAvailabilitySlots(Array.isArray(slots) ? slots : []);
        } catch (availErr) {
          setAvailabilityError(availErr.message || 'Availability schedule not found or unavailable.');
          setAvailabilitySlots([]);
        } finally {
          setLoadingAvailability(false);
        }
      }
    } catch (err) {
      setFetchError({
        status: err?.status || err?.response?.status || (err?.statusCode ?? null),
        message: err?.message || 'Failed to fetch live doctor details from backend.',
      });
      setLiveDoc(null);
    } finally {
      setIsLoadingLive(false);
    }
  }, [key, getDoctorDetailsByKey, selectedDoctorForDetail]);

  useEffect(() => {
    const doctorId = selectedDoctorForDetail?.DoctorId || selectedDoctorForDetail?.doctorId;
    setDocAppointments([]);
    if (!doctorId) return;
    let alive = true;
    const OPEN = ['scheduled', 'booked', 'rescheduled', 'in consultation', 'inconsultation'];
    // ponytail: first 100 rows; enough for a details card, use meta.total if a doctor ever has more
    superAdminAppointmentService
      .getAppointments({ doctorId, page: 1, pageSize: 100 })
      .then((res) => {
        if (!alive) return;
        setDocAppointments((res.appointments || []).filter((a) => OPEN.includes(String(a.status || '').toLowerCase())));
      })
      .catch(() => alive && setDocAppointments([]));
    return () => {
      alive = false;
    };
  }, [selectedDoctorForDetail]);

  useEffect(() => {
    setLiveDoc(null);
    setFetchError(null);
    setAvailabilitySlots([]);
    setAvailabilityError(null);
    setShowDeactivateConfirm(false);
    if (key) {
      loadDoctorDetails();
    }
  }, [key, loadDoctorDetails]);

  if (!selectedDoctorForDetail) return null;

  // Determine if backend responded with 404 or "Doctor not found"
  const isNotFound = Boolean(
    fetchError &&
    (fetchError.status === 404 ||
      /not found/i.test(fetchError.message || '') ||
      /doctor not found/i.test(String(fetchError.message || '')))
  );

  // CASE 1: 404 Doctor Not Found – Hide ALL doctor details, display clean centered state
  if (isNotFound) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
        <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto p-6 sm:p-8 text-center space-y-4 animate-in fade-in zoom-in-95 duration-150">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shadow-xs">
            <UserX className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base sm:text-lg font-bold text-slate-900">Doctor Not Found</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              {fetchError?.message || 'The requested doctor profile could not be found on the server (HTTP 404).'}
            </p>
            {key && (
              <span className="inline-block mt-2 font-mono text-[11px] text-slate-600 bg-slate-100 px-2.5 py-1 rounded border border-slate-200">
                Identifier: {String(key)}
              </span>
            )}
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setSelectedDoctorForDetail(null)}
              className="w-full sm:w-auto px-5 py-2.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  // CASE 2: Loading State – Do not display stale or previously loaded information
  if (isLoadingLive && !liveDoc) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
        <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto p-8 text-center space-y-4 animate-in fade-in duration-150">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-teal-50 border border-teal-200 text-teal-600 flex items-center justify-center shadow-xs">
            <RefreshCw className="w-7 h-7 animate-spin" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm sm:text-base font-bold text-slate-900">Loading Doctor Profile...</h3>
            <p className="text-xs text-slate-500">Retrieving verified clinical roster from server</p>
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setSelectedDoctorForDetail(null)}
              className="px-4 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  // CASE 3: Non-404 API Error (e.g. 500, network error) – Show dedicated retry screen
  if (fetchError && !liveDoc) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
        <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto p-6 sm:p-8 text-center space-y-4 animate-in fade-in zoom-in-95 duration-150">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shadow-xs">
            <AlertCircle className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base sm:text-lg font-bold text-slate-900">Failed to Load Doctor Details</h3>
            <p className="text-xs text-rose-600 leading-relaxed">
              {fetchError?.message || 'An unexpected error occurred while communicating with the backend.'}
            </p>
            {fetchError?.status && (
              <span className="inline-block mt-2 font-mono text-[11px] text-rose-700 bg-rose-50 px-2.5 py-1 rounded border border-rose-200">
                HTTP Status: {fetchError.status}
              </span>
            )}
          </div>
          <div className="flex items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={loadDoctorDetails}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl transition-colors cursor-pointer shadow-xs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedDoctorForDetail(null)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  // CASE 4: Doctor Record Found Successfully – Render full standardized details modal
  const doc = liveDoc || selectedDoctorForDetail;

  const assignedPatients = patients.filter(
    (p) => p.assignedDoctorId === doc.id || p.assignedDoctorId === doc.DoctorId
  );

  // Handle deactivation confirmation
  const handleConfirmDeactivate = async () => {
    if (isDeactivating) return;
    setIsDeactivating(true);
    try {
      await deactivateDoctor(doc.id || doc.DoctorId);
      setShowDeactivateConfirm(false);
      setSelectedDoctorForDetail(null);
    } catch {
      // Error toast handled in deactivateDoctor
    } finally {
      setIsDeactivating(false);
    }
  };

  const handleEdit = () => {
    setDoctorToEdit(doc);
    setSelectedDoctorForDetail(null);
    setIsDoctorModalOpen(true);
  };

  const docFullName = doc.name || doc.DoctorName || `${doc.FirstName || doc.firstName || ''} ${doc.LastName || doc.lastName || ''}`.trim() || 'Doctor';
  const cleanFirstName = doc.firstName || doc.FirstName || (docFullName ? docFullName.replace(/^Dr\.?\s*/i, '').split(' ')[0] : 'Doctor');
  const cleanLastName = doc.lastName !== undefined && doc.lastName !== null
    ? doc.lastName
    : (doc.LastName !== undefined && doc.LastName !== null ? doc.LastName : (docFullName ? docFullName.replace(/^Dr\.?\s*/i, '').split(' ').slice(1).join(' ') : ''));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col max-h-[calc(100dvh-2rem)] overflow-hidden my-auto">
        {/* Header - Standardized with dark slate-900 banner */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-900 text-white shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">
            <DoctorAvatar
              doctor={doc}
              alt={formatDoctorDisplayName(docFullName)}
              fallbackType="icon"
              className="w-9 sm:w-10 h-9 sm:h-10 rounded-xl bg-teal-600 text-white shadow-xs border border-teal-500/40"
              iconClassName="w-4 sm:w-5 h-4 sm:h-5"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h2 className="text-sm sm:text-base font-bold text-white truncate">
                  {formatDoctorDisplayName(docFullName)}
                </h2>
                <span className="font-mono text-[11px] text-teal-300 bg-teal-900/60 px-2 py-0.5 rounded border border-teal-700/60 shrink-0">
                  {doc.doctorCode || (doc.DoctorId ? `LH-DOC-${doc.DoctorId}` : (doc.id ? `LH-DOC-${doc.id}` : 'LH-DOC'))}
                </span>
                {doc.gender && (
                  <span className="text-[10px] font-semibold text-teal-100 bg-teal-800/80 px-2 py-0.5 rounded border border-teal-600/60 shrink-0">
                    {doc.gender}
                  </span>
                )}
              </div>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate mt-0.5">
                Specialist Roster Details · Super Admin Clinical Console · Lunar Hospitals
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={loadDoctorDetails}
              disabled={isLoadingLive}
              title="Refresh live profile from GET /doctor-profiles/:key"
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isLoadingLive ? 'animate-spin text-teal-400' : ''}`} />
            </button>
            <button
              onClick={() => setSelectedDoctorForDetail(null)}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body - Standardized Sections */}
        <div className="p-4 sm:p-6 space-y-6 overflow-y-auto flex-1 min-h-0">
          {/* Section 1: Physician Personal & Academic Credentials */}
          <div>
            <div className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-100">
              <span className="text-xs font-bold text-teal-800 uppercase tracking-wider flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-teal-600"></span>
                1. Physician Personal & Credentials
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 items-start">
              {resolveDoctorProfileImage(doc) && (
                <DoctorAvatar
                  doctor={doc}
                  alt={formatDoctorDisplayName(docFullName)}
                  fallbackType="icon"
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-slate-100 text-teal-700 border border-slate-200 shadow-xs"
                  iconClassName="w-8 h-8"
                />
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 flex-1 w-full">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  First Name
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800">
                  {formatPersonName(cleanFirstName)}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Last Name
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800">
                  {cleanLastName ? formatPersonName(cleanLastName) : '—'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Gender
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800">
                  {doc.gender || 'Male'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Medical Speciality
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800">
                  {doc.specialty || doc.specialization || 'Cardiology'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Clinical Experience
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800">
                  {doc.experience || doc.yearsOfExperience || 0} Years
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Qualifications & Degree
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800">
                  {doc.qualification || doc.qualificationDegree || 'MBBS, MD'}
                </div>
              </div>
            </div>
            </div>
          </div>

          {/* Section 2: Clinical Practice Setup & Contact */}
          <div>
            <div className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-100">
              <span className="text-xs font-bold text-teal-800 uppercase tracking-wider flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-teal-600"></span>
                2. Clinical Practice Setup & Contact Details
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Phone Number (+91)
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-800">
                  {doc.phone ? (doc.phone.startsWith('+91') ? doc.phone : `+91 ${doc.phone}`) : '+91 98765 43210'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Hospital Email
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-800 truncate">
                  {doc.email || 'doctor@lunarmhims.in'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Consultation Fee (INR)
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-bold text-teal-700">
                  {formatINR ? formatINR(doc.consultationFee || 1000) : `₹${doc.consultationFee || 1000}`}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  OPD Suite / Cabin
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800">
                  {doc.roomNumber || doc.opdCabin || 'OPD Suite 201'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Duty Status
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800">
                  <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold ${doc.dutyStatus === 'On Duty' || doc.status === 'On Duty'
                    ? 'bg-emerald-100 text-emerald-800'
                    : doc.dutyStatus === 'Inactive' || doc.status === 'Inactive'
                      ? 'bg-rose-100 text-rose-800'
                      : 'bg-amber-100 text-amber-800'
                    }`}>
                    <span className="w-1.5 h-1.5 rounded-full bg-current"></span>
                    {doc.dutyStatus || doc.status || 'On Duty'}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Registration / Medical License
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-800">
                  {doc.licenseNumber || doc.registrationNumber || 'MCI-2026-REG'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Date of Joining (DOJ)
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800">
                  {doc.dateOfJoining || doc.joiningDate || doc.joinedDate || '—'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Employment Status
                </label>
                <div className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800">
                  {doc.currentlyWorking ?? (doc.isCurrentlyWorking ?? !doc.lastWorkingDate) ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                      Currently Working
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-slate-600 font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                      Relieved {doc.lastWorkingDate || doc.relievingDate ? `(${doc.lastWorkingDate || doc.relievingDate})` : ''}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Live Doctor Availability Schedule */}
          <div>
            <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-100">
              <span className="text-xs font-bold text-teal-800 uppercase tracking-wider flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-teal-600"></span>
                3. Live OPD Availability Schedule (GET /doctor-availability/{doc.DoctorId || doc.doctorId || doc.id})
              </span>
              {loadingAvailability && (
                <span className="text-[11px] text-teal-600 flex items-center gap-1 font-medium">
                  <RefreshCw className="w-3 h-3 animate-spin" />
                  Loading Schedule...
                </span>
              )}
            </div>

            {loadingAvailability ? (
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-teal-600" />
                <span>Fetching live consultation schedule from backend...</span>
              </div>
            ) : availabilityError ? (
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-500 flex items-center justify-between">
                <span>{availabilityError}</span>
                <span className="font-mono text-[11px] text-slate-400">Roster Days: {(doc.availableDays || []).join(', ') || 'Mon-Fri'}</span>
              </div>
            ) : availabilitySlots.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {availabilitySlots.map((slot, sIdx) => {
                  const day = slot.DayOfWeek || slot.dayOfWeek || 'Weekday';
                  const start = slot.StartTime || slot.startTime || '09:00';
                  const end = slot.EndTime || slot.endTime || '14:00';
                  const cabin = slot.OpdCabin || slot.opdCabin || doc.roomNumber || 'Cabin 101';
                  const feeVal = slot.ConsultationFee ?? slot.consultationFee ?? doc.consultationFee;
                  const isAvailable = slot.IsAvailable !== false;
                  return (
                    <div
                      key={slot.AvailabilityId || slot.id || sIdx}
                      className="p-3 rounded-xl border border-slate-200 bg-white hover:border-teal-300 transition-colors shadow-2xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-teal-600" />
                          {day}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isAvailable
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                        >
                          {isAvailable ? 'Available' : 'Unavailable'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-600 font-mono">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>{start} - {end}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                        <span className="flex items-center gap-1 truncate max-w-[120px]">
                          <Building className="w-3 h-3 text-slate-400" />
                          {cabin}
                        </span>
                        {feeVal != null && (
                          <span className="font-bold text-teal-700">₹{feeVal}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-500 space-y-1">
                <p className="font-medium text-slate-700">General OPD Working Days</p>
                <p className="font-mono text-[11px] text-slate-600">
                  Days: {(doc.availableDays || []).join(', ') || 'Mon, Tue, Wed, Thu, Fri'} · Timings: {doc.opdTimings || `${doc.opdStartTime || '09:00'} - ${doc.opdEndTime || '14:00'}`}
                </p>
              </div>
            )}
          </div>

          {/* Section 4: System Workload & Assigned Patients */}
          <div>
            <div className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-100">
              <span className="text-xs font-bold text-teal-800 uppercase tracking-wider flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-teal-600"></span>
                4. System Workload & Patient Allocation
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-700">Assigned Inpatients</span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800">
                    {assignedPatients.length} Active
                  </span>
                </div>
                <div className="space-y-1.5">
                  {assignedPatients.length > 0 ? (
                    assignedPatients.slice(0, 3).map((p) => (
                      <div key={p.id} className="text-xs text-slate-600 flex justify-between">
                        <span className="font-medium text-slate-800">{formatPersonName(p.name)}</span>
                        <span className="text-slate-400 font-mono">{p.mrn}</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-400 italic">No inpatients currently assigned to this doctor.</p>
                  )}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-700">Scheduled Appointments</span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800">
                    {docAppointments.length} Booked
                  </span>
                </div>
                <div className="space-y-1.5">
                  {docAppointments.length > 0 ? (
                    docAppointments.slice(0, 3).map((a) => (
                      <div key={a.id} className="text-xs text-slate-600 flex justify-between">
                        <span className="font-medium text-slate-800">{formatPersonName(a.patientName)}</span>
                        <span className="text-slate-400 font-mono">{a.tokenNumber || a.time}</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-400 italic">No OPD appointments booked for this doctor.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-6 bg-slate-50 border-t border-slate-200 shrink-0">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setShowDeactivateConfirm(true)}
              className="px-3.5 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5"
            >
              <UserX className="w-3.5 h-3.5" />
              <span>Deactivate Doctor</span>
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsScheduleOpen(true)}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5 text-teal-600" />
                <span>Manage Schedule</span>
              </button>
              <button
                type="button"
                onClick={handleEdit}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors cursor-pointer shadow-sm"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Edit Doctor</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedDoctorForDetail(null)}
                className="flex-1 sm:flex-none px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer text-center"
              >
                Close Roster Record
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Add / edit / delete the bookable weekly schedule (POST/PUT/DELETE /doctor-availability) */}
      <DoctorAvailabilityModal
        isOpen={isScheduleOpen}
        onClose={() => setIsScheduleOpen(false)}
        doctor={liveDoc || selectedDoctorForDetail}
        onAvailabilityChanged={loadDoctorDetails}
      />

      {/* Confirmation Alert Before Deactivating */}
      {showDeactivateConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 p-4 sm:p-6 w-full max-w-md space-y-4 max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3 shrink-0">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <UserX className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900">
                  Deactivate Doctor
                </h3>
                <p className="text-xs text-slate-500 truncate">
                  {formatDoctorDisplayName(doc.name)} · {doc.specialty}
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed overflow-y-auto flex-1 min-h-0">
              Are you sure you want to deactivate {formatDoctorDisplayName(doc.name)}?
            </p>

            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200/80 text-[11px] text-amber-800 space-y-1">
              <p className="font-semibold flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>Roster & Access Update Notice</span>
              </p>
              <p className="text-slate-600 leading-normal">
                This will set the doctor's roster status to Inactive and suspend portal login access while preserving all clinical appointment history, patients, and credentials.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 text-xs shrink-0">
              <button
                type="button"
                onClick={() => setShowDeactivateConfirm(false)}
                disabled={isDeactivating}
                className="px-4 py-2 font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeactivate}
                disabled={isDeactivating}
                className="px-4 py-2 font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isDeactivating && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>{isDeactivating ? 'Deactivating...' : 'Confirm Deactivation'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DoctorDetailModal;
