import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  X,
  Stethoscope,
  GraduationCap,
  Clock,
  Phone,
  Mail,
  Building,
  DollarSign,
  Award,
  CheckCircle2,
  CalendarCheck,
  Calendar,
  User,
  Loader2,
  AlertCircle
} from 'lucide-react';
import { useHMS } from '../context/HMSContext.jsx';
import { Autocomplete } from './Autocomplete.jsx';
import { PhoneInput } from './PhoneInput.jsx';
import { TimeRangePicker } from './TimeRangePicker.jsx';
import { useFormValidation } from '../hooks/useFormValidation.js';
import { PasswordInput } from './PasswordInput.jsx';
import { DoctorProfileImageField } from './DoctorProfileImageField.jsx';
import {
  PORTAL_PASSWORD_MIN_LENGTH,
  PORTAL_PASSWORD_MAX_LENGTH,
  PORTAL_PASSWORD_PLACEHOLDER,
  PORTAL_PASSWORD_CONFIRM_PLACEHOLDER,
  PORTAL_PASSWORD_HELPER_TEXT,
  validatePortalPasswordFields,
} from '../utils/portalPasswordValidation.js';
import { MODAL_CANCEL_BTN_CLASS, MODAL_SUBMIT_BTN_CLASS } from '../utils/buttonStyles.js';
import { fetchDepartments } from '../../../services/specialityDoctorService.js';
import { doctorAvailabilityService } from '../../../services/doctorAvailabilityService.js';
import {
  DEFAULT_SLOT_MINUTES,
  normalizeSlotMinutes,
  hasDoctorScheduleChanged,
  generateExpectedTimeSlots,
} from '../../../utils/doctorScheduleSync.js';
import {
  normalizeDoctorValues,
  formatOpdTimings12H,
  validateOpdTimings,
  validateIndianMobile,
  validateHumanName,
  createNameFieldHandlers,
  formatDateInput,
  validateEmploymentDates,
  parseTime,
  formatTime,
  timeToMinutes,
  parseTimeRangeTo24H,
  convertTo24Hour,
  mapDutyStatus,
  resolveDoctorKey,
  resolveDoctorProfileImage,
  buildDoctorUpdatePayload
} from '../utils/doctorFormValidation.js';

export {
  normalizeDoctorValues,
  formatOpdTimings12H,
  validateOpdTimings,
  validateIndianMobile,
  formatDateInput,
  validateEmploymentDates,
  parseTime,
  formatTime,
  timeToMinutes,
  parseTimeRangeTo24H,
  convertTo24Hour,
  mapDutyStatus,
  resolveDoctorKey,
  buildDoctorUpdatePayload
};

export const editSnapshot = (v) => JSON.stringify(normalizeDoctorValues(v));

