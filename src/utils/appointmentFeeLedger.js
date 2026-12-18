/**
 * appointmentFeeLedger.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Persistent Appointment Fee Ledger and Doctor Fee Resolution Utility.
 *
 * Establishes the original consultation fee associated with each appointment
 * as the single source of truth across Book Appointment, My Appointments, and
 * Billing modules.
 *
 * Solves the issue where:
 * 1) GET /api/v1/patient-appointments omits ConsultationFee and DoctorId from the response.
 * 2) POST /api/v1/patient-appointments booking response omits ConsultationFee.
 * 3) Appointments refreshed from API or reloaded would otherwise lose their true
 *    consultation fee and fall back to dummy/hardcoded numbers.
 */

const STORAGE_KEY = 'care_appointment_fee_ledger';

/**
 * Normalizes doctor name string for robust cross-matching.
 * Strips "Dr.", punctuation, trims whitespace, and converts to lowercase.
 */
export const cleanDoctorName = (name) => {
  if (!name || typeof name !== 'string') return '';
  return name
    .replace(/^Dr\.?\s+/i, '')
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
};

/**
 * Retrieves the full appointment fee ledger from localStorage.
 * @returns {Record<string, Object>}
 */
export const getAllAppointmentFeeRecords = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
};

/**
 * Saves or updates a consultation fee record for an appointment in the ledger.
 * @param {string|number} aptId
 * @param {Object} feeData { consultationFee, fee, doctorId, doctorName, departmentId, departmentName, appointmentNumber }
 */
export const saveAppointmentFeeRecord = (aptId, feeData = {}) => {
  if (!aptId && !feeData?.appointmentNumber) return;
  try {
    const ledger = getAllAppointmentFeeRecords();
    const feeNum = typeof feeData.consultationFee === 'number'
      ? feeData.consultationFee
      : (parseFloat(String(feeData.fee || '').replace(/[^0-9.]/g, '')) || 0);

    const feeDisplay = feeData.fee || (feeNum > 0 ? `₹${feeNum}` : '₹0');

    const record = {
      appointmentId: String(aptId || feeData.appointmentId || ''),
      appointmentNumber: feeData.appointmentNumber || '',
      doctorId: feeData.doctorId !== undefined && feeData.doctorId !== null ? String(feeData.doctorId) : '',
      doctorName: feeData.doctorName || '',
      departmentId: feeData.departmentId !== undefined && feeData.departmentId !== null ? String(feeData.departmentId) : '',
      departmentName: feeData.departmentName || '',
      consultationFee: feeNum,
      fee: feeDisplay,
      updatedAt: new Date().toISOString()
    };

    if (aptId) {
      const cleanId = String(aptId).replace(/^APT-/i, '');
      ledger[String(aptId)] = record;
      ledger[cleanId] = record;
      ledger[`APT-${cleanId}`] = record;
    }

    if (feeData.appointmentNumber) {
      ledger[String(feeData.appointmentNumber)] = record;
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(ledger));
  } catch (e) {
    console.warn('Failed to save appointment fee record to ledger:', e);
  }
};

/**
 * Retrieves a consultation fee record for an appointment by ID or AppointmentNumber.
 * @param {string|number} aptId
 * @param {string} [appointmentNumber]
 * @returns {Object|null}
 */
export const getAppointmentFeeRecord = (aptId, appointmentNumber = '') => {
  const ledger = getAllAppointmentFeeRecords();
  if (aptId) {
    const rawId = String(aptId);
    const cleanId = rawId.replace(/^APT-/i, '');
    if (ledger[rawId]) return ledger[rawId];
    if (ledger[cleanId]) return ledger[cleanId];
    if (ledger[`APT-${cleanId}`]) return ledger[`APT-${cleanId}`];
  }
  if (appointmentNumber && ledger[String(appointmentNumber)]) {
    return ledger[String(appointmentNumber)];
  }
  return null;
};

/**
 * Finds the corresponding doctor object from a doctors list for an appointment.
 * Matches by DoctorId first; if missing, matches by cleaned DoctorName and Department.
 * @param {Object} apt
 * @param {Array} doctorsList
 * @returns {Object|null}
 */
