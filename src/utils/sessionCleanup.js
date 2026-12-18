/**
 * Centralized client session & cached PII/PHI cleanup utility.
 * Ensures explicit logout and HTTP 401 session expiration clear both auth credentials
 * and sensitive cached portal records across storage layers.
 */

export const SENSITIVE_LOCAL_STORAGE_KEYS = [
  'token',
  'authToken',
  'refreshToken',
  'role',
  'authUser',
  'doctorUser',
  'user',
  'patient_profile',
  'care_local_booked_appointments',
  'care_paid_invoices',
  'care_patient_notifications',
  'care_patient_read_reminders',
  'hms_db_doctors_cache_v2',
  'lunar_patients_v2',
  'lunar_patient_meta_v2',
  'lunar_doctors_v2',
  'lunar_doctor_meta_v2',
  'lunar_pharmacists_v2',
  'lunar_appointments_v2',
  'lunar_users_v2',
  'lunar_audit_logs_v2',
  'lunar_patient_emergency_contacts_v1',
];

export function clearClientSessionStorage() {
  if (typeof window === 'undefined') return;

  try {
    window.sessionStorage.clear();
  } catch {
    // Ignore storage access restrictions
  }

  try {
    SENSITIVE_LOCAL_STORAGE_KEYS.forEach((key) => {
      window.localStorage.removeItem(key);
    });
  } catch {
    // Ignore storage access restrictions
  }
}
