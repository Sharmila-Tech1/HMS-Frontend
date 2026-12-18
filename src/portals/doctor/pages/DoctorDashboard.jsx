import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useDoctorStore } from '../stores/useDoctorStore';
import { format30MinSlot, isAppointmentCompleted } from '../services/doctorService';
import { DatePickerPopover } from '../components/schedule/DatePickerPopover';
import { DoctorLayout } from '../components/layout/DoctorLayout';
import { DoctorLogin } from './DoctorLogin';
import { SchedulePage } from './SchedulePage';
import { EmergencyCasesPage } from './EmergencyCasesPage';
import { ConsultationPage } from './ConsultationPage';
import { PrescriptionsPage } from './PrescriptionsPage';
import { AdmittedPatientsPage } from './AdmittedPatientsPage';
import { MedicalRecordsPage } from './MedicalRecordsPage';
import { ReportsPage } from './ReportsPage';
import { ProfilePage } from './ProfilePage';
import { AnimatedCounter } from '../components/common/AnimatedCounter';
import { DoctorErrorBoundary } from '../components/common/DoctorErrorBoundary';
import { CheckupFilesModal } from '../components/appointments/CheckupFilesModal';
import {
  Calendar,
  Clock,
  BedDouble,
  AlertTriangle,
  Stethoscope,
  Pill,
  FileText,
  Activity,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  HeartPulse,
  User,
  Users,
  UserPlus,
  Heart,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Eye,
  Check,
  CheckCircle2,
  RefreshCw,
  Settings,
  X,
  Zap,
  Phone,
  Mail,
  ShieldCheck,
  AlertOctagon,
  Paperclip,
} from 'lucide-react';

/**
 * Determines the dynamic time-based greeting based on the current local hour:
 * - 5:00 AM to 11:59 AM: Good Morning
 * - 12:00 PM to 4:59 PM: Good Afternoon
 * - 5:00 PM to 8:59 PM: Good Evening
 * - 9:00 PM to 4:59 AM: Good Night
 */
export const getTimeBasedGreeting = () => {
  const currentHour = new Date().getHours();
  if (currentHour >= 5 && currentHour < 12) {
    return 'Good Morning';
  }
  if (currentHour >= 12 && currentHour < 17) {
    return 'Good Afternoon';
  }
  if (currentHour >= 17 && currentHour < 21) {
    return 'Good Evening';
  }
  return 'Good Night';
};

const formatDatePill = (d) => {
  const dateObj = d instanceof Date && !isNaN(d.getTime()) ? d : new Date();
  const day = dateObj.getDate();
  const month = dateObj.toLocaleDateString('en-GB', { month: 'short' });
  const year = dateObj.getFullYear();
  return `${day} ${month} ${year}`;
};