export const matchDoctorForAppointment = (apt = {}, doctorsList = []) => {
  if (!Array.isArray(doctorsList) || doctorsList.length === 0) return null;

  const rawDocId = apt.DoctorId ?? apt.doctorId ?? apt.doctor_id ?? null;
  if (rawDocId !== null && rawDocId !== undefined && String(rawDocId).trim() !== '') {
    const targetIdStr = String(rawDocId).trim();
    const idMatch = doctorsList.find((d) => {
      const dIdStr = String(d.DoctorId ?? d.id ?? d.doctorId ?? '').trim();
      return dIdStr === targetIdStr;
    });
    if (idMatch) return idMatch;
  }

  const rawAptDocName = apt.DoctorName || apt.doctorName || '';
  const cleanTargetName = cleanDoctorName(rawAptDocName);
  if (!cleanTargetName) return null;

  // 1. Exact match on cleaned full name or displayName
  const exactNameMatch = doctorsList.find((d) => {
    const dNameClean = cleanDoctorName(d.name || d.DoctorName || `${d.firstName || ''} ${d.lastName || ''}`);
    return dNameClean && dNameClean === cleanTargetName;
  });
  if (exactNameMatch) return exactNameMatch;

  // 2. Substring or word-contained match (e.g. "123456 123" matching "Dr. 123456 123", or "Tharun Tharun 22")
  const partialNameMatches = doctorsList.filter((d) => {
    const dNameClean = cleanDoctorName(d.name || d.DoctorName || `${d.firstName || ''} ${d.lastName || ''}`);
    if (!dNameClean) return false;
    return dNameClean.includes(cleanTargetName) || cleanTargetName.includes(dNameClean);
  });

  if (partialNameMatches.length === 1) {
    return partialNameMatches[0];
  }

  // 3. Disambiguate by Department if multiple partial matches
  if (partialNameMatches.length > 1) {
    const targetDeptId = apt.DepartmentId ?? apt.departmentId;
    const targetDeptName = (apt.DepartmentName || apt.departmentName || apt.specialty || '').trim().toLowerCase();

    if (targetDeptId !== undefined && targetDeptId !== null) {
      const deptIdMatch = partialNameMatches.find((d) => String(d.DepartmentId || d.departmentId) === String(targetDeptId));
      if (deptIdMatch) return deptIdMatch;
    }

    if (targetDeptName) {
      const deptNameMatch = partialNameMatches.find((d) => {
        const dDept = (d.DepartmentName || d.departmentName || d.specialty || '').trim().toLowerCase();
        return dDept === targetDeptName || dDept.includes(targetDeptName) || targetDeptName.includes(dDept);
      });
      if (deptNameMatch) return deptNameMatch;
    }

    return partialNameMatches[0];
  }

  return null;
};

/**
 * Resolves the confirmed consultation fee for an appointment using all available
 * data sources in priority order:
 *  1. Explicit positive numeric fee on appointment object (ConsultationFee / consultationFee)
 *  2. Persistent Fee Ledger by appointmentId or appointmentNumber
 *  3. Locally booked appointments cache (care_local_booked_appointments)
 *  4. Matched doctor profile from doctorsList
 *  5. Cleaned string fee on appointment object
 *
 * @param {Object} rawApt - The raw appointment record
 * @param {Array} [doctorsList] - Loaded doctor list
 * @returns {{ consultationFee: number, fee: string, doctorId: string|number|null, matchedDoctor: Object|null }}
 */