export const DoctorRegistrationModal = ({ doctorToEdit: propDoctorToEdit } = {}) => {
  const {
    isDoctorModalOpen,
    setIsDoctorModalOpen,
    registerDoctor,
    updateDoctor,
    doctorToEdit: contextDoctorToEdit,
    setDoctorToEdit: contextSetDoctorToEdit,
  } = useHMS();

  const editingDoctor = propDoctorToEdit || contextDoctorToEdit;

  // Form states
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [gender, setGender] = useState('');
  const [specialty, setSpecialty] = useState('Cardiology');
  const [experience, setExperience] = useState(10);
  const [qualification, setQualification] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  // Employment Details
  const [dateOfJoining, setDateOfJoining] = useState('');
  const [currentlyWorking, setCurrentlyWorking] = useState(true);
  const [lastWorkingDate, setLastWorkingDate] = useState('');

  // Additional Indian HMS properties
  const [consultationFee, setConsultationFee] = useState(1000); // in INR ₹
  const [roomNumber, setRoomNumber] = useState('OPD Suite 201');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [opdTimings, setOpdTimings] = useState('09:00 AM - 02:00 PM');
  const [selectedDays, setSelectedDays] = useState(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  const [slotMinutes, setSlotMinutes] = useState(DEFAULT_SLOT_MINUTES);
  const [status, setStatus] = useState('On Duty');
  const [liveAvailabilityRows, setLiveAvailabilityRows] = useState([]);
  const slotMinutesTouchedRef = useRef(false);

  // Doctor portal login credentials
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Snapshot of original normalized doctor profile values (for change detection in edit mode)
  const [initialSnapshot, setInitialSnapshot] = useState(null);

  // Backend (server-side) field errors; client-side errors are derived live below
  const [serverErrors, setErrors] = useState({});
  const [nameInputErrors, setNameInputErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [initialEditSnapshot, setInitialEditSnapshot] = useState(null); // edit mode: values the form opened with

  // Specialities API state
  const [specialities, setSpecialities] = useState([]);
  const [departments, setDepartments] = useState([]); // [{ id, name }] from GET /doctors/departments
  const [isLoadingSpecialities, setIsLoadingSpecialities] = useState(false);
  const [specialitiesError, setSpecialitiesError] = useState(null);

  // Profile Picture state
  const [existingImageUrl, setExistingImageUrl] = useState('');
  const [compressedImage, setCompressedImage] = useState(null);
  const [isImageRemoved, setIsImageRemoved] = useState(false);
  const compressedPreviewRef = useRef('');

  const replaceCompressedImage = useCallback((nextImage) => {
    if (compressedPreviewRef.current && compressedPreviewRef.current !== nextImage?.previewUrl) {
      URL.revokeObjectURL(compressedPreviewRef.current);
    }
    compressedPreviewRef.current = nextImage?.previewUrl || '';
    setCompressedImage(nextImage);
    if (nextImage) {
      setIsImageRemoved(false);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (compressedPreviewRef.current) {
        URL.revokeObjectURL(compressedPreviewRef.current);
        compressedPreviewRef.current = '';
      }
    };
  }, []);

  // Fetch specialities when modal opens
  useEffect(() => {
    if (!isDoctorModalOpen) return;
    let isMounted = true;
    setIsLoadingSpecialities(true);
    setSpecialitiesError(null);

    fetchDepartments()
      .then((depts) => {
        if (isMounted) {
          const data = depts.map((d) => d.name);
          setDepartments(depts);
          setSpecialities(data);
          if (data && data.length > 0 && !editingDoctor && !specialty) {
            setSpecialty(data[0]);
          }
        }
      })
      .catch((err) => {
        if (isMounted) {
          console.warn('DoctorRegistrationModal: fetchDepartments error, using fallback:', err?.message);
          const fallback = ['Cardiology', 'Neurology', 'Orthopedics', 'Pediatrics', 'Oncology', 'General Internal Medicine'];
          setSpecialities(fallback);
          if (!specialty) setSpecialty('Cardiology');
        }
      })
      .finally(() => {
        if (isMounted) setIsLoadingSpecialities(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isDoctorModalOpen]);

  // Form initialization tracking to avoid overwriting live user edits on re-renders
  const initializedDoctorKeyRef = useRef(null);

  const applyDoctorToForm = useCallback((doc) => {
    if (!doc) return;
    const rawName = doc.name || '';
    const cleanName = rawName.replace(/^Dr\.?\s*/i, '').trim();
    const nameParts = cleanName.split(' ');
    const parsedFirst = doc.firstName || doc.first_name || doc.FirstName || nameParts[0] || '';
    const parsedLast = doc.lastName !== undefined && doc.lastName !== null
      ? doc.lastName
      : doc.last_name || doc.LastName || nameParts.slice(1).join(' ') || '';
    const parsedPhone = doc.phone
      ? String(doc.phone).replace('+91', '').replace(/\D/g, '').slice(-10)
      : '';
    const parsedFee =
      doc.consultationFee !== undefined && doc.consultationFee !== null
        ? Number(doc.consultationFee)
        : (doc.ConsultationFee !== undefined && doc.ConsultationFee !== null ? Number(doc.ConsultationFee) : 1000);
    const rawExp =
      doc.yearsOfExperience !== undefined && doc.yearsOfExperience !== null
        ? doc.yearsOfExperience
        : doc.experience !== undefined && doc.experience !== null
        ? doc.experience
        : (doc.years_of_experience ?? 10);
    const parsedExp = Number(rawExp) || 0;

    let parsedDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
    const rawDays = doc.availableDays ?? doc.AvailableDays ?? doc.selectedDays;
    if (Array.isArray(rawDays) && rawDays.length > 0) {
      parsedDays = rawDays;
    } else if (typeof rawDays === 'string') {
      const splitDays = rawDays.split(',').map((s) => s.trim()).filter(Boolean);
      if (splitDays.length > 0) parsedDays = splitDays;
    }

    let parsedTimings = '09:00 AM - 02:00 PM';
    if (doc.opdTimings) {
      parsedTimings = formatOpdTimings12H(doc.opdTimings);
    } else if (doc.opdStartTime && doc.opdEndTime) {
      parsedTimings = formatOpdTimings12H(`${doc.opdStartTime} - ${doc.opdEndTime}`);
    } else if (doc.ShiftTime || doc.shiftTime) {
      parsedTimings = formatOpdTimings12H(doc.ShiftTime || doc.shiftTime);
    }

    const parsedSpecialty = doc.departmentName || doc.DepartmentName || doc.specialization || doc.specialty || doc.Specialization || 'Cardiology';
    const parsedGender = doc.gender || doc.Gender || 'Male';
    const parsedQualification = doc.qualificationDegree || doc.qualification || doc.qualification_degree || '';
    const parsedEmail = (doc.email || doc.Email || '').trim().toLowerCase();
    const parsedRoom = doc.opdCabin || doc.roomNumber || doc.OpdCabin || 'OPD Suite 201';
    const parsedLicense = doc.registrationNumber || doc.licenseNumber || doc.RegistrationNumber || '';
    const parsedStatus = mapDutyStatus(doc.dutyStatus || doc.status || doc.DutyStatus);

    const existingDate =
      doc.dateOfJoining ||
      doc.joiningDate ||
      doc.joinedDate ||
      doc.doj ||
      doc.DOJ ||
      doc.createdAt ||
      doc.rawCreatedAt;
    const parsedDoj = existingDate
      ? formatDateInput(existingDate)
      : formatDateInput(new Date());

    const parsedCurrentlyWorking =
      doc.currentlyWorking !== undefined && doc.currentlyWorking !== null
        ? Boolean(doc.currentlyWorking)
        : doc.isCurrentlyWorking !== undefined && doc.isCurrentlyWorking !== null
        ? Boolean(doc.isCurrentlyWorking)
        : !(doc.lastWorkingDate || doc.relievingDate || doc.dateOfRelieving);
    const parsedLastWorkingDate = parsedCurrentlyWorking
      ? ''
      : formatDateInput(
          doc.lastWorkingDate ||
          doc.relievingDate ||
          doc.dateOfRelieving ||
          ''
        );

  const parsedSlotMinutes = normalizeSlotMinutes(
      doc.slotMinutes ?? doc.SlotMinutes ?? doc.slotDuration,
      DEFAULT_SLOT_MINUTES
    );

    setFirstName(parsedFirst);
    setLastName(parsedLast);
    setGender(parsedGender);
    setSpecialty(parsedSpecialty);
    setExperience(parsedExp);
    setQualification(parsedQualification);
    setPhone(parsedPhone);
    setEmail(parsedEmail);
    setDateOfJoining(parsedDoj);
    setCurrentlyWorking(parsedCurrentlyWorking);
    setLastWorkingDate(parsedLastWorkingDate);
    setConsultationFee(parsedFee);
    setRoomNumber(parsedRoom);
    setLicenseNumber(parsedLicense);
    setOpdTimings(parsedTimings);
    setSelectedDays(parsedDays);
    setSlotMinutes(parsedSlotMinutes);
    slotMinutesTouchedRef.current = false;
    setStatus(parsedStatus);
    setUsername(doc.username || '');
    setPassword('');
    setConfirmPassword('');
    setExistingImageUrl(resolveDoctorProfileImage(doc));
    replaceCompressedImage(null);
    setIsImageRemoved(false);
    setErrors({});
    setNameInputErrors({});

    const initialData = {
      firstName: parsedFirst,
      lastName: parsedLast,
      gender: parsedGender,
      specialty: parsedSpecialty,
      experience: parsedExp,
      qualification: parsedQualification,
      phone: parsedPhone,
      email: parsedEmail,
      consultationFee: parsedFee,
      roomNumber: parsedRoom,
      licenseNumber: parsedLicense,
      status: parsedStatus,
      selectedDays: parsedDays,
      opdTimings: parsedTimings,
      slotMinutes: parsedSlotMinutes,
      dateOfJoining: parsedDoj,
      currentlyWorking: parsedCurrentlyWorking,
      lastWorkingDate: parsedLastWorkingDate,
    };
    const norm = normalizeDoctorValues(initialData);
    setInitialSnapshot(norm);
    setInitialEditSnapshot(JSON.stringify(norm));
  }, []);

  // Load existing weekly availability rules when editing so slot duration & schedule comparison stay exact
  useEffect(() => {
    if (!isDoctorModalOpen || !editingDoctor) {
      setLiveAvailabilityRows([]);
      return;
    }
    const rawDocId = editingDoctor.DoctorId ?? editingDoctor.doctorId ?? editingDoctor.id;
    const numDocId = Number(rawDocId);
    if (!Number.isFinite(numDocId) || numDocId <= 0) {
      setLiveAvailabilityRows([]);
      return;
    }

    let alive = true;
    doctorAvailabilityService
      .getDoctorAvailability(numDocId)
      .then((rows) => {
        if (!alive) return;
        const list = Array.isArray(rows) ? rows : [];
        setLiveAvailabilityRows(list);
        if (list.length > 0 && !slotMinutesTouchedRef.current) {
          const firstValidRow = list.find((r) => {
            const m = Number(r?.SlotMinutes ?? r?.slotMinutes);
            return Number.isInteger(m) && m >= 5 && m <= 240;
          });
          if (firstValidRow) {
            const dbSlotMins = Number(firstValidRow.SlotMinutes ?? firstValidRow.slotMinutes);
            setSlotMinutes(dbSlotMins);
            setInitialSnapshot((prev) => (prev ? { ...prev, slotMinutes: dbSlotMins } : prev));
          }
        }
      })
      .catch(() => {
        if (alive) setLiveAvailabilityRows([]);
      });

    return () => {
      alive = false;
    };
  }, [isDoctorModalOpen, editingDoctor]);

  // Populate form when editing an existing doctor; reset when registering
  useEffect(() => {
    if (!isDoctorModalOpen) {
      initializedDoctorKeyRef.current = null;
      setInitialSnapshot(null);
      setInitialEditSnapshot(null);
      setExistingImageUrl('');
      replaceCompressedImage(null);
      setIsImageRemoved(false);
      setNameInputErrors({});
      return;
    }

    const currentKey = editingDoctor
      ? (resolveDoctorKey(editingDoctor) || editingDoctor.id || editingDoctor.DoctorId || editingDoctor.doctorId || editingDoctor.username || 'editing')
      : 'new';

    // Prevent overwriting user's in-progress typing if modal is already open for this doctor
    if (initializedDoctorKeyRef.current === currentKey) {
      return;
    }
    initializedDoctorKeyRef.current = currentKey;

    if (editingDoctor) {
      applyDoctorToForm(editingDoctor);
    } else {
      setInitialSnapshot(null);
      setInitialEditSnapshot(null);
      setFirstName('');
      setLastName('');
      setGender('');
      setSpecialty(specialities[0] || 'Cardiology');
      setExperience(10);
      setQualification('');
      setPhone('');
      setEmail('');
      setDateOfJoining(formatDateInput(new Date()));
      setCurrentlyWorking(true);
      setLastWorkingDate('');
      setConsultationFee(1000);
      setRoomNumber('OPD Suite 201');
      setLicenseNumber('');
      setOpdTimings('09:00 AM - 02:00 PM');
      setSelectedDays(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
      setSlotMinutes(DEFAULT_SLOT_MINUTES);
      slotMinutesTouchedRef.current = false;
      setLiveAvailabilityRows([]);
      setStatus('On Duty');
      setUsername('');
      setPassword('');
      setConfirmPassword('');
      setExistingImageUrl('');
      replaceCompressedImage(null);
      setIsImageRemoved(false);
      setErrors({});
      setNameInputErrors({});
    }
  }, [editingDoctor, isDoctorModalOpen, applyDoctorToForm, specialities, replaceCompressedImage]);

  // Current normalized representation of form values
  const currentNormalizedValues = useMemo(() => {
    return normalizeDoctorValues({
      firstName,
      lastName,
      gender,
      specialty,
      experience,
      qualification,
      phone,
      email,
      consultationFee,
      roomNumber,
      licenseNumber,
      status,
      selectedDays,
      opdTimings,
      slotMinutes,
      dateOfJoining,
      currentlyWorking,
      lastWorkingDate,
    });
  }, [
    firstName,
    lastName,
    gender,
    specialty,
    experience,
    qualification,
    phone,
    email,
    consultationFee,
    roomNumber,
    licenseNumber,
    status,
    selectedDays,
    opdTimings,
    slotMinutes,
    dateOfJoining,
    currentlyWorking,
    lastWorkingDate,
  ]);

  // Track if any field has been modified compared to original snapshot
  const isChanged = useMemo(() => {
    if (!editingDoctor || !initialSnapshot) return false;
    const current = currentNormalizedValues;
    const allKeys = new Set([...Object.keys(initialSnapshot), ...Object.keys(current)]);
    for (const key of allKeys) {
      if (current[key] !== initialSnapshot[key]) {
        return true;
      }
    }
    return false;
  }, [editingDoctor, initialSnapshot, currentNormalizedValues]);

  // Track whether a new profile image was selected & accepted for upload
  const isImageDirty = Boolean(compressedImage);
  const activeImagePreviewUrl = compressedImage?.previewUrl || (!isImageRemoved ? existingImageUrl : '');

  // Edit mode: true once any editable field or profile picture differs from initial state
  const hasAnyChanges = isChanged || isImageDirty;
  const isEditDirty = hasAnyChanges;

  // Live client-side validation of the current values (order = visual order in the form)
  const clientErrors = {};
  const firstNameErr = validateHumanName(firstName, 'First name', { required: true });
  if (firstNameErr) clientErrors.firstName = firstNameErr;

  const lastNameErr = validateHumanName(lastName, 'Last name', { required: false });
  if (lastNameErr) clientErrors.lastName = lastNameErr;
  if (!gender) clientErrors.gender = 'Gender is required (Male, Female, or Other)';
  if (!specialty || !specialty.trim()) clientErrors.specialty = 'Medical department / speciality is required';
  if (experience === '' || experience === null || experience === undefined) clientErrors.experience = 'Experience is required';
  else if (isNaN(Number(experience)) || Number(experience) < 0 || Number(experience) > 70) clientErrors.experience = 'Experience must be between 0 and 70 years';
  if (!qualification.trim()) clientErrors.qualification = 'Medical qualification is required';

  const phoneError = validateIndianMobile(phone);
  if (phoneError) clientErrors.phone = phoneError;

  if (!email.trim()) clientErrors.email = 'Official email is required';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) clientErrors.email = 'Enter a valid email address';

  // Employment Details validation
  if (!dateOfJoining || !dateOfJoining.trim()) {
    clientErrors.dateOfJoining = 'Date of Joining is required';
  }
  if (!currentlyWorking) {
    if (!lastWorkingDate || !lastWorkingDate.trim()) {
      clientErrors.lastWorkingDate = 'Last Working Day / Date of Relieving is required';
    } else if (dateOfJoining && lastWorkingDate.trim() < dateOfJoining.trim()) {
      clientErrors.lastWorkingDate = 'Relieving date cannot be earlier than Date of Joining';
    }
  }

  if (consultationFee === '' || consultationFee === null || consultationFee === undefined) clientErrors.consultationFee = 'Consultation fee is required';
  else if (isNaN(Number(consultationFee)) || Number(consultationFee) < 0) clientErrors.consultationFee = 'Consultation fee cannot be negative';

  if (!selectedDays || !Array.isArray(selectedDays) || selectedDays.length === 0) {
    clientErrors.selectedDays = 'Select at least one OPD day';
  }

  const opdTimingError = validateOpdTimings(opdTimings);
  if (opdTimingError) {
    clientErrors.opdTimings = opdTimingError;
  }

  const slotMinutesNum = Number(slotMinutes);
  if (slotMinutes === '' || slotMinutes === null || slotMinutes === undefined) {
    clientErrors.slotMinutes = 'Slot duration is required';
  } else if (!Number.isInteger(slotMinutesNum) || slotMinutesNum < 5 || slotMinutesNum > 240) {
    clientErrors.slotMinutes = 'Slot duration must be a whole number between 5 and 240 minutes';
  }

  if (!editingDoctor) {
    if (!username.trim()) clientErrors.username = 'Username is required';
    else if (username.trim().length < 3 || username.trim().length > 50) clientErrors.username = 'Username must be 3-50 characters';
    Object.assign(clientErrors, validatePortalPasswordFields(password, confirmPassword));
  }


  // Form validity check for button enable/disable and submit prevention
  const isFormValid = Object.keys(clientErrors).length === 0 && !isSubmitting;

  // Save changes button disabled status:
  // - In edit mode: disabled initially, disabled if no changes made, disabled if invalid, disabled while submitting
  // - In register mode: disabled if invalid or while submitting
  const isSaveDisabled = isSubmitting || !isFormValid || (Boolean(editingDoctor) && !hasAnyChanges);

  const {
    formRef,
    errors,
    markTouched,
    markDirty,
    attemptSubmit,
  } = useFormValidation({ isOpen: isDoctorModalOpen, clientErrors, serverErrors });

  const firstNameError =
    nameInputErrors.firstName ||
    errors.firstName ||
    (firstName.trim() ? clientErrors.firstName : '');
  const lastNameError =
    nameInputErrors.lastName ||
    errors.lastName ||
    (lastName.trim() ? clientErrors.lastName : '');

  const firstNameHandlers = createNameFieldHandlers({
    field: 'firstName',
    label: 'First name',
    value: firstName,
    setValue: setFirstName,
    setBlockedError: setNameInputErrors,
    onClearServerError: () => {
      if (serverErrors.firstName) setErrors((prev) => ({ ...prev, firstName: '' }));
    },
    onDirty: markDirty,
  });

  const lastNameHandlers = createNameFieldHandlers({
    field: 'lastName',
    label: 'Last name',
    value: lastName,
    setValue: setLastName,
    setBlockedError: setNameInputErrors,
    onClearServerError: () => {
      if (serverErrors.lastName) setErrors((prev) => ({ ...prev, lastName: '' }));
    },
    onDirty: markDirty,
  });

  if (!isDoctorModalOpen) return null;

  const handleClose = () => {
    setIsDoctorModalOpen(false);
    if (contextSetDoctorToEdit) contextSetDoctorToEdit(null);
  };

  const daysOfWeek = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  const toggleDay = (day) => {
    markTouched('selectedDays');
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Edit: nothing changed, nothing to save
    if (editingDoctor && !hasAnyChanges) return;
    // attemptSubmit runs first so an invalid edit highlights and focuses the problem field
    if (!attemptSubmit() || !isFormValid) return;

    setIsSubmitting(true);
    try {
      const timings24 = parseTimeRangeTo24H(opdTimings);
      const cleanPhoneDigits = String(phone).replace(/\D/g, '').slice(-10);
      const cleanDoj = dateOfJoining ? dateOfJoining.trim() : null;
      const cleanLwd = currentlyWorking ? null : (lastWorkingDate ? lastWorkingDate.trim() : null);

      // Backend stores the department by id: send departmentId for the chosen name
      const departmentId =
        departments.find((d) => d.name.toLowerCase() === specialty.trim().toLowerCase())?.id ??
        editingDoctor?.departmentId ??
        null;

      if (editingDoctor) {
        const doctorKey = resolveDoctorKey(editingDoctor);
        const previousSchedule = initialSnapshot
          ? {
              availableDays: initialSnapshot.selectedDays,
              opdStartTime: initialSnapshot.opdStartTime,
              opdEndTime: initialSnapshot.opdEndTime,
              slotMinutes: initialSnapshot.slotMinutes,
            }
          : null;
        const nextSchedule = {
          availableDays: selectedDays,
          opdStartTime: timings24.opdStartTime,
          opdEndTime: timings24.opdEndTime,
          slotMinutes: Number(slotMinutes),
        };
        const scheduleChanged = previousSchedule
          ? hasDoctorScheduleChanged(previousSchedule, nextSchedule)
          : false;

        const result = await updateDoctor(doctorKey, {
          name: `Dr. ${firstName.trim()}${lastName.trim() ? ` ${lastName.trim()}` : ''}`,
          firstName: firstName.trim(),
          lastName: lastName.trim() || null,
          gender,
          specialty: specialty.trim(),
          specialization: specialty.trim(),
          departmentId,
          experience: Number(experience),
          yearsOfExperience: Number(experience),
          qualification: qualification.trim(),
          qualificationDegree: qualification.trim(),
          phone: cleanPhoneDigits,
          email: email.trim().toLowerCase(),
          consultationFee: Number(consultationFee),
          availableDays: selectedDays,
          opdStartTime: timings24.opdStartTime,
          opdEndTime: timings24.opdEndTime,
          opdTimings,
          slotMinutes: Number(slotMinutes),
          scheduleChanged,
          previousSchedule,
          existingAvailability: liveAvailabilityRows,
          roomNumber: roomNumber.trim() || null,
          opdCabin: roomNumber.trim() || null,
          status: mapDutyStatus(status),
          dutyStatus: mapDutyStatus(status),
          licenseNumber: licenseNumber.trim() || null,
          registrationNumber: licenseNumber.trim() || null,
          doctorCode: editingDoctor.doctorCode || null,
          dateOfJoining: cleanDoj,
          joiningDate: cleanDoj,
          currentlyWorking,
          lastWorkingDate: cleanLwd,
          relievingDate: cleanLwd,
          profilePictureFile: compressedImage?.file || null,
          removeProfilePicture: isImageRemoved,
        });

        if (result?.freshDoctor) {
          applyDoctorToForm(result.freshDoctor);
        }

         handleClose();
      } else {
        await registerDoctor({
          name: `Dr. ${firstName.trim()}${lastName.trim() ? ` ${lastName.trim()}` : ''}`,
          firstName: firstName.trim(),
          lastName: lastName.trim() || null,
          gender,
          specialty,
          specialization: specialty,
          departmentId,
          experience: Number(experience),
          yearsOfExperience: Number(experience),
          qualification: qualification.trim(),
          qualificationDegree: qualification.trim(),
          phone: `+91 ${cleanPhoneDigits}`,
          email: email.trim().toLowerCase(),
          consultationFee: Number(consultationFee),
          availableDays: selectedDays,
          opdStartTime: timings24.opdStartTime,
          opdEndTime: timings24.opdEndTime,
          opdTimings,
          slotMinutes: Number(slotMinutes),
          roomNumber: roomNumber.trim(),
          opdCabin: roomNumber.trim(),
          status: mapDutyStatus(status),
          dutyStatus: mapDutyStatus(status),
          licenseNumber: licenseNumber.trim() || null,
          registrationNumber: licenseNumber.trim() || null,
          dateOfJoining: cleanDoj,
          joiningDate: cleanDoj,
          currentlyWorking,
          lastWorkingDate: cleanLwd,
          relievingDate: cleanLwd,
          username: username.trim(),
          password,
          profilePictureFile: compressedImage?.file || null,
        });
        handleClose();
      }
    } catch (err) {
      // Map any backend field-level (422) errors onto the form
      if (err.fieldErrors) {
        const mappedErrors = { ...err.fieldErrors };
        if (err.fieldErrors.specialization) mappedErrors.specialty = err.fieldErrors.specialization;
        if (err.fieldErrors.departmentId) mappedErrors.specialty = err.fieldErrors.departmentId;
        if (err.fieldErrors.yearsOfExperience) mappedErrors.experience = err.fieldErrors.yearsOfExperience;
        if (err.fieldErrors.qualificationDegree) mappedErrors.qualification = err.fieldErrors.qualificationDegree;
        if (err.fieldErrors.opdCabin) mappedErrors.roomNumber = err.fieldErrors.opdCabin;
        if (err.fieldErrors.dutyStatus) mappedErrors.status = err.fieldErrors.dutyStatus;
        if (err.fieldErrors.registrationNumber) mappedErrors.licenseNumber = err.fieldErrors.registrationNumber;
        if (err.fieldErrors.joiningDate) mappedErrors.dateOfJoining = err.fieldErrors.joiningDate;
        if (err.fieldErrors.dateOfJoining) mappedErrors.dateOfJoining = err.fieldErrors.dateOfJoining;
        if (err.fieldErrors.relievingDate) mappedErrors.lastWorkingDate = err.fieldErrors.relievingDate;
        if (err.fieldErrors.lastWorkingDate) mappedErrors.lastWorkingDate = err.fieldErrors.lastWorkingDate;
        setErrors((prev) => ({ ...prev, ...mappedErrors }));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col max-h-[calc(100dvh-2rem)] overflow-hidden my-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-900 text-white border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">
            <div className="w-8 sm:w-9 h-8 sm:h-9 rounded-xl bg-teal-600 flex items-center justify-center text-white shrink-0">
              <Stethoscope className="w-4 sm:w-5 h-4 sm:h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:base font-bold text-white leading-tight truncate">
                {editingDoctor ? 'Edit Doctor Profile · Lunar Hospitals' : 'Doctor Registration · Lunar Hospitals'}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate">
                {editingDoctor
                  ? `Editing Specialist Physician (${editingDoctor.doctorCode || editingDoctor.name})`
                  : 'Register Specialist Physician & Faculty (NMC / State Council)'}
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form
          ref={formRef}
          noValidate
          onSubmit={handleSubmit}
          onBlur={markTouched}
          onChange={markDirty}
          className="p-4 sm:p-6 space-y-5 overflow-y-auto flex-1 min-h-0"
        >
          {/* Main Credentials */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <span className="text-xs font-bold text-teal-800 uppercase tracking-wider flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-teal-600"></span>
                Doctor Credentials & Speciality
              </span>
            </div>

            <DoctorProfileImageField
              previewUrl={activeImagePreviewUrl}
              existingImageUrl={existingImageUrl}
              compressedImage={compressedImage}
              isImageRemoved={isImageRemoved}
              isEditing={Boolean(editingDoctor)}
              isSubmitting={isSubmitting}
              onImageCompressed={(result) => replaceCompressedImage(result)}
              onRemoveImage={() => {
                replaceCompressedImage(null);
                setIsImageRemoved(true);
              }}
              onRestoreSavedImage={() => {
                replaceCompressedImage(null);
                setIsImageRemoved(false);
              }}
              onMarkDirty={markDirty}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  First Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="firstName"
                  required
                  maxLength={50}
                  placeholder="e.g. Radhakrishnan"
                  value={firstName}
                  onKeyDown={firstNameHandlers.onKeyDown}
                  onPaste={firstNameHandlers.onPaste}
                  onChange={firstNameHandlers.onChange}
                  className={`w-full px-3 py-2 text-xs bg-slate-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${firstNameError ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
                    }`}
                />
                {firstNameError && <p className="text-[11px] text-rose-500 mt-1">{firstNameError}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Last Name <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <input
                  type="text"
                  name="lastName"
                  maxLength={50}
                  placeholder="e.g. K."
                  value={lastName}
                  onKeyDown={lastNameHandlers.onKeyDown}
                  onPaste={lastNameHandlers.onPaste}
                  onChange={lastNameHandlers.onChange}
                  className={`w-full px-3 py-2 text-xs bg-slate-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${lastNameError ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
                    }`}
                />
                {lastNameError && <p className="text-[11px] text-rose-500 mt-1">{lastNameError}</p>}
              </div>

              {/* Gender Dropdown */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Gender <span className="text-rose-500">*</span>
                </label>
                <Autocomplete
                  name="gender"
                  value={gender}
                  onChange={(v) => {
                    setGender(v);
                    if (serverErrors.gender) setErrors((prev) => ({ ...prev, gender: '' }));
                  }}
                  options={['Male', 'Female', 'Other']}
                  placeholder="Select Gender"
                  error={Boolean(errors.gender)}
                />
                {errors.gender && <p className="text-[11px] text-rose-500 mt-1">{errors.gender}</p>}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Medical Department / Speciality <span className="text-rose-500">*</span>
                  </label>
                  {isLoadingSpecialities && (
                    <span className="text-[10px] text-teal-600 flex items-center gap-1 font-medium">
                      <Loader2 className="w-3 h-3 animate-spin" /> Loading...
                    </span>
                  )}
                </div>
                <Autocomplete
                  name="specialty"
                  value={specialty}
                  onChange={(v) => {
                    setSpecialty(v);
                    if (serverErrors.specialty) setErrors((prev) => ({ ...prev, specialty: '' }));
                  }}
                  // keep a saved department that is no longer in the list selectable
                  options={specialty && !specialities.includes(specialty) ? [specialty, ...specialities] : specialities}
                  placeholder={
                    isLoadingSpecialities
                      ? 'Loading specialities from server...'
                      : specialitiesError
                      ? 'Error loading specialities'
                      : 'Select Speciality'
                  }
                  disabled={isLoadingSpecialities}
                  error={Boolean(errors.specialty || specialitiesError)}
                />
                {errors.specialty && <p className="text-[11px] text-rose-500 mt-1">{errors.specialty}</p>}
                {specialitiesError && (
                  <p className="text-[11px] text-rose-500 mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{specialitiesError}</span>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Experience (Years) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  name="experience"
                  min="0"
                  max="60"
                  required
                  placeholder="e.g. 14"
                  value={experience}
                  onChange={(e) => {
                    setExperience(e.target.value);
                    if (serverErrors.experience) setErrors((prev) => ({ ...prev, experience: '' }));
                  }}
                  className={`w-full px-3 py-2 text-xs bg-slate-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 font-mono ${errors.experience ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
                    }`}
                />
                {errors.experience && <p className="text-[11px] text-rose-500 mt-1">{errors.experience}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Qualification / Degrees <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="qualification"
                  required
                  placeholder="e.g. MBBS, MD (Medicine), DM (Cardiology, AIIMS)"
                  value={qualification}
                  onChange={(e) => {
                    setQualification(e.target.value);
                    if (serverErrors.qualification) setErrors((prev) => ({ ...prev, qualification: '' }));
                  }}
                  className={`w-full px-3 py-2 text-xs bg-slate-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.qualification ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
                    }`}
                />
                {errors.qualification && <p className="text-[11px] text-rose-500 mt-1">{errors.qualification}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone Number (+91) <span className="text-rose-500">*</span>
                </label>
                <PhoneInput
                  name="phone"
                  value={phone}
                  onChange={(digits) => {
                    setPhone(digits);
                    if (serverErrors.phone) setErrors((prev) => ({ ...prev, phone: '' }));
                  }}
                  error={errors.phone}
                />
                {errors.phone && <p className="text-[11px] text-rose-500 mt-1">{errors.phone}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Official Email Address <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  name="email"
                  required
                  maxLength={150}
                  placeholder="doctor.name@lunarhospitals.in"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (serverErrors.email) setErrors((prev) => ({ ...prev, email: '' }));
                  }}
                  className={`w-full px-3 py-2 text-xs bg-slate-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.email ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
                    }`}
                />
                {errors.email && <p className="text-[11px] text-rose-500 mt-1">{errors.email}</p>}
              </div>
            </div>
          </div>

          {/* Section: Employment Details */}
          <div className="pt-2">
            <div className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-100">
              <span className="text-xs font-bold text-teal-800 uppercase tracking-wider flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-teal-600"></span>
                Employment Details
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Date of Joining (DOJ) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Date of Joining <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="date"
                    name="dateOfJoining"
                    required
                    value={dateOfJoining}
                    onChange={(e) => {
                      setDateOfJoining(e.target.value);
                      if (serverErrors.dateOfJoining) setErrors((prev) => ({ ...prev, dateOfJoining: '' }));
                    }}
                    className={`w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 font-medium ${
                      errors.dateOfJoining ? 'border-rose-400 bg-rose-50/20 text-rose-900' : 'border-slate-200 focus:border-teal-600 text-slate-800'
                    }`}
                  />
                </div>
                {errors.dateOfJoining && <p className="text-[11px] text-rose-500 mt-1">{errors.dateOfJoining}</p>}
              </div>

              {/* Last Working Day / Date of Relieving (positioned beside Date of Joining in same row) */}
              {!currentlyWorking ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Last Working Day / Date of Relieving <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="date"
                      name="lastWorkingDate"
                      required={!currentlyWorking}
                      min={dateOfJoining || undefined}
                      value={lastWorkingDate}
                      onChange={(e) => {
                        setLastWorkingDate(e.target.value);
                        if (serverErrors.lastWorkingDate) setErrors((prev) => ({ ...prev, lastWorkingDate: '' }));
                      }}
                      className={`w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 font-medium ${
                        errors.lastWorkingDate ? 'border-rose-400 bg-rose-50/20 text-rose-900' : 'border-slate-200 focus:border-teal-600 text-slate-800'
                      }`}
                    />
                  </div>
                  {errors.lastWorkingDate && <p className="text-[11px] text-rose-500 mt-1">{errors.lastWorkingDate}</p>}
                </div>
              ) : (
                <div className="hidden sm:block" />
              )}

              {/* Currently Working Checkbox Row */}
              <div className="sm:col-span-2 pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    name="currentlyWorking"
                    checked={currentlyWorking}
                    onChange={(e) => {
                      const isChecked = e.target.checked;
                      setCurrentlyWorking(isChecked);
                      if (isChecked) {
                        setLastWorkingDate('');
                        if (serverErrors.lastWorkingDate) setErrors((prev) => ({ ...prev, lastWorkingDate: '' }));
                      }
                    }}
                    className="w-4 h-4 text-teal-600 rounded border-slate-300 focus:ring-teal-500 cursor-pointer"
                  />
                  <span className="text-xs font-semibold text-slate-700">Currently Working</span>
                </label>
              </div>
            </div>
          </div>

          {/* Section 2: OPD Roster, Consultation & Logistics */}
          <div className="pt-2">
            <div className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-100">
              <span className="text-xs font-bold text-teal-800 uppercase tracking-wider flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-teal-600"></span>
                OPD Roster & Consultation Fee (₹ INR)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Consultation Fee (₹ INR) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-xs font-bold">₹</span>
                  <input
                    type="number"
                    name="consultationFee"
                    min="0"
                    step="50"
                    value={consultationFee}
                    onChange={(e) => {
                      setConsultationFee(e.target.value);
                      if (serverErrors.consultationFee) setErrors((prev) => ({ ...prev, consultationFee: '' }));
                    }}
                    className={`w-full pl-7 pr-3 py-2 text-xs bg-slate-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 font-mono font-bold ${errors.consultationFee ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
                      }`}
                  />
                </div>
                {errors.consultationFee && <p className="text-[11px] text-rose-500 mt-1">{errors.consultationFee}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  OPD Cabin / Room No.
                </label>
                <input
                  type="text"
                  placeholder="OPD Suite 204"
                  value={roomNumber}
                  onChange={(e) => setRoomNumber(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Duty Status
                </label>
                <Autocomplete
                  value={status}
                  onChange={(v) => setStatus(v || 'On Duty')}
                  options={['On Duty', 'Available', 'In Surgery', 'Off Duty']}
                  placeholder="Select Duty Status"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Available OPD Days <span className="text-rose-500">*</span>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {daysOfWeek.map((day) => {
                    const isSelected = selectedDays.includes(day);
                    return (
                      <button
                        type="button"
                        key={day}
                        onClick={() => toggleDay(day)}
                        className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${isSelected
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
                {errors.selectedDays && (
                  <p className="text-[11px] text-rose-500 mt-1">{errors.selectedDays}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  OPD Timings Slot <span className="text-rose-500">*</span>
                </label>
                <TimeRangePicker
                  value={opdTimings}
                  onChange={(val) => {
                    setOpdTimings(val);
                    markTouched('opdTimings');
                    if (serverErrors.opdTimings) setErrors((prev) => ({ ...prev, opdTimings: '' }));
                  }}
                  error={Boolean(errors.opdTimings)}
                />
                {errors.opdTimings && (
                  <p className="text-[11px] text-rose-500 mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{errors.opdTimings}</span>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Slot Duration (Mins) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  name="slotMinutes"
                  min="5"
                  max="240"
                  step="5"
                  required
                  value={slotMinutes}
                  onChange={(e) => {
                    slotMinutesTouchedRef.current = true;
                    const val = e.target.value;
                    setSlotMinutes(val === '' ? '' : Number(val));
                    markTouched('slotMinutes');
                    markDirty();
                  }}
                  className={`w-full px-3 py-2 text-xs bg-slate-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 font-mono font-bold ${
                    errors.slotMinutes ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
                  }`}
                />
                {errors.slotMinutes ? (
                  <p className="text-[11px] text-rose-500 mt-1">{errors.slotMinutes}</p>
                ) : (
                  <p className="text-[10px] text-slate-500 mt-1 font-mono">
                    {(() => {
                      const t = parseTimeRangeTo24H(opdTimings);
                      const count = generateExpectedTimeSlots({
                        startTime: t.opdStartTime,
                        endTime: t.opdEndTime,
                        slotMinutes,
                      }).length;
                      return count > 0 ? `${count} slots/day · 5–240 mins` : 'Range: 5–240 mins';
                    })()}
                  </p>
                )}
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  State Medical Council / NMC Registration Number
                </label>
                <input
                  type="text"
                  placeholder="e.g. KMC/84210/2014, TSMC/77192/2012, or NMC-54289"
                  value={licenseNumber}
                  onChange={(e) => setLicenseNumber(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 font-mono"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Doctor Portal Login Credentials */}
          {!editingDoctor ? (
            <div className="p-4 bg-slate-900/[0.03] rounded-xl border border-slate-200">
              <div className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-200">
                <span className="text-xs font-bold text-teal-800 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-teal-600"></span>
                  Doctor Registration
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Username <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="username"
                    required
                    minLength={3}
                    maxLength={50}
                    placeholder="e.g. radhakrishnan.k"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      if (serverErrors.username) setErrors((prev) => ({ ...prev, username: '' }));
                    }}
                    className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.username ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
                      }`}
                  />
                  {errors.username && <p className="text-[11px] text-rose-500 mt-1">{errors.username}</p>}
                </div>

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
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (serverErrors.password) setErrors((prev) => ({ ...prev, password: '' }));
                    }}
                    className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.password ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
                      }`}
                  />
                  {errors.password && <p className="text-[11px] text-rose-500 mt-1">{errors.password}</p>}
                  <p className="text-[10px] text-slate-400 mt-0.5">{PORTAL_PASSWORD_HELPER_TEXT}</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Confirm Password <span className="text-rose-500">*</span>
                  </label>
                  <PasswordInput
                    name="confirmPassword"
                    required
                    placeholder={PORTAL_PASSWORD_CONFIRM_PLACEHOLDER}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (serverErrors.confirmPassword) setErrors((prev) => ({ ...prev, confirmPassword: '' }));
                    }}
                    className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${errors.confirmPassword ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
                      }`}
                  />
                  {errors.confirmPassword && <p className="text-[11px] text-rose-500 mt-1">{errors.confirmPassword}</p>}
                </div>
              </div>
              <p className="text-[10px] text-slate-500 mt-2">
                These credentials create the doctor's login for the doctor portal (same username/password they'll use at /login).
              </p>
            </div>
          ) : (
            <div className="p-3 bg-teal-50/40 rounded-xl border border-teal-100 flex items-center justify-between text-xs">
              <span className="text-teal-900 font-medium">
                Portal Login: <strong className="font-mono">{username || editingDoctor?.username || 'Existing Account'}</strong>
              </span>
              <span className="text-[11px] text-teal-700">Account credentials are preserved</span>
            </div>
          )}

          {/* Action Buttons */}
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
              disabled={isSaveDisabled}
              className={MODAL_SUBMIT_BTN_CLASS}
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              {isSubmitting
                ? 'Saving...'
                : editingDoctor
                  ? 'Save Doctor Changes'
                  : 'Register Doctor'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

