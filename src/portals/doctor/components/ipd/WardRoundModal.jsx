import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useDoctorStore } from '../../stores/useDoctorStore';
import { BedDouble, HeartPulse, Check, X, Stethoscope, AlertCircle } from 'lucide-react';

export const WardRoundModal = ({ patient, onClose }) => {
  const { recordWardRoundNote } = useDoctorStore();

  // The doctor writes the note and records today's vitals — nothing is pre-filled with made-up values.
  const [roundNote, setRoundNote] = useState('');
  const [updatedHr, setUpdatedHr] = useState(patient?.vitals?.hr || '');
  const [updatedBp, setUpdatedBp] = useState(patient?.vitals?.bp || '');
  const [updatedSpo2, setUpdatedSpo2] = useState(patient?.vitals?.spo2 || '');
  const [cmoGrade, setCmoGrade] = useState(patient?.vitals?.cmoGrade || 'Stable');
  const [dischargeStatus, setDischargeStatus] = useState('Continue Inpatient Monitoring');

  if (!patient) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    recordWardRoundNote(
      patient.id,
      `${roundNote} [Discharge Plan: ${dischargeStatus}]`,
      { hr: updatedHr, bp: updatedBp, spo2: updatedSpo2, cmoGrade },
      dischargeStatus
    );
    onClose();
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
          className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-gray-100 p-6 z-10 overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-gray-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-center text-sky-700">
                <BedDouble className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-gray-900">
                  Record Daily Ward Round Note
                </h3>
                <p className="text-xs text-gray-500">
                  {patient.patientName} • {patient.room} ({patient.bedNumber}) • {patient.uhid}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 pt-4">
            {/* Vitals Update Row */}
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <HeartPulse className="w-3.5 h-3.5 text-teal-700" />
                <span>Ward Round Vitals Check:</span>
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">Heart Rate</span>
                  <input
                    type="text"
                    value={updatedHr}
                    onChange={(e) => setUpdatedHr(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">Blood Pressure</span>
                  <input
                    type="text"
                    value={updatedBp}
                    onChange={(e) => setUpdatedBp(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] font-bold text-gray-400 uppercase block">SpO2 Level</span>
                  <input
                    type="text"
                    value={updatedSpo2}
                    onChange={(e) => setUpdatedSpo2(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Clinical Assessment Note */}
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                Doctor's Clinical Observations & Progress *
              </label>
              <textarea
                rows={4}
                required
                value={roundNote}
                onChange={(e) => setRoundNote(e.target.value)}
                className="w-full p-3 bg-white border border-gray-200 rounded-xl text-xs text-gray-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-teal-700"
                placeholder="Detail heart sounds, chest examination, surgical site, iv fluids, urine output..."
              />
            </div>

            {/* Clinical Status & Discharge Planning */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-gray-600 uppercase mb-1">
                  Clinical Condition
                </label>
                <select
                  value={cmoGrade}
                  onChange={(e) => setsetCmoGrade ? setCmoGrade(e.target.value) : setCmoGrade(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800"
                >
                  <option value="Stable">Stable</option>
                  <option value="Improving">Improving</option>
                  <option value="Guarded / Improving">Guarded / Improving</option>
                  <option value="Critical / ICU Care">Critical / ICU Care</option>
                  <option value="Fully Recovered / Discharge Ready">Fully Recovered / Discharge Ready</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-600 uppercase mb-1">
                  Discharge Action Plan
                </label>
                <select
                  value={dischargeStatus}
                  onChange={(e) => setDischargeStatus(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800"
                >
                  <option value="Continue Inpatient Monitoring">Continue Inpatient Monitoring</option>
                  <option value="Transfer to Step-down Room Tomorrow">Transfer to Step-down Room Tomorrow</option>
                  <option value="Plan Discharge Today Afternoon">Plan Discharge Today Afternoon</option>
                  <option value="Schedule Pre-Discharge 2D Echo">Schedule Pre-Discharge 2D Echo</option>
                </select>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-bold text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                type="submit"
                className="px-5 py-2 bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold rounded-xl shadow-sm flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save Inpatient Round Note</span>
              </motion.button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
