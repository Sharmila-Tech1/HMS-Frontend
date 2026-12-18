import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useSearchParams } from 'react-router-dom';
import { useDoctorStore } from '../stores/useDoctorStore';
import {
  AlertOctagon,
  Stethoscope,
  HeartPulse,
  Activity,
  CheckCircle2,
  Clock,
  User,
  ShieldAlert,
  Zap,
  ArrowRight,
  ArrowLeft,
  Home,
  BellRing,
  Building,
  BedDouble,
  PhoneCall,
  AlertTriangle,
  FileText,
  Users,
  Radio,
  Sparkles,
} from 'lucide-react';

export const EmergencyCasesPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    activeEmergencyCase,
    attendEmergencyCase,
    appointments,
    doctorStatus,
    callWaitingPatient,
    notifyOpdDelay,
    setActiveTab,
    setSelectedPatientId,
    admittedPatients,
    activeDoctor,
  } = useDoctorStore();

  const [delayMinutes, setDelayMinutes] = useState(15);
  const isAttended = activeEmergencyCase?.status === 'Attended';

  const handleBackToDashboard = () => {
    setActiveTab('dashboard');
    setSearchParams({ tab: 'dashboard' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const waitingPatients = appointments.filter(
    (a) => a.status === 'Waiting' || a.status === 'In-Room' || a.status === 'Confirmed'
  );

  const handleAttend = () => {
    attendEmergencyCase();
  };

  const handleViewAdmitted = () => {
    setSelectedPatientId(activeEmergencyCase?.uhid || 'p-101');
    setActiveTab('ipd');
  };

  return (
    <div className="space-y-6">
      {/* 1. Top Navigation Bar & Breadcrumb */}
      <div className="flex items-center justify-between bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
        <button
          type="button"
          onClick={handleBackToDashboard}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 hover:text-slate-900 text-xs font-bold border border-slate-200 shadow-2xs transition-all cursor-pointer group"
          title="Return to Main Doctor Dashboard"
        >
          <ArrowLeft className="w-4 h-4 text-slate-500 group-hover:-translate-x-0.5 transition-transform" />
          <span>Back to Dashboard</span>
        </button>

        <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
          <button
            type="button"
            onClick={handleBackToDashboard}
            className="hover:text-emerald-700 transition-colors flex items-center gap-1 font-semibold text-slate-500 cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Dashboard</span>
          </button>
          <span>/</span>
          <span className="text-slate-900 font-extrabold">Emergency Alert & Triage</span>
        </div>
      </div>

      {/* 2. Page Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-slate-950 text-white flex items-center justify-center border border-slate-800 shadow-md shrink-0 relative overflow-hidden">
            <div className="absolute inset-0 bg-rose-500/20 rounded-full blur-md" />
            <AlertOctagon className="w-6 h-6 animate-pulse text-rose-500 relative z-10" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                Emergency Alert & Acute Triage
              </h1>
              <span
                className={`px-3 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border flex items-center gap-1.5 ${
                  isAttended
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : 'bg-rose-50 text-rose-700 border-rose-300'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isAttended ? 'bg-emerald-600' : 'bg-rose-600 animate-ping'
                  }`}
                />
                {isAttended ? `Case Attended by ${activeDoctor?.specialization || 'Attending Specialist'}` : 'Level 1 Immediate Resuscitation'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Code STEMI casualty protocols, live resuscitation telemetry, and queue coordination • {activeDoctor?.name || 'Attending Physician'}
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => notifyOpdDelay(delayMinutes)}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-amber-50 text-amber-900 border border-amber-300/80 text-xs font-bold flex items-center gap-2 transition-all shadow-2xs cursor-pointer"
          >
            <BellRing className="w-3.5 h-3.5 text-amber-600" />
            <span>Broadcast {delayMinutes}m OPD Delay</span>
          </button>

          {!isAttended ? (
            <button
              type="button"
              onClick={handleAttend}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white text-xs font-black shadow-sm flex items-center gap-2 cursor-pointer transition-transform hover:scale-102"
            >
              <Stethoscope className="w-4 h-4" />
              <span>Attend Case Now</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleViewAdmitted}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <BedDouble className="w-4 h-4" />
              <span>View Admitted Inpatients</span>
            </button>
          )}
        </div>
      </div>

      {/* 3. Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1 */}
        <div className="bg-white rounded-2xl p-4.5 border border-slate-200/90 shadow-2xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Active Alert</span>
            <span className="w-2 h-2 rounded-full bg-rose-600 animate-ping" />
          </div>
          <h3 className="text-2xl font-black text-slate-900">1 Critical Case</h3>
          <p className="text-[11px] font-semibold text-rose-700 flex items-center gap-1">
            <AlertOctagon className="w-3 h-3 text-rose-600" />
            <span>Code STEMI (Casualty Bay 03)</span>
          </p>
        </div>

        {/* Card 2 */}
        <div className="bg-white rounded-2xl p-4.5 border border-slate-200/90 shadow-2xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Door-to-Balloon Pace</span>
            <Zap className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <h3 className="text-2xl font-black text-slate-900">24 mins left</h3>
          <p className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            <span>Target &lt; 60 mins (On Track)</span>
          </p>
        </div>

        {/* Card 3 */}
        <div className="bg-white rounded-2xl p-4.5 border border-slate-200/90 shadow-2xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Cath Lab Readiness</span>
            <Building className="w-3.5 h-3.5 text-teal-700" />
          </div>
          <h3 className="text-2xl font-black text-slate-900">Cath Suite 1</h3>
          <p className="text-[11px] font-semibold text-teal-800 flex items-center gap-1">
            <Activity className="w-3 h-3 text-teal-600" />
            <span>Cath team on active standby</span>
          </p>
        </div>

        {/* Card 4 */}
        <div className="bg-white rounded-2xl p-4.5 border border-slate-200/90 shadow-2xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">OPD Impact</span>
            <Clock className="w-3.5 h-3.5 text-amber-600" />
          </div>
          <h3 className="text-2xl font-black text-slate-900">{waitingPatients.length} Waiting</h3>
          <p className="text-[11px] font-semibold text-amber-800 flex items-center gap-1">
            <BellRing className="w-3 h-3 text-amber-600" />
            <span>{activeDoctor?.opdCabin || 'OPD'} queue notified</span>
          </p>
        </div>
      </div>

      {/* 4. Primary Emergency Case Card */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-2xs overflow-hidden">
        {/* Urgent Case Banner Header */}
        <div className="bg-slate-950 text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 relative overflow-hidden">
          <div className="absolute -left-10 -top-10 w-48 h-48 bg-rose-600/20 rounded-full blur-3xl pointer-events-none" />

          <div className="flex items-center gap-3.5 relative z-10">
            <div className="w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0">
              <AlertOctagon className="w-5 h-5 text-rose-500 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-400 border border-rose-500/40 text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping" />
                  TRIAGE LEVEL 1 • RESUSCITATION
                </span>
                <span className="font-mono text-xs font-bold text-slate-400">
                  {activeEmergencyCase?.code || 'CODE STEMI'}
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-white mt-0.5">
                Acute Inferior Wall Myocardial Infarction (STEMI)
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2.5 relative z-10">
            {!isAttended ? (
              <button
                type="button"
                onClick={handleAttend}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black shadow-sm flex items-center gap-2 cursor-pointer transition-transform hover:scale-102"
              >
                <Stethoscope className="w-4 h-4" />
                <span>Attend Case Now</span>
              </button>
            ) : (
              <span className="px-3.5 py-2 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 text-xs font-extrabold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Attending in Progress ({activeEmergencyCase.attendedAt || 'CCU'})</span>
              </span>
            )}
          </div>
        </div>

        {/* Case Dossier Details */}
        <div className="p-5 sm:p-6 space-y-6">
          {/* Patient Header Row */}
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/70 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex flex-col items-center justify-center w-14 h-14 rounded-2xl bg-white border border-rose-200 shadow-2xs shrink-0 text-center">
                <span className="text-base font-black text-rose-700 leading-none">
                  {activeEmergencyCase?.bloodGroup || '—'}
                </span>
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter mt-0.5">
                  Blood
                </span>
              </div>
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h3 className="text-base sm:text-lg font-black text-slate-900">
                    {activeEmergencyCase?.patientName || '—'}
                  </h3>
                  <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 text-[11px] font-bold">
                    {[activeEmergencyCase?.age && `${activeEmergencyCase.age}y`, activeEmergencyCase?.gender].filter(Boolean).join(' • ') || '—'}
                  </span>
                  <span className="text-xs font-mono text-slate-400">
                    UHID: {activeEmergencyCase?.uhid || 'LH-EMG-2026-904'}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  <span className="text-xs font-bold text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-200">
                    {activeEmergencyCase?.condition || 'Acute Inferior Wall STEMI'}
                  </span>
                  <span className="text-xs text-slate-500 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    Arrived {activeEmergencyCase?.arrivalMinutesAgo || 8} mins ago
                  </span>
                </div>
              </div>
            </div>

            <div className="text-left sm:text-right space-y-0.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Emergency Location
              </span>
              <span className="text-xs font-bold text-slate-800 bg-white px-3 py-1 rounded-lg border border-slate-200 inline-block font-mono">
                {activeEmergencyCase?.location || 'Casualty Resuscitation Bay 03 (Bed E-01)'}
              </span>
            </div>
          </div>

          {/* Chief Complaint */}
          <div>
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1.5">
              Presenting Symptoms & Clinical History:
            </span>
            <p className="text-xs text-slate-800 font-medium bg-slate-50/80 p-3.5 rounded-2xl border border-slate-200/80 leading-relaxed">
              {activeEmergencyCase?.chiefComplaint ||
                'Acute retrosternal crushing chest pain radiating to left shoulder & jaw for 45 minutes with profuse diaphoresis, dyspnea, and nausea.'}
            </p>
          </div>

          {/* Telemetry Vitals Grid */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5 uppercase tracking-wider">
              <HeartPulse className="w-3.5 h-3.5 text-rose-600" />
              <span>Live Emergency Telemetry Vitals</span>
            </h4>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {/* BP */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-3 text-center shadow-2xs space-y-0.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Blood Pressure</span>
                <span className="text-sm font-black font-mono text-slate-900 block">
                  {activeEmergencyCase?.vitals?.bp || '82/54 mmHg'}
                </span>
                <span className="text-[9.5px] text-rose-700 font-bold block bg-rose-50 rounded py-0.5 border border-rose-200">
                  Hypotensive (MAP 63)
                </span>
              </div>

              {/* HR */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-3 text-center shadow-2xs space-y-0.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Heart Rate</span>
                <span className="text-sm font-black font-mono text-slate-900 block">
                  {activeEmergencyCase?.vitals?.pulse || '118 bpm'}
                </span>
                <span className="text-[9.5px] text-rose-700 font-bold block bg-rose-50 rounded py-0.5 border border-rose-200">
                  Sinus Tachycardia
                </span>
              </div>

              {/* SpO2 */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-3 text-center shadow-2xs space-y-0.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">SpO2 Oxygen</span>
                <span className="text-sm font-black font-mono text-slate-900 block">
                  {activeEmergencyCase?.vitals?.spo2 || '91% on room air'}
                </span>
                <span className="text-[9.5px] text-amber-800 font-bold block bg-amber-50 rounded py-0.5 border border-amber-200">
                  O2 Mask 4L Started
                </span>
              </div>

              {/* Temp */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-3 text-center shadow-2xs space-y-0.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Temperature</span>
                <span className="text-sm font-black font-mono text-slate-900 block">
                  {activeEmergencyCase?.vitals?.temp || '98.4 °F'}
                </span>
                <span className="text-[9.5px] text-slate-500 font-medium block bg-slate-50 rounded py-0.5 border border-slate-200">
                  Normothermic
                </span>
              </div>

              {/* Respiratory Rate */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-3 text-center shadow-2xs space-y-0.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Resp Rate</span>
                <span className="text-sm font-black font-mono text-slate-900 block">
                  {activeEmergencyCase?.vitals?.respiratoryRate || '26 /min'}
                </span>
                <span className="text-[9.5px] text-amber-800 font-bold block bg-amber-50 rounded py-0.5 border border-amber-200">
                  Tachypneic
                </span>
              </div>

              {/* Pain Scale */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-3 text-center shadow-2xs space-y-0.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Pain Scale</span>
                <span className="text-sm font-black font-mono text-rose-700 block">
                  {activeEmergencyCase?.vitals?.painScale ? '9 / 10' : '9 / 10'}
                </span>
                <span className="text-[9.5px] text-rose-700 font-bold block bg-rose-50 rounded py-0.5 border border-rose-200">
                  Crushing Retrosternal
                </span>
              </div>
            </div>
          </div>

          {/* Diagnostic Biomarkers & Cath Lab */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-black text-slate-900">
                  <Activity className="w-4 h-4 text-rose-600" />
                  <span>12-Lead Electrocardiogram (ECG)</span>
                </div>
                <span className="text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                  High Alert
                </span>
              </div>
              <p className="text-xs text-slate-800 font-mono leading-relaxed bg-slate-50/80 p-3 rounded-xl border border-slate-200">
                {activeEmergencyCase?.criticalFindings?.[0] ||
                  'Hyperacute ST-segment elevation in Leads II, III, aVF (>2.5mm) with reciprocal ST depression in I, aVL.'}
              </p>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-black text-slate-900">
                  <ShieldAlert className="w-4 h-4 text-purple-600" />
                  <span>Cardiac Biomarkers (Stat Lab)</span>
                </div>
                <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full border border-purple-200">
                  Positive Biomarker
                </span>
              </div>
              <p className="text-xs text-slate-800 font-mono leading-relaxed bg-slate-50/80 p-3 rounded-xl border border-slate-200">
                High-Sensitivity Troponin-I: <strong className="text-rose-700">1.84 ng/mL</strong> (Normal &lt; 0.04) •
                CK-MB: 48 U/L. Severe acute transmural myocardial ischemia confirmed.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 5. OPD PATIENT WAITING LIST SECTION */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-2xs overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-800 shadow-2xs">
              <Users className="w-5 h-5 text-teal-800" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold text-slate-900 tracking-tight">
                  OPD Patient Waiting List & Active Queue
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 text-[10px] font-bold border border-teal-200">
                  {waitingPatients.filter((a) => a.status === 'Waiting').length} Patients Waiting
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium">
                Live queue waiting outside Clinic {activeDoctor?.opdCabin || 'OPD'} while emergency case is being prioritized
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 hidden md:inline">
              Clinic Status:
            </span>
            <span className="px-3 py-1 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 shadow-2xs">
              {activeDoctor?.opdCabin || 'OPD'} Queue Active
            </span>
          </div>
        </div>

        {/* OPD Waiting Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Token #</th>
                <th className="py-3 px-4">Patient Name</th>
                <th className="py-3 px-4">Age / Gender</th>
                <th className="py-3 px-4">Scheduled Slot</th>
                <th className="py-3 px-4">Chief Complaint / Purpose</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {waitingPatients.map((apt, idx) => {
                const isInRoom = apt.status === 'In-Room';
                const isWaiting = apt.status === 'Waiting';

                return (
                  <tr
                    key={apt.id || idx}
                    className={`hover:bg-slate-50/80 transition-colors ${
                      isInRoom ? 'bg-emerald-50/30' : isWaiting ? 'bg-amber-50/15' : ''
                    }`}
                  >
                    {/* Token # */}
                    <td className="py-3 px-4 font-mono font-bold">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-lg border text-xs ${
                          isInRoom
                            ? 'bg-emerald-600 text-white border-emerald-700 shadow-2xs'
                            : isWaiting
                            ? 'bg-amber-500 text-white border-amber-600 shadow-2xs'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {apt.tokenNumber || `A-0${idx + 1}`}
                      </span>
                    </td>

                    {/* Patient Name & UHID */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-slate-700 text-xs shrink-0">
                          {apt.patientName
                            ?.split(' ')
                            .map((n) => n[0])
                            .join('') || 'PT'}
                        </div>
                        <div>
                          <span className="font-bold text-slate-900 block truncate">
                            {apt.patientName}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono block">
                            {apt.uhid}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Age / Gender */}
                    <td className="py-3 px-4 text-slate-600 font-medium whitespace-nowrap">
                      {[apt.age && `${apt.age}y`, apt.gender].filter(Boolean).join(' / ') || '—'}
                    </td>

                    {/* Slot */}
                    <td className="py-3 px-4 text-slate-700 font-mono font-semibold whitespace-nowrap">
                      {apt.slotTime || apt.appointmentTime || '10:00 AM - 10:30 AM'}
                    </td>

                    {/* Complaint */}
                    <td className="py-3 px-4 text-slate-600 max-w-[220px] truncate">
                      {apt.chiefComplaints || apt.type || 'Consultation'}
                    </td>

                    {/* Status */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border ${
                          isInRoom
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            : isWaiting
                            ? 'bg-amber-50 text-amber-800 border-amber-300'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isInRoom
                              ? 'bg-emerald-500 animate-pulse'
                              : isWaiting
                              ? 'bg-amber-500'
                              : 'bg-slate-400'
                          }`}
                        />
                        <span>
                          {isInRoom ? 'In Consultation' : isWaiting ? 'Waiting in Queue' : apt.status}
                        </span>
                      </span>
                    </td>

                    {/* Action */}
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => callWaitingPatient(apt.id)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shadow-2xs inline-flex items-center gap-1 cursor-pointer ${
                          isInRoom
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            : 'bg-slate-900 hover:bg-emerald-700 text-white'
                        }`}
                      >
                        <Stethoscope className="w-3 h-3 text-emerald-200" />
                        <span>{isInRoom ? 'Continue Session' : 'Attend Patient'}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 6. Bottom Exit / Back to Dashboard Navigation */}
      <div className="pt-2 pb-6 flex items-center justify-between border-t border-slate-200/80">
        <button
          type="button"
          onClick={handleBackToDashboard}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 hover:text-slate-900 text-xs font-bold border border-slate-200 shadow-2xs transition-all cursor-pointer group"
        >
          <ArrowLeft className="w-4 h-4 text-slate-500 group-hover:-translate-x-0.5 transition-transform" />
          <span>Exit to Doctor Dashboard</span>
        </button>

        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
        >
          Back to Top ↑
        </button>
      </div>
    </div>
  );
};
