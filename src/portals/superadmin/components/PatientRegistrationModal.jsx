// import React, { useState, useEffect } from 'react';
// import {
//   X,
//   User,
//   UserPlus,
//   Users2,
//   HeartPulse,
//   AlertCircle,
//   CheckCircle2,
//   ShieldAlert,
//   Loader2,
// } from 'lucide-react';

// import { useHMS } from '../context/HMSContext.jsx';
// import { PhoneInput } from './PhoneInput.jsx';
// import { useFormValidation } from '../hooks/useFormValidation.js';
// import { PasswordInput } from './PasswordInput.jsx';
// import axiosInstance from '../../../axios/axios.js';
// import { HOSPITAL_DEPARTMENTS } from '../data/mockData.js';

// // ---------------------------------------------------------
// // Helper Functions
// // ---------------------------------------------------------

// const isSpecialtyMatch = (department, specialty) => {
//   if (!department || !specialty) return false;

//   const d = String(department).toLowerCase().trim();
//   const s = String(specialty).toLowerCase().trim();

//   if (d === s || d.includes(s) || s.includes(d)) {
//     return true;
//   }

//   const dWords = d.split(/[\s,&/]+/).filter(w => w.length > 2);
//   const sWords = s.split(/[\s,&/]+/).filter(w => w.length > 2);

//   return dWords.some(dw =>
//     sWords.some(sw =>
//       dw === sw ||
//       (
//         Math.min(dw.length, sw.length) >= 4 &&
//         (
//           dw.startsWith(sw.slice(0, 4)) ||
//           sw.startsWith(dw.slice(0, 4))
//         )
//       )
//     )
//   );
// };

// // Normalize different doctor API response formats.
// const formatDoctorList = (rawList = []) => {
//   if (!Array.isArray(rawList)) return [];

//   const mapped = rawList.map((doctor, index) => {
//     const id = String(
//       doctor.id ??
//       doctor.DoctorId ??
//       doctor.doctor_id ??
//       `unknown-${index}`
//     );

//     const firstName =
//       doctor.first_name ||
//       doctor.firstName ||
//       '';

//     const lastName =
//       doctor.last_name ||
//       doctor.lastName ||
//       '';

//     const fullName =
//       `${firstName} ${lastName}`.trim() ||
//       doctor.name ||
//       doctor.DoctorName ||
//       `Doctor #${id}`;

//     const specialization =
//       doctor.specialization ||
//       doctor.Specialization ||
//       doctor.specialty ||
//       '';

//     return {
//       ...doctor,
//       id,
//       name: fullName.startsWith('Dr.')
//         ? fullName
//         : `Dr. ${fullName}`,
//       specialization,
//       specialty: specialization,
//       consultationFee:
//         doctor.consultation_fee ??
//         doctor.consultationFee ??
//         doctor.ConsultationFee ??
//         '',
//     };
//   });

//   // Remove duplicate doctor records.
//   return [
//     ...new Map(
//       mapped.map(doctor => [doctor.id, doctor])
//     ).values(),
//   ];
// };

// // Handle different API response structures.
// const extractList = response => {
//   const data = response?.data;

//   if (Array.isArray(data)) return data;

//   if (Array.isArray(data?.data)) {
//     return data.data;
//   }

//   if (Array.isArray(data?.doctors)) {
//     return data.doctors;
//   }

//   if (Array.isArray(data?.patients)) {
//     return data.patients;
//   }

//   if (Array.isArray(data?.specializations)) {
//     return data.specializations;
//   }

//   return [];
// };

// // Extract patient phone number.
// const getPatientPhone = patient =>
//   String(
//     patient?.phone ||
//     patient?.Phone ||
//     patient?.mobile ||
//     patient?.mobileNumber ||
//     patient?.contactNumber ||
//     ''
//   ).replace(/\D/g, '').slice(-10);

// // Extract patient name.
// const getPatientFirstName = patient => {
//   const fullName =
//     patient?.fullName ||
//     patient?.full_name ||
//     patient?.name ||
//     '';

//   return String(
//     patient?.firstName ||
//     patient?.first_name ||
//     patient?.FirstName ||
//     fullName.split(' ')[0] ||
//     ''
//   ).trim().toLowerCase();
// };

// const getPatientLastName = patient => {
//   const fullName =
//     patient?.fullName ||
//     patient?.full_name ||
//     patient?.name ||
//     '';

//   return String(
//     patient?.lastName ??
//     patient?.last_name ??
//     patient?.LastName ??
//     fullName.split(' ').slice(1).join(' ') ??
//     ''
//   ).trim().toLowerCase();
// };

// // ---------------------------------------------------------
// // Patient Registration Modal
// // ---------------------------------------------------------

// export const PatientRegistrationModal = () => {
//   const {
//     isPatientModalOpen,
//     setIsPatientModalOpen,
//     registerPatient,
//     doctors: contextDoctors = [],
//     wardBeds = [],
//     patients: contextPatients = [],
//   } = useHMS();

//   // -------------------------------------------------------
//   // 1. Patient Personal Details
//   // -------------------------------------------------------

//   const [firstName, setFirstName] = useState('');
//   const [lastName, setLastName] = useState('');
//   const [phone, setPhone] = useState('');
//   const [email, setEmail] = useState('');
//   const [gender, setGender] = useState('Male');
//   const [dob, setDob] = useState('1990-01-01');
//   const [address, setAddress] = useState('');

//   // -------------------------------------------------------
//   // 2. Relative / Attendant Details
//   // -------------------------------------------------------

//   const [relativeName, setRelativeName] = useState('');
//   const [relativeRelation, setRelativeRelation] = useState('Spouse');
//   const [relativePhone, setRelativePhone] = useState('');

//   // -------------------------------------------------------
//   // 3. Clinical Details
//   // -------------------------------------------------------

//   const [bloodGroup, setBloodGroup] = useState('');

//   const [department, setDepartment] = useState('');
//   const [assignedDoctorId, setAssignedDoctorId] = useState('');

//   const [admissionType, setAdmissionType] = useState('OPD');
//   const [selectedBed, setSelectedBed] = useState('');

//   const [chiefComplaint, setChiefComplaint] = useState('');
//   const [allergies, setAllergies] = useState('');
//   const [medicalNotes, setMedicalNotes] = useState('');

//   // -------------------------------------------------------
//   // 4. Speciality and Doctor API State
//   // -------------------------------------------------------

//   const [specialityOptions, setSpecialityOptions] = useState(
//     HOSPITAL_DEPARTMENTS
//   );

//   const [doctorsList, setDoctorsList] = useState([]);

//   const [isLoadingSpecialities, setIsLoadingSpecialities] =
//     useState(false);

//   const [isLoadingDoctors, setIsLoadingDoctors] =
//     useState(false);

//   const [specialitiesError, setSpecialitiesError] =
//     useState(null);

//   const [doctorsError, setDoctorsError] =
//     useState(null);

//   // -------------------------------------------------------
//   // 5. Patient Portal Credentials
//   // -------------------------------------------------------

//   const [username, setUsername] = useState('');
//   const [password, setPassword] = useState('');
//   const [confirmPassword, setConfirmPassword] = useState('');

//   // Username availability check while typing (unchanged per PDF Section 3)
//   const [usernameMsg, setUsernameMsg] = useState('');
//   const [usernameTaken, setUsernameTaken] = useState(false);
//   const [isCheckingUsername, setIsCheckingUsername] =
//     useState(false);

//   // Live patient exists check (GET /patient-auth/patient-exists per PDF Section 2)
//   const [patientMsg, setPatientMsg] = useState('');
//   const [patientExists, setPatientExists] = useState(false);
//   const [isCheckingPatient, setIsCheckingPatient] = useState(false);



//   const [duplicatePatientError, setDuplicatePatientError] =
//     useState('');

//   const [isCheckingDuplicatePatient, setIsCheckingDuplicatePatient] =
//     useState(false);

//   // -------------------------------------------------------
//   // 7. Backend Errors and Submission
//   // -------------------------------------------------------

//   const [serverErrors, setServerErrors] = useState({});
//   const [isSubmitting, setIsSubmitting] = useState(false);

//   const clearServerError = field => {
//     setServerErrors(prev => {
//       if (!prev[field]) return prev;

//       const updated = { ...prev };
//       delete updated[field];

//       return updated;
//     });
//   };

//   // -------------------------------------------------------
//   // 8. Initial API Loading
//   // Fetch specialities and doctors when modal opens.
//   // -------------------------------------------------------

//   useEffect(() => {
//     if (!isPatientModalOpen) return;

//     let isMounted = true;

//     const loadInitialData = async () => {
//       // Fetch specialities.
//       setIsLoadingSpecialities(true);
//       setSpecialitiesError(null);

//       try {
//         const response = await axiosInstance.get(
//           '/doctors/specializations'
//         );

//         const rawSpecialities = extractList(response);

//         const formattedSpecialities = rawSpecialities
//           .map(item =>
//             typeof item === 'string'
//               ? item
//               : item?.specialization ||
//                 item?.name ||
//                 item?.specialty ||
//                 ''
//           )
//           .filter(Boolean);

//         if (
//           isMounted &&
//           formattedSpecialities.length > 0
//         ) {
//           setSpecialityOptions(formattedSpecialities);
//         }
//       } catch (error) {
//         console.warn(
//           'Failed to load specialities:',
//           error.message
//         );

//         if (isMounted) {
//           setSpecialitiesError(
//             error.response?.data?.message ||
//             'Unable to load specialities.'
//           );
//         }
//       } finally {
//         if (isMounted) {
//           setIsLoadingSpecialities(false);
//         }
//       }

//       // Fetch all doctors.
//       setIsLoadingDoctors(true);
//       setDoctorsError(null);

//       try {
//         const response = await axiosInstance.get('/doctors');

//         const formattedDoctors = formatDoctorList(
//           extractList(response)
//         );

//         if (isMounted) {
//           setDoctorsList(
//             formattedDoctors.length > 0
//               ? formattedDoctors
//               : formatDoctorList(contextDoctors)
//           );
//         }
//       } catch (error) {
//         console.warn(
//           'Failed to load doctors:',
//           error.message
//         );

//         if (isMounted) {
//           setDoctorsList(formatDoctorList(contextDoctors));
//           setDoctorsError(
//             'Unable to load doctors from server.'
//           );
//         }
//       } finally {
//         if (isMounted) {
//           setIsLoadingDoctors(false);
//         }
//       }
//     };

//     loadInitialData();

//     return () => {
//       isMounted = false;
//     };
//   }, [isPatientModalOpen, contextDoctors]);

//   // -------------------------------------------------------
//   // 9. Username Availability Check
//   // GET /patient-auth/username-available
//   // -------------------------------------------------------

//   useEffect(() => {
//     const trimmedUsername = username.trim();

//     if (trimmedUsername.length < 3) {
//       setUsernameMsg('');
//       setUsernameTaken(false);
//       setIsCheckingUsername(false);
//       return;
//     }

//     let isMounted = true;

//     setIsCheckingUsername(true);

//     const timer = setTimeout(async () => {
//       try {
//         const response = await axiosInstance.get(
//           '/patient-auth/username-available',
//           {
//             params: {
//               username: trimmedUsername,
//             },
//             skipAuth: true,
//           }
//         );

//         if (!isMounted) return;

//         const isAvailable = Boolean(
//           response.data?.data?.available ??
//           response.data?.available
//         );

//         setUsernameTaken(!isAvailable);

//         setUsernameMsg(
//           isAvailable
//             ? 'Username is available.'
//             : response.data?.message ||
//               'Username already exists.'
//         );
//       } catch (error) {
//         if (!isMounted) return;

//         if (error.response?.status === 422) {
//           setUsernameMsg('');
//           setUsernameTaken(false);
//         } else {
//           setUsernameMsg(
//             error.response?.data?.message ||
//             'Unable to verify username. Please try again.'
//           );

//           // Do not treat a network failure as proof
//           // that the username is already taken.
//           setUsernameTaken(false);
//         }
//       } finally {
//         if (isMounted) {
//           setIsCheckingUsername(false);
//         }
//       }
//     }, 500);

//     return () => {
//       isMounted = false;
//       clearTimeout(timer);
//     };
//   }, [username]);

//   // -------------------------------------------------------
//   // 10. Duplicate Patient Check
//   // Same First Name + Same Phone Number
//   // -------------------------------------------------------

//   useEffect(() => {
//     const trimmedFirst = firstName.trim().toLowerCase();
//     const trimmedLast = lastName.trim().toLowerCase();

//     const cleanDigits = phone
//       .replace(/\D/g, '')
//       .slice(-10);

//     if (
//       trimmedFirst.length < 2 ||
//       cleanDigits.length !== 10
//     ) {
//       setDuplicatePatientError('');
//       setIsCheckingDuplicatePatient(false);
//       return;
//     }

//     let isMounted = true;

//     setIsCheckingDuplicatePatient(true);

//     const timer = setTimeout(async () => {
//       try {
//         let knownPatients = [];

//         // Try live backend API.
//         try {
//           let apiResponse;

//           try {
//             apiResponse = await axiosInstance.get(
//               '/superadmin/patients',
//               {
//                 params: { pageSize: 100 },
//               }
//             );
//           } catch {
//             apiResponse = await axiosInstance.get(
//               '/admin-profile/patients',
//               {
//                 params: { pageSize: 100 },
//               }
//             );
//           }

//           knownPatients = extractList(apiResponse);
//         } catch (apiError) {
//           console.warn(
//             'Live patient check API error:',
//             apiError.message
//           );
//         }

//         // Merge context patients.
//         if (Array.isArray(contextPatients)) {
//           knownPatients = [
//             ...knownPatients,
//             ...contextPatients,
//           ];
//         }

//         // Local storage fallback.
//         try {
//           const stored = localStorage.getItem(
//             'lunar_patients_v2'
//           );

//           if (stored) {
//             const parsed = JSON.parse(stored);

//             if (Array.isArray(parsed)) {
//               knownPatients = [
//                 ...knownPatients,
//                 ...parsed,
//               ];
//             }
//           }
//         } catch (storageError) {
//           console.warn(
//             'Local patient storage read failed:',
//             storageError.message
//           );
//         }

//         if (!isMounted) return;

//         const isDuplicate = knownPatients.some(patient => {
//           if (!patient) return false;

//           const patientPhone = getPatientPhone(patient);

//           if (patientPhone !== cleanDigits) {
//             return false;
//           }

//           const patientFirst = getPatientFirstName(patient);
//           const patientLast = getPatientLastName(patient);

//           // Different first names are allowed.
//           if (patientFirst !== trimmedFirst) {
//             return false;
//           }

//           // If both last names exist, compare them.
//           if (trimmedLast && patientLast) {
//             return patientLast === trimmedLast;
//           }

//           return true;
//         });

//         if (isDuplicate) {
//           setDuplicatePatientError(
//             'A patient with this name and phone number already exists.'
//           );
//         } else {
//           setDuplicatePatientError('');
//         }
//       } catch (error) {
//         console.warn(
//           'Duplicate patient check failed:',
//           error.message
//         );
//       } finally {
//         if (isMounted) {
//           setIsCheckingDuplicatePatient(false);
//         }
//       }
//     }, 500);

//     return () => {
//       isMounted = false;
//       clearTimeout(timer);
//     };
//   }, [firstName, lastName, phone, contextPatients]);

//   // -------------------------------------------------------
//   // 11. Department Selection
//   // GET /doctors?specialization=...
//   // -------------------------------------------------------

//   const handleDepartmentChange = async event => {
//     const selectedDepartment = event.target.value;

//     setDepartment(selectedDepartment);
//     setAssignedDoctorId('');
//     setDoctorsError(null);

//     clearServerError('department');

//     if (!selectedDepartment) {
//       setIsLoadingDoctors(true);

//       try {
//         const response = await axiosInstance.get('/doctors');

//         setDoctorsList(
//           formatDoctorList(extractList(response))
//         );
//       } catch (error) {
//         setDoctorsList(formatDoctorList(contextDoctors));

//         console.warn(
//           'Failed to reload doctors:',
//           error.message
//         );
//       } finally {
//         setIsLoadingDoctors(false);
//       }

//       return;
//     }

//     setIsLoadingDoctors(true);

//     try {
//       const response = await axiosInstance.get(
//         '/doctors',
//         {
//           params: {
//             specialization: selectedDepartment,
//           },
//         }
//       );

//       const formattedDoctors = formatDoctorList(
//         extractList(response)
//       );

//       setDoctorsList(formattedDoctors);
//     } catch (error) {
//       console.warn(
//         'Failed to load doctors for speciality:',
//         error.message
//       );

//       const fallbackDoctors = formatDoctorList(
//         contextDoctors
//       ).filter(doctor =>
//         isSpecialtyMatch(
//           selectedDepartment,
//           doctor.specialization
//         )
//       );

//       setDoctorsList(fallbackDoctors);

//       setDoctorsError(
//         'Unable to load doctors for this department.'
//       );
//     } finally {
//       setIsLoadingDoctors(false);
//     }
//   };

//   // -------------------------------------------------------
//   // 12. Doctor Selection
//   // Automatically selects doctor's speciality.
//   // -------------------------------------------------------

//   const handleDoctorChange = event => {
//     const doctorId = event.target.value;

//     setAssignedDoctorId(doctorId);

//     if (!doctorId) return;

//     const selectedDoctor = doctorsList.find(
//       doctor => String(doctor.id) === String(doctorId)
//     );

//     if (selectedDoctor?.specialization) {
//       setDepartment(selectedDoctor.specialization);
//       clearServerError('department');
//     }
//   };

