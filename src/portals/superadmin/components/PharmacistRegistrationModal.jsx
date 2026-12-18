import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { X, Pill, CheckCircle2, AlertCircle, Clock, Loader2 } from 'lucide-react';
import { useHMS } from '../context/HMSContext.jsx';
import { validateShiftTimes } from '../../../services/pharmacistService.js';
import { validateHumanName, createNameFieldHandlers, validateIndianMobile } from '../utils/doctorFormValidation.js';
import { resolvePharmacistFields, normalizePharmacistValues } from '../utils/pharmacistFormValidation.js';
import { useFormValidation } from '../hooks/useFormValidation.js';
import { PasswordInput } from './PasswordInput.jsx';
import { PhoneInput } from './PhoneInput.jsx';
import {
  PORTAL_PASSWORD_MIN_LENGTH,
  PORTAL_PASSWORD_MAX_LENGTH,
  PORTAL_PASSWORD_PLACEHOLDER,
  PORTAL_PASSWORD_CONFIRM_PLACEHOLDER,
  PORTAL_PASSWORD_HELPER_TEXT,
  validatePortalPasswordFields,
} from '../utils/portalPasswordValidation.js';
import { mapBackendErrorFields, PHARMACIST_FORM_FIELD_ALIASES } from '../utils/apiErrorParser.js';
import { MODAL_CANCEL_BTN_CLASS, MODAL_SUBMIT_BTN_CLASS } from '../utils/buttonStyles.js';

