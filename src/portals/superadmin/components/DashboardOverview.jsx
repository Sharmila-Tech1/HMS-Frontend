import React, { useMemo, useState } from 'react';
import {
  Users,
  Stethoscope,
  BedDouble,
  CalendarCheck,
  Activity,
  HeartPulse,
  UserPlus,
  ShieldCheck,
  ChevronRight,
  TrendingUp,
  AlertTriangle,
  AlertCircle,
  Building2,
  Clock,
  Sparkles,
  Pill,
  CalendarPlus
} from 'lucide-react';
import { SuperAdminBookAppointmentModal } from './SuperAdminBookAppointmentModal.jsx';
import { useHMS, sortPatientsLatestFirst, sortDoctorsLatestFirst } from '../context/HMSContext.jsx';
import { formatPersonName } from '../../../utils/format.jsx';
import { DoctorAvatar } from '../../../components/doctors/DoctorAvatar.jsx';
import {
  DASHBOARD_BANNER_PRIMARY_BTN_CLASS,
  DASHBOARD_BANNER_SECONDARY_BTN_CLASS,
  DASHBOARD_BANNER_SECONDARY_ICON_CLASS,
  DASHBOARD_KPI_CARD_CLASS,
  DASHBOARD_KPI_ICON_CLASS,
  DASHBOARD_LINK_BTN_CLASS,
  REGISTRATION_COMPACT_PRIMARY_BTN_CLASS,
} from '../utils/buttonStyles.js';

// Suppresses interaction on temporarily disabled Bed & Ward Occupancy controls until the next phase
const blockDisabledClick = (e) => {
  e.preventDefault();
  e.stopPropagation();
};

