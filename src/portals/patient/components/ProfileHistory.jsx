import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { usePatient } from '../context/PatientContext';
import { User, Heart, Shield, Save, CheckCircle2, Plus, Trash2, Home, LogOut, ChevronDown } from 'lucide-react';
import {
  validatePersonName,
  validateEmailAddress,
  validatePhoneNumber,
  validateResidentialAddress,
  validateBloodGroupValue,
} from '../../../utils/patientValidation';

const PRIMARY = '#0D9488';
const PRIMARY_DARK = '#0F766E';
const ff = "'Plus Jakarta Sans', system-ui, sans-serif";

const RELATIONSHIP_OPTIONS = [
  'Spouse',
  'Father',
  'Mother',
  'Parent',
  'Son',
  'Daughter',
  'Child',
  'Brother',
  'Sister',
  'Sibling',
  'Grandparent',
  'Grandchild',
  'Legal Guardian',
  'Guardian',
  'Friend / Caregiver',
  'Next of Kin',
  'Relative',
  'Other Relative',
  'Other',
];

const normalizeRelationshipOption = (rawVal) => {
  const trimmed = String(rawVal || '').trim();
  if (!trimmed) return '';
  const exact = RELATIONSHIP_OPTIONS.find((opt) => opt.toLowerCase() === trimmed.toLowerCase());
  return exact || trimmed;
};

const extractEmergencyContact = (p) => {
  const rawName =
    p?.relativeName ||
    p?.RelativeName ||
    p?.relative_name ||
    p?.relative?.name ||
    p?.relative?.fullName ||
    p?.emergencyContact?.name ||
    p?.EmergencyContactName ||
    p?.emergencyContactName ||
    '';

  const rawRelation =
    p?.relativeRelationship ||
    p?.RelativeRelationship ||
    p?.relative_relationship ||
    p?.relativeRelation ||
    p?.RelativeRelation ||
    p?.relative?.relationship ||
    p?.relative?.relation ||
    p?.emergencyContact?.relation ||
    p?.emergencyContact?.relationship ||
    p?.EmergencyContactRelationship ||
    p?.emergencyContactRelationship ||
    '';

  const rawPhone =
    p?.relativePhone ||
    p?.RelativePhone ||
    p?.relative_phone ||
    p?.relative?.phone ||
    p?.emergencyContact?.phone ||
    p?.EmergencyContactPhone ||
    p?.emergencyContactPhone ||
    '';

  return {
    emergencyName: String(rawName).trim(),
    emergencyRelation: normalizeRelationshipOption(rawRelation),
    emergencyPhone: String(rawPhone).replace(/\D/g, '').slice(-10),
  };
};

const validateEmail = (rawVal) => {
  return validateEmailAddress(rawVal, true);
};

const validateEmergencyName = (rawVal) => {
  return validatePersonName(rawVal, 'Emergency contact name', 2, 80, true);
};

const renderLabel = (label, required) => {
  if (typeof label !== 'string') return label;
  const hasAsterisk = required || label.trim().endsWith('*');
  const cleanLabel = label.replace(/\s*\*$/, '');
  return (
    <>
      {cleanLabel}
      {hasAsterisk && <span className="text-rose-500 ml-0.5">*</span>}
    </>
  );
};

const SelectField = ({
  label,
  value,
  onChange,
  onBlur,
  options = [],
  placeholder,
  error,
  required,
  id,
  children,
}) => (
  <div>
    <label
      htmlFor={id}
      className="block text-[10.5px] font-mono font-bold text-slate-700 uppercase tracking-[0.15em] mb-1.5"
    >
      {renderLabel(label, required)}
    </label>
    <div className="relative">
      <select
        id={id}
        value={value || ''}
        onChange={onChange}
        onBlur={onBlur}
        required={required}
        aria-required={required ? 'true' : undefined}
        className={`w-full px-4 py-2.5 rounded-xl border appearance-none pr-10 cursor-pointer ${error
            ? 'border-rose-400 bg-rose-50/25 text-rose-900 focus:ring-rose-400'
            : 'border-slate-200 bg-slate-50 text-slate-900 focus:ring-teal-500'
          } text-sm focus:outline-none focus:ring-2 transition-all`}
      >
        {placeholder ? (
          <option value="" className="text-slate-400">
            {placeholder}
          </option>
        ) : null}
        {children ||
          options.map((opt) => {
            const val = typeof opt === 'object' ? opt.value : opt;
            const lab = typeof opt === 'object' ? opt.label : opt;
            return (
              <option key={val} value={val} className="text-slate-900 bg-white">
                {lab}
              </option>
            );
          })}
      </select>
      <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3.5 text-slate-400">
        <ChevronDown className="w-4 h-4" />
      </div>
    </div>
    {error && (
      <p className="text-xs text-rose-600 mt-1.5 font-medium flex items-center gap-1">
        <span>{error}</span>
      </p>
    )}
  </div>
);


