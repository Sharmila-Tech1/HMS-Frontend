import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Edit2,
  HeartPulse,
  Calendar,
  Phone,
  Mail,
  MapPin,
  AlertCircle,
  CheckCircle2,
  BedDouble,
  ShieldAlert
} from 'lucide-react';
import { useHMS } from '../context/HMSContext.jsx';
import { HOSPITAL_DEPARTMENTS } from '../data/mockData.js';
import { PhoneInput } from './PhoneInput.jsx';
import { lettersOnly } from '../../../utils/format.jsx';

const BLOOD_GROUPS = [
  'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'
];

export const PatientEditModal = ({ patient, onClose }) => {
  // Names take letters and spaces only; a blocked character shows a hint under that field
  const [nameHint, setNameHint] = useState('');
  const onlyLetters = (field, value) => {
    const clean = lettersOnly(value);
    setNameHint((h) => (clean !== value ? field : h === field ? '' : h));
    return clean;
  };

  const {
    updatePatient,
    doctors,
    wardBeds,
    showToast,
    fetchPatients,
    setSelectedPatientForDetail
  } = useHMS();

  if (!patient) return null;

  // Helper to extract clean 10 digits
  const cleanPhone = (val) => {
    if (!val) return '';
    const digits = String(val).replace(/\D/g, '');
    return digits.length > 10 ? digits.slice(-10) : digits;
  };

  // Helper to format ISO date to YYYY-MM-DD for <input type="date">
  const formatDob = (val) => {
    if (!val) return '1990-01-01';
    if (typeof val === 'string' && val.includes('T')) {
      return val.split('T')[0];
    }
    return String(val).slice(0, 10);
  };

  // Normalizer for comparing form values accurately
  const normalizeValues = (data) => ({
    firstName: String(data.firstName || '').trim(),
    lastName: String(data.lastName || '').trim(),
    gender: String(data.gender || 'Male').trim(),
    dob: formatDob(data.dob),
    phone: cleanPhone(data.phone),
    email: String(data.email || '').trim().toLowerCase(),
    address: String(data.address || '').trim(),
    relativeName: String(data.relativeName || '').trim(),
    relativeRelation: String(data.relativeRelation || 'Spouse').trim(),
    relativePhone: cleanPhone(data.relativePhone),
    bloodGroup: String(data.bloodGroup || '').trim(),
    department: String(data.department || 'General Internal Medicine').trim(),
    assignedDoctorId: data.assignedDoctorId ? String(data.assignedDoctorId).trim() : '',
    admissionType: String(data.admissionType || 'OPD').trim(),
    selectedBed: data.admissionType === 'Inpatient' ? String(data.selectedBed || '').trim() : '',
    chiefComplaint: String(data.chiefComplaint || '').trim(),
    allergies: String(data.allergies || '').trim(),
    username: String(data.username || '').trim(),
    status: String(data.status || 'Active OPD').trim(),
  });

  // Extract snapshot of initial patient data
  const extractPatientSnapshot = (p) => {
    if (!p) return null;
    const f = p.firstName || p.FirstName || (p.name || p.FullName ? String(p.name || p.FullName).split(' ')[0] : '');
    const l = p.lastName || p.LastName || (p.name || p.FullName ? String(p.name || p.FullName).split(' ').slice(1).join(' ') : '');
    const docId = p.assignedDoctorId ? String(p.assignedDoctorId) : (p.doctorId ? String(p.doctorId) : '');
    const rawBg = p.bloodGroup || p.BloodGroup || '';
    const cleanBg = rawBg === 'Unknown / Not Tested' || rawBg === '-- Leave Optional / Not Tested --' || rawBg === '-- Select Blood Group --' ? '' : rawBg;
    const admType = p.admissionType || p.AdmissionType || 'OPD';

    return normalizeValues({
      firstName: f,
      lastName: l,
      gender: p.gender || p.Gender || 'Male',
      dob: p.dob || p.dateOfBirth || p.DateOfBirth,
      phone: p.phone || p.Phone,
      email: p.email || p.Email || '',
      address: p.address || p.Address || '',
      relativeName: p.relative?.name || p.relativeName || p.RelativeName || '',
      relativeRelation: p.relative?.relationship || p.relativeRelation || p.RelativeRelationship || 'Spouse',
      relativePhone: p.relative?.phone || p.relativePhone || p.RelativePhone,
      bloodGroup: cleanBg,
      department: p.department || p.Department || 'General Internal Medicine',
      assignedDoctorId: docId,
      admissionType: admType,
      selectedBed: p.wardBed || p.WardBed || '',
      chiefComplaint: p.chiefComplaint || p.ChiefComplaint || '',
      allergies: p.allergies || p.Allergies || '',
      username: p.username || p.Username || '',
      status: p.status || p.Status || 'Active OPD',
    });
  };

  // Split name into first and last if needed (supporting camelCase and PascalCase API shapes)
  const initialFirst = patient.firstName || patient.FirstName || (patient.name || patient.FullName ? String(patient.name || patient.FullName).split(' ')[0] : '');
  const initialLast = patient.lastName || patient.LastName || (patient.name || patient.FullName ? String(patient.name || patient.FullName).split(' ').slice(1).join(' ') : '');
  const initialDocId = patient.assignedDoctorId ? String(patient.assignedDoctorId) : (patient.doctorId ? String(patient.doctorId) : '');
  const initialRawBg = patient.bloodGroup || patient.BloodGroup || '';
  const initialCleanBg = initialRawBg === 'Unknown / Not Tested' || initialRawBg === '-- Leave Optional / Not Tested --' || initialRawBg === '-- Select Blood Group --' ? '' : rawBgMatch(initialRawBg);

  function rawBgMatch(val) {
    if (!val) return '';
    if (
      val === 'Unknown / Not Tested' ||
      val === '-- Leave Optional / Not Tested --' ||
      val === '-- Select Blood Group --' ||
      val === 'Not Known' ||
      val === 'Not Provided'
    ) {
      return 'Not Provided';
    }
    return val;
  }

  // Snapshot of original normalized values to compare against
  const [initialSnapshot, setInitialSnapshot] = useState(() => extractPatientSnapshot(patient));

  // Form states
  const [firstName, setFirstName] = useState(initialFirst);
  const [lastName, setLastName] = useState(initialLast);
  const [gender, setGender] = useState(patient.gender || patient.Gender || 'Male');
  const [dob, setDob] = useState(formatDob(patient.dob || patient.dateOfBirth || patient.DateOfBirth));
  const [phone, setPhone] = useState(cleanPhone(patient.phone || patient.Phone));
  const [email, setEmail] = useState(patient.email || patient.Email || '');
  const [address, setAddress] = useState(patient.address || patient.Address || '');

  // Relative / Attendant person
  const [relativeName, setRelativeName] = useState(patient.relative?.name || patient.relativeName || patient.RelativeName || '');
  const [relativeRelation, setRelativeRelation] = useState(patient.relative?.relationship || patient.relativeRelation || patient.RelativeRelationship || 'Spouse');
  const [relativePhone, setRelativePhone] = useState(cleanPhone(patient.relative?.phone || patient.relativePhone || patient.RelativePhone));

  // Clinical & Triage
  const [bloodGroup, setBloodGroup] = useState(initialCleanBg);
  const [department, setDepartment] = useState(patient.department || patient.Department || 'General Internal Medicine');
  const [assignedDoctorId, setAssignedDoctorId] = useState(initialDocId);
  const [admissionType, setAdmissionType] = useState(patient.admissionType || patient.AdmissionType || 'OPD');
  const [selectedBed, setSelectedBed] = useState(patient.wardBed || patient.WardBed || '');
  const [chiefComplaint, setChiefComplaint] = useState(patient.chiefComplaint || patient.ChiefComplaint || '');
  const [allergies, setAllergies] = useState(patient.allergies || patient.Allergies || '');

  // System & Credentials
  const [username, setUsername] = useState(patient.username || patient.Username || '');
  const [status, setStatus] = useState(patient.status || patient.Status || 'Active OPD');

  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Sync state if patient changes
  useEffect(() => {
    if (patient) {
      const snapshot = extractPatientSnapshot(patient);
      setInitialSnapshot(snapshot);

      setFirstName(snapshot.firstName);
      setLastName(snapshot.lastName);
      setGender(snapshot.gender);
      setDob(snapshot.dob);
      setPhone(snapshot.phone);
      setEmail(snapshot.email);
      setAddress(snapshot.address);
      setRelativeName(snapshot.relativeName);
      setRelativeRelation(snapshot.relativeRelation);
      setRelativePhone(snapshot.relativePhone);
      setBloodGroup(snapshot.bloodGroup);
      setDepartment(snapshot.department);
      setAssignedDoctorId(snapshot.assignedDoctorId);
      setAdmissionType(snapshot.admissionType);
      setSelectedBed(snapshot.selectedBed);
      setChiefComplaint(snapshot.chiefComplaint);
      setAllergies(snapshot.allergies);
      setUsername(snapshot.username);
      setStatus(snapshot.status);
      setErrors({});
    }
  }, [patient]);

  // Current normalized values representation
  const currentNormalizedValues = useMemo(() => {
    return normalizeValues({
      firstName,
      lastName,
      gender,
      dob,
      phone,
      email,
      address,
      relativeName,
      relativeRelation,
      relativePhone,
      bloodGroup,
      department,
      assignedDoctorId,
      admissionType,
      selectedBed,
      chiefComplaint,
      allergies,
      username,
      status,
    });
  }, [
    firstName,
    lastName,
    gender,
    dob,
    phone,
    email,
    address,
    relativeName,
    relativeRelation,
    relativePhone,
    bloodGroup,
    department,
    assignedDoctorId,
    admissionType,
    selectedBed,
    chiefComplaint,
    allergies,
    username,
    status,
  ]);

  // Track if any field value differs from its original snapshot
  const isDirty = useMemo(() => {
    if (!initialSnapshot) return false;
    const keys = Object.keys(initialSnapshot);
    return keys.some((key) => currentNormalizedValues[key] !== initialSnapshot[key]);
  }, [initialSnapshot, currentNormalizedValues]);

  // Calculate age from DOB
  const calculateAge = (birthDate) => {
    if (!birthDate) return patient.age || 0;
    const diff = Date.now() - new Date(birthDate).getTime();
    const ageDate = new Date(diff);
    return Math.abs(ageDate.getUTCFullYear() - 1970);
  };

  const availableBeds = wardBeds.filter((b) => b.status === 'Available');

  const todayStr = new Date().toISOString().split('T')[0];

  // Enabled as soon as any field changes; validate() on submit shows what's missing.
  // (Gating on validity left the button grey with no explanation for records missing a required field.)
  const canSave = isDirty && !isSubmitting;

  const validate = () => {
    const errs = {};
    if (!firstName.trim()) errs.firstName = 'First name is required';
    if (!gender) errs.gender = 'Gender is required';
    if (!dob) errs.dob = 'Date of birth is required';
    else if (dob > todayStr) errs.dob = 'Date of birth cannot be in the future';
    if (!phone) errs.phone = 'Contact phone number is required';
    else if (cleanPhone(phone).length !== 10) errs.phone = 'Enter a valid 10-digit mobile number';
    if (!email.trim()) errs.email = 'Email address is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errs.email = 'Enter a valid email address';
    if (!address.trim()) errs.address = 'Residential address is required';
    if (!relativeName.trim()) errs.relativeName = 'Accompanying relative name is required';
    if (!relativePhone) errs.relativePhone = 'Relative phone number is required';
    else if (cleanPhone(relativePhone).length !== 10) errs.relativePhone = 'Enter a valid 10-digit mobile number';
    if (Object.keys(errs).length) errs.general = 'Please fill in the highlighted required fields before saving.';

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSave) return;
    if (!validate()) {
      // Bring the first highlighted field into view (the Save button sits below a long form)
      const form = e.currentTarget;
      requestAnimationFrame(() =>
        form.querySelector('.border-rose-400')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const assignedDoctor = doctors.find((d) => String(d.id) === String(assignedDoctorId));
      const trimmedFirst = firstName.trim();
      const trimmedLast = lastName.trim();
      const fullName = `${trimmedFirst}${trimmedLast ? ' ' + trimmedLast : ''}`;
      const targetId = patient.PatientId || patient.patientId || patient.id || patient.mrn || patient.PatientMRN;

      const updatedRecord = {
        ...patient,
        id: patient.id || targetId,
        PatientId: patient.PatientId || patient.id || targetId,
        patientId: patient.patientId || patient.id || targetId,
        firstName: trimmedFirst,
        FirstName: trimmedFirst,
        lastName: trimmedLast,
        LastName: trimmedLast,
        name: fullName,
        fullName: fullName,
        FullName: fullName,
        gender,
        Gender: gender,
        dob,
        dateOfBirth: dob,
        DateOfBirth: dob,
        age: calculateAge(dob),
        phone: phone.trim(),
        Phone: phone.trim(),
        email: email.trim(),
        Email: email.trim(),
        address: address.trim(),
        Address: address.trim(),
        relative: {
          name: relativeName.trim(),
          relationship: relativeRelation,
          phone: relativePhone.trim(),
        },
        relativeName: relativeName.trim(),
        RelativeName: relativeName.trim(),
        relativeRelation: relativeRelation,
        relativeRelationship: relativeRelation,
        RelativeRelationship: relativeRelation,
        relativePhone: relativePhone.trim(),
        RelativePhone: relativePhone.trim(),
        bloodGroup: bloodGroup && bloodGroup !== 'Unknown / Not Tested' ? bloodGroup : 'Not Provided',
        BloodGroup: bloodGroup && bloodGroup !== 'Unknown / Not Tested' ? bloodGroup : 'Not Provided',
        department,
        Department: department,
        assignedDoctorId: assignedDoctor?.id ?? (assignedDoctorId ? Number(assignedDoctorId) : patient.assignedDoctorId),
        assignedDoctorName: assignedDoctor?.name ?? patient.assignedDoctorName,
        AssignedDoctorName: assignedDoctor?.name ?? patient.assignedDoctorName,
        admissionType,
        AdmissionType: admissionType,
        wardBed: admissionType === 'Inpatient' ? selectedBed : undefined,
        WardBed: admissionType === 'Inpatient' ? selectedBed : undefined,
        chiefComplaint: chiefComplaint.trim(),
        ChiefComplaint: chiefComplaint.trim(),
        allergies: allergies.trim() || undefined,
        Allergies: allergies.trim() || undefined,
        username: username.trim() || patient.username,
        Username: username.trim() || patient.username,
        status,
        Status: status,
      };

      // Awaited so a failed save (admin portal PUT) shows its error instead of closing the form
      await updatePatient(targetId, updatedRecord);

      // Refresh patient list from API/backend
      if (fetchPatients) {
        fetchPatients().catch(() => {});
      }

      // Reopen / display updated patient details modal
      if (setSelectedPatientForDetail) {
        setSelectedPatientForDetail(updatedRecord);
      }

      onClose();
    } catch (err) {
      // Highlight fields the server rejected (API names -> this form's field names)
      const apiToForm = { fullName: 'firstName', dateOfBirth: 'dob', relativeRelationship: 'relativeRelation' };
      const fieldErrs = Object.fromEntries(
        Object.entries(err.fieldErrors || {}).map(([k, v]) => [apiToForm[k] || k, v])
      );
      setErrors({ ...fieldErrs, general: err.message || 'Failed to update patient record.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[calc(100dvh-2rem)] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-900 text-white shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 pr-2">
            <div className="w-8 sm:w-9 h-8 sm:h-9 rounded-xl bg-teal-600 flex items-center justify-center text-white shrink-0">
              <Edit2 className="w-4 sm:w-5 h-4 sm:h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white leading-tight truncate">
                Edit Patient Record · Lunar Hospitals
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate font-mono">
                MRN: {patient.mrn} · Super Admin Clinical Intake Console
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form
          noValidate
          onSubmit={handleSubmit}
          className="p-4 sm:p-6 space-y-6 overflow-y-auto flex-1 min-h-0"
        >
          {errors.general && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
              <span>{errors.general}</span>
            </div>
          )}

          {/* Section 1: Patient Personal Details */}
          <div>
            <div className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-100">
              <span className="text-xs font-bold text-teal-800 uppercase tracking-wider flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-teal-600"></span>
                1. Patient Personal Details
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  First Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh"
                  value={firstName}
                  onChange={(e) => {
                    setFirstName(onlyLetters('firstName', e.target.value));
                    if (errors.firstName) setErrors((prev) => ({ ...prev, firstName: '' }));
                  }}
                  className={`w-full px-3 py-2 text-xs bg-slate-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
                    errors.firstName ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
                  }`}
                />
                {nameHint === 'firstName' && <p className="text-[11px] text-amber-600 mt-1">Only letters and spaces are allowed in names.</p>}
                {errors.firstName && <p className="text-[11px] text-rose-500 mt-1">{errors.firstName}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Last Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Sharma"
                  value={lastName}
                  onChange={(e) => {
                    setLastName(onlyLetters('lastName', e.target.value));
                    if (errors.lastName) setErrors((prev) => ({ ...prev, lastName: '' }));
                  }}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
                />
                {nameHint === 'lastName' && <p className="text-[11px] text-amber-600 mt-1">Only letters and spaces are allowed in names.</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Gender <span className="text-rose-500">*</span>
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Date of Birth <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={dob}
                  max={new Date().toISOString().split('T')[0]}
                  onChange={(e) => {
                    setDob(e.target.value);
                    if (errors.dob) setErrors((prev) => ({ ...prev, dob: '' }));
                  }}
                  className={`w-full px-3 py-2 text-xs bg-slate-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 font-mono ${
                    errors.dob ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
                  }`}
                />
                <div className="text-[10px] text-slate-500 mt-1">
                  Calculated Age: <span className="font-semibold text-slate-700">{calculateAge(dob)} years</span>
                </div>
                {errors.dob && <p className="text-[11px] text-rose-500 mt-1">{errors.dob}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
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
                />
                {errors.phone && <p className="text-[11px] text-rose-500 mt-1">{errors.phone}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Address <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  maxLength={150}
                  placeholder="patient@gmail.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
                  }}
                  className={`w-full px-3 py-2 text-xs bg-slate-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
                    errors.email ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
                  }`}
                />
                {errors.email && <p className="text-[11px] text-rose-500 mt-1">{errors.email}</p>}
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Residential Address (India) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="#142, 12th Main, Indiranagar, Bengaluru, Karnataka 560038"
                  value={address}
                  onChange={(e) => {
                    setAddress(e.target.value);
                    if (errors.address) setErrors((prev) => ({ ...prev, address: '' }));
                  }}
                  className={`w-full px-3 py-2 text-xs bg-slate-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
                    errors.address ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
                  }`}
                />
                {errors.address && <p className="text-[11px] text-rose-500 mt-1">{errors.address}</p>}
              </div>
            </div>
          </div>

          {/* Section 2: Relative / Attendant Details */}
          <div className="p-4 bg-teal-50/50 rounded-xl border border-teal-100">
            <div className="flex items-center gap-2 pb-2 mb-3 border-b border-teal-200/60">
              <span className="w-2 h-2 rounded-full bg-teal-600"></span>
              <span className="text-xs font-bold text-teal-900 uppercase tracking-wider">
                2. Accompanying Relative / Attendant Details
              </span>
              <span className="text-[10px] text-teal-700 bg-teal-100 px-2 py-0.5 rounded-full font-medium ml-auto">
                Lunar Hospitals Mandatory Triage
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Relative Person Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Sunita Sharma"
                  value={relativeName}
                  onChange={(e) => {
                    setRelativeName(onlyLetters('relativeName', e.target.value));
                    if (errors.relativeName) setErrors((prev) => ({ ...prev, relativeName: '' }));
                  }}
                  className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
                    errors.relativeName ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
                  }`}
                />
                {nameHint === 'relativeName' && <p className="text-[11px] text-amber-600 mt-1">Only letters and spaces are allowed in names.</p>}
                {errors.relativeName && <p className="text-[11px] text-rose-500 mt-1">{errors.relativeName}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Relationship to Patient <span className="text-rose-500">*</span>
                </label>
                <select
                  value={relativeRelation}
                  onChange={(e) => setRelativeRelation(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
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
                  bgClassName="bg-white"
                />
                {errors.relativePhone && <p className="text-[11px] text-rose-500 mt-1">{errors.relativePhone}</p>}
              </div>
            </div>
          </div>

          {/* Section 3: Clinical Intake & Blood Group */}
          <div>
            <div className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-100">
              <HeartPulse className="w-4 h-4 text-teal-700" />
              <span className="text-xs font-bold text-teal-800 uppercase tracking-wider">
                3. Clinical Intake & Blood Group
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Blood Group
                </label>
                <select
                  value={bloodGroup}
                  onChange={(e) => setBloodGroup(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 font-medium text-slate-800"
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
                  <option value="Not Provided">Not Known / Not Provided</option>
                </select>
              </div>

              {/* The patient profile API stores no department / doctor / admission / reason: those belong to appointments */}
              <div className="sm:col-span-2 p-2.5 rounded-lg bg-sky-50 border border-sky-200 text-[11px] text-sky-900 leading-relaxed">
                Department, attending doctor and reason for visit come from the patient's appointments. To change them, use{' '}
                <strong>Book Appointment</strong> or <strong>Reschedule</strong> on the Appointments page.
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Known Drug Allergies / Sensitivities
                </label>
                <input
                  type="text"
                  placeholder="e.g. Penicillin, Paracetamol, Late-x (or type 'None')"
                  value={allergies}
                  onChange={(e) => setAllergies(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
                />
              </div>
            </div>
          </div>

          {/* Section 4: Patient Record & System Identification */}
          <div className="p-4 bg-slate-900/[0.03] rounded-xl border border-slate-200">
            <div className="flex items-center gap-2 pb-2 mb-3 border-b border-slate-200">
              <ShieldAlert className="w-4 h-4 text-teal-700" />
              <span className="text-xs font-bold text-teal-900 uppercase tracking-wider">
                4. Patient System Identification & Admission State
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Medical Record Number (MRN)
                </label>
                <div className="px-3 py-2 text-xs font-mono font-bold text-teal-800 bg-teal-50 border border-teal-200 rounded-lg">
                  {patient.mrn}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Admission Status
                </label>
                {/* Read-only, like MRN: status and login username can't be changed from this form (both portals) */}
                <div className="px-3 py-2 text-xs font-semibold text-slate-600 bg-slate-100 border border-slate-200 rounded-lg cursor-not-allowed">
                  {status || '—'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Portal Login Username
                </label>
                <div className="px-3 py-2 text-xs font-mono text-slate-600 bg-slate-100 border border-slate-200 rounded-lg cursor-not-allowed truncate">
                  {username || '—'}
                </div>
              </div>
            </div>
          </div>

          {/* Footer Action Buttons */}
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-4 border-t border-slate-100 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="w-full sm:w-auto px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors disabled:opacity-50 cursor-pointer text-center"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSave}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              {isSubmitting ? 'Saving Changes...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default PatientEditModal;