export const DashboardOverview = () => {
  const {
    patients,
    allPatients,
    patientPaginationMeta,
    doctors,
    doctorPaginationMeta,
    wardBeds,
    appointments,
    auditLogs,
    setIsPatientModalOpen,
    setIsDoctorModalOpen,
    setIsPharmacistModalOpen,
    setSelectedPatientForDetail,
    setSelectedDoctorForDetail,
    setActiveModule,
    formatINR
  } = useHMS();
  const [isBookModalOpen, setIsBookModalOpen] = useState(false); // shared Book Appointment popup

  // Metrics
  const totalPatients = patientPaginationMeta?.total || (allPatients && allPatients.length) || patients.length;
  const admittedPatients = ((allPatients && allPatients.length > 0) ? allPatients : patients).filter((p) => p.status === 'Admitted' || p.status === 'Critical').length;
  const activeOpdPatients = ((allPatients && allPatients.length > 0) ? allPatients : patients).filter((p) => p.status === 'Active OPD').length;

  // Latest 5 patient registrations (newest at the top based on PatientId)
  const recentPatients = useMemo(() => {
    const list = (allPatients && allPatients.length > 0) ? allPatients : patients;
    return sortPatientsLatestFirst(list).slice(0, 5);
  }, [allPatients, patients]);

  // Latest 4 attending specialists (newest at the top)
  const recentDoctors = useMemo(() => {
    return sortDoctorsLatestFirst(doctors).slice(0, 4);
  }, [doctors]);

  const totalDoctors = doctorPaginationMeta?.total || doctors.length;
  const doctorsOnDuty = doctors.filter((d) => d.status === 'On Duty' || d.status === 'Available').length;

  const totalBeds = wardBeds.length;
  const occupiedBeds = wardBeds.filter((b) => b.status === 'Occupied').length;
  const bedOccupancyRate = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

  const icuBeds = wardBeds.filter((b) => b.ward === 'ICU');
  const icuOccupied = icuBeds.filter((b) => b.status === 'Occupied').length;

  const erBeds = wardBeds.filter((b) => b.ward === 'Emergency');
  const erOccupied = erBeds.filter((b) => b.status === 'Occupied').length;

  // Active / Scheduled Appointments count (excludes Cancelled, Completed, and No-Show)
  const scheduledAppointments = useMemo(() => {
    return appointments.filter((a) => {
      const status = String(a.status || a.Status || '').trim().toLowerCase();
      if (!status) return true;
      if (['cancelled', 'canceled', 'completed', 'no-show', 'noshow'].includes(status)) {
        return false;
      }
      return true;
    });
  }, [appointments]);

  const completedAppointments = useMemo(() => {
    return appointments.filter((a) => {
      const status = String(a.status || a.Status || '').trim().toLowerCase();
      return status === 'completed';
    });
  }, [appointments]);

  return (
    <div className="space-y-6">
      {/* Top Banner / Welcome with Quick Scenario Actions */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-teal-950 p-3.5 sm:p-4 text-white shadow-md">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-teal-500/20 text-teal-300 border border-teal-500/30 shrink-0">
                <ShieldCheck className="w-3 h-3 text-teal-300" />
                Lunar Hospitals · Super Admin Console
              </span>
              <span className="text-xs text-slate-400">· Central Campus (India)</span>
            </div>
            <h1 className="text-base sm:text-lg md:text-xl font-bold tracking-tight text-white leading-snug break-words">
              Lunar Hospitals Operations & Clinical Governance
            </h1>
            <p className="text-xs text-slate-300 max-w-2xl leading-snug">
              Centralized patient registration, physician rostering, ward allocation, role-based access control (RBAC), and department-level access mapping.
            </p>
          </div>

          {/* Direct CTA shortcuts: 4 buttons in one line at top, Book Appointment at bottom right */}
          <div className="flex flex-col items-stretch sm:items-end gap-2 shrink-0">
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                onClick={() => setIsPatientModalOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-900 bg-teal-400 hover:bg-teal-300 rounded-lg transition-all shadow-sm active:scale-98 shrink-0 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5 text-slate-900" />
                <span>Register Patient</span>
              </button>
              <button
                onClick={() => setIsDoctorModalOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-slate-800/90 hover:bg-slate-700 border border-slate-700 rounded-lg transition-all shadow-sm active:scale-98 shrink-0 cursor-pointer"
              >
                <Stethoscope className="w-3.5 h-3.5 text-teal-400" />
                <span>Register Doctor</span>
              </button>
              <button
                onClick={() => setIsPharmacistModalOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-slate-800/90 hover:bg-slate-700 border border-slate-700 rounded-lg transition-all shadow-sm active:scale-98 shrink-0 cursor-pointer"
              >
                <Pill className="w-3.5 h-3.5 text-teal-400" />
                <span>Register Pharmacist</span>
              </button>
              <button
                onClick={() => setActiveModule('users')}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-bold text-teal-300 bg-slate-800/90 hover:bg-slate-700 border border-teal-500/30 rounded-lg transition-all shadow-sm active:scale-98 shrink-0 cursor-pointer"
              >
                <Users className="w-3.5 h-3.5 text-teal-400" />
                <span>Manage Users</span>
              </button>
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => setIsBookModalOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-slate-800/90 hover:bg-slate-700 border border-slate-700 rounded-lg transition-all shadow-sm active:scale-98 shrink-0 cursor-pointer"
              >
                <CalendarPlus className="w-3.5 h-3.5 text-teal-400" />
                <span>Book Appointment</span>
              </button>
            </div>
          </div>
        </div>

        <div className="absolute right-0 top-0 -mt-12 -mr-12 w-64 h-64 rounded-full bg-teal-500/10 blur-3xl pointer-events-none"></div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Card 1: Patients */}
        <div
          onClick={() => setActiveModule('patients')}
          className={DASHBOARD_KPI_CARD_CLASS}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500">Total Registered Patients</span>
            <div className={DASHBOARD_KPI_ICON_CLASS}>
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
              {totalPatients}
            </span>
            <span className="text-xs text-slate-500">active records</span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>{admittedPatients} Admitted</span>
            <span>·</span>
            <span>{activeOpdPatients} OPD Outpatients</span>
          </div>
        </div>

        {/* Card 2: Doctors */}
        <div
          onClick={() => setActiveModule('doctors')}
          className={DASHBOARD_KPI_CARD_CLASS}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500">Attending Physicians</span>
            <div className={DASHBOARD_KPI_ICON_CLASS}>
              <Stethoscope className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
              {doctorsOnDuty}
            </span>
            <span className="text-xs text-slate-500">/ {totalDoctors} on roster</span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span className="text-emerald-700 font-medium">● Available & On Duty</span>
            <span>{totalDoctors - doctorsOnDuty} Surgery/Leave</span>
          </div>
        </div>

        {/* Card 3: Bed Occupancy (temporarily non-interactive until next phase) */}
        <div
          aria-disabled="true"
          onClick={blockDisabledClick}
          className="p-4 bg-white/80 rounded-xl border border-slate-200 shadow-2xs transition-all opacity-75 cursor-not-allowed"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500">Ward Bed Occupancy</span>
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center transition-colors">
              <BedDouble className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
              {bedOccupancyRate}%
            </span>
            <span className="text-xs text-slate-500">
              ({occupiedBeds}/{totalBeds} beds)
            </span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>ICU: {icuOccupied}/{icuBeds.length}</span>
            <span>·</span>
            <span>ER: {erOccupied}/{erBeds.length}</span>
          </div>
        </div>

        {/* Card 4: Appointments Today */}
        <div
          onClick={() => setActiveModule('appointments')}
          className={DASHBOARD_KPI_CARD_CLASS}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500">OPD Appointments</span>
            <div className={DASHBOARD_KPI_ICON_CLASS}>
              <CalendarCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
              {scheduledAppointments.length}
            </span>
            <span className="text-xs text-slate-500">active / scheduled</span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span className="text-teal-700 font-medium">{completedAppointments.length} Completed</span>
            <span>{appointments.length} Total Today</span>
          </div>
        </div>
      </div>

      {/* Main Grid: Live Bed Monitor + Recent Registrations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Recent Patient Intake Panel */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="p-3.5 sm:p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <Users className="w-4 h-4 text-teal-700 shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider truncate">
                    Recent Patient Admissions & Registrations
                  </h3>
                  <p className="text-[11px] text-slate-500 line-clamp-1 sm:line-clamp-none">
                    Latest registrations shown first. Accompanying relatives, optional blood groups, and assigned physicians
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('patients')}
                className={DASHBOARD_LINK_BTN_CLASS}
              >
                <span>View All ({totalPatients})</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="overflow-x-auto min-w-0">
              <table className="w-full min-w-[700px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                    <th className="py-2.5 px-4">MRN</th>
                    <th className="py-2.5 px-4">Patient</th>
                    <th className="py-2.5 px-3">Attendant / Relative</th>
                    <th className="py-2.5 px-3">Blood Group</th>
                    <th className="py-2.5 px-3">Department / Doctor</th>
                    <th className="py-2.5 px-3">Admission</th>
                    <th className="py-2.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {patients.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        <AlertCircle className="w-6 h-6 text-slate-300 mx-auto mb-1.5" />
                        <p className="text-xs font-semibold text-slate-700">No patient registrations found</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">Live records from GET /api/v1/superadmin/patients will appear here</p>
                        <button
                          type="button"
                          onClick={() => setIsPatientModalOpen(true)}
                          className={`mt-2.5 ${REGISTRATION_COMPACT_PRIMARY_BTN_CLASS}`}
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Register Patient</span>
                        </button>
                      </td>
                    </tr>
                  ) : (
                    recentPatients.map((p) => (
                      <tr
                        key={p.id}
                        onClick={() => setSelectedPatientForDetail(p)}
                        className="hover:bg-slate-50/80 cursor-pointer transition-colors"
                      >
                        {/* MRN Column */}
                        <td className="py-3 px-4">
                          <span className="font-mono text-xs font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200 whitespace-nowrap">
                            {p.mrn}
                          </span>
                        </td>

                        {/* Patient Details Column */}
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">{p.name}</div>
                          <div className="text-[11px] text-slate-500 font-mono flex items-center gap-1.5 mt-0.5">
                            <span>{p.gender}</span>
                            <span>·</span>
                            <span>{p.age}y</span>
                          </div>
                        </td>

                        {/* Attendant / Relative Column */}
                        <td className="py-3 px-3">
                          <div className="font-medium text-slate-800">
                            {p.relative?.name ? formatPersonName(p.relative.name) : 'Attendant'}
                          </div>
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            {p.relative?.relationship || 'Attendant'} · <span className="font-mono">{p.relative?.phone}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          {p.bloodGroup ? (
                            <span className="font-mono font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 text-xs">
                              {p.bloodGroup}
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-400 italic">
                              Optional (Not Set)
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <div className="text-slate-800 font-medium truncate max-w-[140px]">
                            {p.assignedDoctorName || 'Duty Physician'}
                          </div>
                          <div className="text-[10px] text-slate-500 truncate max-w-[140px]">
                            {p.department}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full inline-block text-center whitespace-nowrap ${p.status === 'Critical'
                                ? 'bg-rose-100 text-rose-800'
                                : p.status === 'Admitted'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-teal-100 text-teal-800'
                              }`}
                          >
                            {p.status}
                          </span>
                          {p.wardBed && (
                            <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                              {p.wardBed}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <span className="text-xs font-semibold text-teal-700 hover:text-teal-900 transition-colors duration-150">
                            View Dossier
                          </span>
                        </td>
                      </tr>
                    )))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Doctors On Duty Roster Snippet */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="p-3.5 sm:p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <Stethoscope className="w-4 h-4 text-sky-700 shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider truncate">
                    Lunar Hospitals Attending Specialists
                  </h3>
                  <p className="text-[11px] text-slate-500 line-clamp-1 sm:line-clamp-none">
                    Faculty qualifications, Indian medical council licenses, and OPD consultation fees (₹)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('doctors')}
                className={DASHBOARD_LINK_BTN_CLASS}
              >
                <span>View Full Roster ({totalDoctors})</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-4">
              {doctors.length === 0 ? (
                <div className="py-8 text-center text-slate-500">
                  <Stethoscope className="w-6 h-6 text-slate-300 mx-auto mb-1.5" />
                  <p className="text-xs font-semibold text-slate-700">No doctor profiles found</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Live records from GET /api/v1/doctor-profiles will appear here</p>
                  <button
                    type="button"
                    onClick={() => setIsDoctorModalOpen(true)}
                    className={`mt-2.5 ${REGISTRATION_COMPACT_PRIMARY_BTN_CLASS}`}
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Register Doctor</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {recentDoctors.map((doc) => (
                    <div
                      key={doc.id}
                      onClick={() => setSelectedDoctorForDetail(doc)}
                      className="p-3 rounded-xl border border-slate-200 hover:border-teal-300 hover:bg-slate-50/60 transition-all cursor-pointer flex items-start gap-3"
                    >
                      <DoctorAvatar
                        doctor={doc}
                        alt={doc.name}
                        className="w-9 h-9 rounded-lg bg-teal-50 text-teal-800 text-xs border border-teal-200"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-slate-900 truncate">{doc.name}</h4>
                          <span className="text-[10px] font-mono font-bold text-teal-800 bg-teal-50 px-1.5 py-0.2 rounded">
                            {formatINR(doc.consultationFee)}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600 truncate">{doc.specialty}</div>
                        <div className="text-[10px] text-slate-500 mt-1 flex items-center gap-2">
                          <span className="font-semibold">{doc.experience} yrs exp</span>
                          <span>·</span>
                          <span className="truncate">{doc.licenseNumber}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5 font-mono truncate">
                          {doc.phone} · {doc.roomNumber}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Live Ward Bed Matrix */}
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-4 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <BedDouble className="w-4 h-4 text-teal-700" />
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Live Ward Status
                </h3>
              </div>
              <button
                type="button"
                disabled
                aria-disabled="true"
                onClick={blockDisabledClick}
                className="text-[11px] text-slate-400 font-semibold cursor-not-allowed opacity-75"
              >
                Manage Beds
              </button>
            </div>

            <div className="space-y-2.5">
              {['ICU', 'Emergency', 'General Ward A', 'Pediatrics'].map((wardName) => {
                const beds = wardBeds.filter((b) => b.ward === wardName);
                const occupied = beds.filter((b) => b.status === 'Occupied').length;
                const pct = beds.length > 0 ? Math.round((occupied / beds.length) * 100) : 0;

                return (
                  <div key={wardName} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 text-xs">
                    <div className="flex justify-between items-center mb-1">
                      <span className="font-semibold text-slate-800">{wardName}</span>
                      <span className="font-mono text-slate-600 font-medium">
                        {occupied} / {beds.length} beds ({pct}%)
                      </span>
                    </div>
                    <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${pct >= 80 ? 'bg-rose-500' : pct >= 50 ? 'bg-amber-500' : 'bg-teal-500'
                          }`}
                        style={{ width: `${pct}%` }}
                      ></div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-100">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Available
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-500"></span> Occupied
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500"></span> Cleaning
              </span>
            </div>
          </div>

          {/* Audit Logs */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-500" />
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Lunar Hospitals Audit Trail
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('audit')}
                className={DASHBOARD_LINK_BTN_CLASS}
              >
                <span>Full Log</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-3">
              {auditLogs?.slice(0, 5)?.map((log) => (
                <div key={log?.id} className="relative pl-4 border-l-2 border-slate-200 text-xs">
                  <div className="text-[10px] text-slate-600 font-mono">{log?.timestamp}</div>
                  <div className="font-semibold text-slate-800">{log?.action}</div>
                  <div className="text-[11px] text-slate-600 mt-0.5 line-clamp-2">{log?.details}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <SuperAdminBookAppointmentModal isOpen={isBookModalOpen} onClose={() => setIsBookModalOpen(false)} />
    </div>
  );
};
