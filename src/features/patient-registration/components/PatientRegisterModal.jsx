import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  X,
  UserPlus,
  HeartPulse,
  Users2,
  Calendar,
  AlertCircle,
  CheckCircle2,
  ShieldAlert,
  Copy,
  Check,
  ArrowRight,
  Lock,
  User,
  Loader2,
} from 'lucide-react';
import { useUIStore } from '../../../stores/uiStore';
import { useLandingStore } from '../../../stores/landingStore';
import axiosInstance, { clearInFlightRequests } from '../../../axios/axios';
import { HOSPITAL_DEPARTMENTS, initialDoctors, initialWardBeds } from '../../../portals/superadmin/data/mockData';
import { PhoneInput } from '../../../portals/superadmin/components/PhoneInput';
import { Autocomplete } from '../../../portals/superadmin/components/Autocomplete';
import { PasswordInput } from '../../../portals/superadmin/components/PasswordInput';
import { savePatientEmergencyContact } from '../../../utils/patientEmergencyCache.js';
import {
  validatePersonName,
  validateEmailAddress,
  validatePhoneNumber,
  validateDateOfBirth,
  validateResidentialAddress,
  validatePasswordStrength,
  validateUsernameFormat,
  validateBloodGroupValue,
  generateSuggestedUsername,
} from '../../../utils/patientValidation.js';

