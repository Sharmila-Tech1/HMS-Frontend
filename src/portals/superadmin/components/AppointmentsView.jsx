import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  CalendarCheck,
  Plus,
  Clock,
  User,
  Stethoscope,
  CheckCircle2,
  XCircle,
  AlertCircle,
  AlertTriangle,
  Search,
  Filter,
  RefreshCw,
  Calendar,
  CalendarClock,
  Activity,
  X,
  ShieldAlert,
  RotateCcw,
  Check,
} from 'lucide-react';
import { useHMS } from '../context/HMSContext.jsx';
import { Pagination } from './Pagination.jsx';
import { useAuth } from '../../../features/auth/hooks/useAuth.js';
import {
  superAdminAppointmentService,
  extractApiError,
  formatDateOnly,
} from '../../../services/superAdminAppointmentService.js';
import { formatPersonName, formatDoctorDisplayName } from '../../../utils/format.jsx';
import { SuperAdminBookAppointmentModal } from './SuperAdminBookAppointmentModal.jsx';
import { CancelAppointmentModal } from './CancelAppointmentModal.jsx';

export const AppointmentsView = () => {
  const { user: authUser } = useAuth();
  const {
    patients,
    doctors,
    setAppointments: setContextAppointments,
    showToast,
    logAudit,
    formatINR,
  } = useHMS();

  // Refs to prevent infinite loop triggers from context changes or recreating callback
  const setContextAppointmentsRef = useRef(setContextAppointments);
  setContextAppointmentsRef.current = setContextAppointments;

  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  const hasLoadedOnceRef = useRef(false);
  const abortControllerRef = useRef(null);
  const tableSectionRef = useRef(null);

  // Access check: Super Admin only
  const isSuperAdmin = useMemo(() => {
    const role = (authUser?.role || '').toLowerCase();
    if (role === 'super_admin' || role === 'superadmin') return true;
    try {
      const stored = sessionStorage.getItem('authUser');
      if (stored) {
        const parsed = JSON.parse(stored);
        const r = (parsed?.role || '').toLowerCase();
        if (r === 'super_admin' || r === 'superadmin') return true;
      }
    } catch {}
    return false;
  }, [authUser]);

  // Primary appointments state from API
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filter state (draft inputs vs committed query parameters)
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [selectedDoctorId, setSelectedDoctorId] = useState('All');
  const [selectedPatientId, setSelectedPatientId] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDateError, setFilterDateError] = useState('');

  const [appliedFilters, setAppliedFilters] = useState({
    fromDate: '',
    toDate: '',
    selectedDoctorId: 'All',
    selectedPatientId: 'All',
    selectedStatus: 'All',
    searchQuery: '',
  });
  const [filterSubmitNonce, setFilterSubmitNonce] = useState(0);

  // Server-side pagination states (10 per page by default)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [paginationMeta, setPaginationMeta] = useState(null);

  const latestRequestIdRef = useRef(0);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      latestRequestIdRef.current++;
      abortControllerRef.current?.abort();
    };
  }, []);

  const currentAppliedRef = useRef({
    ...appliedFilters,
    page: currentPage,
    pageSize,
  });
  useEffect(() => {
    currentAppliedRef.current = {
      ...appliedFilters,
      page: currentPage,
      pageSize,
    };
  }, [appliedFilters, currentPage, pageSize]);

  // Book Appointment popup (shared BookAppointmentModal)
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);

  // Detail Modal state (GET /superadmin/appointments/:id)
  const [detailAppointment, setDetailAppointment] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState('');

  // Reschedule Modal state (PATCH /superadmin/appointments/:id/reschedule)
  const [rescheduleAppointmentItem, setRescheduleAppointmentItem] = useState(null);

  // Status Change Modal state (PATCH /superadmin/appointments/:id/status)
  const [statusAppointmentItem, setStatusAppointmentItem] = useState(null);
  const [submittingStatus, setSubmittingStatus] = useState(false);
  const [statusForm, setStatusForm] = useState({ status: 'Scheduled' });
  const [statusFieldErrors, setStatusFieldErrors] = useState({});
  const [statusGeneralError, setStatusGeneralError] = useState('');

  // Cancel Appointment Confirmation Modal state
  const [cancelAppointmentItem, setCancelAppointmentItem] = useState(null);
  const [submittingCancel, setSubmittingCancel] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const submittingCancelRef = useRef(false);

  // Helper to extract strict backend DoctorId for registered doctors
  // NEVER falls back to UserId or regex digits from doc.id!
  const getDoctorDoctorId = useCallback((doctor) => {
    if (!doctor) return '';
    const raw = doctor.DoctorId ?? doctor.doctorId;
    if (raw !== undefined && raw !== null && raw !== '') {
      const num = Number(raw);
      if (Number.isFinite(num) && num > 0) return String(num);
      if (typeof raw === 'string' && raw.trim() !== '') return raw.trim();
    }
    return '';
  }, []);

  // Helper to extract numeric ID for registered patients
  const getPatientNumericId = useCallback((patient) => {
    if (!patient) return '';
    if (patient.PatientId) return String(patient.PatientId);
    if (patient.patientId) return String(patient.patientId);
    if (patient.patientCode && patient.userId) return String(patient.userId);
    if (typeof patient.id === 'number') return String(patient.id);
    const match = String(patient.id || '').match(/\d+/);
    return match ? match[0] : '';
  }, []);

  // Fetch appointments from API (GET /superadmin/appointments)
  // Completely stable callback reference; supersedes stale in-flight requests cleanly via AbortController
  const fetchAppointments = useCallback(
    async (overrideFilters = {}, fetchOptions = {}) => {
      const current = currentAppliedRef.current;
      const activeFrom = overrideFilters?.fromDate !== undefined ? overrideFilters.fromDate : current.fromDate;
      const activeTo = overrideFilters?.toDate !== undefined ? overrideFilters.toDate : current.toDate;
      const activeDoc = overrideFilters?.doctorId !== undefined ? overrideFilters.doctorId : current.selectedDoctorId;
      const activePat = overrideFilters?.patientId !== undefined ? overrideFilters.patientId : current.selectedPatientId;
      const activeStatus = overrideFilters?.status !== undefined ? overrideFilters.status : current.selectedStatus;
      const activeSearch = overrideFilters?.search !== undefined ? overrideFilters.search : current.searchQuery;
      const activePage = overrideFilters?.page !== undefined ? overrideFilters.page : current.page;
      const activePageSize = overrideFilters?.pageSize !== undefined ? overrideFilters.pageSize : current.pageSize;

      // Validate: toDate cannot be before fromDate
      if (activeFrom && activeTo && activeTo < activeFrom) {
        setFilterDateError('To Date cannot be earlier than From Date.');
        return;
      }
      setFilterDateError('');

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const reqId = ++latestRequestIdRef.current;

      // Full loading screen only while initial request is pending
      if (!hasLoadedOnceRef.current) {
        setInitialLoading(true);
      }
      setLoading(true);
      setError(null);

      try {
        const filters = {
          page: activePage,
          pageSize: activePageSize,
        };
        if (activeSearch && String(activeSearch).trim()) filters.search = String(activeSearch).trim();
        if (activeFrom) filters.fromDate = activeFrom;
        if (activeTo) filters.toDate = activeTo;
        if (activeDoc && activeDoc !== 'All') filters.doctorId = activeDoc;
        if (activePat && activePat !== 'All') filters.patientId = activePat;
        if (activeStatus && activeStatus !== 'All' && activeStatus !== 'All Statuses') filters.status = activeStatus;

        const res = await superAdminAppointmentService.getAppointments(filters, {
          force: Boolean(fetchOptions.force),
          forceRefresh: Boolean(fetchOptions.forceRefresh),
          signal: controller.signal,
        });
        if (!isMountedRef.current || reqId !== latestRequestIdRef.current) {
          return;
        }
        setAppointments(res.appointments || []);
        if (res.meta) {
          setPaginationMeta(res.meta);
        }
        hasLoadedOnceRef.current = true;

        // Keep global HMSContext synchronized for sidebar badge & dashboard counter on default listing only
        const isDefaultFetch = !activeSearch && !activeFrom && !activeTo && activeDoc === 'All' && activePat === 'All' && (activeStatus === 'All' || activeStatus === 'All Statuses') && activePage === 1;
        if (isDefaultFetch && typeof setContextAppointmentsRef.current === 'function') {
          setContextAppointmentsRef.current(res.appointments);
        }
      } catch (err) {
        if (
          err?.name === 'CanceledError' ||
          err?.code === 'ERR_CANCELED' ||
          controller.signal.aborted
        ) {
          return;
        }
        if (!isMountedRef.current || reqId !== latestRequestIdRef.current) {
          return;
        }
        const parsed = extractApiError(err, 'Failed to fetch appointments from backend API.');
        setError(parsed);
        if (parsed.status !== 401 && showToastRef.current) {
          showToastRef.current('Fetch Error', parsed.message, 'error');
        }
      } finally {
        if (isMountedRef.current && reqId === latestRequestIdRef.current) {
          setLoading(false);
          setInitialLoading(false);
        }
      }
    },
    []
  );

  // Fetch appointments whenever committed filters, pagination, or explicit apply/refresh changes
  useEffect(() => {
    if (appliedFilters.fromDate && appliedFilters.toDate && appliedFilters.toDate < appliedFilters.fromDate) {
      return;
    }
    fetchAppointments(
      {
        page: currentPage,
        pageSize,
        search: appliedFilters.searchQuery,
        fromDate: appliedFilters.fromDate,
        toDate: appliedFilters.toDate,
        doctorId: appliedFilters.selectedDoctorId,
        patientId: appliedFilters.selectedPatientId,
        status: appliedFilters.selectedStatus,
      },
      { force: filterSubmitNonce > 0, forceRefresh: filterSubmitNonce > 0 }
    );
  }, [currentPage, pageSize, appliedFilters, filterSubmitNonce, fetchAppointments]);

  const handleSearchChange = (val) => {
    setSearchQuery(val);
  };

  const handleDoctorChange = (val) => {
    setSelectedDoctorId(val);
  };

  const handlePatientChange = (val) => {
    setSelectedPatientId(val);
  };

  const handleStatusChange = (val) => {
    setSelectedStatus(val);
  };

  // Handle date changes with real-time validation
  const handleFromDateChange = (val) => {
    setFromDate(val);
    if (val && toDate && toDate < val) {
      setFilterDateError('To Date cannot be earlier than From Date.');
    } else {
      setFilterDateError('');
    }
  };

  const handleToDateChange = (val) => {
    setToDate(val);
    if (fromDate && val && val < fromDate) {
      setFilterDateError('To Date cannot be earlier than From Date.');
    } else {
      setFilterDateError('');
    }
  };

  // Apply selected filter criteria cleanly without reloading the page
  const handleApplyFilters = (e) => {
    if (e && e.preventDefault) {
      e.preventDefault();
    }
    if (fromDate && toDate && toDate < fromDate) {
      setFilterDateError('To Date cannot be earlier than From Date.');
      return;
    }
    setFilterDateError('');
    setCurrentPage(1);
    setAppliedFilters({
      fromDate,
      toDate,
      selectedDoctorId,
      selectedPatientId,
      selectedStatus,
      searchQuery,
    });
    setFilterSubmitNonce((n) => n + 1);
  };

  // Reset all filters cleanly
  const handleResetFilters = () => {
    setFromDate('');
    setToDate('');
    setSelectedDoctorId('All');
    setSelectedPatientId('All');
    setSelectedStatus('All');
    setSearchQuery('');
    setFilterDateError('');
    setCurrentPage(1);
    setAppliedFilters({
      fromDate: '',
      toDate: '',
      selectedDoctorId: 'All',
      selectedPatientId: 'All',
      selectedStatus: 'All',
      searchQuery: '',
    });
    setFilterSubmitNonce((n) => n + 1);
  };

  // Server-side filtered and paginated appointments list
  const filteredAppointments = appointments;

  const totalRecords = paginationMeta?.total ?? appointments.length;
  const totalPages = Math.max(1, paginationMeta?.totalPages || Math.ceil(totalRecords / pageSize));

  // Summary Metrics computed from current API results
  const metrics = useMemo(() => {
    const total = appointments.length;
    const scheduled = appointments.filter((a) => (a.status || '').toLowerCase() === 'scheduled').length;
    // The API's value is "In Consultation"; older records may say "In-Consultation"
    const inConsultation = appointments.filter((a) => ['in consultation', 'in-consultation'].includes((a.status || '').toLowerCase())).length;
    const completed = appointments.filter((a) => (a.status || '').toLowerCase() === 'completed').length;
    const cancelled = appointments.filter((a) => (a.status || '').toLowerCase() === 'cancelled').length;
    return { total, scheduled, inConsultation, completed, cancelled };
  }, [appointments]);


  // Open Details Modal and fetch fresh data (GET /superadmin/appointments/:id)
  const handleOpenDetailModal = async (apt) => {
    setDetailAppointment(apt);
    setDetailError('');
    setLoadingDetail(true);

    try {
      const fresh = await superAdminAppointmentService.getAppointmentById(apt.id);
      if (fresh) {
        setDetailAppointment(fresh);
      }
    } catch (err) {
      const parsed = extractApiError(err, 'Could not retrieve appointment details.');
      setDetailError(parsed.message);
      if (parsed.status === 404) {
        if (showToast) {
          showToast('Appointment Not Found', 'This appointment no longer exists. Refreshing list...', 'warning');
        }
        fetchAppointments();
      }
    } finally {
      setLoadingDetail(false);
    }
  };

  // Reschedule opens the shared Book Appointment popup in reschedule mode (step 1 and the doctor locked)
  const handleOpenRescheduleModal = (apt) => setRescheduleAppointmentItem(apt);

  // Open Status Change Modal
  const handleOpenStatusModal = (apt) => {
    setStatusAppointmentItem(apt);
    setStatusForm({ status: apt.status || 'Scheduled' });
    setStatusFieldErrors({});
    setStatusGeneralError('');
  };

  // Submit Status Change (PATCH /superadmin/appointments/:id/status)
  const handleStatusSubmit = async (e, directStatus) => {
    if (e && e.preventDefault) e.preventDefault();
    const targetApt = statusAppointmentItem;
    if (!targetApt) return;

    const newStatus = directStatus || statusForm.status;
    if (!newStatus) {
      setStatusFieldErrors({ status: 'Status is required.' });
      return;
    }

    if (newStatus === 'Cancelled') {
      setStatusAppointmentItem(null);
      handleOpenCancelModal(targetApt);
      return;
    }

    setSubmittingStatus(true);
    setStatusFieldErrors({});
    setStatusGeneralError('');

    try {
      const res = await superAdminAppointmentService.updateAppointmentStatus(targetApt.id, newStatus);

      if (showToast) {
        showToast(
          'Status Updated',
          res.message || `Appointment #${targetApt.id} status changed to ${newStatus}.`,
          'success'
        );
      }
      if (logAudit) {
        logAudit(
          'Clinical',
          'SuperAdmin Updated Appointment Status',
          `Changed status of appointment #${targetApt.id} to ${newStatus}`
        );
      }

      setStatusAppointmentItem(null);
      if (detailAppointment && detailAppointment.id === targetApt.id) {
        setDetailAppointment((prev) => ({ ...prev, status: newStatus, Status: newStatus }));
      }
      await fetchAppointments();
    } catch (err) {
      const parsed = extractApiError(err, 'Failed to update appointment status.');
      if (parsed.fieldErrors && Object.keys(parsed.fieldErrors).length > 0) {
        setStatusFieldErrors(parsed.fieldErrors);
      }
      setStatusGeneralError(parsed.message);

      if (parsed.status === 404) {
        setStatusAppointmentItem(null);
        fetchAppointments();
      }

      if (showToast) {
        const title = parsed.status === 409 ? 'Invalid Transition' : 'Status Update Failed';
        showToast(title, parsed.message, 'error');
      }
    } finally {
      setSubmittingStatus(false);
    }
  };

  // Open Cancel Confirmation Modal
  const handleOpenCancelModal = (apt) => {
    setCancelAppointmentItem(apt);
    setCancelError('');
  };

  // Close Cancel Confirmation Modal (Keep Appointment)
  const handleCloseCancelModal = () => {
    if (submittingCancel) return;
    setCancelAppointmentItem(null);
    setCancelError('');
  };

  // Confirm Cancel Appointment (PATCH /superadmin/appointments/:id/status with 'Cancelled')
  const handleConfirmCancelAppointment = async () => {
    if (submittingCancelRef.current || submittingCancel || !cancelAppointmentItem) return;
    submittingCancelRef.current = true;
    setSubmittingCancel(true);
    setCancelError('');

    try {
      const res = await superAdminAppointmentService.updateAppointmentStatus(
        cancelAppointmentItem.id,
        'Cancelled'
      );

      if (showToast) {
        showToast(
          'Appointment Cancelled',
          res?.message || `Appointment #${cancelAppointmentItem.tokenNumber || cancelAppointmentItem.id} has been cancelled.`,
          'success'
        );
      }
      if (logAudit) {
        logAudit(
          'Clinical',
          'SuperAdmin Cancelled Appointment',
          `Cancelled consultation token #${cancelAppointmentItem.tokenNumber || cancelAppointmentItem.id}`
        );
      }

      const cancelledId = cancelAppointmentItem.id;
      setCancelAppointmentItem(null);

      // If detail modal is open for this appointment, update its status
      if (detailAppointment && detailAppointment.id === cancelledId) {
        setDetailAppointment((prev) => ({ ...prev, status: 'Cancelled', Status: 'Cancelled' }));
      }

      await fetchAppointments();
    } catch (err) {
      const parsed = extractApiError(err, 'Failed to cancel appointment.');
      setCancelError(parsed.message);

      if (parsed.status === 404) {
        setCancelAppointmentItem(null);
        await fetchAppointments();
      }

      if (showToast) {
        showToast('Cancellation Failed', parsed.message, 'error');
      }
    } finally {
      submittingCancelRef.current = false;
      setSubmittingCancel(false);
    }
  };

  // Quick Status change inline button handler
  const handleQuickStatusChange = async (apt, newStatus) => {
    if (newStatus === 'Cancelled') {
      handleOpenCancelModal(apt);
      return;
    }
    try {
      const res = await superAdminAppointmentService.updateAppointmentStatus(apt.id, newStatus);
      if (showToast) {
        showToast('Status Updated', res.message || `Token #${apt.tokenNumber || apt.id} marked as ${newStatus}.`, 'success');
      }
      if (logAudit) {
        logAudit('Clinical', 'Quick Status Action', `Updated token #${apt.tokenNumber || apt.id} to ${newStatus}`);
      }
      await fetchAppointments();
    } catch (err) {
      const parsed = extractApiError(err, `Failed to update status to ${newStatus}.`);
      if (showToast) {
        showToast('Action Failed', parsed.message, 'error');
      }
      if (parsed.status === 404) {
        fetchAppointments();
      }
    }
  };

  // Helper: Status badge style
  const getStatusBadge = (st) => {
    const s = (st || '').toLowerCase().trim();
    if (s === 'in-consultation' || s === 'in consultation') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
          In Consultation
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
    if (s === 'booked') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200">
          <Calendar className="w-3 h-3 text-blue-600" />
          Booked
        </span>
      );
    }
    if (s === 'noshow' || s === 'no-show' || s === 'no show') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
          <AlertCircle className="w-3 h-3 text-slate-500" />
          NoShow
        </span>
      );
    }
    if (s === 'rescheduled') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-800 border border-purple-200">
          <Clock className="w-3 h-3 text-purple-600" />
          Rescheduled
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

  // Helper: Format display date-time in local timezone
  const formatDisplayDateTime = (dtStr) => {
    if (!dtStr) return { date: '—', time: '—' };
    try {
      const d = new Date(dtStr);
      if (isNaN(d.getTime())) {
        return { date: String(dtStr).slice(0, 10), time: String(dtStr).slice(11) || '—' };
      }
      const datePart = d.toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
      });
      const timePart = d
        .toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
        })
        .toUpperCase();
      return { date: datePart, time: timePart };
    } catch {
      return { date: String(dtStr), time: '' };
    }
  };

  const formatCreatedAtDisplay = (dtStr) => {
    const { date, time } = formatDisplayDateTime(dtStr);
    return time && time !== '—' ? `${date}, ${time}` : date;
  };

  // If unauthorized user somehow accessed:
  if (!isSuperAdmin) {
    return (
      <div className="p-8 bg-white rounded-2xl border border-rose-200 shadow-sm text-center max-w-lg mx-auto my-12 space-y-4">
        <div className="w-14 h-14 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">Access Restricted</h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          Super Admin authorization is required to access the Lunar Hospital appointment management system and APIs.
        </p>
      </div>
    );
  }

  const kpiCards = [
    {
      label: 'Total Consultations',
      value: metrics.total,
      cardClass: 'border-slate-200 bg-white',
      labelClass: 'text-slate-500',
      valueClass: 'text-slate-900',
    },
    {
      label: 'Scheduled',
      value: metrics.scheduled,
      cardClass: 'border-teal-100 bg-gradient-to-br from-teal-50/40 to-white',
      labelClass: 'text-teal-700',
      valueClass: 'text-teal-700',
    },
    {
      label: 'In Consultation',
      value: metrics.inConsultation,
      cardClass: 'border-amber-100 bg-gradient-to-br from-amber-50/40 to-white',
      labelClass: 'text-amber-700',
      valueClass: 'text-amber-700',
    },
    {
      label: 'Completed',
      value: metrics.completed,
      cardClass: 'border-emerald-100 bg-gradient-to-br from-emerald-50/40 to-white',
      labelClass: 'text-emerald-700',
      valueClass: 'text-emerald-700',
    },
    {
      label: 'Cancelled',
      value: metrics.cancelled,
      cardClass: 'border-rose-100 bg-gradient-to-br from-rose-50/40 to-white',
      labelClass: 'text-rose-700',
      valueClass: 'text-rose-700',
    },
  ];

  const hasActiveFilters = Boolean(
    fromDate ||
      toDate ||
      selectedDoctorId !== 'All' ||
      selectedPatientId !== 'All' ||
      (selectedStatus !== 'All' && selectedStatus !== 'All Statuses') ||
      searchQuery
  );

  const filterControlClass =
    'w-full h-9 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 transition-colors';

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 1. Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 break-words">
              OPD & Specialist Consultation Tokens
            </h1>
            <span className="text-[11px] sm:text-xs font-mono font-semibold px-2 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200 shrink-0">
              {totalRecords} Consultations · Lunar Hospitals
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time outpatient clinic tokens, physician room assignments, and consultation queue workflow.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={() => setFilterSubmitNonce((n) => n + 1)}
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-lg bg-white border border-teal-200 text-teal-700 hover:bg-teal-50 transition-colors shadow-2xs disabled:opacity-50 flex-1 sm:flex-none cursor-pointer whitespace-nowrap"
            title="Refresh from API"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => setIsBookModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors shadow-sm cursor-pointer flex-1 sm:flex-none whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Book Appointment</span>
          </button>
        </div>
      </div>

      {/* 2. Metrics KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3">
        {kpiCards.map((card) => (
          <div key={card.label} className={`p-3 rounded-xl border shadow-2xs ${card.cardClass}`}>
            <div className={`text-[11px] font-semibold uppercase tracking-wider truncate ${card.labelClass}`}>
              {card.label}
            </div>
            <div className={`text-lg sm:text-xl font-bold font-mono tabular-nums mt-0.5 ${card.valueClass}`}>
              {card.value}
            </div>
          </div>
        ))}
      </div>

      {/* 3. API Filter Controls Bar */}
      <form
        onSubmit={handleApplyFilters}
        className="p-3.5 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
          <div className="flex items-center gap-2 min-w-0">
            <Filter className="w-3.5 h-3.5 text-teal-600 shrink-0" />
            <span className="text-xs font-bold text-slate-800">Filter Appointments</span>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
          {/* From Date */}
          <div className="min-w-0">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1 truncate">
              From Date
            </label>
            <input
              type="date"
              value={fromDate}
              max={toDate || undefined}
              onChange={(e) => handleFromDateChange(e.target.value)}
              className={`${filterControlClass} font-mono ${
                filterDateError ? 'border-rose-400 bg-rose-50/30' : ''
              }`}
            />
          </div>

          {/* To Date */}
          <div className="min-w-0">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1 truncate">
              To Date
            </label>
            <input
              type="date"
              value={toDate}
              min={fromDate || undefined}
              onChange={(e) => handleToDateChange(e.target.value)}
              className={`${filterControlClass} font-mono ${
                filterDateError ? 'border-rose-400 bg-rose-50/30' : ''
              }`}
            />
          </div>

          {/* Attending Doctor */}
          <div className="min-w-0">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1 truncate">
              Attending Doctor
            </label>
            <select
              value={selectedDoctorId}
              onChange={(e) => handleDoctorChange(e.target.value)}
              className={`${filterControlClass} cursor-pointer`}
            >
              <option value="All">All Doctors</option>
              {doctors.map((d) => {
                const docId = getDoctorDoctorId(d);
                return (
                  <option key={d.id} value={docId || `disabled-${d.id}`} disabled={!docId}>
                    {d.name} {docId ? `(Doc ID #${docId})` : '(No Profile)'} · {d.specialty}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Patient */}
          <div className="min-w-0">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1 truncate">
              Patient
            </label>
            <select
              value={selectedPatientId}
              onChange={(e) => handlePatientChange(e.target.value)}
              className={`${filterControlClass} cursor-pointer`}
            >
              <option value="All">All Patients</option>
              {patients.map((p) => {
                const patId = getPatientNumericId(p);
                return (
                  <option key={p.id} value={patId}>
                    {p.name} (ID: {patId}) · {p.mrn}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Status */}
          <div className="min-w-0">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1 truncate">
              Status
            </label>
            <select
              value={selectedStatus}
              onChange={(e) => handleStatusChange(e.target.value)}
              className={`${filterControlClass} cursor-pointer`}
            >
              <option value="All">All Statuses</option>
              {/* The API's status values (Booking APIs PDF, 16 Nov) */}
              {['Scheduled', 'Booked', 'Rescheduled', 'In Consultation', 'Completed', 'Cancelled', 'NoShow'].map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Date Validation Alert if toDate < fromDate */}
        {filterDateError && (
          <div className="flex items-center gap-2 p-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="font-semibold">{filterDateError}</span>
          </div>
        )}

        {/* Search & Apply Action Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-0.5">
          <div className="relative flex-1 min-w-0 sm:max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by patient, doctor, token #, reason..."
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="w-full h-9 pl-9 pr-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={Boolean(filterDateError)}
            className="w-full sm:w-auto h-9 px-4 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 active:bg-teal-800 rounded-lg transition-colors shadow-2xs disabled:opacity-50 inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
          >
            <Filter className="w-3.5 h-3.5" />
            <span>{loading ? 'Applying...' : 'Apply Filters'}</span>
          </button>
        </div>
      </form>

      {/* 4. Global Error State Banner */}
      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-start justify-between gap-3 text-rose-900">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold">
                {error.status ? `Error ${error.status}: ` : 'Backend Connection Issue: '}
                {error.status === 401
                  ? 'Session Expired'
                  : error.status === 403
                  ? 'Super Admin Privileges Required'
                  : error.status === 404
                  ? 'Endpoint Not Found'
                  : 'Failed to retrieve appointments'}
              </div>
              <p className="text-xs text-rose-700 mt-0.5">{error.message}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => fetchAppointments()}
            className="px-3 py-1 text-xs font-bold text-rose-700 bg-white border border-rose-300 rounded-lg hover:bg-rose-100 transition-colors shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* 5. Appointments Table / Empty / Loading State */}
      <div
        ref={tableSectionRef}
        className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden"
      >
        {initialLoading ? (
          <div className="p-10 text-center space-y-2.5">
            <RefreshCw className="w-7 h-7 text-teal-600 animate-spin mx-auto" />
            <div className="text-xs sm:text-sm font-semibold text-slate-700">Loading appointments...</div>
            <p className="text-xs text-slate-400">Fetching live tokens from Lunar Super Admin API</p>
          </div>
        ) : filteredAppointments.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <div className="w-11 h-11 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
              <CalendarCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800">No Appointments Found</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
                There are no consultation tokens matching the current filter criteria or date range.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                Clear Filters
              </button>
              <button
                type="button"
                onClick={() => setIsBookModalOpen(true)}
                className="px-3 py-1.5 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors shadow-2xs cursor-pointer"
              >
                Book Appointment
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto relative min-w-0">
            {loading && (
              <div className="absolute top-0 left-0 right-0 h-0.5 bg-teal-600 animate-pulse z-10" />
            )}
            <table className={`w-full min-w-[860px] text-left border-collapse transition-opacity ${loading ? 'opacity-75' : 'opacity-100'}`}>
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                  <th className="py-3 px-4 min-w-[170px]">Patient</th>
                  <th className="py-3 px-4 min-w-[190px]">Attending Doctor</th>
                  <th className="py-3 px-3 min-w-[130px]">Date & Time</th>
                  <th className="py-3 px-3 min-w-[140px]">Reason</th>
                  <th className="py-3 px-3 min-w-[125px]">Status</th>
                  <th className="py-3 px-4 text-right min-w-[180px]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredAppointments.map((apt) => {
                  const { date, time } = formatDisplayDateTime(apt.appointmentDateTime);
                  const isInConsultation =
                    (apt.status || '').toLowerCase() === 'in-consultation' ||
                    (apt.status || '').toLowerCase() === 'in consultation';
                  const isCompleted = (apt.status || '').toLowerCase() === 'completed';
                  const isCancelled = (apt.status || '').toLowerCase() === 'cancelled';

                  return (
                    <tr
                      key={apt.id}
                      onClick={() => handleOpenDetailModal(apt)}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                    >
                      {/* Patient Info */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-200/70">
                            <User className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0">
                            <span className="font-bold text-slate-900 hover:text-teal-700 truncate block">
                              {formatPersonName(apt.patientName)}
                            </span>
                            {apt.tokenNumber && (
                              <span className="text-[10px] text-slate-400 font-mono block">
                                Token #{apt.tokenNumber}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Doctor Info */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0 border border-teal-200/70">
                            <Stethoscope className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-800 truncate block">
                              {formatDoctorDisplayName(apt.doctorName)}
                            </span>
                            {apt.department && (
                              <div className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                                {apt.department}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Date & Time */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-mono text-slate-800 font-medium">{date}</div>
                        <div className="text-[10px] text-slate-500 font-mono">{time}</div>
                      </td>

                      {/* Reason */}
                      <td className="py-3 px-3 max-w-[180px]">
                        <span className="text-xs text-slate-700 truncate block" title={apt.reason || 'None specified'}>
                          {apt.reason || '—'}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        {getStatusBadge(apt.status)}
                      </td>

                      {/* Actions (Row click opens details; stopPropagation prevents double trigger) */}
                      <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          {/* View Detail button (consistent with Doctor Management Details button) */}
                          <button
                            type="button"
                            onClick={() => handleOpenDetailModal(apt)}
                            className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                            title="View appointment details"
                          >
                            View
                          </button>

                          {/* Reschedule button */}
                          {!isCompleted && !isCancelled && (
                            <button
                              type="button"
                              onClick={() => handleOpenRescheduleModal(apt)}
                              className="p-1.5 text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors cursor-pointer shrink-0"
                              title="Reschedule appointment"
                            >
                              <CalendarClock className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Quick Status: Complete */}
                          {isInConsultation && (
                            <button
                              type="button"
                              onClick={() => handleQuickStatusChange(apt, 'Completed')}
                              className="px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                            >
                              Complete
                            </button>
                          )}

                          {/* Cancel Appointment Button -> opens confirmation modal */}
                          {!isCompleted && !isCancelled && (
                            <button
                              type="button"
                              onClick={() => handleOpenCancelModal(apt)}
                              className="px-2.5 py-1 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md transition-colors cursor-pointer whitespace-nowrap"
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

          {/* Server-side Pagination Controls */}
          <Pagination
            currentPage={currentPage}
            totalRecords={totalRecords}
            pageSize={pageSize}
            onPageChange={(newPage) => {
              setCurrentPage(newPage);
            }}
            onPageSizeChange={(newSize) => {
              setPageSize(newSize);
              setCurrentPage(1);
            }}
            scrollTargetRef={tableSectionRef}
            recordLabel="appointments"
            className="border-t border-slate-200"
          />
        </>
      )}
      </div>

      {/* Book Appointment: the same popup as the Admin portal, on the Super Admin APIs */}
      <SuperAdminBookAppointmentModal
        isOpen={isBookModalOpen}
        onClose={() => setIsBookModalOpen(false)}
        onBooked={() => fetchAppointments()}
      />

      {/* Reschedule: same popup; patient, visit details and doctor filled in and locked, pick a new date and slot */}
      <SuperAdminBookAppointmentModal
        isOpen={Boolean(rescheduleAppointmentItem)}
        rescheduleAppointment={rescheduleAppointmentItem}
        onClose={() => setRescheduleAppointmentItem(null)}
        onBooked={() => fetchAppointments()}
      />

      {/* =========================================================================
          MODAL 2: Appointment Details (GET /superadmin/appointments/:id)
      ========================================================================= */}
      {detailAppointment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 p-4 sm:p-6 w-full max-w-lg flex flex-col max-h-[calc(100dvh-2rem)] overflow-hidden my-auto">
            <div className="flex items-center justify-between border-b pb-3 shrink-0">
              <div className="min-w-0 pr-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900 truncate">
                    Consultation Token #{detailAppointment.tokenNumber || detailAppointment.id}
                  </h3>
                  {getStatusBadge(detailAppointment.status)}
                </div>
              </div>
              <button
                onClick={() => setDetailAppointment(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-md shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {loadingDetail ? (
              <div className="p-8 text-center space-y-2">
                <RefreshCw className="w-6 h-6 text-teal-600 animate-spin mx-auto" />
                <div className="text-xs text-slate-600 font-medium">Fetching details from API...</div>
              </div>
            ) : detailError ? (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800 mt-3">
                {detailError}
              </div>
            ) : (
              <div className="space-y-3.5 text-xs overflow-y-auto flex-1 min-h-0 pt-3">
                {/* Core Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 rounded-lg border border-slate-100">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400">Appointment ID</span>
                    <div className="font-mono font-bold text-slate-800 mt-0.5">{detailAppointment.id}</div>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400">Status</span>
                    <div className="mt-0.5 font-semibold text-slate-800">{detailAppointment.status}</div>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400">Patient ID & Name</span>
                    <div className="font-semibold text-slate-900 mt-0.5">{formatPersonName(detailAppointment.patientName)}</div>
                    <div className="text-[10px] font-mono text-slate-500">ID: {detailAppointment.patientId}</div>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400">Doctor ID & Name</span>
                    <div className="font-semibold text-slate-900 mt-0.5">{formatDoctorDisplayName(detailAppointment.doctorName)}</div>
                    <div className="text-[10px] font-mono text-slate-500">
                      ID: {detailAppointment.doctorId} · {detailAppointment.department}
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-[10px] uppercase font-bold text-slate-400">Scheduled Date & Time</span>
                    <div className="font-mono text-sm font-bold text-teal-700 mt-0.5">
                      {formatDisplayDateTime(detailAppointment.appointmentDateTime).date} at{' '}
                      {formatDisplayDateTime(detailAppointment.appointmentDateTime).time}
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-[10px] uppercase font-bold text-slate-400">Consultation Reason</span>
                    <div className="font-medium text-slate-800 mt-0.5">{detailAppointment.reason || 'None specified'}</div>
                  </div>
                </div>

                {/* Additional timestamps if returned */}
                {(detailAppointment.createdAt || detailAppointment.CreatedAt) && (
                  <div className="text-[11px] text-slate-400 font-mono">
                    Created At: {formatCreatedAtDisplay(detailAppointment.createdAt || detailAppointment.CreatedAt)}
                  </div>
                )}

                {/* Action buttons inside detail */}
                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-3 border-t shrink-0">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const target = detailAppointment;
                        setDetailAppointment(null);
                        handleOpenRescheduleModal(target);
                      }}
                      className="flex-1 sm:flex-none px-3 py-1.5 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CalendarClock className="w-3.5 h-3.5" />
                      <span>Reschedule</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const target = detailAppointment;
                        setDetailAppointment(null);
                        handleOpenStatusModal(target);
                      }}
                      className="flex-1 sm:flex-none px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Activity className="w-3.5 h-3.5" />
                      <span>Change Status</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setDetailAppointment(null)}
                    className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 4: Update Appointment Status (PATCH /superadmin/appointments/:id/status)
      ========================================================================= */}
      {statusAppointmentItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 p-4 sm:p-6 w-full max-w-md flex flex-col max-h-[calc(100dvh-2rem)] overflow-hidden my-auto">
            <div className="flex items-center justify-between border-b pb-3 shrink-0">
              <div className="min-w-0 pr-2">
                <h3 className="text-sm font-bold text-slate-900 truncate">Update Appointment Status</h3>
                <span className="text-[10px] text-slate-500 font-mono">
                  PATCH /superadmin/appointments/{statusAppointmentItem.id}/status
                </span>
              </div>
              <button
                onClick={() => setStatusAppointmentItem(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-md cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {statusGeneralError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-start gap-2 mt-3 shrink-0">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{statusGeneralError}</span>
              </div>
            )}

            <div className="p-3 bg-slate-50 rounded-lg text-xs space-y-1 border border-slate-100 mt-3 shrink-0">
              <div className="text-slate-500">
                Token: <span className="font-bold text-slate-900">#{statusAppointmentItem.tokenNumber || statusAppointmentItem.id}</span>
              </div>
              <div className="text-slate-500">
                Patient: <span className="font-semibold text-slate-800">{formatPersonName(statusAppointmentItem.patientName)}</span>
              </div>
              <div className="text-slate-500">
                Current Status: <span className="font-semibold text-teal-700">{statusAppointmentItem.status}</span>
              </div>
            </div>

            <form onSubmit={handleStatusSubmit} className="space-y-3.5 text-xs overflow-y-auto flex-1 min-h-0 pt-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Select New Status <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {/* API status values; Rescheduled is set by the Reschedule action, not picked here */}
                  {['Scheduled', 'Booked', 'In Consultation', 'Completed', 'Cancelled', 'NoShow'].map((st) => {
                    const isSelected = statusForm.status === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatusForm({ status: st })}
                        className={`p-2.5 rounded-lg border text-left font-semibold transition-all cursor-pointer ${
                          isSelected
                            ? 'border-teal-600 bg-teal-50 text-teal-900 ring-2 ring-teal-600/20'
                            : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span>{st}</span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-teal-600" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
                {statusFieldErrors.status && (
                  <p className="text-[11px] text-rose-600 mt-1 font-medium">{statusFieldErrors.status}</p>
                )}
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-3 border-t shrink-0">
                <button
                  type="button"
                  onClick={() => setStatusAppointmentItem(null)}
                  disabled={submittingStatus}
                  className="px-3.5 py-2 font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingStatus}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {submittingStatus ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Updating...</span>
                    </>
                  ) : (
                    <span>Update Status</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 5: Cancel Appointment Confirmation Modal
      ========================================================================= */}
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

export default AppointmentsView;
