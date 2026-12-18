const EMERGENCY_CACHE_KEY = 'lunar_patient_emergency_contacts_v1';
const LEGACY_PATIENTS_KEY = 'lunar_patients_v2';
const MAX_ENTRIES = 200;

const cleanStr = (val) => (val == null ? '' : String(val).trim());
const cleanLower = (val) => cleanStr(val).toLowerCase();
const cleanDigits10 = (val) => cleanStr(val).replace(/\D/g, '').slice(-10);

const readArray = (key) => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeArray = (key, list) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(list.slice(0, MAX_ENTRIES)));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
};

const extractContactFromRecord = (rec) => {
  if (!rec || typeof rec !== 'object') return null;

  const relativeName = cleanStr(
    rec.relativeName ??
      rec.RelativeName ??
      rec.relative_name ??
      rec.relative?.name ??
      rec.relative?.fullName ??
      rec.Relative?.Name ??
      rec.emergencyContact?.name ??
      rec.EmergencyContact?.Name ??
      rec.emergencyContactName ??
      rec.EmergencyContactName ??
      rec.emergencyName
  );

  const relativeRelationship = cleanStr(
    rec.relativeRelationship ??
      rec.RelativeRelationship ??
      rec.relative_relationship ??
      rec.relativeRelation ??
      rec.RelativeRelation ??
      rec.relationship ??
      rec.Relationship ??
      rec.relative?.relationship ??
      rec.relative?.relation ??
      rec.Relative?.Relationship ??
      rec.emergencyContact?.relation ??
      rec.emergencyContact?.relationship ??
      rec.EmergencyContact?.Relation ??
      rec.EmergencyContact?.Relationship ??
      rec.emergencyContactRelationship ??
      rec.EmergencyContactRelationship ??
      rec.emergencyRelation
  );

  const relativePhone = cleanDigits10(
    rec.relativePhone ??
      rec.RelativePhone ??
      rec.relative_phone ??
      rec.relative?.phone ??
      rec.Relative?.Phone ??
      rec.emergencyContact?.phone ??
      rec.EmergencyContact?.Phone ??
      rec.emergencyContactPhone ??
      rec.EmergencyContactPhone ??
      rec.emergencyPhone
  );

  if (!relativeName && !relativeRelationship && !relativePhone) return null;

  return {
    relativeName,
    relativeRelationship,
    relativePhone,
  };
};

const normalizeIdentifiers = (obj = {}) => ({
  userId: cleanStr(obj.userId ?? obj.UserId),
  patientId: cleanStr(obj.patientId ?? obj.PatientId ?? obj.id),
  mrn: cleanLower(obj.patientMRN ?? obj.PatientMRN ?? obj.mrn),
  username: cleanLower(obj.username ?? obj.Username),
  email: cleanLower(obj.email ?? obj.Email),
  phone: cleanDigits10(obj.phone ?? obj.Phone),
  fullName: cleanLower(
    obj.fullName ??
      obj.FullName ??
      obj.name ??
      [obj.firstName ?? obj.FirstName, obj.lastName ?? obj.LastName].filter(Boolean).join(' ')
  ),
});

const matchesPatient = (entryIds, targetIds) => {
  if (targetIds.userId && entryIds.userId && targetIds.userId === entryIds.userId) return true;
  if (targetIds.patientId && entryIds.patientId && targetIds.patientId === entryIds.patientId) return true;
  if (targetIds.mrn && entryIds.mrn && targetIds.mrn === entryIds.mrn) return true;
  if (targetIds.username && entryIds.username && targetIds.username === entryIds.username) return true;
  if (targetIds.email && entryIds.email && targetIds.email === entryIds.email) return true;

  // Phone can be shared across family members; only match on phone if names also match
  if (targetIds.phone && entryIds.phone && targetIds.phone === entryIds.phone) {
    if (targetIds.fullName && entryIds.fullName && targetIds.fullName === entryIds.fullName) {
      return true;
    }
  }

  return false;
};

/**
 * Persists emergency/relative contact details captured during patient registration
 * or profile updates so they reliably reflect in the Patient Portal Profile.
 */