const InputField = ({
  label,
  type = 'text',
  value,
  onChange,
  onBlur,
  onKeyDown,
  placeholder,
  maxLength,
  error,
  inputMode,
  pattern,
  required,
  id,
}) => (
  <div>
    <label
      htmlFor={id}
      className="block text-[10.5px] font-mono font-bold text-slate-700 uppercase tracking-[0.15em] mb-1.5"
    >
      {renderLabel(label, required)}
    </label>
    <input
      id={id}
      type={type}
      value={value}
      onChange={onChange}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
      placeholder={placeholder}
      maxLength={maxLength}
      inputMode={inputMode}
      pattern={pattern}
      required={required}
      aria-required={required ? 'true' : undefined}
      className={`w-full px-4 py-2.5 rounded-xl border ${error
          ? 'border-rose-400 bg-rose-50/25 text-rose-900 focus:ring-rose-400'
          : 'border-slate-200 bg-slate-50 text-slate-900 focus:ring-teal-500'
        } text-sm focus:outline-none focus:ring-2 transition-all`}
    />
    {error && (
      <p className="text-xs text-rose-600 mt-1.5 font-medium flex items-center gap-1">
        <span>{error}</span>
      </p>
    )}
  </div>
);

const SectionCard = ({ icon: Icon, title, children }) => (
  <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4 sm:space-y-5">
    <h3
      className="text-[10.5px] sm:text-[11px] font-mono font-extrabold uppercase tracking-[0.18em] flex items-center gap-2 pb-3 border-b border-slate-100"
      style={{ color: '#0F172A' }}
    >
      <Icon className="w-4 h-4 shrink-0" style={{ color: PRIMARY }} />
      <span>{title}</span>
    </h3>
    {children}
  </div>
);

