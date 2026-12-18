import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useDoctorStore } from '../../stores/useDoctorStore';
import {
  AlertOctagon,
  X,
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
  BellRing,
  BedDouble,
  Users,
  ChevronDown,
  ChevronUp,
  FileText,
  Building,
  Radio,
  Sparkles,
} from 'lucide-react';

export const EmergencyCaseModal = () => {
  const {
    isEmergencyModalOpen,
    closeEmergencyModal,
    activeEmergencyCase,
    attendEmergencyCase,
    appointments,
    callWaitingPatient,
    notifyOpdDelay,
    setActiveTab,
    activeDoctor,
  } = useDoctorStore();

  const [delayMinutes, setDelayMinutes] = useState(15);
  const [showOpdQueue, setShowOpdQueue] = useState(true);

  const handleBackToDashboard = () => {
    setActiveTab('dashboard');
    closeEmergencyModal();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!isEmergencyModalOpen || !activeEmergencyCase) return null;

  const isAttended = activeEmergencyCase.status === 'Attended';
  const waitingPatients = appointments.filter((a) =>
    ['Waiting', 'In-Room', 'In Consultation', 'Confirmed', 'Scheduled', 'Booked', 'Rescheduled'].includes(
      a.status
    )
  );

  const handleAttend = () => {
    attendEmergencyCase();
  };

  const handleNavigateToEmergencyPage = () => {
    setActiveTab('emergency');
    closeEmergencyModal();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
        {/* Backdrop with soft blur */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={closeEmergencyModal}
          className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm"
        />

        {/* Modal Window Container */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 16 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-slate-200/90 overflow-hidden z-10 my-4 flex flex-col max-h-[90vh]"
        >
          {/* 1. Header: Professional, High-Contrast Clinical Bar */}
          <div className="shrink-0 bg-slate-950 text-white px-5 sm:px-6 py-4 flex items-center justify-between border-b border-slate-800 shadow-sm relative overflow-hidden">
            {/* Subtle ruby ambient glow */}
            <div className="absolute -left-10 -top-10 w-44 h-44 bg-rose-600/20 rounded-full blur-3xl pointer-events-none" />

            <div className="flex items-center gap-3.5 relative z-10">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0">
                <AlertOctagon className="w-5 h-5 animate-pulse text-rose-500" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-black uppercase tracking-wider bg-rose-500/20 text-rose-400 border border-rose-500/40 px-2.5 py-0.5 rounded-full flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping" />
                    CODE STEMI • LEVEL 1 TRIAGE
                  </span>
                  <span className="text-xs font-semibold text-slate-400 flex items-center gap-1">
                    <Building className="w-3 h-3 text-slate-500" />
                    Casualty Resuscitation Bay 03 • Bed E-01
                  </span>
                </div>
                <h3 className="text-lg font-black text-white tracking-tight mt-0.5">
                  Critical Acute Cardiac Emergency
                </h3>
              </div>
            </div>

            {/* Clean Close Action */}
            <div className="flex items-center gap-2 relative z-10">
              <button
                type="button"
                onClick={closeEmergencyModal}
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
                title="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* 2. Scrollable Body Content */}
          <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-5">
            {/* Patient Dossier Hero Card */}
            <div className="bg-slate-50/70 rounded-2xl p-4 sm:p-5 border border-slate-200/90 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start sm:items-center gap-4">
                {/* Blood Group Badge */}
                <div className="flex flex-col items-center justify-center w-14 h-14 rounded-2xl bg-white border border-rose-200 shadow-2xs shrink-0 text-center">
                  <span className="text-base font-black text-rose-700 leading-none">
                    {activeEmergencyCase.bloodGroup}
                  </span>
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter mt-0.5">
                    Blood
                  </span>
                </div>

                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h4 className="text-lg font-black text-slate-900 tracking-tight">
                      {activeEmergencyCase.patientName}
                    </h4>
                    <span className="text-xs font-bold text-slate-500 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                      {activeEmergencyCase.age}y • {activeEmergencyCase.gender}
                    </span>
                    <span className="text-xs font-mono font-medium text-slate-400">
                      UHID: {activeEmergencyCase.uhid}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-pulse" />
                      {activeEmergencyCase.condition}
                    </span>
                    <span className="text-xs text-slate-500 font-medium flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      Arrived {activeEmergencyCase.arrivalMinutesAgo || 8} mins ago
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons: Clear, High-Contrast & Professional */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                {!isAttended ? (
                  <button
                    type="button"
                    onClick={handleAttend}
                    className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white text-xs font-black shadow-sm flex items-center justify-center gap-2 cursor-pointer transition-all hover:scale-[1.02]"
                  >
                    <Stethoscope className="w-4 h-4" />
                    <span>Attend Case Now</span>
                  </button>
                ) : (
                  <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-center gap-2 shadow-2xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Attended ({activeEmergencyCase.attendedAt || 'Active in CCU'})</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => notifyOpdDelay(delayMinutes)}
                  className="px-4 py-2.5 rounded-xl bg-white hover:bg-amber-50 text-amber-900 border border-amber-300/80 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-2xs"
                  title="Send instant notification to OPD queue"
                >
                  <BellRing className="w-3.5 h-3.5 text-amber-600" />
                  <span>Notify {delayMinutes}m OPD Delay</span>
                </button>
              </div>
            </div>

            {/* 3. Immediate Resuscitation Vitals Grid */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <h5 className="text-[11px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-slate-500" />
                  <span>Immediate Resuscitation Telemetry Vitals</span>
                </h5>
                <span className="text-[11px] font-bold text-slate-400">
                  Telemetry Monitor: Casualty Bay 03
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {/* Blood Pressure */}
                <div className="p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Blood Pressure
                    </span>
                    <HeartPulse className="w-3.5 h-3.5 text-rose-500" />
                  </div>
                  <p className="text-base sm:text-lg font-black text-slate-900 font-mono">
                    {activeEmergencyCase.vitals.bp}
                  </p>
                  <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200">
                    Hypotensive (MAP 63)
                  </span>
                </div>

                {/* Heart Rate */}
                <div className="p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Heart Rate
                    </span>
                    <Activity className="w-3.5 h-3.5 text-rose-500" />
                  </div>
                  <p className="text-base sm:text-lg font-black text-slate-900 font-mono">
                    {activeEmergencyCase.vitals.pulse}
                  </p>
                  <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200">
                    Sinus Tachycardia
                  </span>
                </div>

                {/* SpO2 */}
                <div className="p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      SpO2 (Room Air)
                    </span>
                    <Zap className="w-3.5 h-3.5 text-amber-500" />
                  </div>
                  <p className="text-base sm:text-lg font-black text-slate-900 font-mono">
                    {activeEmergencyCase.vitals.spo2}
                  </p>
                  <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                    O2 Mask 4L Started
                  </span>
                </div>

                {/* Door to Balloon */}
                <div className="p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Door-To-Balloon
                    </span>
                    <Clock className="w-3.5 h-3.5 text-emerald-600" />
                  </div>
                  <p className="text-xs sm:text-sm font-black text-emerald-700 leading-tight">
                    {activeEmergencyCase.doorToBalloonPace}
                  </p>
                  <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
                    Cath Lab Suite 1 Ready
                  </span>
                </div>
              </div>
            </div>

            {/* 4. Critical Clinical Findings & Diagnostics */}
            <div className="rounded-2xl bg-white border border-slate-200/90 p-4 sm:p-5 shadow-2xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-900 flex items-center gap-1.5 uppercase tracking-wider">
                  <ShieldAlert className="w-4 h-4 text-rose-600" />
                  <span>Clinical Findings & ECG Diagnostics</span>
                </span>
                <span className="text-[11px] font-bold text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-200">
                  STAT Protocol
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {/* Findings List */}
                <div className="bg-slate-50/80 rounded-xl p-3 border border-slate-200/80 space-y-2">
                  <span className="text-[10px] font-bold uppercase text-slate-500 block">
                    Telemetry & ECG Observations:
                  </span>
                  <ul className="space-y-1.5 text-slate-700">
                    {activeEmergencyCase.criticalFindings.map((finding, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-rose-600 font-bold">•</span>
                        <span>{finding}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Team & Cath Lab Readiness */}
                <div className="bg-slate-50/80 rounded-xl p-3 border border-slate-200/80 space-y-2">
                  <span className="text-[10px] font-bold uppercase text-slate-500 block">
                    Immediate Resuscitation Measures:
                  </span>
                  <div className="space-y-1.5 text-slate-700">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>Aspirin 325mg chewable + Ticagrelor 180mg stat administered</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>Dual large-bore IV access (18G) secured in left and right forearm</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>Interventional cardiologist & Cath Lab nursing team on standby</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 5. OPD Waiting Queue Underneath (Clean Accordion / Section) */}
            <div className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-2xs">
              <button
                type="button"
                onClick={() => setShowOpdQueue(!showOpdQueue)}
                className="w-full p-4 flex items-center justify-between bg-slate-50/60 hover:bg-slate-50 transition-colors text-left cursor-pointer border-b border-slate-100"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-800">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <h5 className="text-xs font-black text-slate-900 flex items-center gap-2">
                      <span>OPD Waiting Queue Status</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                        {waitingPatients.length} Waiting in {activeDoctor?.opdCabin || 'OPD'}
                      </span>
                    </h5>
                    <p className="text-[11px] text-slate-500">
                      Doctor can attend OPD patient directly or notify delay while emergency is being prioritized
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-500">
                    {showOpdQueue ? 'Collapse' : 'Expand'}
                  </span>
                  {showOpdQueue ? (
                    <ChevronUp className="w-4 h-4 text-slate-500" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500" />
                  )}
                </div>
              </button>

              {showOpdQueue && (
                <div className="p-3 overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 text-[10px] font-bold uppercase text-slate-500 border-b border-slate-200">
                        <th className="py-2 px-3">Token</th>
                        <th className="py-2 px-3">Patient Name</th>
                        <th className="py-2 px-3">Slot</th>
                        <th className="py-2 px-3">Complaint</th>
                        <th className="py-2 px-3">Status</th>
                        <th className="py-2 px-3 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {waitingPatients.slice(0, 5).map((apt, idx) => (
                        <tr key={apt.id || idx} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-2.5 px-3 font-mono font-bold text-slate-700">
                            {apt.slotTime?.split(' - ')[0] || apt.tokenNumber || `A-0${idx + 1}`}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900">
                            {apt.patientName}
                            <span className="block text-[10px] text-slate-400 font-mono">
                              {apt.uhid}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-600">
                            {apt.slotTime || apt.appointmentTime || '10:00 AM - 10:30 AM'}
                          </td>
                          <td className="py-2.5 px-3 text-slate-500 max-w-[150px] truncate">
                            {apt.chiefComplaints || apt.type || 'Consultation'}
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                apt.status === 'In Consultation' || apt.status === 'In-Room'
                                  ? 'bg-teal-50 text-teal-800 border-teal-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              {apt.status === 'In Consultation' || apt.status === 'In-Room'
                                ? 'In Consultation'
                                : apt.status || 'Waiting'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => {
                                callWaitingPatient(apt.patientId || apt.id);
                                closeEmergencyModal();
                              }}
                              className="px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-[11px] font-bold transition-colors cursor-pointer"
                            >
                              Attend Patient
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* 3. Footer: Simple, Decent, Clean Navigation */}
          <div className="shrink-0 p-4 bg-slate-50 border-t border-slate-200/90 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleNavigateToEmergencyPage}
              className="text-xs font-bold text-rose-700 hover:text-rose-800 flex items-center gap-1.5 cursor-pointer group"
            >
              <span>Open Dedicated Emergency Cases Page</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleBackToDashboard}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-slate-500" />
                <span>Back to Dashboard</span>
              </button>

              <button
                type="button"
                onClick={closeEmergencyModal}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 transition-colors cursor-pointer shadow-2xs"
              >
                Exit / Close
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
