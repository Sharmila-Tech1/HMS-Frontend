import React, { useState, useEffect, useMemo, useContext } from 'react';
import axiosInstance from '../../../axios/axios';
import { Link } from 'react-router-dom';
import PatientContext from '../context/PatientContext';
import { patientService } from '../services/patientService';
import {
  User, UserPlus, X, Users, HeartPulse, ShieldCheck,
  CheckCircle2, AlertCircle, CheckCircle, ArrowLeft, Home,
  Plus, Trash2
} from 'lucide-react';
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
} from '../../../utils/patientValidation';

const TEAL = '#0D9488';
const TEAL_DARK = '#0F766E';
const ff = "'Plus Jakarta Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";

const PatientRegister = ({ onClose, isStandalone = false }) => {
  const patientContext = useContext(PatientContext);
  const registerUser = patientContext?.registerUser || patientService.register;
  const setActiveTab = patientContext?.setActiveTab;
  const doctors = patientContext?.doctors || [];

  const [formData, setFormData] = useState({
    // Section 1: Personal Details
    firstName: '',
    lastName: '',
    fullName: '',
    gender: 'Male',
    dob: '',
    phone: '',
    email: '',
    address: '',

    // Section 2: Relative / Attendant Details
    relativeName: '',
    relationship: 'Spouse',
    relativePhone: '',

    // Section 3: Clinical Intake
    bloodGroup: '',
    department: '',
    attendingDoctor: '',
    admissionType: 'Outpatient (OPD)',
    chiefComplaint: '',
    allergies: '',

    // Section 4: Login Credentials
    username: '',
    password: '',
    confirmPassword: '',
  });

  const [isUsernameManuallyEdited, setIsUsernameManuallyEdited] = useState(false);
  const [allergyList, setAllergyList] = useState([]);
  const [newAllergyItem, setNewAllergyItem] = useState('');

  const [touched, setTouched] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [usernameMsg, setUsernameMsg] = useState('');
  const [usernameTaken, setUsernameTaken] = useState(false);
  const [isCheckingUsername, setIsCheckingUsername] = useState(false);
  const [patientMsg, setPatientMsg] = useState('');
  const [patientExists, setPatientExists] = useState(false);
  const [isCheckingPatient, setIsCheckingPatient] = useState(false);

  useEffect(() => {
    const trimmed = (formData.username || '').trim();
    if (trimmed.length < 3) {
      setUsernameMsg('');
      setUsernameTaken(false);
      setIsCheckingUsername(false);
      return;
    }

    setIsCheckingUsername(true);
    const t = setTimeout(async () => {
      try {
        const r = await axiosInstance.get('/patient-auth/username-available', {
          params: { username: trimmed },
          skipAuth: true,
        });
        const isAvail = Boolean(r.data?.data?.available);
        setUsernameMsg(isAvail ? 'Username is available.' : (r.data?.message || 'Username already exists.'));
        setUsernameTaken(!isAvail);
      } catch (err) {
        if (err.response?.status === 422) {
          setUsernameMsg('');
          setUsernameTaken(false);
        } else if (err.response?.status === 409) {
          const msg = err.response?.data?.message || 'Username already exists.';
          setUsernameMsg(msg);
          setUsernameTaken(true);
        } else {
          // BUG_036: Do not falsely report network or generic errors as "Username already exists"
          setUsernameMsg('');
          setUsernameTaken(false);
        }
      } finally {
        setIsCheckingUsername(false);
      }
    }, 500);

    return () => clearTimeout(t);
  }, [formData.username]);

  // 2. Patient already exists? (NEW per PDF Section 2: GET /patient-auth/patient-exists)
  useEffect(() => {
    const parts = (formData.fullName || '').trim().split(/\s+/);
    const firstName = formData.firstName?.trim() || parts[0] || '';
    const lastName = formData.lastName?.trim() || parts.slice(1).join(' ') || '';
    const cleanDigits = (formData.phone || '').replace(/\D/g, '').slice(-10);

    if (!firstName || cleanDigits.length < 10) {
      setPatientMsg('');
      setPatientExists(false);
      setIsCheckingPatient(false);
      setFieldErrors((prev) => {
        const next = { ...prev };
        if (next.phone?.includes('name and phone') || next.phone?.includes('already exists')) delete next.phone;
        if (next.firstName?.includes('name and phone') || next.firstName?.includes('already exists')) delete next.firstName;
        if (next.fullName?.includes('name and phone') || next.fullName?.includes('already exists')) delete next.fullName;
        return next;
      });
      setErrorMsg((prev) => (prev?.includes('name and phone') || prev?.includes('already exists') ? '' : prev));
      return;
    }

    setIsCheckingPatient(true);
    const timer = setTimeout(async () => {
      try {
        const queryParams = {
          firstName,
          phone: cleanDigits,
        };
        if (lastName) {
          queryParams.lastName = lastName;
        }

        let r = await axiosInstance.get('/patient-auth/patient-exists', {
          params: queryParams,
          skipAuth: true,
        });

        let exists = Boolean(r.data?.data?.exists);
        let msg = exists
          ? (r.data?.message || 'A patient with this name and phone number already exists.')
          : '';

        if (!exists && cleanDigits.length === 10) {
          try {
            const r2 = await axiosInstance.get('/patient-auth/patient-exists', {
              params: {
                ...queryParams,
                phone: `+91${cleanDigits}`,
              },
              skipAuth: true,
            });
            if (r2.data?.data?.exists) {
              exists = true;
              msg = r2.data?.message || 'A patient with this name and phone number already exists.';
            }
          } catch { }
        }

        setPatientExists(exists);
        setPatientMsg(msg);

        setFieldErrors((prev) => {
          const next = { ...prev };
          if (exists) {
            next.phone = msg;
            next.fullName = msg;
          } else {
            if (next.phone?.includes('name and phone') || next.phone?.includes('already exists')) delete next.phone;
            if (next.fullName?.includes('name and phone') || next.fullName?.includes('already exists')) delete next.fullName;
          }
          return next;
        });

        if (exists) {
          setErrorMsg(msg);
        } else {
          setErrorMsg((prev) => (prev?.includes('name and phone') || prev?.includes('already exists') ? '' : prev));
        }
      } catch (err) {
        if (err.response?.status === 422) {
          setPatientMsg('');
          setPatientExists(false);
        }
      } finally {
        setIsCheckingPatient(false);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [formData.fullName, formData.phone]);

  // Dynamic Age Calculation from DOB
  const calculatedAge = useMemo(() => {
    if (!formData.dob) return null;
    const birthDate = new Date(formData.dob);
    if (isNaN(birthDate.getTime())) return null;
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age >= 0 ? age : null;
  }, [formData.dob]);

  // Comprehensive single-field validator using shared rules (BUG_034, BUG_035)
  const validateSingleField = (name, rawValue, currentData = formData) => {
    const val = typeof rawValue === 'string' ? rawValue.trim() : rawValue;

    switch (name) {
      case 'firstName':
        return validatePersonName(val, 'First name', 2, 80, true);

      case 'lastName':
        return validatePersonName(val, 'Last name', 1, 80, false);

      case 'fullName':
        return validatePersonName(val, 'Full name', 2, 150, true);

      case 'gender':
        return !val ? 'Please select a gender.' : '';

      case 'dob':
      case 'dateOfBirth':
        return validateDateOfBirth(val, true);

      case 'phone':
        return validatePhoneNumber(val, 'Phone number', true);

      case 'email':
        return validateEmailAddress(val, true);

      case 'address':
        return validateResidentialAddress(val, true);

      case 'relativeName': {
        const nameErr = validatePersonName(val, 'Accompanying relative / attendant name', 2, 80, true);
        if (nameErr) return nameErr;
        const currentFullName = currentData.fullName || [currentData.firstName, currentData.lastName].filter(Boolean).join(' ');
        if (currentFullName && val.toLowerCase() === currentFullName.trim().toLowerCase()) {
          return 'Accompanying relative name cannot be the same as patient name.';
        }
        return '';
      }

      case 'relationship':
      case 'relativeRelationship':
        return !val ? 'Relationship to patient is required.' : '';

      case 'relativePhone':
        return validatePhoneNumber(val, 'Relative phone number', true);

      case 'bloodGroup':
        return validateBloodGroupValue(val, true);

      case 'username':
        return validateUsernameFormat(val, true);

      case 'password':
        return validatePasswordStrength(rawValue, true);

      case 'confirmPassword':
        if (!rawValue) return 'Please confirm your password.';
        if (rawValue !== currentData.password) return 'Passwords do not match.';
        return '';

      default:
        return '';
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    let processedValue = value;

    // Phone numbers: strictly allow only numeric digits (0–9), maximum 10 digits
    if (name === 'phone' || name === 'relativePhone') {
      processedValue = value.replace(/\D/g, '').slice(0, 10);
    }

    if (name === 'username') {
      setIsUsernameManuallyEdited(true);
    }

    const updated = { ...formData, [name]: processedValue };

    // Update fullName and auto-generate suggested username if firstName or lastName changes (BUG_045)
    if (name === 'firstName' || name === 'lastName') {
      const fName = name === 'firstName' ? processedValue : (formData.firstName || '');
      const lName = name === 'lastName' ? processedValue : (formData.lastName || '');
      const combined = [fName, lName].filter(Boolean).join(' ');
      updated.fullName = combined;
      if (!isUsernameManuallyEdited) {
        updated.username = generateSuggestedUsername(fName, lName);
      }
    }

    // Auto-generate suggested username if name changes and user has not manually overridden
    if (name === 'fullName' && !isUsernameManuallyEdited) {
      const parts = processedValue.trim().split(/\s+/);
      updated.username = generateSuggestedUsername(parts[0] || '', parts.slice(1).join(' ') || '');
    }

    setFormData(updated);

    // Real-time validation if the field has been interacted with or form has been submitted
    if (touched[name] || hasSubmitted) {
      const error = validateSingleField(name, processedValue, updated);
      setFieldErrors((prev) => {
        const next = { ...prev };
        if (error) {
          next[name] = error;
        } else {
          delete next[name];
          if (name === 'dob') delete next.dateOfBirth;
          if (name === 'relationship') delete next.relativeRelationship;
        }
        return next;
      });
    }

    // Re-check confirmPassword in real-time when password changes
    if (name === 'password' && (touched.confirmPassword || hasSubmitted)) {
      const confirmErr = validateSingleField('confirmPassword', updated.confirmPassword, updated);
      setFieldErrors((prev) => {
        const next = { ...prev };
        if (confirmErr) next.confirmPassword = confirmErr;
        else delete next.confirmPassword;
        return next;
      });
    }
  };

  const handleBlur = (e) => {
    const { name, value } = e.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
    const error = validateSingleField(name, value, formData);
    setFieldErrors((prev) => {
      const next = { ...prev };
      if (error) {
        next[name] = error;
      } else {
        delete next[name];
        if (name === 'dob') delete next.dateOfBirth;
        if (name === 'relationship') delete next.relativeRelationship;
      }
      return next;
    });
  };

  const handlePhoneKeyDown = (e) => {
    if (
      ['Backspace', 'Tab', 'Delete', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'Enter'].includes(e.key) ||
      e.ctrlKey ||
      e.metaKey
    ) {
      return;
    }
    // Block any non-digit character (allow only 0-9)
    if (!/^[0-9]$/.test(e.key)) {
      e.preventDefault();
    }
  };

  // Helper to retrieve error only when touched or submitted
  const getFieldError = (name) => {
    if (!touched[name] && !hasSubmitted) return null;
    return fieldErrors[name] || null;
  };

  const handleClose = () => {
    if (onClose) {
      onClose();
    } else {
      setActiveTab('login');
      if (window.location.pathname.includes('/register')) {
        window.location.href = '/login';
      }
    }
  };

  const isFormValid = useMemo(() => {
    const requiredFields = [
      'firstName', 'gender', 'dob', 'phone', 'email', 'address',
      'relativeName', 'relationship', 'relativePhone', 'bloodGroup',
      'username', 'password', 'confirmPassword'
    ];
    for (const field of requiredFields) {
      if (validateSingleField(field, formData[field], formData)) {
        return false;
      }
    }
    return !isLoading;
  }, [formData, isLoading]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setHasSubmitted(true);
    setErrorMsg('');

    if (!isFormValid) {
      return;
    }

    const requiredFields = [
      'firstName', 'gender', 'dob', 'phone', 'email', 'address',
      'relativeName', 'relationship', 'relativePhone', 'bloodGroup',
      'username', 'password', 'confirmPassword'
    ];

    const newTouched = {};
    const newErrors = {};

    requiredFields.forEach((field) => {
      newTouched[field] = true;
      const err = validateSingleField(field, formData[field], formData);
      if (err) newErrors[field] = err;
    });

    setTouched((prev) => ({ ...prev, ...newTouched }));
    setFieldErrors(newErrors);

    if (usernameTaken) {
      setErrorMsg('Username already exists. Please choose a different one.');
      return;
    }

    if (Object.keys(newErrors).length > 0) {
      setErrorMsg('Please correct the highlighted fields before submitting.');
      const firstErrorField = Object.keys(newErrors)[0];
      const element = document.querySelector(`[name="${firstErrorField}"]`);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        element.focus();
      }
      return;
    }

    setIsLoading(true);

    try {
      // Clear any previous session / token to avoid cross-patient session leakage (BUG_044)
      sessionStorage.removeItem('authToken');
      sessionStorage.removeItem('authUser');
      sessionStorage.removeItem('patient_profile');
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      delete axiosInstance.defaults.headers.common['Authorization'];

      const parts = (formData.fullName || '').trim().split(/\s+/);
      const fName = (formData.firstName || parts[0] || '').trim();
      const lName = (formData.lastName || parts.slice(1).join(' ') || '').trim();
      const combined = [fName, lName].filter(Boolean).join(' ') || formData.fullName.trim();

      const combinedAllergies = Array.from(new Set([
        ...allergyList,
        ...(formData.allergies ? formData.allergies.split(',').map(s => s.trim()).filter(Boolean) : [])
      ])).join(', ');

      const payload = {
        username: formData.username.trim(),
        password: formData.password,
        email: formData.email.trim(),
        fullName: combined,
        name: combined,
        firstName: fName,
        lastName: lName,
        gender: formData.gender,
        dateOfBirth: formData.dob,
        phone: formData.phone.trim(),
        address: formData.address.trim(),
        bloodGroup: formData.bloodGroup,
        allergies: combinedAllergies || null,
        relativeName: formData.relativeName.trim(),
        relativeRelationship: formData.relationship.trim(),
        relativePhone: formData.relativePhone.trim(),
        department: formData.department || undefined,
        doctorId: formData.attendingDoctor ? Number(formData.attendingDoctor) : undefined,
        admissionType: formData.admissionType || undefined,
        chiefComplaint: formData.chiefComplaint?.trim() || undefined
      };

      const res = await registerUser(payload);

      setSuccessMsg(res?.message || 'Patient registered successfully! Redirecting to login...');

      // Redirect to Patient Login page after a brief delay
      setTimeout(() => {
        if (onClose) {
          onClose();
        } else {
          setActiveTab('login');
        }
        window.location.href = '/login';
      }, 2000);
    } catch (err) {
      const status = err.status || err.response?.status;
      const respMsg = err.message || err.response?.data?.message;

      if (status === 401) {
        setErrorMsg('Token missing or expired. Please log in again.');
      } else if (status === 403) {
        setErrorMsg(respMsg || 'Role not allowed.');
      } else if (status === 409 || respMsg?.includes('already exists')) {
        const msg = respMsg || 'Username or email already exists.';
        setErrorMsg(msg);
        const map = { ...(err.fieldErrors || {}) };
        if (msg.toLowerCase().includes('username')) map.username = msg;
        if (msg.toLowerCase().includes('email')) map.email = msg;
        if (
          msg.toLowerCase().includes('name and phone') ||
          msg.toLowerCase().includes('name and mobile') ||
          msg.toLowerCase().includes('patient with this name') ||
          msg.toLowerCase().includes('same name')
        ) {
          map.fullName = msg;
          map.phone = msg;
        } else if (msg.toLowerCase().includes('phone') || msg.toLowerCase().includes('mobile')) {
          map.phone = msg;
        }
        setFieldErrors((prev) => ({ ...prev, ...map }));
      } else if (status === 422 || (err.fieldErrors && Object.keys(err.fieldErrors).length > 0)) {
        if (err.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
          setFieldErrors((prev) => ({ ...prev, ...err.fieldErrors }));
        }
        setErrorMsg(respMsg || 'Validation error. Please correct the highlighted errors.');
      } else {
        setErrorMsg(respMsg || 'Registration failed. Please check your details and try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const inputCls = "w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 outline-none transition-all";
  const selectCls = "w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 focus:bg-white focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 outline-none transition-all cursor-pointer";
  const labelCls = "block text-xs font-bold text-slate-700 mb-1.5";

  return (
    <div
      className="min-h-screen w-full bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5 md:p-8"
      style={{ fontFamily: ff }}
    >
      <div className="w-full max-w-4xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden flex flex-col my-auto animate-in fade-in zoom-in-95 duration-200">

        {/* ── MODAL HEADER ── */}
        <div className="bg-[#0B132B] px-4 sm:px-6 py-3.5 sm:py-5 flex items-center justify-between text-white border-b border-slate-800 gap-2">
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-teal-600 flex items-center justify-center text-white shadow-inner shrink-0">
              <UserPlus className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.4} />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-lg font-bold text-white leading-tight truncate">
                Patient Registration · Lunar Hospitals
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-300 font-normal mt-0.5 truncate hidden xs:block sm:block">
                Clinical Intake Console (India Facility)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white text-xs font-semibold transition-all border border-slate-700 cursor-pointer"
            >
              <Home className="w-3.5 h-3.5 text-teal-400" />
              <span className="hidden sm:inline">Back to Home</span>
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800/80 transition-all cursor-pointer"
              aria-label="Close Registration"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* ── FORM CONTENT ── */}
        <form onSubmit={handleSubmit} noValidate className="p-4 sm:p-7 md:p-8 space-y-6 sm:space-y-7 max-h-[calc(88vh-80px)] overflow-y-auto">

          {/* Error / Success Banners */}
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-xs font-medium flex items-center gap-2.5">
              <CheckCircle className="w-4 h-4 text-teal-600 shrink-0" />
              <span>Patient registered successfully in Lunar Hospitals Core EHR!</span>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              SECTION 1: PATIENT PERSONAL DETAILS
          ══════════════════════════════════════════════════════════════════ */}
          <div>
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-teal-700 uppercase tracking-wide mb-4">
              <User className="w-4 h-4 text-teal-600" />
              1. PATIENT PERSONAL DETAILS
            </div>

            <div className="space-y-4">
              {/* Row 1: First Name, Last Name & Gender */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className={labelCls}>
                    First Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="firstName"
                    autoComplete="given-name"
                    maxLength={80}
                    value={formData.firstName || ''}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    placeholder="Full Name (First and Last name)"
                    className={`${inputCls} ${(getFieldError('firstName') || getFieldError('fullName')) ? 'border-rose-400 bg-rose-50/20 focus:border-rose-500 focus:ring-rose-500/20' : ''}`}
                  />
                  {getFieldError('firstName') && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">{getFieldError('firstName')}</p>
                  )}
                </div>
                <div>
                  <label className={labelCls}>
                    Last Name
                  </label>
                  <input
                    type="text"
                    name="lastName"
                    autoComplete="family-name"
                    maxLength={80}
                    value={formData.lastName || ''}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    placeholder="e.g. Sharma"
                    className={inputCls}
                  />
                  {getFieldError('lastName') && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">{getFieldError('lastName')}</p>
                  )}
                </div>
                <div>
                  <label className={labelCls}>
                    Gender <span className="text-rose-500">*</span>
                  </label>
                  <select
                    name="gender"
                    value={formData.gender}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    className={`${selectCls} ${getFieldError('gender') ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20' : ''}`}
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                  {getFieldError('gender') && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">{getFieldError('gender')}</p>
                  )}
                </div>
              </div>

              {/* Row 2: Date of Birth, Phone, Email */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className={labelCls}>
                    Date of Birth <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    name="dob"
                    max={new Date().toISOString().split('T')[0]}
                    value={formData.dob}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    className={`${inputCls} ${(getFieldError('dob') || getFieldError('dateOfBirth')) ? 'border-rose-400 bg-rose-50/20 focus:border-rose-500 focus:ring-rose-500/20' : ''}`}
                  />
                  {calculatedAge !== null && (
                    <p className="text-[11px] font-medium text-slate-500 mt-1">
                      Calculated Age: <span className="text-slate-800 font-semibold">{calculatedAge} years</span>
                    </p>
                  )}
                  {(getFieldError('dob') || getFieldError('dateOfBirth')) && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">{getFieldError('dob') || getFieldError('dateOfBirth')}</p>
                  )}
                </div>

                <div>
                  <label className={labelCls}>
                    Contact Phone Number (+91) <span className="text-rose-500">*</span>
                  </label>
                  <div
                    className={`flex items-center w-full bg-slate-50 border rounded-xl overflow-hidden focus-within:bg-white focus-within:ring-2 transition-all ${getFieldError('phone')
                      ? 'border-rose-400 bg-rose-50/20 focus-within:border-rose-500 focus-within:ring-rose-500/20'
                      : 'border-slate-200 focus-within:border-teal-500 focus-within:ring-teal-500/20'
                      }`}
                  >
                    <span className="pl-3.5 pr-2 py-2.5 text-xs font-bold font-mono text-slate-600 select-none bg-slate-100/70 border-r border-slate-200">
                      +91
                    </span>
                    <input
                      type="tel"
                      name="phone"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={10}
                      autoComplete="tel-national"
                      value={formData.phone}
                      onChange={handleChange}
                      onKeyDown={handlePhoneKeyDown}
                      onBlur={handleBlur}
                      placeholder="9876543210"
                      className="w-full px-3 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 outline-none bg-transparent font-medium"
                    />
                  </div>
                  {getFieldError('phone') && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">{getFieldError('phone')}</p>
                  )}
                </div>

                <div>
                  <label className={labelCls}>
                    Email Address <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    maxLength={150}
                    value={formData.email}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    placeholder="patient@gmail.com"
                    className={`${inputCls} ${getFieldError('email') ? 'border-rose-400 bg-rose-50/20 focus:border-rose-500 focus:ring-rose-500/20' : ''}`}
                  />
                  {getFieldError('email') && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">{getFieldError('email')}</p>
                  )}
                </div>
              </div>

              {/* Row 3: Residential Address */}
              <div>
                <label className={labelCls}>
                  Residential Address (India) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="address"
                  maxLength={250}
                  value={formData.address}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  placeholder="#142, 12th Main, Indiranagar, Bengaluru, Karnataka 560038"
                  className={`${inputCls} ${getFieldError('address') ? 'border-rose-400 bg-rose-50/20 focus:border-rose-500 focus:ring-rose-500/20' : ''}`}
                />
                {getFieldError('address') && (
                  <p className="text-xs text-rose-600 mt-1 font-medium">{getFieldError('address')}</p>
                )}
              </div>
            </div>
          </div>


          {/* ══════════════════════════════════════════════════════════════════
              SECTION 2: ACCOMPANYING RELATIVE / ATTENDANT DETAILS
          ══════════════════════════════════════════════════════════════════ */}
          <div className="rounded-2xl border border-teal-100 bg-teal-50/25 p-4 sm:p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-teal-100/70 pb-3">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-teal-800 uppercase tracking-wide">
                <Users className="w-4 h-4 text-teal-600" />
                2. ACCOMPANYING RELATIVE / ATTENDANT DETAILS
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>
                  Relative Person Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="relativeName"
                  maxLength={150}
                  value={formData.relativeName}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  placeholder="Relative / Attendant Full Name"
                  className={`${inputCls} ${getFieldError('relativeName') ? 'border-rose-400 bg-rose-50/20 focus:border-rose-500 focus:ring-rose-500/20' : ''}`}
                />
                {getFieldError('relativeName') && (
                  <p className="text-xs text-rose-600 mt-1 font-medium">{getFieldError('relativeName')}</p>
                )}
              </div>

              <div>
                <label className={labelCls}>
                  Relationship to Patient <span className="text-rose-500">*</span>
                </label>
                <select
                  name="relationship"
                  value={formData.relationship}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  className={`${selectCls} ${(getFieldError('relativeRelationship') || getFieldError('relationship')) ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20' : ''}`}
                >
                  <option value="Spouse">Spouse</option>
                  <option value="Parent">Parent</option>
                  <option value="Child">Child</option>
                  <option value="Sibling">Sibling</option>
                  <option value="Guardian">Guardian</option>
                  <option value="Relative">Relative</option>
                  <option value="Other">Other</option>
                </select>
                {(getFieldError('relativeRelationship') || getFieldError('relationship')) && (
                  <p className="text-xs text-rose-600 mt-1 font-medium">{getFieldError('relativeRelationship') || getFieldError('relationship')}</p>
                )}
              </div>

              <div>
                <label className={labelCls}>
                  Relative Phone (+91) <span className="text-rose-500">*</span>
                </label>
                <div
                  className={`flex items-center w-full bg-slate-50 border rounded-xl overflow-hidden focus-within:bg-white focus-within:ring-2 transition-all ${getFieldError('relativePhone')
                    ? 'border-rose-400 bg-rose-50/20 focus-within:border-rose-500 focus-within:ring-rose-500/20'
                    : 'border-slate-200 focus-within:border-teal-500 focus-within:ring-teal-500/20'
                    }`}
                >
                  <span className="pl-3.5 pr-2 py-2.5 text-xs font-bold font-mono text-slate-600 select-none bg-slate-100/70 border-r border-slate-200">
                    +91
                  </span>
                  <input
                    type="tel"
                    name="relativePhone"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={10}
                    autoComplete="tel-national"
                    value={formData.relativePhone}
                    onChange={handleChange}
                    onKeyDown={handlePhoneKeyDown}
                    onBlur={handleBlur}
                    placeholder="9876543210"
                    className="w-full px-3 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 outline-none bg-transparent font-medium"
                  />
                </div>
                {getFieldError('relativePhone') && (
                  <p className="text-xs text-rose-600 mt-1 font-medium">{getFieldError('relativePhone')}</p>
                )}
              </div>
            </div>
          </div>


          {/* ══════════════════════════════════════════════════════════════════
              SECTION 3: CLINICAL INTAKE & BLOOD GROUP
          ══════════════════════════════════════════════════════════════════ */}
          <div>
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-teal-700 uppercase tracking-wide mb-4">
              <HeartPulse className="w-4 h-4 text-teal-600" />
              3. CLINICAL INTAKE & BLOOD GROUP
            </div>

            <div className="space-y-4">
              {/* Row 1: Blood Group (Card), Department, Attending Doctor */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">

                {/* Blood Group */}
                <div className="sm:col-span-4 flex flex-col justify-start">
                  <label className={labelCls}>
                    Blood Group <span className="text-rose-500">*</span>
                  </label>
                  <select
                    name="bloodGroup"
                    value={formData.bloodGroup}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    className={`w-full px-3.5 py-2.5 bg-slate-50 border rounded-xl text-sm text-slate-800 focus:bg-white focus:ring-2 outline-none transition-all cursor-pointer ${getFieldError('bloodGroup')
                      ? 'border-rose-400 bg-rose-50/20 focus:border-rose-500 focus:ring-rose-500/20'
                      : 'border-slate-200 focus:border-teal-500 focus:ring-teal-500/20'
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
                  {getFieldError('bloodGroup') && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">{getFieldError('bloodGroup')}</p>
                  )}
                </div>

                {/* Department / Speciality */}
                <div className="sm:col-span-4 flex flex-col justify-start">
                  <label className={labelCls}>
                    Department / Speciality
                  </label>
                  <select
                    name="department"
                    value={formData.department}
                    onChange={handleChange}
                    className={selectCls}
                  >
                    <option value="General Internal Medicine">General Internal Medicine</option>
                    <option value="Cardiology">Cardiology</option>
                    <option value="Neurology">Neurology</option>
                    <option value="Orthopedics">Orthopedics</option>
                    <option value="Dermatology">Dermatology</option>
                    <option value="Pediatrics">Pediatrics</option>
                    <option value="Oncology">Oncology</option>
                    <option value="Emergency & Trauma Care">Emergency & Trauma Care</option>
                    <option value="Gastroenterology">Gastroenterology</option>
                    <option value="Pulmonology">Pulmonology</option>
                    <option value="Nephrology">Nephrology</option>
                  </select>
                </div>

                {/* Attending Doctor */}
                <div className="sm:col-span-4 flex flex-col justify-start">
                  <label className={labelCls}>
                    Attending Doctor
                  </label>
                  <select
                    name="attendingDoctor"
                    value={formData.attendingDoctor}
                    onChange={handleChange}
                    className={selectCls}
                  >
                    <option value="">-- Assign Doctor (or leave for triage) --</option>
                    {doctors.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.name} ({doc.specialty || doc.specialization})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 2: Admission Type */}
              <div>
                <label className={labelCls}>
                  Admission Type
                </label>
                <select
                  name="admissionType"
                  value={formData.admissionType}
                  onChange={handleChange}
                  className={selectCls}
                >
                  <option value="Outpatient (OPD)">Outpatient (OPD)</option>
                  <option value="Inpatient (IPD)">Inpatient (IPD)</option>
                  <option value="Emergency / Acute Triage">Emergency / Acute Triage</option>
                  <option value="Day Care Surgery">Day Care Surgery</option>
                </select>
              </div>

              {/* Row 3: Chief Clinical Complaint */}
              <div>
                <label className={labelCls}>
                  Chief Clinical Complaint
                </label>
                <textarea
                  name="chiefComplaint"
                  rows={3}
                  value={formData.chiefComplaint}
                  onChange={handleChange}
                  placeholder="Primary clinical symptoms, duration, acute triage severity..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 outline-none transition-all resize-none"
                />
              </div>

              {/* Row 4: Known Drug Allergies / Sensitivities (BUG_022: Dynamic row addition) */}
              <div>
                <label className={labelCls}>
                  Known Drug Allergies / Sensitivities
                </label>
                {allergyList.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-2">
                    {allergyList.map((alg) => (
                      <span
                        key={alg}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200"
                      >
                        {alg}
                        <button
                          type="button"
                          onClick={() => setAllergyList((prev) => prev.filter((x) => x !== alg))}
                          className="hover:text-rose-900 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={newAllergyItem}
                    onChange={(e) => setNewAllergyItem(e.target.value)}
                    placeholder="Enter allergy (e.g. Penicillin, Latex)..."
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const trimmed = newAllergyItem.trim();
                        if (trimmed && !allergyList.includes(trimmed)) {
                          setAllergyList((prev) => [...prev, trimmed]);
                          setNewAllergyItem('');
                        }
                      }
                    }}
                    className={inputCls}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = newAllergyItem.trim();
                      if (trimmed && !allergyList.includes(trimmed)) {
                        setAllergyList((prev) => [...prev, trimmed]);
                        setNewAllergyItem('');
                      }
                    }}
                    className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Known Allergy</span>
                  </button>
                </div>
              </div>
            </div>
          </div>


          {/* ══════════════════════════════════════════════════════════════════
              SECTION 4: PATIENT PORTAL LOGIN CREDENTIALS
          ══════════════════════════════════════════════════════════════════ */}
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-teal-800 uppercase tracking-wide border-b border-slate-200/60 pb-2.5">
              <ShieldCheck className="w-4 h-4 text-teal-600" />
              4. Patient Registration
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>
                  Username <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="username"
                  autoComplete="username"
                  minLength={3}
                  maxLength={50}
                  value={formData.username}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  placeholder="Choose a username"
                  className={`${inputCls} ${getFieldError('username') || usernameTaken ? 'border-rose-400 bg-rose-50/20 focus:border-rose-500 focus:ring-rose-500/20' : ''}`}
                />
                {isCheckingUsername && (
                  <p className="text-xs text-slate-500 mt-1">Checking username availability...</p>
                )}
                {!isCheckingUsername && usernameMsg && (
                  <p className={`text-xs mt-1 font-medium ${usernameTaken ? 'text-rose-600' : 'text-emerald-600'}`}>
                    {usernameMsg}
                  </p>
                )}
                {getFieldError('username') && !usernameMsg && (
                  <p className="text-xs text-rose-600 mt-1 font-medium">{getFieldError('username')}</p>
                )}
              </div>

              <div>
                <label className={labelCls}>
                  Password <span className="text-rose-500">*</span>
                </label>
                <input
                  type="password"
                  name="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  value={formData.password}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  placeholder="Min. 8 characters"
                  className={`${inputCls} ${getFieldError('password') ? 'border-rose-400 bg-rose-50/20 focus:border-rose-500 focus:ring-rose-500/20' : ''}`}
                />
                {getFieldError('password') && (
                  <p className="text-xs text-rose-600 mt-1 font-medium">{getFieldError('password')}</p>
                )}
              </div>

              <div>
                <label className={labelCls}>
                  Confirm Password <span className="text-rose-500">*</span>
                </label>
                <input
                  type="password"
                  name="confirmPassword"
                  autoComplete="new-password"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  placeholder="Re-enter password"
                  className={`${inputCls} ${getFieldError('confirmPassword') ? 'border-rose-400 bg-rose-50/20 focus:border-rose-500 focus:ring-rose-500/20' : ''}`}
                />
                {getFieldError('confirmPassword') && (
                  <p className="text-xs text-rose-600 mt-1 font-medium">{getFieldError('confirmPassword')}</p>
                )}
              </div>
            </div>
          </div>

          {/* ── MODAL FOOTER BUTTONS ── */}
          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 hover:text-teal-700 font-semibold text-xs transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              <Home className="w-3.5 h-3.5 text-teal-600" />
              <span>Back to Home</span>
            </button>

            <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
              <button
                type="button"
                onClick={handleClose}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm transition-colors cursor-pointer text-center"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isLoading || usernameTaken || isCheckingUsername || patientExists || isCheckingPatient}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-bold text-sm transition-all shadow-sm hover:shadow active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <>
                    <span className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                    <span>Registering Patient...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Register Patient</span>
                  </>
                )}
              </button>
            </div>
          </div>

        </form>
      </div>
    </div>
  );
};

export default PatientRegister;