//   // -------------------------------------------------------
//   // 13. Age Calculation
//   // -------------------------------------------------------

//   const calculateAge = birthDate => {
//     if (!birthDate) return 0;

//     const birth = new Date(`${birthDate}T00:00:00`);
//     const today = new Date();

//     let age = today.getFullYear() - birth.getFullYear();

//     const monthDifference =
//       today.getMonth() - birth.getMonth();

//     if (
//       monthDifference < 0 ||
//       (
//         monthDifference === 0 &&
//         today.getDate() < birth.getDate()
//       )
//     ) {
//       age--;
//     }

//     return Math.max(0, age);
//   };

//   const todayStr = new Date().toISOString().split('T')[0];

//   // -------------------------------------------------------
//   // 14. Client-Side Validation
//   // -------------------------------------------------------

//   const clientErrors = {};

//   if (!firstName.trim()) {
//     clientErrors.firstName = 'First name is required';
//   } else if (duplicatePatientError) {
//     clientErrors.firstName = duplicatePatientError;
//   }

//   if (!gender) {
//     clientErrors.gender = 'Gender is required';
//   }

//   if (!dob) {
//     clientErrors.dob = 'Date of birth is required';
//   } else if (dob > todayStr) {
//     clientErrors.dob = 'Date of birth cannot be in the future';
//   }

//   if (!phone) {
//     clientErrors.phone = 'Contact phone number is required';
//   } else if (phone.replace(/\D/g, '').length !== 10) {
//     clientErrors.phone = 'Enter a valid 10-digit mobile number';
//   } else if (duplicatePatientError) {
//     clientErrors.phone = duplicatePatientError;
//   }

//   if (!email.trim()) {
//     clientErrors.email = 'Email address is required';
//   } else if (
//     !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
//   ) {
//     clientErrors.email = 'Enter a valid email address';
//   }

//   if (!address.trim()) {
//     clientErrors.address = 'Residential address is required';
//   }

//   if (!relativeName.trim()) {
//     clientErrors.relativeName =
//       'Accompanying relative / attendant name is required';
//   }

//   if (!relativePhone) {
//     clientErrors.relativePhone =
//       'Relative phone number is required';
//   } else if (
//     relativePhone.replace(/\D/g, '').length !== 10
//   ) {
//     clientErrors.relativePhone =
//       'Enter a valid 10-digit mobile number';
//   }

//   if (!bloodGroup) {
//     clientErrors.bloodGroup = 'Blood group is required';
//   }

//   if (!department.trim()) {
//     clientErrors.department =
//       'Department / Speciality is required';
//   }

//   if (!chiefComplaint.trim()) {
//     clientErrors.chiefComplaint =
//       'Reason for visit is required';
//   }

//   if (!username.trim()) {
//     clientErrors.username = 'Username is required';
//   } else if (
//     username.trim().length < 3 ||
//     username.trim().length > 50
//   ) {
//     clientErrors.username =
//       'Username must be 3-50 characters';
//   } else if (usernameTaken) {
//     clientErrors.username = 'Username already exists';
//   }

//   if (!password) {
//     clientErrors.password = 'Password is required';
//   } else if (
//     password.length < 6 ||
//     password.length > 128
//   ) {
//     clientErrors.password =
//       'Password must be 6-128 characters';
//   }

//   if (!confirmPassword) {
//     clientErrors.confirmPassword =
//       'Please confirm the password';
//   } else if (confirmPassword !== password) {
//     clientErrors.confirmPassword =
//       'Passwords do not match';
//   }

//   // -------------------------------------------------------
//   // 15. Form Validation Hook
//   // -------------------------------------------------------

//   const {
//     formRef,
//     errors,
//     markTouched,
//     markDirty,
//     attemptSubmit,
//   } = useFormValidation({
//     isOpen: isPatientModalOpen,
//     clientErrors,
//     serverErrors,
//   });

//   // -------------------------------------------------------
//   // 16. Form Validity
//   // -------------------------------------------------------

//   const isFormValid =
//     Boolean(firstName.trim()) &&
//     Boolean(gender) &&
//     Boolean(dob) &&
//     dob <= todayStr &&
//     phone.replace(/\D/g, '').length === 10 &&
//     Boolean(email.trim()) &&
//     /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) &&
//     Boolean(address.trim()) &&
//     Boolean(relativeName.trim()) &&
//     relativePhone.replace(/\D/g, '').length === 10 &&
//     Boolean(bloodGroup) &&
//     Boolean(department.trim()) &&
//     Boolean(chiefComplaint.trim()) &&
//     Boolean(username.trim()) &&
//     username.trim().length >= 3 &&
//     username.trim().length <= 50 &&
//     !usernameTaken &&
//     !isCheckingUsername &&
//     !isCheckingDuplicatePatient &&
//     !duplicatePatientError &&
//     Boolean(password) &&
//     password.length >= 6 &&
//     password.length <= 128 &&
//     confirmPassword === password &&
//     !isSubmitting;

//   // -------------------------------------------------------
//   // 17. Reset Form
//   // -------------------------------------------------------

//   const resetForm = () => {
//     setFirstName('');
//     setLastName('');
//     setPhone('');
//     setEmail('');
//     setGender('Male');
//     setDob('1990-01-01');
//     setAddress('');

//     setRelativeName('');
//     setRelativeRelation('Spouse');
//     setRelativePhone('');

//     setBloodGroup('');

//     setDepartment('');
//     setAssignedDoctorId('');

//     setAdmissionType('OPD');
//     setSelectedBed('');

//     setChiefComplaint('');
//     setAllergies('');
//     setMedicalNotes('');

//     setUsername('');
//     setPassword('');
//     setConfirmPassword('');

//     setUsernameMsg('');
//     setUsernameTaken(false);
//     setIsCheckingUsername(false);

//     setDuplicatePatientError('');
//     setIsCheckingDuplicatePatient(false);

//     setDoctorsList([]);
//     setDoctorsError(null);
//     setSpecialitiesError(null);

//     setIsLoadingDoctors(false);
//     setIsLoadingSpecialities(false);

//     setServerErrors({});
//   };

//   const handleClose = () => {
//     if (isSubmitting) return;

//     resetForm();
//     setIsPatientModalOpen(false);
//   };

//   // -------------------------------------------------------
//   // 18. Patient Registration Submission
//   // -------------------------------------------------------

//   const handleSubmit = async event => {
//     event.preventDefault();

//     if (isSubmitting) return;

//     setServerErrors({});

//     if (!attemptSubmit()) return;

//     if (
//       duplicatePatientError ||
//       isCheckingDuplicatePatient
//     ) {
//       setServerErrors({
//         firstName: duplicatePatientError,
//         phone: duplicatePatientError,
//         general: duplicatePatientError ||
//           'Please wait while duplicate patient verification completes.',
//       });

//       return;
//     }

//     if (usernameTaken || isCheckingUsername) {
//       setServerErrors({
//         username: usernameTaken
//           ? 'Username already exists. Please choose another username.'
//           : 'Please wait while username verification completes.',
//       });

//       return;
//     }

//     if (!isFormValid) return;

//     const selectedDoctor = doctorsList.find(
//       doctor =>
//         String(doctor.id) === String(assignedDoctorId)
//     );

//     // Keep numeric IDs numeric where possible.
//     const doctorIdToSubmit = assignedDoctorId
//       ? /^\d+$/.test(assignedDoctorId)
//         ? Number(assignedDoctorId)
//         : assignedDoctorId
//       : undefined;

//     const trimmedFirst = firstName.trim();
//     const trimmedLast = lastName.trim();

//     const combinedName =
//       `${trimmedFirst} ${trimmedLast}`.trim();

//     const cleanPhone = phone.replace(/\D/g, '').slice(-10);
//     const cleanRelativePhone = relativePhone
//       .replace(/\D/g, '')
//       .slice(-10);

//     const payload = {
//       firstName: trimmedFirst,
//       lastName: trimmedLast || undefined,

//       name: combinedName,
//       fullName: combinedName,

//       phone: `+91${cleanPhone}`,
//       email: email.trim(),

//       gender,
//       dob,
//       age: calculateAge(dob),

//       address: address.trim(),

//       relative: {
//         name: relativeName.trim(),
//         relationship: relativeRelation,
//         phone: `+91${cleanRelativePhone}`,
//       },

//       bloodGroup: bloodGroup || undefined,

//       department,

//       assignedDoctorId: doctorIdToSubmit,
//       doctorId: doctorIdToSubmit,

//       assignedDoctorName: selectedDoctor?.name,

//       admissionType,

//       wardBed:
//         admissionType === 'Inpatient'
//           ? selectedBed || undefined
//           : undefined,

//       status:
//         admissionType === 'Inpatient'
//           ? 'Admitted'
//           : admissionType === 'Emergency'
//             ? 'Critical'
//             : 'Active OPD',

//       chiefComplaint: chiefComplaint.trim(),

//       allergies: allergies.trim() || undefined,

//       medicalNotes: medicalNotes.trim() || undefined,

//       username: username.trim(),
//       password,
//     };

//     setIsSubmitting(true);

//     try {
//       await registerPatient(payload);

//       resetForm();
//       setIsPatientModalOpen(false);
//     } catch (error) {
//       console.error('Patient registration error:', error);

//       const status =
//         error.status ||
//         error.response?.status;

//       const message =
//         error.response?.data?.message ||
//         error.message ||
//         'Patient registration failed. Please try again.';

//       const backendFieldErrors =
//         error.fieldErrors ||
//         error.response?.data?.fieldErrors ||
//         {};

//       if (status === 401) {
//         setServerErrors({
//           general:
//             'Token missing or expired. Please log in again.',
//         });

//       } else if (status === 403) {
//         setServerErrors({
//           general: message || 'Role not allowed.',
//         });

//       } else if (status === 409) {
//         const lowerMessage = message.toLowerCase();

//         const updatedErrors = {
//           general: message,
//         };

//         if (lowerMessage.includes('username')) {
//           updatedErrors.username = message;
//           setUsernameTaken(true);
//           setUsernameMsg(message);
//         }

//         if (lowerMessage.includes('email')) {
//           updatedErrors.email = message;
//         }

//         if (
//           lowerMessage.includes('name and phone') ||
//           lowerMessage.includes('name and mobile') ||
//           lowerMessage.includes('patient with this name') ||
//           lowerMessage.includes('same name')
//         ) {
//           updatedErrors.firstName = message;
//           updatedErrors.phone = message;
//           setDuplicatePatientError(message);
//         } else if (
//           lowerMessage.includes('phone') ||
//           lowerMessage.includes('mobile')
//         ) {
//           updatedErrors.phone = message;
//         }

//         setServerErrors(updatedErrors);

//       } else if (status === 422) {
//         if (
//           backendFieldErrors &&
//           Object.keys(backendFieldErrors).length > 0
//         ) {
//           setServerErrors(backendFieldErrors);
//         } else {
//           setServerErrors({
//             general:
//               message ||
//               'Validation error. Please verify the form.',
//           });
//         }

//       } else {
//         setServerErrors({
//           ...backendFieldErrors,
//           general: message,
//         });
//       }
//     } finally {
//       setIsSubmitting(false);
//     }
//   };

//   // -------------------------------------------------------
//   // 19. Available Ward Beds
//   // -------------------------------------------------------

//   const availableBeds = wardBeds.filter(
//     bed => bed.status === 'Available'
//   );

//   // Do not render the modal when closed.
//   if (!isPatientModalOpen) return null;

//   // -------------------------------------------------------
//   // 20. UI
//   // -------------------------------------------------------

//   return (
//     <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">

//       <div className="relative w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col max-h-[calc(100dvh-2rem)] overflow-hidden my-auto">

//         {/* Header */}

//         <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-900 text-white border-b border-slate-800 shrink-0">

//           <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">

//             <div className="w-8 sm:w-9 h-8 sm:h-9 rounded-xl bg-teal-600 flex items-center justify-center text-white shrink-0">
//               <UserPlus className="w-4 sm:w-5 h-4 sm:h-5" />
//             </div>

//             <div className="min-w-0">
//               <h2 className="text-sm sm:text-base font-bold text-white leading-tight truncate">
//                 Patient Registration · Lunar Hospitals
//               </h2>

//               <p className="text-[11px] sm:text-xs text-slate-300 truncate">
//                 Super Admin Clinical Intake Console (India Facility)
//               </p>
//             </div>

//           </div>

//           <button
//             type="button"
//             onClick={handleClose}
//             disabled={isSubmitting}
//             className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shrink-0 disabled:opacity-50"
//           >
//             <X className="w-5 h-5" />
//           </button>

//         </div>

//         {/* Form */}

//         <form
//           ref={formRef}
//           noValidate
//           onSubmit={handleSubmit}
//           onBlur={markTouched}
//           onChange={markDirty}
//           className="p-4 sm:p-6 space-y-5 sm:space-y-6 max-h-[82vh] overflow-y-auto"
//         >

//           {/* General Error */}

//           {errors.general && (
//             <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">

//               <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />

//               <div>
//                 <p className="font-bold">
//                   Registration Alert
//                 </p>

//                 <p className="text-[11px] mt-0.5 text-rose-700">
//                   {errors.general}
//                 </p>
//               </div>

//             </div>
//           )}

//           {/* ============================================= */}
//           {/* SECTION 1: PATIENT PERSONAL DETAILS */}
//           {/* ============================================= */}

//           <div>

//             <div className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-100">

//               <User className="w-4 h-4 text-teal-700" />

//               <span className="text-xs font-bold text-teal-800 uppercase tracking-wider">
//                 1. Patient Personal Details
//               </span>

//             </div>

//             <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">

//               {/* First Name */}

//               <div>
//                 <label className="block text-xs font-semibold text-slate-800 mb-1">
//                   First Name <span className="text-rose-500">*</span>
//                 </label>

//                 <input
//                   type="text"
//                   name="firstName"
//                   required
//                   placeholder="e.g. Ramesh"
//                   value={firstName}
//                   onChange={(e) => {
//                     setFirstName(e.target.value);
//                     if (errors.firstName) setErrors((prev) => ({ ...prev, firstName: '' }));

//                   }}
//                   className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
//                     errors.firstName
//                       ? 'border-rose-400 bg-rose-50/20'
//                       : 'border-slate-200 focus:border-teal-600'
//                   }`}
//                 />
//                 {(errors.firstName || (patientExists && patientMsg)) && <p className="text-[11px] text-rose-500 mt-1">{errors.firstName || patientMsg}</p>}
//               </div>

//               {/* Last Name */}

//               <div>
//                 <label className="block text-xs font-semibold text-slate-800 mb-1">
//                   Last Name
//                 </label>

//                 <input
//                   type="text"
//                   name="lastName"
//                   placeholder="e.g. Sharma"
//                   value={lastName}
//                   onChange={(e) => { setLastName(e.target.value);  }}
//                   className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
//                 />
//               </div>

//               {/* Gender */}

//               <div>
//                 <label className="block text-xs font-semibold text-slate-800 mb-1">
//                   Gender <span className="text-rose-500">*</span>
//                 </label>

//                 <select
//                   name="gender"
//                   value={gender}
//                   onChange={event => {
//                     setGender(event.target.value);
//                     clearServerError('gender');
//                   }}
//                   className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
//                 >
//                   <option value="Male">Male</option>
//                   <option value="Female">Female</option>
//                   <option value="Other">Other</option>
//                 </select>

//                 {errors.gender && (
//                   <p className="text-[11px] text-rose-500 mt-1">
//                     {errors.gender}
//                   </p>
//                 )}
//               </div>

//               {/* Date of Birth */}

//               <div>
//                 <label className="block text-xs font-semibold text-slate-800 mb-1">
//                   Date of Birth <span className="text-rose-500">*</span>
//                 </label>

//                 <input
//                   type="date"
//                   name="dob"
//                   required
//                   max={todayStr}
//                   value={dob}
//                   onChange={event => {
//                     setDob(event.target.value);
//                     clearServerError('dob');
//                   }}
//                   className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
//                     errors.dob
//                       ? 'border-rose-400 bg-rose-50/20'
//                       : 'border-slate-200 focus:border-teal-600'
//                   }`}
//                 />

//                 {errors.dob && (
//                   <p className="text-[11px] text-rose-500 mt-1">
//                     {errors.dob}
//                   </p>
//                 )}

//                 <p className="text-[11px] text-slate-400 mt-0.5">
//                   Calculated Age: {calculateAge(dob)} years
//                 </p>
//               </div>

//               {/* Contact Phone */}

//               <div>
//                 <label className="block text-xs font-semibold text-slate-800 mb-1">
//                   Contact Phone Number (+91) <span className="text-rose-500">*</span>
//                 </label>

//                 <PhoneInput
//                   name="phone"
//                   value={phone}
//                   onChange={digits => {
//                     setPhone(digits);
//                     clearServerError('phone');
//                     clearServerError('general');
//                     setDuplicatePatientError('');
//                   }}
//                   error={errors.phone || (patientExists ? patientMsg : '')}
//                   bgClassName="bg-white"
//                 />

//                 {errors.phone && (
//                   <p className="text-[11px] text-rose-500 mt-1">
//                     {errors.phone}
//                   </p>
//                 )}
//               </div>

//               {/* Email */}

//               <div>
//                 <label className="block text-xs font-semibold text-slate-800 mb-1">
//                   Email Address <span className="text-rose-500">*</span>
//                 </label>

