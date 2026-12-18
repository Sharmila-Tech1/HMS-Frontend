import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useDoctorStore } from '../stores/useDoctorStore';
import { EVENT_TYPES, INITIAL_SCHEDULE_EVENTS } from '../data/mockScheduleData';
import { appointmentToScheduleEvent } from '../services/doctorService';
import { EventDetailsDrawer } from '../components/schedule/EventDetailsDrawer';
import { NewEventModal } from '../components/schedule/NewEventModal';
import { RescheduleModal } from '../components/schedule/RescheduleModal';
import { DayEventsModal } from '../components/schedule/DayEventsModal';
import { RemindersPopover } from '../components/schedule/RemindersPopover';
import { DatePickerPopover } from '../components/schedule/DatePickerPopover';
import { CancelBookingModal } from '../components/schedule/CancelBookingModal';
import { CheckupFilesModal } from '../components/appointments/CheckupFilesModal';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  RefreshCw,
  Plus,
  Bell,
  Search,
  Calendar as CalendarIcon,
  Clock,
  User,
  Filter,
  ArrowRight,
  MoreHorizontal,
  MessageSquare,
  Download,
  Check,
  X,
  Paperclip,
} from 'lucide-react';

const MOCK_SCHEDULE_EVENT_IDS = new Set(
  INITIAL_SCHEDULE_EVENTS.map((e) => String(e.id))
);

const isMockSeededEvent = (ev) =>
  !ev ||
  MOCK_SCHEDULE_EVENT_IDS.has(String(ev.id)) ||
  String(ev.id || '').startsWith('evt-oct8-');

const formatDatePill = (d) => {
  const dateObj = d instanceof Date && !isNaN(d.getTime()) ? d : new Date();
  const day = dateObj.getDate();
  const month = dateObj.toLocaleDateString('en-GB', { month: 'short' });
  const year = dateObj.getFullYear();
  return `${day} ${month} ${year}`;
};

