import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useDoctorStore } from '../stores/useDoctorStore';
import {
  Calendar,
  Clock,
  Award,
  Phone,
  Mail,
  ShieldCheck,
  Plus,
  Trash2,
  Save,
  Edit3,
  AlertCircle,
  RefreshCw,
  Building,
  CheckCircle2,
  DollarSign,
  User,
  Upload,
  Loader2,
  X,
} from 'lucide-react';
import {
  convertTo24Hour,
  KNOWN_DEPARTMENTS,
  DEPARTMENT_ID_TO_NAME,
  resolveDepartmentId,
} from '../../../services/doctorProfileService.js';
import {
  resolveDoctorPhotoUrl,
  validateDoctorPhotoFile,
  verifyDoctorPhotoSignature,
} from '../services/doctorService.js';
import { fetchLandingDoctors } from '../../../services/specialityDoctorService.js';

const parseQualifications = (input) => {
  const fallback = [
    { code: 'MD', detail: 'Internal Medicine' },
    { code: 'FACC', detail: '' },
  ];
  if (!input) return fallback;

  let items = [];
  if (Array.isArray(input)) {
    items = input;
  } else if (typeof input === 'string') {
    items = input.split(/,\s*(?![^()]*\))/).map((s) => s.trim()).filter(Boolean);
  }

  if (items.length === 0) return fallback;

  return items.map((item) => {
    const match = item.match(/^([^(]+)(?:\(([^)]+)\))?$/);
    if (match) {
      const code = match[1].trim();
      let detail = match[2] ? match[2].trim() : '';
      if (!detail && code.toUpperCase() === 'MD') {
        detail = 'Internal Medicine';
      }
      return { code, detail };
    }
    const clean = item.trim();
    return { code: clean, detail: clean.toUpperCase() === 'MD' ? 'Internal Medicine' : '' };
  });
};

