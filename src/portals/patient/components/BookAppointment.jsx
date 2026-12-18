import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { usePatient } from '../context/PatientContext';
import { patientService, normalizeDoctor } from '../services/patientService';
import { resolveDoctorProfileImage } from '../../superadmin/utils/doctorFormValidation.js';
import {
  DoctorSlotGrid,
  formatSlotTo12h,
  formatSlotTo24h,
  getLocalDateStr,
  processDoctorSlots,
} from './DoctorSlotGrid';
import {
  extractAvailabilityTimeHHMM,
  normalizeDayToFullName,
  DEFAULT_SLOT_MINUTES,
} from '../../../utils/doctorScheduleSync.js';
import { Clock, CheckCircle2, ArrowRight, ArrowLeft, Video, MapPin, Star, ShieldCheck, Download, Home, Search, X, Calendar, AlertCircle, RefreshCw } from 'lucide-react';
import {
  buildAppointmentSlipData,
  downloadConsultationPassPdf,
} from '../../../utils/printConsultationPass';

const ff = "'Plus Jakarta Sans', system-ui, sans-serif";
const PRIMARY = '#0D9488';
const PRIMARY_DARK = '#0F766E';

// Configurable flag to enable or disable the Video Call feature
export const VIDEO_CALL_ENABLED = false;
export { formatSlotTo12h };

const getDefaultBookingAvatar = (gender) =>
  String(gender || '').toLowerCase() === 'female'
    ? 'https://images.unsplash.com/photo-1594824813566-8185b378f7d5?auto=format&fit=crop&w=400&q=80'
    : 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=400&q=80';

const handleBookingAvatarError = (gender) => (e) => {
  if (e.currentTarget.dataset.fallbackApplied) return;
  e.currentTarget.dataset.fallbackApplied = '1';
  e.currentTarget.src = getDefaultBookingAvatar(gender);
};

