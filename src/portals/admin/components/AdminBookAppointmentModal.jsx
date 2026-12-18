import React from 'react';
import { useAdmin } from '../context/AdminContext';
import adminService from '../services/adminService';
import { BookAppointmentModal } from '../../../components/appointments/BookAppointmentModal';

// Admin's patient search: GET /admin-profile/patients?search=
const searchPatients = async (q, pageSize = 8) => (await adminService.getPatientsPage({ page: 1, pageSize, search: q })).items;

// The shared Book Appointment popup (same as Super Admin) on the Admin APIs: POST /admin/appointments.
// With rescheduleAppointment it opens in reschedule mode (patient, visit and doctor locked; pick a new slot):
// PATCH /admin/appointments/:id/reschedule (Reschedule API PDF, 18 Nov)
export const AdminBookAppointmentModal = ({ rescheduleAppointment = null, onRescheduleClose, onRescheduled }) => {
  const {
    isBookingModalOpen,
    setIsBookingModalOpen,
    bookingPatient,
    setBookingPatient,
    setAppointmentsVersion,
    showToast,
    logAudit,
  } = useAdmin();
  if (rescheduleAppointment) {
    return (
      <BookAppointmentModal
        isOpen
        rescheduleAppointment={rescheduleAppointment}
        onReschedule={adminService.rescheduleAppointment}
        onClose={onRescheduleClose}
        searchPatients={searchPatients}
        bookAppointment={adminService.bookAppointment}
        onBooked={() => {
          setAppointmentsVersion((v) => v + 1);
          onRescheduled?.();
        }}
        showToast={showToast}
        logAudit={logAudit}
      />
    );
  }
  return (
    <BookAppointmentModal
      isOpen={isBookingModalOpen}
      initialPatient={bookingPatient} // set by the Patient Management row button; null elsewhere
      onClose={() => {
        setIsBookingModalOpen(false);
        setBookingPatient(null);
      }}
      searchPatients={searchPatients}
      bookAppointment={adminService.bookAppointment}
      onBooked={() => setAppointmentsVersion((v) => v + 1)}
      showToast={showToast}
      logAudit={logAudit}
    />
  );
};

export default AdminBookAppointmentModal;