export const SchedulePage = ({
  embedded = false,
  isFullWidth = false,
  onToggleFullWidth,
}) => {
  const {
    addToast,
    startConsultationForPatient,
    activeDoctor,
    setActiveTab,
    appointments,
    appointmentsByDate = {},
    fetchAppointments,
    fetchAppointmentsForDates,
    fetchAppointmentsForRange,
    loadingAppointments,
    cancelAppointment,
    updateAppointmentStatus,
  } = useDoctorStore();

  // View mode: 'day' (default from model design), 'week', 'month'
  const [viewMode, setViewMode] = useState(() => {
    return localStorage.getItem('doctor_schedule_view') || 'day';
  });

  useEffect(() => {
    localStorage.setItem('doctor_schedule_view', viewMode);
  }, [viewMode]);

  // Format date helper: YYYY-MM-DD
  const formatIsoDate = (d) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Current selected anchor date (Default: Dynamic today's date)
  const [currentDate, setCurrentDate] = useState(() => new Date());

  // Calendar popover open/close state
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);


  // Custom user-created events collection (excludes old mock seeded events from localStorage)
  const [events, setEvents] = useState(() => {
    try {
      const saved = localStorage.getItem('doctor_schedule_events_v2');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((e) => !isMockSeededEvent(e) && !e.isAppointment);
        }
      }
    } catch { }
    return [];
  });

  // Keep localStorage updated when events state changes
  useEffect(() => {
    try {
      localStorage.setItem('doctor_schedule_events_v2', JSON.stringify(events));
    } catch { }
  }, [events]);

  // Real-time synchronization when an appointment is booked from landing page
  useEffect(() => {
    const handleAppointmentBooked = () => {
      try {
        const saved = localStorage.getItem('doctor_schedule_events_v2');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            setEvents(parsed.filter((e) => !isMockSeededEvent(e) && !e.isAppointment));
          }
        }
        const targetDate = localStorage.getItem('doctor_schedule_target_date');
        if (targetDate) {
          const [y, m, d] = targetDate.split('-').map(Number);
          if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
            setCurrentDate(new Date(y, m - 1, d));
          }
        }
      } catch { }
    };

    window.addEventListener('storage', handleAppointmentBooked);
    window.addEventListener('hms_appointment_booked', handleAppointmentBooked);
    return () => {
      window.removeEventListener('storage', handleAppointmentBooked);
      window.removeEventListener('hms_appointment_booked', handleAppointmentBooked);
    };
  }, []);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTypes, setSelectedTypes] = useState({
    consultation: true,
    opd: true,
    surgery: true,
    followup: true,
    ward_round: true,
    meeting: true,
    personal: true,
  });

  // Collapsible Filters section
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);

  // Action menu for card options (...)
  const [openCardMenuId, setOpenCardMenuId] = useState(null);

  // Interactive Modals and Drawers
  const [activeEventDrawer, setActiveEventDrawer] = useState(null);
  const [isNewEventModalOpen, setIsNewEventModalOpen] = useState(false);
  const [newEventDefaults, setNewEventDefaults] = useState(() => ({
    date: formatIsoDate(new Date()),
    startTime: '09:00',
    endTime: '09:30',
  }));
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [cancelBookingTarget, setCancelBookingTarget] = useState(null);
  const [checkupFilesTarget, setCheckupFilesTarget] = useState(null);
  const [dayEventsTarget, setDayEventsTarget] = useState({
    isOpen: false,
    date: '',
    events: [],
  });

  // Reminders Popover & Bell state
  const [isRemindersOpen, setIsRemindersOpen] = useState(false);

  const currentDateIso = useMemo(() => formatIsoDate(currentDate), [currentDate]);
  const currentMonthKey = useMemo(
    () => `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}`,
    [currentDate]
  );

  // Fetch live appointments for the active view (Day, Week, or full Month)
  const refreshActiveViewData = React.useCallback(() => {
    if (!currentDate) return;

    if (viewMode === 'month') {
      const monthStart = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
      const monthEnd = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);
      if (fetchAppointmentsForRange) {
        fetchAppointmentsForRange(formatIsoDate(monthStart), formatIsoDate(monthEnd), currentDate);
      } else if (fetchAppointments) {
        fetchAppointments(currentDate);
      }
      return;
    }

    if (viewMode === 'week') {
      const curr = new Date(currentDate);
      const day = curr.getDay();
      const weekStart = new Date(curr);
      weekStart.setDate(curr.getDate() - day);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);
      if (fetchAppointmentsForRange) {
        fetchAppointmentsForRange(formatIsoDate(weekStart), formatIsoDate(weekEnd), currentDate);
      } else if (fetchAppointmentsForDates) {
        const datesToFetch = Array.from({ length: 7 }, (_, i) => {
          const d = new Date(weekStart);
          d.setDate(weekStart.getDate() + i);
          return formatIsoDate(d);
        });
        fetchAppointmentsForDates(datesToFetch);
      }
      return;
    }

    if (fetchAppointments) {
      fetchAppointments(currentDate);
    }
  }, [currentDate, viewMode, fetchAppointments, fetchAppointmentsForDates, fetchAppointmentsForRange]);

  useEffect(() => {
    refreshActiveViewData();
  }, [currentDateIso, currentMonthKey, viewMode, activeDoctor, refreshActiveViewData]);

  // Handle type filter toggle
  const toggleEventType = (typeId) => {
    setSelectedTypes((prev) => ({
      ...prev,
      [typeId]: !prev[typeId],
    }));
  };

  // Filter events for the active doctor (or general hospital events without doctorId)
  const baseDoctorEvents = useMemo(() => {
    if (!activeDoctor?.id) return events;
    return events.filter((ev) => {
      if (!ev.doctorId) return true;
      return (
        String(ev.doctorId) === String(activeDoctor.id) ||
        String(ev.doctorId) === String(activeDoctor.DoctorId)
      );
    });
  }, [events, activeDoctor]);

  // Transform dynamic appointments from GET /doctor-appointments into calendar events
  const dynamicAppointmentEvents = useMemo(() => {
    if (viewMode === 'week' || viewMode === 'month') {
      const byId = new Map();
      Object.values(appointmentsByDate || {}).forEach((list) => {
        if (Array.isArray(list)) {
          list.forEach((apt) => {
            if (apt?.id != null) byId.set(String(apt.id), apt);
          });
        }
      });
      if (Array.isArray(appointments)) {
        appointments.forEach((apt) => {
          if (apt?.id != null) byId.set(String(apt.id), apt);
        });
      }
      return Array.from(byId.values()).map(appointmentToScheduleEvent).filter(Boolean);
    }
    if (!Array.isArray(appointments) || appointments.length === 0) return [];
    return appointments.map(appointmentToScheduleEvent).filter(Boolean);
  }, [appointments, appointmentsByDate, viewMode]);

  // Combined events: Live appointments take full precedence.
  // Custom non-mock events (e.g. user-created meetings/blocks) are retained, never seeded mock data.
  const allDoctorEvents = useMemo(() => {
    const userCustomEvents = events.filter(
      (e) => !isMockSeededEvent(e) && !e.isAppointment
    );
    return [...dynamicAppointmentEvents, ...userCustomEvents];
  }, [dynamicAppointmentEvents, events]);

  // Reminders Popover list for active doctor
  const remindersList = useMemo(() => {
    return allDoctorEvents
      .filter(
        (ev) =>
          ev.reminder ||
          ev.type === 'consultation' ||
          ev.status === 'Scheduled' ||
          ev.status === 'Confirmed'
      )
      .sort((a, b) => {
        if (a.date !== b.date) return (a.date || '').localeCompare(b.date || '');
        return (a.startTime || '').localeCompare(b.startTime || '');
      });
  }, [allDoctorEvents]);

  const unreadRemindersCount = useMemo(() => {
    return remindersList.filter((r) => !r.isRead).length;
  }, [remindersList]);

  // Filtered Events based on type and search query
  const filteredEvents = useMemo(() => {
    return allDoctorEvents.filter((ev) => {
      if (!selectedTypes[ev.type]) return false;
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesTitle = ev.title.toLowerCase().includes(query);
        const matchesPatient = ev.patientName?.toLowerCase().includes(query);
        const matchesPatientId = ev.patientId?.toLowerCase().includes(query);
        const matchesLocation = ev.location?.toLowerCase().includes(query);
        if (!matchesTitle && !matchesPatient && !matchesPatientId && !matchesLocation) {
          return false;
        }
      }
      return true;
    });
  }, [allDoctorEvents, selectedTypes, searchQuery]);

  // Events for the selected date
  const selectedDateEvents = useMemo(() => {
    return filteredEvents
      .filter((ev) => ev.date === currentDateIso && ev.status !== 'Cancelled')
      .sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
  }, [filteredEvents, currentDateIso]);

  // Total patient appointments count for the selected day
  const patientsTodayCount = useMemo(() => {
    return selectedDateEvents.filter((e) => e.patientName).length;
  }, [selectedDateEvents]);

  // Date Navigation handlers
  const shiftMonthSafe = (date, deltaMonths) => {
    const targetMonthStart = new Date(date.getFullYear(), date.getMonth() + deltaMonths, 1);
    const maxDay = new Date(
      targetMonthStart.getFullYear(),
      targetMonthStart.getMonth() + 1,
      0
    ).getDate();
    return new Date(
      targetMonthStart.getFullYear(),
      targetMonthStart.getMonth(),
      Math.min(date.getDate(), maxDay)
    );
  };

  const handlePrevDay = () => {
    setCurrentDate((prev) => {
      const d = new Date(prev);
      if (viewMode === 'day') d.setDate(d.getDate() - 1);
      else if (viewMode === 'week') d.setDate(d.getDate() - 7);
      else if (viewMode === 'month') return shiftMonthSafe(d, -1);
      return d;
    });
  };

  const handleNextDay = () => {
    setCurrentDate((prev) => {
      const d = new Date(prev);
      if (viewMode === 'day') d.setDate(d.getDate() + 1);
      else if (viewMode === 'week') d.setDate(d.getDate() + 7);
      else if (viewMode === 'month') return shiftMonthSafe(d, 1);
      return d;
    });
  };

  const handleToday = () => {
    const now = new Date();
    setCurrentDate(now);
  };

  // Label for the date selector pill
  const datePillLabel = useMemo(() => {
    const todayIso = formatIsoDate(new Date());
    const isToday = currentDateIso === todayIso;
    const monthShort = currentDate.toLocaleDateString('en-US', { month: 'short' });
    const day = currentDate.getDate();
    const year = currentDate.getFullYear();
    return isToday
      ? `Today, ${monthShort} ${day}, ${year}`
      : `${currentDate.toLocaleDateString('en-US', { weekday: 'short' })}, ${monthShort} ${day}, ${year}`;
  }, [currentDate, currentDateIso]);

  // Format 24-hr time to 12-hr AM/PM format (e.g. 09:00 -> 09:00 AM)
  const formatTime12h = (timeStr) => {
    if (!timeStr) return '';
    const [h, m] = timeStr.split(':').map(Number);
    const period = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return `${String(hour12).padStart(2, '0')}:${String(m || 0).padStart(2, '0')} ${period}`;
  };

  // Calculate duration between startTime and endTime
  const getEventDuration = (ev) => {
    if (ev.duration) return ev.duration;
    if (ev.allDay) return 'All Day';
    if (!ev.startTime || !ev.endTime) return '30 min';
    const [sh, sm] = ev.startTime.split(':').map(Number);
    const [eh, em] = ev.endTime.split(':').map(Number);
    const mins = eh * 60 + em - (sh * 60 + sm);
    if (mins <= 0) return '30 min';
    if (mins < 60) return `${mins} min`;
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
  };

  // Event Mutations
  const handleAddEvent = (newEvent) => {
    setEvents((prev) => [newEvent, ...prev]);
    addToast(`New booking added: ${newEvent.title}`, 'success');
  };

  const findAppointmentForEvent = (evOrPatId) => {
    const allApts = [
      ...(Array.isArray(appointments) ? appointments : []),
      ...Object.values(appointmentsByDate || {}).flat(),
    ];
    if (evOrPatId && typeof evOrPatId === 'object') {
      return (
        allApts.find((a) => String(a.id) === String(evOrPatId.appointmentId)) ||
        allApts.find((a) => String(a.patientId || a.PatientId) === String(evOrPatId.patientId)) ||
        null
      );
    }
    return (
      allApts.find((a) => String(a.patientId || a.PatientId || a.id) === String(evOrPatId)) ||
      null
    );
  };

  const handleUpdateEvent = async (id, fields) => {
    const targetEvent = allDoctorEvents.find((e) => e.id === id);
    if (fields.status && targetEvent?.isAppointment && targetEvent?.appointmentId && updateAppointmentStatus) {
      try {
        await updateAppointmentStatus(targetEvent.appointmentId, fields.status);
        setEvents((prev) =>
          prev.map((e) => (e.id === id ? { ...e, ...fields } : e))
        );
      } catch {
        // Error toast already handled by store
      }
      return;
    }
    setEvents((prev) =>
      prev.map((e) => (e.id === id ? { ...e, ...fields } : e))
    );
    if (fields.status) {
      addToast(`Status updated to ${fields.status}`, 'info');
    } else {
      addToast('Event updated successfully', 'success');
    }
  };

  const handleConfirmReschedule = (id, newSchedule) => {
    setEvents((prev) =>
      prev.map((e) => (e.id === id ? { ...e, ...newSchedule } : e))
    );
    addToast(
      `Booking rescheduled to ${newSchedule.date} (${newSchedule.startTime}–${newSchedule.endTime})`,
      'success'
    );
  };

  const handleCancelEvent = (event) => {
    setCancelBookingTarget(event);
  };

  const handleConfirmCancelBooking = async (eventId, reason) => {
    const targetEvent =
      allDoctorEvents.find((e) => e.id === eventId) || cancelBookingTarget;
    const apiTargetId =
      targetEvent?.isAppointment && targetEvent?.appointmentId
        ? targetEvent.appointmentId
        : eventId;

    if (targetEvent?.isAppointment) {
      try {
        if (cancelAppointment) {
          await cancelAppointment(apiTargetId, reason);
        } else if (updateAppointmentStatus) {
          await updateAppointmentStatus(apiTargetId, 'Cancelled');
        }
      } catch {
        return;
      }
    }

    setEvents((prev) =>
      prev.map((e) => (e.id === eventId ? { ...e, status: 'Cancelled', cancellationReason: reason } : e))
    );
    if (!targetEvent?.isAppointment) {
      const targetTitle = cancelBookingTarget?.patientName || cancelBookingTarget?.title || 'Appointment';
      addToast(`Booking for "${targetTitle}" has been cancelled successfully`, 'info');
    }
    setCancelBookingTarget(null);
  };

  // Helper for patient avatar or initials
  const renderPatientAvatar = (name, avatarUrl) => {
    if (avatarUrl) {
      return (
        <img
          src={avatarUrl}
          alt={name || 'Patient'}
          className="w-10 h-10 rounded-full object-cover shrink-0 border border-slate-200/80 shadow-2xs"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
      );
    }
    const initials = (name || 'Patient')
      .split(' ')
      .map((n) => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();

    return (
      <div className="w-10 h-10 rounded-full bg-slate-100 border border-slate-200/90 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
        {initials}
      </div>
    );
  };

  // Status badge styling matching reference picture
  const renderStatusBadge = (status) => {
    const s = (status || 'Scheduled').toLowerCase();
    if (s === 'completed') {
      return (
        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#E8F8F0] text-[#10B981] border border-[#A7F3D0]/60 inline-flex items-center gap-1">
          Completed
        </span>
      );
    }
    if (s === 'in consultation' || s === 'in-consultation' || s === 'in progress' || s === 'in-progress' || s === 'in-room') {
      return (
        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#EBF5FF] text-[#3B82F6] border border-[#BFDBFE]/60 inline-flex items-center gap-1">
          In Consultation
        </span>
      );
    }
    if (s === 'cancelled' || s === 'noshow') {
      return (
        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 inline-flex items-center gap-1">
          {status}
        </span>
      );
    }
    if (s === 'rescheduled') {
      return (
        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200 inline-flex items-center gap-1">
          Rescheduled
        </span>
      );
    }
    return (
      <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#FEF9C3] text-[#CA8A04] border border-[#FDE68A]/60 inline-flex items-center gap-1">
        {status || 'Scheduled'}
      </span>
    );
  };

  // Timeline items interleaved with add appointment slot
  const timelineItems = useMemo(() => {
    const items = selectedDateEvents.map((ev) => ({
      type: 'event',
      time: ev.startTime || '09:00',
      timeLabel: formatTime12h(ev.startTime || '09:00'),
      data: ev,
    }));

    const todayIso = formatIsoDate(new Date());
    const isTargetDate =
      currentDateIso === todayIso || selectedDateEvents.length > 0;

    if (isTargetDate) {
      items.push({
        type: 'add_slot',
        time: '11:00',
        timeLabel: '11:00 AM',
        title: 'Add Appointment (30 min)',
      });
    }

    return items.sort((a, b) => a.time.localeCompare(b.time));
  }, [selectedDateEvents, currentDateIso]);

  return (
    <div className="w-full space-y-4 pb-12 select-none">
      {/* ========================================================================= */}
      {/* 1. TOP HEADER & BREADCRUMB: Doctor Schedule                               */}
      {/* ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight leading-tight">
            Doctor Schedule
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium">
            Manage daily appointments and availability.
          </p>
        </div>

        {/* Top Right Action Buttons */}
        <div className="flex items-center gap-2.5 self-start sm:self-center">
          <button
            type="button"
            onClick={() => {
              addToast(
                `Schedule for ${datePillLabel} exported successfully as PDF.`,
                'success'
              );
            }}
            className="px-4 py-2 rounded-2xl bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold border border-slate-200/90 shadow-2xs inline-flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Export Schedule</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setNewEventDefaults({
                date: currentDateIso,
                startTime: '09:00',
                endTime: '09:30',
              });
              setIsNewEventModalOpen(true);
            }}
            className="px-4 py-2 rounded-2xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-bold shadow-xs inline-flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Block/Leave</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. TWO-COLUMN MAIN LAYOUT                                                 */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* ======================================================================= */}
        {/* LEFT COLUMN: Doctor Card + Mini Calendar + Filter Accordion (Matter)    */}
        {/* ======================================================================= */}
        <div className="lg:col-span-4 xl:col-span-3 space-y-4">
          {/* Card 1: Doctor Profile Card */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs flex flex-col items-center text-center">
            {/* Doctor Photo */}
            <div className="relative">
              <img
                src={activeDoctor?.avatar || '/assets/doctor-profile.png'}
                alt={activeDoctor?.name || 'Doctor'}
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = '/assets/doctor-profile.png';
                }}
                className="w-20 h-20 rounded-full object-cover border-2 border-emerald-100 ring-4 ring-emerald-50/70 shadow-sm"
              />
            </div>

            {/* Doctor Name & Designation */}
            <h2 className="text-base font-black text-slate-900 mt-3 tracking-tight">
              {activeDoctor?.name || 'Dr. Medical Specialist'}
            </h2>
            <p className="text-xs font-semibold text-emerald-600 mt-0.5">
              {activeDoctor?.specialization || 'Consultant Specialist'}
            </p>

            {/* On Duty Status Badge */}
            <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200/60">
              <span className={`w-1.5 h-1.5 rounded-full ${activeDoctor?.dutyStatus === 'On Duty' ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
              <span>{activeDoctor?.dutyStatus || 'On Duty'}</span>
            </div>

            {/* OPD Cabin & Shift Time Strip */}
            <div className="mt-2 text-[11px] text-slate-500 font-medium">
              <span>{activeDoctor?.opdCabin || 'OPD Suite 201'}</span>
              <span className="mx-1.5">•</span>
              <span className="font-mono text-slate-700 font-semibold">{activeDoctor?.opdStartTime || '09:00'} - {activeDoctor?.opdEndTime || '14:00'}</span>
            </div>

            {/* Stats Row */}
            <div className="w-full mt-3 pt-3 border-t border-slate-100 grid grid-cols-2 text-center divide-x divide-slate-100">
              <div>
                <div className="text-base font-black text-slate-900">
                  {patientsTodayCount}
                </div>
                <div className="text-[11px] text-slate-400 font-medium mt-0.5">
                  Patients Today
                </div>
              </div>
              <div>
                <div className="text-base font-black text-slate-900">
                  {(() => {
                    const start = activeDoctor?.opdStartTime || '09:00';
                    const end = activeDoctor?.opdEndTime || '14:00';
                    const [sh, sm] = String(start).split(':').map(Number);
                    const [eh, em] = String(end).split(':').map(Number);
                    const mins = (eh * 60 + (em || 0)) - (sh * 60 + (sm || 0));
                    if (!Number.isFinite(mins) || mins <= 0) return '—';
                    const h = Math.floor(mins / 60);
                    const m = mins % 60;
                    return m > 0 ? `${h}h ${m}m` : `${h}h`;
                  })()}
                </div>
                <div className="text-[11px] text-slate-400 font-medium mt-0.5">
                  Available
                </div>
              </div>
            </div>

            {/* Send Message Button with Suitable Medical Emerald Color & Simple Decent Effect */}
            <button
              type="button"
              onClick={() => {
                addToast(
                  'Message sent to OPD nursing coordinator & cardiology desk.',
                  'success'
                );
              }}
              className="mt-4 w-full h-11 px-5 rounded-full border border-emerald-200/90 bg-[#F0FDF4]/70 hover:bg-[#DCFCE7]/80 hover:border-emerald-300 text-emerald-800 hover:text-emerald-950 text-sm font-semibold transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer shadow-2xs hover:shadow-xs active:scale-[0.98] group"
            >
              <MessageSquare className="w-4 h-4 text-emerald-600 group-hover:scale-105 transition-transform" />
              <span>Send Message</span>
            </button>
          </div>
        </div>

        {/* ======================================================================= */}
        {/* RIGHT COLUMN: The Timeline View matching the picture model              */}
        {/* ======================================================================= */}
        <div className="lg:col-span-8 xl:col-span-9 bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 sm:p-7 min-w-0 space-y-6">
          {/* Top Controls: [📅 Today, Oct 8, 2026] on Left + [Day | Week | Month] on Right */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-5">
            {/* Unified Date Navigator Pill */}
            <div className="relative inline-flex items-center z-30">
              <div className="inline-flex items-center bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden">
                <button
                  type="button"
                  onClick={handlePrevDay}
                  aria-label="Previous day"
                  className="px-2.5 py-2 hover:bg-slate-50 text-slate-500 hover:text-slate-800 transition-colors cursor-pointer border-r border-slate-100"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  data-datepicker-trigger="true"
                  onClick={() => setIsDatePickerOpen((prev) => !prev)}
                  className="px-4 py-2 hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-2.5 transition-colors cursor-pointer group select-none"
                  title="Click to open calendar"
                >
                  <CalendarIcon className="w-4 h-4 text-slate-500 group-hover:text-emerald-700 transition-colors" />
                  <span className="font-semibold text-slate-800 tracking-tight">{formatDatePill(currentDate)}</span>
                  <ChevronDown className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-200 ${isDatePickerOpen ? 'rotate-180 text-emerald-700' : ''}`} />
                </button>

                <button
                  type="button"
                  onClick={handleNextDay}
                  aria-label="Next day"
                  className="px-2.5 py-2 hover:bg-slate-50 text-slate-500 hover:text-slate-800 transition-colors cursor-pointer border-l border-slate-100"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Refresh live appointments button */}
              <button
                type="button"
                onClick={refreshActiveViewData}
                disabled={loadingAppointments}
                title={`Refresh live appointments for ${viewMode} view`}
                className="ml-2.5 p-2 rounded-2xl bg-white border border-slate-200/90 hover:bg-emerald-50 text-slate-500 hover:text-emerald-700 shadow-2xs transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${loadingAppointments ? 'animate-spin text-emerald-600' : ''}`} />
              </button>

              {/* Calendar Popover */}
              <DatePickerPopover
                isOpen={isDatePickerOpen}
                onClose={() => setIsDatePickerOpen(false)}
                selectedDate={currentDate}
                onSelectDate={(newDate) => {
                  setCurrentDate(newDate);
                }}
                events={allDoctorEvents}
              />
            </div>

            {/* View Switcher: Day | Week | Month + Reminders Bell */}
            <div className="flex items-center gap-2.5">
              <div className="bg-slate-100/90 p-1 rounded-full border border-slate-200/80 flex items-center gap-1">
                {[
                  { id: 'day', label: 'Day' },
                  { id: 'week', label: 'Week' },
                  { id: 'month', label: 'Month' },
                ].map((tab) => {
                  const isActive = viewMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setViewMode(tab.id)}
                      className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all duration-200 cursor-pointer select-none ${isActive
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-emerald-700 hover:bg-emerald-50/60'
                        }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Reminders Bell Button */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsRemindersOpen(!isRemindersOpen)}
                  className="w-9 h-9 rounded-full border border-slate-200/90 hover:bg-slate-50 flex items-center justify-center text-slate-600 transition-colors cursor-pointer shadow-2xs relative"
                  title="View schedule reminders"
                >
                  <Bell className="w-4 h-4" />
                  {unreadRemindersCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-white">
                      {unreadRemindersCount}
                    </span>
                  )}
                </button>

                <RemindersPopover
                  isOpen={isRemindersOpen}
                  onClose={() => setIsRemindersOpen(false)}
                  reminders={remindersList}
                  unreadCount={unreadRemindersCount}
                  onSelectEvent={(ev) => {
                    setIsRemindersOpen(false);
                    if (ev.date) {
                      const [y, m, d] = ev.date.split('-').map(Number);
                      if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
                        setCurrentDate(new Date(y, m - 1, d));
                      }
                    }
                    setActiveEventDrawer(ev);
                  }}
                  onMarkAllRead={() => {
                    setEvents((prev) => prev.map((e) => ({ ...e, isRead: true })));
                  }}
                />
              </div>
            </div>
          </div>

          {/* ===================================================================== */}
          {/* VIEW RENDERER                                                         */}
          {/* ===================================================================== */}

          {/* 1. DAY VIEW: Exact picture model timeline                             */}
          {viewMode === 'day' && (
            <div className="relative pl-0 sm:pl-2 py-2">
              {/* Continuous vertical timeline line */}
              <div className="absolute left-[72px] sm:left-[88px] top-6 bottom-6 w-[1.5px] bg-slate-200/80 pointer-events-none" />

              <div className="space-y-4">
                {timelineItems.length === 0 ? (
                  <div className="text-center py-12 border border-dashed border-slate-200 rounded-3xl">
                    <Clock className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-xs font-bold text-slate-600">
                      No appointments scheduled for this date
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setNewEventDefaults({
                          date: currentDateIso,
                          startTime: '09:00',
                          endTime: '09:30',
                        });
                        setIsNewEventModalOpen(true);
                      }}
                      className="mt-3 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200 cursor-pointer"
                    >
                      + Add New Appointment
                    </button>
                  </div>
                ) : (
                  timelineItems.map((item, idx) => {
                    // Item Type: Add Appointment Slot
                    if (item.type === 'add_slot') {
                      return (
                        <div
                          key={`slot-${idx}`}
                          className="flex items-center gap-3 sm:gap-4 relative"
                        >
                          {/* Time label */}
                          <div className="w-[60px] sm:w-[72px] text-right text-xs font-bold text-slate-400 shrink-0 font-mono">
                            {item.timeLabel}
                          </div>

                          {/* Light green dot */}
                          <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 ring-4 ring-emerald-50 shrink-0 z-10" />

                          {/* Add appointment slot card */}
                          <div
                            onClick={() => {
                              setNewEventDefaults({
                                date: currentDateIso,
                                startTime: '11:00',
                                endTime: '11:30',
                              });
                              setIsNewEventModalOpen(true);
                            }}
                            className="flex-1 py-2.5 px-4 rounded-2xl bg-[#F0FDF4]/60 hover:bg-[#F0FDF4] border border-dashed border-[#86EFAC] text-center flex items-center justify-center gap-1.5 text-xs font-bold text-[#16A34A] transition-all cursor-pointer shadow-2xs"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add Appointment (30 min)</span>
                          </div>
                        </div>
                      );
                    }

                    // Item Type: Patient Appointment Card
                    const ev = item.data;
                    const duration = getEventDuration(ev);
                    const isInProgress =
                      (ev.status || '').toLowerCase() === 'in consultation' ||
                      (ev.status || '').toLowerCase() === 'in-consultation' ||
                      (ev.status || '').toLowerCase() === 'in progress' ||
                      (ev.status || '').toLowerCase() === 'in-progress' ||
                      (ev.status || '').toLowerCase() === 'in-room';
                    const isCompleted =
                      (ev.status || '').toLowerCase() === 'completed';

                    return (
                      <div
                        key={ev.id || idx}
                        className="flex items-center gap-3 sm:gap-4 relative group"
                      >
                        {/* Time label on left */}
                        <div className="w-[60px] sm:w-[72px] text-right text-xs font-bold text-slate-600 shrink-0 font-mono">
                          {item.timeLabel}
                        </div>

                        {/* Dot indicator */}
                        <div
                          className={`w-2.5 h-2.5 rounded-full shrink-0 z-10 transition-transform ${isInProgress
                            ? 'bg-[#10B981] ring-4 ring-emerald-100 scale-110'
                            : isCompleted
                              ? 'bg-[#10B981] ring-4 ring-emerald-100'
                              : 'bg-[#F59E0B] ring-4 ring-amber-100'
                            }`}
                        />

                        {/* Appointment Card */}
                        <div
                          onClick={() => setActiveEventDrawer(ev)}
                          className={`flex-1 rounded-2xl p-3.5 sm:p-4 border transition-all duration-150 flex items-center justify-between gap-3 shadow-2xs cursor-pointer relative ${isInProgress
                            ? 'border-[#10B981] ring-1 ring-[#10B981]/30 bg-white'
                            : isCompleted
                              ? 'bg-slate-50/90 border-slate-200/90 hover:bg-slate-100/80 text-slate-600'
                              : 'bg-white border-slate-200/90 hover:border-emerald-300 hover:shadow-xs'
                            }`}
                        >
                          {/* Left: Patient Avatar & Details */}
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            {renderPatientAvatar(ev.patientName, ev.patientAvatar)}

                            <div className="min-w-0 flex-1">
                              <h4 className="text-[14px] font-bold text-slate-900 truncate">
                                {ev.patientName || ev.title}
                              </h4>
                              <p className="text-xs text-slate-500 font-medium flex items-center gap-1.5 mt-0.5 truncate">
                                <span>{ev.title}</span>
                                <span className="text-slate-300">•</span>
                                <span className="font-mono text-[11px] text-slate-400">
                                  {duration}
                                </span>
                              </p>
                            </div>
                          </div>

                          {/* Right: Status badge & Action options */}
                          <div className="flex items-center gap-2 shrink-0">
                            {(ev.isAppointment || ev.patientId) && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCheckupFilesTarget(findAppointmentForEvent(ev) || ev);
                                }}
                                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-semibold text-teal-800 bg-teal-50/80 hover:bg-teal-100 border border-teal-200 transition-colors cursor-pointer"
                                title="View patient's uploaded previous checkup files"
                              >
                                <Paperclip className="w-3 h-3 text-teal-700" />
                                <span>Checkup Files</span>
                              </button>
                            )}
                            {renderStatusBadge(ev.status)}

                            {/* Option dots menu */}
                            <div className="relative">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOpenCardMenuId(
                                    openCardMenuId === ev.id ? null : ev.id
                                  );
                                }}
                                className="w-7 h-7 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
                                aria-label="Appointment options"
                              >
                                <MoreHorizontal className="w-4 h-4" />
                              </button>

                              {openCardMenuId === ev.id && (
                                <>
                                  <div
                                    className="fixed inset-0 z-20"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setOpenCardMenuId(null);
                                    }}
                                  />
                                  <div
                                    onClick={(e) => e.stopPropagation()}
                                    className="absolute right-0 top-8 w-44 bg-white rounded-xl shadow-xl border border-slate-200/90 py-1.5 z-30 text-xs font-semibold"
                                  >
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setOpenCardMenuId(null);
                                        setActiveEventDrawer(ev);
                                      }}
                                      className="w-full px-3 py-1.5 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                                    >
                                      View Details
                                    </button>
                                    {(ev.isAppointment || ev.patientId) && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setOpenCardMenuId(null);
                                          setCheckupFilesTarget(findAppointmentForEvent(ev) || ev);
                                        }}
                                        className="w-full px-3 py-1.5 text-left text-teal-800 hover:bg-teal-50 flex items-center gap-2 cursor-pointer"
                                      >
                                        Checkup Files
                                      </button>
                                    )}
                                    {ev.patientId && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setOpenCardMenuId(null);
                                          startConsultationForPatient(ev.patientId, findAppointmentForEvent(ev));
                                        }}
                                        className="w-full px-3 py-1.5 text-left text-emerald-700 hover:bg-emerald-50 flex items-center gap-2 cursor-pointer"
                                      >
                                        Start Consultation
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setOpenCardMenuId(null);
                                        setRescheduleTarget(ev);
                                      }}
                                      className="w-full px-3 py-1.5 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                                    >
                                      Reschedule
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setOpenCardMenuId(null);
                                        handleCancelEvent(ev);
                                      }}
                                      className="w-full px-3 py-1.5 text-left text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer font-bold"
                                    >
                                      Cancel Booking
                                    </button>
                                  </div>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* 2. WEEK VIEW: Multi-day Weekly Roster                            */}
          {viewMode === 'week' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-7 gap-2.5">
                {Array.from({ length: 7 }, (_, i) => {
                  const curr = new Date(currentDate);
                  const day = curr.getDay();
                  const sun = new Date(curr);
                  sun.setDate(curr.getDate() - day + i);
                  const iso = formatIsoDate(sun);
                  const isToday = iso === formatIsoDate(new Date());
                  const isSelected = iso === currentDateIso;
                  const dayEvents = filteredEvents.filter(
                    (e) => e.date === iso && e.status !== 'Cancelled'
                  );

                  return (
                    <div
                      key={iso}
                      onClick={() => setCurrentDate(sun)}
                      className={`p-3 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between min-h-[140px] ${isSelected
                        ? 'border-emerald-500 bg-emerald-50/20 ring-2 ring-emerald-200'
                        : 'border-slate-200/80 bg-white hover:border-slate-300'
                        }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-slate-400">
                            {sun.toLocaleDateString('en-US', { weekday: 'short' })}
                          </span>
                          {isToday && (
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          )}
                        </div>
                        <div className="text-base font-black text-slate-900 mt-0.5">
                          {sun.getDate()}
                        </div>
                      </div>

                      <div className="space-y-1 mt-2">
                        {dayEvents.slice(0, 2).map((ev) => (
                          <div
                            key={ev.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveEventDrawer(ev);
                            }}
                            className="p-1 rounded-lg text-[10px] font-semibold bg-slate-100 text-slate-700 truncate"
                          >
                            {ev.startTime} {ev.patientName || ev.title}
                          </div>
                        ))}
                        {dayEvents.length > 2 && (
                          <div className="text-[9px] font-bold text-emerald-700">
                            +{dayEvents.length - 2} more
                          </div>
                        )}
                        {dayEvents.length === 0 && (
                          <div className="text-[10px] text-slate-300 italic">
                            No events
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. MONTH VIEW: Chronological Agenda Roster for Selected Month     */}
          {viewMode === 'month' && (
            <div className="space-y-4">
              {(() => {
                const monthEvents = filteredEvents.filter(
                  (ev) => typeof ev.date === 'string' && ev.date.startsWith(`${currentMonthKey}-`)
                );

                const groupedByDate = monthEvents.reduce((acc, ev) => {
                  acc[ev.date] = acc[ev.date] || [];
                  acc[ev.date].push(ev);
                  return acc;
                }, {});

                const todayIso = formatIsoDate(new Date());
                const priorityDate = currentDateIso;
                const sortedDates = Object.keys(groupedByDate).sort((a, b) => {
                  // 1st priority: currently selected / current date
                  if (a === priorityDate) return -1;
                  if (b === priorityDate) return 1;
                  // 2nd priority: today's date if different from selected date
                  if (a === todayIso) return -1;
                  if (b === todayIso) return 1;

                  const aFuture = a > priorityDate;
                  const bFuture = b > priorityDate;
                  if (aFuture && !bFuture) return -1;
                  if (!aFuture && bFuture) return 1;
                  // Upcoming dates ascending; past dates most-recent first
                  return aFuture ? a.localeCompare(b) : b.localeCompare(a);
                });
                const monthLabel = currentDate.toLocaleDateString('en-US', {
                  month: 'long',
                  year: 'numeric',
                });

                return (
                  <>
                    <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-slate-50/80 border border-slate-200/70">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold text-slate-800">
                          {monthLabel}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500">
                          · {monthEvents.length} {monthEvents.length === 1 ? 'event' : 'events'} across {sortedDates.length} {sortedDates.length === 1 ? 'day' : 'days'}
                        </span>
                      </div>
                      {loadingAppointments && (
                        <span className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1.5">
                          <RefreshCw className="w-3 h-3 animate-spin" />
                          Updating...
                        </span>
                      )}
                    </div>

                    {sortedDates.length === 0 ? (
                      <div className="text-center py-12 border border-dashed border-slate-200 rounded-3xl text-slate-400 text-xs">
                        {loadingAppointments
                          ? `Loading schedule for ${monthLabel}...`
                          : `No appointments or events found for ${monthLabel}.`}
                      </div>
                    ) : (
                      sortedDates.map((dateStr) => {
                        const dayEvents = [...groupedByDate[dateStr]].sort((a, b) =>
                          (a.startTime || '').localeCompare(b.startTime || '')
                        );
                        const dObj = new Date(dateStr + 'T00:00:00');
                        const dateTitle = dObj.toLocaleDateString('en-US', {
                          weekday: 'long',
                          month: 'short',
                          day: 'numeric',
                        });
                        const isToday = dateStr === todayIso;
                        const isSelectedDate = dateStr === currentDateIso;

                        return (
                          <div key={dateStr} className="space-y-2">
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-xs font-bold ${isToday || isSelectedDate ? 'text-emerald-700' : 'text-slate-600'
                                  }`}
                              >
                                {dateTitle}
                              </span>
                              {isToday && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">
                                  TODAY
                                </span>
                              )}
                              {isSelectedDate && !isToday && (
                                <span className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[10px] font-black">
                                  SELECTED
                                </span>
                              )}
                              <div className="flex-1 h-px bg-slate-100" />
                              <span className="text-[11px] font-mono text-slate-400">
                                {dayEvents.length} {dayEvents.length === 1 ? 'event' : 'events'}
                              </span>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                              {dayEvents.map((ev) => (
                                <div
                                  key={ev.id}
                                  onClick={() => setActiveEventDrawer(ev)}
                                  className="p-3 rounded-2xl bg-white border border-slate-200/90 hover:border-emerald-300 hover:shadow-xs transition-all cursor-pointer flex items-center justify-between gap-3"
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-slate-800">
                                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                                      <span>{formatTime12h(ev.startTime)}</span>
                                    </div>
                                    <h5 className="text-xs font-bold text-slate-900 truncate mt-1">
                                      {ev.patientName || ev.title}
                                    </h5>
                                    <p className="text-[11px] text-slate-400 truncate">
                                      {ev.title}
                                    </p>
                                  </div>
                                  {renderStatusBadge(ev.status)}
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </>
                );
              })()}
            </div>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MODALS & DRAWERS (Preserving All Matter)                                  */}
      {/* ========================================================================= */}

      {/* 1. Right-side Event Details Drawer */}
      <EventDetailsDrawer
        event={activeEventDrawer}
        isOpen={Boolean(activeEventDrawer)}
        onClose={() => setActiveEventDrawer(null)}
        onUpdateEvent={handleUpdateEvent}
        onReschedule={(ev) => {
          setActiveEventDrawer(null);
          setRescheduleTarget(ev);
        }}
        onCancelEvent={(ev) => {
          setActiveEventDrawer(null);
          handleCancelEvent(ev);
        }}
        onStartConsultation={(patId) => {
          const ev = activeEventDrawer;
          setActiveEventDrawer(null);
          startConsultationForPatient(patId, findAppointmentForEvent(ev || patId));
        }}
      />

      {/* 2. New Event Modal */}
      <NewEventModal
        isOpen={isNewEventModalOpen}
        onClose={() => setIsNewEventModalOpen(false)}
        onAddEvent={handleAddEvent}
        initialDate={newEventDefaults.date}
        initialStartTime={newEventDefaults.startTime}
        initialEndTime={newEventDefaults.endTime}
      />

      {/* 3. Reschedule Modal */}
      <RescheduleModal
        event={rescheduleTarget}
        isOpen={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        onConfirmReschedule={handleConfirmReschedule}
        allEvents={allDoctorEvents}
      />

      {/* 3b. Cancel Booking Modal */}
      <CancelBookingModal
        event={cancelBookingTarget}
        isOpen={Boolean(cancelBookingTarget)}
        onClose={() => setCancelBookingTarget(null)}
        onConfirmCancel={handleConfirmCancelBooking}
      />

      {/* 4. Day Events Modal */}
      <DayEventsModal
        isOpen={dayEventsTarget.isOpen}
        date={dayEventsTarget.date}
        events={dayEventsTarget.events}
        onClose={() =>
          setDayEventsTarget({ isOpen: false, date: '', events: [] })
        }
        onSelectEvent={(ev) => setActiveEventDrawer(ev)}
        onAddNewEvent={(d) => {
          setNewEventDefaults({
            date: d,
            startTime: '09:00',
            endTime: '09:30',
          });
          setIsNewEventModalOpen(true);
        }}
      />

      {/* 5. Previous Checkup Files Modal */}
      {checkupFilesTarget && (
        <CheckupFilesModal
          appointment={checkupFilesTarget}
          onClose={() => setCheckupFilesTarget(null)}
          onStartConsultation={(apt) => {
            const pid = apt.patientId || apt.PatientId || apt.id;
            startConsultationForPatient(pid, apt);
          }}
        />
      )}
    </div>
  );
};