const BookAppointment = () => {
  const {
    doctors = [],
    departments = [],
    patient,
    addAppointment,
    selectedDoctorForBooking,
    setSelectedDoctorForBooking,
    setActiveTab,
    hasProfile
  } = usePatient();

  const hasPresetDoctor = Boolean(selectedDoctorForBooking && (selectedDoctorForBooking.DoctorId || selectedDoctorForBooking.id));
  const [step, setStep] = useState(() => (hasPresetDoctor ? 2 : 1));
  const [selectedDoctor, setSelectedDoctor] = useState(() => (hasPresetDoctor ? selectedDoctorForBooking : null));
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSlot, setSelectedSlot] = useState('');
  const [rawSlotsData, setRawSlotsData] = useState({ slots: [], notScheduled: false, message: '' });
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState('');
  const [scheduleError, setScheduleError] = useState('');
  const [appointmentMode, setAppointmentMode] = useState('In-Person');
  const [reason, setReason] = useState('');

  // Department & Doctor list state (API 1 & API 2 integration)
  const [departmentsList, setDepartmentsList] = useState(() => departments || []);
  const [isLoadingDepartments, setIsLoadingDepartments] = useState(false);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState(null); // null means All departments
  const [doctorsList, setDoctorsList] = useState([]);
  const [isLoadingDoctors, setIsLoadingDoctors] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [doctorApiError, setDoctorApiError] = useState('');

  const [createdBooking, setCreatedBooking] = useState(null);
  const [slipDownloaded, setSlipDownloaded] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState('');

  const activeDoctorId = selectedDoctor?.DoctorId || selectedDoctor?.id || null;
  const selectedDoctorRef = useRef(selectedDoctor);
  selectedDoctorRef.current = selectedDoctor;
  const doctorsFallbackRef = useRef(doctors);
  doctorsFallbackRef.current = doctors;
  const hasLoadedDepartmentsRef = useRef(Array.isArray(departments) && departments.length > 0);
  const fetchedAvailabilityIdRef = useRef(null);
  const lastSlotQueryRef = useRef({ doctorId: null, date: '' });
  const slotsRequestIdRef = useRef(0);
  const forceSlotsRefreshRef = useRef(false);
  const lastLoadedDoctorsRef = useRef({ loaded: false, deptId: undefined, refreshKey: -1 });
  const [scheduleRefreshKey, setScheduleRefreshKey] = useState(0);
  const [slotRefreshKey, setSlotRefreshKey] = useState(0);

  // Sync schedule & slots when doctor schedules or appointments update in the portal session
  useEffect(() => {
    const handleDoctorsUpdated = () => {
      fetchedAvailabilityIdRef.current = null;
      lastLoadedDoctorsRef.current = { loaded: false, deptId: undefined, refreshKey: -1 };
      forceSlotsRefreshRef.current = true;
      setScheduleRefreshKey((prev) => prev + 1);
      setSlotRefreshKey((prev) => prev + 1);
    };
    const handleAppointmentsUpdated = () => {
      forceSlotsRefreshRef.current = true;
      setSlotRefreshKey((prev) => prev + 1);
    };
    window.addEventListener('hms_doctors_updated', handleDoctorsUpdated);
    window.addEventListener('hms_appointments_updated', handleAppointmentsUpdated);
    return () => {
      window.removeEventListener('hms_doctors_updated', handleDoctorsUpdated);
      window.removeEventListener('hms_appointments_updated', handleAppointmentsUpdated);
    };
  }, []);

  const todayDateStr = getLocalDateStr(0);
  const quickDates = useMemo(() => [
    { label: 'Today', date: getLocalDateStr(0) },
    { label: 'Tomorrow', date: getLocalDateStr(1) },
    { label: 'In 2 Days', date: getLocalDateStr(2) },
  ], []);

  // Clear preset doctor selection when leaving the Book Appointment screen
  useEffect(() => {
    return () => {
      if (setSelectedDoctorForBooking) {
        setSelectedDoctorForBooking(null);
      }
    };
  }, [setSelectedDoctorForBooking]);

  useEffect(() => {
    if (selectedDoctorForBooking) {
      if (selectedDoctorForBooking.initialReason) {
        setReason(selectedDoctorForBooking.initialReason);
      }
      if (selectedDoctorForBooking.DoctorId || selectedDoctorForBooking.id) {
        fetchedAvailabilityIdRef.current = null;
        lastSlotQueryRef.current = { doctorId: null, date: '' };
        setSelectedDoctor(selectedDoctorForBooking);
        setSelectedDate('');
        setSelectedSlot('');
        setRawSlotsData({ slots: [], notScheduled: false, message: '' });
        setSlotsError('');
        setScheduleError('');
        setStep(2);
      }
    }
  }, [selectedDoctorForBooking]);

  // Fetch weekly schedule (GET /doctor-availability/:doctorId) ONLY on Step 2 for the single selected doctor
  useEffect(() => {
    if (step !== 2 || !activeDoctorId) return;
    if (fetchedAvailabilityIdRef.current === activeDoctorId) return;

    const controller = new AbortController();
    let isMounted = true;
    setScheduleError('');

    const fetchDoctorWeeklySchedule = async () => {
      try {
        const sched = await patientService.getDoctorAvailability(activeDoctorId, {
          signal: controller.signal,
          force: scheduleRefreshKey > 0,
        });
        if (!isMounted || controller.signal.aborted) return;
        fetchedAvailabilityIdRef.current = activeDoctorId;

        const activeSched = Array.isArray(sched)
          ? sched.filter((s) => s && s.IsActive !== false && s.isActive !== false && s.IsDeleted !== true && s.isDeleted !== true)
          : [];

        if (activeSched.length > 0) {
          const daysMap = {
            Monday: 'Mon', monday: 'Mon',
            Tuesday: 'Tue', tuesday: 'Tue',
            Wednesday: 'Wed', wednesday: 'Wed',
            Thursday: 'Thu', thursday: 'Thu',
            Friday: 'Fri', friday: 'Fri',
            Saturday: 'Sat', saturday: 'Sat',
            Sunday: 'Sun', sunday: 'Sun',
            Mon: 'Mon', Tue: 'Tue', Wed: 'Wed', Thu: 'Thu', Fri: 'Fri', Sat: 'Sat', Sun: 'Sun'
          };
          const WEEKDAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
          const rawDays = activeSched.map((s) => s.DayOfWeek || s.dayOfWeek).filter(Boolean);
          const shortDays = Array.from(new Set(rawDays.map((d) => daysMap[d] || d))).sort(
            (a, b) => WEEKDAY_ORDER.indexOf(a) - WEEKDAY_ORDER.indexOf(b)
          );
          const rawSchedFee = activeSched[0]?.ConsultationFee ?? activeSched[0]?.consultationFee;
          const schedFee = rawSchedFee !== undefined && rawSchedFee !== null && !isNaN(Number(rawSchedFee))
            ? Number(rawSchedFee)
            : null;
          const schedStart = extractAvailabilityTimeHHMM(activeSched[0]?.StartTime ?? activeSched[0]?.startTime);
          const schedEnd = extractAvailabilityTimeHHMM(activeSched[0]?.EndTime ?? activeSched[0]?.endTime);
          const rawSlotMins = activeSched[0]?.SlotMinutes ?? activeSched[0]?.slotMinutes;
          const schedSlotMinutes =
            rawSlotMins !== undefined && rawSlotMins !== null && Number.isInteger(Number(rawSlotMins))
              ? Number(rawSlotMins)
              : null;

          setSelectedDoctor((prev) => {
            if (!prev || (prev.DoctorId || prev.id) !== activeDoctorId) return prev;
            const updatedFeeNum = schedFee !== null
              ? schedFee
              : (prev.consultationFee || parseFloat(String(prev.fee || '').replace(/[^0-9.]/g, '')) || 0);
            const finalStart = schedStart || prev.opdStartTime || '';
            const finalEnd = schedEnd || prev.opdEndTime || '';
            return {
              ...prev,
              availableDays: shortDays,
              opdStartTime: finalStart,
              opdEndTime: finalEnd,
              opdTimings: finalStart && finalEnd ? `${formatSlotTo12h(finalStart)} - ${formatSlotTo12h(finalEnd)}` : prev.opdTimings,
              slotMinutes: schedSlotMinutes ?? prev.slotMinutes ?? DEFAULT_SLOT_MINUTES,
              consultationFee: updatedFeeNum,
              fee: `₹${updatedFeeNum}`,
              dbSchedule: activeSched,
              scheduleLoaded: true,
            };
          });
        } else {
          // Backend has no active weekly schedule configured for this doctor
          setSelectedDoctor((prev) => {
            if (!prev || (prev.DoctorId || prev.id) !== activeDoctorId) return prev;
            return {
              ...prev,
              availableDays: [],
              opdStartTime: '',
              opdEndTime: '',
              opdTimings: 'Not scheduled',
              dbSchedule: [],
              scheduleLoaded: true,
            };
          });
        }
      } catch (err) {
        if (!isMounted || controller.signal.aborted || err?.isAborted) return;
        setScheduleError(err?.message || 'Unable to verify weekly clinic schedule.');
        setSelectedDoctor((prev) => {
          if (!prev || (prev.DoctorId || prev.id) !== activeDoctorId) return prev;
          return { ...prev, scheduleLoaded: true };
        });
      }
    };

    fetchDoctorWeeklySchedule();
    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [step, activeDoctorId, scheduleRefreshKey]);

  // Fetch live 15-minute slots after BOTH a doctor and a date are selected
  useEffect(() => {
    if (!activeDoctorId || !selectedDate) {
      lastSlotQueryRef.current = { doctorId: activeDoctorId || null, date: '' };
      setRawSlotsData({ slots: [], notScheduled: false, message: '' });
      setSlotsError('');
      setSelectedSlot('');
      setIsLoadingSlots(false);
      return;
    }

    const queryChanged =
      lastSlotQueryRef.current.doctorId !== activeDoctorId ||
      lastSlotQueryRef.current.date !== selectedDate;
    lastSlotQueryRef.current = { doctorId: activeDoctorId, date: selectedDate };

    // Immediately clear stale slots from previous doctor/date
    setRawSlotsData({ slots: [], notScheduled: false, message: '' });
    setSlotsError('');
    if (queryChanged) {
      setSelectedSlot('');
    }

    const controller = new AbortController();
    const requestId = ++slotsRequestIdRef.current;
    const shouldForce = forceSlotsRefreshRef.current;
    forceSlotsRefreshRef.current = false;
    let isMounted = true;

    const fetchSlots = async () => {
      setIsLoadingSlots(true);
      try {
        const result = await patientService.getDoctorSlotsDetailed(activeDoctorId, selectedDate, {
          signal: controller.signal,
          force: shouldForce,
        });
        if (!isMounted || controller.signal.aborted || requestId !== slotsRequestIdRef.current) return;

        setRawSlotsData({
          slots: Array.isArray(result.slots) ? result.slots : [],
          notScheduled: Boolean(result.notScheduled),
          message: result.message || '',
        });
      } catch (err) {
        if (!isMounted || controller.signal.aborted || err?.isAborted || requestId !== slotsRequestIdRef.current) return;
        setRawSlotsData({ slots: [], notScheduled: false, message: '' });
        setSlotsError(err?.message || 'Unable to load available slots from the server. Please try again.');
        setSelectedSlot('');
      } finally {
        if (isMounted && requestId === slotsRequestIdRef.current) {
          setIsLoadingSlots(false);
        }
      }
    };

    fetchSlots();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [activeDoctorId, selectedDate, slotRefreshKey]);

  const selectedDateDayName = useMemo(() => {
    if (!selectedDate) return '';
    const match = String(selectedDate).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return '';
    const dt = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return dt.toLocaleDateString('en-US', { weekday: 'long' });
  }, [selectedDate]);

  const selectedDateShift = useMemo(() => {
    const schedList = selectedDoctor?.dbSchedule;
    if (!Array.isArray(schedList) || schedList.length === 0 || !selectedDateDayName) return null;
    return (
      schedList.find(
        (row) => normalizeDayToFullName(row.DayOfWeek ?? row.dayOfWeek) === selectedDateDayName
      ) || null
    );
  }, [selectedDoctor?.dbSchedule, selectedDateDayName]);

  const activeDayShift = useMemo(() => {
    if (selectedDate) return selectedDateShift;
    const schedList = selectedDoctor?.dbSchedule;
    return Array.isArray(schedList) && schedList.length > 0 ? schedList[0] : null;
  }, [selectedDoctor?.dbSchedule, selectedDate, selectedDateShift]);

  const activeStartHHMM =
    extractAvailabilityTimeHHMM(activeDayShift?.StartTime ?? activeDayShift?.startTime) ||
    (!selectedDate ? extractAvailabilityTimeHHMM(selectedDoctor?.opdStartTime) : '');
  const activeEndHHMM =
    extractAvailabilityTimeHHMM(activeDayShift?.EndTime ?? activeDayShift?.endTime) ||
    (!selectedDate ? extractAvailabilityTimeHHMM(selectedDoctor?.opdEndTime) : '');
  const hasActiveTimings = Boolean(activeStartHHMM && activeEndHHMM);
  const activeOpdTimingsLabel = hasActiveTimings
    ? `${formatSlotTo12h(activeStartHHMM)} - ${formatSlotTo12h(activeEndHHMM)}`
    : selectedDoctor?.scheduleLoaded
      ? (selectedDate && selectedDoctor?.dbSchedule?.length > 0
        ? `Not scheduled on ${selectedDateDayName || 'selected date'}`
        : 'Schedule not configured')
      : (selectedDoctor?.opdTimings || 'Loading timings...');
  const activeSlotMinutes =
    Number(activeDayShift?.SlotMinutes ?? activeDayShift?.slotMinutes) ||
    Number(selectedDoctor?.slotMinutes) ||
    DEFAULT_SLOT_MINUTES;

  const liveSlots = useMemo(() => {
    if (!selectedDate || !Array.isArray(rawSlotsData.slots) || rawSlotsData.slots.length === 0) {
      return [];
    }
    const scheduleOptions = selectedDateShift
      ? {
        startTime: extractAvailabilityTimeHHMM(selectedDateShift.StartTime ?? selectedDateShift.startTime),
        endTime: extractAvailabilityTimeHHMM(selectedDateShift.EndTime ?? selectedDateShift.endTime),
        slotMinutes: Number(selectedDateShift.SlotMinutes ?? selectedDateShift.slotMinutes) || activeSlotMinutes,
        breakStartTime: selectedDateShift.BreakStartTime ?? selectedDateShift.breakStartTime,
        breakEndTime: selectedDateShift.BreakEndTime ?? selectedDateShift.breakEndTime,
        blockedPeriods: selectedDateShift.BlockedPeriods ?? selectedDateShift.blockedPeriods,
      }
      : {};
    return processDoctorSlots(rawSlotsData.slots, selectedDate, scheduleOptions);
  }, [rawSlotsData.slots, selectedDate, selectedDateShift, activeSlotMinutes]);

  const availableLiveSlotsCount = useMemo(
    () => liveSlots.filter((s) => !s.isBooked).length,
    [liveSlots]
  );

  // Sync selectedSlot with liveSlots (preserve valid user selection, auto-select first open slot, or clear if none)
  useEffect(() => {
    if (isLoadingSlots) return;
    if (!selectedDate || liveSlots.length === 0) {
      setSelectedSlot('');
      return;
    }
    setSelectedSlot((prev) => {
      if (prev && liveSlots.some((s) => !s.isBooked && (s.rawTime === prev || s.display12h === prev))) {
        return prev;
      }
      const firstAvailable = liveSlots.find((s) => !s.isBooked);
      return firstAvailable ? firstAvailable.rawTime : '';
    });
  }, [liveSlots, isLoadingSlots, selectedDate]);

  const slotNotice = useMemo(() => {
    if (!selectedDate || isLoadingSlots || slotsError) return null;

    const doc = selectedDoctor;
    const docLabel = (doc?.name || 'Doctor').replace(/^Dr\.\s*/i, '');
    const dayName = selectedDateDayName || selectedDate;
    const shortDay = dayName.slice(0, 3);
    const daysAvailable = doc?.availableDays?.length > 0 ? doc.availableDays.join(', ') : '';
    const totalApiSlots = Array.isArray(rawSlotsData.slots) ? rawSlotsData.slots.length : 0;
    const isToday = selectedDate === todayDateStr;
    const isScheduledWeekday = doc?.scheduleLoaded
      ? Boolean(selectedDateShift)
      : (doc?.availableDays?.length > 0 ? doc.availableDays.includes(shortDay) : true);

    if (liveSlots.length > 0 && availableLiveSlotsCount === 0) {
      return {
        type: 'all_booked',
        title: 'All Slots Booked',
        message: `All ${liveSlots.length} consultation slots for Dr. ${docLabel} on ${dayName} (${selectedDate}) are already booked. Please choose another date.`,
      };
    }

    if (liveSlots.length === 0) {
      if (totalApiSlots > 0 && isToday) {
        return {
          type: 'past_today',
          title: "Today's Clinic Hours Have Ended",
          message: `All ${dayName} (${selectedDate}) consultation slots for Dr. ${docLabel} have already passed. Please select an upcoming date.`,
        };
      }

      if (rawSlotsData.notScheduled || (doc?.scheduleLoaded && !isScheduledWeekday)) {
        return {
          type: 'not_scheduled',
          title: 'Doctor Not Scheduled on this Date',
          message: daysAvailable
            ? `Dr. ${docLabel} does not have clinic hours scheduled on ${dayName} (${selectedDate}). Scheduled clinic days: ${daysAvailable}.`
            : `Dr. ${docLabel} has no active clinic schedule configured for ${dayName} (${selectedDate}).`,
        };
      }

      return {
        type: 'no_slots',
        title: 'No Available Slots on this Date',
        message: isScheduledWeekday && hasActiveTimings
          ? `Dr. ${docLabel} is scheduled on ${dayName} (${selectedDate}) (${activeOpdTimingsLabel}), but no bookable slots are open (the clinic day may be blocked or on leave).`
          : `Dr. ${docLabel} has no available clinic slots on ${dayName} (${selectedDate}).${daysAvailable ? ` Scheduled clinic days: ${daysAvailable}.` : ''}`,
      };
    }

    return null;
  }, [
    selectedDate,
    isLoadingSlots,
    slotsError,
    selectedDoctor,
    selectedDateDayName,
    rawSlotsData,
    todayDateStr,
    selectedDateShift,
    liveSlots.length,
    availableLiveSlotsCount,
    hasActiveTimings,
    activeOpdTimingsLabel,
  ]);

  // Screen flow 1: Only when Step 1 is active, load departments (API 1) once
  useEffect(() => {
    if (step !== 1 || hasLoadedDepartmentsRef.current) return;

    let isMounted = true;
    const loadDepartments = async () => {
      setIsLoadingDepartments(true);
      try {
        const res = await patientService.getDoctorDepartments();
        if (!isMounted) return;
        if (!Array.isArray(res?.data)) {
          throw new Error('Invalid departments response received from server.');
        }
        const list = res.data;
        hasLoadedDepartmentsRef.current = true;
        if (list.length > 0) {
          setDepartmentsList(list);
        }
      } catch (err) {
        if (!isMounted) return;
        console.error('Failed to load departments from API 1:', err);
      } finally {
        if (isMounted) setIsLoadingDepartments(false);
      }
    };

    loadDepartments();
    return () => { isMounted = false; };
  }, [step]);

  // Screen flow 2: Load all doctors for department (or all departments)
  const loadDoctors = useCallback(async (deptId) => {
    setIsLoadingDoctors(true);
    setDoctorApiError('');
    try {
      const res = await patientService.getDoctors({
        departmentId: deptId,
        all: true
      });
      if (!Array.isArray(res?.data)) {
        throw new Error('Invalid doctors response received from server.');
      }
      const rawList = res.data;
      const normalized = rawList.map(normalizeDoctor);
      setDoctorsList(normalized);
    } catch (err) {
      console.error('Failed to load doctors from API 2:', err);
      setDoctorApiError(err.message || 'Unable to fetch doctors.');
      // Graceful fallback to context doctors if network fails
      const fallbackDocs = doctorsFallbackRef.current;
      if (fallbackDocs && fallbackDocs.length > 0) {
        const filtered = deptId !== null && deptId !== undefined
          ? fallbackDocs.filter(d => (d.DepartmentId === deptId || d.departmentId === deptId))
          : fallbackDocs;
        setDoctorsList(filtered);
      }
    } finally {
      setIsLoadingDoctors(false);
    }
  }, []);

  useEffect(() => {
    if (step !== 1) return;
    const prev = lastLoadedDoctorsRef.current;
    if (prev.loaded && prev.deptId === selectedDepartmentId && prev.refreshKey === scheduleRefreshKey) {
      return;
    }
    lastLoadedDoctorsRef.current = { loaded: true, deptId: selectedDepartmentId, refreshKey: scheduleRefreshKey };
    loadDoctors(selectedDepartmentId);
  }, [step, selectedDepartmentId, loadDoctors, scheduleRefreshKey]);

  const handleSelectDepartment = (deptId) => {
    setSelectedDepartmentId(deptId);
    setCurrentPage(1); // Reset to page 1 on department switch per spec
    setSearchQuery(''); // Reset search query when changing departments to show all department physicians
  };

  const handleSearchChange = (val) => {
    setSearchQuery(val);
    setCurrentPage(1); // Always reset to page 1 when searching across doctors
  };

  const selectedDepartmentName = useMemo(() => {
    if (selectedDepartmentId === null || selectedDepartmentId === undefined) return 'All Departments';
    const found = departmentsList.find(d => d.DepartmentId === selectedDepartmentId);
    return found ? found.DepartmentName : `Department #${selectedDepartmentId}`;
  }, [selectedDepartmentId, departmentsList]);

  const filteredDoctors = useMemo(() => {
    return doctorsList.filter((doc) => {
      if (!doc || !doc.name) return false;
      const cleanDocName = String(doc.name).replace(/^Dr\.\s*/i, '').trim();
      if (!cleanDocName || cleanDocName.length < 2) return false;
      if (!/[a-zA-Z]/.test(cleanDocName)) return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      return (
        (doc.name && doc.name.toLowerCase().includes(q)) ||
        (doc.DepartmentName && doc.DepartmentName.toLowerCase().includes(q)) ||
        (doc.departmentName && doc.departmentName.toLowerCase().includes(q)) ||
        (doc.specialty && doc.specialty.toLowerCase().includes(q)) ||
        (doc.specialization && doc.specialization.toLowerCase().includes(q)) ||
        (doc.title && doc.title.toLowerCase().includes(q)) ||
        (doc.qualification && doc.qualification.toLowerCase().includes(q)) ||
        (doc.doctorCode && doc.doctorCode.toLowerCase().includes(q))
      );
    });
  }, [doctorsList, searchQuery]);

  const PAGE_SIZE = 10;
  const totalMatches = filteredDoctors.length;
  const totalPages = Math.max(1, Math.ceil(totalMatches / PAGE_SIZE));
  const validCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

  const paginatedDoctors = useMemo(() => {
    const startIndex = (validCurrentPage - 1) * PAGE_SIZE;
    return filteredDoctors.slice(startIndex, startIndex + PAGE_SIZE);
  }, [filteredDoctors, validCurrentPage]);

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage);
    }
  };

  const handleNextToSlots = (doc) => {
    const nextDocId = doc?.DoctorId || doc?.id || null;
    if (fetchedAvailabilityIdRef.current !== nextDocId) {
      fetchedAvailabilityIdRef.current = null;
    }
    lastSlotQueryRef.current = { doctorId: null, date: '' };
    setSelectedDoctor(doc);
    setSelectedDate('');
    setSelectedSlot('');
    setRawSlotsData({ slots: [], notScheduled: false, message: '' });
    setSlotsError('');
    setScheduleError('');
    setStep(2);
  };

  const handleBackToDoctors = () => {
    if (setSelectedDoctorForBooking) {
      setSelectedDoctorForBooking(null);
    }
    fetchedAvailabilityIdRef.current = null;
    lastSlotQueryRef.current = { doctorId: null, date: '' };
    setSelectedDate('');
    setSelectedSlot('');
    setRawSlotsData({ slots: [], notScheduled: false, message: '' });
    setSlotsError('');
    setScheduleError('');
    setStep(1);
  };

  const handleSelectNextDay = () => {
    if (!selectedDate) return;
    const d = new Date(`${selectedDate}T00:00:00`);
    if (Number.isNaN(d.getTime())) return;
    d.setDate(d.getDate() + 1);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    setSelectedDate(`${yyyy}-${mm}-${dd}`);
  };

  const handleProceedToReview = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setBookingError('');
    if (!selectedSlot) {
      setBookingError('Please select an available appointment time slot.');
      setStep(2);
      return;
    }
    if (!reason.trim()) {
      setBookingError('Please describe your symptom or reason for visit.');
      return;
    }
    if (hasProfile === false) {
      setBookingError('A completed patient profile is required before booking an appointment.');
      return;
    }
    setStep(4);
  };

  const handleConfirmBooking = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (isSubmitting) return;
    setBookingError('');

    if (!selectedSlot) {
      setBookingError('Please select an available time slot.');
      setStep(2);
      return;
    }

    if (!reason.trim()) {
      setBookingError('Please describe your symptom or reason for visit.');
      setStep(3);
      return;
    }

    if (hasProfile === false) {
      setBookingError('A completed patient profile is required before booking an appointment.');
      return;
    }

    const appointmentDateTime = formatSlotTo24h(selectedDate, selectedSlot);
    const resolvedMode = (VIDEO_CALL_ENABLED && appointmentMode === 'Video Call') ? 'Video Call' : 'In-Person';
    const appointmentType = resolvedMode === 'Video Call' ? 'Video Consultation' : 'OPD';

    // Accurate consultation fee and OPD location
    const consultationFeeNum = typeof selectedDoctor.consultationFee === 'number' && selectedDoctor.consultationFee > 0
      ? selectedDoctor.consultationFee
      : (parseFloat(String(selectedDoctor.fee || '').replace(/[^0-9.]/g, '')) || 500);
    const consultationFeeDisplay = selectedDoctor.fee || `₹${consultationFeeNum}`;
    const opdLocation = selectedDoctor.opdCabin || selectedDoctor.location || 'OPD Suite 201';

    setIsSubmitting(true);
    try {
      const docId = Number(selectedDoctor.DoctorId || selectedDoctor.id);
      const deptId = selectedDoctor.DepartmentId !== undefined && selectedDoctor.DepartmentId !== null
        ? Number(selectedDoctor.DepartmentId)
        : (selectedDoctor.departmentId !== undefined && selectedDoctor.departmentId !== null ? Number(selectedDoctor.departmentId) : undefined);

      const newAppt = await addAppointment({
        doctorId: docId,
        departmentId: deptId,
        appointmentDateTime,
        appointmentType,
        reason: reason.trim(),
        doctorName: selectedDoctor.name,
        doctorSpecialty: selectedDoctor.DepartmentName || selectedDoctor.departmentName || selectedDoctor.specialty,
        doctorAvatar: selectedDoctor.avatar,
        mode: resolvedMode,
        location: resolvedMode === 'In-Person' ? opdLocation : 'Telehealth Virtual Suite',
        consultationFee: consultationFeeNum,
        fee: consultationFeeDisplay
      });

      forceSlotsRefreshRef.current = true;
      setSlotRefreshKey((prev) => prev + 1);
      setCreatedBooking(newAppt);
      setStep(5);
    } catch (err) {
      setBookingError(err.message || 'Failed to book appointment. Please verify the time slot and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDownloadSlipPdf = () => {
    if (!createdBooking) return;
    const slipData = buildAppointmentSlipData({
      appointment: {
        ...createdBooking,
        date: createdBooking.date || selectedDate,
        time: createdBooking.time || formatSlotTo12h(selectedSlot),
        reason: createdBooking.reason || reason.trim(),
        mode: createdBooking.mode || appointmentMode,
      },
      doctor: selectedDoctor,
      patient,
    });
    downloadConsultationPassPdf(slipData);
    setSlipDownloaded(true);
    setTimeout(() => setSlipDownloaded(false), 2500);
  };

  const steps = [
    { num: 1, label: 'Select Doctor' },
    { num: 2, label: 'Date & Slot' },
    { num: 3, label: 'Visit Reason' },
    { num: 4, label: 'Review Details' },
    { num: 5, label: 'Confirmed' },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-6" style={{ fontFamily: ff }}>

      {/* Top Action Bar */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setActiveTab('dashboard')}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:text-teal-700 hover:border-teal-300 hover:bg-teal-50/50 text-xs font-bold font-mono uppercase tracking-wider transition-all shadow-2xs cursor-pointer"
        >
          <Home className="w-3.5 h-3.5 text-teal-600" />
          <span>Back to Home</span>
        </button>
      </div>

      {/* Step Indicator */}
      <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex justify-between items-center relative">
          <div className="absolute top-4 left-0 right-0 h-[1px] bg-slate-200 z-0" />
          <div
            className="absolute top-4 left-0 h-[1px] transition-all duration-300 z-0"
            style={{ width: `${((step - 1) / 3) * 100}%`, background: PRIMARY }}
          />
          {steps.map((s) => (
            <div key={s.num} className="relative z-10 flex flex-col items-center gap-2">
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center font-mono font-bold text-xs transition-all border-2"
                style={
                  step >= s.num
                    ? { background: PRIMARY, color: 'white', borderColor: PRIMARY }
                    : { background: 'white', color: '#94a3b8', borderColor: '#e2e8f0' }
                }
              >
                {step > s.num ? <CheckCircle2 className="w-4 h-4" /> : s.num}
              </div>
              <span className="hidden sm:block text-[10px] font-mono font-bold uppercase tracking-[0.12em] text-slate-500">
                {s.label}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Step 1: Select Doctor */}
      {step === 1 && (
        <div className="bg-white p-4 sm:p-8 rounded-2xl border border-slate-200/80 shadow-xs space-y-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-[9px] font-mono tracking-[0.2em] font-bold uppercase" style={{ color: PRIMARY }}>
                LUNAR HOSPITALS — STEP 1
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold uppercase tracking-tight" style={{ color: '#0F172A' }}>
              SELECT DEPARTMENT &<br />SPECIALIST
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">Filter by department or search by doctor name to choose an available physician.</p>
          </div>

          {/* Search Bar & Filter Controls */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setCurrentPage(1); } }}
                  placeholder="Search doctors by name or qualification (e.g. Radha, MBBS, Cardiology)..."
                  className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900 text-xs sm:text-sm placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 transition-all"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => handleSearchChange('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 rounded-full cursor-pointer"
                    title="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setCurrentPage(1)}
                className="px-4 sm:px-5 py-2.5 rounded-xl text-white font-mono font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 sm:gap-2 shrink-0 transition-colors cursor-pointer shadow-2xs active:scale-[0.98]"
                style={{ background: PRIMARY }}
                onMouseEnter={e => e.currentTarget.style.background = PRIMARY_DARK}
                onMouseLeave={e => e.currentTarget.style.background = PRIMARY}
                title="Search Doctors"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Search</span>
              </button>
            </div>

            {/* Department Buttons (API 1: show DepartmentName, keep DepartmentId) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500">
                  Department ({departmentsList.length > 0 ? departmentsList.length : 'All'})
                </label>
                {isLoadingDepartments && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono text-teal-600 animate-pulse">
                    <RefreshCw className="w-3 h-3 animate-spin" /> Loading departments...
                  </span>
                )}
              </div>

              {/* Department Buttons / Chips */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none" style={{ WebkitOverflowScrolling: 'touch' }}>
                <button
                  type="button"
                  onClick={() => handleSelectDepartment(null)}
                  className="px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-full text-[10.5px] sm:text-[11px] font-mono font-bold whitespace-nowrap uppercase tracking-wide transition-all cursor-pointer border shrink-0"
                  style={
                    selectedDepartmentId === null
                      ? { background: PRIMARY, color: 'white', borderColor: PRIMARY }
                      : { background: 'white', color: '#475569', borderColor: '#e2e8f0' }
                  }
                  onMouseEnter={e => { if (selectedDepartmentId !== null) { e.currentTarget.style.borderColor = PRIMARY; e.currentTarget.style.color = PRIMARY; } }}
                  onMouseLeave={e => { if (selectedDepartmentId !== null) { e.currentTarget.style.borderColor = '#e2e8f0'; e.currentTarget.style.color = '#475569'; } }}
                >
                  All Departments
                </button>
                {departmentsList.map((dept) => {
                  const isSelected = selectedDepartmentId === dept.DepartmentId;
                  return (
                    <button
                      key={dept.DepartmentId}
                      type="button"
                      onClick={() => handleSelectDepartment(dept.DepartmentId)}
                      className="px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-full text-[10.5px] sm:text-[11px] font-mono font-bold whitespace-nowrap uppercase tracking-wide transition-all cursor-pointer border shrink-0"
                      style={
                        isSelected
                          ? { background: PRIMARY, color: 'white', borderColor: PRIMARY }
                          : { background: 'white', color: '#475569', borderColor: '#e2e8f0' }
                      }
                      onMouseEnter={e => { if (!isSelected) { e.currentTarget.style.borderColor = PRIMARY; e.currentTarget.style.color = PRIMARY; } }}
                      onMouseLeave={e => { if (!isSelected) { e.currentTarget.style.borderColor = '#e2e8f0'; e.currentTarget.style.color = '#475569'; } }}
                    >
                      {dept.DepartmentName}
                    </button>
                  );
                })}
              </div>

              {/* Department Dropdown for mobile */}
              {departmentsList.length > 0 && (
                <div className="sm:hidden pt-1">
                  <select
                    value={selectedDepartmentId ?? ''}
                    onChange={(e) => handleSelectDepartment(e.target.value === '' ? null : Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs font-mono font-bold rounded-xl border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                  >
                    <option value="">All Departments</option>
                    {departmentsList.map((dept) => (
                      <option key={dept.DepartmentId} value={dept.DepartmentId}>
                        {dept.DepartmentName}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Search / Filter summary */}
            {(searchQuery.trim() || selectedDepartmentId !== null) && (
              <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                <span>
                  Showing {totalMatches} {totalMatches === 1 ? 'physician' : 'physicians'}
                  {searchQuery.trim() && (
                    <> matching &ldquo;<span className="font-semibold text-slate-800">{searchQuery}</span>&rdquo;</>
                  )}
                  {selectedDepartmentId !== null && (
                    <> in <span className="font-semibold text-teal-700">{selectedDepartmentName}</span></>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => { handleSearchChange(''); handleSelectDepartment(null); }}
                  className="text-teal-700 hover:text-teal-900 font-bold hover:underline cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            )}
          </div>

          {/* Doctor Cards */}
          {isLoadingDoctors ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="p-4 sm:p-5 rounded-xl border border-slate-200/70 bg-slate-50/50 animate-pulse h-40" />
              ))}
            </div>
          ) : filteredDoctors.length === 0 ? (
            <div className="text-center py-12 px-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 space-y-3">
              <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
                <Search className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-800">No matching doctors found</h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  {searchQuery
                    ? `No physicians found matching "${searchQuery}".`
                    : `No physicians available under ${selectedDepartmentName}.`}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => handleSearchChange('')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-mono font-bold text-teal-700 bg-teal-50 border border-teal-200 hover:bg-teal-100 transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" /> Clear Search
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    handleSearchChange('');
                    handleSelectDepartment(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-mono font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-slate-500" /> Reset All Filters
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {paginatedDoctors.map((doc) => (
                  <div
                    key={doc.id || doc.DoctorId}
                    className="p-4 sm:p-5 rounded-xl border border-slate-200/70 bg-slate-50/40 hover:border-slate-300 transition-all flex flex-col justify-between space-y-4"
                  >
                    <div className="flex gap-3 sm:gap-4 items-start">
                      <img
                        src={resolveDoctorProfileImage(doc) || doc.avatar || getDefaultBookingAvatar(doc.gender)}
                        alt={doc.name}
                        onError={handleBookingAvatarError(doc.gender)}
                        className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <h3 className="font-extrabold text-sm sm:text-base text-slate-900 truncate">{doc.name}</h3>
                          {doc.doctorCode && (
                            <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
                              {doc.doctorCode}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-bold" style={{ color: PRIMARY }}>
                          {doc.DepartmentName || doc.departmentName || doc.specialty}
                        </p>
                        <div className="flex items-center justify-between gap-2 mt-1">
                          <p className="text-[11px] text-slate-500 truncate min-w-0 flex-1" title={doc.qualification || doc.title}>
                            {doc.qualification || doc.title}
                          </p>
                          {(doc.YearsOfExperience || doc.experience) && (
                            <span
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold shrink-0 shadow-2xs border"
                              style={{
                                background: '#F0FDFA',
                                color: '#0F766E',
                                borderColor: '#99F6E4',
                              }}
                            >
                              <Clock className="w-3 h-3 text-teal-600 shrink-0" />
                              <span>
                                {doc.YearsOfExperience
                                  ? `${doc.YearsOfExperience} yrs exp`
                                  : (String(doc.experience).toLowerCase().includes('year') ? doc.experience : `${doc.experience} years`)}
                              </span>
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 mt-1.5 text-[10.5px] text-amber-500 font-bold">
                          <Star className="w-3.5 h-3.5 fill-current shrink-0" />
                          <span>{doc.rating || 4.9}</span>
                          <span className="text-slate-400 font-normal">({doc.reviews || 120})</span>
                          {doc.dutyStatus && (
                            <span className="ml-auto text-[9px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                              {doc.dutyStatus}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="pt-3 border-t border-slate-200/60 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-0">
                      <div>
                        <span className="text-[9px] text-slate-400 block font-mono font-bold uppercase tracking-wide">Consultation Fee</span>
                        <span className="text-sm font-black text-slate-900">{doc.fee}</span>
                      </div>
                      <button
                        onClick={() => handleNextToSlots(doc)}
                        className="text-white font-mono font-bold px-4 py-2 rounded-full text-[10.5px] uppercase tracking-wide flex items-center justify-center gap-1.5 transition-colors cursor-pointer group active:scale-[0.98]"
                        style={{ background: PRIMARY }}
                        onMouseEnter={e => e.currentTarget.style.background = PRIMARY_DARK}
                        onMouseLeave={e => e.currentTarget.style.background = PRIMARY}
                      >
                        SELECT DOCTOR <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Page buttons using totalPages (Screen Flow Step 3) */}
              {totalPages > 1 && (
                <div className="pt-4 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div className="text-xs font-mono text-slate-500">
                    Page <span className="font-bold text-slate-800">{validCurrentPage}</span> of <span className="font-bold text-slate-800">{totalPages}</span>
                    {totalMatches > 0 && <span className="ml-1 text-slate-400">({totalMatches} total doctors)</span>}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={validCurrentPage <= 1 || isLoadingDoctors}
                      onClick={() => handlePageChange(validCurrentPage - 1)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-mono font-bold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                    >
                      Previous
                    </button>

                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                      <button
                        key={pageNum}
                        type="button"
                        disabled={isLoadingDoctors}
                        onClick={() => handlePageChange(pageNum)}
                        className="w-8 h-8 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer border"
                        style={
                          validCurrentPage === pageNum
                            ? { background: PRIMARY, color: 'white', borderColor: PRIMARY }
                            : { background: 'white', color: '#475569', borderColor: '#e2e8f0' }
                        }
                      >
                        {pageNum}
                      </button>
                    ))}

                    <button
                      type="button"
                      disabled={validCurrentPage >= totalPages || isLoadingDoctors}
                      onClick={() => handlePageChange(validCurrentPage + 1)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-mono font-bold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Step 2: Date & Slot */}
      {step === 2 && selectedDoctor && (
        <div className="bg-white p-4 sm:p-8 rounded-2xl border border-slate-200/80 shadow-xs space-y-6">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={handleBackToDoctors}
              className="text-[10.5px] font-mono font-bold uppercase tracking-wide flex items-center gap-1 cursor-pointer"
              style={{ color: PRIMARY }}
            >
              <ArrowLeft className="w-4 h-4" /> CHANGE DOCTOR
            </button>
            <span
              className="text-[10px] font-mono font-bold px-3 py-1 rounded-full uppercase tracking-wide truncate max-w-[180px] sm:max-w-none"
              style={{ color: PRIMARY, background: `${PRIMARY}12` }}
            >
              {selectedDoctor.name}
            </span>
          </div>

          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[9px] font-mono tracking-[0.2em] font-bold uppercase" style={{ color: PRIMARY }}>
                LUNAR HOSPITALS — STEP 2
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold uppercase tracking-tight" style={{ color: '#0F172A' }}>
              SELECT DATE & TIME
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Pick a consultation date to fetch live {activeSlotMinutes}-minute slots from {selectedDoctor.name}&apos;s schedule.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <label className="block text-[10.5px] font-mono font-bold text-slate-700 uppercase tracking-[0.15em]">
                Consultation Date
              </label>

              {/* Quick date selector buttons */}
              <div className="grid grid-cols-3 gap-2">
                {quickDates.map((item) => {
                  const isPicked = selectedDate === item.date;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => setSelectedDate(item.date)}
                      className="py-2 px-2 rounded-xl text-[10.5px] font-mono font-bold uppercase tracking-wide border transition-all cursor-pointer text-center"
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
                value={selectedDate}
                min={todayDateStr}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 text-sm font-bold focus:outline-none focus:ring-2 transition-all cursor-pointer"
                style={{ '--tw-ring-color': PRIMARY }}
              />

              {/* Doctor working schedule badge */}
              <div className="p-3.5 rounded-xl bg-teal-50/60 border border-teal-200/60 text-[11px] text-teal-900 space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold text-teal-800">
                  <Calendar className="w-3.5 h-3.5 shrink-0" />
                  <span>Scheduled Clinic Days &amp; OPD Timings</span>
                </div>
                <div className="text-slate-700 font-medium">
                  {selectedDoctor.availableDays?.length > 0
                    ? selectedDoctor.availableDays.join(', ')
                    : selectedDoctor.scheduleLoaded
                      ? 'No active clinic days configured'
                      : 'Loading clinic schedule...'}
                </div>
                <div className="flex items-center gap-1.5 text-teal-900 font-mono text-[11px]" data-testid="patient-booking-opd-timings">
                  <Clock className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                  <span>{activeOpdTimingsLabel}</span>
                </div>
                {scheduleError && (
                  <p className="text-[10.5px] text-amber-800 font-medium pt-0.5">{scheduleError}</p>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-[10.5px] font-mono font-bold text-slate-700 uppercase tracking-[0.15em]">
                  Available {activeSlotMinutes}-Min Slots
                </label>
                {isLoadingSlots && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono text-teal-600 animate-pulse">
                    <RefreshCw className="w-3 h-3 animate-spin" /> Fetching slots...
                  </span>
                )}
                {!isLoadingSlots && !slotsError && selectedDate && liveSlots.length > 0 && (
                  <span className="text-[10px] font-mono font-bold text-teal-700">
                    {availableLiveSlotsCount} Available
                  </span>
                )}
              </div>

              {!selectedDate ? (
                <div className="p-5 rounded-xl border border-dashed border-slate-300 bg-slate-50/80 text-center space-y-1.5">
                  <Calendar className="w-5 h-5 text-teal-600 mx-auto" />
                  <p className="text-xs font-bold text-slate-700">Select a Consultation Date First</p>
                  <p className="text-[11px] text-slate-500">
                    Choose a date on the left to check available {activeSlotMinutes}-minute slots for {selectedDoctor.name}.
                  </p>
                </div>
              ) : isLoadingSlots ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 py-2">
                  {[...Array(6)].map((_, i) => (
                    <div key={i} className="h-10 rounded-xl bg-slate-100 animate-pulse border border-slate-200/50" />
                  ))}
                </div>
              ) : slotsError ? (
                <div className="p-4 rounded-xl border border-rose-200 bg-rose-50/80 text-rose-900 space-y-2.5">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <p className="font-bold text-rose-950">Unable to Load Available Slots</p>
                      <p className="text-rose-800 mt-0.5">{slotsError}</p>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-rose-200/70 flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        forceSlotsRefreshRef.current = true;
                        setSlotRefreshKey((prev) => prev + 1);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white hover:bg-rose-100 text-rose-800 border border-rose-200 font-mono font-bold text-[10px] uppercase tracking-wide transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" /> Retry
                    </button>
                  </div>
                </div>
              ) : slotNotice && slotNotice.type !== 'all_booked' ? (
                <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/80 text-amber-900 space-y-2.5">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <p className="font-bold text-amber-950">{slotNotice.title}</p>
                      <p className="text-amber-800 mt-0.5">{slotNotice.message}</p>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-amber-200/70 flex items-center justify-between">
                    <span className="text-[10.5px] font-bold text-amber-900">Try next day:</span>
                    <button
                      type="button"
                      onClick={handleSelectNextDay}
                      className="px-3 py-1 rounded-lg bg-amber-200/90 hover:bg-amber-300 text-amber-950 font-mono font-bold text-[10px] uppercase tracking-wide transition-colors cursor-pointer"
                    >
                      Next Day →
                    </button>
                  </div>
                </div>
              ) : liveSlots.length === 0 ? (
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-center text-xs text-slate-500">
                  No slots currently available for this day. Please pick another date.
                </div>
              ) : (
                <div className="space-y-2.5">
                  <DoctorSlotGrid
                    slots={liveSlots}
                    selectedSlot={selectedSlot}
                    onSelectSlot={setSelectedSlot}
                    maxHeightClass="max-h-60"
                    primaryColor={PRIMARY}
                  />
                  {slotNotice?.type === 'all_booked' && (
                    <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/80 text-amber-900 space-y-2">
                      <div className="flex items-start gap-2 text-xs">
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-bold text-amber-950">{slotNotice.title}</p>
                          <p className="text-amber-800 mt-0.5">{slotNotice.message}</p>
                        </div>
                      </div>
                      <div className="pt-1.5 border-t border-amber-200/70 flex items-center justify-end">
                        <button
                          type="button"
                          onClick={handleSelectNextDay}
                          className="px-3 py-1 rounded-lg bg-amber-200/90 hover:bg-amber-300 text-amber-950 font-mono font-bold text-[10px] uppercase tracking-wide transition-colors cursor-pointer"
                        >
                          Next Day →
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleBackToDoctors}
              className="w-full sm:w-auto px-6 py-3 rounded-full border border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300 hover:bg-slate-50 font-mono font-bold text-[10.5px] uppercase tracking-[0.12em] flex items-center justify-center gap-2 transition-all cursor-pointer bg-white active:scale-[0.98]"
            >
              <ArrowLeft className="w-4 h-4" /> BACK
            </button>
            <button
              type="button"
              onClick={() => { if (selectedDate && selectedSlot) setStep(3); }}
              disabled={!selectedDate || !selectedSlot || isLoadingSlots}
              className="w-full sm:w-auto text-white font-mono font-bold py-3 px-6 rounded-full text-[10.5px] uppercase tracking-[0.12em] flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer group active:scale-[0.98]"
              style={{ background: PRIMARY }}
              onMouseEnter={e => { if (selectedDate && selectedSlot && !isLoadingSlots) e.currentTarget.style.background = PRIMARY_DARK; }}
              onMouseLeave={e => e.currentTarget.style.background = PRIMARY}
            >
              CONTINUE TO DETAILS <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        </div>
      )}

      {/* Profile Prerequisite Warning Banner */}
      {hasProfile === false && (
        <div className="bg-amber-50 border border-amber-200 text-amber-900 p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div>
            <strong className="block text-sm font-bold text-amber-950 mb-0.5">Profile Required to Book Consultations</strong>
            Your patient chart & medical history must be created before you can schedule doctor appointments.
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className="w-full sm:w-auto text-center px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-xs uppercase tracking-wide shrink-0 transition-colors cursor-pointer"
          >
            Complete Profile Now →
          </button>
        </div>
      )}

      {/* Booking Error Banner */}
      {bookingError && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 p-4 rounded-2xl text-xs font-semibold flex items-center gap-2">
          <span>{bookingError}</span>
        </div>
      )}

      {/* Step 3: Visit Reason */}
      {step === 3 && selectedDoctor && (
        <form onSubmit={handleProceedToReview} className="bg-white p-4 sm:p-8 rounded-2xl border border-slate-200/80 shadow-xs space-y-6">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="text-[10.5px] font-mono font-bold uppercase tracking-wide flex items-center gap-1 cursor-pointer shrink-0"
              style={{ color: PRIMARY }}
            >
              <ArrowLeft className="w-4 h-4" /> BACK TO SLOTS
            </button>
            <span className="text-[10px] font-mono font-bold text-slate-400 truncate">
              {selectedDate} at {formatSlotTo12h(selectedSlot)}
            </span>
          </div>

          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[9px] font-mono tracking-[0.2em] font-bold uppercase" style={{ color: PRIMARY }}>
                LUNAR HOSPITALS — STEP 3
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold uppercase tracking-tight" style={{ color: '#0F172A' }}>
              CONSULTATION MODE<br />& SYMPTOMS
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">Provide details regarding your symptoms or reason for visiting.</p>
          </div>

          <div>
            <label className="block text-[10.5px] font-mono font-bold text-slate-700 uppercase tracking-[0.15em] mb-3">
              Select Consultation Mode
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              {[
                { mode: 'In-Person', icon: MapPin, subtitle: selectedDoctor.location || 'OPD Suite 201', isAvailable: true },
                { mode: 'Video Call', icon: Video, subtitle: 'Virtual Room Telehealth', isAvailable: VIDEO_CALL_ENABLED },
              ].map(({ mode, icon: Icon, subtitle, isAvailable }) => {
                const isSelected = isAvailable && appointmentMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    disabled={!isAvailable}
                    aria-disabled={!isAvailable}
                    onClick={() => {
                      if (isAvailable) setAppointmentMode(mode);
                    }}
                    className={`p-3.5 sm:p-4 rounded-xl border text-left flex items-center gap-3 transition-all ${!isAvailable
                      ? 'bg-slate-100/80 border-slate-200 cursor-not-allowed select-none opacity-85'
                      : isSelected
                        ? 'cursor-pointer'
                        : 'bg-white hover:border-slate-300 cursor-pointer'
                      }`}
                    style={
                      !isAvailable
                        ? { borderColor: '#E2E8F0', background: '#F8FAFC' }
                        : isSelected
                          ? { borderColor: PRIMARY, background: `${PRIMARY}08`, color: PRIMARY }
                          : { borderColor: '#E2E8F0', color: '#64748B' }
                    }
                  >
                    <Icon
                      className={`w-5 h-5 shrink-0 ${!isAvailable ? 'text-slate-400' : ''}`}
                      style={isAvailable ? { color: PRIMARY } : { color: '#94A3B8' }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span
                          className={`block text-[11px] font-mono font-extrabold uppercase tracking-wide ${!isAvailable ? 'text-slate-400' : ''
                            }`}
                        >
                          {mode}
                        </span>
                        {!isAvailable && (
                          <span className="px-1.5 py-0.5 rounded text-[8.5px] font-mono font-bold uppercase tracking-wider bg-slate-200 text-slate-500 border border-slate-300/70 shrink-0">
                            Coming Soon
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-[10px] truncate block mt-0.5 ${!isAvailable ? 'text-slate-400' : 'text-slate-500'
                          }`}
                      >
                        {subtitle}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-[10.5px] font-mono font-bold text-slate-700 uppercase tracking-[0.15em] mb-2">
              Reason for Visit / Symptoms *
            </label>
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Experiencing chest heaviness during light workouts, request ECG review."
              className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 text-sm focus:outline-none focus:ring-2 transition-all resize-none"
            />
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="w-full sm:w-auto px-6 py-3.5 rounded-full border border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300 hover:bg-slate-50 font-mono font-bold text-[10.5px] uppercase tracking-[0.12em] flex items-center justify-center gap-2 transition-all cursor-pointer bg-white active:scale-[0.98]"
            >
              <ArrowLeft className="w-4 h-4" /> BACK
            </button>
            <button
              type="submit"
              disabled={hasProfile === false || !reason.trim()}
              className="w-full sm:w-auto text-white font-mono font-bold py-3.5 px-8 rounded-full text-[10.5px] uppercase tracking-[0.12em] flex items-center justify-center gap-2 shadow-md cursor-pointer group active:scale-[0.98] disabled:opacity-50"
              style={{ background: PRIMARY }}
              onMouseEnter={e => { e.currentTarget.style.background = PRIMARY_DARK; }}
              onMouseLeave={e => { e.currentTarget.style.background = PRIMARY; }}
            >
              CONTINUE TO REVIEW <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        </form>
      )}

      {/* Step 4: Appointment Review Screen (BUG_040) */}
      {step === 4 && selectedDoctor && (
        <div className="bg-white p-4 sm:p-8 rounded-2xl border border-slate-200/80 shadow-xs space-y-6">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setStep(3)}
              className="text-[10.5px] font-mono font-bold uppercase tracking-wide flex items-center gap-1 cursor-pointer shrink-0"
              style={{ color: PRIMARY }}
            >
              <ArrowLeft className="w-4 h-4" /> EDIT DETAILS
            </button>
            <span
              className="text-[10px] font-mono font-bold px-3 py-1 rounded-full uppercase tracking-wide"
              style={{ color: PRIMARY, background: `${PRIMARY}12` }}
            >
              REVIEW STEP
            </span>
          </div>

          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[9px] font-mono tracking-[0.2em] font-bold uppercase" style={{ color: PRIMARY }}>
                LUNAR HOSPITALS — STEP 4
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold uppercase tracking-tight" style={{ color: '#0F172A' }}>
              REVIEW APPOINTMENT DETAILS
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Please verify your appointment schedule and consultation details before final confirmation.
            </p>
          </div>

          {/* Doctor Profile Banner */}
          <div className="p-4 sm:p-5 rounded-2xl bg-teal-50/50 border border-teal-200/70 flex items-center gap-4">
            <img
              src={resolveDoctorProfileImage(selectedDoctor) || selectedDoctor.avatar || getDefaultBookingAvatar(selectedDoctor.gender)}
              alt={selectedDoctor.name}
              onError={handleBookingAvatarError(selectedDoctor.gender)}
              className="w-16 h-16 rounded-2xl object-cover border-2 border-white shadow-xs shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-extrabold text-base sm:text-lg text-slate-900 truncate">{selectedDoctor.name}</h3>
                {selectedDoctor.doctorCode && (
                  <span className="text-[9.5px] font-mono font-bold px-2 py-0.5 rounded bg-white text-teal-800 border border-teal-200 shrink-0">
                    {selectedDoctor.doctorCode}
                  </span>
                )}
              </div>
              <p className="text-xs font-bold text-teal-700 mt-0.5">
                {selectedDoctor.DepartmentName || selectedDoctor.departmentName || selectedDoctor.specialty}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {selectedDoctor.qualification} • {selectedDoctor.experience || `${selectedDoctor.yearsOfExperience || 8} years exp`}
              </p>
            </div>
          </div>

          {/* Detailed Verification Summary Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-1">
              <span className="text-[9.5px] font-mono font-bold text-slate-400 uppercase tracking-wider block">Doctor Name</span>
              <span className="text-sm font-bold text-slate-900 block">{selectedDoctor.name}</span>
            </div>

            <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-1">
              <span className="text-[9.5px] font-mono font-bold text-slate-400 uppercase tracking-wider block">Doctor Speciality</span>
              <span className="text-sm font-bold text-teal-700 block">
                {selectedDoctor.specialty || selectedDoctor.specialization || selectedDoctor.departmentName || 'General Medicine'}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-1">
              <span className="text-[9.5px] font-mono font-bold text-slate-400 uppercase tracking-wider block">Selected Department</span>
              <span className="text-sm font-bold text-slate-800 block">
                {selectedDoctor.DepartmentName || selectedDoctor.departmentName || selectedDoctor.specialty || 'General Medicine'}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-1">
              <span className="text-[9.5px] font-mono font-bold text-slate-400 uppercase tracking-wider block">Appointment Date</span>
              <span className="text-sm font-bold text-slate-900 block">{selectedDate}</span>
            </div>

            <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-1">
              <span className="text-[9.5px] font-mono font-bold text-slate-400 uppercase tracking-wider block">Appointment Time</span>
              <span className="text-sm font-bold text-slate-900 font-mono block">
                {formatSlotTo12h(selectedSlot)} ({selectedSlot})
              </span>
            </div>

            <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-1">
              <span className="text-[9.5px] font-mono font-bold text-slate-400 uppercase tracking-wider block">Consultation Fee</span>
              <span className="text-base font-extrabold text-slate-900 block">
                {selectedDoctor.fee || (selectedDoctor.consultationFee ? `₹${selectedDoctor.consultationFee}` : '₹500')}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-1">
              <span className="text-[9.5px] font-mono font-bold text-slate-400 uppercase tracking-wider block">Consultation Mode & Location</span>
              <span className="text-sm font-semibold text-slate-800 block">
                {appointmentMode} — {selectedDoctor.opdCabin || selectedDoctor.location || 'OPD Suite 201'}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-1">
              <span className="text-[9.5px] font-mono font-bold text-slate-400 uppercase tracking-wider block">Reason for Visit</span>
              <span className="text-xs text-slate-700 font-medium block truncate" title={reason}>
                {reason}
              </span>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setStep(3)}
              disabled={isSubmitting}
              className="w-full sm:w-auto px-6 py-3.5 rounded-full border border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300 hover:bg-slate-50 font-mono font-bold text-[10.5px] uppercase tracking-[0.12em] flex items-center justify-center gap-2 transition-all cursor-pointer bg-white active:scale-[0.98] disabled:opacity-50"
            >
              <ArrowLeft className="w-4 h-4" /> BACK / EDIT
            </button>
            <button
              type="button"
              onClick={handleConfirmBooking}
              disabled={isSubmitting || hasProfile === false}
              className="w-full sm:w-auto text-white font-mono font-bold py-3.5 px-8 rounded-full text-[10.5px] uppercase tracking-[0.12em] flex items-center justify-center gap-2 shadow-md cursor-pointer group active:scale-[0.98] disabled:opacity-50"
              style={{ background: PRIMARY }}
              onMouseEnter={e => { if (!isSubmitting) e.currentTarget.style.background = PRIMARY_DARK; }}
              onMouseLeave={e => { if (!isSubmitting) e.currentTarget.style.background = PRIMARY; }}
            >
              {isSubmitting ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  CONFIRMING WITH CLINIC...
                </>
              ) : (
                <>
                  CONFIRM & BOOK APPOINTMENT <ShieldCheck className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Step 5: Confirmation Slip */}
      {step === 5 && createdBooking && (
        <div className="bg-white p-5 sm:p-8 rounded-2xl border border-slate-200/80 shadow-xl text-center space-y-6">
          <div
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center mx-auto"
            style={{ background: `${PRIMARY}15` }}
          >
            <CheckCircle2 className="w-8 h-8 sm:w-10 sm:h-10" style={{ color: PRIMARY }} />
          </div>

          <div>
            <span
              className="text-[10px] font-mono font-bold uppercase tracking-widest px-3 py-1 rounded-full"
              style={{ color: PRIMARY, background: `${PRIMARY}12` }}
            >
              BOOKING CONFIRMED
            </span>
            <h2 className="text-xl sm:text-3xl font-extrabold mt-3 uppercase tracking-tight" style={{ color: '#0F172A' }}>
              APPOINTMENT SLIP<br />
              <span style={{ color: PRIMARY }}>#{createdBooking.id}</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Your appointment has been registered in the Lunar Hospitals EHR system.
            </p>
          </div>

          <div className="max-w-md mx-auto bg-slate-50 p-4 sm:p-5 rounded-xl border border-slate-200/70 text-left space-y-3 text-xs">
            {[
              { label: 'Doctor', value: createdBooking.doctorName },
              { label: 'Specialty', value: createdBooking.doctorSpecialty, accent: true },
              { label: 'Date & Time', value: `${createdBooking.date || selectedDate} at ${createdBooking.time || formatSlotTo12h(selectedSlot)}` },
              { label: 'Location / Mode', value: createdBooking.location },
              { label: 'Consultation Fee', value: createdBooking.fee },
            ].map(({ label, value, accent }) => (
              <div key={label} className="flex justify-between border-b border-slate-200/60 pb-2 last:border-0 last:pb-0 gap-2">
                <span className="text-slate-500 font-mono shrink-0">{label}</span>
                <span className="font-bold text-right truncate" style={{ color: accent ? PRIMARY : '#0F172A' }}>{value}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row justify-center gap-3 sm:gap-4 pt-2">
            <button
              onClick={() => setActiveTab('appointments')}
              className="w-full sm:w-auto text-white font-mono font-bold py-3 px-6 rounded-full text-[10.5px] uppercase tracking-[0.12em] transition-colors cursor-pointer text-center"
              style={{ background: PRIMARY }}
              onMouseEnter={e => e.currentTarget.style.background = PRIMARY_DARK}
              onMouseLeave={e => e.currentTarget.style.background = PRIMARY}
            >
              VIEW MY APPOINTMENTS
            </button>
            <button
              type="button"
              onClick={handleDownloadSlipPdf}
              className="w-full sm:w-auto bg-slate-100 hover:bg-slate-200 text-slate-800 font-mono font-bold py-3 px-6 rounded-full text-[10.5px] uppercase tracking-[0.12em] transition-colors flex items-center justify-center gap-2 cursor-pointer border border-slate-200"
            >
              {slipDownloaded ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" /> SLIP PDF DOWNLOADED
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" style={{ color: PRIMARY }} /> DOWNLOAD SLIP PDF
                </>
              )}
            </button>
          </div>

          {/* Footer stamp */}
          <div className="text-[8.5px] font-mono tracking-[0.18em] text-slate-400 uppercase text-center">
            PEOPLE | SCIENCE | A HEALTHIER TOMORROW
          </div>
        </div>
      )}
    </div>
  );
};

export default BookAppointment;
