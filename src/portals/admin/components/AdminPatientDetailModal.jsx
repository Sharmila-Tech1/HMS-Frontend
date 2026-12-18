import React from 'react';
import { useAdmin } from '../context/AdminContext';
import adminService from '../services/adminService';
import { HMSContext, savePatientUpdate } from '../../superadmin/context/HMSContext.jsx';
import { PatientDetailModal } from '../../superadmin/components/PatientDetailModal.jsx';
import { PatientEditModal } from '../../superadmin/components/PatientEditModal.jsx';

// Patient View and Edit reuse the Super Admin modals, fed by an admin-backed HMSContext
// (same approach as AdminRegistrationModals). Saving uses the same savePatientUpdate as the Super Admin portal.
export const AdminPatientDetailModal = () => {
  const {
    selectedPatient,
    setSelectedPatient,
    patientToEdit,
    setPatientToEdit,
    doctors = [],
    fetchPatients,
    showToast,
    logAudit,
  } = useAdmin();

  const updatePatient = async (patientId, record) => {
    let payload;
    try {
      ({ payload } = await savePatientUpdate(patientId, record));
    } catch (err) {
      showToast('Patient Update Failed', err.message, 'warning');
      throw err;
    }
    logAudit('Patient', 'Patient Updated', `Updated record of ${payload.fullName} (${record.mrn}).`);
    showToast('Patient Updated', `${payload.fullName}'s record was saved.`);
  };

  const value = {
    selectedPatientForDetail: selectedPatient,
    setSelectedPatientForDetail: setSelectedPatient,
    setPatientToEdit,
    updatePatient,
    fetchPatients,
    showToast,
    doctors,
    wardBeds: [], // ponytail: no ward/bed API for admin yet
    // the details popup shows department / doctor / reason from the patient's latest appointment
    getLatestAppointment: (patientId) =>
      adminService.getAppointmentsPage({ page: 1, pageSize: 1, patientId }).then((r) => r.items[0]),
    // dischargePatient left out: no admin discharge API, so the modal hides the Discharge button
  };

  return (
    <HMSContext.Provider value={value}>
      <PatientDetailModal onOpenEdit={setPatientToEdit} />
      {patientToEdit && <PatientEditModal patient={patientToEdit} onClose={() => setPatientToEdit(null)} />}
    </HMSContext.Provider>
  );
};

export default AdminPatientDetailModal;