export const PharmacistRegistrationModal = ({ pharmacistToEdit: propPharmacistToEdit } = {}) => {
  const {
    isPharmacistModalOpen,
    setIsPharmacistModalOpen,
    registerPharmacist,
    updatePharmacist,
    pharmacistToEdit: contextPharmacistToEdit,
    setPharmacistToEdit: contextSetPharmacistToEdit,
  } = useHMS();

  const editingPharmacist = propPharmacistToEdit || contextPharmacistToEdit;

  // Form states
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [shiftStartTime, setShiftStartTime] = useState('09:00');
  const [shiftEndTime, setShiftEndTime] = useState('17:00');

  // Pharmacist portal login credentials (registration only)
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Snapshot of original normalized values for change detection in edit mode
  const [initialSnapshot, setInitialSnapshot] = useState(null);

  // Backend (server-side) field errors; client-side errors are derived live below
  const [serverErrors, setErrors] = useState({});
  const [nameInputErrors, setNameInputErrors] = useState({});
  const [generalError, setGeneralError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const initializedPharmacistKeyRef = useRef(null);

  const applyPharmacistToForm = useCallback((phm) => {
    if (!phm) return;
    const fields = resolvePharmacistFields(phm);
    const parsedStart = fields.shiftStartTime || '09:00';
    const parsedEnd = fields.shiftEndTime || '17:00';

    setFirstName(fields.firstName);
    setLastName(fields.lastName);
    setPhone(fields.phoneDigits);
    setEmail(fields.email);
    setShiftStartTime(parsedStart);
    setShiftEndTime(parsedEnd);
    setUsername(fields.username);
    setPassword('');
    setConfirmPassword('');
    setErrors({});
    setNameInputErrors({});
    setGeneralError(null);

    setInitialSnapshot(
      normalizePharmacistValues({
        firstName: fields.firstName,
        lastName: fields.lastName,
        phone: fields.phoneDigits,
        email: fields.email,
        shiftStartTime: parsedStart,
        shiftEndTime: parsedEnd,
      })
    );
  }, []);

  // Populate form when editing an existing pharmacist; reset when registering
  useEffect(() => {
    if (!isPharmacistModalOpen) {
      initializedPharmacistKeyRef.current = null;
      setInitialSnapshot(null);
      setErrors({});
      setNameInputErrors({});
      setGeneralError(null);
      return;
    }

    const currentKey = editingPharmacist
      ? (resolvePharmacistFields(editingPharmacist).pharmacistId ||
        editingPharmacist.Username ||
        editingPharmacist.username ||
        'editing')
      : 'new';

    // Prevent overwriting user's in-progress typing if modal is already open for this pharmacist
    if (initializedPharmacistKeyRef.current === currentKey) {
      return;
    }
    initializedPharmacistKeyRef.current = currentKey;

    if (editingPharmacist) {
      applyPharmacistToForm(editingPharmacist);
    } else {
      setInitialSnapshot(null);
      setFirstName('');
      setLastName('');
      setPhone('');
      setEmail('');
      setShiftStartTime('09:00');
      setShiftEndTime('17:00');
      setUsername('');
      setPassword('');
      setConfirmPassword('');
      setErrors({});
      setNameInputErrors({});
      setGeneralError(null);
    }
  }, [editingPharmacist, isPharmacistModalOpen, applyPharmacistToForm]);

  const currentNormalizedValues = useMemo(
    () =>
      normalizePharmacistValues({
        firstName,
        lastName,
        phone,
        email,
        shiftStartTime,
        shiftEndTime,
      }),
    [firstName, lastName, phone, email, shiftStartTime, shiftEndTime]
  );

  // Track if any editable field changed from the initial snapshot in edit mode
  const isChanged = useMemo(() => {
    if (!editingPharmacist || !initialSnapshot) return false;
    return Object.keys(initialSnapshot).some(
      (key) => currentNormalizedValues[key] !== initialSnapshot[key]
    );
  }, [editingPharmacist, initialSnapshot, currentNormalizedValues]);

  // Live client-side validation of the current values (order = visual order in the form)
  const cleanPhone = phone.replace(/\D/g, '').slice(-10);
  const clientErrors = {};
  const firstNameErr = validateHumanName(firstName, 'First name', { required: true, maxLength: 75 });
  if (firstNameErr) clientErrors.firstName = firstNameErr;

  const lastNameErr = validateHumanName(lastName, 'Last name', { required: false, maxLength: 75 });
  if (lastNameErr) clientErrors.lastName = lastNameErr;

  const phoneErr = validateIndianMobile(phone);
  if (phoneErr) clientErrors.phone = phoneErr;

  if (!editingPharmacist) {
    if (!email.trim()) clientErrors.email = 'Official email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) clientErrors.email = 'Enter a valid email address';
  } else if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    clientErrors.email = 'Enter a valid email address';
  }

  if (!shiftStartTime) clientErrors.shiftStartTime = 'Shift start time is required';
  if (!shiftEndTime) clientErrors.shiftEndTime = 'Shift end time is required';
  if (shiftStartTime && shiftEndTime) {
    const timeCheck = validateShiftTimes(shiftStartTime, shiftEndTime);
    if (!timeCheck.valid) clientErrors.shiftEndTime = timeCheck.error;
  }

  if (!editingPharmacist) {
    if (!username.trim()) clientErrors.username = 'Username is required';
    else if (username.trim().length < 3 || username.trim().length > 50) clientErrors.username = 'Username must be 3-50 characters';
    Object.assign(clientErrors, validatePortalPasswordFields(password, confirmPassword));
  }

  const isFormValid = Object.keys(clientErrors).length === 0 && !isSubmitting;
  const isSaveDisabled = isSubmitting || !isFormValid || (Boolean(editingPharmacist) && !isChanged);

  const {
    formRef,
    errors,
    markTouched,
    markDirty,
    attemptSubmit,
  } = useFormValidation({ isOpen: isPharmacistModalOpen, clientErrors, serverErrors });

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

  if (!isPharmacistModalOpen) return null;

  const editingFields = editingPharmacist ? resolvePharmacistFields(editingPharmacist) : null;

  const handleClose = () => {
    setIsPharmacistModalOpen(false);
    if (contextSetPharmacistToEdit) contextSetPharmacistToEdit(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors({});
    setGeneralError(null);

    if (editingPharmacist && !isChanged) return;
    if (!attemptSubmit() || !isFormValid) return;

    setIsSubmitting(true);
    try {
      if (editingPharmacist) {
        const result = await updatePharmacist(editingFields.pharmacistId, {
          userId: editingFields.userId,
          firstName: firstName.trim(),
          lastName: lastName.trim() || null,
          phone: cleanPhone,
          email: email.trim() || null,
          shiftStartTime: shiftStartTime.trim(),
          shiftEndTime: shiftEndTime.trim(),
        });

        if (result?.freshPharmacist) {
          applyPharmacistToForm(result.freshPharmacist);
        }

        handleClose();
      } else {
        await registerPharmacist({
          firstName: firstName.trim(),
          lastName: lastName.trim() || null,
          phone: cleanPhone,
          email: email.trim(),
          shiftStartTime: shiftStartTime.trim(),
          shiftEndTime: shiftEndTime.trim(),
          username: username.trim(),
          password,
        });

        handleClose();
      }
    } catch (err) {
      const mappedFields = err?.fieldErrors
        ? mapBackendErrorFields(err.fieldErrors, PHARMACIST_FORM_FIELD_ALIASES)
        : {};
      if (Object.keys(mappedFields).length > 0) {
        setErrors((prev) => ({ ...prev, ...mappedFields }));
      }
      const fieldDetails = Object.values(mappedFields).filter(Boolean).join('; ');
      setGeneralError(
        err?.message ||
          fieldDetails ||
          (editingPharmacist
            ? 'Failed to update pharmacist profile.'
            : 'Failed to complete pharmacist registration.')
      );
      formRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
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
              <Pill className="w-4 sm:w-5 h-4 sm:h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white leading-tight truncate">
                {editingPharmacist
                  ? 'Edit Pharmacist Profile · Lunar Hospitals'
                  : 'Pharmacist Registration · Lunar Hospitals'}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate">
                {editingPharmacist
                  ? `Editing Dispensary Pharmacist (${editingFields?.pharmacistCode || editingFields?.fullName})`
                  : 'Create Login Account & Clinical Pharmacist Profile'}
              </p>
            </div>
          </div>
          <button
            type="button"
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
          {generalError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">
                  {editingPharmacist ? 'Update Alert' : 'Registration Alert'}
                </p>
                <p className="text-[11px] mt-0.5 text-rose-700">{generalError}</p>
              </div>
            </div>
          )}

          {/* Section 1: Pharmacist Clinical Profile */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <span className="text-xs font-bold text-teal-800 uppercase tracking-wider flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-teal-600"></span>
                {editingPharmacist
                  ? 'Pharmacist Profile & Shift Information'
                  : 'Step 1: Clinical Profile Information'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  First Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="firstName"
                  required
                  maxLength={75}
                  placeholder="e.g. Asha"
                  value={firstName}
                  onKeyDown={firstNameHandlers.onKeyDown}
                  onPaste={firstNameHandlers.onPaste}
                  onChange={firstNameHandlers.onChange}
                  className={`w-full px-3 py-2 text-xs bg-slate-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
                    firstNameError ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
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
                  maxLength={75}
                  placeholder="e.g. Reddy"
                  value={lastName}
                  onKeyDown={lastNameHandlers.onKeyDown}
                  onPaste={lastNameHandlers.onPaste}
                  onChange={lastNameHandlers.onChange}
                  className={`w-full px-3 py-2 text-xs bg-slate-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
                    lastNameError ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
                  }`}
                />
                {lastNameError && <p className="text-[11px] text-rose-500 mt-1">{lastNameError}</p>}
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
                    if (serverErrors.phone) setErrors((prev) => ({ ...prev, phone: '' }));
                  }}
                  error={errors.phone}
                />
                {errors.phone && <p className="text-[11px] text-rose-500 mt-1">{errors.phone}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Official Email Address{' '}
                  {editingPharmacist ? (
                    <span className="text-slate-400 font-normal">(Optional)</span>
                  ) : (
                    <span className="text-rose-500">*</span>
                  )}
                </label>
                <input
                  type="email"
                  name="email"
                  required={!editingPharmacist}
                  maxLength={150}
                  placeholder="asha.reddy@lunarhospitals.in"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (serverErrors.email) setErrors((prev) => ({ ...prev, email: '' }));
                  }}
                  className={`w-full px-3 py-2 text-xs bg-slate-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
                    errors.email ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
                  }`}
                />
                {errors.email && <p className="text-[11px] text-rose-500 mt-1">{errors.email}</p>}
              </div>

              {/* 24-Hour Shift Timings */}
              <div className="sm:col-span-2 p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-teal-600" />
                  Assigned Shift Timings (HH:mm 24-Hour Format) <span className="text-rose-500">*</span>
                </span>
                <p className="text-[11px] text-slate-500">
                  Duty hours are saved in 24-hour time notation. Shift end time must be later than start time.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Shift Start (e.g. 09:00)
                    </label>
                    <input
                      type="time"
                      name="shiftStartTime"
                      required
                      value={shiftStartTime}
                      onChange={(e) => {
                        setShiftStartTime(e.target.value);
                        if (serverErrors.shiftEndTime) setErrors((prev) => ({ ...prev, shiftEndTime: '' }));
                        if (serverErrors.shiftStartTime) setErrors((prev) => ({ ...prev, shiftStartTime: '' }));
                      }}
                      className={`w-full px-3 py-2 text-xs font-mono bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
                        errors.shiftStartTime ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
                      }`}
                    />
                    {errors.shiftStartTime && (
                      <p className="text-[11px] text-rose-500 mt-1">{errors.shiftStartTime}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Shift End (e.g. 17:00)
                    </label>
                    <input
                      type="time"
                      name="shiftEndTime"
                      required
                      value={shiftEndTime}
                      onChange={(e) => {
                        setShiftEndTime(e.target.value);
                        if (serverErrors.shiftEndTime) setErrors((prev) => ({ ...prev, shiftEndTime: '' }));
                      }}
                      className={`w-full px-3 py-2 text-xs font-mono bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
                        errors.shiftEndTime ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
                      }`}
                    />
                    {errors.shiftEndTime && (
                      <p className="text-[11px] text-rose-500 mt-1">{errors.shiftEndTime}</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Pharmacist Portal Login Credentials (matches DoctorRegistrationModal) */}
          {!editingPharmacist ? (
            <div className="p-4 bg-slate-900/[0.03] rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
                <span className="text-xs font-bold text-teal-800 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-teal-600"></span>
                  Pharmacist Registration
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
                    placeholder="e.g. pharm3"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      if (serverErrors.username) setErrors((prev) => ({ ...prev, username: '' }));
                    }}
                    className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 font-mono ${
                      errors.username ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
                    }`}
                  />
                  {errors.username && <p className="text-[11px] text-rose-500 mt-1">{errors.username}</p>}
                  <p className="text-[10px] text-slate-400 mt-0.5">3-50 chars</p>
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
                    className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
                      errors.password ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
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
                    className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 ${
                      errors.confirmPassword ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-teal-600'
                    }`}
                  />
                  {errors.confirmPassword && (
                    <p className="text-[11px] text-rose-500 mt-1">{errors.confirmPassword}</p>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-3 bg-teal-50/40 rounded-xl border border-teal-100 flex items-center justify-between text-xs">
              <span className="text-teal-900 font-medium">
                Portal Login:{' '}
                <strong className="font-mono">
                  {username ? `@${username}` : 'Existing Account'}
                </strong>
              </span>
              <span className="text-[11px] text-teal-700">Account credentials are preserved</span>
            </div>
          )}

          {/* Action Buttons (matches DoctorRegistrationModal) */}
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
              <span>
                {isSubmitting
                  ? 'Saving...'
                  : editingPharmacist
                    ? 'Save Pharmacist Changes'
                    : 'Register Pharmacist'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default PharmacistRegistrationModal;