//                 <input
//                   type="email"
//                   name="email"
//                   required
//                   placeholder="patient@gmail.com"
//                   value={email}
//                   onChange={event => {
//                     setEmail(event.target.value);
//                     clearServerError('email');
//                   }}
//                   className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
//                     errors.email
//                       ? 'border-rose-400 bg-rose-50/20'
//                       : 'border-slate-200 focus:border-teal-600'
//                   }`}
//                 />

//                 {errors.email && (
//                   <p className="text-[11px] text-rose-500 mt-1">
//                     {errors.email}
//                   </p>
//                 )}
//               </div>

//               {/* Address */}

//               <div className="sm:col-span-3">
//                 <label className="block text-xs font-semibold text-slate-800 mb-1">
//                   Residential Address (India) <span className="text-rose-500">*</span>
//                 </label>

//                 <input
//                   type="text"
//                   name="address"
//                   required
//                   placeholder="#142, 12th Main, Indiranagar, Bengaluru, Karnataka 560038"
//                   value={address}
//                   onChange={event => {
//                     setAddress(event.target.value);
//                     clearServerError('address');
//                   }}
//                   className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
//                     errors.address
//                       ? 'border-rose-400 bg-rose-50/20'
//                       : 'border-slate-200 focus:border-teal-600'
//                   }`}
//                 />

//                 {errors.address && (
//                   <p className="text-[11px] text-rose-500 mt-1">
//                     {errors.address}
//                   </p>
//                 )}
//               </div>

//             </div>
//           </div>

//           {/* ============================================= */}
//           {/* SECTION 2: RELATIVE DETAILS */}
//           {/* ============================================= */}

//           <div className="p-4 bg-teal-50/40 rounded-xl border border-teal-100">

//             <div className="flex items-center gap-2 pb-2 mb-3 border-b border-teal-100/60">

//               <Users2 className="w-4 h-4 text-teal-700" />

//               <span className="text-xs font-bold text-teal-800 uppercase tracking-wider">
//                 2. Accompanying Relative / Attendant Details
//               </span>

//             </div>

//             <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">

//               {/* Relative Name */}

//               <div>
//                 <label className="block text-xs font-semibold text-slate-800 mb-1">
//                   Relative Person Name <span className="text-rose-500">*</span>
//                 </label>

//                 <input
//                   type="text"
//                   name="relativeName"
//                   required
//                   placeholder="e.g. Sunita Sharma"
//                   value={relativeName}
//                   onChange={event => {
//                     setRelativeName(event.target.value);
//                     clearServerError('relativeName');
//                   }}
//                   className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
//                     errors.relativeName
//                       ? 'border-rose-400 bg-rose-50/20'
//                       : 'border-slate-200 focus:border-teal-600'
//                   }`}
//                 />

//                 {errors.relativeName && (
//                   <p className="text-[11px] text-rose-500 mt-1">
//                     {errors.relativeName}
//                   </p>
//                 )}
//               </div>

//               {/* Relationship */}

//               <div>
//                 <label className="block text-xs font-semibold text-slate-800 mb-1">
//                   Relationship to Patient <span className="text-rose-500">*</span>
//                 </label>

//                 <select
//                   value={relativeRelation}
//                   onChange={event =>
//                     setRelativeRelation(event.target.value)
//                   }
//                   className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
//                 >
//                   <option value="Spouse">Spouse</option>
//                   <option value="Father">Father</option>
//                   <option value="Mother">Mother</option>
//                   <option value="Son">Son</option>
//                   <option value="Daughter">Daughter</option>
//                   <option value="Brother">Brother</option>
//                   <option value="Sister">Sister</option>
//                   <option value="Legal Guardian">Legal Guardian</option>
//                   <option value="Friend / Caregiver">Friend / Caregiver</option>
//                   <option value="Other Relative">Other Relative</option>
//                 </select>
//               </div>

//               {/* Relative Phone */}

//               <div>
//                 <label className="block text-xs font-semibold text-slate-800 mb-1">
//                   Relative Phone (+91) <span className="text-rose-500">*</span>
//                 </label>

//                 <PhoneInput
//                   name="relativePhone"
//                   value={relativePhone}
//                   onChange={digits => {
//                     setRelativePhone(digits);
//                     clearServerError('relativePhone');
//                   }}
//                   error={errors.relativePhone}
//                   bgClassName="bg-white"
//                 />

//                 {errors.relativePhone && (
//                   <p className="text-[11px] text-rose-500 mt-1">
//                     {errors.relativePhone}
//                   </p>
//                 )}
//               </div>

//             </div>
//           </div>

//           {/* ============================================= */}
//           {/* SECTION 3: CLINICAL DETAILS */}
//           {/* ============================================= */}

//           <div>

//             <div className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-100">

//               <HeartPulse className="w-4 h-4 text-teal-700" />

//               <span className="text-xs font-bold text-teal-800 uppercase tracking-wider">
//                 3. Clinical Intake & Blood Group
//               </span>

//             </div>

//             <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">

//               {/* Blood Group */}

//               <div>
//                 <label className="block text-xs font-semibold text-slate-700 mb-1">
//                   Blood Group <span className="text-rose-500">*</span>
//                 </label>

//                 <select
//                   name="bloodGroup"
//                   value={bloodGroup}
//                   onChange={event => {
//                     setBloodGroup(event.target.value);
//                     clearServerError('bloodGroup');
//                   }}
//                   className={`w-full px-3 py-2 text-xs bg-slate-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 font-medium ${
//                     errors.bloodGroup
//                       ? 'border-rose-400 bg-rose-50/20'
//                       : 'border-slate-200 focus:border-teal-600'
//                   }`}
//                 >
//                   <option value="">-- Select Blood Group --</option>
//                   <option value="A+">A+ (A Positive)</option>
//                   <option value="A-">A- (A Negative)</option>
//                   <option value="B+">B+ (B Positive)</option>
//                   <option value="B-">B- (B Negative)</option>
//                   <option value="AB+">AB+ (AB Positive)</option>
//                   <option value="AB-">AB- (AB Negative)</option>
//                   <option value="O+">O+ (O Positive)</option>
//                   <option value="O-">O- (O Negative)</option>
//                 </select>

//                 {errors.bloodGroup && (
//                   <p className="text-[11px] text-rose-500 mt-1">
//                     {errors.bloodGroup}
//                   </p>
//                 )}
//               </div>

//               {/* Department */}

//               <div>

//                 <div className="flex items-center justify-between mb-1">

//                   <label className="block text-xs font-semibold text-slate-700">
//                     Department / Speciality <span className="text-rose-500">*</span>
//                   </label>

//                   {isLoadingSpecialities && (
//                     <span className="text-[10px] text-teal-600 flex items-center gap-1 font-medium">
//                       <Loader2 className="w-3 h-3 animate-spin" />
//                       Loading...
//                     </span>
//                   )}

//                 </div>

//                 <select
//                   name="department"
//                   value={department}
//                   onChange={handleDepartmentChange}
//                   disabled={isLoadingSpecialities}
//                   required
//                   className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
//                     errors.department
//                       ? 'border-rose-400'
//                       : 'border-slate-200 focus:border-teal-600'
//                   }`}
//                 >
//                   <option value="">
//                     -- Select Department / Speciality --
//                   </option>

//                   {specialityOptions.map((speciality, index) => (
//                     <option
//                       key={`${speciality}-${index}`}
//                       value={speciality}
//                     >
//                       {speciality}
//                     </option>
//                   ))}

//                 </select>

//                 {errors.department && (
//                   <p className="text-[11px] text-rose-500 mt-1">
//                     {errors.department}
//                   </p>
//                 )}

//                 {specialitiesError && (
//                   <p className="text-[10px] text-amber-600 mt-1">
//                     {specialitiesError} Using available departments.
//                   </p>
//                 )}

//               </div>

//               {/* Attending Doctor */}

//               <div>

//                 <div className="flex items-center justify-between mb-1">

//                   <label className="block text-xs font-semibold text-slate-700">
//                     Attending Doctor
//                   </label>

//                   {isLoadingDoctors && (
//                     <span className="text-[10px] text-teal-600 flex items-center gap-1 font-medium">
//                       <Loader2 className="w-3 h-3 animate-spin" />
//                       Fetching...
//                     </span>
//                   )}

//                 </div>

//                 <select
//                   name="assignedDoctorId"
//                   value={assignedDoctorId}
//                   onChange={handleDoctorChange}
//                   disabled={isLoadingDoctors}
//                   className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
//                 >
//                   <option value="">
//                     -- Assign Doctor (or leave for triage) --
//                   </option>

//                   {doctorsList.map(doctor => (
//                     <option
//                       key={doctor.id}
//                       value={doctor.id}
//                     >
//                       {doctor.name}
//                       {doctor.specialization
//                         ? ` — ${doctor.specialization}`
//                         : ''}
//                       {doctor.consultationFee
//                         ? ` — ₹${doctor.consultationFee}`
//                         : ''}
//                     </option>
//                   ))}

//                 </select>

//                 {doctorsError && (
//                   <p className="text-[10px] text-amber-600 mt-1">
//                     {doctorsError}
//                   </p>
//                 )}

//               </div>

//               {/* Admission Type */}

//               <div>
//                 <label className="block text-xs font-semibold text-slate-700 mb-1">
//                   Admission Type <span className="text-rose-500">*</span>
//                 </label>

//                 <select
//                   value={admissionType}
//                   onChange={event => {
//                     setAdmissionType(event.target.value);
//                     setSelectedBed('');
//                   }}
//                   className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
//                 >
//                   <option value="OPD">Outpatient (OPD)</option>
//                   <option value="Inpatient">Inpatient Admission (IPD)</option>
//                   <option value="Emergency">Trauma / Emergency Admission</option>
//                 </select>
//               </div>

//               {/* Ward Bed */}

//               {admissionType === 'Inpatient' && (
//                 <div className="sm:col-span-2">

//                   <label className="block text-xs font-semibold text-slate-700 mb-1">
//                     Allocate Ward Bed (Available: {availableBeds.length} beds)
//                   </label>

//                   <select
//                     value={selectedBed}
//                     onChange={event =>
//                       setSelectedBed(event.target.value)
//                     }
//                     className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 font-mono"
//                   >
//                     <option value="">
//                       -- Select Available Ward Bed --
//                     </option>

//                     {availableBeds.map(bed => (
//                       <option
//                         key={bed.id}
//                         value={`${bed.ward} - ${bed.bedNumber}`}
//                       >
//                         {bed.ward} — Bed #{bed.bedNumber} (Sanitized)
//                       </option>
//                     ))}

//                   </select>

//                   {availableBeds.length === 0 && (
//                     <p className="text-[11px] text-rose-500 mt-1">
//                       No available beds at the moment.
//                     </p>
//                   )}

//                 </div>
//               )}

//               {/* Chief Complaint */}

//               <div className="sm:col-span-3">

//                 <label className="block text-xs font-semibold text-slate-700 mb-1">
//                   Reason for Visit <span className="text-rose-500">*</span>
//                 </label>

//                 <textarea
//                   rows={2}
//                   name="chiefComplaint"
//                   required
//                   placeholder="Primary clinical symptoms, duration, acute triage severity..."
//                   value={chiefComplaint}
//                   onChange={event => {
//                     setChiefComplaint(event.target.value);
//                     clearServerError('chiefComplaint');
//                   }}
//                   className={`w-full px-3 py-2 text-xs bg-slate-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
//                     errors.chiefComplaint
//                       ? 'border-rose-400 bg-rose-50/20'
//                       : 'border-slate-200 focus:border-teal-600'
//                   }`}
//                 />

//                 {errors.chiefComplaint && (
//                   <p className="text-[11px] text-rose-500 mt-1">
//                     {errors.chiefComplaint}
//                   </p>
//                 )}

//               </div>

//               {/* Allergies */}

//               <div className="sm:col-span-3">

//                 <label className="block text-xs font-semibold text-slate-700 mb-1">
//                   Known Drug Allergies / Sensitivities
//                 </label>

//                 <input
//                   type="text"
//                   placeholder="e.g. Penicillin, Paracetamol, Latex (or type 'None')"
//                   value={allergies}
//                   onChange={event =>
//                     setAllergies(event.target.value)
//                   }
//                   className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
//                 />

//               </div>

//               {/* Medical Notes */}

//               <div className="sm:col-span-3">

//                 <label className="block text-xs font-semibold text-slate-700 mb-1">
//                   Additional Medical Notes
//                 </label>

//                 <textarea
//                   rows={2}
//                   placeholder="Additional medical history or clinical observations..."
//                   value={medicalNotes}
//                   onChange={event =>
//                     setMedicalNotes(event.target.value)
//                   }
//                   className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
//                 />

//               </div>

//             </div>
//           </div>

//           {/* ============================================= */}
//           {/* SECTION 4: PATIENT PORTAL CREDENTIALS */}
//           {/* ============================================= */}

//           <div className="p-4 bg-slate-900/[0.03] rounded-xl border border-slate-200">

//             <div className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-200">

//               <ShieldAlert className="w-4 h-4 text-teal-700" />

//               <span className="text-xs font-bold text-teal-900 uppercase tracking-wider">
//                 4. Patient Registration
//               </span>

//             </div>

//             <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">

//               {/* Username */}

//               <div>

//                 <label className="block text-xs font-semibold text-slate-700 mb-1">
//                   Username <span className="text-rose-500">*</span>
//                 </label>

//                 <div className="relative">

//                   <input
//                     type="text"
//                     name="username"
//                     required
//                     minLength={3}
//                     maxLength={50}
//                     placeholder="e.g. ramesh.sharma"
//                     value={username}
//                     onChange={event => {
//                       setUsername(event.target.value);
//                       clearServerError('username');
//                     }}
//                     className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
//                       errors.username || usernameTaken
//                         ? 'border-rose-400 bg-rose-50/20'
//                         : usernameMsg && !usernameTaken
//                           ? 'border-emerald-500 bg-emerald-50/20'
//                           : 'border-slate-200 focus:border-teal-600'
//                     }`}
//                   />

//                   {isCheckingUsername && (
//                     <span className="absolute right-3 top-2.5 text-[10px] text-slate-400 animate-pulse">
//                       Checking...
//                     </span>
//                   )}

//                 </div>

//                 {errors.username ? (
//                   <p className="text-[11px] text-rose-500 mt-1">
//                     {errors.username}
//                   </p>
//                 ) : usernameMsg ? (
//                   <p
//                     className={`text-[11px] mt-1 font-medium ${
//                       usernameTaken
//                         ? 'text-rose-600'
//                         : 'text-emerald-600'
//                     }`}
//                   >
//                     {usernameMsg}
//                   </p>
//                 ) : null}

//               </div>

//               {/* Password */}

//               <div>

//                 <label className="block text-xs font-semibold text-slate-700 mb-1">
//                   Password <span className="text-rose-500">*</span>
//                 </label>

//                 <PasswordInput
//                   name="password"
//                   required
//                   placeholder="Min. 6 characters"
//                   value={password}
//                   onChange={event => {
//                     setPassword(event.target.value);
//                     clearServerError('password');
//                   }}
//                   className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
//                     errors.password
//                       ? 'border-rose-400 bg-rose-50/20'
//                       : 'border-slate-200 focus:border-teal-600'
//                   }`}
//                 />

//                 {errors.password && (
//                   <p className="text-[11px] text-rose-500 mt-1">
//                     {errors.password}
//                   </p>
//                 )}

//               </div>

//               {/* Confirm Password */}

//               <div>

//                 <label className="block text-xs font-semibold text-slate-700 mb-1">
//                   Confirm Password <span className="text-rose-500">*</span>
//                 </label>

//                 <PasswordInput
//                   name="confirmPassword"
//                   required
//                   placeholder="Re-enter password"
//                   value={confirmPassword}
//                   onChange={event => {
//                     setConfirmPassword(event.target.value);
//                     clearServerError('confirmPassword');
//                   }}
//                   className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
//                     errors.confirmPassword
//                       ? 'border-rose-400 bg-rose-50/20'
//                       : 'border-slate-200 focus:border-teal-600'
//                   }`}
//                 />

//                 {errors.confirmPassword && (
//                   <p className="text-[11px] text-rose-500 mt-1">
//                     {errors.confirmPassword}
//                   </p>
//                 )}

//               </div>

//             </div>
//           </div>

//           {/* ============================================= */}
//           {/* ACTION BUTTONS */}
//           {/* ============================================= */}

//           <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-4 border-t border-slate-100 shrink-0">

//             <button
//               type="button"
//               onClick={handleClose}
//               disabled={isSubmitting}
//               className="w-full sm:w-auto px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors disabled:opacity-50 cursor-pointer text-center"
//             >
//               Cancel
//             </button>

//             <button
//               type="submit"
//               disabled={
//                 isSubmitting ||
//                 usernameTaken ||
//                 isCheckingUsername ||
//                 Boolean(duplicatePatientError) ||
//                 isCheckingDuplicatePatient ||
//                 !isFormValid
//               }
//               className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
//             >

//               {isSubmitting ? (
//                 <>
//                   <Loader2 className="w-4 h-4 animate-spin" />
//                   Registering...
//                 </>
//               ) : (
//                 <>
//                   <CheckCircle2 className="w-4 h-4" />
//                   Register Patient
//                 </>
//               )}

//             </button>

//           </div>

//         </form>

//       </div>
//     </div>
//   );
// };

// export default PatientRegistrationModal;



