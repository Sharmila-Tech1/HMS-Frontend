import React, { useState, useEffect, useRef } from 'react';
import { formatPersonName, formatDoctorDisplayName } from '../../../utils/format.jsx';
import {
  Search,
  Clock,
  User,
  Stethoscope,
  AlertCircle,
  AlertTriangle,
  RefreshCw,
  ArrowRight,
  X,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  XCircle,
  Eye,
  Filter,
  RotateCcw,
} from 'lucide-react';
import { Autocomplete } from '../../superadmin/components/Autocomplete.jsx';
import { DoctorOption } from '../../../components/doctors/DoctorOption.jsx';
import { useAdmin } from '../context/AdminContext';
import adminService from '../services/adminService';
import { AdminBookAppointmentModal } from './AdminBookAppointmentModal';
import { usePagedList } from '../hooks/usePagedList';
import { Pagination } from '../../superadmin/components/Pagination.jsx';
import { extractApiError } from '../../superadmin/context/HMSContext.jsx';
import { CancelAppointmentModal } from '../../../components/appointments/CancelAppointmentModal.jsx';

// Status values, per the Booking APIs PDF (16 Nov)
const STATUSES = ['Scheduled', 'Booked', 'Rescheduled', 'In Consultation', 'Completed', 'Cancelled', 'NoShow'];

// Same field styling as the Super Admin "Filter Appointments" panel
const filterFieldCls = 'w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:bg-white focus:outline-teal-600';

const statusKey = (st) => (st || '').toLowerCase().replace('-', ' ');

// Status pill, identical to the Super Admin table's getStatusBadge
const statusBadge = (st) => {
  const s = statusKey(st);
  if (s === 'in consultation') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
        In-Consultation
      </span>
    );
  }
  if (s === 'completed') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
        Completed
      </span>
    );
  }
  if (s === 'cancelled') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-800 border border-rose-200">
        <XCircle className="w-3 h-3 text-rose-600" />
        Cancelled
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
      <Clock className="w-3 h-3 text-teal-600" />
      {st || 'Scheduled'}
    </span>
  );
};

// "2026-11-17T10:30" (or an ISO string) -> { date: "17 Nov 2026", time: "10:30 am" }, as the Super Admin table shows it
const splitDateTime = (value) => {
  const d = new Date(value);
  if (!value || isNaN(d.getTime())) return { date: '—', time: '—' };
  return {
    date: d.toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }),
    time: d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
  };
};

