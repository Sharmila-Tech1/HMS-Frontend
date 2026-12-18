import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { usePatient } from '../context/PatientContext';
import { patientService } from '../services/patientService';
import ModalPortal from '../../../components/common/ModalPortal';
import { matchDoctorForAppointment } from '../../../utils/appointmentFeeLedger';
import {
  DoctorSlotGrid,
  formatSlotTo12h,
  formatSlotTo24h,
  getLocalDateStr,
  processDoctorSlots,
} from './DoctorSlotGrid';
import { Calendar, Clock, Video, MapPin, FileText, Download, XCircle, RefreshCw, X, ArrowRight, Home, AlertCircle, CheckCircle2, ShieldAlert } from 'lucide-react';
import {
  buildAppointmentSlipData,
  downloadConsultationPassPdf,
} from '../../../utils/printConsultationPass';

const PRIMARY = '#0D9488';
const PRIMARY_DARK = '#0F766E';
const ff = "'Plus Jakarta Sans', system-ui, sans-serif";

const MyAppointments = () => {
  const {
    appointments = [],
    patient,
    cancelAppointment,
    rescheduleAppointment,
    fetchAppointments,
    isLoadingAppointments,
    setActiveTab,
    doctors = []
  } = usePatient();
  const [activeFilter, setActiveFilter] = useState('All');
  const [cancellingId, setCancellingId] = useState(null);
  const [downloadedSlipId, setDownloadedSlipId] = useState(null);
  const [cancelError, setCancelError] = useState('');
  const [cancelModalAppt, setCancelModalAppt] = useState(null);
  const [cancelStep, setCancelStep] = useState(1);
  const [summaryNotesAppt, setSummaryNotesAppt] = useState(null);

  // Reschedule state
  const [rescheduleModalAppt, setRescheduleModalAppt] = useState(null);
  const [newRescheduleDate, setNewRescheduleDate] = useState('');
  const [newRescheduleSlot, setNewRescheduleSlot] = useState('');
  const [rescheduleSlots, setRescheduleSlots] = useState([]);
  const [isLoadingRescheduleSlots, setIsLoadingRescheduleSlots] = useState(false);
  const [isRescheduling, setIsRescheduling] = useState(false);
  const [rescheduleError, setRescheduleError] = useState('');
  const [rescheduleNoSlotsMsg, setRescheduleNoSlotsMsg] = useState('');
  const [rescheduleSuccessMsg, setRescheduleSuccessMsg] = useState('');

  const handleOpenReschedule = (apt) => {
    setRescheduleError('');
    setRescheduleSuccessMsg('');
    setRescheduleNoSlotsMsg('');
    setRescheduleModalAppt(apt);
    setNewRescheduleDate('');
    setNewRescheduleSlot('');
    setRescheduleSlots([]);
  };

  // Fetch live 15-minute slots for doctor ONLY after user selects a new date
  // Specification: API 2 GET /api/v1/doctor-availability/{DoctorId}/slots?date=YYYY-MM-DD
  // Uses the same slot logic as Appointment Booking: shows all slots and renders Booked slots disabled/blocked.
  // Doctor not working that day: "data": [] (show "No slots on this day")
  useEffect(() => {
    if (!rescheduleModalAppt || !newRescheduleDate) {
      setRescheduleSlots([]);
      setRescheduleNoSlotsMsg('');
      setNewRescheduleSlot('');
      setIsLoadingRescheduleSlots(false);
      return;
    }

    let isMounted = true;
    const fetchSlots = async () => {
      setIsLoadingRescheduleSlots(true);
      setRescheduleNoSlotsMsg('');
      setRescheduleError('');
      setNewRescheduleSlot('');
      try {
        const docId =
          rescheduleModalAppt.DoctorId ||
          rescheduleModalAppt.doctorId ||
          doctors.find(
            (d) =>
              d.name?.toLowerCase() === rescheduleModalAppt.doctorName?.toLowerCase() ||
              d.specialty?.toLowerCase() === (rescheduleModalAppt.doctorSpecialty || rescheduleModalAppt.specialization)?.toLowerCase()
          )?.id;

        if (!docId) {
          setRescheduleNoSlotsMsg('Doctor details could not be identified for slot lookup.');
          return;
        }

        const slots = await patientService.getDoctorSlots(docId, newRescheduleDate);
        if (!isMounted) return;

        // Doctor not working that day
        if (!slots || slots.length === 0) {
          setRescheduleSlots([]);
          setRescheduleNoSlotsMsg('No slots on this day');
          setNewRescheduleSlot('');
          return;
        }

        const processedSlots = processDoctorSlots(slots, newRescheduleDate);
        setRescheduleSlots(processedSlots);

        if (processedSlots.length === 0) {
          setRescheduleNoSlotsMsg('No available slots on this day. Please pick another date.');
          setNewRescheduleSlot('');
        } else {
          const firstAvailable = processedSlots.find((s) => !s.isBooked);
          setNewRescheduleSlot(firstAvailable ? firstAvailable.rawTime : '');
        }
      } catch (err) {
        if (!isMounted) return;
        setRescheduleSlots([]);
        setRescheduleNoSlotsMsg(err.message || 'Unable to load slots for this date. Please pick another date.');
      } finally {
        if (isMounted) setIsLoadingRescheduleSlots(false);
      }
    };

    fetchSlots();

    return () => {
      isMounted = false;
    };
  }, [rescheduleModalAppt, newRescheduleDate, doctors]);

  // Handle Confirm Reschedule
  // Specification: API 3 PATCH /api/v1/patient-appointments/{AppointmentId}/reschedule
  // Payload: { newAppointmentDateTime: "dateTslotTime" } (e.g. 2026-11-23T10:00)
  // On success reload API 1: appointment shows new time and Status Rescheduled
  const handleConfirmReschedule = async (e) => {
    e.preventDefault();
    if (!rescheduleModalAppt) return;
    if (!newRescheduleSlot) {
      setRescheduleError('Please select an available time slot.');
      return;
    }

    const pickedSlot = rescheduleSlots.find(
      (s) => s.rawTime === newRescheduleSlot || s.display12h === newRescheduleSlot
    );
    if (pickedSlot?.isBooked) {
      setRescheduleError('This slot is already booked. Please select an available time slot.');
      return;
    }

    setIsRescheduling(true);
    setRescheduleError('');
    setRescheduleSuccessMsg('');

    try {
      // Ensure SlotTime is 24h HH:mm format
      let slotTimeClean = newRescheduleSlot.trim();
      if (/^\d{1,2}:\d{2}$/.test(slotTimeClean)) {
        const [h, m] = slotTimeClean.split(':');
        slotTimeClean = `${h.padStart(2, '0')}:${m}`;
      } else {
        const converted = formatSlotTo24h(newRescheduleDate, slotTimeClean);
        slotTimeClean = converted?.split('T')[1];
      }

      const newAppointmentDateTime = `${newRescheduleDate}T${slotTimeClean}`;

      if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(newAppointmentDateTime)) {
        throw new Error('appointmentDateTime must look like 2026-10-20T');
      }

      const oldId = rescheduleModalAppt.rawId || rescheduleModalAppt.appointmentId || rescheduleModalAppt.id;
      const cleanId = String(oldId).replace(/^APT-/i, '');

      // Call API 3 PATCH /api/v1/patient-appointments/{AppointmentId}/reschedule
      const res = await rescheduleAppointment(cleanId, {
        newAppointmentDateTime,
        slotId: pickedSlot?.slotId
      });

      setRescheduleSuccessMsg(
        res?.message || `Appointment successfully rescheduled to ${newRescheduleDate} at ${formatSlotTo12h(slotTimeClean)}.`
      );

      setTimeout(() => {
        setRescheduleModalAppt(null);
        setRescheduleSuccessMsg('');
      }, 1400);
    } catch (err) {
      setRescheduleError(err.message || 'Failed to reschedule appointment. Please try again.');
    } finally {
      setIsRescheduling(false);
    }
  };

  const todayStr = getLocalDateStr(0);

  // Helper to determine if appointment has passed (strictly prior dates)
  const isPastAppointment = (apt) => {
    if (!apt) return false;
    const rawStatus = String(apt.status || '').toLowerCase();
    // Cancelled appointments must NEVER be treated as completed past visits
    if (rawStatus === 'cancelled' || rawStatus === 'canceled') {
      return false;
    }
    if (rawStatus === 'completed' || rawStatus === 'noshow' || rawStatus === 'no-show') {
      return true;
    }
    const aptDate = apt.date || String(apt.appointmentDateTime || '').slice(0, 10);
    if (aptDate && aptDate < todayStr) {
      return true;
    }
    return false;
  };

  const getDisplayStatus = (apt) => {
    const raw = String(apt?.status || 'Scheduled').trim();
    const lower = raw.toLowerCase();
    if (lower === 'cancelled' || lower === 'canceled') return 'Cancelled';
    if (lower === 'completed') return 'Completed';
    if (lower === 'rescheduled' && !isPastAppointment(apt)) return 'Rescheduled';
    if (isPastAppointment(apt)) return 'Completed';
    return raw;
  };

  const filteredAppointments = (appointments || []).map((apt) => {
    const displayStatus = getDisplayStatus(apt);
    return {
      ...apt,
      displayStatus
    };
  }).filter((apt) => {
    if (!apt) return false;
    const status = String(apt.displayStatus || apt.status || '').trim().toLowerCase();
    const rawDate = apt.date || apt.appointmentDateTime || '';
    const match = String(rawDate).trim().match(/^(\d{4}-\d{2}-\d{2})/);
    const aptDate = match ? match[1] : '';
    const isCancelled = status === 'cancelled' || status === 'canceled' || String(apt.status || '').trim().toLowerCase() === 'cancelled' || String(apt.status || '').trim().toLowerCase() === 'canceled';

    if (activeFilter === 'All') return true;
    if (activeFilter === 'Today') return aptDate === todayStr && !isCancelled;
    if (activeFilter === 'Scheduled') {
      return !isCancelled && !isPastAppointment(apt) && (status === 'scheduled' || status === 'upcoming' || status === 'booked' || status === 'in consultation' || status === 'in-consultation');
    }
    if (activeFilter === 'Rescheduled') return !isCancelled && !isPastAppointment(apt) && status === 'rescheduled';
    if (activeFilter === 'Completed') {
      // Cancelled appointments must never appear under the Completed filter
      if (isCancelled) return false;
      return status === 'completed' || isPastAppointment(apt);
    }
    if (activeFilter === 'Cancelled') return isCancelled;
    return status === activeFilter.toLowerCase();
  }).sort((a, b) => {
    const rawDateA = a.date || a.appointmentDateTime || '';
    const rawDateB = b.date || b.appointmentDateTime || '';
    const matchA = String(rawDateA).trim().match(/^(\d{4}-\d{2}-\d{2})/);
    const matchB = String(rawDateB).trim().match(/^(\d{4}-\d{2}-\d{2})/);
    const dateA = matchA ? matchA[1] : '';
    const dateB = matchB ? matchB[1] : '';

    const isTodayA = dateA === todayStr;
    const isTodayB = dateB === todayStr;

    // 1. Today's appointments always sort first at the top
    if (isTodayA && !isTodayB) return -1;
    if (!isTodayA && isTodayB) return 1;

    // 2. Future active appointments (Scheduled, Rescheduled) sort next, earliest date first
    const statusA = String(a.displayStatus || a.status || '').toLowerCase();
    const statusB = String(b.displayStatus || b.status || '').toLowerCase();
    const isActiveA = dateA > todayStr && (statusA === 'scheduled' || statusA === 'rescheduled' || statusA === 'upcoming' || statusA === 'booked');
    const isActiveB = dateB > todayStr && (statusB === 'scheduled' || statusB === 'rescheduled' || statusB === 'upcoming' || statusB === 'booked');

    if (isActiveA && !isActiveB) return -1;
    if (!isActiveA && isActiveB) return 1;

    if (isActiveA && isActiveB) {
      if (dateA !== dateB) return dateA.localeCompare(dateB);
      const timeA = String(a.time24 || a.time || '');
      const timeB = String(b.time24 || b.time || '');
      return timeA.localeCompare(timeB);
    }

    // 3. For remaining appointments (Cancelled, Completed, Past):
    // Sort descending by date (most recent first)
    if (dateA && dateB && dateA !== dateB) {
      return dateB.localeCompare(dateA);
    }
    const timeA = String(a.time24 || a.time || '');
    const timeB = String(b.time24 || b.time || '');
    return timeB.localeCompare(timeA);
  });

  const handleOpenCancel = (apt) => {
    setCancelError('');
    setCancelStep(1);
    setCancelModalAppt(apt);
  };

  const handleCloseCancelModal = () => {
    if (cancellingId) return;
    setCancelModalAppt(null);
    setCancelStep(1);
    setCancelError('');
  };

  const handleProceedToFinalCancel = () => {
    if (!cancelModalAppt || cancellingId) return;
    setCancelError('');
    setCancelStep(2);
  };

  const handleConfirmCancel = async () => {
    if (!cancelModalAppt || cancelStep !== 2) return;
    setCancelError('');

    const idToCancel = cancelModalAppt.rawId || cancelModalAppt.appointmentId || cancelModalAppt.id;
    setCancellingId(idToCancel);
    try {
      await cancelAppointment(idToCancel);
      setCancelModalAppt(null);
      setCancelStep(1);
    } catch (err) {
      setCancelError(err.message || 'Failed to cancel appointment. Please try again.');
    } finally {
      setCancellingId(null);
    }
  };

  const statusStyle = (status) => {
    const s = String(status || '').trim().toLowerCase();
    if (s === 'scheduled' || s === 'upcoming' || s === 'booked') return { color: PRIMARY, background: `${PRIMARY}12` };
    if (s === 'rescheduled') return { color: '#0891B2', background: '#E0F2FE' };
    if (s === 'in consultation' || s === 'in-consultation') return { color: '#0284C7', background: '#E0F2FE' };
    if (s === 'completed') return { color: '#059669', background: '#D1FAE5' };
    if (s === 'noshow' || s === 'no-show') return { color: '#D97706', background: '#FEF3C7' };
    if (s === 'cancelled' || s === 'canceled') return { color: '#E11D48', background: '#FFF1F2' };
    return { color: '#E11D48', background: '#FFF1F2' };
  };

  const handleDownloadSlip = (apt) => {
    if (!apt) return;
    const matchedDoctor = matchDoctorForAppointment(apt, doctors);
    const slipData = buildAppointmentSlipData({
      appointment: apt,
      doctor: matchedDoctor,
      patient,
    });
    downloadConsultationPassPdf(slipData);
    const key = apt.rawId || apt.appointmentId || apt.id;
    setDownloadedSlipId(key);
    setTimeout(() => {
      setDownloadedSlipId((prev) => (prev === key ? null : prev));
    }, 2500);
  };

  // Hide Reschedule & Cancel buttons if appointment date/time has passed or cancelled/completed
  const canCancel = (apt) => {
    if (!apt) return false;
    if (isPastAppointment(apt)) return false;
    const s = String(apt.displayStatus || apt.status || '').trim().toLowerCase();
    return s === 'scheduled' || s === 'rescheduled' || s === 'upcoming' || s === 'booked';
  };

  return (
    <div className="space-y-6" style={{ fontFamily: ff, color: '#0F172A' }}>

      {/* Header & Filter Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[9px] font-mono tracking-[0.2em] font-bold uppercase" style={{ color: PRIMARY }}>
              LUNAR HOSPITALS — PATIENT PORTAL
            </span>
          </div>
          <h2 className="text-2xl font-extrabold uppercase tracking-tight" style={{ color: '#0F172A' }}>
            MY APPOINTMENTS
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage your hospital consultations, track appointment status, or review past visits.
          </p>
        </div>

        {/* Actions & Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full sm:w-auto">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fetchAppointments({ force: true })}
              disabled={isLoadingAppointments}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:text-teal-700 hover:border-teal-300 text-[11px] sm:text-xs font-bold font-mono uppercase tracking-wider transition-all shadow-2xs cursor-pointer disabled:opacity-50"
              title="Refresh Appointments"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-teal-600 ${isLoadingAppointments ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:text-teal-700 hover:border-teal-300 hover:bg-teal-50/50 text-[11px] sm:text-xs font-bold font-mono uppercase tracking-wider transition-all shadow-2xs cursor-pointer"
            >
              <Home className="w-3.5 h-3.5 text-teal-600" />
              <span>Home</span>
            </button>
          </div>

          <div className="flex overflow-x-auto max-w-full scrollbar-none bg-white p-1 rounded-xl border border-slate-200/80 shadow-xs">
            {['All', 'Today', 'Scheduled', 'Rescheduled', 'Completed', 'Cancelled'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveFilter(tab)}
                className="px-3 sm:px-4 py-1.5 sm:py-2 text-[10px] sm:text-[10.5px] font-mono font-bold rounded-lg uppercase tracking-wide whitespace-nowrap transition-all cursor-pointer"
                style={
                  activeFilter === tab
                    ? { background: PRIMARY, color: 'white' }
                    : { color: '#64748b' }
                }
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Cancel Error Alert */}
      {cancelError && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 p-3.5 rounded-xl text-xs font-semibold flex items-center justify-between">
          <span>{cancelError}</span>
          <button onClick={() => setCancelError('')} className="text-rose-500 hover:text-rose-700 text-xs font-bold">Dismiss</button>
        </div>
      )}

      {/* Appointment Cards */}
      {isLoadingAppointments && appointments.length === 0 ? (
        <div className="bg-white p-8 sm:p-12 rounded-2xl border border-slate-200/80 text-center space-y-3">
          <div className="w-8 h-8 border-2 border-teal-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-mono font-bold text-slate-500 uppercase tracking-wider">Fetching Appointments...</p>
        </div>
      ) : filteredAppointments.length === 0 ? (
        <div className="bg-white p-8 sm:p-12 rounded-2xl border border-slate-200/80 text-center space-y-4">
          <div
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center mx-auto"
            style={{ background: `${PRIMARY}12` }}
          >
            <Calendar className="w-7 h-7 sm:w-8 sm:h-8" style={{ color: PRIMARY }} />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-extrabold uppercase tracking-tight" style={{ color: '#0F172A' }}>
              No {activeFilter === 'All' ? '' : activeFilter} Appointments
            </h3>
            <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-sm mx-auto">
              You do not have any appointments under the "{activeFilter}" filter right now.
            </p>
          </div>
          <button
            onClick={() => setActiveTab('book')}
            className="w-full sm:w-auto justify-center text-white font-mono font-bold py-2.5 px-6 rounded-full text-[10.5px] uppercase tracking-[0.12em] transition-colors cursor-pointer inline-flex items-center gap-2 group"
            style={{ background: PRIMARY }}
            onMouseEnter={e => e.currentTarget.style.background = PRIMARY_DARK}
            onMouseLeave={e => e.currentTarget.style.background = PRIMARY}
          >
            BOOK NEW APPOINTMENT <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredAppointments.map((apt) => {
            const isCancelling = cancellingId === (apt.rawId || apt.appointmentId || apt.id);

            return (
              <div
                key={apt.id || apt.rawId}
                className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6"
              >
                <div className="flex items-start gap-3 sm:gap-4">
                  <img
                    src={apt.doctorAvatar}
                    alt={apt.doctorName}
                    className="w-12 h-12 sm:w-16 sm:h-16 rounded-xl object-cover border border-slate-200 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 sm:gap-2 mb-1 flex-wrap">
                      <span
                        className="text-[9.5px] font-mono font-bold px-2 py-0.5 rounded-md"
                        style={{ color: PRIMARY, background: `${PRIMARY}10` }}
                      >
                        {apt.id}
                      </span>
                      <span
                        className="text-[9.5px] font-mono font-extrabold px-2 py-0.5 rounded-md uppercase tracking-wide"
                        style={statusStyle(apt.displayStatus || apt.status)}
                      >
                        {apt.displayStatus || apt.status}
                      </span>
                      {String(apt.date || apt.appointmentDateTime || '').slice(0, 10) === todayStr && (
                        <span className="text-[9.5px] font-mono font-extrabold px-2 py-0.5 rounded-md uppercase tracking-wide bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                          Today
                        </span>
                      )}
                    </div>
                    <h3 className="font-extrabold text-sm sm:text-base text-slate-900 truncate">{apt.doctorName}</h3>
                    <p className="text-xs font-bold" style={{ color: PRIMARY }}>{apt.doctorSpecialty}</p>

                    <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 sm:gap-4 mt-2 text-[11px] font-semibold text-slate-500">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 shrink-0" style={{ color: PRIMARY }} />
                        <span>{apt.date} at {apt.time}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {apt.mode === 'Video Call' ? (
                          <Video className="w-3.5 h-3.5 shrink-0" style={{ color: PRIMARY }} />
                        ) : (
                          <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: PRIMARY }} />
                        )}
                        <span className="truncate">{apt.location}</span>
                      </div>
                      <div className="flex items-center gap-1 bg-teal-50 px-2 py-0.5 rounded text-teal-800 font-mono font-bold text-[10px] border border-teal-200/60">
                        <span>Fee: {apt.fee || (apt.consultationFee ? `₹${apt.consultationFee}` : (
                          (() => {
                            const matched = matchDoctorForAppointment(apt, doctors);
                            return matched?.fee || (matched?.consultationFee ? `₹${matched.consultationFee}` : '₹500');
                          })()
                        ))}</span>
                      </div>
                      {apt.reason && (
                        <div className="w-full text-slate-600 text-xs mt-1 bg-slate-50 p-2 rounded-lg border border-slate-100 break-words">
                          <strong>Reason:</strong> {apt.reason}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions: Reschedule & Cancel buttons for Scheduled & Rescheduled */}
                <div className="flex flex-wrap items-center gap-2 pt-3 md:pt-0 border-t md:border-0 border-slate-100">
                  {canCancel(apt) && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleOpenReschedule(apt)}
                        className="w-full sm:w-auto justify-center bg-teal-50 hover:bg-teal-100 text-teal-700 font-mono font-semibold px-4 py-2.5 sm:py-2 rounded-full text-[10px] uppercase tracking-wide flex items-center gap-1.5 transition-colors cursor-pointer border border-teal-200 shadow-2xs"
                        title="Reschedule Appointment"
                      >
                        <Calendar className="w-3.5 h-3.5 text-teal-600" /> RESCHEDULE
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenCancel(apt)}
                        disabled={isCancelling}
                        className="w-full sm:w-auto justify-center bg-rose-50 hover:bg-rose-100 text-rose-700 font-mono font-semibold px-4 py-2.5 sm:py-2 rounded-full text-[10px] uppercase tracking-wide flex items-center gap-1.5 transition-colors cursor-pointer border border-rose-200 disabled:opacity-50 shadow-2xs"
                      >
                        {isCancelling ? (
                          <>
                            <span className="w-3 h-3 border-2 border-rose-600 border-t-transparent rounded-full animate-spin" />
                            CANCELLING...
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3.5 h-3.5" /> CANCEL APPOINTMENT
                          </>
                        )}
                      </button>
                    </>
                  )}
                  {apt.displayStatus === 'Cancelled' && (
                    <div className="flex items-center gap-1.5 text-rose-600 bg-rose-50 border border-rose-200/80 px-3.5 py-1.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider">
                      <XCircle className="w-3.5 h-3.5 text-rose-500" />
                      <span>Cancelled Consultation</span>
                    </div>
                  )}
                  {apt.displayStatus !== 'Cancelled' && (
                    <button
                      type="button"
                      onClick={() => handleDownloadSlip(apt)}
                      className="w-full sm:w-auto justify-center bg-slate-50 hover:bg-slate-100 text-slate-700 font-mono font-semibold px-4 py-2.5 sm:py-2 rounded-full text-[10px] uppercase tracking-wide flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-200 shadow-2xs"
                      title="Download Booking Slip PDF"
                    >
                      {downloadedSlipId === (apt.rawId || apt.appointmentId || apt.id) ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> SLIP DOWNLOADED
                        </>
                      ) : (
                        <>
                          <Download className="w-3.5 h-3.5 text-teal-600" /> DOWNLOAD SLIP
                        </>
                      )}
                    </button>
                  )}
                  {apt.displayStatus !== 'Cancelled' && (apt.status === 'Completed' || apt.displayStatus === 'Completed') && (
                    <button
                      onClick={() => setSummaryNotesAppt(apt)}
                      className="w-full sm:w-auto justify-center font-mono font-bold px-4 py-2.5 sm:py-2 rounded-full text-[10px] uppercase tracking-wide flex items-center gap-1.5 transition-colors cursor-pointer border"
                      style={{ color: PRIMARY, borderColor: PRIMARY, background: 'transparent' }}
                      onMouseEnter={e => { e.currentTarget.style.background = PRIMARY; e.currentTarget.style.color = 'white'; }}
                      onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = PRIMARY; }}
                    >
                      <FileText className="w-3.5 h-3.5" /> VIEW DOCTOR NOTES
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleModalAppt && (
        <ModalPortal>
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl max-w-lg w-full p-4 sm:p-6 shadow-2xl border border-slate-200/80 space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-extrabold uppercase tracking-tight text-slate-900 text-sm sm:text-base">RESCHEDULE APPOINTMENT</h3>
                    <p className="text-[10px] font-mono font-semibold text-slate-400">#{rescheduleModalAppt.rawId || rescheduleModalAppt.id}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setRescheduleModalAppt(null)}
                  className="text-slate-400 hover:text-slate-600 cursor-pointer p-1 rounded-lg hover:bg-slate-100 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Current Appointment Snapshot */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between text-xs">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block font-bold">Current Booking</span>
                  <span className="font-bold text-slate-900">{rescheduleModalAppt.doctorName}</span>
                  <span className="text-slate-500 block text-[11px]">{rescheduleModalAppt.date} at {rescheduleModalAppt.time}</span>
                </div>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-teal-100/70 text-teal-800">
                  {rescheduleModalAppt.doctorSpecialty || rescheduleModalAppt.specialization}
                </span>
              </div>

              {/* Error & Success Banners */}
              {rescheduleError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2 font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{rescheduleError}</span>
                </div>
              )}
              {rescheduleSuccessMsg && (
                <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-xs flex items-center gap-2 font-medium">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-teal-600" />
                  <span>{rescheduleSuccessMsg}</span>
                </div>
              )}

              <form onSubmit={handleConfirmReschedule} className="space-y-4">
                <div>
                  <label className="block text-[10.5px] font-mono font-bold text-slate-700 uppercase tracking-[0.15em] mb-1.5">
                    Select New Consultation Date
                  </label>
                  <div className="grid grid-cols-3 gap-2 mb-2">
                    {[
                      { label: 'Today', date: getLocalDateStr(0) },
                      { label: 'Tomorrow', date: getLocalDateStr(1) },
                      { label: 'In 2 Days', date: getLocalDateStr(2) },
                    ].map((item) => {
                      const isPicked = newRescheduleDate === item.date;
                      return (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => setNewRescheduleDate(item.date)}
                          className="py-1.5 px-2 rounded-xl text-[10px] font-mono font-bold uppercase tracking-wide border transition-all cursor-pointer text-center"
                          style={
                            isPicked
                              ? { background: PRIMARY, color: 'white', borderColor: PRIMARY }
                              : { background: 'white', color: '#475569', borderColor: '#e2e8f0' }
                          }
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="date"
                    required
                    min={getLocalDateStr(0)}
                    value={newRescheduleDate}
                    onChange={(e) => setNewRescheduleDate(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-[10.5px] font-mono font-bold text-slate-700 uppercase tracking-[0.15em]">
                      Select New 15-Min Slot
                    </label>
                    {isLoadingRescheduleSlots && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono text-teal-600">
                        <RefreshCw className="w-3 h-3 animate-spin" /> Checking slots...
                      </span>
                    )}
                    {!isLoadingRescheduleSlots && newRescheduleDate && rescheduleSlots.length > 0 && (
                      <span className="text-[10px] font-mono font-bold text-teal-700">
                        {rescheduleSlots.filter((s) => !s.isBooked).length} Available
                      </span>
                    )}
                  </div>

                  {!newRescheduleDate ? (
                    <div className="p-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/80 text-center text-xs text-slate-500">
                      Please select a new date above to load available 15-minute slots.
                    </div>
                  ) : isLoadingRescheduleSlots ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 py-2">
                      {[...Array(6)].map((_, i) => (
                        <div key={i} className="h-9 rounded-xl bg-slate-100 animate-pulse border border-slate-200/50" />
                      ))}
                    </div>
                  ) : rescheduleNoSlotsMsg ? (
                    <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/80 text-amber-900 space-y-2 text-xs">
                      <p className="font-semibold text-amber-950">{rescheduleNoSlotsMsg}</p>
                      <button
                        type="button"
                        onClick={() => {
                          const d = new Date(`${newRescheduleDate}T00:00:00`);
                          d.setDate(d.getDate() + 1);
                          const yyyy = d.getFullYear();
                          const mm = String(d.getMonth() + 1).padStart(2, '0');
                          const dd = String(d.getDate()).padStart(2, '0');
                          setNewRescheduleDate(`${yyyy}-${mm}-${dd}`);
                        }}
                        className="px-3 py-1 rounded-lg bg-amber-200/90 hover:bg-amber-300 text-amber-950 font-mono font-bold text-[10px] uppercase tracking-wide cursor-pointer"
                      >
                        Check Next Day →
                      </button>
                    </div>
                  ) : rescheduleSlots.length === 0 ? (
                    <p className="text-xs text-slate-400 py-2">No slots on this day. Please pick another date.</p>
                  ) : (
                    <div className="space-y-2.5">
                      <DoctorSlotGrid
                        slots={rescheduleSlots}
                        selectedSlot={newRescheduleSlot}
                        onSelectSlot={setNewRescheduleSlot}
                        maxHeightClass="max-h-48"
                        primaryColor={PRIMARY}
                      />
                      {rescheduleSlots.every((s) => s.isBooked) && (
                        <div className="p-3 rounded-xl border border-amber-200 bg-amber-50/80 text-amber-900 flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-amber-950">All slots on this day are booked. Please pick another date.</span>
                          <button
                            type="button"
                            onClick={() => {
                              const d = new Date(`${newRescheduleDate}T00:00:00`);
                              d.setDate(d.getDate() + 1);
                              const yyyy = d.getFullYear();
                              const mm = String(d.getMonth() + 1).padStart(2, '0');
                              const dd = String(d.getDate()).padStart(2, '0');
                              setNewRescheduleDate(`${yyyy}-${mm}-${dd}`);
                            }}
                            className="px-3 py-1 rounded-lg bg-amber-200/90 hover:bg-amber-300 text-amber-950 font-mono font-bold text-[10px] uppercase tracking-wide cursor-pointer shrink-0"
                          >
                            Check Next Day →
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setRescheduleModalAppt(null)}
                    disabled={isRescheduling}
                    className="px-4 py-2.5 rounded-full border border-slate-200 text-slate-600 hover:text-slate-800 font-mono font-bold text-[10.5px] uppercase tracking-wide cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isRescheduling || !newRescheduleSlot || isLoadingRescheduleSlots}
                    className="text-white font-mono font-bold py-2.5 px-6 rounded-full text-[10.5px] uppercase tracking-wide cursor-pointer disabled:opacity-50 flex items-center gap-2 active:scale-[0.98]"
                    style={{ background: PRIMARY }}
                    onMouseEnter={e => { if (!isRescheduling && newRescheduleSlot) e.currentTarget.style.background = PRIMARY_DARK; }}
                    onMouseLeave={e => e.currentTarget.style.background = PRIMARY}
                  >
                    {isRescheduling ? (
                      <>
                        <span className="w-3 h-3 border-2 border-white/50 border-t-white rounded-full animate-spin" />
                        Rescheduling...
                      </>
                    ) : (
                      <>Confirm Reschedule</>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Cancellation Confirmation Pop-up Modal */}
      {cancelModalAppt && (
        <ModalPortal>
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 overflow-y-auto animate-in fade-in duration-150">
            <div className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-slate-200/80 space-y-4 max-h-[92vh] overflow-y-auto">
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-rose-50 border border-rose-200/80 flex items-center justify-center shrink-0 text-rose-600">
                    <AlertCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold uppercase tracking-tight text-slate-900 text-base sm:text-lg">
                      Cancel Appointment?
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Please reverify the details below before cancelling.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCloseCancelModal}
                  disabled={Boolean(cancellingId)}
                  className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer transition-colors disabled:opacity-50"
                  title="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Reverification Card */}
              <div className="bg-slate-50 rounded-xl p-3.5 sm:p-4 border border-slate-200/80 space-y-3">
                <div className="flex items-center gap-3">
                  <img
                    src={cancelModalAppt.doctorAvatar}
                    alt={cancelModalAppt.doctorName}
                    className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span
                        className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded"
                        style={{ color: PRIMARY, background: `${PRIMARY}12` }}
                      >
                        {cancelModalAppt.id}
                      </span>
                      <span className="text-[9px] font-mono font-extrabold px-1.5 py-0.5 rounded uppercase tracking-wide bg-amber-50 text-amber-700 border border-amber-200/60">
                        {cancelModalAppt.status}
                      </span>
                    </div>
                    <h4 className="font-extrabold text-sm text-slate-900 truncate">
                      {cancelModalAppt.doctorName}
                    </h4>
                    <p className="text-xs font-semibold" style={{ color: PRIMARY }}>
                      {cancelModalAppt.doctorSpecialty}
                    </p>
                  </div>
                </div>

                {/* Consultation Date & Time details */}
                <div className="pt-2.5 border-t border-slate-200/70 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600">
                  <div className="flex items-center gap-2 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200/60 shadow-2xs">
                    <Calendar className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                    <span className="font-semibold text-slate-700">{cancelModalAppt.date}</span>
                  </div>
                  <div className="flex items-center gap-2 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200/60 shadow-2xs">
                    <Clock className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                    <span className="font-semibold text-slate-700">{cancelModalAppt.time}</span>
                  </div>
                </div>

                {/* Location or Mode */}
                {cancelModalAppt.location && (
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 pt-0.5">
                    {cancelModalAppt.mode === 'Video Call' ? (
                      <Video className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                    ) : (
                      <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                    )}
                    <span className="truncate">{cancelModalAppt.location}</span>
                  </div>
                )}

                {/* Reason */}
                {cancelModalAppt.reason && (
                  <div className="text-[11px] text-slate-600 bg-white p-2.5 rounded-lg border border-slate-200/60 break-words leading-relaxed">
                    <span className="font-bold text-slate-800">Reason for visit: </span>
                    {cancelModalAppt.reason}
                  </div>
                )}
              </div>

              {/* Warning Callout Notice */}
              <div className="bg-amber-50/80 border border-amber-200/90 rounded-xl p-3 text-[11px] text-amber-900 leading-relaxed flex items-start gap-2">
                <span className="text-amber-600 font-bold shrink-0 mt-0.5">⚠️</span>
                <div>
                  Cancelling will permanently release this consultation slot back to the clinic. If you only wish to change your appointment date or time, you can close this and click <span className="font-bold text-teal-800">Reschedule</span> instead.
                </div>
              </div>

              {/* Footer Buttons */}
              <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleCloseCancelModal}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-mono font-bold text-[10.5px] uppercase tracking-wide cursor-pointer transition-colors text-center"
                >
                  Keep Appointment
                </button>

                <button
                  type="button"
                  onClick={handleProceedToFinalCancel}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white font-mono font-bold text-[10.5px] uppercase tracking-wide cursor-pointer transition-all flex items-center justify-center gap-2 shadow-sm shadow-rose-200"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Yes, Cancel Appointment</span>
                </button>
              </div>
            </div>

            {/* Short Final Confirmation Pop-up (Double Verification) */}
            {cancelStep === 2 && (
              <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/40 p-4 animate-in fade-in duration-150">
                <div className="bg-white rounded-2xl max-w-[330px] w-full p-5 shadow-2xl border border-slate-200/90 text-center space-y-3.5">
                  <div className="w-10 h-10 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto text-rose-600">
                    <ShieldAlert className="w-5 h-5" />
                  </div>

                  <div className="space-y-1">
                    <h4 className="font-extrabold uppercase tracking-tight text-slate-900 text-sm">
                      Are You Sure?
                    </h4>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Cancel your appointment with <span className="font-semibold text-slate-700">{cancelModalAppt.doctorName}</span>? This cannot be undone.
                    </p>
                  </div>

                  {cancelError && (
                    <div className="bg-rose-50 border border-rose-200 text-rose-700 p-2.5 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 text-left">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-600" />
                      <span>{cancelError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setCancelStep(1);
                        setCancelError('');
                      }}
                      disabled={Boolean(cancellingId)}
                      className="px-3 py-2 rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-mono font-bold text-[10px] uppercase tracking-wide cursor-pointer transition-colors disabled:opacity-50"
                    >
                      No
                    </button>

                    <button
                      type="button"
                      onClick={handleConfirmCancel}
                      disabled={Boolean(cancellingId)}
                      className="px-3 py-2 rounded-full bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white font-mono font-bold text-[10px] uppercase tracking-wide cursor-pointer transition-all disabled:opacity-50 flex items-center justify-center gap-1.5 shadow-sm shadow-rose-200"
                    >
                      {cancellingId ? (
                        <>
                          <span className="w-3 h-3 border-2 border-white/50 border-t-white rounded-full animate-spin" />
                          <span>Cancelling</span>
                        </>
                      ) : (
                        <span>Yes, Cancel</span>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </ModalPortal>
      )}

      {/* Summary Notes Modal */}
      {summaryNotesAppt && (
        <ModalPortal>
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl max-w-lg w-full p-4 sm:p-6 shadow-2xl border border-slate-200/80 space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <h3 className="font-extrabold uppercase tracking-tight text-slate-900 text-base sm:text-lg">CONSULTATION NOTES</h3>
                <button onClick={() => setSummaryNotesAppt(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer p-1">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-2 text-sm">
                <p className="font-bold text-xs sm:text-sm" style={{ color: PRIMARY }}>{summaryNotesAppt.doctorName} • {summaryNotesAppt.doctorSpecialty}</p>
                <p className="text-slate-500 text-xs font-mono">Date: {summaryNotesAppt.date}</p>
                <div className="p-3 sm:p-4 rounded-xl bg-slate-50 border border-slate-200/70 text-slate-700 leading-relaxed font-mono text-xs break-words">
                  {summaryNotesAppt.summaryNotes || 'No physician notes filed.'}
                </div>
              </div>
              <button
                onClick={() => setSummaryNotesAppt(null)}
                className="w-full text-white font-mono font-bold py-2.5 px-6 rounded-full text-[10.5px] uppercase tracking-[0.12em] cursor-pointer"
                style={{ background: PRIMARY }}
                onMouseEnter={e => e.currentTarget.style.background = PRIMARY_DARK}
                onMouseLeave={e => e.currentTarget.style.background = PRIMARY}
              >
                CLOSE NOTES
              </button>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};

export default MyAppointments;