// import React, { useState, useEffect, useMemo } from 'react';
// import {
//   X,
//   User,
//   UserPlus,
//   HeartPulse,
//   Users2,
//   Calendar,
//   Phone,
//   Mail,
//   MapPin,
//   AlertCircle,
//   CheckCircle2,
//   BedDouble,
//   ShieldAlert
// } from 'lucide-react';
// import { useHMS } from '../context/HMSContext.jsx';
// import { HOSPITAL_DEPARTMENTS } from '../data/mockData.js';
// import { PhoneInput } from './PhoneInput.jsx';
// import { useFormValidation } from '../hooks/useFormValidation.js';
// import { PasswordInput } from './PasswordInput.jsx';
// import { Autocomplete } from './Autocomplete.jsx';
// import axiosInstance from '../../../axios/axios.js';

// // Matches department and doctor specialty flexibly (exact, substring, or token/prefix matching)
// const isSpecialtyMatch = (dept, specialty) => {
//   if (!dept || !specialty) return false;
//   const d = String(dept).toLowerCase().trim();
//   const s = String(specialty).toLowerCase().trim();
//   if (d === s) return true;
//   if (d.includes(s) || s.includes(d)) return true;

//   const dWords = d.split(/[\s,&/]+/).filter((w) => w.length > 2);
//   const sWords = s.split(/[\s,&/]+/).filter((w) => w.length > 2);

//   return dWords.some((dw) =>
//     sWords.some((sw) => {
//       if (dw === sw) return true;
//       const minLen = Math.min(dw.length, sw.length);
//       if (minLen >= 4 && (dw.startsWith(sw.slice(0, 4)) || sw.startsWith(dw.slice(0, 4)))) {
//         return true;
//       }
//       return false;
//     })
//   );
// };

// // Deduplicate doctors by id helper as requested in backend integration notes
// const dedupe = (list) => [...new Map((list || []).map((d) => [String(d.id ?? d.DoctorId ?? ''), d])).values()];

// // Normalize doctor fields from API (handles both backend live format and internal store format)
// const formatDoctorList = (rawList) => {
//   if (!Array.isArray(rawList)) return [];
//   const mapped = rawList.map((d) => {
//     const id = String(d.id ?? d.DoctorId ?? '');
//     const firstName = d.first_name || d.firstName || '';
//     const lastName = d.last_name || d.lastName || '';
//     const fullName = (firstName || lastName)
//       ? `${firstName} ${lastName}`.trim()
//       : (d.name || d.DoctorName || (id ? `Doctor #${id}` : 'Doctor'));
//     const name = fullName.startsWith('Dr.') ? fullName : `Dr. ${fullName}`;
//     const specialization = d.specialization || d.Specialization || d.specialty || '';
//     const consultationFee = d.consultation_fee ?? d.consultationFee ?? d.ConsultationFee ?? '';
//     return {
//       ...d,
//       id,
//       name,
//       specialization,
//       specialty: specialization,
//       consultationFee
//     };
//   });
//   return dedupe(mapped);
// };

// export const PatientRegistrationModal = () => {
//   const {
//     isPatientModalOpen,
//     setIsPatientModalOpen,
//     registerPatient,
//     doctors: contextDoctors,
//     wardBeds,
//     patients: contextPatients = []
//   } = useHMS();

//   // Form State
//   const [firstName, setFirstName] = useState('');
//   const [lastName, setLastName] = useState('');
//   const [phone, setPhone] = useState('');
//   const [email, setEmail] = useState('');
//   const [gender, setGender] = useState('Male');
//   const [dob, setDob] = useState('1990-01-01');
//   const [address, setAddress] = useState('');

//   // Relative / Attendant person coming with patient
//   const [relativeName, setRelativeName] = useState('');
//   const [relativeRelation, setRelativeRelation] = useState('Spouse');
//   const [relativePhone, setRelativePhone] = useState('');

//   // Blood group (Optional to fill)
//   const [bloodGroup, setBloodGroup] = useState('');

//   // Clinical & Dropdowns State
//   const [specialityOptions, setSpecialityOptions] = useState(HOSPITAL_DEPARTMENTS);
//   const [doctorsList, setDoctorsList] = useState([]);
//   const [isLoadingDoctors, setIsLoadingDoctors] = useState(false);
//   const [department, setDepartment] = useState('');
//   const [assignedDoctorId, setAssignedDoctorId] = useState('');
//   const [admissionType, setAdmissionType] = useState('OPD');
//   const [selectedBed, setSelectedBed] = useState('');
//   const [chiefComplaint, setChiefComplaint] = useState('');
//   const [allergies, setAllergies] = useState('');
//   const [medicalNotes, setMedicalNotes] = useState('');

//   // Patient portal login credentials
//   const [username, setUsername] = useState('');
//   const [password, setPassword] = useState('');
//   const [confirmPassword, setConfirmPassword] = useState('');

//   // Username availability check while typing (unchanged per PDF Section 3)
//   const [usernameMsg, setUsernameMsg] = useState('');
//   const [usernameTaken, setUsernameTaken] = useState(false);
//   const [isCheckingUsername, setIsCheckingUsername] = useState(false);

//   // Live patient exists check (GET /patient-auth/patient-exists per PDF Section 2)
//   const [patientMsg, setPatientMsg] = useState('');
//   const [patientExists, setPatientExists] = useState(false);
//   const [isCheckingPatient, setIsCheckingPatient] = useState(false);



//   // Backend (server-side) field errors
//   const [serverErrors, setErrors] = useState({});
//   const [isSubmitting, setIsSubmitting] = useState(false);

//   // 1. Initial Load when Form opens: Load specialities and all doctors (GET /doctors)
//   useEffect(() => {
//     if (!isPatientModalOpen) return;

//     let isMounted = true;

//     const loadInitialData = async () => {
//       // Load specialities from GET /doctors/specializations
//       try {
//         const specRes = await axiosInstance.get('/doctors/specializations');
//         const rawSpecs = specRes.data?.data || specRes.data || [];
//         if (Array.isArray(rawSpecs) && rawSpecs.length > 0) {
//           const specs = rawSpecs
//             .map((s) => (typeof s === 'string' ? s : s?.specialization || s?.name || s?.specialty || ''))
//             .filter(Boolean);
//           if (specs.length > 0 && isMounted) {
//             setSpecialityOptions(specs);
//           }
//         }
//       } catch (err) {
//         console.warn('Could not load /doctors/specializations, using fallback:', err.message);
//       }

//       // Load all doctors from GET /doctors
//       try {
//         if (isMounted) setIsLoadingDoctors(true);
//         const docRes = await axiosInstance.get('/doctors');
//         const rawDocs = docRes.data?.data || docRes.data || [];
//         const formatted = formatDoctorList(rawDocs);
//         if (isMounted) {
//           setDoctorsList(formatted.length > 0 ? formatted : formatDoctorList(contextDoctors));
//         }
//       } catch (err) {
//         console.warn('Could not load /doctors, using context fallback:', err.message);
//         if (isMounted) setDoctorsList(formatDoctorList(contextDoctors));
//       } finally {
//         if (isMounted) setIsLoadingDoctors(false);
//       }
//     };

//     loadInitialData();

//     return () => {
//       isMounted = false;
//     };
//   }, [isPatientModalOpen, contextDoctors]);

//   // 2. Username availability check while typing (debounced 500ms, GET /patient-auth/username-available)
//   useEffect(() => {
//     const trimmed = username.trim();
//     if (trimmed.length < 3) {
//       setUsernameMsg('');
//       setUsernameTaken(false);
//       setIsCheckingUsername(false);
//       return;
//     }

//     setIsCheckingUsername(true);
//     const t = setTimeout(async () => {
//       try {
//         const r = await axiosInstance.get('/patient-auth/username-available', {
//           params: { username: trimmed },
//           skipAuth: true
//         });
//         const isAvail = Boolean(r.data?.data?.available);
//         setUsernameMsg(isAvail ? 'Username is available.' : (r.data?.message || 'Username already exists.'));
//         setUsernameTaken(!isAvail);
//       } catch (err) {
//         if (err.response?.status === 422) {
//           setUsernameMsg('');
//           setUsernameTaken(false);
//         } else {
//           const msg = err.response?.data?.message || 'Username already exists.';
//           setUsernameMsg(msg);
//           setUsernameTaken(true);
//         }
//       } finally {
//         setIsCheckingUsername(false);
//       }
//     }, 500);

//     return () => clearTimeout(t);
//   }, [username]);

//   // 2. Patient already exists? (NEW per PDF Section 2: GET /patient-auth/patient-exists)
//   useEffect(() => {
//     const trimmedFirst = firstName.trim();
//     const trimmedLast = lastName.trim();
//     const cleanDigits = phone.replace(/\D/g, '').slice(-10);

//     // Call only once first name and phone have values (at least 10 digits for phone)
//     if (!trimmedFirst || cleanDigits.length < 10) {
//       setPatientMsg('');
//       setPatientExists(false);
//       setIsCheckingPatient(false);
//       setErrors((prev) => {
//         const next = { ...prev };
//         if (next.phone?.includes('name and phone') || next.phone?.includes('already exists')) delete next.phone;
//         if (next.firstName?.includes('name and phone') || next.firstName?.includes('already exists')) delete next.firstName;
//         if (next.general?.includes('name and phone') || next.general?.includes('already exists')) delete next.general;
//         return next;
//       });
//       return;
//     }

//     setIsCheckingPatient(true);
//     const timer = setTimeout(async () => {
//       try {
//         const queryParams = {
//           firstName: trimmedFirst,
//           phone: cleanDigits,
//         };
//         if (trimmedLast) {
//           queryParams.lastName = trimmedLast;
//         }

//         let r = await axiosInstance.get('/patient-auth/patient-exists', {
//           params: queryParams,
//           skipAuth: true,
//         });

//         let exists = Boolean(r.data?.data?.exists);
//         let msg = exists
//           ? (r.data?.message || 'A patient with this name and phone number already exists.')
//           : '';

//         // If not found with 10 digits, also probe with +91 prefix in case backend stored existing records with +91
//         if (!exists && cleanDigits.length === 10) {
//           try {
//             const r2 = await axiosInstance.get('/patient-auth/patient-exists', {
//               params: {
//                 ...queryParams,
//                 phone: `+91${cleanDigits}`,
//               },
//               skipAuth: true,
//             });
//             if (r2.data?.data?.exists) {
//               exists = true;
//               msg = r2.data?.message || 'A patient with this name and phone number already exists.';
//             }
//           } catch {}
//         }

//         setPatientExists(exists);
//         setPatientMsg(msg);

//         setErrors((prev) => {
//           const next = { ...prev };
//           if (exists) {
//             next.phone = msg;
//             next.firstName = msg;
//             next.general = msg;
//           } else {
//             if (next.phone?.includes('name and phone') || next.phone?.includes('already exists')) delete next.phone;
//             if (next.firstName?.includes('name and phone') || next.firstName?.includes('already exists')) delete next.firstName;
//             if (next.general?.includes('name and phone') || next.general?.includes('already exists')) delete next.general;
//           }
//           return next;
//         });
//       } catch (err) {
//         if (err.response?.status === 422) {
//           setPatientMsg('');
//           setPatientExists(false);
//         } else {
//           console.warn('Patient exists check error:', err.message);
//         }
//       } finally {
//         setIsCheckingPatient(false);
//       }
//     }, 500);

//     return () => clearTimeout(timer);
//   }, [firstName, lastName, phone]);

//   // 3. User action: Selects or clears a speciality
//   const handleDepartmentChange = async (spec) => {
//     const chosenSpec = spec || '';
//     setDepartment(chosenSpec);
//     if (errors.department) setErrors((prev) => ({ ...prev, department: '' }));

//     if (!chosenSpec) {
//       // Clears the speciality: Reload all doctors ( GET /doctors )
//       try {
//         setIsLoadingDoctors(true);
//         const r = await axiosInstance.get('/doctors');
//         setDoctorsList(formatDoctorList(r.data?.data || r.data || []));
//       } catch {
//         if (contextDoctors?.length) setDoctorsList(formatDoctorList(contextDoctors));
//       } finally {
//         setIsLoadingDoctors(false);
//       }
//       return;
//     }

//     // Selects a speciality: Reload doctors for that speciality and clear the selected doctor
//     setAssignedDoctorId('');
//     try {
//       setIsLoadingDoctors(true);
//       const r = await axiosInstance.get('/doctors', {
//         params: { specialization: chosenSpec }
//       });
//       setDoctorsList(formatDoctorList(r.data?.data || r.data || []));
//     } catch (err) {
//       console.warn('Could not load doctors for speciality:', err.message);
//       if (contextDoctors?.length) {
//         const filtered = contextDoctors.filter((d) => isSpecialtyMatch(chosenSpec, d.specialty || d.specialization));
//         setDoctorsList(formatDoctorList(filtered));
//       }
//     } finally {
//       setIsLoadingDoctors(false);
//     }
//   };

//   // 4. User action: Selects a doctor first (no speciality yet)
//   const handleDoctorChange = (value, selectedDoc) => {
//     const docIdStr = String(value || '');
//     setAssignedDoctorId(docIdStr);

//     if (!docIdStr) return;

//     // Set Speciality dropdown to that doctor's specialization. Don't reload doctor list!
//     const d = selectedDoc || doctorsList.find((x) => String(x.id) === docIdStr);
//     if (d?.specialization) {
//       setDepartment(d.specialization);
//       if (errors.department) setErrors((prev) => ({ ...prev, department: '' }));
//     }
//   };

//   // Live client-side validation
//   const todayStr = new Date().toISOString().split('T')[0];
//   const clientErrors = {};
//   if (!firstName.trim()) clientErrors.firstName = 'First name is required';
//   if (!gender) clientErrors.gender = 'Gender is required (Male, Female, or Other)';
//   if (!dob) clientErrors.dob = 'Date of birth is required';
//   else if (dob > todayStr) clientErrors.dob = 'Date of birth cannot be in the future';
//   if (!phone) clientErrors.phone = 'Contact phone number is required';
//   else if (phone.length !== 10) clientErrors.phone = 'Enter a valid 10-digit mobile number';
//   if (!email.trim()) clientErrors.email = 'Email address is required';
//   else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) clientErrors.email = 'Enter a valid email address';
//   if (!address.trim()) clientErrors.address = 'Residential address is required';
//   if (!relativeName.trim()) clientErrors.relativeName = 'Accompanying relative / attendant name is required';
//   if (!relativePhone) clientErrors.relativePhone = 'Relative phone number is required';
//   else if (relativePhone.length !== 10) clientErrors.relativePhone = 'Enter a valid 10-digit mobile number';
//   if (!bloodGroup) clientErrors.bloodGroup = 'Blood group is required';
//   if (!department.trim()) clientErrors.department = 'Department / Speciality is required';
//   if (!chiefComplaint.trim()) clientErrors.chiefComplaint = 'Reason for visit is required';
//   if (!username.trim()) clientErrors.username = 'Username is required';
//   else if (username.trim().length < 3 || username.trim().length > 50) clientErrors.username = 'Username must be 3-50 characters';
//   else if (usernameTaken) clientErrors.username = 'Username already exists';
//   if (!password) clientErrors.password = 'Password is required';
//   else if (password.length < 6 || password.length > 128) clientErrors.password = 'Password must be 6-128 characters';
//   if (!confirmPassword) clientErrors.confirmPassword = 'Please confirm the password';
//   else if (confirmPassword !== password) clientErrors.confirmPassword = 'Passwords do not match';

//   const resetForm = () => {
//     setFirstName('');
//     setLastName('');
//     setPhone('');
//     setEmail('');
//     setGender('Male');
//     setDob('1990-01-01');
//     setAddress('');
//     setRelativeName('');
//     setRelativeRelation('Spouse');
//     setRelativePhone('');
//     setBloodGroup('');
//     setDepartment('');
//     setAssignedDoctorId('');
//     setAdmissionType('OPD');
//     setSelectedBed('');
//     setChiefComplaint('');
//     setAllergies('');
//     setMedicalNotes('');
//     setUsername('');
//     setPassword('');
//     setConfirmPassword('');
//     setUsernameMsg('');
//     setUsernameTaken(false);
//     setIsCheckingUsername(false);
//     setErrors({});
//   };

//   const handleClose = () => {
//     resetForm();
//     setIsPatientModalOpen(false);
//   };

//   const {
//     formRef,
//     errors,
//     markTouched,
//     markDirty,
//     attemptSubmit,
//   } = useFormValidation({ isOpen: isPatientModalOpen, clientErrors, serverErrors });

//   if (!isPatientModalOpen) return null;

//   // Calculate age from DOB
//   const calculateAge = (birthDate) => {
//     if (!birthDate) return 0;
//     const diff = Date.now() - new Date(birthDate).getTime();
//     const ageDate = new Date(diff);
//     return Math.abs(ageDate.getUTCFullYear() - 1970);
//   };

//   const availableBeds = wardBeds.filter((b) => b.status === 'Available');

//   const handleSubmit = async (e) => {
//     e.preventDefault();
//     setErrors({});

//     if (!attemptSubmit()) return;
//     if (patientExists) {
//       const duplicateMsg = patientMsg || 'A patient with this name and phone number already exists.';
//       setErrors((prev) => ({
//         ...prev,
//         firstName: duplicateMsg,
//         phone: duplicateMsg,
//         general: duplicateMsg,
//       }));
//       return;
//     }
//     if (usernameTaken) {
//       setErrors((prev) => ({ ...prev, username: 'Username already exists. Please choose a different one.' }));
//       return;
//     }

//     const assignedDoctor = doctorsList.find((d) => String(d.id) === String(assignedDoctorId));

