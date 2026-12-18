// import React, { useState, useEffect } from 'react';
// import adminService from '../services/adminService';
// import { useAdmin } from '../context/AdminContext';
// import {
//   HMSContext,
//   extractApiError,
//   buildPatientRegistrationPayload,
// } from '../../superadmin/context/HMSContext.jsx';
// import { PatientRegistrationModal } from '../../superadmin/components/PatientRegistrationModal.jsx';

// // Reuses the Super Admin patient registration modal (UI only) by feeding it an admin-backed HMSContext value.
// // The request goes to POST /patient-auth/register with the Admin token.
// // Doctor and pharmacist registration are Super Admin only.
// // ponytail: only the fields this modal reads from useHMS() are provided.
// // Patient modal's doctor dropdown expects { id, name, specialty, consultationFee }
// const toDoctorOption = (d) => ({
//   id: d.doctorId,
//   name: d.name,
//   specialty: d.specialty,
//   consultationFee: d.consultationFee,
// });

// // Attending Doctor dropdown: GET /doctors?specialization=X. Module-level so the modal's effect sees a stable function.
// const fetchDoctorsBySpecialization = async (specialization) =>
//   (await adminService.getDoctorsBySpecialization(specialization)).map(toDoctorOption);

// export const AdminRegistrationModals = () => {
//   const {
//     patients = [],
//     doctors,
//     isPatientModalOpen,
//     setIsPatientModalOpen,
//     fetchPatients,
//     showToast,
//     logAudit,
//   } = useAdmin();

//   const fail = (title, parsed) => {
//     const toastMsg = parsed.status === 401 ? 'Token missing or expired. Please log in again.' : (parsed.message || 'Registration failed.');
//     showToast(title, toastMsg, 'warning');
//     const err = new Error(toastMsg);
//     err.fieldErrors = parsed.fieldErrors;
//     err.status = parsed.status;
//     throw err;
//   };

//   const registerPatient = async (patientData) => {
//     const payload = buildPatientRegistrationPayload(patientData);
//     try {
//       await adminService.registerPatient(payload);
//     } catch (error) {
//       const parsed = extractApiError(error, 'Could not register patient.');
//       showToast('Patient Registration Failed', parsed.message, 'warning');
//       const err = new Error(parsed.message);
//       err.fieldErrors = parsed.fieldErrors;
//       err.status = parsed.status;
//       throw err;
//     }
//     logAudit('Patient', 'Patient Registered', `Registered ${payload.fullName} with login '${payload.username}'.`);
//     showToast('Patient Registered Successfully', `${payload.fullName} registered with portal login '${payload.username}'.`);
//     fetchPatients();
//   };

//   // Department / Speciality dropdown: GET /doctors/specializations, loaded each time the form opens
//   const [specializations, setSpecializations] = useState([]);
//   useEffect(() => {
//     if (!isPatientModalOpen) return;
//     adminService.getSpecializations().then(setSpecializations).catch(() => setSpecializations([]));
//   }, [isPatientModalOpen]);

//   const value = {
//     isPatientModalOpen,
//     setIsPatientModalOpen,
//     registerPatient,
//     doctors: doctors.map(toDoctorOption),
//     specializations,
//     fetchDoctorsBySpecialization,
//     wardBeds: [], // ponytail: no ward/bed API for admin yet
//   };

//   return (
//     <HMSContext.Provider value={value}>
//       <PatientRegistrationModal />
//     </HMSContext.Provider>
//   );
// };



import React from 'react';
import adminService from '../services/adminService';
import { useAdmin } from '../context/AdminContext';

import {
  HMSContext,
  extractApiError,
  buildPatientRegistrationPayload,
  sanitizeApiErrorMessage,
} from '../../superadmin/context/HMSContext.jsx';

import { PatientRegistrationModal } from '../../superadmin/components/PatientRegistrationModal.jsx';

/**
 * Normalize doctor data so the shared PatientRegistrationModal
 * receives the format it expects.
 */