export const ProfilePage = () => {
  const {
    activeDoctor,
    fetchProfile,
    loadingProfile,
    profileError,
    updateDoctorProfile,
    uploadDoctorAvatar,
    availability,
    addPlannedLeave,
    removePlannedLeave,
    addToast,
  } = useDoctorStore();

  const avatarInputRef = useRef(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [generalError, setGeneralError] = useState(null);
  const [warningMsg, setWarningMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [isErrorDismissed, setIsErrorDismissed] = useState(false);
  const [compressedImage, setCompressedImage] = useState(null);
  const [isImageRemoved, setIsImageRemoved] = useState(false);

  const replaceCompressedImage = useCallback((nextResult) => {
    setCompressedImage((prev) => {
      if (prev?.previewUrl && prev.previewUrl !== nextResult?.previewUrl) {
        URL.revokeObjectURL(prev.previewUrl);
      }
      return nextResult || null;
    });
    if (nextResult) {
      setIsImageRemoved(false);
    }
  }, []);

  useEffect(() => {
    return () => {
      setCompressedImage((prev) => {
        if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
        return null;
      });
    };
  }, []);

  const [departmentsList, setDepartmentsList] = useState(KNOWN_DEPARTMENTS);

  const buildProfileFormData = (doc) => {
    if (!doc) {
      return {
        name: '',
        avatar: '',
        firstName: '',
        lastName: '',
        gender: 'Male',
        departmentId: 7,
        specialization: 'General Medicine',
        yearsOfExperience: 10,
        qualificationDegree: 'MD (Internal Medicine), FACC',
        phone: '',
        email: '',
        consultationFee: 700,
        availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
        opdStartTime: '09:00',
        opdEndTime: '14:00',
        opdCabin: 'OPD Suite 201',
        dutyStatus: 'On Duty',
        registrationNumber: '',
      };
    }
    const rawDeptId = doc.departmentId ?? doc.DepartmentId ?? doc.departmentID ?? null;
    const spec = doc.specialization || doc.specialty || doc.department || 'General Medicine';
    const resolvedDeptId =
      rawDeptId !== null && rawDeptId !== undefined && !isNaN(Number(rawDeptId))
        ? Number(rawDeptId)
        : resolveDepartmentId(spec, 7);
    const fee = Number(doc.consultationFee ?? doc.ConsultationFee ?? 700);

    return {
      name: doc.name || '',
      avatar: resolveDoctorPhotoUrl(doc, '/assets/doctor-profile.png'),
      firstName: doc.firstName || (doc.name ? doc.name.replace(/^Dr\.?\s*/i, '').split(' ')[0] : ''),
      lastName: doc.lastName || (doc.name ? doc.name.replace(/^Dr\.?\s*/i, '').split(' ').slice(1).join(' ') : ''),
      gender: doc.gender || 'Male',
      departmentId: resolvedDeptId,
      specialization: spec,
      yearsOfExperience: Number(doc.yearsOfExperience ?? doc.experienceYears ?? 10),
      qualificationDegree: doc.qualificationDegree || doc.qualification || 'MD (Internal Medicine), FACC',
      phone: String(doc.phone || '').replace(/^\+91\s*/, ''),
      email: doc.email || '',
      consultationFee: fee === 1000 ? 700 : (!isNaN(fee) && fee >= 0 ? fee : 700),
      availableDays: Array.isArray(doc.availableDays) && doc.availableDays.length > 0
        ? doc.availableDays.filter((d) => !['Sun', 'Sunday'].includes(d))
        : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      opdStartTime: doc.opdStartTime || '09:00',
      opdEndTime: doc.opdEndTime || '14:00',
      opdCabin: doc.opdCabin || doc.roomNumber || 'OPD Suite 201',
      dutyStatus: doc.dutyStatus || doc.status || 'On Duty',
      registrationNumber: doc.registrationNumber || '',
    };
  };

  const [profileData, setProfileData] = useState(() => buildProfileFormData(activeDoctor));

  // Fetch departments dynamically to augment KNOWN_DEPARTMENTS
  useEffect(() => {
    fetchLandingDoctors()
      .then((docs) => {
        if (Array.isArray(docs) && docs.length > 0) {
          const map = new Map();
          KNOWN_DEPARTMENTS.forEach((d) => map.set(Number(d.id), d.name));
          docs.forEach((doc) => {
            const id = Number(doc.DepartmentId || doc.departmentId);
            const name = doc.DepartmentName || doc.departmentName;
            if (id && name) map.set(id, name);
          });
          const merged = Array.from(map.entries())
            .map(([id, name]) => ({ id, name }))
            .sort((a, b) => a.id - b.id);
          setDepartmentsList(merged);
        }
      })
      .catch(() => { });
  }, []);

  // Sync profileData with activeDoctor from store
  useEffect(() => {
    if (activeDoctor) {
      setProfileData(buildProfileFormData(activeDoctor));
    }
  }, [activeDoctor]);

  // Load live doctor profile from GET /doctor-profile on mount
  useEffect(() => {
    if (fetchProfile) {
      fetchProfile().catch(() => { });
    }
  }, [fetchProfile]);

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || isUploadingAvatar) return;

    const check = validateDoctorPhotoFile(file, { checkSize: false });
    if (!check.valid) {
      addToast(check.error, 'error');
      return;
    }

    const sigCheck = await verifyDoctorPhotoSignature(file);
    if (!sigCheck.valid) {
      addToast(sigCheck.error, 'error');
      return;
    }

    const previousAvatar = profileData.avatar;
    const previewUrl = typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(file) : '';
    if (previewUrl) {
      setProfileData((prev) => ({ ...prev, avatar: previewUrl }));
    }

    setIsUploadingAvatar(true);
    try {
      const res = await uploadDoctorAvatar(file);
      if (res?.resolvedUrl) {
        setProfileData((prev) => ({ ...prev, avatar: res.resolvedUrl }));
      } else if (previewUrl) {
        setProfileData((prev) => ({ ...prev, avatar: previousAvatar }));
      }
    } catch {
      if (previewUrl) {
        setProfileData((prev) => ({ ...prev, avatar: previousAvatar }));
      }
      // Error toast is already handled by uploadDoctorAvatar
    } finally {
      if (previewUrl && typeof URL !== 'undefined' && URL.revokeObjectURL) {
        URL.revokeObjectURL(previewUrl);
      }
      setIsUploadingAvatar(false);
    }
  };

  // Leave Form state
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);
  const [leaveStart, setLeaveStart] = useState('2026-10-12');
  const [leaveEnd, setLeaveEnd] = useState('2026-10-16');
  const [leaveReason, setLeaveReason] = useState('Medical Conference');
  const [coveringDoctor, setCoveringDoctor] = useState('Dr. Maya Rao (Neurology/CCU)');

  const daysOfWeek = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const toggleDay = (day) => {
    const current = profileData.availableDays || [];
    if (current.includes(day)) {
      if (current.length > 1) {
        setProfileData({ ...profileData, availableDays: current.filter((d) => d !== day) });
      }
    } else {
      setProfileData({ ...profileData, availableDays: [...current, day] });
    }
  };

  const validateForm = () => {
    const errs = {};
    if (!profileData.firstName?.trim()) errs.firstName = 'First name is required (max 50 characters).';
    if (!profileData.gender) errs.gender = 'Gender is required (Male, Female, or Other).';
    if (!profileData.specialization?.trim()) errs.specialization = 'Specialization is required (max 100 characters).';
    if (profileData.yearsOfExperience === '' || profileData.yearsOfExperience === null || profileData.yearsOfExperience === undefined) {
      errs.yearsOfExperience = 'Years of experience is required.';
    } else {
      const exp = Number(profileData.yearsOfExperience);
      if (isNaN(exp) || exp < 0 || exp > 70) {
        errs.yearsOfExperience = 'Years of experience must be a whole number between 0 and 70.';
      }
    }
    if (!profileData.qualificationDegree?.trim()) errs.qualificationDegree = 'Qualification / Degree is required (max 255 characters).';
    if (!profileData.phone?.trim()) {
      errs.phone = 'Phone number is required.';
    } else {
      const clean = profileData.phone.replace(/[^0-9]/g, '');
      if (clean.length < 10) errs.phone = 'Enter a valid phone number (at least 10 digits).';
    }
    if (!profileData.email?.trim()) {
      errs.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profileData.email.trim())) {
      errs.email = 'Enter a valid email address.';
    }
    if (profileData.consultationFee === '' || profileData.consultationFee === null || profileData.consultationFee === undefined) {
      errs.consultationFee = 'Consultation fee is required.';
    } else {
      const fee = Number(profileData.consultationFee);
      if (isNaN(fee) || fee < 0) {
        errs.consultationFee = 'Consultation fee must be a number ≥ 0.';
      }
    }

    if (profileData.opdStartTime && profileData.opdEndTime) {
      if (profileData.opdEndTime <= profileData.opdStartTime) {
        errs.opdEndTime = 'OPD End Time must be strictly after OPD Start Time.';
      }
    }

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setGeneralError(null);
    setWarningMsg(null);
    setSuccessMsg(null);

    if (!validateForm()) {
      return;
    }

    const initialForm = buildProfileFormData(activeDoctor);
    const hasProfileTextChanges =
      String(profileData.firstName || '').trim() !== String(initialForm.firstName || '').trim() ||
      String(profileData.lastName || '').trim() !== String(initialForm.lastName || '').trim() ||
      String(profileData.gender || '') !== String(initialForm.gender || '') ||
      Number(profileData.departmentId || 0) !== Number(initialForm.departmentId || 0) ||
      String(profileData.specialization || '').trim() !== String(initialForm.specialization || '').trim() ||
      Number(profileData.yearsOfExperience ?? 0) !== Number(initialForm.yearsOfExperience ?? 0) ||
      String(profileData.qualificationDegree || '').trim() !== String(initialForm.qualificationDegree || '').trim() ||
      String(profileData.phone || '').replace(/[^0-9]/g, '').slice(-10) !== String(initialForm.phone || '').replace(/[^0-9]/g, '').slice(-10) ||
      String(profileData.email || '').trim().toLowerCase() !== String(initialForm.email || '').trim().toLowerCase() ||
      Number(profileData.consultationFee ?? 0) !== Number(initialForm.consultationFee ?? 0) ||
      JSON.stringify(profileData.availableDays || []) !== JSON.stringify(initialForm.availableDays || []) ||
      (convertTo24Hour(profileData.opdStartTime) || '09:00') !== (convertTo24Hour(initialForm.opdStartTime) || '09:00') ||
      (convertTo24Hour(profileData.opdEndTime) || '14:00') !== (convertTo24Hour(initialForm.opdEndTime) || '14:00') ||
      String(profileData.opdCabin || '').trim() !== String(initialForm.opdCabin || '').trim() ||
      String(profileData.dutyStatus || 'On Duty') !== String(initialForm.dutyStatus || 'On Duty') ||
      String(profileData.registrationNumber || '').trim() !== String(initialForm.registrationNumber || '').trim();

    setIsSubmitting(true);
    try {
      const rawDeptId = profileData.departmentId;
      const resolvedDeptId =
        rawDeptId !== null && rawDeptId !== undefined && !isNaN(Number(rawDeptId))
          ? Number(rawDeptId)
          : resolveDepartmentId(profileData.specialization, 7);

      const payload = {
        firstName: profileData.firstName.trim(),
        lastName: profileData.lastName ? profileData.lastName.trim() : null,
        gender: profileData.gender,
        departmentId: Number(resolvedDeptId) || 7,
        specialization: profileData.specialization.trim(),
        yearsOfExperience: Math.floor(Number(profileData.yearsOfExperience)),
        qualificationDegree: profileData.qualificationDegree.trim(),
        phone: profileData.phone.replace(/[^0-9]/g, '').slice(-10),
        email: profileData.email.trim().toLowerCase(),
        consultationFee: Number(Number(profileData.consultationFee).toFixed(2)),
        availableDays: (profileData.availableDays || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']).filter((d) => !['Sun', 'Sunday'].includes(d)),
        opdStartTime: convertTo24Hour(profileData.opdStartTime) || '09:00',
        opdEndTime: convertTo24Hour(profileData.opdEndTime) || '14:00',
        opdCabin: (profileData.opdCabin || 'OPD Suite 201').trim(),
        dutyStatus: profileData.dutyStatus || 'On Duty',
        registrationNumber: profileData.registrationNumber ? profileData.registrationNumber.trim() : null,
      };

      const hasNewPhoto = compressedImage?.file instanceof Blob;

      // Upload ONLY the photo if doctor only updated their profile picture
      if (hasNewPhoto && !hasProfileTextChanges && uploadDoctorAvatar) {
        await uploadDoctorAvatar(compressedImage.file);
        replaceCompressedImage(null);
        setIsImageRemoved(false);
        setSuccessMsg('Doctor profile picture updated successfully.');
        setIsEditingProfile(false);
        setFieldErrors({});
        return;
      }

      if (updateDoctorProfile) {
        const updateRes = await updateDoctorProfile(payload, {
          profilePictureFile: hasNewPhoto ? compressedImage.file : null,
        });
        replaceCompressedImage(null);
        setIsImageRemoved(false);
        if (updateRes?.photoUploadError) {
          setWarningMsg(
            `Doctor profile details were saved, but your profile picture could not be uploaded: ${updateRes.photoUploadError.message}`
          );
        } else {
          setSuccessMsg(
            hasNewPhoto
              ? 'Doctor profile and profile picture updated successfully.'
              : 'Doctor profile updated successfully.'
          );
        }
      }
      setIsEditingProfile(false);
      setFieldErrors({});
    } catch (err) {
      console.error('Doctor profile update error:', err);
      if (err.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
        setFieldErrors(err.fieldErrors);
      }
      setGeneralError(err.message || 'Failed to update doctor profile.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLeaveSubmit = (e) => {
    e.preventDefault();
    if (!leaveStart || !leaveEnd) {
      addToast('Please select both leave start and end dates.', 'error');
      return;
    }
    if (new Date(leaveEnd) < new Date(leaveStart)) {
      addToast('Leave end date cannot be earlier than start date.', 'error');
      return;
    }
    if (!leaveReason.trim()) {
      addToast('Please provide a reason for planned leave.', 'error');
      return;
    }
    addPlannedLeave({
      startDate: leaveStart,
      endDate: leaveEnd,
      reason: leaveReason.trim(),
      coveringDoctor: coveringDoctor.trim(),
    });
    setIsLeaveModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Title & Status Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">
            Doctor Profile
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            CareSphere HIMS verified physician credentials, council registrations, and consultation roster
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fetchProfile && fetchProfile()}
            disabled={loadingProfile}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
            title="Reload live profile from GET /doctor-profile"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingProfile ? 'animate-spin text-teal-600' : 'text-slate-500'}`} />
            <span>Sync Profile</span>
          </button>
        </div>
      </div>

      {/* Backend API Error Notice */}
      {profileError && !isErrorDismissed && (
        <div className="p-4 rounded-2xl border border-rose-200 bg-rose-50 text-rose-900 text-xs flex items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{profileError.message || 'Unable to sync doctor profile from backend.'}</span>
          </div>
          <button
            onClick={() => fetchProfile && fetchProfile()}
            className="px-3 py-1 text-xs font-bold text-rose-800 bg-rose-100 hover:bg-rose-200 rounded-lg border border-rose-300 transition-colors cursor-pointer shrink-0"
          >
            Retry
          </button>
          <button
            type="button"
            onClick={() => setIsErrorDismissed(true)}
            className="p-1 text-rose-600 hover:text-rose-900 transition-colors cursor-pointer"
            title="Dismiss error"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* General Error Banner */}
      {generalError && (
        <div className="p-4 rounded-2xl border border-rose-200 bg-rose-50 text-rose-900 text-xs flex items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{generalError}</span>
          </div>
          <button
            onClick={() => setGeneralError(null)}
            className="text-xs font-bold text-rose-700 hover:text-rose-900"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Partial Warning Notification */}
      {warningMsg && (
        <div role="alert" className="p-4 rounded-2xl border border-amber-200 bg-amber-50 text-amber-900 text-xs flex items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{warningMsg}</span>
          </div>
          <button
            onClick={() => setWarningMsg(null)}
            className="text-xs font-bold text-amber-800 hover:text-amber-950"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Success Notification */}
      {successMsg && (
        <div className="p-4 rounded-2xl border border-teal-200 bg-teal-50 text-teal-900 text-xs flex items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button
            onClick={() => setSuccessMsg(null)}
            className="text-xs font-bold text-teal-700 hover:text-teal-900"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Master Spotlight Doctor Dossier */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="w-full bg-gradient-to-br from-teal-50/40 via-white to-emerald-50/20 border border-slate-200/90 rounded-3xl p-5 sm:p-7 lg:p-8 shadow-[0_20px_45px_-15px_rgba(13,148,136,0.12),0_2px_6px_rgba(0,0,0,0.03)] relative overflow-hidden group"
      >
        <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full blur-3xl pointer-events-none opacity-25 bg-teal-400" />
        <div className="absolute -bottom-24 -left-24 w-80 h-80 rounded-full blur-3xl pointer-events-none opacity-15 bg-emerald-300" />
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-teal-600 via-emerald-500 to-teal-500" />

        <input
          ref={avatarInputRef}
          type="file"
          accept="image/jpeg,image/jpg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          onChange={handleAvatarUpload}
          className="hidden"
        />

        {isEditingProfile ? (
          /* ========================================================================= */
          /* EDIT MODE FORM: ALL 15 CARESPHERE DOCTOR API FIELDS                       */
          /* ========================================================================= */
          <form onSubmit={handleProfileSave} noValidate className="space-y-6 relative z-10 text-xs">
            {/* Header: Edit Mode Title + Action Buttons */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-200/80">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-xs">
                  <Edit3 className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                    Edit Doctor Profile &amp; Clinical Credentials
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    PUT /doctor-profile · Updates saved directly to CareSphere HIMS database
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setProfileData(buildProfileFormData(activeDoctor));
                    replaceCompressedImage(null);
                    setIsImageRemoved(false);
                    setIsEditingProfile(false);
                    setFieldErrors({});
                    setGeneralError(null);
                  }}
                  disabled={isSubmitting}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded-xl shadow-xs inline-flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? 'Saving Profile...' : 'Save Profile'}</span>
                </button>
              </div>
            </div>

            {/* Profile Photo Upload / Replace inside Edit Mode */}
            <div className="flex flex-wrap items-center gap-3.5 p-3.5 bg-white/80 rounded-2xl border border-slate-200/80 shadow-2xs">
              <img
                src={profileData.avatar || '/assets/doctor-profile.png'}
                alt={profileData.name || 'Doctor'}
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = '/assets/doctor-profile.png';
                }}
                className="w-14 h-14 rounded-xl object-cover object-top border border-slate-200 shrink-0"
              />
              <div className="flex-1 min-w-[180px]">
                <div className="text-xs font-bold text-slate-900">Profile Picture</div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  JPG, JPEG, PNG, or WEBP · Max 5 MB
                </p>
              </div>
              <button
                type="button"
                disabled={isUploadingAvatar}
                onClick={() => avatarInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer"
              >
                {isUploadingAvatar ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Uploading...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5" />
                    <span>Replace Photo</span>
                  </>
                )}
              </button>
            </div>

            {/* Inputs Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* 1. First Name */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  First Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={50}
                  placeholder="e.g. Radhakrishnan"
                  value={profileData.firstName}
                  onChange={(e) => {
                    setProfileData({ ...profileData, firstName: e.target.value });
                    if (fieldErrors.firstName) setFieldErrors({ ...fieldErrors, firstName: null });
                  }}
                  className={`w-full px-3.5 py-2 border rounded-xl text-xs bg-white font-medium focus:ring-2 focus:ring-teal-500/20 focus:outline-none ${fieldErrors.firstName ? 'border-rose-400 bg-rose-50/20 text-rose-900' : 'border-slate-300 focus:border-teal-600'
                    }`}
                />
                {fieldErrors.firstName && (
                  <p className="text-[11px] text-rose-500 mt-1 font-medium">{fieldErrors.firstName}</p>
                )}
              </div>

              {/* 2. Last Name */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Last Name <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <input
                  type="text"
                  maxLength={50}
                  placeholder="e.g. K"
                  value={profileData.lastName || ''}
                  onChange={(e) => setProfileData({ ...profileData, lastName: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs bg-white font-medium focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 focus:outline-none"
                />
              </div>

              {/* 3. Gender */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Gender <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={profileData.gender || 'Male'}
                  onChange={(e) => {
                    setProfileData({ ...profileData, gender: e.target.value });
                    if (fieldErrors.gender) setFieldErrors({ ...fieldErrors, gender: null });
                  }}
                  className={`w-full px-3.5 py-2 border rounded-xl text-xs bg-white font-medium focus:ring-2 focus:ring-teal-500/20 focus:outline-none ${fieldErrors.gender ? 'border-rose-400 bg-rose-50/20 text-rose-900' : 'border-slate-300 focus:border-teal-600'
                    }`}
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
                {fieldErrors.gender && (
                  <p className="text-[11px] text-rose-500 mt-1 font-medium">{fieldErrors.gender}</p>
                )}
              </div>

              {/* 4. Specialization */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Specialization <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={profileData.departmentId || ''}
                  onChange={(e) => {
                    const chosenId = Number(e.target.value);
                    const chosenDept = departmentsList.find((d) => Number(d.id) === chosenId);
                    setProfileData({
                      ...profileData,
                      departmentId: chosenId,
                      specialization: chosenDept?.name || profileData.specialization,
                    });
                    if (fieldErrors.specialization || fieldErrors.departmentId || fieldErrors.departmentID) {
                      setFieldErrors({ ...fieldErrors, specialization: null, departmentId: null, departmentID: null });
                    }
                  }}
                  className={`w-full px-3.5 py-2 border rounded-xl text-xs bg-white font-medium focus:ring-2 focus:ring-teal-500/20 focus:outline-none cursor-pointer ${fieldErrors.specialization || fieldErrors.departmentId || fieldErrors.departmentID ? 'border-rose-400 bg-rose-50/20 text-rose-900' : 'border-slate-300 focus:border-teal-600'
                    }`}
                >
                  {departmentsList.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name}
                    </option>
                  ))}
                  {profileData.specialization && !departmentsList.some((d) => d.name.toLowerCase() === profileData.specialization.toLowerCase()) && (
                    <option value={profileData.departmentId || resolveDepartmentId(profileData.specialization, 7)}>
                      {profileData.specialization}
                    </option>
                  )}
                </select>
                {(fieldErrors.specialization || fieldErrors.departmentId || fieldErrors.departmentID) && (
                  <p className="text-[11px] text-rose-500 mt-1 font-medium">{fieldErrors.specialization || fieldErrors.departmentId || fieldErrors.departmentID}</p>
                )}
              </div>

              {/* 5. Years of Experience */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Years of Experience (0-70) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  max={70}
                  value={profileData?.yearsOfExperience}
                  onChange={(e) => {
                    setProfileData({ ...profileData, yearsOfExperience: e.target.value });
                    if (fieldErrors.yearsOfExperience) setFieldErrors({ ...fieldErrors, yearsOfExperience: null });
                  }}
                  className={`w-full px-3.5 py-2 border rounded-xl text-xs bg-white font-mono font-medium focus:ring-2 focus:ring-teal-500/20 focus:outline-none ${fieldErrors.yearsOfExperience ? 'border-rose-400 bg-rose-50/20 text-rose-900' : 'border-slate-300 focus:border-teal-600'
                    }`}
                />
                {fieldErrors.yearsOfExperience && (
                  <p className="text-[11px] text-rose-500 mt-1 font-medium">{fieldErrors.yearsOfExperience}</p>
                )}
              </div>

              {/* 6. Qualification Degree */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Qualification / Degree <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={255}
                  placeholder="e.g. MD (Internal Medicine), FACC"
                  value={profileData.qualificationDegree}
                  onChange={(e) => {
                    setProfileData({ ...profileData, qualificationDegree: e.target.value });
                    if (fieldErrors.qualificationDegree) setFieldErrors({ ...fieldErrors, qualificationDegree: null });
                  }}
                  className={`w-full px-3.5 py-2 border rounded-xl text-xs bg-white font-medium focus:ring-2 focus:ring-teal-500/20 focus:outline-none ${fieldErrors.qualificationDegree ? 'border-rose-400 bg-rose-50/20 text-rose-900' : 'border-slate-300 focus:border-teal-600'
                    }`}
                />
                {fieldErrors.qualificationDegree && (
                  <p className="text-[11px] text-rose-500 mt-1 font-medium">{fieldErrors.qualificationDegree}</p>
                )}
              </div>

              {/* 7. Direct Phone */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Direct Phone (+91) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  maxLength={20}
                  placeholder="e.g. 9876543210"
                  value={profileData.phone}
                  onChange={(e) => {
                    setProfileData({ ...profileData, phone: e.target.value });
                    if (fieldErrors.phone) setFieldErrors({ ...fieldErrors, phone: null });
                  }}
                  className={`w-full px-3.5 py-2 border rounded-xl text-xs bg-white font-mono font-medium focus:ring-2 focus:ring-teal-500/20 focus:outline-none ${fieldErrors.phone ? 'border-rose-400 bg-rose-50/20 text-rose-900' : 'border-slate-300 focus:border-teal-600'
                    }`}
                />
                {fieldErrors.phone && (
                  <p className="text-[11px] text-rose-500 mt-1 font-medium">{fieldErrors.phone}</p>
                )}
              </div>

              {/* 8. Official Email */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Official Email <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  maxLength={150}
                  placeholder="e.g. radha.k@lunarhospitals.in"
                  value={profileData.email}
                  onChange={(e) => {
                    setProfileData({ ...profileData, email: e.target.value });
                    if (fieldErrors.email) setFieldErrors({ ...fieldErrors, email: null });
                  }}
                  className={`w-full px-3.5 py-2 border rounded-xl text-xs bg-white font-medium focus:ring-2 focus:ring-teal-500/20 focus:outline-none ${fieldErrors.email ? 'border-rose-400 bg-rose-50/20 text-rose-900' : 'border-slate-300 focus:border-teal-600'
                    }`}
                />
                {fieldErrors.email && (
                  <p className="text-[11px] text-rose-500 mt-1 font-medium">{fieldErrors.email}</p>
                )}
              </div>

              {/* 9. Consultation Fee */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Consultation Fee (₹ INR) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">₹</span>
                  <input
                    type="number"
                    required
                    min={0}
                    step="50"
                    placeholder="1000"
                    value={profileData.consultationFee}
                    onChange={(e) => {
                      setProfileData({ ...profileData, consultationFee: e.target.value });
                      if (fieldErrors.consultationFee) setFieldErrors({ ...fieldErrors, consultationFee: null });
                    }}
                    className={`w-full pl-8 pr-3.5 py-2 border rounded-xl text-xs bg-white font-mono font-medium focus:ring-2 focus:ring-teal-500/20 focus:outline-none ${fieldErrors.consultationFee ? 'border-rose-400 bg-rose-50/20 text-rose-900' : 'border-slate-300 focus:border-teal-600'
                      }`}
                  />
                </div>
                {fieldErrors.consultationFee && (
                  <p className="text-[11px] text-rose-500 mt-1 font-medium">{fieldErrors.consultationFee}</p>
                )}
              </div>

              {/* 10. Duty Status */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Duty Status
                </label>
                <select
                  value={profileData.dutyStatus || 'On Duty'}
                  onChange={(e) => setProfileData({ ...profileData, dutyStatus: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs bg-white font-medium focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 focus:outline-none"
                >
                  <option value="On Duty">On Duty</option>
                  <option value="Available">Available</option>
                  <option value="In Surgery">In Surgery</option>
                  <option value="On Leave">On Leave</option>
                </select>
              </div>

              {/* 11 & 12. OPD Start & End Times */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    OPD Start Time (HH:mm)
                  </label>
                  <input
                    type="time"
                    value={profileData.opdStartTime || '09:00'}
                    onChange={(e) => setProfileData({ ...profileData, opdStartTime: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs bg-white font-mono focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    OPD End Time (HH:mm)
                  </label>
                  <input
                    type="time"
                    value={profileData.opdEndTime || '14:00'}
                    onChange={(e) => {
                      setProfileData({ ...profileData, opdEndTime: e.target.value });
                      if (fieldErrors.opdEndTime) setFieldErrors({ ...fieldErrors, opdEndTime: null });
                    }}
                    className={`w-full px-3 py-2 border rounded-xl text-xs bg-white font-mono focus:ring-2 focus:ring-teal-500/20 focus:outline-none ${fieldErrors.opdEndTime ? 'border-rose-400 bg-rose-50/20' : 'border-slate-300 focus:border-teal-600'
                      }`}
                  />
                  {fieldErrors.opdEndTime && (
                    <p className="text-[10px] text-rose-500 mt-1 font-medium">{fieldErrors.opdEndTime}</p>
                  )}
                </div>
              </div>

              {/* 13. OPD Cabin */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  OPD Cabin / Consultation Room
                </label>
                <input
                  type="text"
                  maxLength={50}
                  placeholder="e.g. OPD Suite 201"
                  value={profileData.opdCabin || ''}
                  onChange={(e) => setProfileData({ ...profileData, opdCabin: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs bg-white font-medium focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 focus:outline-none"
                />
              </div>

              {/* 14. Registration Number */}
              <div className="md:col-span-2">
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Medical Registration Number (NMC / State Council)
                </label>
                <input
                  type="text"
                  maxLength={50}
                  placeholder="e.g. KMC/84210/2014"
                  value={profileData.registrationNumber || ''}
                  onChange={(e) => setProfileData({ ...profileData, registrationNumber: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs bg-white font-mono font-medium focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600 focus:outline-none"
                />
              </div>

              {/* 15. Available Days Selector */}
              <div className="md:col-span-2">
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Available Days (OPD Consultations)
                </label>
                <div className="flex flex-wrap gap-2">
                  {daysOfWeek.map((day) => {
                    const isSelected = profileData.availableDays?.includes(day);
                    return (
                      <button
                        type="button"
                        key={day}
                        onClick={() => toggleDay(day)}
                        className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-all cursor-pointer ${isSelected
                          ? 'bg-teal-600 text-white border-teal-600 shadow-2xs'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                          }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </form>
        ) : (
          /* ========================================================================= */
          /* VIEW MODE: LIVE DOCTOR PROFILE FROM GET /doctor-profile                   */
          /* ========================================================================= */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start relative z-10">
            {/* Physician Portrait Card */}
            <div className="lg:col-span-3 flex flex-col bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden self-start max-w-[240px] w-full mx-auto lg:mx-0">
              <div className="relative w-full h-56 sm:h-64 lg:h-60 overflow-hidden bg-slate-100 group">
                <img
                  src={profileData.avatar || '/assets/doctor-profile.png'}
                  alt={profileData.name || 'Doctor'}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = '/assets/doctor-profile.png';
                  }}
                  className="w-full h-full object-cover object-top group-hover:scale-103 transition-transform duration-500 ease-out"
                />
                <div className="absolute top-2.5 left-2.5">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold shadow-xs ${profileData.dutyStatus === 'On Duty'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                      : profileData.dutyStatus === 'On Leave'
                        ? 'bg-rose-50 text-rose-800 border border-rose-300'
                        : 'bg-amber-50 text-amber-800 border border-amber-300'
                      }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${profileData.dutyStatus === 'On Duty'
                        ? 'bg-emerald-600 animate-pulse'
                        : profileData.dutyStatus === 'On Leave'
                          ? 'bg-rose-600'
                          : 'bg-amber-600'
                        }`}
                    />
                    <span>{profileData.dutyStatus || 'On Duty'}</span>
                  </span>
                </div>
              </div>
              <div className="p-3 bg-slate-50 border-t border-slate-100 text-center">
                <div className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">Doctor Identity</div>
                {/* <div className="font-mono text-xs font-bold text-slate-800">
                  Doctor ID #{activeDoctor?.DoctorId || activeDoctor?.id || '—'}
                </div> */}
                {activeDoctor?.UserId && (
                  <div className="text-[10px] font-mono text-slate-500">
                    User Account #{activeDoctor.UserId}
                  </div>
                )}
                {activeDoctor?.username && (
                  <div className="text-[10.5px] font-mono text-teal-700 font-bold mt-0.5">
                    @{activeDoctor.username}
                  </div>
                )}
                <div className="mt-2.5 pt-2.5 border-t border-slate-200/70">
                  <button
                    type="button"
                    disabled={isUploadingAvatar}
                    onClick={() => avatarInputRef.current?.click()}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 disabled:cursor-not-allowed text-white text-[11px] font-bold shadow-2xs transition-colors cursor-pointer"
                  >
                    {isUploadingAvatar ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Uploading...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload Profile</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Comprehensive Live Clinical Dossier */}
            <div className="lg:col-span-9 space-y-3.5">
              {/* Header Badges & Action */}
              <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 pb-2.5 border-b border-slate-200/80">
                <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-900 border border-teal-200 text-[10px] font-bold uppercase tracking-wider shadow-2xs shrink-0">
                    <ShieldCheck className="w-3 h-3 text-teal-700" />
                    <span>{profileData.dutyStatus || 'On Duty'}</span>
                  </span>

                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-900 border border-emerald-200 text-[10px] font-bold uppercase tracking-wider shadow-2xs shrink-0">
                    <Award className="w-3 h-3 text-emerald-700" />
                    <span>{DEPARTMENT_ID_TO_NAME[profileData.departmentId] || profileData.specialization || 'Consultant Specialist'}</span>
                  </span>

                  {profileData.registrationNumber && (
                    <span className="font-mono text-[10px] bg-white px-2 py-0.5 rounded-md border border-slate-200 text-slate-600 shrink-0" title="State Medical Council / NMC Registration">
                      Govt Reg: {profileData.registrationNumber}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setIsEditingProfile(true)}
                  className="px-3.5 py-1.5 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold rounded-xl border border-slate-300 shadow-2xs hover:shadow-xs transition-all inline-flex items-center gap-1.5 cursor-pointer shrink-0 ml-auto"
                >
                  <Edit3 className="w-3.5 h-3.5 text-teal-700" />
                  <span>Edit Doctor Profile</span>
                </button>
              </div>

              {/* Doctor Name, Experience & Specialization */}
              <div className="space-y-1">
                <div className="flex flex-wrap items-baseline gap-2">
                  <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight font-sans">
                    {profileData.firstName ? `Dr. ${profileData.firstName} ${profileData.lastName || ''}`.trim() : (profileData.name || 'Dr. Medical Specialist')}
                  </h2>
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                    {profileData.yearsOfExperience} Years Experience
                  </span>
                  {profileData.gender && (
                    <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                      {profileData.gender}
                    </span>
                  )}
                </div>

                <p className="text-xs sm:text-sm font-bold text-teal-800 font-mono">
                  Senior Consultant — {profileData.specialization}
                </p>

                {/* Direct Action Contacts */}
                <div className="flex flex-wrap items-center gap-2 pt-1.5">
                  <a
                    href={`tel:${profileData.phone}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white hover:bg-teal-50 text-slate-700 hover:text-teal-900 border border-slate-200/90 hover:border-teal-300 text-xs font-semibold transition-all group shadow-2xs"
                    title="Direct Mobile Contact"
                  >
                    <Phone className="w-3.5 h-3.5 text-teal-600 group-hover:scale-110 transition-transform" />
                    <span className="font-mono">{profileData.phone || 'Not provided'}</span>
                  </a>

                  <a
                    href={`mailto:${profileData.email}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white hover:bg-teal-50 text-slate-700 hover:text-teal-900 border border-slate-200/90 hover:border-teal-300 text-xs font-semibold transition-all group shadow-2xs"
                    title="Official Physician Email"
                  >
                    <Mail className="w-3.5 h-3.5 text-teal-600 group-hover:scale-110 transition-transform" />
                    <span>{profileData.email || 'Not provided'}</span>
                  </a>
                </div>
              </div>

              {/* Qualifications & Degrees Strip */}
              <div className="space-y-1.5 pt-1">
                <div className="text-xs pb-0.5">
                  <span className="text-[10.5px] font-black uppercase tracking-wider text-slate-700">
                    Medical Qualifications &amp; Degrees
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {parseQualifications(profileData.qualificationDegree).map((q, idx) => (
                    <div
                      key={idx}
                      className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-emerald-300/90 rounded-2xl shadow-2xs hover:shadow-xs hover:border-emerald-400 transition-all"
                    >
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-700 text-white font-bold text-xs tracking-wide shrink-0">
                        {q.code}
                      </span>
                      {q.detail && (
                        <span className="px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-900 border border-emerald-200/80 font-semibold text-xs">
                          {q.detail}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* OPD Schedule, Cabin & Tariff Information Card */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="p-3 bg-white rounded-2xl border border-slate-200/90 shadow-2xs space-y-1">
                  <div className="flex items-center gap-1.5 text-teal-700">
                    <Clock className="w-4 h-4" />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">OPD Timings</span>
                  </div>
                  <div className="text-sm font-bold font-mono text-slate-900">
                    {profileData.opdStartTime || '09:00'} - {profileData.opdEndTime || '14:00'}
                  </div>
                </div>

                <div className="p-3 bg-white rounded-2xl border border-slate-200/90 shadow-2xs space-y-1">
                  <div className="flex items-center gap-1.5 text-teal-700">
                    <Building className="w-4 h-4" />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">OPD Cabin</span>
                  </div>
                  <div className="text-xs font-bold text-slate-900 truncate">
                    {profileData.opdCabin || 'OPD Suite 201'}
                  </div>
                </div>

                <div className="p-3 bg-white rounded-2xl border border-slate-200/90 shadow-2xs space-y-1">
                  <div className="flex items-center gap-1.5 text-teal-700">
                    <span className="font-bold text-base">₹</span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Consultation Fee</span>
                  </div>
                  <div className="text-sm font-bold font-mono text-teal-800">
                    ₹{profileData.consultationFee || 700}
                  </div>
                </div>
              </div>

              {/* Available Days Badges */}
              <div className="p-3 bg-white rounded-2xl border border-slate-200/90 shadow-2xs space-y-1.5">
                <div className="text-[10.5px] font-black uppercase tracking-wider text-slate-700">
                  OPD Available Days
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {profileData.availableDays && profileData.availableDays.filter((d) => !['Sun', 'Sunday'].includes(d)).length > 0 ? (
                    profileData.availableDays.filter((day) => !['Sun', 'Sunday'].includes(day)).map((day) => (
                      <span
                        key={day}
                        className="px-2.5 py-0.5 text-xs font-bold bg-teal-50 text-teal-900 border border-teal-200 rounded-lg"
                      >
                        {day}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-400 italic">No specific days configured</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </motion.div>

      {/* Planned Leaves & Emergency Cover (Inactive) */}
      <div className="w-full opacity-60 select-none">
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          aria-disabled="true"
          className="bg-white rounded-3xl p-6 sm:p-7 border border-gray-100 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col justify-between space-y-4 relative overflow-hidden"
        >
          <div className="relative z-10">
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0 shadow-2xs">
                  <Calendar className="w-5 h-5" />
                </div>
                <h3 className="text-base font-extrabold text-slate-500 tracking-tight leading-snug">
                  Planned Leaves &amp; Emergency Cover
                </h3>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200">
                Inactive
              </span>
            </div>

            <div className="mb-3">
              <button
                type="button"
                disabled
                aria-disabled="true"
                title="Planned Leaves & Emergency Cover is currently inactive"
                className="px-4 py-1.5 bg-slate-100 text-slate-400 text-xs font-bold rounded-full border border-slate-200 inline-flex items-center gap-1.5 cursor-not-allowed shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Planned Leave</span>
              </button>
            </div>

            <div className="border-t border-gray-100/80 pt-3">
              {(!availability?.plannedLeaves || availability.plannedLeaves.length === 0) ? (
                <div className="p-4 text-center text-xs text-gray-400 italic bg-slate-50/40 rounded-2xl border border-dashed border-slate-200">
                  No planned leaves scheduled.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {availability.plannedLeaves.map((leave) => (
                    <div
                      key={leave.id}
                      className="p-3.5 bg-slate-50/60 rounded-2xl border border-slate-200/80 flex items-center justify-between text-xs gap-3 shadow-2xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0" />
                          <p className="font-bold text-slate-600 truncate text-xs leading-snug">
                            {leave.reason}
                          </p>
                        </div>
                        <p className="text-[11px] text-slate-500 font-normal leading-relaxed pl-4">
                          Dates: <span className="font-semibold text-slate-600">{leave.startDate} to {leave.endDate}</span> • Covering Consultant:{' '}
                          <span className="font-bold text-slate-600">{leave.coveringDoctor}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled
                        aria-disabled="true"
                        className="p-2 text-slate-300 rounded-xl shrink-0 cursor-not-allowed ml-2"
                        title="Planned Leaves & Emergency Cover is currently inactive"
                      >
                        <Trash2 className="w-4 h-4 stroke-[1.5]" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </div>

      {/* Add Leave Modal */}
      {isLeaveModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setIsLeaveModalOpen(false)}
            className="fixed inset-0 bg-gray-900/40 backdrop-blur-xs"
          />
          <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 z-10 border border-gray-100">
            <h3 className="text-base font-extrabold text-gray-900 mb-1">
              Schedule Planned Leave / Conference
            </h3>
            <p className="text-xs text-gray-500 mb-4">
              Block OPD slots automatically and assign designated attending physician for emergency rounds.
            </p>

            <form onSubmit={handleLeaveSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-gray-600 uppercase mb-1">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={leaveStart}
                    onChange={(e) => setLeaveStart(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-600 uppercase mb-1">
                    End Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={leaveEnd}
                    onChange={(e) => setLeaveEnd(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-600 uppercase mb-1">
                  Reason / Event *
                </label>
                <input
                  type="text"
                  required
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  placeholder="e.g. Cardiology Conference, Annual Leave..."
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-600 uppercase mb-1">
                  Designated Covering Consultant *
                </label>
                <select
                  value={coveringDoctor}
                  onChange={(e) => setCoveringDoctor(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl font-medium"
                >
                  <option value="Dr. Maya Rao (Neurology/CCU)">Dr. Maya Rao (Neurology / CCU)</option>
                  <option value="Dr. Kabir Anand (Orthopaedics/Emergency)">Dr. Kabir Anand (Surgical Cover)</option>
                  <option value="Dr. Rohan Kapoor (Gastroenterology)">Dr. Rohan Kapoor (Internal Medicine)</option>
                </select>
              </div>

              <div className="flex gap-2 justify-end pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsLeaveModalOpen(false)}
                  className="px-4 py-2 text-gray-600 font-bold hover:bg-gray-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-700 hover:bg-amber-800 text-white font-bold rounded-xl shadow-xs"
                >
                  Confirm Leave Block
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfilePage;