const ProfileHistory = () => {
  const { patient, hasProfile, updateProfile, fetchProfile, setActiveTab, isLoadingProfile, logoutUser } = usePatient();
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [phoneError, setPhoneError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [bloodGroupError, setBloodGroupError] = useState('');
  const [emergencyNameError, setEmergencyNameError] = useState('');
  const [emergencyRelationError, setEmergencyRelationError] = useState('');
  const [emergencyPhoneError, setEmergencyPhoneError] = useState('');

  const initialEmergency = extractEmergencyContact(patient);

  const [formData, setFormData] = useState({
    fullName: patient?.fullName || '',
    firstName: patient?.firstName || patient?.fullName?.split(' ')[0] || '',
    lastName: patient?.lastName || (patient?.fullName?.split(' ').slice(1).join(' ')) || '',
    email: patient?.email || '',
    phone: String(patient?.phone || '').replace(/\D/g, '').slice(-10),
    gender: patient?.gender || 'Male',
    dateOfBirth: patient?.dob || patient?.dateOfBirth || '',
    address: patient?.address || '',
    bloodGroup: patient?.bloodGroup && patient.bloodGroup !== 'Not Tested' ? patient.bloodGroup : '',
    height: patient?.height || '',
    weight: patient?.weight || '',
    emergencyName: initialEmergency.emergencyName,
    emergencyPhone: initialEmergency.emergencyPhone,
    emergencyRelation: initialEmergency.emergencyRelation,
  });

  const relationshipOptions = [
    ...RELATIONSHIP_OPTIONS,
    ...(formData.emergencyRelation && !RELATIONSHIP_OPTIONS.includes(formData.emergencyRelation)
      ? [formData.emergencyRelation]
      : []),
  ];

  const [allergies, setAllergies] = useState(patient?.allergies || []);
  const [newAllergy, setNewAllergy] = useState('');

  // Always fetch latest profile from backend when opening the Profile view
  // so registration details (including emergency contact) reflect accurately.
  useEffect(() => {
    if (typeof fetchProfile === 'function') {
      fetchProfile({ force: true }).catch(() => {});
    }
  }, [fetchProfile]);

  // Synchronize when patient profile loads
  useEffect(() => {
    if (patient) {
      const emergency = extractEmergencyContact(patient);
      setFormData({
        fullName: patient.fullName || (patient.firstName ? `${patient.firstName} ${patient.lastName || ''}`.trim() : ''),
        firstName: patient.firstName || patient.fullName?.split(' ')[0] || '',
        lastName: patient.lastName || (patient.fullName?.split(' ').slice(1).join(' ')) || '',
        email: patient.email || '',
        phone: String(patient.phone || '').replace(/\D/g, '').slice(-10),
        gender: patient.gender || 'Male',
        dateOfBirth: patient.dob || patient.dateOfBirth || '',
        address: patient.address || '',
        bloodGroup: patient.bloodGroup && patient.bloodGroup !== 'Not Tested' ? patient.bloodGroup : '',
        height: patient.height || '',
        weight: patient.weight || '',
        emergencyName: emergency.emergencyName,
        emergencyPhone: emergency.emergencyPhone,
        emergencyRelation: emergency.emergencyRelation,
      });
      if (patient.email && !validateEmail(patient.email)) setEmailError('');
      if (patient.bloodGroup && patient.bloodGroup !== 'Not Tested') setBloodGroupError('');
      if (emergency.emergencyName) setEmergencyNameError('');
      if (emergency.emergencyRelation) setEmergencyRelationError('');
      if (emergency.emergencyPhone.length === 10) setEmergencyPhoneError('');
      if (Array.isArray(patient.allergies)) {
        setAllergies(patient.allergies);
      }
    }
  }, [patient]);

  const handleFirstNameChange = (e) => {
    const val = e.target.value;
    setFormData((p) => {
      const trimmedLast = (p.lastName || '').trim();
      const updatedFull = `${val.trim()}${trimmedLast ? ' ' + trimmedLast : ''}`.trim();
      return { ...p, firstName: val, fullName: updatedFull };
    });
    if (errorMessage === 'First name is required.' || errorMessage === 'Full name is required.') {
      setErrorMessage('');
    }
  };

  const handleLastNameChange = (e) => {
    const val = e.target.value;
    setFormData((p) => {
      const trimmedFirst = (p.firstName || '').trim();
      const updatedFull = `${trimmedFirst}${val.trim() ? ' ' + val.trim() : ''}`.trim();
      return { ...p, lastName: val, fullName: updatedFull };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (isSaving) return;
    setErrorMessage('');

    const trimmedFirst = (formData.firstName || '').trim();
    const trimmedLast = (formData.lastName || '').trim();
    const calculatedFullName = `${trimmedFirst}${trimmedLast ? ' ' + trimmedLast : ''}`.trim() || formData.fullName?.trim() || '';

    if (!trimmedFirst) {
      setErrorMessage('First name is required.');
      return;
    }
    const phoneDigits = (formData.phone || '').replace(/\D/g, '');
    if (!phoneDigits) {
      setPhoneError('Phone number is required.');
      setErrorMessage('Phone number is required.');
      return;
    }
    if (phoneDigits.length !== 10) {
      setPhoneError('Phone number must be exactly 10 digits.');
      setErrorMessage('Phone number must be exactly 10 digits.');
      return;
    }
    const nextEmailError = validateEmail(formData.email);
    setEmailError(nextEmailError);
    if (nextEmailError) {
      setErrorMessage(nextEmailError);
      const el = document.getElementById('patient-email');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus();
      }
      return;
    }
    if (!formData.dateOfBirth) {
      setErrorMessage('Date of birth is required.');
      return;
    }
    const todayStr = new Date().toISOString().split('T')[0];
    if (formData.dateOfBirth > todayStr) {
      setErrorMessage('Date of birth cannot be in the future.');
      return;
    }
    const addressErr = validateResidentialAddress(formData.address, true);
    if (addressErr) {
      setErrorMessage(addressErr);
      const el = document.getElementById('patient-address');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus();
      }
      return;
    }

    const trimmedBloodGroup = (formData.bloodGroup || '').trim();
    if (!trimmedBloodGroup || trimmedBloodGroup === 'Not Tested') {
      setBloodGroupError('Blood group is required.');
      setErrorMessage('Blood group is required.');
      const el = document.getElementById('patient-blood-group');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus();
      }
      return;
    }
    setBloodGroupError('');

    // Validate Emergency Contact (all 3 fields are mandatory)
    const trimmedEmergencyName = (formData.emergencyName || '').trim();
    const trimmedEmergencyRelation = (formData.emergencyRelation || '').trim();
    const emergencyPhoneDigits = (formData.emergencyPhone || '').replace(/\D/g, '');

    const nextEmergencyNameError = validateEmergencyName(trimmedEmergencyName);
    const nextEmergencyRelationError = !trimmedEmergencyRelation ? 'Relationship is required.' : '';
    let nextEmergencyPhoneError = '';
    if (!emergencyPhoneDigits) {
      nextEmergencyPhoneError = 'Emergency contact phone number is required.';
    } else if (emergencyPhoneDigits.length !== 10) {
      nextEmergencyPhoneError = 'Phone number must be exactly 10 digits.';
    }

    setEmergencyNameError(nextEmergencyNameError);
    setEmergencyRelationError(nextEmergencyRelationError);
    setEmergencyPhoneError(nextEmergencyPhoneError);

    if (nextEmergencyNameError || nextEmergencyRelationError || nextEmergencyPhoneError) {
      setErrorMessage(
        nextEmergencyNameError || nextEmergencyRelationError || nextEmergencyPhoneError
      );
      const firstInvalidId = nextEmergencyNameError
        ? 'emergency-contact-name'
        : nextEmergencyRelationError
          ? 'emergency-contact-relation'
          : 'emergency-contact-phone';
      const el = document.getElementById(firstInvalidId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus();
      }
      return;
    }

    setIsSaving(true);
    try {
      await updateProfile({
        firstName: trimmedFirst,
        lastName: trimmedLast,
        fullName: calculatedFullName,
        gender: formData.gender || 'Male',
        dateOfBirth: formData.dateOfBirth,
        phone: formData.phone.trim(),
        email: formData.email.trim(),
        address: formData.address.trim(),
        bloodGroup: trimmedBloodGroup,
        height: formData.height !== '' && formData.height !== null ? Number(formData.height) : null,
        weight: formData.weight !== '' && formData.weight !== null ? Number(formData.weight) : null,
        allergies: allergies.length > 0 ? allergies.join(', ') : null,
        relativeName: trimmedEmergencyName,
        relativeRelationship: trimmedEmergencyRelation,
        relativePhone: emergencyPhoneDigits
      });

      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3500);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to update patient profile. Your entered details have been preserved.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddAllergy = () => {
    if (newAllergy.trim() && !allergies.includes(newAllergy.trim())) {
      setAllergies([...allergies, newAllergy.trim()]);
      setNewAllergy('');
    }
  };

  const handleRemoveAllergy = (item) => {
    setAllergies(allergies.filter((a) => a !== item));
  };

  const f = (field) => ({
    value: formData[field],
    onChange: (e) => setFormData((p) => ({ ...p, [field]: e.target.value }))
  });

  const handlePhoneChange = (e) => {
    const rawVal = e.target.value;
    // Accept only numeric digits (0–9)
    const digitsOnly = rawVal.replace(/\D/g, '');
    // Allow a maximum of 10 digits & do not allow entering more than 10 digits
    const sanitized = digitsOnly.slice(0, 10);

    setFormData((prev) => ({ ...prev, phone: sanitized }));

    // Display validation message if user enters fewer than 10 digits
    if (sanitized.length > 0 && sanitized.length < 10) {
      setPhoneError('Phone number must be exactly 10 digits.');
    } else {
      setPhoneError('');
    }

    if (errorMessage === 'Phone number must be exactly 10 digits.' || errorMessage === 'Phone number is required.') {
      setErrorMessage('');
    }
  };

  const handlePhoneKeyDown = (e) => {
    // Allow functional/navigation keys
    if (
      ['Backspace', 'Tab', 'Delete', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'Enter'].includes(e.key) ||
      e.ctrlKey ||
      e.metaKey
    ) {
      return;
    }
    // Block any non-digit character (accept only numeric digits 0–9)
    if (!/^[0-9]$/.test(e.key)) {
      e.preventDefault();
    }
  };

  const handlePhoneBlur = () => {
    const currentVal = (formData.phone || '').trim();
    if (!currentVal) {
      setPhoneError('Phone number is required.');
    } else if (currentVal.length < 10) {
      setPhoneError('Phone number must be exactly 10 digits.');
    } else {
      setPhoneError('');
    }
  };

  const handleEmailChange = (e) => {
    const val = e.target.value;
    setFormData((prev) => ({ ...prev, email: val }));
    const trimmed = val.trim();
    if (!trimmed) {
      setEmailError('Email address is required.');
    } else if (emailError) {
      setEmailError(validateEmail(val));
    }
    if (
      errorMessage === 'Email address is required.' ||
      errorMessage === 'Please enter a valid email address.'
    ) {
      setErrorMessage('');
    }
  };

  const handleEmailBlur = () => {
    setEmailError(validateEmail(formData.email));
  };

  const handleBloodGroupChange = (e) => {
    const val = e.target.value;
    setFormData((prev) => ({ ...prev, bloodGroup: val }));
    if (!val.trim()) {
      setBloodGroupError('Blood group is required.');
    } else {
      setBloodGroupError('');
    }
    if (errorMessage === 'Blood group is required.') {
      setErrorMessage('');
    }
  };

  const handleBloodGroupBlur = () => {
    const currentVal = (formData.bloodGroup || '').trim();
    if (!currentVal || currentVal === 'Not Tested') {
      setBloodGroupError('Blood group is required.');
    } else {
      setBloodGroupError('');
    }
  };

  const handleEmergencyNameChange = (e) => {
    const val = e.target.value;
    setFormData((prev) => ({ ...prev, emergencyName: val }));
    const err = validateEmergencyName(val);
    if (emergencyNameError) {
      setEmergencyNameError(err);
    } else if (/\d/.test(val)) {
      setEmergencyNameError('Contact name cannot contain numbers.');
    }
    if (
      errorMessage === 'Emergency contact name is required.' ||
      errorMessage === 'Contact name cannot contain numbers.' ||
      errorMessage === 'Contact name must be at least 2 characters.'
    ) {
      setErrorMessage('');
    }
  };

  const handleEmergencyNameBlur = () => {
    setEmergencyNameError(validateEmergencyName(formData.emergencyName));
  };

  const handleEmergencyRelationChange = (e) => {
    const val = e.target.value;
    setFormData((prev) => ({ ...prev, emergencyRelation: val }));
    if (!val.trim()) {
      setEmergencyRelationError('Relationship is required.');
    } else {
      setEmergencyRelationError('');
    }
    if (errorMessage === 'Relationship is required.') {
      setErrorMessage('');
    }
  };

  const handleEmergencyRelationBlur = () => {
    if (!(formData.emergencyRelation || '').trim()) {
      setEmergencyRelationError('Relationship is required.');
    } else {
      setEmergencyRelationError('');
    }
  };

  const handleEmergencyPhoneChange = (e) => {
    const rawVal = e.target.value;
    // Accept only numeric digits (0–9)
    const digitsOnly = rawVal.replace(/\D/g, '');
    // Allow a maximum of 10 digits & do not allow entering more than 10 digits
    const sanitized = digitsOnly.slice(0, 10);

    setFormData((prev) => ({ ...prev, emergencyPhone: sanitized }));

    // Display validation message if user leaves empty or enters fewer than 10 digits
    if (!sanitized) {
      setEmergencyPhoneError('Emergency contact phone number is required.');
    } else if (sanitized.length < 10) {
      setEmergencyPhoneError('Phone number must be exactly 10 digits.');
    } else {
      setEmergencyPhoneError('');
    }

    if (
      errorMessage === 'Phone number must be exactly 10 digits.' ||
      errorMessage === 'Emergency contact phone number is required.'
    ) {
      setErrorMessage('');
    }
  };

  const handleEmergencyPhoneKeyDown = (e) => {
    // Allow functional/navigation keys
    if (
      ['Backspace', 'Tab', 'Delete', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'Enter'].includes(e.key) ||
      e.ctrlKey ||
      e.metaKey
    ) {
      return;
    }
    // Block any non-digit character (accept only numeric digits 0–9)
    if (!/^[0-9]$/.test(e.key)) {
      e.preventDefault();
    }
  };

  const handleEmergencyPhoneBlur = () => {
    const currentVal = (formData.emergencyPhone || '').trim();
    if (!currentVal) {
      setEmergencyPhoneError('Emergency contact phone number is required.');
    } else if (currentVal.length < 10) {
      setEmergencyPhoneError('Phone number must be exactly 10 digits.');
    } else {
      setEmergencyPhoneError('');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6" style={{ fontFamily: ff }}>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[9px] font-mono tracking-[0.2em] font-bold uppercase" style={{ color: PRIMARY }}>
              LUNAR HOSPITALS — PATIENT PORTAL
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold uppercase tracking-tight" style={{ color: '#0F172A' }}>
            PATIENT CHART & MEDICAL HISTORY
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Manage your personal demographic chart, emergency contacts, and health conditions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:text-teal-700 hover:border-teal-300 hover:bg-teal-50/50 text-xs font-bold font-mono uppercase tracking-wider transition-all shadow-2xs cursor-pointer"
          >
            <Home className="w-3.5 h-3.5 text-teal-600" />
            <span>Home</span>
          </button>

          <button
            type="button"
            onClick={logoutUser}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 hover:text-rose-900 text-xs font-bold font-mono uppercase tracking-wider transition-all shadow-2xs cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 text-rose-600" />
            <span>Sign Out</span>
          </button>

          {savedSuccess && (
            <div
              className="flex items-center gap-2 text-xs font-mono font-bold px-3 sm:px-4 py-2 rounded-full border"
              style={{ color: PRIMARY, background: `${PRIMARY}10`, borderColor: `${PRIMARY}30` }}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" /> <span className="truncate">SAVED SUCCESSFULLY</span>
            </div>
          )}
        </div>
      </div>

      <form onSubmit={handleSave} noValidate className="space-y-6">

        {/* Patient ID Card */}
        <div
          className="p-4 sm:p-6 rounded-2xl border border-slate-200/80 relative overflow-hidden"
          style={{ background: '#F8FAFB' }}
        >
          {/* Watermark */}
          <div className="absolute inset-0 flex items-center justify-end pointer-events-none overflow-hidden pr-6" aria-hidden="true">
            <span className="text-[10vw] sm:text-[5vw] font-extrabold uppercase tracking-[0.4em]" style={{ color: 'rgba(27,73,77,0.05)' }}>
              PATIENT
            </span>
          </div>
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3.5 sm:gap-4">
              <div
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center font-black text-xl sm:text-2xl text-white shadow-sm shrink-0"
                style={{ background: PRIMARY }}
              >
                {patient?.fullName?.charAt(0) || 'P'}
              </div>
              <div className="min-w-0">
                <h3 className="font-extrabold text-lg sm:text-xl text-slate-900 truncate">{patient?.fullName || 'Patient'}</h3>
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mt-1">
                  <span className="text-[10.5px] sm:text-[11px] font-mono font-bold text-teal-800 bg-teal-50 px-2.5 py-0.5 rounded-md border border-teal-200/60 truncate">
                    MRN: {patient?.patientMRN || patient?.id || 'PENDING'}
                  </span>
                  {patient?.patientId && (
                    <span className="text-[10px] font-mono text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                      ID: #{patient.patientId}
                    </span>
                  )}
                  {patient?.userId && (
                    <span className="text-[10px] font-mono text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                      UID: {patient.userId}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:gap-3 mt-2">
                  <span
                    className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full uppercase"
                    style={{ color: PRIMARY, background: `${PRIMARY}12` }}
                  >
                    Blood Group: {patient?.bloodGroup || 'Not Tested'}
                  </span>
                  {patient?.chronicConditions?.slice(0, 1).map(c => (
                    <span key={c} className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700">
                      {c}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="text-left md:text-right text-xs font-mono text-slate-500 space-y-1 pt-3 md:pt-0 border-t md:border-t-0 border-slate-200/60">
              <div>Phone: <span className="font-semibold text-slate-800">{patient?.phone || '—'}</span></div>
              <div>Email: <span className="font-semibold text-slate-800 truncate block sm:inline">{patient?.email || '—'}</span></div>
              <div>DOB: <span className="font-semibold text-slate-800">{patient?.dateOfBirth || patient?.dob || '—'}</span></div>
            </div>
          </div>

          {/* Footer line */}
          <div className="mt-4 pt-3 border-t border-slate-200/60 text-[8.5px] font-mono tracking-[0.18em] text-slate-400 uppercase flex flex-col sm:flex-row justify-between gap-1 sm:gap-0">
            <span>PEOPLE | SCIENCE | A HEALTHIER TOMORROW</span>
            <span>OFFICIAL HOSPITAL CHART</span>
          </div>
        </div>

        {/* Profile Status Banner */}
        {hasProfile === false && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold flex items-center justify-between gap-3">
            <div>
              <span className="font-bold block">Patient Profile Incomplete</span>
              Please fill in your demographic and health details below and save your profile to enable appointment booking and document uploads.
            </div>
          </div>
        )}

        {errorMessage && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Basic Personal Info */}
        <SectionCard icon={User} title="PERSONAL INFORMATION">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            <InputField
              label="First Name *"
              value={formData.firstName}
              onChange={handleFirstNameChange}
              placeholder="First Name"
            />
            <InputField
              label="Last Name"
              value={formData.lastName}
              onChange={handleLastNameChange}
              placeholder="Last Name"
            />
            <SelectField
              label="Gender *"
              value={formData.gender}
              onChange={(e) => setFormData((p) => ({ ...p, gender: e.target.value }))}
              options={['Male', 'Female', 'Other']}
            />
            <InputField label="Date of Birth *" type="date" {...f('dateOfBirth')} />
            <InputField
              label="Mobile Number *"
              type="tel"
              inputMode="numeric"
              pattern="[0-9]*"
              value={formData.phone}
              onChange={handlePhoneChange}
              onKeyDown={handlePhoneKeyDown}
              onBlur={handlePhoneBlur}
              placeholder="10-digit mobile number"
              maxLength={10}
              error={phoneError}
            />
            <InputField
              id="patient-email"
              label="Email Address *"
              type="email"
              required
              value={formData.email}
              onChange={handleEmailChange}
              onBlur={handleEmailBlur}
              placeholder="name@example.com"
              error={emailError}
            />
            <div className="sm:col-span-2 lg:col-span-3">
              <InputField label="Residential Address *" {...f('address')} placeholder="Residential street address, city" />
            </div>
          </div>
        </SectionCard>

        {/* Medical Info */}
        <SectionCard icon={Heart} title="MEDICAL IDENTIFIERS">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <SelectField
              id="patient-blood-group"
              label="Blood Group *"
              required
              value={formData.bloodGroup}
              placeholder="Select Blood Group"
              onChange={handleBloodGroupChange}
              onBlur={handleBloodGroupBlur}
              options={['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']}
              error={bloodGroupError}
            />
          </div>

          {/* Allergies */}
          <div>
            <label className="block text-[10.5px] font-mono font-bold text-slate-700 uppercase tracking-[0.15em] mb-2">
              Known Allergies
            </label>
            <div className="flex flex-wrap gap-2 mb-3">
              {allergies.map((a) => (
                <span
                  key={a}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-mono font-bold border"
                  style={{ color: '#E11D48', background: '#E11D4810', borderColor: '#E11D4830' }}
                >
                  {a}
                  <button
                    type="button"
                    onClick={() => handleRemoveAllergy(a)}
                    className="text-rose-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="patient-new-allergy"
                type="text"
                value={newAllergy}
                onChange={(e) => setNewAllergy(e.target.value)}
                placeholder="Type allergy (e.g. Penicillin, Peanuts, Latex)..."
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddAllergy())}
                className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
              <button
                type="button"
                onClick={handleAddAllergy}
                className="px-4 py-2.5 rounded-xl text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all shadow-sm"
                style={{ background: PRIMARY }}
              >
                <Plus className="w-4 h-4" />
                <span>Add Known Allergy</span>
              </button>
            </div>
          </div>

          {/* Insurance */}
          {patient?.insurance?.provider ? (
            <div
              className="p-4 rounded-xl border space-y-1.5"
              style={{ background: `${PRIMARY}06`, borderColor: `${PRIMARY}20` }}
            >
              <h4 className="text-[10.5px] font-mono font-extrabold uppercase tracking-[0.15em]" style={{ color: PRIMARY }}>
                INSURANCE COVERAGE
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 text-[9.5px] font-mono uppercase block">Provider</span>
                  <span className="font-bold text-slate-900">{patient.insurance.provider}</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[9.5px] font-mono uppercase block">Policy No.</span>
                  <span className="font-bold text-slate-900 font-mono">{patient.insurance.policyNumber || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[9.5px] font-mono uppercase block">Valid Until</span>
                  <span className="font-bold text-slate-900">{patient.insurance.validUntil || 'Active'}</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[9.5px] font-mono uppercase block">Coverage</span>
                  <span className="font-bold text-slate-900">{patient.insurance.coverage || 'General Policy'}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500 bg-slate-50/50">
              <span className="font-semibold text-slate-700 block">No Active Insurance Registered</span>
              Provide your insurance card or carrier details during clinic admission or reception intake to enable cashless billing.
            </div>
          )}
        </SectionCard>

        {/* Emergency Contact */}
        <SectionCard icon={Shield} title="EMERGENCY CONTACT">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <InputField
              id="emergency-contact-name"
              label="Contact Name *"
              required
              value={formData.emergencyName}
              onChange={handleEmergencyNameChange}
              onBlur={handleEmergencyNameBlur}
              placeholder="Full name of contact person"
              maxLength={150}
              error={emergencyNameError}
            />
            <SelectField
              id="emergency-contact-relation"
              label="Relationship *"
              required
              value={formData.emergencyRelation}
              onChange={handleEmergencyRelationChange}
              onBlur={handleEmergencyRelationBlur}
              placeholder="Select Relationship"
              options={relationshipOptions}
              error={emergencyRelationError}
            />
            <InputField
              id="emergency-contact-phone"
              label="Phone Number *"
              required
              type="tel"
              inputMode="numeric"
              pattern="[0-9]*"
              value={formData.emergencyPhone}
              onChange={handleEmergencyPhoneChange}
              onKeyDown={handleEmergencyPhoneKeyDown}
              onBlur={handleEmergencyPhoneBlur}
              placeholder="Enter 10-digit phone number"
              maxLength={10}
              error={emergencyPhoneError}
            />
          </div>
        </SectionCard>

        {/* Past Surgeries & Chronic Conditions */}
        <SectionCard icon={Heart} title="SURGICAL & CLINICAL HISTORY">
          <div className="space-y-2">
            {patient.pastSurgeries?.map((s) => (
              <div
                key={s}
                className="flex items-center gap-2 p-3 rounded-xl text-sm font-semibold text-slate-700 border border-slate-100 bg-slate-50"
              >
                <span className="w-2 h-2 rounded-full shrink-0" style={{ background: PRIMARY }} />
                {s}
              </div>
            ))}
            {patient.chronicConditions?.map((c) => (
              <div
                key={c}
                className="flex items-center gap-2 p-3 rounded-xl text-sm font-semibold text-slate-700 border border-amber-100 bg-amber-50/60"
              >
                <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                {c} <span className="text-[10px] font-mono font-bold text-amber-600 ml-1">(CHRONIC)</span>
              </div>
            ))}
            {(!patient.pastSurgeries || patient.pastSurgeries.length === 0) &&
              (!patient.chronicConditions || patient.chronicConditions.length === 0) && (
                <div className="p-3 text-xs text-slate-400 italic">
                  No chronic medical conditions or surgical procedures recorded on your chart.
                </div>
              )}
          </div>
        </SectionCard>

        {/* Save Button & Status Feedback */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
          {savedSuccess ? (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Profile updated successfully! All medical details and identifiers are saved.</span>
            </div>
          ) : (
            <div />
          )}

          <button
            type="submit"
            disabled={isSaving}
            className="w-full sm:w-auto justify-center text-white font-mono font-bold py-3.5 px-8 rounded-full text-[10.5px] uppercase tracking-[0.12em] flex items-center gap-2 shadow-md cursor-pointer group active:scale-[0.98] disabled:opacity-60"
            style={{ background: PRIMARY }}
            onMouseEnter={e => { if (!isSaving) e.currentTarget.style.background = PRIMARY_DARK; }}
            onMouseLeave={e => { if (!isSaving) e.currentTarget.style.background = PRIMARY; }}
          >
            {isSaving ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                SAVING PROFILE...
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                SAVE PROFILE CHANGES
              </>
            )}
          </button>
        </div>
      </form>

      {/* Floating Success Toast (BUG_029) */}
      {savedSuccess && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 bg-emerald-600 text-white rounded-2xl shadow-2xl transition-all"
        >
          <CheckCircle2 className="w-5 h-5 text-white shrink-0" />
          <div>
            <div className="text-xs font-bold font-mono uppercase tracking-wider">Profile Updated</div>
            <div className="text-sm font-medium">Your profile changes have been saved successfully!</div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfileHistory;