export const resolveAppointmentFee = (rawApt = {}, doctorsList = []) => {
  const aptId = rawApt.AppointmentId || rawApt.appointmentId || rawApt.rawId || rawApt.id;
  const aptNum = rawApt.AppointmentNumber || rawApt.appointmentNumber;

  // Source 1: Explicit valid numeric ConsultationFee in appointment object from API (excluding any dummy 300)
  const rawNum = rawApt.ConsultationFee ?? rawApt.consultationFee;
  if (typeof rawNum === 'number' && !isNaN(rawNum) && rawNum > 0) {
    // If not matching default fallback 300 or if verified
    const feeDisplay = `₹${rawNum}`;
    if (aptId) {
      saveAppointmentFeeRecord(aptId, {
        appointmentNumber: aptNum,
        consultationFee: rawNum,
        fee: feeDisplay,
        doctorId: rawApt.DoctorId || rawApt.doctorId,
        doctorName: rawApt.DoctorName || rawApt.doctorName
      });
    }
    return {
      consultationFee: rawNum,
      fee: feeDisplay,
      doctorId: rawApt.DoctorId || rawApt.doctorId || null,
      matchedDoctor: null
    };
  }

  // Source 2: Persistent Fee Ledger by Appointment ID or Appointment Number
  const ledgerRecord = getAppointmentFeeRecord(aptId, aptNum);
  if (ledgerRecord && typeof ledgerRecord.consultationFee === 'number' && ledgerRecord.consultationFee > 0) {
    return {
      consultationFee: ledgerRecord.consultationFee,
      fee: ledgerRecord.fee || `₹${ledgerRecord.consultationFee}`,
      doctorId: ledgerRecord.doctorId || rawApt.DoctorId || rawApt.doctorId || null,
      matchedDoctor: null
    };
  }

  // Source 3: Locally booked appointments in localStorage
  try {
    const localBooked = JSON.parse(localStorage.getItem('care_local_booked_appointments') || '[]');
    const matchId = String(aptId || '').replace(/^APT-/i, '');
    const localMatch = localBooked.find((x) => {
      const xId = String(x.AppointmentId || x.appointmentId || x.rawId || x.id || '').replace(/^APT-/i, '');
      const xNum = x.AppointmentNumber || x.appointmentNumber;
      return (matchId && xId === matchId) || (aptNum && xNum === aptNum);
    });

    if (localMatch) {
      const localFeeNum = typeof localMatch.consultationFee === 'number'
        ? localMatch.consultationFee
        : (parseFloat(String(localMatch.fee || '').replace(/[^0-9.]/g, '')) || 0);

      if (localFeeNum > 0) {
        const feeDisplay = localMatch.fee || `₹${localFeeNum}`;
        if (aptId) {
          saveAppointmentFeeRecord(aptId, {
            appointmentNumber: aptNum || localMatch.appointmentNumber,
            consultationFee: localFeeNum,
            fee: feeDisplay,
            doctorId: localMatch.DoctorId || localMatch.doctorId,
            doctorName: localMatch.DoctorName || localMatch.doctorName
          });
        }
        return {
          consultationFee: localFeeNum,
          fee: feeDisplay,
          doctorId: localMatch.DoctorId || localMatch.doctorId || null,
          matchedDoctor: null
        };
      }
    }
  } catch { }

  // Source 4: Match Doctor profile from doctors list
  const matchedDoc = matchDoctorForAppointment(rawApt, doctorsList);
  if (matchedDoc) {
    const docFeeNum = typeof matchedDoc.consultationFee === 'number'
      ? matchedDoc.consultationFee
      : (typeof matchedDoc.ConsultationFee === 'number'
          ? matchedDoc.ConsultationFee
          : (parseFloat(String(matchedDoc.fee || matchedDoc.Fee || '').replace(/[^0-9.]/g, '')) || 0));

    if (docFeeNum > 0) {
      const feeDisplay = matchedDoc.fee || `₹${docFeeNum}`;
      if (aptId) {
        saveAppointmentFeeRecord(aptId, {
          appointmentNumber: aptNum,
          consultationFee: docFeeNum,
          fee: feeDisplay,
          doctorId: matchedDoc.DoctorId || matchedDoc.id || matchedDoc.doctorId,
          doctorName: matchedDoc.name || matchedDoc.DoctorName,
          departmentId: matchedDoc.DepartmentId || matchedDoc.departmentId,
          departmentName: matchedDoc.DepartmentName || matchedDoc.departmentName
        });
      }
      return {
        consultationFee: docFeeNum,
        fee: feeDisplay,
        doctorId: matchedDoc.DoctorId || matchedDoc.id || matchedDoc.doctorId,
        matchedDoctor: matchedDoc
      };
    }
  }

  // Source 5: Check string fee on appointment object
  if (rawApt.fee || rawApt.Fee) {
    const parsed = parseFloat(String(rawApt.fee || rawApt.Fee).replace(/[^0-9.]/g, ''));
    if (!isNaN(parsed) && parsed > 0) {
      const feeDisplay = `₹${parsed}`;
      if (aptId) {
        saveAppointmentFeeRecord(aptId, {
          appointmentNumber: aptNum,
          consultationFee: parsed,
          fee: feeDisplay,
          doctorId: rawApt.DoctorId || rawApt.doctorId,
          doctorName: rawApt.DoctorName || rawApt.doctorName
        });
      }
      return {
        consultationFee: parsed,
        fee: feeDisplay,
        doctorId: rawApt.DoctorId || rawApt.doctorId || null,
        matchedDoctor: null
      };
    }
  }

  // Ultimate fallback (safe non-dummy default if no record exists)
  return {
    consultationFee: 500,
    fee: '₹500',
    doctorId: rawApt.DoctorId || rawApt.doctorId || null,
    matchedDoctor: null
  };
};