export const PatientRegisterModal = () => {
  const navigate = useNavigate();
  const {
    isPatientRegisterModalOpen,
    closePatientRegisterModal,
    openAppointmentModal,
  } = useUIStore();

  // Helper: De-duplicate doctors by id
  const dedupe = (list) => [...new Map((list || []).map((d) => [String(d.id), d])).values()];

  // Helper: Format raw doctor responses cleanly with dynamic field mapping
  const formatDoctorList = (rawList, isLive = false) => {
    if (!Array.isArray(rawList)) return [];
    return dedupe(rawList)
      .map((d) => {
        const id = String(d.id ?? d.doctorId ?? d.DoctorId ?? '');
        const rawName =
          d.DoctorName ||
          d.doctorName ||
          d.name ||
          d.fullName ||
          d.FullName ||
          (d.first_name || d.last_name ? [d.first_name, d.last_name].filter(Boolean).join(' ') : `Specialist ${id}`);
        const name = String(rawName).startsWith('Dr.') ? String(rawName) : `Dr. ${rawName}`;
        const specialization =
          d.DepartmentName ||
          d.departmentName ||
          d.Department ||
          d.department ||
          d.specialization ||
          d.specialty ||
          'General Medicine';
        const deptId = d.DepartmentId ?? d.departmentId ?? null;
        const fee = d.consultation_fee ?? d.consultationFee ?? d.ConsultationFee ?? d.fee ?? 1000;
        return {
          ...d,
          id,
          doctorId: id,
          DoctorId: Number(id) || id,
          name,
          fullName: name,
          specialization,
          specialty: specialization,
          department: specialization,
          DepartmentName: specialization,
          DepartmentId: deptId,
          departmentId: deptId,
          first_name: d.first_name || '',
          last_name: d.last_name || '',
          consultationFee: fee,
          _isLive: Boolean(isLive || d._isLive || d.DoctorId !== undefined || d.DepartmentId !== undefined),
        };
      })
      .filter((d) => d.id);
  };

  // Centralized Landing Store State Management
  const {
    doctors: storeDoctors,
    specialities: storeSpecialities,
    fetchDoctors,
    fetchSpecialities,
    getDoctorsBySpeciality,
  } = useLandingStore();

  // Dynamic Specialities & Doctors state with safe fallback
  const [specialitiesList, setSpecialitiesList] = useState(storeSpecialities?.length > 0 ? storeSpecialities : HOSPITAL_DEPARTMENTS);
  const [isLoadingSpecialities, setIsLoadingSpecialities] = useState(false);
  const [doctorsList, setDoctorsList] = useState(() => {
    if (storeDoctors?.length > 0) return formatDoctorList(storeDoctors, true);
    try {
      const saved = localStorage.getItem('lunar_doctors_v2');
      return saved ? formatDoctorList(JSON.parse(saved), false) : formatDoctorList(initialDoctors, false);
    } catch {
      return formatDoctorList(initialDoctors, false);
    }
  });
  const [isLoadingDoctors, setIsLoadingDoctors] = useState(false);

  const [wardBedsList, setWardBedsList] = useState(() => {
    try {
      const saved = localStorage.getItem('lunar_beds_v2');
      return saved ? JSON.parse(saved) : initialWardBeds;
    } catch {
      return initialWardBeds;
    }
  });

  // Section 1: Patient Personal Details
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState('Male');
  const [dob, setDob] = useState('');
  const [address, setAddress] = useState('');
  const [isCheckingPatient, setIsCheckingPatient] = useState(false);

  // Section 2: Relative / Attendant Details
  const [relativeName, setRelativeName] = useState('');
  const [relativeRelation, setRelativeRelation] = useState('Spouse');
  const [relativePhone, setRelativePhone] = useState('');

  // Section 3: Clinical Intake & Blood Group
  const [bloodGroup, setBloodGroup] = useState('');
  const [department, setDepartment] = useState('');
  const [assignedDoctorId, setAssignedDoctorId] = useState('');
  const [admissionType, setAdmissionType] = useState('OPD');
  const [selectedBed, setSelectedBed] = useState('');
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [allergies, setAllergies] = useState('');
  const [allergyList, setAllergyList] = useState([]);
  const [newAllergyInput, setNewAllergyInput] = useState('');
  const [medicalNotes, setMedicalNotes] = useState('');

  // Section 4: Patient Portal Login Credentials & Live Availability
  const [username, setUsername] = useState('');
  const [isUsernameManuallyEdited, setIsUsernameManuallyEdited] = useState(false);
  const [usernameMsg, setUsernameMsg] = useState('');
  const [isUsernameTaken, setIsUsernameTaken] = useState(false);
  const [isCheckingUsername, setIsCheckingUsername] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Validation & UI State
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [successData, setSuccessData] = useState(null);
  const [copiedMRN, setCopiedMRN] = useState(false);

  // Reset success confirmation and state when modal closes or opens
  useEffect(() => {
    if (!isPatientRegisterModalOpen) {
      setSuccessData(null);
    }
  }, [isPatientRegisterModalOpen]);

  // Keyboard and Scroll Lock handlers
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isPatientRegisterModalOpen) {
        handleClose();
      }
    };
    if (isPatientRegisterModalOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [isPatientRegisterModalOpen]);

  // Synchronize live doctors from landingStore whenever updated
  useEffect(() => {
    if (Array.isArray(storeDoctors) && storeDoctors.length > 0) {
      setDoctorsList(formatDoctorList(storeDoctors, true));
      const dynamicSpecs = [...new Set(storeDoctors.map((d) => d.DepartmentName || d.department || d.specialization).filter(Boolean))];
      if (dynamicSpecs.length > 0) {
        setSpecialitiesList(dynamicSpecs);
      }
    }
  }, [storeDoctors]);

  // Load Specialities and All Doctors dynamically from landingStore when modal opens
  useEffect(() => {
    if (!isPatientRegisterModalOpen) return;

    let isMounted = true;
    const loadSpecsAndDoctors = async () => {
      try {
        setIsLoadingSpecialities(true);
        setIsLoadingDoctors(true);
        const docs = await fetchDoctors(null, true);
        if (isMounted && Array.isArray(docs) && docs.length > 0) {
          setDoctorsList(formatDoctorList(docs, true));
          const dynamicSpecs = [...new Set(docs.map((d) => d.DepartmentName || d.department || d.specialization).filter(Boolean))];
          if (dynamicSpecs.length > 0) {
            setSpecialitiesList(dynamicSpecs);
          }
        }
      } catch (err) {
        console.debug('PatientRegisterModal load note:', err.message);
      } finally {
        if (isMounted) {
          setIsLoadingSpecialities(false);
          setIsLoadingDoctors(false);
        }
      }
    };

    loadSpecsAndDoctors();
    return () => {
      isMounted = false;
    };
  }, [isPatientRegisterModalOpen, fetchDoctors]);

  // Two-way dropdown logic: Handle Department / Speciality selection (Instant Client-side Zero-Network Filter)
  const handleDepartmentChange = (specValue) => {
    const chosenSpec = specValue || '';
    setDepartment(chosenSpec);
    setAssignedDoctorId(''); // Clear selected doctor
    if (errors.department) setErrors((prev) => ({ ...prev, department: '' }));

    if (!chosenSpec) {
      const allDocs = storeDoctors?.length > 0 ? storeDoctors : initialDoctors;
      setDoctorsList(formatDoctorList(allDocs, true));
      return;
    }

    const filtered = getDoctorsBySpeciality(chosenSpec);
    if (filtered?.length > 0) {
      setDoctorsList(formatDoctorList(filtered, true));
    } else {
      const fallbackFiltered = (storeDoctors?.length > 0 ? storeDoctors : initialDoctors).filter((d) => {
        const s = (d.DepartmentName || d.specialty || d.specialization || d.department || '').toLowerCase();
        return s.includes(chosenSpec.toLowerCase()) || chosenSpec.toLowerCase().includes(s);
      });
      setDoctorsList(formatDoctorList(fallbackFiltered.length > 0 ? fallbackFiltered : storeDoctors || initialDoctors, true));
    }
  };

  // Two-way dropdown logic: Handle Doctor selection
  const handleDoctorChange = (selectedDocId, selectedDoc) => {
    const docId = String(selectedDocId || '');
    setAssignedDoctorId(docId);
    if (!docId) return;

    const doc = selectedDoc || doctorsList.find((x) => String(x.id) === docId);
    if (doc?.specialization) {
      setDepartment(doc.specialization);
      if (errors.department) setErrors((prev) => ({ ...prev, department: '' }));
    }
  };

  // Live Username Availability Check (Debounced 500ms): GET /patient-auth/username-available?username=<typed>
  useEffect(() => {
    const trimmed = (username || '').trim();
    if (trimmed.length < 3) {
      setUsernameMsg('');
      setIsUsernameTaken(false);
      setIsCheckingUsername(false);
      return;
    }

    setIsCheckingUsername(true);
    const t = setTimeout(async () => {
      try {
        const res = await axiosInstance.get('/patient-auth/username-available', {
          params: { username: trimmed },
          skipAuth: true,
          timeout: 8000,
        });

        const isAvail = Boolean(res.data?.data?.available ?? res.data?.available);
        if (isAvail) {
          setUsernameMsg('Username is available.');
          setIsUsernameTaken(false);
        } else {
          setUsernameMsg(res.data?.message || 'Username already exists.');
          setIsUsernameTaken(true);
        }
      } catch (err) {
        if (err.response?.status === 422) {
          setUsernameMsg('');
          setIsUsernameTaken(false);
        } else if (err.response?.status === 409) {
          setUsernameMsg(err.response?.data?.message || 'Username already exists.');
          setIsUsernameTaken(true);
        } else {
          // BUG_036: Do not claim username already exists when network/server request fails
          setUsernameMsg('');
          setIsUsernameTaken(false);
        }
      } finally {
        setIsCheckingUsername(false);
      }
    }, 500);

    return () => clearTimeout(t);
  }, [username]);

  // Debounced check if patient with same name and phone already exists
  useEffect(() => {
    const trimmedFirst = firstName.trim();
    const cleanDigits = phone.replace(/\D/g, '').slice(-10);

    if (!trimmedFirst || cleanDigits.length !== 10) {
      setIsCheckingPatient(false);
      return;
    }

    let isMounted = true;
    setIsCheckingPatient(true);

    const timer = setTimeout(async () => {
      try {
        const queryParams = { firstName: trimmedFirst, phone: cleanDigits };
        if (lastName.trim()) queryParams.lastName = lastName.trim();

        const r = await axiosInstance.get('/patient-auth/patient-exists', {
          params: queryParams,
          skipAuth: true,
          timeout: 5000,
        });

        if (!isMounted) return;
        const exists = Boolean(r.data?.data?.exists ?? r.data?.exists);
        if (exists) {
          const msg = r.data?.message || 'A patient with this name and phone number already exists.';
          setErrors((prev) => ({ ...prev, firstName: msg, phone: msg }));
        }
      } catch (err) {
        let storedPatients = [];
        try {
          storedPatients = JSON.parse(localStorage.getItem('lunar_patients_v2') || '[]');
        } catch {
          storedPatients = [];
        }
        const existing = storedPatients.find((p) => {
          const pPhone = (p.phone || '').replace(/\D/g, '').slice(-10);
          const fullName = [trimmedFirst, lastName.trim()].filter(Boolean).join(' ').toLowerCase();
          const pName = (p.name || p.fullName || '').toLowerCase();
          return pPhone === cleanDigits && pName === fullName;
        });
        if (existing && isMounted) {
          setErrors((prev) => ({
            ...prev,
            firstName: 'A patient with this name and phone number already exists.',
            phone: 'A patient with this name and phone number already exists.',
          }));
        }
      } finally {
        if (isMounted) setIsCheckingPatient(false);
      }
    }, 500);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [firstName, lastName, phone]);

  // Calculate age from DOB
  const calculateAge = (birthDate) => {
    if (!birthDate) return 0;
    const birth = new Date(`${birthDate}T00:00:00`);
    if (isNaN(birth.getTime())) return 0;
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    return Math.max(0, age);
  };

  const availableBeds = wardBedsList.filter((b) => b.status === 'Available');

  const handleReset = () => {
    setFirstName('');
    setLastName('');
    setPhone('');
    setEmail('');
    setGender('Male');
    setDob('');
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
    setAllergyList([]);
    setNewAllergyInput('');
    setMedicalNotes('');
    setUsername('');
    setIsUsernameManuallyEdited(false);
    setUsernameMsg('');
    setIsUsernameTaken(false);
    setIsCheckingUsername(false);
    setPassword('');
    setConfirmPassword('');
    setErrors({});
    setSubmitError('');
    setSuccessData(null);
  };

  const handleClose = () => {
    closePatientRegisterModal();
    handleReset();
  };

  const handleCopyMRN = (mrn) => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(mrn);
      setCopiedMRN(true);
      setTimeout(() => setCopiedMRN(false), 2000);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    const newErrors = {};

    // Validations using shared rules (BUG_020, BUG_021, BUG_024, BUG_032, BUG_034, BUG_035)
    const firstNameErr = validatePersonName(firstName, 'First name', 2, 80, true);
    if (firstNameErr) newErrors.firstName = firstNameErr;

    const lastNameErr = validatePersonName(lastName, 'Last name', 1, 80, false);
    if (lastNameErr) newErrors.lastName = lastNameErr;

    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    const phoneErr = validatePhoneNumber(phone, 'Enter a valid 10-digit mobile number', true);
    if (phoneErr) newErrors.phone = phoneErr;

    const dobErr = validateDateOfBirth(dob, true);
    if (dobErr) newErrors.dob = dobErr;

    const addressErr = validateResidentialAddress(address, true);
    if (addressErr) newErrors.address = addressErr;

    const relativeNameErr = validatePersonName(relativeName, 'Accompanying relative / attendant name', 2, 80, true);
    if (relativeNameErr) newErrors.relativeName = relativeNameErr;

    const cleanRelativePhone = relativePhone.replace(/\D/g, '').slice(-10);
    const relativePhoneErr = validatePhoneNumber(relativePhone, 'Enter a valid 10-digit mobile number', true);
    if (relativePhoneErr) newErrors.relativePhone = relativePhoneErr;

    // Blood group is mandatory
    const bloodGroupErr = validateBloodGroupValue(bloodGroup, true);
    if (bloodGroupErr) {
      newErrors.bloodGroup = 'Blood group is mandatory. Please select a valid blood group';
    }

    if (!department && !assignedDoctorId) {
      newErrors.department = 'Department / Speciality or Attending Doctor is required';
    }
    if (!chiefComplaint.trim()) newErrors.chiefComplaint = 'Reason for visit is required';

    const usernameErr = validateUsernameFormat(username, true);
    if (usernameErr) {
      newErrors.username = usernameErr;
    }
    if (isUsernameTaken) {
      newErrors.username = 'Username already exists. Please choose a different username.';
    }

    const emailErr = validateEmailAddress(email, true);
    if (emailErr) {
      newErrors.email = emailErr;
    }

    const passwordErr = validatePasswordStrength(password, true);
    if (passwordErr) {
      newErrors.password = passwordErr;
    }
    if (confirmPassword !== password) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    const trimmedFirst = firstName.trim();
    const trimmedLast = lastName.trim();
    const fullNameStr = [trimmedFirst, trimmedLast].filter(Boolean).join(' ');

    if (trimmedFirst && relativeName.trim() && fullNameStr.toLowerCase() === relativeName.trim().toLowerCase()) {
      newErrors.relativeName = 'Accompanying relative name cannot be the same as patient name';
    }

    let storedPatients = [];
    try {
      storedPatients = JSON.parse(localStorage.getItem('lunar_patients_v2') || '[]');
    } catch {
      storedPatients = [];
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = username.trim().toLowerCase();

    // Rule: Cannot use single email for different patients
    const duplicateEmail = storedPatients.find(
      (p) => p.email && p.email.trim().toLowerCase() === normalizedEmail
    );
    if (duplicateEmail) {
      newErrors.email = 'This email address is already in use by another patient.';
    }

    // Rule: Username must be unique
    const duplicateUsername = storedPatients.find(
      (p) => p.username && p.username.trim().toLowerCase() === normalizedUsername
    );
    if (duplicateUsername) {
      newErrors.username = 'This username is already taken. Please choose a different username.';
    }

    // Rule: Same phone number with identical patient name is rejected (409)
    const existingWithSamePhone = storedPatients.filter((p) => {
      const pPhone = (p.phone || '').replace(/\D/g, '').slice(-10);
      return pPhone === cleanPhone;
    });

    for (const existing of existingWithSamePhone) {
      const existingPatientName = (existing.name || existing.fullName || '').trim().toLowerCase();
      if (existingPatientName === fullNameStr.toLowerCase()) {
        newErrors.firstName = 'A patient with this name and phone number already exists.';
        newErrors.phone = 'A patient with this name and phone number already exists.';
        break;
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    const assignedDoctor = doctorsList.find((d) => String(d.id) === String(assignedDoctorId));
    setIsSubmitting(true);

    let accountUserId = null;
    let backendMRN = null;
    let backendPatientId = null;

    let numericDoctorId = undefined;
    if (assignedDoctorId) {
      const parsed = parseInt(assignedDoctorId, 10);
      if (!isNaN(parsed) && parsed > 0 && assignedDoctor?._isLive) {
        numericDoctorId = parsed;
      }
    }

    let backendGender = 'Male';
    if (gender === 'Female') backendGender = 'Female';
    else if (gender === 'Other') backendGender = 'Other';

    const validBloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown / Not Tested'];
    const backendBloodGroup = validBloodGroups.includes(bloodGroup) && bloodGroup !== 'Unknown / Not Tested' ? bloodGroup : 'O+';

    let backendAdmissionType = 'Outpatient (OPD)';
    if (admissionType === 'Inpatient') {
      backendAdmissionType = 'Inpatient Admission (IPD)';
    } else if (admissionType === 'Emergency') {
      backendAdmissionType = 'Emergency Admission';
    }

    const apiPayload = {
      username: username.trim(),
      password,
      firstName: trimmedFirst,
      phone: cleanPhone,
      email: email.trim().toLowerCase(),
      gender: backendGender,
      dateOfBirth: dob,
      address: address.trim(),
      relativeName: relativeName.trim(),
      relativeRelationship: relativeRelation,
      relativePhone: cleanRelativePhone,
      bloodGroup: backendBloodGroup,
    };

    if (trimmedLast) {
      apiPayload.lastName = trimmedLast;
    }

    const combinedAllergiesList = Array.from(new Set([
      ...allergyList,
      ...(allergies ? allergies.split(',').map((s) => s.trim()).filter(Boolean) : []),
    ]));
    if (combinedAllergiesList.length > 0) {
      apiPayload.allergies = combinedAllergiesList.join(', ');
    }

    if (chiefComplaint && chiefComplaint.trim()) {
      apiPayload.chiefComplaint = chiefComplaint.trim();
    }

    const deptToSubmit = department || assignedDoctor?.specialization;
    if (deptToSubmit && deptToSubmit.trim()) {
      apiPayload.department = deptToSubmit.trim();
    }

    if (numericDoctorId) {
      apiPayload.doctorId = numericDoctorId;
    }

    if (admissionType) {
      apiPayload.admissionType = admissionType;
    }

    if (admissionType === 'Inpatient' && selectedBed) {
      apiPayload.wardBed = selectedBed;
    }

    if (medicalNotes && medicalNotes.trim()) {
      apiPayload.medicalNotes = medicalNotes.trim();
    }

    // Helper: Synchronize newly registered patient to hospital EHR and display confirmation card
    // Exactly matches the AppointmentWizard synchronization architecture
    const synchronizeAndCompleteRegistration = (accountUserId, confirmedMRN, confirmedId, isLiveFromDb = true) => {
      const nowStr = new Date().toLocaleString('en-IN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });

      const newPatient = {
        id: confirmedId,
        mrn: confirmedMRN,
        userId: accountUserId,
        name: fullNameStr,
        fullName: fullNameStr,
        firstName: trimmedFirst,
        lastName: trimmedLast,
        phone: `+91 ${cleanPhone}`,
        email: email.trim(),
        gender,
        dob,
        age: calculateAge(dob),
        address: address.trim(),
        relativeName: relativeName.trim(),
        relativeRelationship: relativeRelation,
        relativePhone: cleanRelativePhone,
        relative: {
          name: relativeName.trim(),
          relationship: relativeRelation,
          phone: `+91 ${cleanRelativePhone}`,
        },
        bloodGroup: bloodGroup || undefined,
        emergencyContact: {
          name: relativeName.trim(),
          relation: relativeRelation,
          relationship: relativeRelation,
          phone: `+91 ${cleanRelativePhone}`,
        },
        department: department || assignedDoctor?.specialization || 'General',
        assignedDoctorId: assignedDoctor?.id,
        assignedDoctorName: assignedDoctor?.name,
        admissionType,
        wardBed: admissionType === 'Inpatient' ? selectedBed : undefined,
        status: admissionType === 'Inpatient' ? 'Admitted' : admissionType === 'Emergency' ? 'Critical' : 'Active OPD',
        chiefComplaint: chiefComplaint.trim(),
        allergies: allergies.trim() || 'No known drug allergies (NKDA)',
        medicalNotes: medicalNotes.trim() || undefined,
        username: username.trim(),
        registeredAt: nowStr,
        isRegisteredViaApi: isLiveFromDb,
      };

      try {
        savePatientEmergencyContact({
          userId: accountUserId,
          patientId: confirmedId,
          patientMRN: confirmedMRN,
          username: username.trim(),
          email: email.trim(),
          phone: cleanPhone,
          fullName: fullNameStr,
          relativeName: relativeName.trim(),
          relativeRelationship: relativeRelation,
          relativePhone: cleanRelativePhone,
        });

        const currentSavedPatients = JSON.parse(localStorage.getItem('lunar_patients_v2') || '[]');
        const nextPatientsList = [newPatient, ...currentSavedPatients.filter((p) => p.mrn !== confirmedMRN && p.id !== confirmedId)];
        localStorage.setItem('lunar_patients_v2', JSON.stringify(nextPatientsList));

        if (admissionType === 'Inpatient' && selectedBed) {
          const storedBeds = JSON.parse(localStorage.getItem('lunar_beds_v2') || JSON.stringify(initialWardBeds));
          const updatedBeds = storedBeds.map((bed) => {
            if (bed.bedNumber === selectedBed || `${bed.ward} - ${bed.bedNumber}` === selectedBed) {
              return {
                ...bed,
                status: 'Occupied',
                patientId: confirmedId,
                patientName: newPatient.name,
                admittedAt: nowStr,
              };
            }
            return bed;
          });
          localStorage.setItem('lunar_beds_v2', JSON.stringify(updatedBeds));
          setWardBedsList(updatedBeds);
        }

        const storedLogs = JSON.parse(localStorage.getItem('lunar_audit_logs_v2') || '[]');
        const newLog = {
          id: `log-${Date.now()}`,
          timestamp: nowStr,
          portal: 'Patient Intake',
          action: `Patient Registered (${isLiveFromDb ? 'Confirmed in DB' : 'Offline Portal Sync'})`,
          details: `Registered ${newPatient.name} (${confirmedMRN}) with login '${newPatient.username}', attendant ${newPatient.relative?.name}. Blood: ${newPatient.bloodGroup || 'Not specified'}. Admission: ${admissionType}.`,
          user: 'Landing Intake Portal',
        };
        localStorage.setItem('lunar_audit_logs_v2', JSON.stringify([newLog, ...storedLogs]));

        // Broadcast real-time sync event across all tabs and portal views
        window.dispatchEvent(new CustomEvent('hms_patient_registered', { detail: newPatient }));
        window.dispatchEvent(new CustomEvent('storage'));
      } catch (storageErr) {
        console.warn('Storage sync error:', storageErr);
      }

      setSuccessData(newPatient);
    };

    setIsSubmitting(true);
    setSubmitError('');

    try {
      // Clear any previous session / token / cached patient state to avoid cross-patient session leakage (BUG_044)
      clearInFlightRequests();
      sessionStorage.removeItem('authToken');
      sessionStorage.removeItem('refreshToken');
      sessionStorage.removeItem('authUser');
      sessionStorage.removeItem('patient_profile');
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('care_local_booked_appointments');
      localStorage.removeItem('care_paid_invoices');
      localStorage.removeItem('care_patient_notifications');
      localStorage.removeItem('care_patient_read_reminders');
      delete axiosInstance.defaults.headers.common['Authorization'];

      // 1. Pure public registration without sending any stale authentication headers (Matches bookAppointmentFromLanding)
      const response = await axiosInstance.post('/patient-auth/register', apiPayload, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: '',
        },
        skipAuth: true,
        timeout: 10000,
      });

      if (response.data && response.data.success !== false) {
        const responseData = response.data?.data || response.data || {};
        const accountUserId = responseData.UserId || responseData.userId || null;
        const backendMRN = responseData.PatientMRN || responseData.patientMRN || responseData.mrn || null;
        const backendPatientId = responseData.PatientId || responseData.patientId || null;

        const confirmedMRN = backendMRN || `LH-MRN-2026-${accountUserId || Math.floor(1000 + Math.random() * 9000)}`;
        const confirmedId = backendPatientId ? String(backendPatientId) : `pat-${Date.now()}`;

        synchronizeAndCompleteRegistration(accountUserId, confirmedMRN, confirmedId, true);
      } else {
        throw new Error(response.data?.message || 'Hospital system rejected patient registration.');
      }
    } catch (apiErr) {
      console.warn('Patient registration API note:', apiErr.message);

      const respData = apiErr.response?.data;
      const respStatus = apiErr.response?.status;
      const respMsg = respData?.message || respData?.Message || '';

      // Field validation errors from backend (HTTP 422)
      if (respStatus === 422 || Array.isArray(respData?.errors) || respData?.fieldErrors) {
        const fieldErrorsMap = {};
        if (Array.isArray(respData?.errors)) {
          respData.errors.forEach((errItem) => {
            const field = errItem?.field || (Array.isArray(errItem?.loc) ? errItem.loc[errItem.loc.length - 1] : null);
            const msg = errItem?.message || errItem?.msg || String(errItem);
            if (field) fieldErrorsMap[field] = msg;
          });
        }
        if (Object.keys(fieldErrorsMap).length > 0) {
          setErrors((prev) => ({ ...prev, ...fieldErrorsMap }));
          setSubmitError(respMsg || 'Please review and fix the highlighted form errors.');
          return;
        }
      }

      // Duplicate username / account conflict (HTTP 409)
      if (respStatus === 409 && (respMsg?.toLowerCase().includes('username') || respMsg?.toLowerCase().includes('already exists'))) {
        setErrors((prev) => ({ ...prev, username: respMsg || 'This username is already taken.' }));
        setSubmitError(respMsg || 'This username is already taken. Please choose another username.');
        return;
      }

      // Display exact error message from backend
      setSubmitError(respMsg || apiErr.message || 'An unexpected error occurred during patient registration.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isPatientRegisterModalOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-y-auto patient-registration-modal-scope">
        {/* Scoped CSS guaranteeing visible, high-contrast dark text in all inputs and selects */}
        <style>{`
          .patient-registration-modal-scope input,
          .patient-registration-modal-scope select,
          .patient-registration-modal-scope textarea {
            color: #0f172a !important;
            background-color: #ffffff !important;
          }
          .patient-registration-modal-scope input::placeholder,
          .patient-registration-modal-scope textarea::placeholder {
            color: #94a3b8 !important;
            opacity: 1 !important;
          }
          .patient-registration-modal-scope select option {
            color: #0f172a !important;
            background-color: #ffffff !important;
          }
          .patient-registration-modal-scope input[type="date"] {
            color-scheme: light !important;
            color: #0f172a !important;
          }
        `}</style>

        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleClose}
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm cursor-pointer"
        />

        {/* Modal Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ type: 'spring', damping: 28, stiffness: 320 }}
          className="relative w-full max-w-4xl my-auto z-10 max-h-[92vh] flex flex-col bg-white text-slate-900 rounded-2xl sm:rounded-3xl border border-teal-500/25 shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white border-b border-teal-800/40 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-teal-600 border border-teal-400/30 flex items-center justify-center text-white shadow-md">
                <UserPlus className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-white leading-tight">
                  Patient Registration · Lunar Hospitals
                </h2>
                <p className="text-xs text-slate-300 mt-0.5">
                  Patient Registration & Admission Portal
                </p>
              </div>
            </div>
            <button
              onClick={handleClose}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body: Form or Success Card */}
          {successData ? (
            /* ================= SUCCESS CONFIRMATION SCREEN ================= */
            <div className="p-6 sm:p-8 overflow-y-auto space-y-6 text-slate-900">
              <div className="text-center max-w-md mx-auto">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-600 shadow-inner mb-3">
                  <CheckCircle2 className="w-9 h-9 text-teal-600" />
                </div>
                <h3 className="text-xl sm:text-2xl font-black text-slate-900 uppercase tracking-tight">
                  Patient Registered Successfully!
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 mt-1">
                  The clinical intake profile has been created and synced with Lunar Hospitals medical database.
                </p>
              </div>

              {/* Official MRN Digital Identity Card */}
              <div className="max-w-xl mx-auto bg-gradient-to-br from-slate-900 via-slate-800 to-[#102a2d] text-white rounded-2xl p-6 border border-teal-500/30 shadow-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-48 h-48 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

                <div className="flex items-center justify-between pb-4 border-b border-white/10">
                  <div>
                    <span className="text-[10px] font-mono tracking-widest text-teal-300 uppercase">
                      LUNAR HOSPITALS • MEDICAL RECORD
                    </span>
                    <h4 className="text-lg font-bold text-white mt-0.5">{successData.name}</h4>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-teal-300 bg-teal-950/80 px-2.5 py-1 rounded-md border border-teal-500/30">
                      {successData.mrn}
                    </span>
                    <button
                      onClick={() => handleCopyMRN(successData.mrn)}
                      className="p-1.5 text-slate-300 hover:text-white bg-white/10 hover:bg-white/20 rounded-md transition-colors cursor-pointer"
                      title="Copy MRN"
                    >
                      {copiedMRN ? <Check className="w-4 h-4 text-teal-300" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4 text-xs font-mono">
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">Gender & Age</span>
                    <span className="font-semibold text-slate-200">
                      {successData.gender}, {successData.age} yrs
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">Blood Group</span>
                    <span className="font-semibold text-amber-300">
                      {successData.bloodGroup || 'Pending Screen'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">Admission Type</span>
                    <span className="font-semibold text-teal-300">{successData.admissionType}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">Speciality</span>
                    <span className="font-semibold text-slate-200 truncate block">
                      {successData.department}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">Attending Doctor</span>
                    <span className="font-semibold text-slate-200 truncate block">
                      {successData.assignedDoctorName || 'To Be Assigned'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">Contact (+91)</span>
                    <span className="font-semibold text-slate-200">{successData.phone}</span>
                  </div>
                </div>

                {/* Login Notice */}
                <div className="mt-5 pt-4 border-t border-white/10 flex items-center justify-between bg-white/5 p-3 rounded-xl">
                  <div>
                    <span className="text-[10px] text-teal-300 font-bold uppercase tracking-wider block">
                      Patient Portal Login
                    </span>
                    <span className="text-xs text-slate-300">
                      Username: <strong className="text-white font-mono">{successData.username}</strong>
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 bg-white/10 px-2 py-0.5 rounded">
                    Password as configured
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-4">
                <button
                  onClick={() => {
                    handleClose();
                    navigate('/login');
                  }}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 rounded-full transition-all shadow-md cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Proceed to Patient Login</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={() => {
                    handleClose();
                    openAppointmentModal();
                  }}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-full transition-all cursor-pointer"
                >
                  <Calendar className="w-3.5 h-3.5 text-teal-700" />
                  <span>Book Appointment Now</span>
                </button>

                <button
                  onClick={handleReset}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                >
                  <span>Register Another</span>
                </button>

                <button
                  onClick={handleClose}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-full transition-colors cursor-pointer"
                >
                  <span>Close</span>
                </button>
              </div>
            </div>
          ) : (
            /* ================= FORM BODY ================= */
            <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 overflow-y-auto max-h-[calc(90vh-130px)] text-slate-900">
              {submitError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-rose-800 text-xs">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <strong className="font-bold">Registration Notice:</strong> {submitError}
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
                      onChange={(e) => {
                        const val = e.target.value;
                        setFirstName(val);
                        if (errors.firstName) setErrors((prev) => ({ ...prev, firstName: '' }));
                        if (!isUsernameManuallyEdited) {
                          setUsername(generateSuggestedUsername(val, lastName));
                        }
                      }}
                      className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.firstName
                        ? 'border-rose-400 bg-rose-50/20'
                        : 'border-slate-200 focus:border-teal-600'
                        }`}
                    />
                    {errors.firstName && (
                      <p className="text-[11px] text-rose-500 mt-1">{errors.firstName}</p>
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
                      onChange={(e) => {
                        const val = e.target.value;
                        setLastName(val);
                        if (errors.lastName) setErrors((prev) => ({ ...prev, lastName: '' }));
                        if (!isUsernameManuallyEdited) {
                          setUsername(generateSuggestedUsername(firstName, val));
                        }
                      }}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
                    />
                  </div>

                  {/* Gender */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Gender <span className="text-rose-500">*</span>
                    </label>
                    <select
                      name="gender"
                      value={gender}
                      onChange={(e) => {
                        setGender(e.target.value);
                        if (errors.gender) setErrors((prev) => ({ ...prev, gender: '' }));
                      }}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 cursor-pointer"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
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
                      max={new Date().toISOString().split('T')[0]}
                      value={dob}
                      onChange={(e) => {
                        setDob(e.target.value);
                        if (errors.dob) setErrors((prev) => ({ ...prev, dob: '' }));
                      }}
                      className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.dob
                        ? 'border-rose-400 bg-rose-50/20'
                        : 'border-slate-200 focus:border-teal-600'
                        }`}
                    />
                    {errors.dob && (
                      <p className="text-[11px] text-rose-500 mt-1">{errors.dob}</p>
                    )}
                    {dob && (
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Calculated Age: {calculateAge(dob)} years
                      </p>
                    )}
                  </div>

                  {/* Contact Phone */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Contact Phone Number (+91) <span className="text-rose-500">*</span>
                    </label>
                    <PhoneInput
                      name="phone"
                      value={phone}
                      onChange={(digits) => {
                        setPhone(digits);
                        if (errors.phone) setErrors((prev) => ({ ...prev, phone: '' }));
                      }}
                      error={errors.phone}
                      bgClassName="bg-white"
                      placeholder="98765 43210"
                    />
                    {errors.phone && (
                      <p className="text-[11px] text-rose-500 mt-1">{errors.phone}</p>
                    )}
                    {isCheckingPatient && (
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
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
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
                      onChange={(e) => {
                        setAddress(e.target.value);
                        if (errors.address) setErrors((prev) => ({ ...prev, address: '' }));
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
                      onChange={(e) => {
                        setRelativeName(e.target.value);
                        if (errors.relativeName) setErrors((prev) => ({ ...prev, relativeName: '' }));
                      }}
                      className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.relativeName
                        ? 'border-rose-400 bg-rose-50/20'
                        : 'border-slate-200 focus:border-teal-600'
                        }`}
                    />
                    {errors.relativeName && (
                      <p className="text-[11px] text-rose-500 mt-1">{errors.relativeName}</p>
                    )}
                  </div>

                  {/* Relationship */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Relationship to Patient <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={relativeRelation}
                      onChange={(e) => setRelativeRelation(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 cursor-pointer"
                    >
                      <option value="Spouse">Spouse</option>
                      <option value="Father">Father</option>
                      <option value="Mother">Mother</option>
                      <option value="Son">Son</option>
                      <option value="Daughter">Daughter</option>
                      <option value="Brother">Brother</option>
                      <option value="Sister">Sister</option>
                      <option value="Legal Guardian">Legal Guardian</option>
                      <option value="Friend / Caregiver">Friend / Caregiver</option>
                      <option value="Other Relative">Other Relative</option>
                    </select>
                  </div>

                  {/* Relative Phone */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Relative Phone (+91) <span className="text-rose-500">*</span>
                    </label>
                    <PhoneInput
                      name="relativePhone"
                      value={relativePhone}
                      onChange={(digits) => {
                        setRelativePhone(digits);
                        if (errors.relativePhone) setErrors((prev) => ({ ...prev, relativePhone: '' }));
                      }}
                      error={errors.relativePhone}
                      placeholder="98765 43210"
                      bgClassName="bg-white"
                    />
                    {errors.relativePhone && (
                      <p className="text-[11px] text-rose-500 mt-1">{errors.relativePhone}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* ============================================= */}
              {/* SECTION 3: CLINICAL INTAKE & BLOOD GROUP */}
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
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Blood Group <span className="text-rose-500">*</span>
                    </label>
                    <select
                      name="bloodGroup"
                      value={bloodGroup}
                      onChange={(e) => {
                        setBloodGroup(e.target.value);
                        if (errors.bloodGroup) setErrors((prev) => ({ ...prev, bloodGroup: '' }));
                      }}
                      className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 font-medium cursor-pointer ${errors.bloodGroup
                        ? 'border-rose-400 bg-rose-50/20'
                        : 'border-slate-200 focus:border-teal-600'
                        }`}
                    >
                      <option value="">-- Select Blood Group --</option>
                      <option value="A+">A+ (A Positive)</option>
                      <option value="A-">A- (A Negative)</option>
                      <option value="B+">B+ (B Positive)</option>
                      <option value="B-">B- (B Negative)</option>
                      <option value="AB+">AB+ (AB Positive)</option>
                      <option value="AB-">AB- (AB Negative)</option>
                      <option value="O+">O+ (O Positive)</option>
                      <option value="O-">O- (O Negative)</option>
                      <option value="Unknown / Not Tested">Unknown / Pending Lab Confirmation</option>
                    </select>
                    {errors.bloodGroup && (
                      <p className="text-[11px] text-rose-500 mt-1">{errors.bloodGroup}</p>
                    )}
                  </div>

                  {/* Department / Speciality */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-semibold text-slate-800">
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
                      options={specialitiesList}
                      placeholder="-- Select Department / Spec"
                      emptyOptionLabel="-- Select Department / Spec"
                      error={Boolean(errors.department)}
                      disabled={isLoadingSpecialities}
                      required
                    />
                    {errors.department && (
                      <p className="text-[11px] text-rose-500 mt-1">{errors.department}</p>
                    )}
                  </div>

                  {/* Attending Doctor */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-semibold text-slate-800">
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
                      getOptionLabel={(d) => d.name}
                      getOptionValue={(d) => String(d.id)}
                      getOptionSubtitle={(d) =>
                        d.specialization
                          ? `${d.specialization}${d.consultationFee ? ` — ₹${d.consultationFee}` : ''}`
                          : ''
                      }
                      placeholder={
                        isLoadingDoctors
                          ? 'Loading doctors...'
                          : '-- Assign Doctor (or leave for'
                      }
                      emptyOptionLabel="-- Assign Doctor (or leave for"
                      disabled={isLoadingDoctors}
                    />
                    {errors.assignedDoctorId && (
                      <p className="text-[11px] text-rose-500 mt-1">{errors.assignedDoctorId}</p>
                    )}
                  </div>

                  {/* Admission Type */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Admission Type <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={admissionType}
                      onChange={(e) => {
                        setAdmissionType(e.target.value);
                        setSelectedBed('');
                      }}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 font-medium cursor-pointer"
                    >
                      <option value="OPD">Outpatient (OPD)</option>
                      <option value="Inpatient">Inpatient Admission (IPD)</option>
                      <option value="Emergency">Trauma / Emergency Admission</option>
                    </select>
                  </div>

                  {/* Ward Bed */}
                  {admissionType === 'Inpatient' && (
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-800 mb-1">
                        Allocate Ward Bed (Available: {availableBeds.length} beds)
                      </label>
                      <select
                        value={selectedBed}
                        onChange={(e) => setSelectedBed(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 font-mono cursor-pointer"
                      >
                        <option value="">-- Select Available Ward Bed --</option>
                        {availableBeds.map((bed) => (
                          <option key={bed.id} value={`${bed.ward} - ${bed.bedNumber}`}>
                            {bed.ward} — Bed #{bed.bedNumber} (Sanitized)
                          </option>
                        ))}
                      </select>
                      {availableBeds.length === 0 && (
                        <p className="text-[11px] text-rose-500 mt-1">
                          No available beds at the moment.
                        </p>
                      )}
                    </div>
                  )}

                  {/* Reason for Visit * */}
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Reason for Visit <span className="text-rose-500">*</span>
                    </label>
                    <textarea
                      rows={2}
                      required
                      placeholder="Primary clinical symptoms, duration, acute triage severity..."
                      value={chiefComplaint}
                      onChange={(e) => {
                        setChiefComplaint(e.target.value);
                        if (errors.chiefComplaint) setErrors((prev) => ({ ...prev, chiefComplaint: '' }));
                      }}
                      className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.chiefComplaint
                        ? 'border-rose-400 bg-rose-50/20'
                        : 'border-slate-200 focus:border-teal-600'
                        }`}
                    />
                    {errors.chiefComplaint && (
                      <p className="text-[11px] text-rose-500 mt-1">{errors.chiefComplaint}</p>
                    )}
                  </div>

                  {/* Allergies (BUG_022: Dynamic row addition) */}
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Known Drug Allergies / Sensitivities
                    </label>
                    {allergyList.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {allergyList.map((alg) => (
                          <span
                            key={alg}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200"
                          >
                            {alg}
                            <button
                              type="button"
                              onClick={() => setAllergyList((prev) => prev.filter((x) => x !== alg))}
                              className="text-rose-400 hover:text-rose-700 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        placeholder="e.g. Penicillin, Latex (or type 'None')"
                        value={newAllergyInput}
                        onChange={(e) => setNewAllergyInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const trimmed = newAllergyInput.trim();
                            if (trimmed && !allergyList.includes(trimmed)) {
                              setAllergyList([...allergyList, trimmed]);
                              setNewAllergyInput('');
                            }
                          }
                        }}
                        className="flex-1 px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const trimmed = newAllergyInput.trim();
                          if (trimmed && !allergyList.includes(trimmed)) {
                            setAllergyList([...allergyList, trimmed]);
                            setNewAllergyInput('');
                          }
                        }}
                        className="px-3.5 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap shadow-sm"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Add Known Allergy</span>
                      </button>
                    </div>
                  </div>

                  {/* Additional Medical Notes */}
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Additional Medical Notes
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Additional medical history or clinical observations..."
                      value={medicalNotes}
                      onChange={(e) => setMedicalNotes(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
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
                    4. Patient Registration
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  {/* Username */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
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
                        onChange={(e) => {
                          setIsUsernameManuallyEdited(true);
                          setUsername(e.target.value);
                          if (errors.username) setErrors((prev) => ({ ...prev, username: '' }));
                        }}
                        className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.username || isUsernameTaken
                          ? 'border-rose-400 bg-rose-50/20'
                          : usernameMsg && !isUsernameTaken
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
                        className={`text-[11px] mt-1 font-medium ${isUsernameTaken ? 'text-rose-600' : 'text-emerald-600'
                          }`}
                      >
                        {usernameMsg}
                      </p>
                    ) : null}
                  </div>

                  {/* Password */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Password <span className="text-rose-500">*</span>
                    </label>
                    <PasswordInput
                      name="password"
                      required
                      placeholder="Min. 6 characters"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (errors.password) setErrors((prev) => ({ ...prev, password: '' }));
                      }}
                      className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.password
                        ? 'border-rose-400 bg-rose-50/20'
                        : 'border-slate-200 focus:border-teal-600'
                        }`}
                    />
                    {errors.password && (
                      <p className="text-[11px] text-rose-500 mt-1">{errors.password}</p>
                    )}
                  </div>

                  {/* Confirm Password */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-800 mb-1">
                      Confirm Password <span className="text-rose-500">*</span>
                    </label>
                    <PasswordInput
                      name="confirmPassword"
                      required
                      placeholder="Re-enter password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (errors.confirmPassword) setErrors((prev) => ({ ...prev, confirmPassword: '' }));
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
                  className="w-full sm:w-auto px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors disabled:opacity-50 cursor-pointer text-center"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting || isUsernameTaken || isCheckingUsername}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 text-xs sm:text-sm font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap min-w-[160px]"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      <span>Registering...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Register Patient</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default PatientRegisterModal;
