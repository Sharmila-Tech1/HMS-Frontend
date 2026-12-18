import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useDoctorStore } from '../../stores/useDoctorStore';
import { Calendar, Clock, X, Check, AlertCircle } from 'lucide-react';

export const RescheduleModal = ({ appointment, onClose }) => {
  const { rescheduleAppointment } = useDoctorStore();

  const todayIso = new Date().toISOString().split('T')[0];
  const tomorrowIso = (() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  })();

  const [selectedDate, setSelectedDate] = useState(tomorrowIso);
  const [selectedSlot, setSelectedSlot] = useState('10:00 AM - 10:30 AM');
  const [reason, setReason] = useState('Patient request for morning slot adjustment');

  if (!appointment) return null;

  const availableSlots = [
    '09:00 AM - 09:30 AM',
    '09:30 AM - 10:00 AM',
    '10:00 AM - 10:30 AM',
    '10:30 AM - 11:00 AM',
    '11:00 AM - 11:30 AM',
    '11:30 AM - 12:00 PM',
    '04:00 PM - 04:30 PM',
    '04:30 PM - 05:00 PM',
    '05:00 PM - 05:30 PM',
    '05:30 PM - 06:00 PM',
  ];

  const handleSubmit = (e) => {
    e.preventDefault();
    rescheduleAppointment(appointment.id, selectedDate, selectedSlot);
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
          className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-gray-100 p-6 z-10 overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-gray-100">
            <div>
              <h3 className="text-base font-extrabold text-gray-900">
                Reschedule Appointment
              </h3>
              <p className="text-xs text-gray-500">
                Patient: <span className="font-bold text-gray-800">{appointment.patientName}</span> ({appointment.uhid})
              </p>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Current Slot summary */}
          <div className="my-4 p-3 bg-amber-50/70 border border-amber-200 rounded-2xl flex items-center gap-3 text-xs text-amber-900">
            <Clock className="w-4 h-4 text-amber-700 shrink-0" />
            <div>
              <span className="font-bold">Current Slot:</span> {appointment.appointmentDate} at {appointment.slotTime} ({appointment.type})
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* New Date */}
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5 uppercase tracking-wider">
                Select New Date *
              </label>
              <input
                type="date"
                required
                value={selectedDate}
                min={todayIso}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-teal-700 transition-all"
              />
            </div>

            {/* Time Slot Grid */}
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5 uppercase tracking-wider">
                Select Available Slot *
              </label>
              <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                {availableSlots.map((slot) => (
                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    key={slot}
                    onClick={() => setSelectedSlot(slot)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all text-left flex items-center justify-between ${
                      selectedSlot === slot
                        ? 'bg-teal-700 text-white border-teal-700 shadow-sm'
                        : 'bg-white text-gray-700 border-gray-200 hover:border-teal-300 hover:bg-teal-50/40'
                    }`}
                  >
                    <span>{slot}</span>
                    {selectedSlot === slot && <Check className="w-3.5 h-3.5 text-white" />}
                  </motion.button>
                ))}
              </div>
            </div>

            {/* Reason */}
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5 uppercase tracking-wider">
                Reason for Rescheduling
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Doctor in emergency surgery, patient requested time change..."
                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-bold text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                type="submit"
                className="px-5 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded-xl shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Confirm Reschedule</span>
              </motion.button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