export const savePatientEmergencyContact = (record) => {
  if (!record || typeof record !== 'object') return;

  const contact = extractContactFromRecord(record);
  if (!contact) return;

  const ids = normalizeIdentifiers(record);
  const hasAnyId = Boolean(
    ids.userId || ids.patientId || ids.mrn || ids.username || ids.email || ids.phone
  );
  if (!hasAnyId) return;

  const list = readArray(EMERGENCY_CACHE_KEY);
  const existingIdx = list.findIndex((item) => matchesPatient(normalizeIdentifiers(item), ids));

  const mergedEntry = {
    ...(existingIdx >= 0 ? list[existingIdx] : {}),
    userId: ids.userId || (existingIdx >= 0 ? list[existingIdx].userId : ''),
    patientId: ids.patientId || (existingIdx >= 0 ? list[existingIdx].patientId : ''),
    mrn: ids.mrn || (existingIdx >= 0 ? list[existingIdx].mrn : ''),
    username: ids.username || (existingIdx >= 0 ? list[existingIdx].username : ''),
    email: ids.email || (existingIdx >= 0 ? list[existingIdx].email : ''),
    phone: ids.phone || (existingIdx >= 0 ? list[existingIdx].phone : ''),
    fullName: ids.fullName || (existingIdx >= 0 ? list[existingIdx].fullName : ''),
    relativeName: contact.relativeName || (existingIdx >= 0 ? list[existingIdx].relativeName : ''),
    relativeRelationship:
      contact.relativeRelationship || (existingIdx >= 0 ? list[existingIdx].relativeRelationship : ''),
    relativePhone: contact.relativePhone || (existingIdx >= 0 ? list[existingIdx].relativePhone : ''),
    updatedAt: new Date().toISOString(),
  };

  const next = existingIdx >= 0 ? [mergedEntry, ...list.filter((_, i) => i !== existingIdx)] : [mergedEntry, ...list];
  writeArray(EMERGENCY_CACHE_KEY, next);
};

/**
 * Looks up cached emergency/relative contact details for a patient profile
 * from both the dedicated emergency contact cache and legacy local registration records.
 */
export const findPatientEmergencyContact = (profileOrIds = {}) => {
  const ids = normalizeIdentifiers(profileOrIds);

  // Enrich missing lookup keys (such as username/email/userId) from current authUser session
  if (typeof window !== 'undefined') {
    try {
      const rawAuth = window.sessionStorage.getItem('authUser');
      if (rawAuth) {
        const authUser = JSON.parse(rawAuth);
        const authIds = normalizeIdentifiers(authUser);
        const sameUser =
          (!ids.userId || !authIds.userId || ids.userId === authIds.userId) &&
          (!ids.email || !authIds.email || ids.email === authIds.email);
        if (sameUser) {
          if (!ids.userId && authIds.userId) ids.userId = authIds.userId;
          if (!ids.username && authIds.username) ids.username = authIds.username;
          if (!ids.email && authIds.email) ids.email = authIds.email;
        }
      }
    } catch {
      // Ignore sessionStorage read errors
    }
  }

  const hasAnyId = Boolean(
    ids.userId || ids.patientId || ids.mrn || ids.username || ids.email || ids.phone
  );
  if (!hasAnyId) return null;

  // 1. Check dedicated registration/profile emergency contact cache first
  const primaryList = readArray(EMERGENCY_CACHE_KEY);
  const primaryMatch = primaryList.find((item) => matchesPatient(normalizeIdentifiers(item), ids));
  if (primaryMatch) {
    const extracted = extractContactFromRecord(primaryMatch);
    if (extracted) return extracted;
  }

  // 2. Fall back to legacy localStorage registration list (lunar_patients_v2)
  const legacyList = readArray(LEGACY_PATIENTS_KEY);
  const legacyMatch = legacyList.find((item) => matchesPatient(normalizeIdentifiers(item), ids));
  if (legacyMatch) {
    const extracted = extractContactFromRecord(legacyMatch);
    if (extracted) return extracted;
  }

  return null;
};