//     setIsSubmitting(true);
//     try {
//       const trimmedFirst = firstName.trim();
//       const trimmedLast = lastName.trim();
//       const combined = `${trimmedFirst}${trimmedLast ? ` ${trimmedLast}` : ''}`;
//       await registerPatient({
//         firstName: trimmedFirst,
//         lastName: trimmedLast || undefined,
//         name: combined,
//         fullName: combined,
//         phone: phone.startsWith('+') ? phone : `+91${phone}`,
//         email: email.trim(),
//         gender,
//         dob,
//         age: calculateAge(dob),
//         address: address.trim(),
//         relative: {
//           name: relativeName.trim(),
//           relationship: relativeRelation,
//           phone: relativePhone.startsWith('+') ? relativePhone : `+91${relativePhone}`,
//         },
//         bloodGroup: bloodGroup ? bloodGroup : undefined,
//         department,
//         assignedDoctorId: assignedDoctor?.id,
//         doctorId: assignedDoctor?.id,
//         assignedDoctorName: assignedDoctor?.name,
//         admissionType,
//         wardBed: admissionType === 'Inpatient' ? selectedBed : undefined,
//         status: admissionType === 'Inpatient' ? 'Admitted' : admissionType === 'Emergency' ? 'Critical' : 'Active OPD',
//         chiefComplaint: chiefComplaint.trim(),
//         allergies: allergies.trim() || undefined,
//         medicalNotes: medicalNotes.trim() || undefined,
//         username: username.trim(),
//         password,
//       });

//       resetForm();
//       setIsPatientModalOpen(false);
//     } catch (err) {
//       // Map errors based on backend specification
//       if (err.status === 401) {
//         setErrors((prev) => ({ ...prev, general: 'Token missing or expired. Please log in again.' }));
//       } else if (err.status === 403) {
//         setErrors((prev) => ({ ...prev, general: err.message || 'Role not allowed.' }));
//       } else if (err.status === 409) {
//         const msg = err.message || 'Username/email exists, or the same name + phone already exists.';
//         setErrors((prev) => ({ ...prev, general: msg }));
//         if (msg.toLowerCase().includes('username')) {
//           setErrors((prev) => ({ ...prev, username: msg }));
//         }
//         if (msg.toLowerCase().includes('email')) {
//           setErrors((prev) => ({ ...prev, email: msg }));
//         }
//         if (
//           msg.toLowerCase().includes('name and phone') ||
//           msg.toLowerCase().includes('name and mobile') ||
//           msg.toLowerCase().includes('patient with this name') ||
//           msg.toLowerCase().includes('same name')
//         ) {
//           setErrors((prev) => ({
//             ...prev,
//             firstName: msg,
//             phone: msg,
//           }));
//         } else if (msg.toLowerCase().includes('phone') || msg.toLowerCase().includes('mobile')) {
//           setErrors((prev) => ({ ...prev, phone: msg }));
//         }
//       } else if (err.status === 422) {
//         if (err.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
//           setErrors((prev) => ({ ...prev, ...err.fieldErrors }));
//         } else {
//           setErrors((prev) => ({ ...prev, general: err.message || 'Validation error. Please verify the form.' }));
//         }
//       } else {
//         if (err.fieldErrors) setErrors((prev) => ({ ...prev, ...err.fieldErrors }));
//         if (err.message) setErrors((prev) => ({ ...prev, general: err.message }));
//       }
//     } finally {
//       setIsSubmitting(false);
//     }
//   };

//   return (
//     <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
//       <div className="relative w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col max-h-[calc(100dvh-2rem)] overflow-hidden my-auto">
//         {/* Header */}
//         <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-900 text-white border-b border-slate-800 shrink-0">
//           <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">
//             <div className="w-8 sm:w-9 h-8 sm:h-9 rounded-xl bg-teal-600 flex items-center justify-center text-white shrink-0">
//               <UserPlus className="w-4 sm:w-5 h-4 sm:h-5" />
//             </div>
//             <div className="min-w-0">
//               <h2 className="text-sm sm:text-base font-bold text-white leading-tight truncate">Patient Registration · Lunar Hospitals</h2>
//               <p className="text-[11px] sm:text-xs text-slate-300 truncate">
//                 Super Admin Clinical Intake Console (India Facility)
//               </p>
//             </div>
//           </div>
//           <button
//             onClick={handleClose}
//             className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shrink-0"
//           >
//             <X className="w-5 h-5" />
//           </button>
//         </div>

//         {/* Form Body */}
//         <form
//           ref={formRef}
//           noValidate
//           onSubmit={handleSubmit}
//           onBlur={markTouched}
//           onChange={markDirty}
//           className="p-4 sm:p-6 space-y-5 sm:space-y-6 max-h-[82vh] overflow-y-auto"
//         >
//           {(errors.general || (patientExists && patientMsg)) && (
//             <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">
//               <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
//               <div>
//                 <p className="font-bold">Registration Alert</p>
//                 <p className="text-[11px] mt-0.5 text-rose-700">{errors.general || patientMsg}</p>
//               </div>
//             </div>
//           )}

//           {/* Section 1: Patient Personal Details */}
//           <div>
//             <div className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-100">
//               <User className="w-4 h-4 text-teal-700" />
//               <span className="text-xs font-bold text-teal-800 uppercase tracking-wider">
//                 1. Patient Personal Details
//               </span>
//             </div>

//             <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
//               <div>
//                 <label className="block text-xs font-semibold text-slate-800 mb-1">
//                   First Name <span className="text-rose-500">*</span>
//                 </label>
//                 <input
//                   type="text"
//                   name="firstName"
//                   required
//                   placeholder="e.g. Ramesh"
//                   value={firstName}
//                   onChange={(e) => {
//                     setFirstName(e.target.value);
//                     if (errors.firstName) setErrors((prev) => ({ ...prev, firstName: '' }));

//                   }}
//                   className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.firstName ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
//                     }`}
//                 />
//                 {(errors.firstName || (patientExists && patientMsg)) && <p className="text-[11px] text-rose-500 mt-1">{errors.firstName || patientMsg}</p>}
//               </div>

//               <div>
//                 <label className="block text-xs font-semibold text-slate-800 mb-1">
//                   Last Name
//                 </label>
//                 <input
//                   type="text"
//                   name="lastName"
//                   placeholder="e.g. Sharma"
//                   value={lastName}
//                   onChange={(e) => { setLastName(e.target.value);  }}
//                   className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
//                 />
//               </div>

//               <div>
//                 <label className="block text-xs font-semibold text-slate-800 mb-1">
//                   Gender <span className="text-rose-500">*</span>
//                 </label>
//                 <select
//                   name="gender"
//                   value={gender}
//                   onChange={(e) => setGender(e.target.value)}
//                   className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
//                 >
//                   <option value="Male">Male</option>
//                   <option value="Female">Female</option>
//                   <option value="Other">Other</option>
//                 </select>
//               </div>

//               <div>
//                 <label className="block text-xs font-semibold text-slate-800 mb-1">
//                   Date of Birth <span className="text-rose-500">*</span>
//                 </label>
//                 <input
//                   type="date"
//                   name="dob"
//                   required
//                   max={todayStr}
//                   value={dob}
//                   onChange={(e) => {
//                     setDob(e.target.value);
//                     if (errors.dob) setErrors((prev) => ({ ...prev, dob: '' }));
//                   }}
//                   className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.dob ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
//                     }`}
//                 />
//                 {errors.dob && <p className="text-[11px] text-rose-500 mt-1">{errors.dob}</p>}
//                 <p className="text-[11px] text-slate-400 mt-0.5">Calculated Age: {calculateAge(dob)} years</p>
//               </div>

//               <div>
//                 <label className="block text-xs font-semibold text-slate-800 mb-1">
//                   Contact Phone Number (+91) <span className="text-rose-500">*</span>
//                 </label>
//                 <PhoneInput
//                   name="phone"
//                   value={phone}
//                   onChange={(digits) => {
//                     setPhone(digits);
//                     if (errors.phone) setErrors((prev) => ({ ...prev, phone: '' }));

//                   }}
//                   error={errors.phone || (patientExists ? patientMsg : '')}
//                   bgClassName="bg-white"
//                 />
//                 {(errors.phone || patientMsg) && <p className="text-[11px] text-rose-500 mt-1">{errors.phone || patientMsg}</p>}
//               </div>

//               <div>
//                 <label className="block text-xs font-semibold text-slate-800 mb-1">
//                   Email Address <span className="text-rose-500">*</span>
//                 </label>
//                 <input
//                   type="email"
//                   name="email"
//                   required
//                   placeholder="patient@gmail.com"
//                   value={email}
//                   onChange={(e) => {
//                     setEmail(e.target.value);
//                     if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
//                   }}
//                   className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.email ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
//                     }`}
//                 />
//                 {errors.email && <p className="text-[11px] text-rose-500 mt-1">{errors.email}</p>}
//               </div>

//               <div className="sm:col-span-3">
//                 <label className="block text-xs font-semibold text-slate-800 mb-1">
//                   Residential Address (India) <span className="text-rose-500">*</span>
//                 </label>
//                 <input
//                   type="text"
//                   name="address"
//                   required
//                   placeholder="#142, 12th Main, Indiranagar, Bengaluru, Karnataka 560038"
//                   value={address}
//                   onChange={(e) => {
//                     setAddress(e.target.value);
//                     if (errors.address) setErrors((prev) => ({ ...prev, address: '' }));
//                   }}
//                   className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.address ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
//                     }`}
//                 />
//                 {errors.address && <p className="text-[11px] text-rose-500 mt-1">{errors.address}</p>}
//               </div>
//             </div>
//           </div>

//           {/* Section 2: Accompanying Relative / Attendant Details */}
//           <div className="p-4 bg-teal-50/40 rounded-xl border border-teal-100">
//             <div className="flex items-center gap-2 pb-2 mb-3 border-b border-teal-100/60">
//               <Users2 className="w-4 h-4 text-teal-700" />
//               <span className="text-xs font-bold text-teal-800 uppercase tracking-wider">
//                 2. Accompanying Relative / Attendant Details
//               </span>
//             </div>

//             <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
//               <div>
//                 <label className="block text-xs font-semibold text-slate-800 mb-1">
//                   Relative Person Name <span className="text-rose-500">*</span>
//                 </label>
//                 <input
//                   type="text"
//                   name="relativeName"
//                   required
//                   placeholder="e.g. Sunita Sharma"
//                   value={relativeName}
//                   onChange={(e) => {
//                     setRelativeName(e.target.value);
//                     if (errors.relativeName) setErrors((prev) => ({ ...prev, relativeName: '' }));
//                   }}
//                   className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.relativeName ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
//                     }`}
//                 />
//                 {errors.relativeName && <p className="text-[11px] text-rose-500 mt-1">{errors.relativeName}</p>}
//               </div>

//               <div>
//                 <label className="block text-xs font-semibold text-slate-800 mb-1">
//                   Relationship to Patient <span className="text-rose-500">*</span>
//                 </label>
//                 <select
//                   value={relativeRelation}
//                   onChange={(e) => setRelativeRelation(e.target.value)}
//                   className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
//                 >
//                   <option value="Spouse">Spouse</option>
//                   <option value="Father">Father</option>
//                   <option value="Mother">Mother</option>
//                   <option value="Son">Son</option>
//                   <option value="Daughter">Daughter</option>
//                   <option value="Brother">Brother</option>
//                   <option value="Sister">Sister</option>
//                   <option value="Legal Guardian">Legal Guardian</option>
//                   <option value="Friend / Caregiver">Friend / Caregiver</option>
//                   <option value="Other Relative">Other Relative</option>
//                 </select>
//               </div>

//               <div>
//                 <label className="block text-xs font-semibold text-slate-800 mb-1">
//                   Relative Phone (+91) <span className="text-rose-500">*</span>
//                 </label>
//                 <PhoneInput
//                   name="relativePhone"
//                   value={relativePhone}
//                   onChange={(digits) => {
//                     setRelativePhone(digits);
//                     if (errors.relativePhone) setErrors((prev) => ({ ...prev, relativePhone: '' }));
//                   }}
//                   error={errors.relativePhone}
//                   bgClassName="bg-white"
//                 />
//                 {errors.relativePhone && <p className="text-[11px] text-rose-500 mt-1">{errors.relativePhone}</p>}
//               </div>
//             </div>
//           </div>

//           {/* Section 3: Clinical & Triage Details */}
//           <div>
//             <div className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-100">
//               <HeartPulse className="w-4 h-4 text-teal-700" />
//               <span className="text-xs font-bold text-teal-800 uppercase tracking-wider">
//                 3. Clinical Intake & Blood Group
//               </span>
//             </div>

//             <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
//               <div>
//                 <label className="block text-xs font-semibold text-slate-700 mb-1">
//                   Blood Group <span className="text-rose-500">*</span>
//                 </label>
//                 <select
//                   value={bloodGroup}
//                   onChange={(e) => {
//                     setBloodGroup(e.target.value);
//                     if (errors.bloodGroup) setErrors((prev) => ({ ...prev, bloodGroup: '' }));
//                   }}
//                   className={`w-full px-3 py-2 text-xs bg-slate-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 font-medium ${errors.bloodGroup ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
//                     }`}
//                 >
//                   <option value="">-- Select Blood Group --</option>
//                   <option value="A+">A+ (A Positive)</option>
//                   <option value="A-">A- (A Negative)</option>
//                   <option value="B+">B+ (B Positive)</option>
//                   <option value="B-">B- (B Negative)</option>
//                   <option value="AB+">AB+ (AB Positive)</option>
//                   <option value="AB-">AB- (AB Negative)</option>
//                   <option value="O+">O+ (O Positive)</option>
//                   <option value="O-">O- (O Negative)</option>
//                   <option value="Unknown / Not Tested">Unknown / Pending Lab Confirmation</option>
//                 </select>
//                 {errors.bloodGroup && <p className="text-[11px] text-rose-500 mt-1">{errors.bloodGroup}</p>}
//               </div>

//               <div>
//                 <label className="block text-xs font-semibold text-slate-700 mb-1">
//                   Department / Speciality <span className="text-rose-500">*</span>
//                 </label>
//                 <Autocomplete
//                   name="department"
//                   value={department}
//                   onChange={handleDepartmentChange}
//                   options={specialityOptions}
//                   placeholder="-- Select Department / Speciality --"
//                   emptyOptionLabel="-- Select Department / Speciality --"
//                   error={Boolean(errors.department)}
//                   required
//                 />
//                 {errors.department && <p className="text-[11px] text-rose-500 mt-1">{errors.department}</p>}
//               </div>

//               <div>
//                 <label className="block text-xs font-semibold text-slate-700 mb-1">
//                   Attending Doctor
//                 </label>
//                 <Autocomplete
//                   name="assignedDoctorId"
//                   value={assignedDoctorId}
//                   onChange={handleDoctorChange}
//                   options={doctorsList}
//                   getOptionLabel={(d) => d.name}
//                   getOptionValue={(d) => String(d.id)}
//                   getOptionSubtitle={(d) => d.specialization ? `${d.specialization}${d.consultationFee ? ` — ₹${d.consultationFee}` : ''}` : ''}
//                   placeholder={isLoadingDoctors ? 'Loading doctors...' : '-- Assign Doctor (or leave for triage) --'}
//                   emptyOptionLabel="-- Assign Doctor (or leave for triage) --"
//                   disabled={isLoadingDoctors}
//                 />
//               </div>

//               <div>
//                 <label className="block text-xs font-semibold text-slate-700 mb-1">
//                   Admission Type <span className="text-rose-500">*</span>
//                 </label>
//                 <select
//                   value={admissionType}
//                   onChange={(e) => setAdmissionType(e.target.value)}
//                   className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
//                 >
//                   <option value="OPD">Outpatient (OPD)</option>
//                   <option value="Inpatient">Inpatient Admission (IPD)</option>
//                   <option value="Emergency">Trauma / Emergency Admission</option>
//                 </select>
//               </div>

//               {admissionType === 'Inpatient' && (
//                 <div className="sm:col-span-2">
//                   <label className="block text-xs font-semibold text-slate-700 mb-1">
//                     Allocate Ward Bed (Available: {availableBeds.length} beds)
//                   </label>
//                   <select
//                     value={selectedBed}
//                     onChange={(e) => setSelectedBed(e.target.value)}
//                     className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 font-mono"
//                   >
//                     <option value="">-- Select Available Ward Bed --</option>
//                     {availableBeds.map((b) => (
//                       <option key={b.id} value={`${b.ward} - ${b.bedNumber}`}>
//                         {b.ward} — Bed #{b.bedNumber} (Sanitized)
//                       </option>
//                     ))}
//                   </select>
//                 </div>
//               )}

//               <div className="sm:col-span-3">
//                 <label className="block text-xs font-semibold text-slate-700 mb-1">
//                   Reason for Visit <span className="text-rose-500">*</span>
//                 </label>
//                 <textarea
//                   rows={2}
//                   name="chiefComplaint"
//                   required
//                   placeholder="Primary clinical symptoms, duration, acute triage severity..."
//                   value={chiefComplaint}
//                   onChange={(e) => {
//                     setChiefComplaint(e.target.value);
//                     if (errors.chiefComplaint) setErrors((prev) => ({ ...prev, chiefComplaint: '' }));
//                   }}
//                   className={`w-full px-3 py-2 text-xs bg-slate-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.chiefComplaint ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
//                     }`}
//                 />
//                 {errors.chiefComplaint && <p className="text-[11px] text-rose-500 mt-1">{errors.chiefComplaint}</p>}
//               </div>