// One appointment's details, loaded with GET /admin/appointments/:id when a row is clicked.
// Reads camelCase or PascalCase fields, since the API's exact naming may differ; empty fields are left out.
export const AppointmentDetailModal = ({ appointmentId, onClose }) => {
  const [apt, setApt] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    adminService
      .getAppointmentById(appointmentId)
      .then((data) => alive && setApt(data))
      .catch((err) => alive && setError(extractApiError(err, 'Could not load this appointment.').message));
    return () => {
      alive = false;
    };
  }, [appointmentId]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const pick = (...keys) => {
    for (const k of keys) {
      const v = apt?.[k];
      if (v !== undefined && v !== null && v !== '') return v;
    }
    return '';
  };
  const { date, time } = splitDateTime(apt?.appointmentDateTime);
  const when = (v) => (v ? `${splitDateTime(v).date}, ${splitDateTime(v).time}` : '');
  const age = pick('PatientAge', 'patientAge');
  const fee = pick('ConsultationFee', 'consultationFee');

  const sections = apt && [
    [
      'Appointment',
      [
        ['Appointment ID', pick('appointmentId')],
        ['Appointment No.', pick('AppointmentNumber', 'appointmentNumber')],
        ['Token', pick('TokenNumber', 'tokenNumber')],
        ['Date', date],
        ['Time', time],
        ['Visit Type', pick('AppointmentType', 'appointmentType')],
        ['Reason', pick('reason')],
        ['Booked Via', pick('Source', 'source', 'BookedVia', 'bookedVia')],
      ],
    ],
    [
      'Patient',
      [
        ['Name', apt.patientName ? formatPersonName(apt.patientName) : ''],
        ['MRN', pick('PatientMRN', 'patientMRN')],
        ['Phone', pick('PatientPhone', 'patientPhone')],
        ['Gender', pick('PatientGender', 'patientGender')],
        ['Age', age !== '' ? `${age} yrs` : ''],
        ['Patient ID', pick('patientId')],
      ],
    ],
    [
      'Doctor',
      [
        ['Name', apt.doctorName ? formatDoctorDisplayName(apt.doctorName) : ''],
        ['Speciality', pick('departmentName', 'DepartmentName', 'Specialization', 'specialization', 'department')],
        ['Consultation Fee', fee !== '' ? `₹${Number(fee).toLocaleString('en-IN')}` : ''],
        ['Doctor ID', pick('doctorId')],
      ],
    ],
    [
      'Record',
      [
        ['Created', when(pick('CreatedAt', 'createdAt'))],
        ['Last Updated', when(pick('UpdatedAt', 'updatedAt'))],
        ['Rescheduled From', when(pick('RescheduledFrom', 'rescheduledFrom', 'PreviousAppointmentDateTime'))],
      ],
    ],
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[calc(100dvh-2rem)] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 bg-slate-900 text-white shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-teal-600 flex items-center justify-center shrink-0">
              <CalendarCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold leading-tight truncate">Appointment Details</h2>
              <p className="text-xs text-slate-300 font-mono truncate">
                {(apt && pick('AppointmentNumber', 'appointmentNumber')) || `#${appointmentId}`}
              </p>
            </div>
            {apt?.status && <span className="shrink-0">{statusBadge(apt.status)}</span>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {error ? (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
              <span>{error}</span>
            </div>
          ) : !apt ? (
            <div className="py-10 text-center text-xs text-slate-400">
              <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-teal-600" />
              Loading appointment...
            </div>
          ) : (
            sections.map(([title, rows]) => {
              const filled = rows.filter(([, v]) => v !== '' && v !== null && v !== undefined);
              return (
                filled.length > 0 && (
                  <div key={title}>
                    <div className="pb-2 mb-3 border-b border-slate-100 text-xs font-bold text-teal-800 uppercase tracking-wider flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-teal-600"></span>
                      {title}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-xs">
                      {filled.map(([label, value]) => (
                        <div key={label} className="flex justify-between gap-3 border-b border-slate-50 pb-1.5">
                          <span className="text-slate-500 shrink-0">{label}</span>
                          {/* min-w-0 + break-all so long unbroken values (guest MRNs) wrap instead of overflowing */}
                          <span className="font-semibold text-slate-900 text-right min-w-0 break-all">{String(value)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

// Every appointment, server-paged. Same layout, metric cards, filter panel and table as the Super Admin
// "OPD & Specialist Consultation Tokens" page, on the Admin APIs (GET /admin/appointments, /:id, PATCH /:id/...).
export const AdminAppointmentsView = () => {
  const { setIsBookingModalOpen, appointmentsVersion, setAppointmentsVersion, appointmentCounts, doctors = [], showToast, logAudit } = useAdmin();
  const [searchQuery, setSearchQuery] = useState(''); // local: each page searches on its own
  const [status, setStatus] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [openAppointmentId, setOpenAppointmentId] = useState(null); // details popup
  const [rescheduleTarget, setRescheduleTarget] = useState(null);

  // A To date before the From date is shown as an error and not sent
  const dateError = fromDate && toDate && toDate < fromDate ? 'To Date cannot be before From Date.' : '';

  const trimmedSearch = searchQuery.trim();
  const hasFilters = Boolean(trimmedSearch || status || doctorId || fromDate || toDate);

  // Server-side sorting & pagination: send sortBy=appointmentDateTime&sortOrder=desc with every page request,
  // and render the server's returned page without client-side re-sorting.
  const sortBy = 'appointmentDateTime';
  const sortOrder = 'desc';

  const {
    items: appointments,
    total: totalMatches,
    loading,
    error,
    reload,
  } = usePagedList(adminService.getAppointmentsPage, {
    page: currentPage,
    pageSize,
    search: trimmedSearch,
    status,
    doctorId,
    fromDate: dateError ? '' : fromDate,
    toDate: dateError ? '' : toDate,
    sortBy,
    sortOrder,
    forceRefresh: true,
  });

  // Back to page 1 when search or filters change; clamp when the list shrinks
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, status, doctorId, fromDate, toDate]);

  // A booking / status update reloads the current server-sorted page
  useEffect(() => {
    if (appointmentsVersion) reload();
  }, [appointmentsVersion, reload]);

  const totalPages = Math.max(1, Math.ceil(totalMatches / pageSize));
  useEffect(() => {
    if (!loading && currentPage > totalPages) setCurrentPage(totalPages);
  }, [loading, totalPages, currentPage]);

  // Metric cards: hospital-wide totals from the server (not just this page); "Scheduled" = Scheduled + Booked + Rescheduled
  const metrics = {
    total: appointmentCounts.total,
    scheduled: appointmentCounts.upcoming,
    inConsultation: appointmentCounts.inConsultation,
    completed: appointmentCounts.completed,
    cancelled: appointmentCounts.cancelled,
  };

  const clearFilters = () => {
    setSearchQuery('');
    setStatus('');
    setDoctorId('');
    setFromDate('');
    setToDate('');
  };

  // Cancel Appointment Confirmation Modal state
  const [cancelAppointmentItem, setCancelAppointmentItem] = useState(null);
  const [submittingCancel, setSubmittingCancel] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const submittingCancelRef = useRef(false);

  const handleOpenCancelModal = (apt) => {
    setCancelAppointmentItem(apt);
    setCancelError('');
  };

  const handleCloseCancelModal = () => {
    if (submittingCancel) return;
    setCancelAppointmentItem(null);
    setCancelError('');
  };

  const handleConfirmCancelAppointment = async () => {
    if (submittingCancelRef.current || submittingCancel || !cancelAppointmentItem) return;
    submittingCancelRef.current = true;
    setSubmittingCancel(true);
    setCancelError('');

    const aptId = cancelAppointmentItem.appointmentId ?? cancelAppointmentItem.id;
    try {
      const res = await adminService.updateAppointmentStatus(aptId, 'Cancelled');
      showToast(
        'Appointment Cancelled',
        res?.message || `Appointment #${cancelAppointmentItem.tokenNumber || aptId} marked as Cancelled.`,
        'success'
      );
      if (logAudit) {
        logAudit(
          'Appointment',
          'Appointment Cancelled',
          `Set appointment #${aptId} to Cancelled.`
        );
      }
      setCancelAppointmentItem(null);
      setAppointmentsVersion((v) => v + 1);
      reload();
    } catch (err) {
      const parsed = extractApiError(err, 'Could not cancel the appointment.');
      setCancelError(parsed.message);
      showToast('Cancellation Failed', parsed.message, 'warning');
    } finally {
      submittingCancelRef.current = false;
      setSubmittingCancel(false);
    }
  };

  // Complete / Cancel buttons (PATCH /admin/appointments/:id/status)
  const changeStatus = async (apt, newStatus) => {
    if (newStatus === 'Cancelled') {
      handleOpenCancelModal(apt);
      return;
    }
    try {
      const res = await adminService.updateAppointmentStatus(apt.appointmentId, newStatus);
      showToast('Status Updated', res?.message || res?.Message || res?.data?.Message || `Appointment #${apt.appointmentId} marked as ${newStatus}.`);
      logAudit('Appointment', 'Appointment Status Updated', `Set appointment #${apt.appointmentId} to ${newStatus}.`);
      setAppointmentsVersion((v) => v + 1); // list, counts, sidebar badge and notifications all reload
    } catch (err) {
      showToast('Action Failed', extractApiError(err, `Could not mark the appointment as ${newStatus}.`).message, 'warning');
      reload();
    }
  };

  const metricCards = [
    ['Total Consultations', metrics.total, 'border-slate-200', 'text-slate-500', 'text-slate-900'],
    ['Scheduled', metrics.scheduled, 'border-teal-100 bg-gradient-to-br from-teal-50/40 to-white', 'text-teal-700', 'text-teal-700'],
    ['In-Consultation', metrics.inConsultation, 'border-amber-100 bg-gradient-to-br from-amber-50/40 to-white', 'text-amber-700', 'text-amber-700'],
    ['Completed', metrics.completed, 'border-emerald-100 bg-gradient-to-br from-emerald-50/40 to-white', 'text-emerald-700', 'text-emerald-700'],
    ['Cancelled', metrics.cancelled, 'border-rose-100 bg-gradient-to-br from-rose-50/40 to-white', 'text-rose-700', 'text-rose-700'],
  ];

  return (
    <div className="space-y-6">
      {/* 1. Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 break-words">OPD & Specialist Consultation Tokens</h1>
            <span className="text-[11px] sm:text-xs font-mono font-semibold px-2 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200 shrink-0">
              {totalMatches} Consultations · Lunar Hospitals
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time outpatient clinic tokens, physician room assignments, and consultation queue workflow.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto w-full sm:w-auto">
          <button
            onClick={reload}
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors shadow-2xs disabled:opacity-50 flex-1 sm:flex-none cursor-pointer"
            title="Refresh from API"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-teal-600' : ''}`} />
            <span>Refresh</span>
          </button>
          {/* Opens the Admin Book Appointment popup */}
          <button
            onClick={() => setIsBookingModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-mono tracking-widest font-semibold text-slate-800 bg-white border border-slate-300 rounded-full hover:border-teal-700 hover:text-teal-800 hover:bg-teal-50/50 transition-all cursor-pointer shadow-xs whitespace-nowrap shrink-0"
          >
            <span>BOOK APPOINTMENT</span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-700" />
          </button>
        </div>
      </div>

      {/* 2. Metric cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3">
        {metricCards.map(([label, value, boxCls, labelCls, valueCls]) => (
          <div key={label} className={`p-3.5 bg-white rounded-xl border shadow-2xs ${boxCls}`}>
            <div className={`text-[11px] font-semibold uppercase tracking-wider ${labelCls}`}>{label}</div>
            <div className={`text-2xl font-black mt-1 ${valueCls}`}>{value}</div>
          </div>
        ))}
      </div>

      {/* 3. Filter panel */}
      <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-teal-600" />
            <span className="text-xs font-bold text-slate-800">Filter Appointments</span>
          </div>
          {hasFilters && (
            <button
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">From Date</label>
            <input
              type="date"
              value={fromDate}
              max={toDate || undefined}
              onChange={(e) => setFromDate(e.target.value)}
              className={`${filterFieldCls} font-mono ${dateError ? 'border-rose-400 bg-rose-50/30' : ''}`}
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">To Date</label>
            <input
              type="date"
              value={toDate}
              min={fromDate || undefined}
              onChange={(e) => setToDate(e.target.value)}
              className={`${filterFieldCls} font-mono ${dateError ? 'border-rose-400 bg-rose-50/30' : ''}`}
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Attending Doctor</label>
            <Autocomplete
              value={doctorId}
              onChange={(v) => setDoctorId(v ? String(v) : '')}
              options={doctors}
              getOptionLabel={(d) => formatDoctorDisplayName(d.name)}
              getOptionValue={(d) => String(d.doctorId)}
              getOptionSubtitle={(d) => d.specialty}
              renderOption={(d, { isSelected }) => <DoctorOption doc={d} isSelected={isSelected} />}
              emptyOptionLabel="All Doctors"
              placeholder="All Doctors"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className={filterFieldCls}>
              <option value="">All Statuses</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {dateError && (
          <div className="flex items-center gap-2 p-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="font-semibold">{dateError}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <div className="relative w-full sm:max-w-md">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search by patient, MRN, phone, doctor, token #, reason..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:bg-white focus:outline-teal-600"
            />
          </div>
          <button
            type="button"
            onClick={reload}
            disabled={loading || Boolean(dateError)}
            className="w-full sm:w-auto px-4 py-1.5 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors shadow-2xs disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Apply Filters</span>
          </button>
        </div>
      </div>

      {/* 4. Error banner */}
      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-start justify-between gap-3 text-rose-900">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold">Failed to retrieve appointments</div>
              <p className="text-xs text-rose-700 mt-0.5">{error}</p>
            </div>
          </div>
          <button
            onClick={reload}
            className="px-3 py-1 text-xs font-bold text-rose-700 bg-white border border-rose-300 rounded-lg hover:bg-rose-100 transition-colors shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* 5. Table / empty / loading */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        {loading && appointments.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <RefreshCw className="w-8 h-8 text-teal-600 animate-spin mx-auto" />
            <div className="text-sm font-semibold text-slate-700">Loading appointments...</div>
          </div>
        ) : appointments.length === 0 ? (
          <div className="p-12 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
              <CalendarCheck className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800">No Appointments Found</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
                There are no appointments matching the current filters or date range.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-2">
              {hasFilters && (
                <button
                  onClick={clearFilters}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  Clear Filters
                </button>
              )}
              <button
                onClick={() => setIsBookingModalOpen(true)}
                className="px-3 py-1.5 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors shadow-2xs cursor-pointer"
              >
                Book Appointment
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto relative min-w-0">
              {loading && <div className="absolute top-0 left-0 right-0 h-0.5 bg-teal-600 animate-pulse z-10" />}
              <table
                className={`w-full min-w-[850px] text-left border-collapse transition-opacity ${loading ? 'opacity-75' : 'opacity-100'}`}
              >
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                    <th className="py-3.5 px-4 w-[25%]">Patient</th>
                    <th className="py-3.5 px-4 w-[25%]">Attending Doctor</th>
                    <th className="py-3.5 px-3 w-[14%]">Date & Time</th>
                    <th className="py-3.5 px-3 w-[15%]">Reason</th>
                    <th className="py-3.5 px-3 w-[10%]">Status</th>
                    <th className="py-3.5 px-4 text-right w-[11%]">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {appointments.map((apt) => {
                    const { date, time } = splitDateTime(apt.appointmentDateTime);
                    const s = statusKey(apt.status);
                    const isInConsultation = s === 'in consultation';
                    const isClosed = s === 'completed' || s === 'cancelled' || s === 'noshow';

                    return (
                      <tr
                        key={apt.appointmentId}
                        onClick={() => setOpenAppointmentId(apt.appointmentId)}
                        className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                      >
                        {/* Patient */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-200/70">
                              <User className="w-3.5 h-3.5 text-emerald-600" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-slate-900 truncate">{formatPersonName(apt.patientName)}</span>
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md border bg-emerald-50 text-emerald-800 border-emerald-200 shrink-0">
                                  Patient
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Doctor */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center shrink-0 border border-teal-200/70">
                              <Stethoscope className="w-3.5 h-3.5 text-teal-600" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-semibold text-slate-800 truncate">{formatDoctorDisplayName(apt.doctorName)}</span>
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md border bg-teal-50 text-teal-800 border-teal-200 shrink-0">
                                  Doctor
                                </span>
                              </div>
                              {apt.department && (
                                <div className="text-[11px] text-slate-500 font-medium truncate mt-0.5">{apt.department}</div>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Date & Time */}
                        <td className="py-3.5 px-3">
                          <div className="font-mono text-slate-800 font-medium">{date}</div>
                          <div className="text-[10px] text-slate-500 font-mono">{time}</div>
                        </td>

                        {/* Reason */}
                        <td className="py-3.5 px-3 max-w-[160px]">
                          <span className="text-[11px] text-slate-700 truncate block" title={apt.reason || 'None specified'}>
                            {apt.reason || '—'}
                          </span>
                        </td>

                        {/* Status */}
                        <td className="py-3.5 px-3 whitespace-nowrap">{statusBadge(apt.status)}</td>

                        {/* Actions (clicks here don't also open the details popup) */}
                        <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setOpenAppointmentId(apt.appointmentId)}
                              className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                              title="View appointment details"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>

                            {/* Backend rules: In Consultation can only be Completed; closed ones allow nothing */}
                            {!isClosed && !isInConsultation && (
                              <button
                                onClick={() => setRescheduleTarget(apt)}
                                className="p-1.5 text-teal-700 hover:text-teal-900 hover:bg-teal-50 rounded-md transition-colors cursor-pointer"
                                title="Reschedule appointment"
                              >
                                <CalendarClock className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {isInConsultation && (
                              <button
                                onClick={() => changeStatus(apt, 'Completed')}
                                className="px-2 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors cursor-pointer"
                              >
                                Complete
                              </button>
                            )}

                            {!isClosed && !isInConsultation && (
                              <button
                                onClick={() => handleOpenCancelModal(apt)}
                                className="px-2 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-md transition-colors cursor-pointer"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <Pagination
              currentPage={currentPage}
              totalRecords={totalMatches}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={(newSize) => {
                setPageSize(newSize);
                setCurrentPage(1);
              }}
              recordLabel="appointments"
              className="border-t border-slate-200"
            />
          </>
        )}
      </div>

      {openAppointmentId && (
        <AppointmentDetailModal appointmentId={openAppointmentId} onClose={() => setOpenAppointmentId(null)} />
      )}
      {/* Reschedule: the shared Book Appointment popup in reschedule mode (same as Super Admin) */}
      {rescheduleTarget && (
        <AdminBookAppointmentModal
          rescheduleAppointment={rescheduleTarget}
          onRescheduleClose={() => setRescheduleTarget(null)}
          onRescheduled={reload}
        />
      )}
      <CancelAppointmentModal
        isOpen={Boolean(cancelAppointmentItem)}
        appointment={cancelAppointmentItem}
        onClose={handleCloseCancelModal}
        onConfirm={handleConfirmCancelAppointment}
        isLoading={submittingCancel}
        errorMessage={cancelError}
      />
    </div>
  );
};

export default AdminAppointmentsView;