const toDoctorOption = (doctor = {}) => {
  const id =
    doctor.id ??
    doctor.doctorId ??
    doctor.DoctorId ??
    doctor.doctor_id ??
    doctor.doctorID;

  const firstName =
    doctor.first_name ??
    doctor.firstName ??
    doctor.FirstName ??
    '';

  const lastName =
    doctor.last_name ??
    doctor.lastName ??
    doctor.LastName ??
    '';

  const name =
    doctor.name ??
    doctor.DoctorName ??
    doctor.doctor_name ??
    `${firstName} ${lastName}`.trim();

  const specialization =
    doctor.specialization ??
    doctor.Specialization ??
    doctor.specialty ??
    doctor.speciality ??
    '';

  return {
    ...doctor,
    id: id != null ? String(id) : '',
    doctorId: id,
    name: name || (id != null ? `Doctor #${id}` : 'Unknown Doctor'),
    specialty: specialization,
    specialization,
    consultationFee:
      doctor.consultationFee ??
      doctor.consultation_fee ??
      doctor.ConsultationFee ??
      doctor.consultation_fee_amount ??
      '',
  };
};

export const AdminRegistrationModals = () => {
  const {
    patients = [],
    doctors = [],
    isPatientModalOpen,
    setIsPatientModalOpen,
    fetchPatients,
    showToast,
    logAudit,
  } = useAdmin();

  // Always provide arrays to the shared modal.
  const adminPatients = Array.isArray(patients)
    ? patients
    : [];

  const adminDoctors = Array.isArray(doctors)
    ? doctors
        .map(toDoctorOption)
        .filter(doctor => doctor.id)
    : [];

  /**
   * Patient registration handler.
   * The shared modal calls this function through useHMS().
   */
  const registerPatient = async patientData => {
    try {
      // Same payload builder as the Super Admin portal
      const payload = buildPatientRegistrationPayload(patientData);

      const response = await adminService?.registerPatient(payload);

      // Registration is successful only if the API resolves successfully.
      const patientName =
        payload?.fullName ||
        payload?.name ||
        patientData?.fullName ||
        patientData?.name ||
        'Patient';

      const username =
        payload?.username ||
        patientData?.username ||
        '';

      // Refresh patient records after successful registration.
      try {
        await fetchPatients?.();
      } catch (refreshError) {
        console.warn(
          'Patient registered successfully, but refreshing patient list failed:',
          refreshError
        );
      }

      // Audit log.
      logAudit?.(
        'Patient',
        'Patient Registered',
        `Registered ${patientName} with login '${username}'.`
      );

      // Success notification.
      showToast?.(
        'Patient Registered Successfully',
        `${patientName} registered successfully.`
      );

      return response;
    } catch (error) {
      const parsedError = extractApiError(
        error,
        'Could not register patient.'
      );

      const rawMessage =
        parsedError?.message ||
        error?.response?.data?.message ||
        error?.message ||
        'Patient registration failed.';
      const message = sanitizeApiErrorMessage(rawMessage, 'Patient registration failed. Please verify the entered details and try again.');

      showToast?.(
        'Patient Registration Failed',
        message,
        'warning'
      );

      // Preserve error information expected by the shared modal.
      const registrationError = new Error(message);

      registrationError.status =
        parsedError?.status ??
        error?.response?.status ??
        error?.status;

      registrationError.fieldErrors =
        parsedError?.fieldErrors ??
        error?.fieldErrors ??
        error?.response?.data?.fieldErrors ??
        {};

      registrationError.response = error?.response;

      throw registrationError;
    }
  };

  /**
   * Provide the context properties required by PatientRegistrationModal.
   */
  const adminHMSContextValue = {
    isPatientModalOpen,
    setIsPatientModalOpen,

    registerPatient,

    patients: adminPatients,
    doctors: adminDoctors,

    // Admin context does not necessarily expose ward beds.
    wardBeds: [],
  };

  return (
    <HMSContext.Provider value={adminHMSContextValue}>
      <PatientRegistrationModal />
    </HMSContext.Provider>
  );
};

export default AdminRegistrationModals;