//               <div className="sm:col-span-3">
//                 <label className="block text-xs font-semibold text-slate-700 mb-1">
//                   Known Drug Allergies / Sensitivities
//                 </label>
//                 <input
//                   type="text"
//                   placeholder="e.g. Penicillin, Paracetamol, Late-x (or type 'None')"
//                   value={allergies}
//                   onChange={(e) => setAllergies(e.target.value)}
//                   className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
//                 />
//               </div>
//             </div>
//           </div>

//           {/* Section 4: Patient Portal Login Credentials */}
//           <div className="p-4 bg-slate-900/[0.03] rounded-xl border border-slate-200">
//             <div className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-200">
//               <ShieldAlert className="w-4 h-4 text-teal-700" />
//               <span className="text-xs font-bold text-teal-900 uppercase tracking-wider">
//                 4. Patient Portal Login Credentials
//               </span>
//             </div>

//             <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
//               <div>
//                 <label className="block text-xs font-semibold text-slate-700 mb-1">
//                   Username <span className="text-rose-500">*</span>
//                 </label>
//                 <div className="relative">
//                   <input
//                     type="text"
//                     name="username"
//                     required
//                     minLength={3}
//                     maxLength={50}
//                     placeholder="e.g. ramesh.sharma"
//                     value={username}
//                     onChange={(e) => {
//                       setUsername(e.target.value);
//                       if (errors.username) setErrors((prev) => ({ ...prev, username: '' }));
//                     }}
//                     className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.username || usernameTaken
//                       ? 'border-rose-400 bg-rose-50/20'
//                       : usernameMsg && !usernameTaken
//                         ? 'border-emerald-500 bg-emerald-50/20 focus:border-emerald-600'
//                         : 'border-slate-200 focus:border-teal-600'
//                       }`}
//                   />
//                   {isCheckingUsername && (
//                     <span className="absolute right-3 top-2.5 text-[10px] text-slate-400 animate-pulse">
//                       Checking...
//                     </span>
//                   )}
//                 </div>
//                 {errors.username ? (
//                   <p className="text-[11px] text-rose-500 mt-1">{errors.username}</p>
//                 ) : usernameMsg ? (
//                   <p className={`text-[11px] mt-1 font-medium ${usernameTaken ? 'text-rose-600' : 'text-emerald-600'}`}>
//                     {usernameMsg}
//                   </p>
//                 ) : null}
//               </div>

//               <div>
//                 <label className="block text-xs font-semibold text-slate-700 mb-1">
//                   Password <span className="text-rose-500">*</span>
//                 </label>
//                 <PasswordInput
//                   name="password"
//                   required
//                   placeholder="Min. 6 characters"
//                   value={password}
//                   onChange={(e) => {
//                     setPassword(e.target.value);
//                     if (errors.password) setErrors((prev) => ({ ...prev, password: '' }));
//                   }}
//                   className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.password ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
//                     }`}
//                 />
//                 {errors.password && <p className="text-[11px] text-rose-500 mt-1">{errors.password}</p>}
//               </div>

//               <div>
//                 <label className="block text-xs font-semibold text-slate-700 mb-1">
//                   Confirm Password <span className="text-rose-500">*</span>
//                 </label>
//                 <PasswordInput
//                   name="confirmPassword"
//                   required
//                   placeholder="Re-enter password"
//                   value={confirmPassword}
//                   onChange={(e) => {
//                     setConfirmPassword(e.target.value);
//                     if (errors.confirmPassword) setErrors((prev) => ({ ...prev, confirmPassword: '' }));
//                   }}
//                   className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.confirmPassword ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
//                     }`}
//                 />
//                 {errors.confirmPassword && <p className="text-[11px] text-rose-500 mt-1">{errors.confirmPassword}</p>}
//               </div>
//             </div>
//           </div>

//           {/* Action Buttons */}
//           <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-4 border-t border-slate-100 shrink-0">
//             <button
//               type="button"
//               onClick={handleClose}
//               disabled={isSubmitting}
//               className="w-full sm:w-auto px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors disabled:opacity-50 cursor-pointer text-center"
//             >
//               Cancel
//             </button>
//             <button
//               type="submit"
//               disabled={isSubmitting || usernameTaken || isCheckingUsername || patientExists || isCheckingPatient}
//               className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
//             >
//               <CheckCircle2 className="w-4 h-4" />
//               {isSubmitting ? 'Registering...' : 'Register Patient at Lunar Hospitals'}
//             </button>
//           </div>
//         </form>
//       </div>
//     </div>
//   );
// };

// export default PatientRegistrationModal;



import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  UserPlus,
  Users2,
  HeartPulse,
  AlertCircle,
  CheckCircle2,
  ShieldAlert,
  Loader2,
} from 'lucide-react';

import { useHMS } from '../context/HMSContext.jsx';
import { HOSPITAL_DEPARTMENTS } from '../data/mockData.js';
import { PhoneInput } from './PhoneInput.jsx';
import { useFormValidation } from '../hooks/useFormValidation.js';
import { PasswordInput } from './PasswordInput.jsx';
import { Autocomplete } from './Autocomplete.jsx';
import axiosInstance from '../../../axios/axios.js';

import { lettersOnly } from '../../../utils/format.jsx';
import { DoctorOption } from '../../../components/doctors/DoctorOption.jsx';
import { useDoctorSearch } from '../../../components/doctors/useDoctorSearch.js';
import {
  PORTAL_PASSWORD_MIN_LENGTH,
  PORTAL_PASSWORD_MAX_LENGTH,
  PORTAL_PASSWORD_PLACEHOLDER,
  PORTAL_PASSWORD_CONFIRM_PLACEHOLDER,
  PORTAL_PASSWORD_HELPER_TEXT,
  validatePortalPasswordFields,
} from '../utils/portalPasswordValidation.js';
import {
  parseStructuredApiError,
  PATIENT_FORM_FIELD_ALIASES,
} from '../utils/apiErrorParser.js';
import {
  MODAL_CANCEL_BTN_CLASS,
  MODAL_SUBMIT_BTN_CLASS,
} from '../utils/buttonStyles.js';
import { useScrollLock } from '../../../hooks/useScrollLock.js';

const DEFAULT_DUPLICATE_MSG =
  'A patient with this name and phone number already exists.';
const DUPLICATE_PHONE_MSG = 'This mobile number is already registered.';

// ---------------------------------------------------------
// Helper Functions
// ---------------------------------------------------------

// Matches department and doctor specialty flexibly (exact, substring, or token/prefix matching)
const isSpecialtyMatch = (department, specialty) => {
  if (!department || !specialty) return false;

  const d = String(department).toLowerCase().trim();
  const s = String(specialty).toLowerCase().trim();

  if (d === s || d.includes(s) || s.includes(d)) {
    return true;
  }

  const dWords = d.split(/[\s,&/]+/).filter(w => w.length > 2);
  const sWords = s.split(/[\s,&/]+/).filter(w => w.length > 2);

  return dWords.some(dw =>
    sWords.some(sw =>
      dw === sw ||
      (
        Math.min(dw.length, sw.length) >= 4 &&
        (
          dw.startsWith(sw.slice(0, 4)) ||
          sw.startsWith(dw.slice(0, 4))
        )
      )
    )
  );
};

// Deduplicate doctors by id (as requested in backend integration notes)
const dedupe = list => [
  ...new Map(
    (list || []).map(d => [String(d.id ?? d.DoctorId ?? ''), d])
  ).values(),
];

// Normalize doctor fields from API (handles backend live format and internal store format)
const formatDoctorList = (rawList = []) => {
  if (!Array.isArray(rawList)) return [];

  const mapped = rawList.map((doctor, index) => {
    const id = String(
      doctor.id ??
      doctor.DoctorId ??
      doctor.doctor_id ??
      `unknown-${index}`
    );

    const firstName = doctor.first_name || doctor.firstName || '';
    const lastName = doctor.last_name || doctor.lastName || '';

    const fullName =
      `${firstName} ${lastName}`.trim() ||
      doctor.name ||
      doctor.DoctorName ||
      `Doctor #${id}`;

    const specialization =
      doctor.specialization ||
      doctor.Specialization ||
      doctor.specialty ||
      '';

    return {
      ...doctor,
      id,
      name: fullName.startsWith('Dr.') ? fullName : `Dr. ${fullName}`,
      specialization,
      specialty: specialization,
      consultationFee:
        doctor.consultation_fee ??
        doctor.consultationFee ??
        doctor.ConsultationFee ??
        '',
    };
  });

  return dedupe(mapped);
};

// Handle different API response structures.
const extractList = response => {
  const data = response?.data;

  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.doctors)) return data.doctors;
  if (Array.isArray(data?.patients)) return data.patients;
  if (Array.isArray(data?.specializations)) return data.specializations;

  return [];
};

// Extract patient phone number (last 10 digits).
const getPatientPhone = patient =>
  String(
    patient?.phone ||
    patient?.Phone ||
    patient?.mobile ||
    patient?.mobileNumber ||
    patient?.contactNumber ||
    ''
  ).replace(/\D/g, '').slice(-10);

const getPatientFirstName = patient => {
  const fullName = patient?.fullName || patient?.full_name || patient?.name || '';

  return String(
    patient?.firstName ||
    patient?.first_name ||
    patient?.FirstName ||
    fullName.split(' ')[0] ||
    ''
  ).trim().toLowerCase();
};

const getPatientLastName = patient => {
  const fullName = patient?.fullName || patient?.full_name || patient?.name || '';

  return String(
    patient?.lastName ??
    patient?.last_name ??
    patient?.LastName ??
    fullName.split(' ').slice(1).join(' ') ??
    ''
  ).trim().toLowerCase();
};

// Fallback duplicate check used only when /patient-auth/patient-exists is unreachable.
// Looks through live patient lists, context patients and localStorage.
const checkDuplicateFromPatientLists = async (
  first,
  last,
  digits,
  contextPatients
) => {
  const trimmedFirst = first.toLowerCase();
  const trimmedLast = last.toLowerCase();
  let knownPatients = [];

  try {
    let apiResponse;
    try {
      apiResponse = await axiosInstance.get('/superadmin/patients', {
        params: { pageSize: 100 },
      });
    } catch {
      apiResponse = await axiosInstance.get('/admin-profile/patients', {
        params: { pageSize: 100 },
      });
    }
    knownPatients = extractList(apiResponse);
  } catch (apiError) {
    console.warn('Live patient list API error:', apiError.message);
  }

  if (Array.isArray(contextPatients)) {
    knownPatients = [...knownPatients, ...contextPatients];
  }

  try {
    const stored = localStorage.getItem('lunar_patients_v2');
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        knownPatients = [...knownPatients, ...parsed];
      }
    }
  } catch (storageError) {
    console.warn('Local patient storage read failed:', storageError.message);
  }

  return knownPatients.some(patient => {
    if (!patient) return false;
    if (getPatientPhone(patient) !== digits) return false;
    if (getPatientFirstName(patient) !== trimmedFirst) return false;

    const patientLast = getPatientLastName(patient);
    if (trimmedLast && patientLast) {
      return patientLast === trimmedLast;
    }
    return true;
  });
};

// ---------------------------------------------------------
// Patient Registration Modal
// ---------------------------------------------------------

