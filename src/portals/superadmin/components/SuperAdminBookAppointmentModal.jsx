import React from 'react';
import { useHMS } from '../context/HMSContext.jsx';
import { superAdminPatientService } from '../../../services/superAdminPatientService.js';
import { superAdminAppointmentService } from '../../../services/superAdminAppointmentService.js';
import { BookAppointmentModal } from '../../../components/appointments/BookAppointmentModal';

// Super Admin patient search: GET /superadmin/patients?search=
const searchPatients = async (q, pageSize = 8) => (await superAdminPatientService.getPatients({ search: q, page: 1, pageSize })).patients;

// Super Admin booking: POST /superadmin/appointments
const bookAppointment = async (payload) => {
  const res = await superAdminAppointmentService.bookAppointment(payload);
  return res?.data || res; // { AppointmentId, Message }
};

// The shared Book Appointment popup (same as the Admin portal) on the Super Admin APIs.
// Used by the Main Dashboard, the Appointments page and Patient Management rows; onBooked lets the caller refresh
// its list, and initialPatient (from a patient row) opens step 1 with that patient already filled in.
// rescheduleAppointment (Appointments page Reschedule button) opens it in reschedule mode:
// PATCH /superadmin/appointments/:id/reschedule
export const SuperAdminBookAppointmentModal = ({ isOpen, onClose, onBooked, initialPatient = null, rescheduleAppointment = null }) => {
  const { showToast, logAudit } = useHMS();
  return (
    <BookAppointmentModal
      isOpen={isOpen}
      initialPatient={initialPatient}
      onClose={onClose}
      searchPatients={searchPatients}
      bookAppointment={bookAppointment}
      onBooked={onBooked}
      showToast={showToast}
      logAudit={logAudit}
      rescheduleAppointment={rescheduleAppointment}
      onReschedule={superAdminAppointmentService.rescheduleAppointment}
    />
  );
};

export default SuperAdminBookAppointmentModal;
