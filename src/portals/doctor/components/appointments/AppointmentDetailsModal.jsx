import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useDoctorStore } from '../../stores/useDoctorStore';
import { StatusBadge } from '../common/StatusBadge';
import { CheckupFilesModal } from './CheckupFilesModal';
import {
  User,
  Phone,
  Mail,
  Calendar,
  Clock,
  Activity,
  AlertTriangle,
  Stethoscope,
  X,
  FileText,
  Paperclip,
} from 'lucide-react';

export const AppointmentDetailsModal = ({ appointment, onClose, onReschedule }) => {
  const { startConsultationForPatient } = useDoctorStore();
  const [showCheckupFiles, setShowCheckupFiles] = useState(false);

  if (!appointment) return null;

  const handleStartConsultation = () => {
    onClose();
    startConsultationForPatient(appointment.patientId || appointment.id, appointment);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 bg-gray-900/40 backdrop-blur-xs"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 16 }}
          transition={{ type: 'spring', damping: 26, stiffness: 320 }}
          className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-gray-100 p-6 z-10 max-h-[90vh] overflow-y-auto"
        >
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-gray-100">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-800 font-extrabold text-base">
              {appointment.tokenNumber}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-black text-gray-900">
                  {appointment.patientName}
                </h3>
                <StatusBadge status={appointment.status} />
              </div>
              <p className="text-xs text-gray-500 font-medium">
                {appointment.uhid || '—'} • {appointment.age ? `${appointment.age} yrs` : '—'} • {appointment.gender || '—'} • Blood Group: <span className="font-bold text-rose-600">{appointment.bloodGroup || '—'}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-gray-100 text-gray-400 hover:text-gray-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Appointment Meta Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 my-4 p-3 bg-gray-50 rounded-2xl border border-gray-100 text-xs">
          <div>
            <span className="text-[10px] uppercase font-bold text-gray-400 block">Date</span>
            <span className="font-bold text-gray-800">{appointment.appointmentDate}</span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-gray-400 block">Time Slot</span>
            <span className="font-bold text-gray-800">{appointment.slotTime}</span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-gray-400 block">Type</span>
            <span className="font-bold text-teal-700">{appointment.type}</span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-gray-400 block">Priority</span>
            <span className="font-bold text-gray-800">{appointment.priority}</span>
          </div>
        </div>

        {/* Vitals Summary */}
        <div className="mb-4">
          <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-teal-700" />
            <span>Recorded Vitals (Triage)</span>
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-2.5 bg-white border border-gray-200 rounded-xl">
              <span className="text-[10px] text-gray-400 uppercase font-semibold block">Blood Pressure</span>
              <span className="text-sm font-black font-mono text-gray-900">{appointment.vitals.bp}</span>
            </div>
            <div className="p-2.5 bg-white border border-gray-200 rounded-xl">
              <span className="text-[10px] text-gray-400 uppercase font-semibold block">Heart Rate</span>
              <span className="text-sm font-black font-mono text-gray-900">{appointment.vitals.pulse}</span>
            </div>
            <div className="p-2.5 bg-white border border-gray-200 rounded-xl">
              <span className="text-[10px] text-gray-400 uppercase font-semibold block">Oxygen (SpO2)</span>
              <span className="text-sm font-black font-mono text-emerald-700">{appointment.vitals.spo2}</span>
            </div>
            <div className="p-2.5 bg-white border border-gray-200 rounded-xl">
              <span className="text-[10px] text-gray-400 uppercase font-semibold block">Temperature</span>
              <span className="text-sm font-black font-mono text-gray-900">{appointment.vitals.temp}</span>
            </div>
          </div>
        </div>

        {/* Complaints & Notes */}
        <div className="space-y-3 mb-5 text-xs">
          <div className="p-3 bg-teal-50/40 border border-teal-100 rounded-2xl">
            <span className="font-bold text-teal-900 block mb-1">Chief Complaints:</span>
            <p className="text-gray-700 leading-relaxed">{appointment.chiefComplaints}</p>
          </div>

          {appointment.notes && (
            <div className="p-3 bg-gray-50 border border-gray-100 rounded-2xl">
              <span className="font-bold text-gray-800 block mb-1">Doctor's Prior Note:</span>
              <p className="text-gray-600 leading-relaxed">{appointment.notes}</p>
            </div>
          )}

          {/* Allergies & Chronic Conditions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 bg-rose-50/60 border border-rose-200 rounded-2xl">
              <span className="font-bold text-rose-900 flex items-center gap-1 mb-1">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                <span>Known Allergies:</span>
              </span>
              <ul className="list-disc list-inside text-rose-800 font-medium space-y-0.5">
                {appointment.allergies.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </div>

            <div className="p-3 bg-sky-50/60 border border-sky-200 rounded-2xl">
              <span className="font-bold text-sky-900 block mb-1">Chronic Conditions:</span>
              <ul className="list-disc list-inside text-sky-800 font-medium space-y-0.5">
                {appointment.chronicConditions.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-4 border-t border-gray-100">
          <div className="flex items-center gap-3 text-xs text-gray-500">
            <span className="flex items-center gap-1">
              <Phone className="w-3.5 h-3.5 text-gray-400" /> {appointment.phone}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCheckupFiles(true)}
              className="px-3.5 py-2 border border-teal-200 bg-teal-50/70 hover:bg-teal-100 text-teal-800 text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Paperclip className="w-3.5 h-3.5 text-teal-700" />
              <span>Checkup Files</span>
            </button>
            <button
              onClick={() => {
                onClose();
                if (onReschedule) onReschedule(appointment);
              }}
              className="px-4 py-2 border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-bold rounded-xl transition-colors"
            >
              Reschedule
            </button>
            <button
              onClick={handleStartConsultation}
              className="px-5 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded-xl shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Stethoscope className="w-3.5 h-3.5" />
              <span>Launch Consultation</span>
            </button>
          </div>
        </div>
        </motion.div>
      </div>
      {showCheckupFiles && (
        <CheckupFilesModal
          appointment={appointment}
          onClose={() => setShowCheckupFiles(false)}
          onStartConsultation={() => {
            setShowCheckupFiles(false);
            handleStartConsultation();
          }}
        />
      )}
    </AnimatePresence>
  );
};