export const PatientRegistrationModal = () => {
  // Names take letters and spaces only; a blocked character shows a hint under that field
  const [nameHint, setNameHint] = useState('');
  const onlyLetters = (field, value) => {
    const clean = lettersOnly(value);
    setNameHint((h) => (clean !== value ? field : h === field ? '' : h));
    return clean;
  };

  const {
    isPatientModalOpen,
    setIsPatientModalOpen,
    registerPatient,
    doctors: contextDoctors = [],
    wardBeds = [],
    patients: contextPatients = [],
  } = useHMS();

  // -------------------------------------------------------
  // 1. Patient Personal Details
  // -------------------------------------------------------

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState('Male');
  const [dob, setDob] = useState('1990-01-01');
  const [address, setAddress] = useState('');

  // -------------------------------------------------------
  // 2. Relative / Attendant Details
  // -------------------------------------------------------

  const [relativeName, setRelativeName] = useState('');
  const [relativeRelation, setRelativeRelation] = useState('Spouse');
  const [relativePhone, setRelativePhone] = useState('');

  // -------------------------------------------------------
  // 3. Clinical Details
  // -------------------------------------------------------

  const [bloodGroup, setBloodGroup] = useState('');
  const [department, setDepartment] = useState('');
  const [assignedDoctorId, setAssignedDoctorId] = useState('');
  const [admissionType, setAdmissionType] = useState('OPD');
  const [selectedBed, setSelectedBed] = useState('');
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [allergies, setAllergies] = useState('');
  const [medicalNotes, setMedicalNotes] = useState('');

  // -------------------------------------------------------
  // 4. Speciality and Doctor API State
  // -------------------------------------------------------

  const [specialityOptions, setSpecialityOptions] = useState(HOSPITAL_DEPARTMENTS);
  const [isLoadingSpecialities, setIsLoadingSpecialities] = useState(false);
  const [specialitiesError, setSpecialitiesError] = useState(null);

  // Attending Doctor: searched on the server as the user types (GET /doctor-profiles?search=), within the chosen department.
  // The chosen doctor stays in the list while later searches change it.
  const [pickedDoctor, setPickedDoctor] = useState(null);
  const doctorSearch = useDoctorSearch({ enabled: isPatientModalOpen, department });
  const foundDoctors = formatDoctorList(doctorSearch.doctors);
  const doctorsList =
    pickedDoctor && !foundDoctors.some(d => d.id === pickedDoctor.id) ? [pickedDoctor, ...foundDoctors] : foundDoctors;
  const isLoadingDoctors = doctorSearch.loading;
  const doctorsError = doctorSearch.error;

  // -------------------------------------------------------
  // 5. Patient Portal Credentials
  // -------------------------------------------------------

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Username availability check while typing (per PDF Section 3)
  const [usernameMsg, setUsernameMsg] = useState('');
  const [usernameTaken, setUsernameTaken] = useState(false);
  const [isCheckingUsername, setIsCheckingUsername] = useState(false);

  // -------------------------------------------------------
  // 6. Live "patient already exists" check
  // GET /patient-auth/patient-exists (per PDF Section 2)
  // -------------------------------------------------------

  const [patientMsg, setPatientMsg] = useState('');
  const [patientExists, setPatientExists] = useState(false);
  const [isCheckingPatient, setIsCheckingPatient] = useState(false);

  // Live duplicate mobile number check across all registered patients (BUG_011)
  const [phoneDuplicateMsg, setPhoneDuplicateMsg] = useState('');
  const [isCheckingPhoneDuplicate, setIsCheckingPhoneDuplicate] = useState(false);

  // -------------------------------------------------------
  // 7. Backend Errors and Submission
  // -------------------------------------------------------

  const [serverErrors, setServerErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const clearServerError = field => {
    setServerErrors(prev => {
      if (!prev[field]) return prev;
      const updated = { ...prev };
      delete updated[field];
      return updated;
    });
  };

  // -------------------------------------------------------
  // 8. Initial API Loading
  // Fetch specialities and all doctors when modal opens.
  // -------------------------------------------------------

  useEffect(() => {
    if (!isPatientModalOpen) return;

    let isMounted = true;

    const loadInitialData = async () => {
      // GET /doctors/departments (/doctors/specializations was removed after the Department change)
      setIsLoadingSpecialities(true);
      setSpecialitiesError(null);

      try {
        const response = await axiosInstance.get('/doctors/departments');

        const formattedSpecialities = extractList(response)
          .map(item =>
            typeof item === 'string'
              ? item
              : item?.DepartmentName || item?.departmentName || item?.specialization || item?.name || ''
          )
          .filter(Boolean);

        if (isMounted && formattedSpecialities.length > 0) {
          setSpecialityOptions(formattedSpecialities);
        }
      } catch (error) {
        console.warn('Could not load /doctors/departments, using fallback:', error.message);
        if (isMounted) {
          setSpecialityOptions(HOSPITAL_DEPARTMENTS);
        }
      } finally {
        if (isMounted) setIsLoadingSpecialities(false);
      }

    };

    loadInitialData();

    return () => {
      isMounted = false;
    };
  }, [isPatientModalOpen, contextDoctors]);

  // -------------------------------------------------------
  // 9. Username Availability Check (debounced 500ms)
  // GET /patient-auth/username-available
  // -------------------------------------------------------

  useEffect(() => {
    const trimmedUsername = username.trim();

    if (trimmedUsername.length < 3) {
      setUsernameMsg('');
      setUsernameTaken(false);
      setIsCheckingUsername(false);
      return;
    }

    let isMounted = true;
    setIsCheckingUsername(true);

    const timer = setTimeout(async () => {
      try {
        const response = await axiosInstance.get('/patient-auth/username-available', {
          params: { username: trimmedUsername },
          skipAuth: true,
        });

        if (!isMounted) return;

        const isAvailable = Boolean(
          response.data?.data?.available ?? response.data?.available
        );

        setUsernameTaken(!isAvailable);
        setUsernameMsg(
          isAvailable
            ? 'Username is available.'
            : response.data?.message || 'Username already exists.'
        );
      } catch (error) {
        if (!isMounted) return;

        if (error.response?.status === 422) {
          setUsernameMsg('');
          setUsernameTaken(false);
        } else {
          setUsernameMsg(
            error.response?.data?.message ||
            'Unable to verify username. Please try again.'
          );
          // A network failure is not proof that the username is taken.
          setUsernameTaken(false);
        }
      } finally {
        if (isMounted) setIsCheckingUsername(false);
      }
    }, 500);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [username]);

  // -------------------------------------------------------
  // 10. Patient Already Exists Check (debounced 500ms)
  // Primary: GET /patient-auth/patient-exists (also probes +91 format)
  // Fallback: patient lists / context / localStorage if endpoint unreachable
  // -------------------------------------------------------

  useEffect(() => {
    const trimmedFirst = firstName.trim();
    const trimmedLast = lastName.trim();
    const cleanDigits = phone.replace(/\D/g, '').slice(-10);

    // Only check once first name and a full 10-digit phone are present
    if (!trimmedFirst || cleanDigits.length !== 10) {
      setPatientMsg('');
      setPatientExists(false);
      setIsCheckingPatient(false);
      return;
    }

    let isMounted = true;
    setIsCheckingPatient(true);

    const timer = setTimeout(async () => {
      let exists = false;
      let msg = '';

      try {
        const queryParams = { firstName: trimmedFirst, phone: cleanDigits };
        if (trimmedLast) queryParams.lastName = trimmedLast;

        const r = await axiosInstance.get('/patient-auth/patient-exists', {
          params: queryParams,
          skipAuth: true,
        });

        exists = Boolean(r.data?.data?.exists ?? r.data?.exists);
        if (exists) msg = r.data?.message || DEFAULT_DUPLICATE_MSG;

        // Existing records may be stored with +91 prefix — probe that too
        if (!exists) {
          try {
            const r2 = await axiosInstance.get('/patient-auth/patient-exists', {
              params: { ...queryParams, phone: `+91${cleanDigits}` },
              skipAuth: true,
            });
            if (r2.data?.data?.exists ?? r2.data?.exists) {
              exists = true;
              msg = r2.data?.message || DEFAULT_DUPLICATE_MSG;
            }
          } catch {
            // ignore — first probe already answered
          }
        }
      } catch (error) {
        if (error.response?.status !== 422) {
          console.warn('Patient exists check error, using list fallback:', error.message);
          try {
            exists = await checkDuplicateFromPatientLists(
              trimmedFirst,
              trimmedLast,
              cleanDigits,
              contextPatients
            );
            if (exists) msg = DEFAULT_DUPLICATE_MSG;
          } catch (fallbackError) {
            console.warn('Duplicate patient fallback failed:', fallbackError.message);
          }
        }
      }

      if (!isMounted) return;

      setPatientExists(exists);
      setPatientMsg(msg);
      setIsCheckingPatient(false);
    }, 500);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [firstName, lastName, phone, contextPatients]);

  // Live duplicate mobile number check across paginated backend patients (BUG_011)
  useEffect(() => {
    const cleanDigits = phone.replace(/\D/g, '').slice(-10);

    if (cleanDigits.length !== 10) {
      setPhoneDuplicateMsg('');
      setIsCheckingPhoneDuplicate(false);
      return;
    }

    let isMounted = true;
    setPhoneDuplicateMsg('');
    setIsCheckingPhoneDuplicate(true);

    const timer = setTimeout(async () => {
      let duplicateFound = false;

      // 1. Check context patients immediately
      if (Array.isArray(contextPatients)) {
        duplicateFound = contextPatients.some((p) => p && getPatientPhone(p) === cleanDigits);
      }

      // 2. Search across all paginated patients on the server (up to 3 pages for matching digits)
      if (!duplicateFound) {
        const searchEndpoints = ['/admin-profile/patients', '/superadmin/patients'];
        for (const endpoint of searchEndpoints) {
          try {
            let endpointResponded = false;
            for (let page = 1; page <= 3; page++) {
              const res = await axiosInstance.get(endpoint, {
                params: { page, pageSize: 10, search: cleanDigits },
                forceRefresh: true,
              });
              endpointResponded = Boolean(res.data?.meta || Array.isArray(res.data?.data));
              const list = extractList(res);
              if (list.some((p) => p && getPatientPhone(p) === cleanDigits)) {
                duplicateFound = true;
                break;
              }
              const totalPages = res.data?.meta?.totalPages ?? 1;
              if (page >= totalPages || list.length === 0) break;
            }
            if (duplicateFound || endpointResponded) {
              break;
            }
          } catch {
            // Try next endpoint if unauthorized/not found
          }
        }
      }

      // 3. Probe /patient-auth/patient-exists with phone if supported
      if (!duplicateFound) {
        for (const probePhone of [cleanDigits, `+91${cleanDigits}`]) {
          try {
            const r = await axiosInstance.get('/patient-auth/patient-exists', {
              params: { phone: probePhone },
              skipAuth: true,
            });
            if (r.data?.data?.exists ?? r.data?.exists) {
              duplicateFound = true;
              break;
            }
          } catch {
            // Endpoint may require firstName (422); ignore
          }
        }
      }

      if (!isMounted) return;
      setPhoneDuplicateMsg(duplicateFound ? DUPLICATE_PHONE_MSG : '');
      setIsCheckingPhoneDuplicate(false);
    }, 350);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [phone, contextPatients]);

  // -------------------------------------------------------
  // 11. Department Selection (Autocomplete)
  // Select → GET /doctors?specialization=... and clear doctor
  // Clear  → GET /doctors (reload all)
  // -------------------------------------------------------

  const handleDepartmentChange = spec => {
    const chosenSpec = spec || '';
    setDepartment(chosenSpec);
    clearServerError('department');
    // Department cleared, or a doctor from another department chosen: the doctor goes too
    const picked = doctorsList.find(d => String(d.id) === String(assignedDoctorId));
    if (!chosenSpec || (picked && !isSpecialtyMatch(chosenSpec, picked.specialization))) {
      setAssignedDoctorId('');
      setPickedDoctor(null);
    }
  };

  // -------------------------------------------------------
  // 12. Doctor Selection (Autocomplete, server search)
  // Picking a doctor fills in their department; clearing the doctor clears the department as well.
  // -------------------------------------------------------

  const handleDoctorChange = (value, selectedDoc) => {
    const doctorId = String(value || '');
    setAssignedDoctorId(doctorId);

    if (!doctorId) {
      setPickedDoctor(null);
      setDepartment('');
      return;
    }

    const doctor = selectedDoc || doctorsList.find(d => String(d.id) === doctorId);
    setPickedDoctor(doctor || null);
    if (doctor?.specialization) {
      setDepartment(specialityOptions.find(o => o.toLowerCase() === doctor.specialization.toLowerCase()) || doctor.specialization);
      clearServerError('department');
    }
  };

  // -------------------------------------------------------
  // 13. Age Calculation
  // -------------------------------------------------------

  const calculateAge = birthDate => {
    if (!birthDate) return 0;

    const birth = new Date(`${birthDate}T00:00:00`);
    const today = new Date();

    let age = today.getFullYear() - birth.getFullYear();
    const monthDifference = today.getMonth() - birth.getMonth();

    if (
      monthDifference < 0 ||
      (monthDifference === 0 && today.getDate() < birth.getDate())
    ) {
      age--;
    }

    return Math.max(0, age);
  };

  const todayStr = new Date().toISOString().split('T')[0];

  // -------------------------------------------------------
  // 14. Client-Side Validation
  // -------------------------------------------------------

  const duplicateMsg = patientExists ? (patientMsg || DEFAULT_DUPLICATE_MSG) : '';
  const clientErrors = {};

  if (!firstName.trim()) {
    clientErrors.firstName = 'First name is required';
  } else if (duplicateMsg) {
    clientErrors.firstName = duplicateMsg;
  }

  if (!gender) {
    clientErrors.gender = 'Gender is required (Male, Female, or Other)';
  }

  if (!dob) {
    clientErrors.dob = 'Date of birth is required';
  } else if (dob > todayStr) {
    clientErrors.dob = 'Date of birth cannot be in the future';
  }

  if (!phone) {
    clientErrors.phone = 'Contact phone number is required';
  } else if (phone.replace(/\D/g, '').length !== 10) {
    clientErrors.phone = 'Enter a valid 10-digit mobile number';
  } else if (phoneDuplicateMsg) {
    clientErrors.phone = phoneDuplicateMsg;
  } else if (duplicateMsg) {
    clientErrors.phone = duplicateMsg;
  }

  if (!email.trim()) {
    clientErrors.email = 'Email address is required';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    clientErrors.email = 'Enter a valid email address';
  }

  if (!address.trim()) {
    clientErrors.address = 'Residential address is required';
  }

  if (!relativeName.trim()) {
    clientErrors.relativeName = 'Accompanying relative / attendant name is required';
  }

  if (!relativePhone) {
    clientErrors.relativePhone = 'Relative phone number is required';
  } else if (relativePhone.replace(/\D/g, '').length !== 10) {
    clientErrors.relativePhone = 'Enter a valid 10-digit mobile number';
  }

  if (!bloodGroup) {
    clientErrors.bloodGroup = 'Blood group is required';
  }

  if (!department.trim()) {
    clientErrors.department = 'Department / Speciality is required';
  }

  if (!chiefComplaint.trim()) {
    clientErrors.chiefComplaint = 'Reason for visit is required';
  }

  if (!username.trim()) {
    clientErrors.username = 'Username is required';
  } else if (username.trim().length < 3 || username.trim().length > 50) {
    clientErrors.username = 'Username must be 3-50 characters';
  } else if (usernameTaken) {
    clientErrors.username = 'Username already exists';
  }

  Object.assign(clientErrors, validatePortalPasswordFields(password, confirmPassword));

  // -------------------------------------------------------
  // 15. Form Validation Hook
  // -------------------------------------------------------

  const {
    formRef,
    errors,
    markTouched,
    markDirty,
    attemptSubmit,
  } = useFormValidation({
    isOpen: isPatientModalOpen,
    clientErrors,
    serverErrors,
  });

  // -------------------------------------------------------
  // 16. Form Validity
  // -------------------------------------------------------

  const isFormValid =
    Object.keys(clientErrors).length === 0 &&
    !isCheckingUsername &&
    !isCheckingPatient &&
    !isCheckingPhoneDuplicate &&
    !patientExists &&
    !phoneDuplicateMsg &&
    !isSubmitting;

  // -------------------------------------------------------
  // 17. Reset Form
  // -------------------------------------------------------

  const resetForm = () => {
    setFirstName('');
    setLastName('');
    setPhone('');
    setEmail('');
    setGender('Male');
    setDob('1990-01-01');
    setAddress('');

    setRelativeName('');
    setRelativeRelation('Spouse');
    setRelativePhone('');

    setBloodGroup('');
    setDepartment('');
    setAssignedDoctorId('');
    setAdmissionType('OPD');
    setSelectedBed('');
    setChiefComplaint('');
    setAllergies('');
    setMedicalNotes('');

    setUsername('');
    setPassword('');
    setConfirmPassword('');
    setUsernameMsg('');
    setUsernameTaken(false);
    setIsCheckingUsername(false);

    setPatientMsg('');
    setPatientExists(false);
    setIsCheckingPatient(false);
    setPhoneDuplicateMsg('');
    setIsCheckingPhoneDuplicate(false);

    setPickedDoctor(null);
    doctorSearch.setQuery('');
    setSpecialitiesError(null);
    setIsLoadingSpecialities(false);

    setServerErrors({});
  };

  const handleClose = () => {
    if (isSubmitting) return;
    resetForm();
    setIsPatientModalOpen(false);
  };

  // -------------------------------------------------------
  // 18. Patient Registration Submission
  // -------------------------------------------------------

  const handleSubmit = async event => {
    event.preventDefault();

    if (isSubmitting) return;

    setServerErrors({});

    if (!attemptSubmit()) return;

    if (phoneDuplicateMsg || isCheckingPhoneDuplicate) {
      const msg = phoneDuplicateMsg || 'Please wait while mobile number verification completes.';
      setServerErrors({
        ...(phoneDuplicateMsg ? { phone: msg } : {}),
        general: msg,
      });
      return;
    }

    if (patientExists || isCheckingPatient) {
      const msg = patientExists
        ? duplicateMsg
        : 'Please wait while duplicate patient verification completes.';
      setServerErrors({
        ...(patientExists ? { firstName: msg, phone: msg } : {}),
        general: msg,
      });
      return;
    }

    if (usernameTaken || isCheckingUsername) {
      setServerErrors({
        username: usernameTaken
          ? 'Username already exists. Please choose a different one.'
          : 'Please wait while username verification completes.',
      });
      return;
    }

    if (!isFormValid) return;

    const selectedDoctor = doctorsList.find(
      doctor => String(doctor.id) === String(assignedDoctorId)
    );

    // Keep numeric IDs numeric where possible.
    const doctorIdToSubmit = assignedDoctorId
      ? /^\d+$/.test(assignedDoctorId)
        ? Number(assignedDoctorId)
        : assignedDoctorId
      : undefined;

    const trimmedFirst = firstName.trim();
    const trimmedLast = lastName.trim();
    const combinedName = `${trimmedFirst} ${trimmedLast}`.trim();

    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    const cleanRelativePhone = relativePhone.replace(/\D/g, '').slice(-10);

    const payload = {
      firstName: trimmedFirst,
      lastName: trimmedLast || undefined,
      name: combinedName,
      fullName: combinedName,

      phone: `+91${cleanPhone}`,
      email: email.trim(),
      gender,
      dob,
      age: calculateAge(dob),
      address: address.trim(),

      relative: {
        name: relativeName.trim(),
        relationship: relativeRelation,
        phone: `+91${cleanRelativePhone}`,
      },

      bloodGroup: bloodGroup || undefined,
      department,

      assignedDoctorId: doctorIdToSubmit,
      doctorId: doctorIdToSubmit,
      assignedDoctorName: selectedDoctor?.name,

      admissionType,
      wardBed: admissionType === 'Inpatient' ? selectedBed || undefined : undefined,
      status:
        admissionType === 'Inpatient'
          ? 'Admitted'
          : admissionType === 'Emergency'
            ? 'Critical'
            : 'Active OPD',

      chiefComplaint: chiefComplaint.trim(),
      allergies: allergies.trim() || undefined,
      medicalNotes: medicalNotes.trim() || undefined,

      username: username.trim(),
      password,
    };

    setIsSubmitting(true);

    try {
      await registerPatient(payload);
      resetForm();
      setIsPatientModalOpen(false);
    } catch (error) {
      console.error('Patient registration error:', error);

      const parsed = parseStructuredApiError(
        error,
        'Patient registration failed. Please try again.',
        { aliasMap: PATIENT_FORM_FIELD_ALIASES }
      );
      const status = parsed.status || error?.status || error?.response?.status;
      const message = parsed.message;
      const backendFieldErrors = parsed.fieldErrors || {};

      if (status === 401) {
        setServerErrors({ general: 'Token missing or expired. Please log in again.' });
      } else if (status === 403) {
        setServerErrors({ general: message || 'Role not allowed.' });
      } else if (status === 409) {
        const conflictMsg =
          message || 'Username/email exists, or the same name + phone already exists.';
        const lowerMessage = conflictMsg.toLowerCase();
        const updatedErrors = { ...backendFieldErrors, general: conflictMsg };

        if (lowerMessage.includes('username')) {
          updatedErrors.username = conflictMsg;
          setUsernameTaken(true);
          setUsernameMsg(conflictMsg);
        }

        if (lowerMessage.includes('email')) {
          updatedErrors.email = conflictMsg;
        }

        if (
          lowerMessage.includes('name and phone') ||
          lowerMessage.includes('name and mobile') ||
          lowerMessage.includes('patient with this name') ||
          lowerMessage.includes('same name')
        ) {
          updatedErrors.firstName = conflictMsg;
          updatedErrors.phone = conflictMsg;
          setPatientExists(true);
          setPatientMsg(conflictMsg);
        } else if (
          lowerMessage.includes('phone') ||
          lowerMessage.includes('mobile')
        ) {
          updatedErrors.phone = DUPLICATE_PHONE_MSG;
          updatedErrors.general = DUPLICATE_PHONE_MSG;
          setPhoneDuplicateMsg(DUPLICATE_PHONE_MSG);
        }

        setServerErrors(updatedErrors);
      } else if (status === 400 || status === 422 || Object.keys(backendFieldErrors).length > 0) {
        const detailSummary = Object.values(backendFieldErrors).filter(Boolean).join('; ');
        setServerErrors({
          ...backendFieldErrors,
          general: detailSummary || message || 'Please review the highlighted validation errors.',
        });
      } else {
        setServerErrors({ ...backendFieldErrors, general: message });
      }

      formRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setIsSubmitting(false);
    }
  };

  // -------------------------------------------------------
  // 19. Available Ward Beds
  // -------------------------------------------------------

  const availableBeds = wardBeds.filter(bed => bed.status === 'Available');

  // Lock background dashboard / page scrolling while Patient Registration modal is open
  useScrollLock(isPatientModalOpen);

  // Allow Escape key to close the modal safely and restore scroll
  useEffect(() => {
    if (!isPatientModalOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !isSubmitting) {
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPatientModalOpen, isSubmitting]);

  // Do not render the modal when closed (after all hooks).
  if (!isPatientModalOpen) return null;

  const generalAlert = errors.general || duplicateMsg;

  // -------------------------------------------------------
  // 20. UI
  // -------------------------------------------------------

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto overscroll-contain">
      <div className="relative w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col max-h-[calc(100dvh-2rem)] overflow-hidden my-auto">

        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-900 text-white border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">
            <div className="w-8 sm:w-9 h-8 sm:h-9 rounded-xl bg-teal-600 flex items-center justify-center text-white shrink-0">
              <UserPlus className="w-4 sm:w-5 h-4 sm:h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white leading-tight truncate">
                Patient Registration · Lunar Hospitals
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate">
                Super Admin Clinical Intake Console (India Facility)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shrink-0 disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form
          ref={formRef}
          noValidate
          onSubmit={handleSubmit}
          onBlur={markTouched}
          onChange={markDirty}
          className="p-4 sm:p-6 space-y-5 sm:space-y-6 max-h-[82vh] overflow-y-auto overscroll-contain"
        >
          {/* General Error / Duplicate Patient Alert */}
          {generalAlert && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Registration Alert</p>
                <p className="text-[11px] mt-0.5 text-rose-700">{generalAlert}</p>
              </div>
            </div>
          )}

          {/* ============================================= */}
          {/* SECTION 1: PATIENT PERSONAL DETAILS */}
          {/* ============================================= */}

          <div>
            <div className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-100">
              <User className="w-4 h-4 text-teal-700" />
              <span className="text-xs font-bold text-teal-800 uppercase tracking-wider">
                1. Patient Personal Details
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">

              {/* First Name */}
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  First Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="firstName"
                  required
                  placeholder="e.g. Ramesh"
                  value={firstName}
                  onChange={event => {
                    setFirstName(onlyLetters('firstName', event.target.value));
                    clearServerError('firstName');
                    clearServerError('general');
                  }}
                  className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.firstName || duplicateMsg
                    ? 'border-rose-400 bg-rose-50/20'
                    : 'border-slate-200 focus:border-teal-600'
                    }`}
                />
                {nameHint === 'firstName' && <p className="text-[11px] text-amber-600 mt-1">Only letters and spaces are allowed in names.</p>}
                {(errors.firstName || duplicateMsg) && (
                  <p className="text-[11px] text-rose-500 mt-1">
                    {errors.firstName || duplicateMsg}
                  </p>
                )}
              </div>

              {/* Last Name */}
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Last Name
                </label>
                <input
                  type="text"
                  name="lastName"
                  placeholder="e.g. Sharma"
                  value={lastName}
                  onChange={event => setLastName(onlyLetters('lastName', event.target.value))}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
                />
                {nameHint === 'lastName' && <p className="text-[11px] text-amber-600 mt-1">Only letters and spaces are allowed in names.</p>}
              </div>

              {/* Gender */}
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Gender <span className="text-rose-500">*</span>
                </label>
                <Autocomplete
                  name="gender"
                  value={gender}
                  onChange={v => {
                    setGender(v);
                    clearServerError('gender');
                  }}
                  options={['Male', 'Female', 'Other']}
                  placeholder="Select Gender"
                />
                {errors.gender && (
                  <p className="text-[11px] text-rose-500 mt-1">{errors.gender}</p>
                )}
              </div>

              {/* Date of Birth */}
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Date of Birth <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  name="dob"
                  required
                  max={todayStr}
                  value={dob}
                  onChange={event => {
                    setDob(event.target.value);
                    clearServerError('dob');
                  }}
                  className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.dob
                    ? 'border-rose-400 bg-rose-50/20'
                    : 'border-slate-200 focus:border-teal-600'
                    }`}
                />
                {errors.dob && (
                  <p className="text-[11px] text-rose-500 mt-1">{errors.dob}</p>
                )}
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Calculated Age: {calculateAge(dob)} years
                </p>
              </div>

              {/* Contact Phone */}
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Contact Phone Number (+91) <span className="text-rose-500">*</span>
                </label>
                <PhoneInput
                  name="phone"
                  value={phone}
                  onChange={digits => {
                    setPhone(digits);
                    setPhoneDuplicateMsg('');
                    clearServerError('phone');
                    clearServerError('general');
                  }}
                  error={errors.phone || phoneDuplicateMsg || duplicateMsg}
                  bgClassName="bg-white"
                />
                {(errors.phone || phoneDuplicateMsg || duplicateMsg) && (
                  <p className="text-[11px] text-rose-500 mt-1">
                    {errors.phone || phoneDuplicateMsg || duplicateMsg}
                  </p>
                )}
                {(isCheckingPatient || isCheckingPhoneDuplicate) && (
                  <p className="text-[10px] text-slate-400 mt-1 animate-pulse">
                    Checking existing patient records...
                  </p>
                )}
              </div>

              {/* Email */}
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Email Address <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  name="email"
                  required
                  placeholder="patient@gmail.com"
                  value={email}
                  onChange={event => {
                    setEmail(event.target.value);
                    clearServerError('email');
                  }}
                  className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.email
                    ? 'border-rose-400 bg-rose-50/20'
                    : 'border-slate-200 focus:border-teal-600'
                    }`}
                />
                {errors.email && (
                  <p className="text-[11px] text-rose-500 mt-1">{errors.email}</p>
                )}
              </div>

              {/* Address */}
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Residential Address (India) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="address"
                  required
                  placeholder="#142, 12th Main, Indiranagar, Bengaluru, Karnataka 560038"
                  value={address}
                  onChange={event => {
                    setAddress(event.target.value);
                    clearServerError('address');
                  }}
                  className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.address
                    ? 'border-rose-400 bg-rose-50/20'
                    : 'border-slate-200 focus:border-teal-600'
                    }`}
                />
                {errors.address && (
                  <p className="text-[11px] text-rose-500 mt-1">{errors.address}</p>
                )}
              </div>
            </div>
          </div>

          {/* ============================================= */}
          {/* SECTION 2: RELATIVE DETAILS */}
          {/* ============================================= */}

          <div className="p-4 bg-teal-50/40 rounded-xl border border-teal-100">
            <div className="flex items-center gap-2 pb-2 mb-3 border-b border-teal-100/60">
              <Users2 className="w-4 h-4 text-teal-700" />
              <span className="text-xs font-bold text-teal-800 uppercase tracking-wider">
                2. Accompanying Relative / Attendant Details
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">

              {/* Relative Name */}
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Relative Person Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="relativeName"
                  required
                  placeholder="e.g. Sunita Sharma"
                  value={relativeName}
                  onChange={event => {
                    setRelativeName(onlyLetters('relativeName', event.target.value));
                    clearServerError('relativeName');
                  }}
                  className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.relativeName
                    ? 'border-rose-400 bg-rose-50/20'
                    : 'border-slate-200 focus:border-teal-600'
                    }`}
                />
                {nameHint === 'relativeName' && <p className="text-[11px] text-amber-600 mt-1">Only letters and spaces are allowed in names.</p>}
                {errors.relativeName && (
                  <p className="text-[11px] text-rose-500 mt-1">{errors.relativeName}</p>
                )}
              </div>

              {/* Relationship */}
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Relationship to Patient <span className="text-rose-500">*</span>
                </label>
                <Autocomplete
                  name="relationship"
                  value={relativeRelation}
                  onChange={v => {
                    setRelativeRelation(v);
                    clearServerError('relationship');
                    clearServerError('general');
                  }}
                  options={['Spouse', 'Father', 'Mother', 'Son', 'Daughter', 'Brother', 'Sister', 'Legal Guardian', 'Friend / Caregiver', 'Other Relative']}
                  placeholder="Select Relation"
                  error={Boolean(errors.relationship)}
                />
                {errors.relationship && (
                  <p className="text-[11px] text-rose-500 mt-1">{errors.relationship}</p>
                )}
              </div>

              {/* Relative Phone */}
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Relative Phone (+91) <span className="text-rose-500">*</span>
                </label>
                <PhoneInput
                  name="relativePhone"
                  value={relativePhone}
                  onChange={digits => {
                    setRelativePhone(digits);
                    clearServerError('relativePhone');
                  }}
                  error={errors.relativePhone}
                  bgClassName="bg-white"
                />
                {errors.relativePhone && (
                  <p className="text-[11px] text-rose-500 mt-1">{errors.relativePhone}</p>
                )}
              </div>
            </div>
          </div>

          {/* ============================================= */}
          {/* SECTION 3: CLINICAL DETAILS */}
          {/* ============================================= */}

          <div>
            <div className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-100">
              <HeartPulse className="w-4 h-4 text-teal-700" />
              <span className="text-xs font-bold text-teal-800 uppercase tracking-wider">
                3. Clinical Intake & Blood Group
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">

              {/* Blood Group */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Blood Group <span className="text-rose-500">*</span>
                </label>
                <Autocomplete
                  name="bloodGroup"
                  value={bloodGroup}
                  onChange={v => {
                    setBloodGroup(v);
                    clearServerError('bloodGroup');
                  }}
                  options={[
                    { value: 'A+', label: 'A+ (A Positive)' },
                    { value: 'A-', label: 'A- (A Negative)' },
                    { value: 'B+', label: 'B+ (B Positive)' },
                    { value: 'B-', label: 'B- (B Negative)' },
                    { value: 'AB+', label: 'AB+ (AB Positive)' },
                    { value: 'AB-', label: 'AB- (AB Negative)' },
                    { value: 'O+', label: 'O+ (O Positive)' },
                    { value: 'O-', label: 'O- (O Negative)' },
                    { value: 'Not Provided', label: 'Not Known / Not Provided' },
                  ]}
                  placeholder="-- Select Blood Group --"
                  error={Boolean(errors.bloodGroup)}
                />
                {errors.bloodGroup && (
                  <p className="text-[11px] text-rose-500 mt-1">{errors.bloodGroup}</p>
                )}
              </div>

              {/* Department / Speciality */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Department / Speciality <span className="text-rose-500">*</span>
                  </label>
                  {isLoadingSpecialities && (
                    <span className="text-[10px] text-teal-600 flex items-center gap-1 font-medium">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      Loading...
                    </span>
                  )}
                </div>

                <Autocomplete
                  name="department"
                  value={department}
                  onChange={handleDepartmentChange}
                  options={specialityOptions}
                  placeholder="-- Select Department / Speciality --"
                  emptyOptionLabel="-- Select Department / Speciality --"
                  error={Boolean(errors.department)}
                  disabled={isLoadingSpecialities}
                  required
                />

                {errors.department && (
                  <p className="text-[11px] text-rose-500 mt-1">{errors.department}</p>
                )}
                {specialitiesError && (
                  <p className="text-[10px] text-amber-600 mt-1">
                    {specialitiesError} Using available departments.
                  </p>
                )}
              </div>

              {/* Attending Doctor */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Attending Doctor
                  </label>
                  {isLoadingDoctors && (
                    <span className="text-[10px] text-teal-600 flex items-center gap-1 font-medium">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      Fetching...
                    </span>
                  )}
                </div>

                <Autocomplete
                  name="assignedDoctorId"
                  value={assignedDoctorId}
                  onChange={handleDoctorChange}
                  options={doctorsList}
                  onSearch={doctorSearch.setQuery}
                  loading={isLoadingDoctors}
                  getOptionLabel={d => d.name}
                  getOptionValue={d => String(d.id)}
                  getOptionSubtitle={d =>
                    d.specialization
                      ? `${d.specialization}${d.consultationFee ? ` — ₹${d.consultationFee}` : ''}`
                      : ''
                  }
                  renderOption={(d, { isSelected }) => <DoctorOption doc={d} isSelected={isSelected} />}
                  placeholder={department ? `Search ${department} doctors by name` : 'Search a doctor by name'}
                  emptyOptionLabel="-- Assign Doctor (or leave for triage) --"
                  error={Boolean(errors.assignedDoctorId)}
                />

                {errors.assignedDoctorId && (
                  <p className="text-[11px] text-rose-500 mt-1">{errors.assignedDoctorId}</p>
                )}
                {doctorsError && (
                  <p className="text-[10px] text-amber-600 mt-1">{doctorsError}</p>
                )}
              </div>

              {/* Admission Type */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Admission Type <span className="text-rose-500">*</span>
                </label>
                <Autocomplete
                  value={admissionType}
                  onChange={v => {
                    setAdmissionType(v || 'OPD');
                    setSelectedBed('');
                  }}
                  options={[
                    { value: 'OPD', label: 'Outpatient (OPD)' },
                    { value: 'Inpatient', label: 'Inpatient Admission (IPD)' },
                    { value: 'Emergency', label: 'Trauma / Emergency Admission' },
                  ]}
                  placeholder="Select Admission Type"
                />
              </div>

              {/* Ward Bed */}
              {admissionType === 'Inpatient' && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Allocate Ward Bed (Available: {availableBeds.length} beds)
                  </label>
                  <Autocomplete
                    value={selectedBed}
                    onChange={v => setSelectedBed(v)}
                    options={availableBeds.map(bed => ({
                      value: `${bed.ward} - ${bed.bedNumber}`,
                      label: `${bed.ward} — Bed #${bed.bedNumber} (Sanitized)`,
                    }))}
                    placeholder="-- Select Available Ward Bed --"
                  />
                  {availableBeds.length === 0 && (
                    <p className="text-[11px] text-rose-500 mt-1">
                      No available beds at the moment.
                    </p>
                  )}
                </div>
              )}

              {/* Chief Complaint */}
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reason for Visit <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={2}
                  name="chiefComplaint"
                  required
                  placeholder="Primary clinical symptoms, duration, acute triage severity..."
                  value={chiefComplaint}
                  onChange={event => {
                    setChiefComplaint(event.target.value);
                    clearServerError('chiefComplaint');
                  }}
                  className={`w-full px-3 py-2 text-xs bg-slate-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.chiefComplaint
                    ? 'border-rose-400 bg-rose-50/20'
                    : 'border-slate-200 focus:border-teal-600'
                    }`}
                />
                {errors.chiefComplaint && (
                  <p className="text-[11px] text-rose-500 mt-1">{errors.chiefComplaint}</p>
                )}
              </div>

              {/* Allergies */}
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Known Drug Allergies / Sensitivities
                </label>
                <input
                  type="text"
                  placeholder="e.g. Penicillin, Paracetamol, Latex (or type 'None')"
                  value={allergies}
                  onChange={event => setAllergies(event.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
                />
              </div>

              {/* Medical Notes */}
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Additional Medical Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="Additional medical history or clinical observations..."
                  value={medicalNotes}
                  onChange={event => setMedicalNotes(event.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
                />
              </div>
            </div>
          </div>

          {/* ============================================= */}
          {/* SECTION 4: PATIENT PORTAL CREDENTIALS */}
          {/* ============================================= */}

          <div className="p-4 bg-slate-900/[0.03] rounded-xl border border-slate-200">
            <div className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-200">
              <ShieldAlert className="w-4 h-4 text-teal-700" />
              <span className="text-xs font-bold text-teal-900 uppercase tracking-wider">
                4. Patient Portal Login Credentials
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">

              {/* Username */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Username <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    name="username"
                    required
                    minLength={3}
                    maxLength={50}
                    placeholder="e.g. ramesh.sharma"
                    value={username}
                    onChange={event => {
                      setUsername(event.target.value);
                      clearServerError('username');
                    }}
                    className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.username || usernameTaken
                      ? 'border-rose-400 bg-rose-50/20'
                      : usernameMsg && !usernameTaken
                        ? 'border-emerald-500 bg-emerald-50/20 focus:border-emerald-600'
                        : 'border-slate-200 focus:border-teal-600'
                      }`}
                  />
                  {isCheckingUsername && (
                    <span className="absolute right-3 top-2.5 text-[10px] text-slate-400 animate-pulse">
                      Checking...
                    </span>
                  )}
                </div>
                {errors.username ? (
                  <p className="text-[11px] text-rose-500 mt-1">{errors.username}</p>
                ) : usernameMsg ? (
                  <p
                    className={`text-[11px] mt-1 font-medium ${usernameTaken ? 'text-rose-600' : 'text-emerald-600'
                      }`}
                  >
                    {usernameMsg}
                  </p>
                ) : null}
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Portal Password <span className="text-rose-500">*</span>
                </label>
                <PasswordInput
                  name="password"
                  required
                  minLength={PORTAL_PASSWORD_MIN_LENGTH}
                  maxLength={PORTAL_PASSWORD_MAX_LENGTH}
                  placeholder={PORTAL_PASSWORD_PLACEHOLDER}
                  value={password}
                  onChange={event => {
                    setPassword(event.target.value);
                    clearServerError('password');
                  }}
                  className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.password
                    ? 'border-rose-400 bg-rose-50/20'
                    : 'border-slate-200 focus:border-teal-600'
                    }`}
                />
                {errors.password && (
                  <p className="text-[11px] text-rose-500 mt-1">{errors.password}</p>
                )}
                <p className="text-[10px] text-slate-400 mt-0.5">{PORTAL_PASSWORD_HELPER_TEXT}</p>
              </div>

              {/* Confirm Password */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Confirm Password <span className="text-rose-500">*</span>
                </label>
                <PasswordInput
                  name="confirmPassword"
                  required
                  placeholder={PORTAL_PASSWORD_CONFIRM_PLACEHOLDER}
                  value={confirmPassword}
                  onChange={event => {
                    setConfirmPassword(event.target.value);
                    clearServerError('confirmPassword');
                  }}
                  className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.confirmPassword
                    ? 'border-rose-400 bg-rose-50/20'
                    : 'border-slate-200 focus:border-teal-600'
                    }`}
                />
                {errors.confirmPassword && (
                  <p className="text-[11px] text-rose-500 mt-1">{errors.confirmPassword}</p>
                )}
              </div>
            </div>
          </div>

          {/* ============================================= */}
          {/* ACTION BUTTONS */}
          {/* ============================================= */}

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-4 border-t border-slate-100 shrink-0">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className={MODAL_CANCEL_BTN_CLASS}
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={
                isSubmitting ||
                usernameTaken ||
                isCheckingUsername ||
                patientExists ||
                isCheckingPatient ||
                phoneDuplicateMsg ||
                isCheckingPhoneDuplicate ||
                !isFormValid
              }
              className={MODAL_SUBMIT_BTN_CLASS}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Registering...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Register Patient at Lunar Hospitals
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default PatientRegistrationModal;