const formatLocalIsoDate = (d) => {
  const dateObj = d instanceof Date && !isNaN(d.getTime()) ? d : new Date();
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatTimeHHmm = (timeStr) => {
  if (!timeStr) return '';
  return String(timeStr).trim().slice(0, 5);
};

export const DoctorDashboard = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const doctorStore = useDoctorStore();
  const {
    isAuthenticated,
    activeDoctor,
    activeTab,
    setActiveTab,
    fetchProfile,
    appointments = [],
    fetchAppointments = doctorStore.fetchAppointments,
    loadingAppointments = doctorStore.loadingAppointments,
    updateAppointmentStatus = doctorStore.updateAppointmentStatus,
    prescriptions = [],
    prescriptionsMeta = {},
    fetchPrescriptions = doctorStore.fetchPrescriptions,
    fetchPrescriptionOptions = doctorStore.fetchPrescriptionOptions,
    doctorAvailability = [],
    fetchDoctorAvailability = doctorStore.fetchDoctorAvailability,
    todaySlots = [],
    loadingSlots = false,
    fetchTodaySlots = doctorStore.fetchTodaySlots,
    admittedPatients = [],
    activeEmergencyCase,
    attendEmergencyCase,
    notifications = [],
    clinicalStats = {},
    startConsultationForPatient,
    login,
    addToast,
  } = doctorStore;

  const [greeting, setGreeting] = useState(getTimeBasedGreeting);
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [checkupFilesAppointment, setCheckupFilesAppointment] = useState(null);
  const [dashboardDate, setDashboardDate] = useState(() => new Date());
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [appointmentFilter, setAppointmentFilter] = useState('active'); // 'active' (completed invisible) | 'completed' | 'all'
  const [currentMinuteTick, setCurrentMinuteTick] = useState(() => Date.now());

  const selectedDateIso = formatLocalIsoDate(dashboardDate);

  // Date-wise fetch for the dashboard active date
  useEffect(() => {
    if (isAuthenticated && doctorStore?.fetchAppointments && dashboardDate) {
      doctorStore.fetchAppointments(dashboardDate).catch(() => { });
    }
  }, [dashboardDate, isAuthenticated, doctorStore?.fetchAppointments]);

  const handleStartConsultation = (apt) => {
    if (!apt) return;
    const pid = apt.patientId || apt.PatientId || apt.id;
    startConsultationForPatient(pid, apt);
    setSelectedAppointment(null);
    handleTabChange('consultation');
    addToast(`Consultation workstation launched for ${apt.patientName}.`, 'info');
  };
  const [isAddPatientOpen, setIsAddPatientOpen] = useState(false);
  const [newPatientName, setNewPatientName] = useState('');
  const [newPatientPurpose, setNewPatientPurpose] = useState('General Consultation');
  const [newPatientTime, setNewPatientTime] = useState('04:30 PM');

  // Load latest doctor profile from GET /doctor-profile on mount
  useEffect(() => {
    if (isAuthenticated && fetchProfile) {
      fetchProfile();
    }
  }, [isAuthenticated, fetchProfile]);

  // Load prescription options and summary list for dashboard KPIs
  useEffect(() => {
    if (isAuthenticated && fetchPrescriptionOptions) {
      fetchPrescriptionOptions().catch(() => { });
    }
    if (isAuthenticated && fetchPrescriptions) {
      fetchPrescriptions({ page: 1, pageSize: 12 }).catch(() => { });
    }
  }, [isAuthenticated, fetchPrescriptionOptions, fetchPrescriptions]);

  // Load doctor weekly availability and live day-wise slots for the selected dashboardDate
  useEffect(() => {
    const docId = activeDoctor?.DoctorId || activeDoctor?.doctorId || activeDoctor?.id;
    if (isAuthenticated && docId && fetchDoctorAvailability) {
      fetchDoctorAvailability(docId).catch(() => { });
    }
  }, [isAuthenticated, activeDoctor?.DoctorId, activeDoctor?.doctorId, activeDoctor?.id, fetchDoctorAvailability]);

  useEffect(() => {
    const docId = activeDoctor?.DoctorId || activeDoctor?.doctorId || activeDoctor?.id;
    if (isAuthenticated && docId && fetchTodaySlots) {
      fetchTodaySlots(docId, selectedDateIso).catch(() => { });
    }
  }, [isAuthenticated, activeDoctor?.DoctorId, activeDoctor?.doctorId, activeDoctor?.id, selectedDateIso, fetchTodaySlots]);

  // Update the greeting and current minute tick dynamically every minute so transitions & remaining slots stay fresh
  useEffect(() => {
    const intervalId = setInterval(() => {
      setGreeting(getTimeBasedGreeting());
      setCurrentMinuteTick(Date.now());
    }, 60000);

    return () => clearInterval(intervalId);
  }, []);



  // Sync tab with URL search parameter (?tab=...)
  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam) {
      if (tabParam !== activeTab) {
        setActiveTab(tabParam);
      }
    } else {
      if (activeTab !== 'dashboard') {
        setActiveTab('dashboard');
      }
    }
  }, [searchParams]);

  const handleTabChange = (newTab) => {
    setActiveTab(newTab);
    setSearchParams({ tab: newTab });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // If unauthenticated, show Doctor Login
  if (!isAuthenticated) {
    return <DoctorLogin />;
  }

  const handleCreatePatient = (e) => {
    e.preventDefault();
    if (!newPatientName.trim()) return;
    addToast(`Patient ${newPatientName} registered for ${newPatientTime}. Slot added to queue.`, 'success');
    setIsAddPatientOpen(false);
    setNewPatientName('');
  };

  // Dashboard Overview Sub-Component putting their dashboard matter into the screenshot design
  const renderDashboardOverview = () => {
    const now = new Date(currentMinuteTick);
    const todayStr = formatLocalIsoDate(now);
    const nowHHmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const todayFormatted = now.toLocaleDateString('en-US', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    const isSelectedToday = selectedDateIso === todayStr;
    const isSelectedPast = selectedDateIso < todayStr;
    const selectedDayNameLong = dashboardDate.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
    const selectedDayNameShort = dashboardDate.toLocaleDateString('en-US', { weekday: 'short' }).toLowerCase();

    const dayScheduleEntries = (Array.isArray(doctorAvailability) ? doctorAvailability : []).filter((entry) => {
      const entryDay = String(entry?.DayOfWeek || entry?.dayOfWeek || '').trim().toLowerCase();
      if (!entryDay) return false;
      const matchesDay =
        entryDay === selectedDayNameLong ||
        entryDay === selectedDayNameShort ||
        selectedDayNameLong.startsWith(entryDay) ||
        entryDay.startsWith(selectedDayNameShort);
      const isEnabled = entry?.IsAvailable !== false && entry?.isAvailable !== false;
      return matchesDay && isEnabled;
    });

    const dayAvailableSlots = isSelectedPast
      ? []
      : isSelectedToday
        ? todaySlots.filter((s) => s.available && s.time > nowHHmm)
        : todaySlots.filter((s) => s.available);

    const dayShiftStart = dayScheduleEntries.length > 0
      ? dayScheduleEntries
        .map((e) => formatTimeHHmm(e.StartTime || e.startTime))
        .filter(Boolean)
        .sort()[0]
      : todaySlots.length > 0
        ? formatTimeHHmm(todaySlots[0].time)
        : '';

    const dayShiftEnd = dayScheduleEntries.length > 0
      ? dayScheduleEntries
        .map((e) => formatTimeHHmm(e.EndTime || e.endTime))
        .filter(Boolean)
        .sort()
        .slice(-1)[0]
      : todaySlots.length > 0
        ? formatTimeHHmm(todaySlots[todaySlots.length - 1].time)
        : '';

    const selectedDayBadgeLabel = isSelectedToday
      ? 'Today'
      : dashboardDate.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' });

    const matchedAppointments = appointments.filter(
      (a) => a.appointmentDate === selectedDateIso
    );
    const todayAppointments = matchedAppointments.length > 0 ? matchedAppointments : appointments;

    const activeAppointments = appointments.filter((a) => !isAppointmentCompleted(a));
    const completedAppointments = appointments.filter((a) => isAppointmentCompleted(a));
    const displayedAppointments =
      appointmentFilter === 'active'
        ? activeAppointments
        : appointmentFilter === 'completed'
          ? completedAppointments
          : appointments;

    const waitingOrInRoom = todayAppointments.filter(
      (a) =>
        a.status === 'Waiting' ||
        a.status === 'In Consultation' ||
        a.status === 'In-Room' ||
        a.status === 'Scheduled' ||
        a.status === 'Booked'
    );
    const completedCount = completedAppointments.length;
    const criticalAlerts = notifications.filter(
      (n) => !n.read && n.priority === 'critical'
    );


    // Upcoming Schedule timeline derived from live appointments (excluding completed/cancelled)
    const dotPalette = [
      { dotColor: 'bg-emerald-600 ring-4 ring-emerald-100/90', badgeColor: 'bg-emerald-50 text-emerald-800 border-emerald-200/80' },
      { dotColor: 'bg-teal-600 ring-4 ring-teal-100/90', badgeColor: 'bg-teal-50 text-teal-800 border-teal-200/80' },
      { dotColor: 'bg-emerald-800 ring-4 ring-emerald-200/90', badgeColor: 'bg-emerald-100/80 text-emerald-950 border-emerald-300/80' },
      { dotColor: 'bg-emerald-500 ring-4 ring-emerald-100/90', badgeColor: 'bg-emerald-50 text-emerald-800 border-emerald-200/80' },
    ];
    const upcomingScheduleItems = activeAppointments
      .filter((apt) => !['Cancelled', 'NoShow', 'No-Show'].includes(apt.status))
      .slice(0, 4)
      .map((apt, idx) => {
        const palette = dotPalette[idx % dotPalette.length];
        return {
          time: format30MinSlot(apt),
          detail: `${apt.patientName || 'Patient'}${apt.chiefComplaints ? ` – ${apt.chiefComplaints}` : ''}`,
          dotColor: palette.dotColor,
          badge: apt.status || apt.type || 'Scheduled',
          badgeColor: palette.badgeColor,
          patientId: apt.patientId || apt.PatientId || apt.id,
          apt,
        };
      });

    return (
      <div className="space-y-6 pb-12">
        {/* 1. Hero Welcome Banner (With Professional Green Top Border Effect) */}
        <div className="bg-gradient-to-r from-[#F0FDF7] via-[#F5FAF7] to-[#E8F7EE] rounded-2xl p-6 sm:p-7 border border-emerald-200/80 border-t-4 border-t-emerald-600 shadow-[0_4px_20px_-2px_rgba(5,150,105,0.06),0_2px_8px_-1px_rgba(0,0,0,0.04)] relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-6">
          {/* Professional Green Top Border Accent Bar */}
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-400 z-20 pointer-events-none" />

          <div className="flex items-center gap-5 z-10">
            {/* Stethoscope Circular Badge */}
            <div className="w-14 h-14 rounded-2xl bg-emerald-100/80 border border-emerald-200/80 flex items-center justify-center text-emerald-700 shrink-0 shadow-inner">
              <Stethoscope className="w-7 h-7 text-emerald-700" />
            </div>

            <div>
              <h1 className="text-2xl sm:text-[28px] font-bold text-[#0F172A] tracking-tight">
                {greeting}, {activeDoctor?.name || 'Doctor'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1 font-normal">
                Your dedication makes a healthier tomorrow.
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/95 text-emerald-800 text-[11px] font-semibold border border-emerald-200/80 shadow-2xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                  <span>
                    {activeDoctor?.specialization || 'General Medicine'} Clinic • {activeDoctor?.opdCabin || activeDoctor?.roomNumber || 'OPD Suite 201'}
                  </span>
                </span>
                {/* <span className="text-[11px] text-slate-500 font-medium hidden sm:inline">
                  • {waitingOrInRoom.length} patients in OPD queue • {admittedPatients.length} admitted inpatients under care
                </span> */}
              </div>
            </div>
          </div>

          {/* Doctor Photograph on Right with Soft Fade and Green Wave Curve */}
          <div className="relative h-44 sm:h-48 w-80 sm:w-96 lg:w-[440px] shrink-0 hidden md:block overflow-hidden rounded-r-2xl -my-7 -mr-7">
            <img
              src="/assets/doctor-banner.jpg"
              alt={activeDoctor?.name || 'Doctor Profile'}
              className="w-full h-full object-cover object-[center_20%]"
            />
            {/* Soft left gradient fade */}
            <div className="absolute inset-y-0 left-0 w-28 bg-gradient-to-r from-[#E8F7EE] via-[#E8F7EE]/85 to-transparent pointer-events-none" />

            {/* Green wave overlay matching the green tabletop theme */}
            <svg
              className="absolute -bottom-1 -right-1 w-48 h-16 pointer-events-none"
              viewBox="0 0 200 70"
              fill="none"
            >
              <path
                d="M0 70 Q 70 25 200 15 L 200 70 Z"
                fill="#059669"
                opacity="0.85"
              />
              <path
                d="M40 70 Q 110 40 200 30 L 200 70 Z"
                fill="#047857"
                opacity="0.95"
              />
            </svg>
          </div>
        </div>

        {/* 2. Four Top Metric Cards (Professional Green Accent & Crisp Outer Border Effect) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {/* Card 1: Today's Appointments */}
          <div
            onClick={() => handleTabChange('schedule')}
            className="bg-gradient-to-b from-emerald-50/25 via-white to-white rounded-2xl p-5 border border-slate-200/90 border-t-[3.5px] border-t-emerald-600 shadow-[0_4px_20px_-2px_rgba(5,150,105,0.05),0_2px_8px_-1px_rgba(0,0,0,0.04)] hover:shadow-[0_8px_25px_-4px_rgba(5,150,105,0.09)] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group relative overflow-hidden"
          >
            <div className="absolute top-0 inset-x-0 h-0.5 rounded-t-2xl bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-400 opacity-90 pointer-events-none" />
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-100/90 flex items-center justify-center text-emerald-700 shrink-0 group-hover:scale-105 transition-transform shadow-2xs">
              <User className="w-5 h-5 text-emerald-700" />
            </div>
            <p className="text-xs font-semibold text-slate-700 mt-3.5">Today's Appointments</p>
            <h3 className="text-3xl font-bold text-slate-900 mt-1">
              <AnimatedCounter value={todayAppointments.length} />
            </h3>
            <div className="flex items-center gap-1 text-xs font-semibold text-emerald-700 mt-2">
              <Clock className="w-3.5 h-3.5 stroke-[2.2]" />
              <span>{waitingOrInRoom.length} in queue</span>
            </div>
          </div>

          {/* Card 2: Prescriptions Issued */}
          <div
            onClick={() => handleTabChange('prescriptions')}
            className="bg-gradient-to-b from-emerald-50/25 via-white to-white rounded-2xl p-5 border border-slate-200/90 border-t-[3.5px] border-t-emerald-600 shadow-[0_4px_20px_-2px_rgba(5,150,105,0.05),0_2px_8px_-1px_rgba(0,0,0,0.04)] hover:shadow-[0_8px_25px_-4px_rgba(5,150,105,0.09)] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group relative overflow-hidden"
          >
            <div className="absolute top-0 inset-x-0 h-0.5 bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-400 opacity-90 pointer-events-none" />
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-100/90 flex items-center justify-center text-emerald-700 shrink-0 group-hover:scale-105 transition-transform shadow-2xs">
              <Pill className="w-5 h-5 text-emerald-700" />
            </div>
            <p className="text-xs font-semibold text-slate-700 mt-3.5">Total Prescriptions</p>
            <h3 className="text-3xl font-bold text-slate-900 mt-1">
              <AnimatedCounter value={prescriptionsMeta?.summary?.Total ?? prescriptions.length} />
            </h3>
            <div className="flex items-center gap-1 text-xs font-semibold text-emerald-700 mt-2">
              <CheckCircle2 className="w-3.5 h-3.5 stroke-[2.2]" />
              <span>
                {prescriptionsMeta?.summary?.Active ?? prescriptions.filter((p) => String(p.status || '').toLowerCase() === 'active').length} active prescriptions
              </span>
            </div>
          </div>

          {/* Card 3: Completed Consultations */}
          <div
            onClick={() => handleTabChange('consultation')}
            className="bg-gradient-to-b from-emerald-50/25 via-white to-white rounded-2xl p-5 border border-slate-200/90 border-t-[3.5px] border-t-emerald-600 shadow-[0_4px_20px_-2px_rgba(5,150,105,0.05),0_2px_8px_-1px_rgba(0,0,0,0.04)] hover:shadow-[0_8px_25px_-4px_rgba(5,150,105,0.09)] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group relative overflow-hidden"
          >
            <div className="absolute top-0 inset-x-0 h-0.5 bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-400 opacity-90 pointer-events-none" />
            <div className="w-11 h-11 rounded-2xl bg-teal-50 border border-teal-100/90 flex items-center justify-center text-teal-700 shrink-0 group-hover:scale-105 transition-transform shadow-2xs">
              <FileText className="w-5 h-5 text-teal-700" />
            </div>
            <p className="text-xs font-semibold text-slate-700 mt-3.5">Completed Consultations</p>
            <h3 className="text-3xl font-bold text-slate-900 mt-1">
              <AnimatedCounter value={completedCount} />
            </h3>
            <div className="flex items-center gap-1 text-xs font-semibold text-emerald-700 mt-2">
              <Activity className="w-3.5 h-3.5 stroke-[2.2]" />
              <span>{activeAppointments.length} remaining · {criticalAlerts.length} critical alerts</span>
            </div>
          </div>

          {/* Card 4: Available Slots (Day-wise) */}
          <div
            onClick={() => handleTabChange('profile')}
            className="bg-gradient-to-b from-emerald-50/25 via-white to-white rounded-2xl p-5 border border-slate-200/90 border-t-[3.5px] border-t-emerald-600 shadow-[0_4px_20px_-2px_rgba(5,150,105,0.05),0_2px_8px_-1px_rgba(0,0,0,0.04)] hover:shadow-[0_8px_25px_-4px_rgba(5,150,105,0.09)] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group relative overflow-hidden"
          >
            <div className="absolute top-0 inset-x-0 h-0.5 bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-400 opacity-90 pointer-events-none" />
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-100/90 flex items-center justify-center text-emerald-700 shrink-0 group-hover:scale-105 transition-transform shadow-2xs">
              <Calendar className="w-5 h-5 text-emerald-700" />
            </div>
            <p className="text-xs font-semibold text-slate-700 mt-3.5">Available Slots</p>
            <h3 className="text-3xl font-bold text-slate-900 mt-1">
              <AnimatedCounter value={dayAvailableSlots.length} />
            </h3>
            <p className="text-xs text-slate-500 mt-2">
              <span className="font-semibold text-emerald-800">{selectedDayBadgeLabel}</span>{' '}
              {loadingSlots
                ? 'Loading slots...'
                : isSelectedPast
                  ? 'Past date'
                  : dayAvailableSlots.length === 0 && todaySlots.length === 0
                    ? 'No slots scheduled'
                    : dayShiftStart && dayShiftEnd
                      ? `${dayShiftStart} – ${dayShiftEnd}`
                      : `${dayAvailableSlots.length} open`}
            </p>
          </div>
        </div>

        {/* 3. Tier 1: Primary Clinical Operations (2 Cards: Appointments Table & Upcoming Schedule) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Card 1: Today's Appointments Table Card (7 cols) */}
          <div className="lg:col-span-7 flex flex-col">
            <div className="bg-white rounded-2xl border border-slate-200/90 border-t-[3.5px] border-t-emerald-600 shadow-[0_4px_20px_-2px_rgba(5,150,105,0.05),0_2px_8px_-1px_rgba(0,0,0,0.04)] hover:shadow-[0_8px_25px_-4px_rgba(5,150,105,0.09)] transition-all duration-200 relative z-10 p-5 sm:p-6 flex-1 flex flex-col justify-between">
              {/* Luminous Top Emerald Shimmer Accent */}
              <div className="absolute top-0 inset-x-0 h-0.5 bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-400 opacity-90 pointer-events-none" />

              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100/90 flex items-center justify-center text-emerald-700 shrink-0 shadow-2xs">
                      <Calendar className="w-5 h-5 text-emerald-700" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-slate-900 leading-tight whitespace-nowrap">
                        {dashboardDate.toDateString() === new Date().toDateString() ? "Today's Appointments" : "Doctor Appointments"}
                      </h2>
                      <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                        {dashboardDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })} • Live clinical consultations
                      </p>
                    </div>
                  </div>

                  {/* Date Navigation & Controls */}
                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                    {/* Calendar Pill Button */}
                    <div className="relative inline-flex items-center z-30">
                      <button
                        type="button"
                        data-datepicker-trigger="true"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsDatePickerOpen((prev) => !prev);
                        }}
                        className="inline-flex items-center gap-2 px-3.5 py-1.5 sm:px-4 sm:py-2 bg-white hover:bg-slate-50 border border-slate-200/90 hover:border-slate-300 rounded-full shadow-2xs text-xs font-semibold text-slate-800 transition-all cursor-pointer group select-none shrink-0"
                        title="Click to open calendar"
                      >
                        <Calendar className="w-4 h-4 text-slate-500 group-hover:text-emerald-700 transition-colors shrink-0" />
                        <span className="font-semibold text-slate-800 tracking-tight">
                          {formatDatePill(dashboardDate)}
                        </span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-200 shrink-0 ${isDatePickerOpen ? 'rotate-180 text-emerald-700' : ''
                            }`}
                        />
                      </button>

                      {/* Dropdown Calendar Popover */}
                      <DatePickerPopover
                        isOpen={isDatePickerOpen}
                        onClose={() => setIsDatePickerOpen(false)}
                        selectedDate={dashboardDate}
                        onSelectDate={(newDate) => {
                          setDashboardDate(newDate);
                          setIsDatePickerOpen(false);
                        }}
                        align="left"
                      />
                    </div>

                    {/* View All / Full Schedule Link */}
                    <button
                      type="button"
                      onClick={() => handleTabChange('schedule')}
                      className="ml-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 cursor-pointer transition-colors group shrink-0 whitespace-nowrap"
                    >
                      <span>Full Schedule</span>
                      <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </button>
                  </div>
                </div>

                {/* Filter Controls: Active (completed is invisible) | Completed */}
                <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-slate-100 flex-wrap">
                  <div className="flex items-center gap-1.5 bg-slate-100/90 p-1 rounded-xl border border-slate-200/80">
                    <button
                      type="button"
                      onClick={() => setAppointmentFilter('active')}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${appointmentFilter === 'active'
                        ? 'bg-white text-emerald-800 shadow-2xs'
                        : 'text-slate-500 hover:text-slate-800'
                        }`}
                    >
                      <span>Active</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-full ${appointmentFilter === 'active'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-600'
                          }`}
                      >
                        {activeAppointments.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setAppointmentFilter('completed')}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${appointmentFilter === 'completed'
                        ? 'bg-white text-emerald-800 shadow-2xs'
                        : 'text-slate-500 hover:text-slate-800'
                        }`}
                    >
                      <span>Completed</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-full ${appointmentFilter === 'completed'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-600'
                          }`}
                      >
                        {completedAppointments.length}
                      </span>
                    </button>
                  </div>

                  <span className="text-[11px] text-slate-400 font-medium hidden sm:inline">
                    {appointmentFilter === 'active'
                      ? 'Completed appointments are hidden'
                      : 'Showing attended & completed patients'}
                  </span>
                </div>

                {/* Table - Fixed UI with No Overlap, No Horizontal Scrollbar & Re-instated View Action */}
                <div className="overflow-x-auto mt-2.5 scrollbar-none">
                  <table className="w-full text-left border-collapse table-auto">
                    <thead>
                      <tr className="text-[11px] font-bold text-slate-500 bg-slate-50/70 border-b border-slate-200/80">
                        <th className="py-2.5 px-3 rounded-l-lg whitespace-nowrap">Time</th>
                        <th className="py-2.5 px-3">Patient</th>
                        <th className="py-2.5 px-3 hidden md:table-cell">Purpose</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-right rounded-r-lg whitespace-nowrap">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {loadingAppointments ? (
                        <tr>
                          <td colSpan="5" className="py-8 text-center text-xs text-slate-400">
                            <div className="flex items-center justify-center gap-2">
                              <RefreshCw className="w-4 h-4 animate-spin text-emerald-600" />
                              <span>Loading appointments...</span>
                            </div>
                          </td>
                        </tr>
                      ) : displayedAppointments.length === 0 ? (
                        <tr>
                          <td colSpan="5" className="py-8 text-center text-xs text-slate-400">
                            <div className="flex flex-col items-center justify-center gap-2">
                              <CheckCircle2 className="w-7 h-7 text-emerald-400" />
                              <p className="font-semibold text-slate-700">
                                {appointmentFilter === 'active' && completedAppointments.length > 0
                                  ? 'All appointments completed for this date!'
                                  : 'No appointments scheduled'}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                {appointmentFilter === 'active' && completedAppointments.length > 0
                                  ? `${completedAppointments.length} patient(s) attended and marked completed.`
                                  : 'Patient bookings for this date will appear here dynamically'}
                              </p>
                              {appointmentFilter === 'active' && completedAppointments.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setAppointmentFilter('completed')}
                                  className="mt-1 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/80 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
                                >
                                  <span>View Completed Patients ({completedAppointments.length})</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ) : (
                        displayedAppointments.slice(0, 10).map((apt, idx) => {
                          const isCompleted = isAppointmentCompleted(apt);
                          const isInProgress =
                            apt.status === 'In Consultation' ||
                            apt.status === 'In-Room' ||
                            apt.status === 'In Progress';
                          const isCancelledOrNoShow =
                            apt.status === 'Cancelled' || apt.status === 'NoShow';
                          const isWaiting =
                            apt.status === 'Waiting' ||
                            apt.status === 'Rescheduled';

                          return (
                            <tr
                              key={apt.id || idx}
                              onClick={() => setSelectedAppointment(apt)}
                              className={`transition-colors border-b cursor-pointer ${isCompleted
                                ? 'bg-slate-50/70 hover:bg-slate-100 border-slate-200/90 text-slate-600'
                                : 'bg-white hover:bg-emerald-50/50 border-slate-100/90 text-slate-800'
                                }`}
                            >
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <div className="flex items-center gap-1.5">
                                  {isCompleted && (
                                    <Check className="w-3.5 h-3.5 text-emerald-600/80 shrink-0" title="Completed slot" />
                                  )}
                                  <span className={`text-xs ${isCompleted ? 'font-medium text-slate-500' : 'font-bold text-slate-800'}`}>
                                    {format30MinSlot(apt)}
                                  </span>
                                </div>
                              </td>

                              <td className="py-2.5 px-3">
                                <span className={`block truncate max-w-[140px] sm:max-w-[180px] text-xs ${isCompleted ? 'font-medium text-slate-700' : 'font-extrabold text-slate-900'
                                  }`}>
                                  {apt.patientName}
                                </span>
                                <span className="text-[10px] text-slate-400 font-mono block truncate">
                                  {apt.uhid || '—'} • {[apt.age && `${apt.age}y`, apt.gender?.[0]].filter(Boolean).join('/') || '—'}
                                </span>
                              </td>

                              <td className="py-2.5 px-3 hidden md:table-cell text-slate-500 text-[11px] truncate max-w-[140px]">
                                {apt.chiefComplaints || apt.type || 'Consultation'}
                              </td>

                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${isCompleted
                                    ? 'bg-slate-100 text-slate-600 border-slate-200'
                                    : isCancelledOrNoShow
                                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                                      : isInProgress
                                        ? 'bg-teal-50 text-teal-800 border-teal-200'
                                        : isWaiting
                                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                                          : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    }`}
                                >
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${isCompleted
                                      ? 'bg-slate-400'
                                      : isCancelledOrNoShow
                                        ? 'bg-rose-500'
                                        : isInProgress
                                          ? 'bg-teal-600'
                                          : isWaiting
                                            ? 'bg-amber-500'
                                            : 'bg-emerald-600'
                                      }`}
                                  />
                                  <span>
                                    {isCompleted ? 'Completed' : isInProgress ? 'In Consultation' : apt.status || 'Scheduled'}
                                  </span>
                                </span>
                              </td>

                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                <div className="flex items-center justify-end gap-1.5">
                                  {/* Direct Consultation Action Button */}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleStartConsultation(apt);
                                    }}
                                    className="px-2.5 py-1 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-2xs transition-colors flex items-center gap-1 cursor-pointer"
                                    title="Start Consultation"
                                  >
                                    <Stethoscope className="w-3 h-3" />
                                    <span>Consult</span>
                                  </button>

                                  {/* Previous Checkup Files Action Button */}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setCheckupFilesAppointment(apt);
                                    }}
                                    className="px-2.5 py-1 rounded-lg text-xs font-semibold text-teal-800 bg-teal-50/80 hover:bg-teal-100 border border-teal-200/90 transition-colors flex items-center gap-1 cursor-pointer"
                                    title="View patient's uploaded previous checkup files"
                                  >
                                    <Paperclip className="w-3 h-3 text-teal-700" />
                                    <span>Files</span>
                                    {(apt.checkupFiles?.length || 0) > 0 && (
                                      <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-teal-700 text-white text-[10px] font-bold leading-tight">
                                        {apt.checkupFiles.length}
                                      </span>
                                    )}
                                  </button>

                                  {/* View Modal Action Button */}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedAppointment(apt);
                                    }}
                                    className="px-2 py-1 rounded-lg text-xs font-semibold text-slate-600 hover:text-emerald-800 hover:bg-slate-100 border border-slate-200 transition-colors flex items-center gap-1 cursor-pointer"
                                    title="View Details"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>View</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Upcoming Schedule Card (5 cols) */}
          <div className="lg:col-span-5 flex flex-col">
            <div className="bg-white rounded-2xl border border-slate-200/90 border-t-[3.5px] border-t-emerald-600 shadow-[0_4px_20px_-2px_rgba(5,150,105,0.05),0_2px_8px_-1px_rgba(0,0,0,0.04)] hover:shadow-[0_8px_25px_-4px_rgba(5,150,105,0.09)] transition-all duration-200 relative overflow-hidden p-5 sm:p-6 flex-1 flex flex-col justify-between">
              {/* Luminous Top Emerald Shimmer Accent */}
              <div className="absolute top-0 inset-x-0 h-0.5 bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-400 opacity-90 pointer-events-none" />

              <div>
                <div className="flex items-center justify-between pb-4 border-b border-slate-100 gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100/90 flex items-center justify-center text-emerald-700 shrink-0 shadow-2xs">
                      <Calendar className="w-5 h-5 text-emerald-700" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-slate-900 leading-tight whitespace-nowrap">Upcoming Schedule</h2>
                      <p className="text-[11px] text-slate-500 font-medium truncate">Next appointments & procedures</p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleTabChange('schedule')}
                    className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 cursor-pointer transition-colors group shrink-0 whitespace-nowrap"
                  >
                    <span>View All</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </button>
                </div>

                <div className="space-y-2.5 mt-3.5">
                  {upcomingScheduleItems.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400">
                      <CheckCircle2 className="w-6 h-6 text-emerald-400 mx-auto mb-1.5" />
                      <p className="font-semibold text-slate-600">No upcoming active appointments</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">All queued slots for the selected date are attended</p>
                    </div>
                  ) : (
                    upcomingScheduleItems.map((item, idx) => (
                      <div
                        key={item.apt?.id || idx}
                        onClick={() => {
                          if (item.apt) handleStartConsultation(item.apt);
                          else handleTabChange('schedule');
                        }}
                        className="flex items-center justify-between p-2.5 rounded-xl border border-transparent hover:border-emerald-200/70 hover:bg-emerald-50/30 transition-all duration-200 group cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${item.dotColor}`} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-800 whitespace-nowrap group-hover:text-emerald-950 transition-colors">
                                {item.time}
                              </span>
                              {item.badge && (
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${item.badgeColor} whitespace-nowrap shrink-0`}>
                                  {item.badge}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 truncate max-w-[260px] sm:max-w-xs mt-0.5">
                              {item.detail}
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-700 group-hover:translate-x-0.5 transition-all shrink-0 ml-2" />
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Emergency Cases & Acute Triage (Below Schedule & Appointments Section) */}
        {activeEmergencyCase && (
          <div className="bg-gradient-to-r from-rose-50/80 via-white to-red-50/50 rounded-2xl p-5 sm:p-6 border-2 border-rose-200/90 shadow-[0_4px_20px_-2px_rgba(225,29,72,0.06)] relative overflow-hidden">
            {/* Top red accent line */}
            <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-rose-600 via-red-500 to-rose-600" />

            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="flex items-start sm:items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-rose-500 to-red-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-rose-900/15">
                  <AlertOctagon className="w-6 h-6 animate-pulse" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-widest bg-rose-100 text-rose-800 px-2 py-0.5 rounded-full border border-rose-200">
                      EMERGENCY CASE • CODE STEMI
                    </span>
                    <span className="text-xs font-bold text-slate-500">
                      Casualty Bay 03 • Bed E-01
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${activeEmergencyCase.status === 'Attended'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-rose-600 text-white border-rose-700 animate-pulse'
                        }`}
                    >
                      {activeEmergencyCase.status === 'Attended' ? '✓ Attended' : 'Immediate Action Required'}
                    </span>
                  </div>

                  <h3 className="text-base sm:text-lg font-black text-slate-900 mt-1">
                    {activeEmergencyCase.patientName} ({activeEmergencyCase.age}y/{activeEmergencyCase.gender}, {activeEmergencyCase.bloodGroup}) – {activeEmergencyCase.condition}
                  </h3>

                  <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-slate-600 font-medium">
                    <span className="font-mono bg-white px-2 py-0.5 rounded border border-slate-200 text-slate-700 font-semibold">
                      BP: {activeEmergencyCase.vitals.bp}
                    </span>
                    <span className="font-mono bg-white px-2 py-0.5 rounded border border-slate-200 text-slate-700 font-semibold">
                      Pulse: {activeEmergencyCase.vitals.pulse}
                    </span>
                    <span className="font-mono bg-white px-2 py-0.5 rounded border border-slate-200 text-rose-700 font-semibold">
                      SpO2: {activeEmergencyCase.vitals.spo2}
                    </span>
                    <span className="text-emerald-700 font-bold">
                      ⏱ {activeEmergencyCase.doorToBalloonPace}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-center shrink-0">
                {activeEmergencyCase.status !== 'Attended' ? (
                  <button
                    type="button"
                    onClick={attendEmergencyCase}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 text-white text-xs font-black shadow-md shadow-rose-900/15 flex items-center gap-2 cursor-pointer transition-transform hover:scale-102"
                  >
                    <Stethoscope className="w-4 h-4" />
                    <span>Attend Case Now</span>
                  </button>
                ) : (
                  <span className="px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Case Attended • In OT</span>
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => handleTabChange('emergency')}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/90 text-xs font-bold shadow-2xs flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <span>View Emergency Dossier</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 4. Tier 2: Workstation Intelligence (3 Symmetrical Cards: Patient Overview, Inpatients Watch, Quick Actions) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
          {/* Card 3: Patient Overview Card */}
          <div className="bg-white rounded-2xl border border-slate-200/90 border-t-[3.5px] border-t-emerald-600 shadow-[0_4px_20px_-2px_rgba(5,150,105,0.05),0_2px_8px_-1px_rgba(0,0,0,0.04)] hover:shadow-[0_8px_25px_-4px_rgba(5,150,105,0.09)] transition-all duration-200 relative overflow-hidden p-5 sm:p-6 flex flex-col justify-between">
            {/* Luminous Top Emerald Shimmer Accent */}
            <div className="absolute top-0 inset-x-0 h-0.5 bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-400 opacity-90 pointer-events-none" />

            <div>
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100/90 flex items-center justify-center text-emerald-700 shrink-0 shadow-2xs">
                    <Users className="w-5 h-5 text-emerald-700" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-slate-900 leading-tight whitespace-nowrap">Patient Overview</h2>
                    <p className="text-[11px] text-slate-500 font-medium truncate">Monthly volume & recovery</p>
                  </div>
                </div>
                <button
                  onClick={() => handleTabChange('ipd')}
                  className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 cursor-pointer transition-colors group shrink-0 whitespace-nowrap"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 mt-4">
                {/* 1. New Patients */}
                <div className="bg-slate-50/70 rounded-xl p-3 border border-slate-200/80 hover:border-emerald-200 hover:bg-emerald-50/20 transition-all flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-700 shrink-0 shadow-2xs">
                    <Calendar className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-slate-500 truncate">New Patients</p>
                    <h4 className="text-base font-bold text-slate-900 leading-tight">12</h4>
                    <p className="text-[10px] font-semibold text-emerald-700 flex items-center gap-0.5 mt-0.5">
                      <ArrowUp className="w-3 h-3 stroke-[2.5]" />
                      <span>8%</span>
                    </p>
                  </div>
                </div>

                {/* 2. Follow Ups */}
                <div className="bg-slate-50/70 rounded-xl p-3 border border-slate-200/80 hover:border-teal-200 hover:bg-teal-50/20 transition-all flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-100 flex items-center justify-center text-teal-700 shrink-0 shadow-2xs">
                    <User className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-slate-500 truncate">Follow Ups</p>
                    <h4 className="text-base font-bold text-slate-900 leading-tight">28</h4>
                    <p className="text-[10px] font-semibold text-emerald-700 flex items-center gap-0.5 mt-0.5">
                      <ArrowUp className="w-3 h-3 stroke-[2.5]" />
                      <span>14%</span>
                    </p>
                  </div>
                </div>

                {/* 3. Total Patients */}
                <div className="bg-slate-50/70 rounded-xl p-3 border border-slate-200/80 hover:border-emerald-200 hover:bg-emerald-50/20 transition-all flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-100/80 border border-emerald-200 flex items-center justify-center text-emerald-800 shrink-0 shadow-2xs">
                    <Users className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-slate-500 truncate">Total Patients</p>
                    <h4 className="text-base font-bold text-slate-900 leading-tight">
                      {clinicalStats.monthlyConsultations || 128}
                    </h4>
                    <p className="text-[10px] font-semibold text-emerald-700 flex items-center gap-0.5 mt-0.5">
                      <ArrowUp className="w-3 h-3 stroke-[2.5]" />
                      <span>12%</span>
                    </p>
                  </div>
                </div>

                {/* 4. Recovered */}
                <div className="bg-slate-50/70 rounded-xl p-3 border border-slate-200/80 hover:border-emerald-200 hover:bg-emerald-50/20 transition-all flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-700 shrink-0 shadow-2xs">
                    <Heart className="w-4.5 h-4.5 fill-current" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-slate-500 truncate">Recovered</p>
                    <h4 className="text-base font-bold text-slate-900 leading-tight">96</h4>
                    <p className="text-[10px] font-semibold text-emerald-700 flex items-center gap-0.5 mt-0.5">
                      <ArrowUp className="w-3 h-3 stroke-[2.5]" />
                      <span>6%</span>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Card 4: Admitted Inpatient Bedside Telemetry Watch */}
          <div className="bg-white rounded-2xl border border-slate-200/90 border-t-[3.5px] border-t-emerald-600 shadow-[0_4px_20px_-2px_rgba(5,150,105,0.05),0_2px_8px_-1px_rgba(0,0,0,0.04)] hover:shadow-[0_8px_25px_-4px_rgba(5,150,105,0.09)] transition-all duration-200 relative overflow-hidden p-5 sm:p-6 flex flex-col justify-between">
            {/* Luminous Top Emerald Shimmer Accent */}
            <div className="absolute top-0 inset-x-0 h-0.5 bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-400 opacity-90 pointer-events-none" />

            <div>
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600 shrink-0 shadow-2xs">
                    <HeartPulse className="w-5 h-5 text-rose-600" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-slate-900 leading-tight whitespace-nowrap">Inpatients Watch</h3>
                    <p className="text-[11px] text-slate-500 font-medium truncate">Bedside telemetry vitals</p>
                  </div>
                </div>
                <button
                  onClick={() => handleTabChange('ipd')}
                  className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer transition-colors shrink-0 whitespace-nowrap flex items-center gap-1 group"
                >
                  <span>All Beds</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </button>
              </div>

              <div className="space-y-2.5 mt-4">
                {admittedPatients.slice(0, 2).map((p) => (
                  <div
                    key={p.id}
                    onClick={() => handleTabChange('ipd')}
                    className="p-3 bg-slate-50/70 hover:bg-emerald-50/30 rounded-xl border border-slate-200/80 hover:border-emerald-200 transition-colors cursor-pointer text-xs flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px] font-bold bg-white px-1.5 py-0.5 rounded border border-slate-200 shrink-0">
                          {p.bedNumber}
                        </span>
                        <strong className="text-slate-800 truncate">{p.patientName}</strong>
                      </div>
                      <p className="text-[10px] text-slate-400 truncate max-w-[150px] sm:max-w-[180px] mt-0.5">
                        {p.diagnosis}
                      </p>
                    </div>

                    <div className="text-right font-mono text-[11px] shrink-0">
                      <span className="text-emerald-700 font-bold block whitespace-nowrap">{p.vitals.spo2} SpO2</span>
                      <span className="text-slate-400 text-[10px] whitespace-nowrap">{p.vitals.bp}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Card 5: Quick Actions Card */}
          <div className="bg-white rounded-2xl border border-slate-200/90 border-t-[3.5px] border-t-emerald-600 shadow-[0_4px_20px_-2px_rgba(5,150,105,0.05),0_2px_8px_-1px_rgba(0,0,0,0.04)] hover:shadow-[0_8px_25px_-4px_rgba(5,150,105,0.09)] transition-all duration-200 relative overflow-hidden p-5 sm:p-6 flex flex-col justify-between">
            {/* Luminous Top Emerald Shimmer Accent */}
            <div className="absolute top-0 inset-x-0 h-0.5 bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-400 opacity-90 pointer-events-none" />

            <div>
              <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100/90 flex items-center justify-center text-emerald-700 shrink-0 shadow-2xs">
                  <Zap className="w-5 h-5 text-emerald-700" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 leading-tight whitespace-nowrap">Quick Actions</h2>
                  <p className="text-[11px] text-slate-500 font-medium truncate">Fast clinical shortcuts</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 mt-4">
                {/* 1. Add Patient */}
                <button
                  onClick={() => setIsAddPatientOpen(true)}
                  className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200/80 hover:border-emerald-300 hover:bg-emerald-50/40 transition-all text-left cursor-pointer group shadow-2xs"
                >
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-100/90 flex items-center justify-center text-emerald-700 shrink-0 group-hover:scale-105 transition-transform">
                    <UserPlus className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-semibold text-slate-800 truncate">Add Patient</span>
                </button>

                {/* 2. View Reports */}
                <button
                  onClick={() => handleTabChange('reports')}
                  className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200/80 hover:border-teal-300 hover:bg-teal-50/40 transition-all text-left cursor-pointer group shadow-2xs"
                >
                  <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-100/90 flex items-center justify-center text-teal-700 shrink-0 group-hover:scale-105 transition-transform">
                    <FileText className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-semibold text-slate-800 truncate">View Reports</span>
                </button>

                {/* 3. Manage Appointments */}
                <button
                  onClick={() => handleTabChange('schedule')}
                  className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200/80 hover:border-emerald-300 hover:bg-emerald-50/40 transition-all text-left cursor-pointer group shadow-2xs"
                >
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-100/90 flex items-center justify-center text-emerald-700 shrink-0 group-hover:scale-105 transition-transform">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-semibold text-slate-800 truncate">Appointments</span>
                </button>

                {/* 4. Update Profile */}
                <button
                  onClick={() => handleTabChange('profile')}
                  className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200/80 hover:border-teal-300 hover:bg-teal-50/40 transition-all text-left cursor-pointer group shadow-2xs"
                >
                  <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-100/90 flex items-center justify-center text-teal-700 shrink-0 group-hover:scale-105 transition-transform">
                    <Settings className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-semibold text-slate-800 truncate">My Profile</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Modal: View Appointment Details */}
        {selectedAppointment && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200/90 border-t-4 border-t-emerald-600 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-700 flex items-center justify-center">
                    <User className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      {selectedAppointment.patientName}
                    </h3>
                    <p className="text-xs text-slate-400 font-mono">
                      UHID: {selectedAppointment.uhid}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedAppointment(null)}
                  className="p-1 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="py-4 space-y-3.5 text-xs">
                <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-200/70">
                  <div>
                    <span className="text-slate-400 block text-[11px]">Appointment Slot</span>
                    <strong className="text-slate-800 text-sm font-semibold">
                      {format30MinSlot(selectedAppointment)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Status</span>
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold mt-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200">
                      {selectedAppointment.status || 'Confirmed'}
                    </span>
                  </div>
                </div>

                <div>
                  <span className="text-slate-400 block text-[11px]">Chief Complaint</span>
                  <p className="text-slate-700 italic mt-0.5 leading-relaxed">
                    "{selectedAppointment.chiefComplaints || 'Routine outpatient follow-up consultation.'}"
                  </p>
                </div>

                {selectedAppointment.vitals && (
                  <div>
                    <span className="text-slate-400 block text-[11px] mb-1.5">Triage Vital Signs</span>
                    <div className="grid grid-cols-4 gap-2 text-center font-mono">
                      <div className="p-2 bg-slate-50 rounded-xl border border-slate-200/80">
                        <span className="text-[10px] text-slate-400 block font-sans">BP</span>
                        <strong className="text-slate-800">{selectedAppointment.vitals.bp}</strong>
                      </div>
                      <div className="p-2 bg-slate-50 rounded-xl border border-slate-200/80">
                        <span className="text-[10px] text-slate-400 block font-sans">Pulse</span>
                        <strong className="text-slate-800">{selectedAppointment.vitals.pulse}</strong>
                      </div>
                      <div className="p-2 bg-slate-50 rounded-xl border border-slate-200/80">
                        <span className="text-[10px] text-slate-400 block font-sans">SpO2</span>
                        <strong className="text-emerald-700">{selectedAppointment.vitals.spo2}</strong>
                      </div>
                      <div className="p-2 bg-slate-50 rounded-xl border border-slate-200/80">
                        <span className="text-[10px] text-slate-400 block font-sans">Temp</span>
                        <strong className="text-slate-800">{selectedAppointment.vitals.temp}</strong>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  {selectedAppointment.status === 'In Consultation' ? (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          if (updateAppointmentStatus) {
                            await updateAppointmentStatus(selectedAppointment.id, 'Completed');
                          }
                          setSelectedAppointment((prev) => ({ ...prev, status: 'Completed' }));
                        } catch {
                          // Error toast already displayed by store
                        }
                      }}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Complete Consult</span>
                    </button>
                  ) : ['Scheduled', 'Booked', 'Rescheduled', 'Confirmed', 'Waiting'].includes(
                    selectedAppointment.status
                  ) ? (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          if (updateAppointmentStatus) {
                            await updateAppointmentStatus(selectedAppointment.id, 'In Consultation');
                          }
                          setSelectedAppointment((prev) => ({ ...prev, status: 'In Consultation' }));
                        } catch {
                          // Error toast already displayed by store
                        }
                      }}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <Stethoscope className="w-3.5 h-3.5 text-teal-700" />
                      <span>Start Consult</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{selectedAppointment.status}</span>
                    </span>
                  )}
                  {!['Completed', 'Cancelled', 'NoShow'].includes(selectedAppointment.status) && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          if (updateAppointmentStatus) {
                            await updateAppointmentStatus(selectedAppointment.id, 'Cancelled');
                            const docId = activeDoctor?.DoctorId || activeDoctor?.doctorId || activeDoctor?.id;
                            if (docId && fetchTodaySlots) {
                              fetchTodaySlots(docId, selectedDateIso).catch(() => { });
                            }
                          }
                          setSelectedAppointment((prev) => ({ ...prev, status: 'Cancelled' }));
                        } catch {
                          // Error toast already displayed by store
                        }
                      }}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const target = selectedAppointment;
                      setSelectedAppointment(null);
                      setCheckupFilesAppointment(target);
                    }}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <Paperclip className="w-3.5 h-3.5 text-teal-700" />
                    <span>Checkup Files</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedAppointment(null)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartConsultation(selectedAppointment)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 shadow-sm transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <Stethoscope className="w-3.5 h-3.5 text-emerald-200" />
                    <span>Launch Consultation</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Patient Previous Checkup Files */}
        {checkupFilesAppointment && (
          <CheckupFilesModal
            appointment={checkupFilesAppointment}
            onClose={() => setCheckupFilesAppointment(null)}
            onStartConsultation={handleStartConsultation}
          />
        )}

        {/* Modal: Add Patient */}
        {isAddPatientOpen && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200/90 border-t-4 border-t-emerald-600 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-700 flex items-center justify-center">
                    <UserPlus className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">Add Patient to OPD Queue</h3>
                </div>
                <button
                  onClick={() => setIsAddPatientOpen(false)}
                  className="p-1 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreatePatient} className="py-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Patient Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={newPatientName}
                    onChange={(e) => setNewPatientName(e.target.value)}
                    placeholder="e.g. Anand Mahindra"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Visit Purpose
                  </label>
                  <select
                    value={newPatientPurpose}
                    onChange={(e) => setNewPatientPurpose(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  >
                    <option value="General Consultation">General Consultation</option>
                    <option value="Regular Checkup">Regular Checkup</option>
                    <option value="Post-PTCA Follow-up">Post-PTCA Follow-up</option>
                    <option value="Review Reports">Review Reports</option>
                    <option value="Prescription Renewal">Prescription Renewal</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Preferred Time Slot
                  </label>
                  <input
                    type="text"
                    value={newPatientTime}
                    onChange={(e) => setNewPatientTime(e.target.value)}
                    placeholder="e.g. 04:30 PM"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsAddPatientOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 shadow-sm transition-colors cursor-pointer"
                  >
                    Add to Queue
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <DoctorLayout>
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
        >
          <DoctorErrorBoundary
            key={activeTab}
            onNavigateDashboard={() => handleTabChange('dashboard')}
          >
            {activeTab === 'dashboard' && renderDashboardOverview()}
            {(activeTab === 'schedule' || activeTab === 'appointments') && <SchedulePage />}
            {(activeTab === 'emergency' || activeTab === 'emergency-cases') && <EmergencyCasesPage />}
            {activeTab === 'consultation' && <ConsultationPage />}
            {activeTab === 'prescriptions' && <PrescriptionsPage />}
            {(activeTab === 'ipd' || activeTab === 'patients') && <AdmittedPatientsPage />}
            {(activeTab === 'emr' || activeTab === 'medical-records') && <MedicalRecordsPage />}
            {(activeTab === 'reports' || activeTab === 'analytics' || activeTab === 'reports-analytics') && <ReportsPage />}
            {(activeTab === 'profile' || activeTab === 'settings') && <ProfilePage />}
          </DoctorErrorBoundary>
        </motion.div>
      </AnimatePresence>
    </DoctorLayout>
  );
};

export default DoctorDashboard;
