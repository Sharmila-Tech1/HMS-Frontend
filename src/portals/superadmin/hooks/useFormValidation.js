import { useEffect, useRef, useState } from 'react';

/**
 * Shared live-validation state for Super Admin registration forms.
 *
 * - `clientErrors`: result of the form's pure validate() for the CURRENT values.
 * - `serverErrors`: field-level errors returned by the backend (e.g. 422) + optional `general`.
 *
 * Inline errors appear once a field is blurred (touched) or after a submit attempt.
 * `allIssues` always lists every missing/invalid field so the summary banner can alert
 * on all of them at any point while filling the form.
 *
 * Inputs must carry a `name` attribute matching the error key so blur tracking and
 * "jump to field" work. Attach `formRef`, `onBlur={markTouched}` and `onChange={markDirty}`
 * to the <form> (React blur/change events bubble).
 */
export const useFormValidation = ({ isOpen, clientErrors, serverErrors = {} }) => {
  const formRef = useRef(null);
  const [touched, setTouched] = useState({});
  const [isDirty, setIsDirty] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);

  // Fresh validation state every time the modal is opened/closed
  useEffect(() => {
    if (!isOpen) {
      setTouched({});
      setIsDirty(false);
      setSubmitAttempted(false);
    }
  }, [isOpen]);

  const markTouched = (e) => {
    const name = typeof e === 'string' ? e : e?.target?.name;
    if (name) setTouched((prev) => (prev[name] ? prev : { ...prev, [name]: true }));
  };

  const markDirty = () => {
    if (!isDirty) setIsDirty(true);
  };

  // Backend field errors (non-empty), excluding the general banner message
  const serverFieldErrors = Object.fromEntries(
    Object.entries(serverErrors).filter(([k, v]) => k !== 'general' && v)
  );

  // Every outstanding issue, in form order (client first, then server-only fields)
  const allIssues = { ...clientErrors };
  Object.entries(serverFieldErrors).forEach(([k, v]) => {
    if (!allIssues[k]) allIssues[k] = v;
  });

  // Inline errors shown under each input
  const errors = { ...serverFieldErrors };
  if (serverErrors.general) errors.general = serverErrors.general;
  Object.entries(clientErrors).forEach(([k, v]) => {
    if (submitAttempted || touched[k]) errors[k] = v;
  });

  const focusField = (key) => {
    const el = formRef.current?.querySelector(`[name="${key}"]`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.focus({ preventScroll: true });
  };

  /** Call at the top of handleSubmit. Returns true when the form is valid. */
  const attemptSubmit = () => {
    setSubmitAttempted(true);
    const firstInvalid = Object.keys(clientErrors)[0];
    if (firstInvalid) {
      focusField(firstInvalid);
      return false;
    }
    return true;
  };

  return {
    formRef,
    errors,
    allIssues,
    submitAttempted,
    hasStarted: isDirty || submitAttempted || Object.keys(touched).length > 0,
    markTouched,
    markDirty,
    focusField,
    attemptSubmit,
  };
};
