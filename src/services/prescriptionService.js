import axiosInstance from '../axios/axios.js';

/**
 * Standard allowed values per Prescription API Specification (page 2)
 */
export const DEFAULT_PRESCRIPTION_OPTIONS = {
  frequencies: [
    '1-0-0 (Morning)',
    '1-0-1 (Twice daily)',
    '1-1-1 (Thrice daily)',
    '0-0-1 (Night)',
    'SOS (As needed)',
    'Stat (Immediate single dose)',
  ],
  durations: [
    '3 Days',
    '5 Days',
    '7 Days',
    '14 Days',
    '30 Days',
    '60 Days',
    '90 Days',
    'Continuous',
  ],
  labPriorities: [
    'Routine',
    'Urgent',
    'STAT',
  ],
  categories: [
    'Cardiology',
    'Endocrine & Diabetes',
    'General Medicine',
    'Nephrology',
    'Orthopedics',
    'Pulmonology',
    'Gastroenterology',
    'Neurology',
  ],
  statuses: [
    'New',
    'Pending Review',
    'On Hold',
    'Partially Dispensed',
    'Dispensed',
    'Cancelled',
  ],
  genders: [
    'Male',
    'Female',
    'Other',
  ],
};

// Statuses where the prescription is still waiting at the pharmacy.
export const OPEN_STATUSES = ['New', 'Pending Review', 'On Hold', 'Partially Dispensed'];

/**
 * Quantity = doses per day x days, e.g. '1-0-1 (Twice daily)' for '5 Days' = 10.
 * Stat = 1. Returns null when it can't be worked out (SOS, Continuous) so the doctor enters it.
 */
export const calcQuantity = (frequency, duration) => {
  const f = String(frequency || '').trim();
  if (/^stat/i.test(f)) return 1;
  const m = f.match(/^(\d+)-(\d+)-(\d+)/);
  const perDay = m ? Number(m[1]) + Number(m[2]) + Number(m[3]) : 0;
  const days = Number((String(duration || '').match(/^(\d+)\s*days?/i) || [])[1]);
  return perDay > 0 && days > 0 ? perDay * days : null;
};

/**
 * Resolves a doctor department / specialty name into one of the allowed prescription categories.
 */
export const resolvePrescriptionCategory = (
  categoryInput,
  allowedCategories = DEFAULT_PRESCRIPTION_OPTIONS.categories
) => {
  const list = Array.isArray(allowedCategories) && allowedCategories.length > 0
    ? allowedCategories
    : DEFAULT_PRESCRIPTION_OPTIONS.categories;
  if (!categoryInput) return list[0] || 'General Medicine';
  const clean = String(categoryInput).trim().toLowerCase();
  const exact = list.find((c) => c.toLowerCase() === clean);
  if (exact) return exact;
  const partial = list.find(
    (c) => clean.includes(c.toLowerCase()) || c.toLowerCase().includes(clean)
  );
  if (partial) return partial;
  if (clean.includes('cardio')) return list.find((c) => c.toLowerCase().includes('cardio')) || 'Cardiology';
  if (clean.includes('diabet') || clean.includes('endocrin')) {
    return list.find((c) => c.toLowerCase().includes('endocrin') || c.toLowerCase().includes('diabet')) || list[0];
  }
  return list.find((c) => c.toLowerCase().includes('general')) || list[0] || 'General Medicine';
};

/**
 * Generates a unique Idempotency-Key to prevent duplicate prescriptions on double click
 */
export const generateIdempotencyKey = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `rx-idem-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
};

/**
 * Normalizes error responses as documented:
 * - 401: No or expired token -> Send user to login
 * - 403: Prescription belongs to another doctor, or wrong role -> Show message
 * - 404: Prescription not found -> Show message
 * - 422: A value is not allowed or a required field is missing -> Show message; names the field
 */
export const extractPrescriptionError = (error, defaultMsg = 'An unexpected error occurred.') => {
  const status = error?.response?.status ?? error?.status;
  const data = error?.response?.data;
  let message = data?.message || data?.Message || error?.message || defaultMsg;

  const fieldErrors = error?.fieldErrors ? { ...error.fieldErrors } : {};
  const errorList = [];
  if (Array.isArray(data?.errors)) {
    data.errors.forEach((err) => {
      if (err?.field) {
        fieldErrors[err.field] = err.message;
      }
      if (err?.message) {
        errorList.push(err.message);
      } else if (typeof err === 'string') {
        errorList.push(err);
      }
    });
  } else if (data?.errors && typeof data.errors === 'object') {
    Object.entries(data.errors).forEach(([field, msg]) => {
      const msgStr = Array.isArray(msg) ? msg.join(', ') : String(msg);
      fieldErrors[field] = msgStr;
      errorList.push(msgStr);
    });
  }

  const allergyWarning = Boolean(
    data?.data?.allergyWarning ||
    data?.allergyWarning ||
    (status === 409 && (message.toLowerCase().includes('allerg') || data?.data?.matchedMedicine))
  );
  const matchedMedicine = data?.data?.matchedMedicine || data?.matchedMedicine || '';

  if (status === 400) {
    message = data?.message || 'Invalid request parameters (e.g. invalid priority, empty order, or inactive medicine).';
  } else if (status === 401) {
    message = data?.message || 'Your session has expired or token is invalid. Please log in again.';
  } else if (status === 403) {
    message = data?.message || 'Access denied: Prescription belongs to another doctor or insufficient role permission.';
  } else if (status === 404) {
    message = data?.message || 'Prescription or patient record not found.';
  } else if (status === 409) {
    if (allergyWarning) {
      message = data?.message || `Allergy warning: Patient may be allergic to ${matchedMedicine || 'a prescribed medicine'}.`;
    } else {
      message = data?.message || 'Action conflict: Prescription cannot be edited or deleted once dispensing has started.';
    }
  } else if (status === 422) {
    const uniqueErrors = [...new Set(errorList.length > 0 ? errorList : Object.values(fieldErrors))].filter(Boolean);
    const errorDetails = uniqueErrors.join(', ');
    message = errorDetails
      ? `Validation error (HTTP 422): ${errorDetails}`
      : (data?.message || 'Validation error: A required field is missing or contains an invalid value.');
  }

  return {
    status,
    message,
    fieldErrors,
    allergyWarning,
    matchedMedicine,
    raw: data,
  };
};

/**
 * Normalizes a raw prescription object from the API into a consistent frontend model
 */
export const normalizePrescription = (raw) => {
  if (!raw) return null;

  const id = raw.id ?? raw.PrescriptionId ?? raw.prescriptionId ?? raw._id ?? '';
  const rxNumber = raw.rxNumber ?? raw.RxNumber ?? (id ? `RX-LH-${id}` : 'RX-LH-0000');
  const uhid = raw.uhid ?? raw.UHID ?? raw.patientUhid ?? '';
  const patientName = raw.patientName ?? raw.PatientName ?? '';
  const patientId = raw.patientId ?? raw.PatientId ?? '';
  const appointmentId = raw.appointmentId ?? raw.AppointmentId ?? '';
  const age = raw.age !== undefined && raw.age !== null ? raw.age : '';
  const gender = raw.gender ?? raw.Gender ?? 'Male';
  const phone = raw.phone ?? raw.Phone ?? '';
  const category = raw.category ?? raw.Category ?? 'General Medicine';
  const status = raw.status ?? raw.Status ?? 'New';
  const priority = raw.priority ?? raw.Priority ?? 'Normal';

  // Diagnoses
  let diagnosis = raw.diagnosis ?? raw.Diagnosis ?? '';
  const rawDiagnoses = raw.diagnoses ?? raw.Diagnoses ?? [];
  const diagnoses = Array.isArray(rawDiagnoses)
    ? rawDiagnoses.map((d) => {
      if (typeof d === 'string') return { diagnosisName: d, diagnosis: d, icdCode: '' };
      return {
        icdCode: d.IcdCode ?? d.icdCode ?? d.code ?? '',
        diagnosis: d.DiagnosisName ?? d.diagnosisName ?? d.diagnosis ?? d.name ?? '',
        diagnosisName: d.DiagnosisName ?? d.diagnosisName ?? d.diagnosis ?? d.name ?? '',
      };
    })
    : [];

  if (!diagnosis && diagnoses.length > 0) {
    diagnosis = diagnoses.map((d) => d.diagnosisName || d.diagnosis).filter(Boolean).join(', ');
  }

  // Medicines (handles database column names from GET /doctor-prescriptions/:id)
  const rawMedicines = raw.medicines ?? raw.Medicines ?? [];
  const medicines = Array.isArray(rawMedicines)
    ? rawMedicines.map((m) => {
      const drugName = m.drugName ?? m.DrugName ?? m.medicine_name ?? m.MedicineName ?? m.name ?? '';
      const qty = m.prescribed_quantity !== undefined && m.prescribed_quantity !== null
        ? Number(m.prescribed_quantity)
        : (m.prescribedQuantity !== undefined && m.prescribedQuantity !== null
          ? Number(m.prescribedQuantity)
          : (m.quantity !== undefined && m.quantity !== null ? Number(m.quantity) : 1));
      const rawMedId = m.MedicineId ?? m.medicineId ?? m.medicine_id ?? m.id ?? null;
      const parsedMedId = rawMedId !== null && rawMedId !== '' && !isNaN(Number(rawMedId)) ? Number(rawMedId) : null;
      return {
        medicineId: parsedMedId,
        MedicineId: parsedMedId,
        drugName,
        name: drugName,
        genericName: m.generic_name ?? m.GenericName ?? m.genericName ?? '',
        strength: m.strength ?? m.Strength ?? '',
        dosageForm: m.dosage_form ?? m.dosageForm ?? m.DosageForm ?? '',
        dosage: m.dosage ?? m.Dosage ?? '',
        frequency: m.frequency ?? m.Frequency ?? '1-0-1 (Twice daily)',
        duration: m.duration ?? m.Duration ?? '5 Days',
        instructions: m.instructions ?? m.Instructions ?? 'Take after food',
        quantity: qty,
        prescribedQuantity: qty,
        route: m.route ?? m.Route ?? 'Oral',
        timing: m.timing ?? m.Timing ?? '',
      };
    })
    : [];

  // Labs (handles database column names from GET /doctor-prescriptions/:id)
  const rawLabs = raw.labs ?? raw.Labs ?? [];
  const labs = Array.isArray(rawLabs)
    ? rawLabs.map((l) => {
      const labName = l.LabName ?? l.labName ?? l.diagnosisLab ?? l.DiagnosisLab ?? l.name ?? (typeof l === 'string' ? l : '');
      return {
        labTestId: l.LabTestId ?? l.labTestId ?? l.id ?? null,
        labName,
        diagnosisLab: labName,
        priority: l.Priority ?? l.priority ?? 'Routine',
        testCode: l.TestCode ?? l.testCode ?? '',
        instructions: l.Instructions ?? l.instructions ?? '',
      };
    })
    : [];

  // Follow-up
  const followUpDays = raw.followUpDays ?? raw.FollowUpDays ?? null;
  let followUpDate = raw.followUpDate ?? raw.FollowUpDate ?? '';
  if (followUpDate && typeof followUpDate === 'string' && followUpDate.includes('T')) {
    followUpDate = followUpDate.split('T')[0];
  }
  let followUpText = raw.followUpText ?? raw.FollowUpText ?? '';
  if (!followUpDate && followUpDays) {
    followUpDate = `${followUpDays} Days`;
  }
  if (!followUpText && followUpDate) {
    followUpText = followUpDate;
  }

  // Date
  let date = raw.date ?? raw.Date ?? raw.PrescriptionDate ?? raw.prescriptionDate ?? raw.createdAt ?? raw.CreatedAt ?? '';
  if (date && typeof date === 'string' && date.includes('T')) {
    date = date.split('T')[0];
  }
  if (!date) {
    date = new Date().toISOString().split('T')[0];
  }

  // Summary counts and helpers
  const medicinesCount = raw.MedicinesCount ?? raw.medicinesCount ?? medicines.length;
  const firstThreeDrugNames = raw.FirstThreeDrugNames ?? raw.firstThreeDrugNames ?? medicines.slice(0, 3).map((m) => m.drugName).join(', ');
  const hasLabs = raw.HasLabs !== undefined ? Boolean(raw.HasLabs) : (labs.length > 0 || Boolean(raw.investigations));

  // Audit history if present
  const audit = Array.isArray(raw.Audit) ? raw.Audit : (Array.isArray(raw.audit) ? raw.audit : []);

  return {
    id: String(id),
    prescriptionId: id,
    rxNumber,
    uhid,
    patientName,
    patientId,
    appointmentId,
    age,
    gender,
    phone,
    category,
    status,
    priority,
    diagnosis,
    diagnoses,
    chiefComplaints: raw.chiefComplaints ?? raw.ChiefComplaints ?? '',
    clinicalObservations: raw.clinicalObservations ?? raw.ClinicalObservations ?? '',
    vitalsBp: raw.vitalsBp ?? raw.VitalsBp ?? '',
    vitalsPulse: raw.vitalsPulse ?? raw.VitalsPulse ?? '',
    vitalsSpo2: raw.vitalsSpo2 ?? raw.VitalsSpo2 ?? '',
    vitalsTemp: raw.vitalsTemp ?? raw.VitalsTemp ?? '',
    vitalsWeight: raw.vitalsWeight ?? raw.VitalsWeight ?? '',
    vitalsHeight: raw.vitalsHeight ?? raw.VitalsHeight ?? '',
    vitalsBmi: raw.vitalsBmi ?? raw.VitalsBmi ?? '',
    vitalsRbs: raw.vitalsRbs ?? raw.VitalsRbs ?? '',
    generalAdvice: raw.generalAdvice ?? raw.GeneralAdvice ?? raw.advice ?? '',
    adviceLanguage: raw.adviceLanguage ?? raw.AdviceLanguage ?? 'English',
    investigations: raw.investigations ?? raw.Investigations ?? labs.map((l) => l.labName).join(', '),
    followUpDays,
    followUpDate,
    followUpText,
    medicines,
    labs,
    date,
    dateIssued: date,
    doctorName: raw.doctorName ?? raw.DoctorName ?? raw.DoctorDisplayName ?? '',
    speciality: raw.speciality ?? raw.Speciality ?? raw.department ?? '',
    amendmentNote: raw.amendmentNote ?? raw.AmendmentNote ?? '',
    patientBloodGroup: raw.PatientBloodGroup ?? raw.patientBloodGroup ?? '',
    patientAllergies: raw.PatientAllergies ?? raw.patientAllergies ?? '',
    doctorDisplayName: raw.DoctorDisplayName ?? raw.doctorDisplayName ?? raw.doctorName ?? '',
    qualification: raw.qualification ?? raw.Qualification ?? '',
    registrationNumber: raw.registrationNumber ?? raw.RegistrationNumber ?? '',
    opdCabin: raw.opdCabin ?? raw.OpdCabin ?? '',
    medicinesCount,
    firstThreeDrugNames,
    hasLabs,
    audit,
    raw,
  };
};

/**
 * Prepares the request payload according to the spec:
 * POST /doctor-prescriptions and PUT /doctor-prescriptions/{id}
 */
export const buildPrescriptionPayload = (data, { isUpdate = false } = {}) => {
  const payload = {};

  if (!isUpdate || data.category !== undefined) {
    payload.category = data.category || 'General Medicine';
  }
  if (!isUpdate || data.priority !== undefined) {
    payload.priority = data.priority || 'Normal';
  }
  if (!isUpdate || data.diagnosis !== undefined) {
    payload.diagnosis = String(data.diagnosis || '').trim();
  }
  if (!isUpdate || data.generalAdvice !== undefined) {
    payload.generalAdvice = data.generalAdvice || '';
  }
  if (!isUpdate || data.adviceLanguage !== undefined) {
    payload.adviceLanguage = data.adviceLanguage || 'English';
  }

  if (!isUpdate) {
    payload.overrideAllergyWarning = Boolean(data.overrideAllergyWarning);
  } else if (data.overrideAllergyWarning !== undefined) {
    payload.overrideAllergyWarning = Boolean(data.overrideAllergyWarning);
  }

  if (data.patientName && String(data.patientName).trim()) {
    payload.patientName = String(data.patientName).trim();
  }

  // Optional identifiers (omitted on PUT per API spec: "without patientId, appointmentId, idempotency")
  if (!isUpdate) {
    if (data.patientId !== undefined && data.patientId !== null && data.patientId !== '') {
      const num = Number(data.patientId);
      if (Number.isInteger(num) && num > 0) {
        payload.patientId = num;
      }
    }
    if (data.appointmentId !== undefined && data.appointmentId !== null && data.appointmentId !== '') {
      const num = Number(data.appointmentId);
      if (Number.isInteger(num) && num > 0) {
        payload.appointmentId = num;
      }
    }
  }
  if (data.uhid) {
    payload.uhid = String(data.uhid).trim();
  }

  if (data.age !== undefined && data.age !== null && data.age !== '') {
    payload.age = Number(data.age);
  }
  if (data.gender) payload.gender = data.gender;
  if (data.phone) payload.phone = String(data.phone).trim();

  // Clinical observations & complaints
  if (data.chiefComplaints) payload.chiefComplaints = String(data.chiefComplaints).trim();
  if (data.clinicalObservations) payload.clinicalObservations = String(data.clinicalObservations).trim();

  // Vitals: clean numbers and formatted BP (e.g. "120/80")
  if (data.vitalsBp) {
    const bpMatch = String(data.vitalsBp).match(/(\d+\s*\/\s*\d+)/);
    payload.vitalsBp = bpMatch ? bpMatch[1].replace(/\s+/g, '') : String(data.vitalsBp).trim();
  }
  if (data.vitalsPulse !== undefined && data.vitalsPulse !== null && data.vitalsPulse !== '') {
    const pMatch = String(data.vitalsPulse).match(/\d+/);
    if (pMatch) payload.vitalsPulse = parseInt(pMatch[0], 10);
  }
  if (data.vitalsSpo2 !== undefined && data.vitalsSpo2 !== null && data.vitalsSpo2 !== '') {
    const sMatch = String(data.vitalsSpo2).match(/\d+/);
    if (sMatch) payload.vitalsSpo2 = parseInt(sMatch[0], 10);
  }
  if (data.vitalsTemp !== undefined && data.vitalsTemp !== null && data.vitalsTemp !== '') {
    const tMatch = String(data.vitalsTemp).match(/[\d.]+/);
    if (tMatch) payload.vitalsTemp = parseFloat(tMatch[0]);
  }
  if (data.vitalsWeight !== undefined && data.vitalsWeight !== null && data.vitalsWeight !== '') {
    const wMatch = String(data.vitalsWeight).match(/[\d.]+/);
    if (wMatch) payload.vitalsWeight = parseFloat(wMatch[0]);
  }
  if (data.vitalsHeight !== undefined && data.vitalsHeight !== null && data.vitalsHeight !== '') {
    const hMatch = String(data.vitalsHeight).match(/[\d.]+/);
    if (hMatch) payload.vitalsHeight = parseFloat(hMatch[0]);
  }
  if (data.vitalsBmi !== undefined && data.vitalsBmi !== null && data.vitalsBmi !== '') {
    const bMatch = String(data.vitalsBmi).match(/[\d.]+/);
    if (bMatch) payload.vitalsBmi = parseFloat(bMatch[0]);
  }
  if (data.vitalsRbs !== undefined && data.vitalsRbs !== null && data.vitalsRbs !== '') {
    const rMatch = String(data.vitalsRbs).match(/\d+/);
    if (rMatch) payload.vitalsRbs = parseInt(rMatch[0], 10);
  }

  // Follow-up
  if (data.followUpDays !== undefined && data.followUpDays !== null && data.followUpDays !== '') {
    payload.followUpDays = Number(data.followUpDays);
  } else if (data.followUpDate) {
    const rawStr = String(data.followUpDate).trim();
    const match = rawStr.match(/\d+/);
    if (match && !/^\d{4}-\d{2}-\d{2}/.test(rawStr) && !/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(rawStr)) {
      const count = parseInt(match[0], 10);
      payload.followUpDays = /week/i.test(rawStr) ? count * 7 : /month/i.test(rawStr) ? count * 30 : count;
    }
  }
  if (data.followUpText) payload.followUpText = String(data.followUpText).trim();
  if (data.followUpDate) {
    let dateStr = String(data.followUpDate).trim();
    if (dateStr.includes('T') && /^\d{4}-\d{2}-\d{2}T/.test(dateStr)) {
      dateStr = dateStr.split('T')[0];
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(dateStr)) {
      payload.followUpDate = dateStr;
    } else if (!payload.followUpText) {
      payload.followUpText = dateStr;
    }
  }

  // Medicines (database requires valid MedicineId for every item; quantity is prescribedQuantity)
  if (Array.isArray(data.medicines)) {
    const missingIdLabels = [];
    const missingQtyLabels = [];
    payload.medicines = data.medicines
      .map((m, idx) => {
        const displayLabel =
          (m.drugName || m.name || m.medicine_name || '').trim() || `Medicine #${idx + 1}`;
        const rawMedId = m.MedicineId ?? m.medicineId ?? m.medicine_id ?? m.id;
        const numMedId =
          rawMedId !== undefined && rawMedId !== null && rawMedId !== ''
            ? Number(rawMedId)
            : NaN;

        if (!Number.isInteger(numMedId) || numMedId <= 0 || numMedId > 2147483647) {
          missingIdLabels.push(displayLabel);
          return null;
        }

        const frequency = String(m.frequency || '1-0-1').trim();
        const duration = String(m.duration || '5 Days').trim();
        // Pharmacy dispenses exactly this quantity, so never guess it.
        const rawQty = Number(m.prescribedQuantity ?? m.quantity);
        const qty = Number.isFinite(rawQty) && rawQty > 0 ? Math.floor(rawQty) : calcQuantity(frequency, duration);
        if (!qty) {
          missingQtyLabels.push(displayLabel);
          return null;
        }

        return {
          medicineId: numMedId,
          dosage: String(m.dosage || '1 tablet').trim(),
          frequency,
          duration,
          instructions: String(m.instructions || 'Take after food').trim(),
          prescribedQuantity: qty,
        };
      })
      .filter(Boolean);

    if (missingIdLabels.length > 0) {
      const err = new Error(
        `MedicineId is required for every medicine (${missingIdLabels.join(', ')}). Please pick each medicine from the medicine search dropdown.`
      );
      err.status = 422;
      err.fieldErrors = { medicines: err.message };
      throw err;
    }
    if (missingQtyLabels.length > 0) {
      const err = new Error(`Please enter the quantity for ${missingQtyLabels.join(', ')}.`);
      err.status = 422;
      err.fieldErrors = { medicines: err.message };
      throw err;
    }
  } else {
    payload.medicines = [];
  }

  // Labs (diagnosisLab required by backend; priority is Routine | Urgent | STAT)
  if (Array.isArray(data.labs) && data.labs.length > 0) {
    payload.labs = data.labs
      .map((l) => {
        const labName = (l.diagnosisLab || l.labName || l.name || (typeof l === 'string' ? l : '')).trim();
        if (!labName) return null;
        const rawPriority = String(l.priority || 'Routine').trim();
        const normalizedPriority = /^stat/i.test(rawPriority)
          ? 'STAT'
          : /^urgent/i.test(rawPriority)
            ? 'Urgent'
            : 'Routine';
        const item = {
          priority: normalizedPriority,
          diagnosisLab: labName,
          testCode: l.testCode || l.code || '',
          instructions: l.instructions || 'Collect blood sample',
        };
        const rawLabId = l.labTestId ?? l.LabTestId ?? l.id;
        if (rawLabId !== undefined && rawLabId !== null && rawLabId !== '') {
          const numLabId = Number(rawLabId);
          if (Number.isInteger(numLabId) && numLabId > 0 && numLabId <= 2147483647) {
            item.labTestId = numLabId;
          }
        }
        return item;
      })
      .filter(Boolean);
  } else if (data.investigations && String(data.investigations).trim()) {
    payload.labs = String(data.investigations)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((name) => ({
        priority: 'Routine',
        diagnosisLab: name,
        testCode: '',
        instructions: 'Collect blood sample',
      }));
  } else {
    payload.labs = [];
  }

  // Diagnoses (diagnosis required by backend)
  if (Array.isArray(data.diagnoses) && data.diagnoses.length > 0) {
    payload.diagnoses = data.diagnoses
      .map((d) => {
        const diagText = (d.diagnosis || d.diagnosisName || d.name || d.code || (typeof d === 'string' ? d : '')).trim();
        if (!diagText) return null;
        return {
          icdCode: d.icdCode || d.code || '',
          diagnosis: diagText,
        };
      })
      .filter(Boolean);
  } else if (data.diagnosis) {
    payload.diagnoses = String(data.diagnosis)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((name) => ({
        icdCode: '',
        diagnosis: name,
      }));
  } else {
    payload.diagnoses = [];
  }

  // Edit fields
  if (data.amendmentNote) payload.amendmentNote = String(data.amendmentNote).trim();

  return payload;
};

// In-memory cache for options
let cachedOptions = null;

export const prescriptionService = {
  /**
   * 1. GET /doctor-prescriptions/options
   * Returns frequencies, durations, labPriorities, categories, statuses. Call once and use for all dropdowns.
   */
  getOptions: async (forceRefresh = false) => {
    if (!forceRefresh && cachedOptions) {
      return cachedOptions;
    }

    try {
      const response = await axiosInstance.get('/doctor-prescriptions/options');
      const res = response.data;
      const opts = res?.data || res || {};

      cachedOptions = {
        frequencies: Array.isArray(opts.frequencies) && opts.frequencies.length > 0
          ? opts.frequencies
          : DEFAULT_PRESCRIPTION_OPTIONS.frequencies,
        durations: Array.isArray(opts.durations) && opts.durations.length > 0
          ? opts.durations
          : DEFAULT_PRESCRIPTION_OPTIONS.durations,
        labPriorities: Array.isArray(opts.labPriorities) && opts.labPriorities.length > 0
          ? opts.labPriorities
          : DEFAULT_PRESCRIPTION_OPTIONS.labPriorities,
        categories: Array.isArray(opts.categories) && opts.categories.length > 0
          ? opts.categories
          : DEFAULT_PRESCRIPTION_OPTIONS.categories,
        statuses: Array.isArray(opts.statuses) && opts.statuses.length > 0
          ? opts.statuses
          : DEFAULT_PRESCRIPTION_OPTIONS.statuses,
        genders: Array.isArray(opts.genders) && opts.genders.length > 0
          ? opts.genders
          : DEFAULT_PRESCRIPTION_OPTIONS.genders,
      };

      return cachedOptions;
    } catch (err) {
      console.warn('[prescriptionService] Could not fetch options from server, using allowed defaults:', err.message);
      cachedOptions = { ...DEFAULT_PRESCRIPTION_OPTIONS };
      return cachedOptions;
    }
  },

  /**
   * 2. GET /doctor-prescriptions
   * Query: search, status, category, fromDate, toDate, patientId, sort, page, pageSize.
   * meta has paging and counts (Total, Active, RefillDue, TodayCount, TotalMeds).
   */
  getPrescriptions: async (params = {}) => {
    try {
      const cleanParams = {};
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '' && v !== 'All') {
          cleanParams[k] = v;
        }
      });

      const response = await axiosInstance.get('/doctor-prescriptions', { params: cleanParams });
      const res = response.data;

      let rawList = [];
      if (Array.isArray(res?.data)) {
        rawList = res.data;
      } else if (Array.isArray(res)) {
        rawList = res;
      } else if (Array.isArray(res?.prescriptions)) {
        rawList = res.prescriptions;
      }

      const list = rawList.map(normalizePrescription).filter(Boolean);
      const meta = res?.meta || {};
      const summary = meta.summary || meta.Summary || {
        Total: meta.total ?? list.length,
        Active: list.filter((r) => OPEN_STATUSES.includes(r.status)).length,
        Dispensed: list.filter((r) => r.status === 'Dispensed').length,
        TodayCount: list.filter((r) => r.date === new Date().toISOString().split('T')[0]).length,
        TotalMeds: list.reduce((acc, curr) => acc + (curr.medicines?.length || 0), 0),
      };

      return {
        success: true,
        data: list,
        meta: {
          total: meta.total ?? list.length,
          overallTotal: meta.overallTotal ?? meta.OverallTotal ?? meta.total ?? list.length,
          page: meta.page ?? 1,
          pageSize: meta.pageSize ?? 10,
          totalPages: meta.totalPages ?? 1,
          summary,
        },
        raw: res,
      };
    } catch (err) {
      const errorDetails = extractPrescriptionError(err, 'Failed to fetch prescriptions.');
      throw errorDetails;
    }
  },

  /**
   * 3. GET /doctor-prescriptions/{id}
   * Returns the prescription with Medicines, Labs and Diagnoses lists.
   */
  getPrescriptionById: async (id) => {
    if (!id) throw new Error('Prescription ID is required.');
    try {
      const response = await axiosInstance.get(`/doctor-prescriptions/${encodeURIComponent(id)}`);
      const res = response.data;
      const rawData = res?.data || res;
      return {
        success: true,
        data: normalizePrescription(rawData),
        raw: res,
      };
    } catch (err) {
      const errorDetails = extractPrescriptionError(err, `Failed to fetch prescription #${id}.`);
      throw errorDetails;
    }
  },

  /**
   * 3b. GET /doctor-prescriptions/patients/{patientId}/history
   * Returns prescription history of a patient.
   */
  getPatientPrescriptionHistory: async (patientId, params = {}) => {
    if (!patientId) throw new Error('Patient ID is required.');
    try {
      const cleanParams = {};
      Object.entries(params || {}).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') {
          cleanParams[k] = v;
        }
      });

      const response = await axiosInstance.get(
        `/doctor-prescriptions/patients/${encodeURIComponent(patientId)}/history`,
        { params: cleanParams }
      );
      const res = response.data;
      let rawList = [];
      if (Array.isArray(res?.data)) {
        rawList = res.data;
      } else if (Array.isArray(res)) {
        rawList = res;
      } else if (Array.isArray(res?.prescriptions)) {
        rawList = res.prescriptions;
      } else if (Array.isArray(res?.history)) {
        rawList = res.history;
      }

      return {
        success: true,
        data: rawList.map(normalizePrescription).filter(Boolean),
        meta: res?.meta || {},
        raw: res,
      };
    } catch (err) {
      const errorDetails = extractPrescriptionError(err, `Failed to fetch prescription history for patient #${patientId}.`);
      throw errorDetails;
    }
  },

  /**
   * 4. POST /doctor-prescriptions
   * Returns PrescriptionId, RxNumber, UHID.
   * Sends Idempotency-Key header to avoid duplicate prescriptions on double click.
   */
  createPrescription: async (prescriptionData, customIdempotencyKey = null) => {
    try {
      const payload = buildPrescriptionPayload(prescriptionData);
      const idempotencyKey = customIdempotencyKey || generateIdempotencyKey();

      const response = await axiosInstance.post('/doctor-prescriptions', payload, {
        headers: {
          'Idempotency-Key': idempotencyKey,
        },
      });

      const res = response.data;
      const returnedData = res?.data || res;
      const displayMedicines =
        returnedData?.Medicines ||
        returnedData?.medicines ||
        (Array.isArray(prescriptionData.medicines) ? prescriptionData.medicines : payload.medicines);
      const normalized = normalizePrescription({
        ...payload,
        medicines: displayMedicines,
        ...returnedData,
        id: returnedData?.PrescriptionId || returnedData?.id || payload.id,
        rxNumber: returnedData?.RxNumber || returnedData?.rxNumber,
        uhid: returnedData?.UHID || returnedData?.uhid || prescriptionData.uhid,
        status: returnedData?.Status ?? returnedData?.status ?? 'New',
      });

      return {
        success: true,
        data: normalized,
        alreadyCreated: Boolean(returnedData?.AlreadyCreated ?? returnedData?.alreadyCreated),
        message: res?.message || 'Prescription created successfully.',
        raw: res,
      };
    } catch (err) {
      const errorDetails = extractPrescriptionError(err, 'Failed to create prescription.');
      throw errorDetails;
    }
  },

  /**
   * 5. PUT /doctor-prescriptions/{id}
   * Same body as create (without patientId, appointmentId, idempotency) plus status and amendmentNote.
   */
  updatePrescription: async (id, prescriptionData) => {
    if (!id) throw new Error('Prescription ID is required to update.');
    try {
      const payload = buildPrescriptionPayload(prescriptionData, { isUpdate: true });
      const response = await axiosInstance.put(`/doctor-prescriptions/${encodeURIComponent(id)}`, payload);
      const res = response.data;
      const returnedData = res?.data || res;
      const displayMedicines =
        returnedData?.Medicines ||
        returnedData?.medicines ||
        (Array.isArray(prescriptionData.medicines) ? prescriptionData.medicines : payload.medicines);

      return {
        success: true,
        data: normalizePrescription({ ...payload, medicines: displayMedicines, ...returnedData, id }),
        message: res?.message || 'Prescription updated successfully.',
        raw: res,
      };
    } catch (err) {
      const errorDetails = extractPrescriptionError(err, `Failed to update prescription #${id}.`);
      throw errorDetails;
    }
  },

  /**
   * 6. POST /doctor-prescriptions/{id}/refill
   * No body. Creates a new prescription from this one.
   */
  refillPrescription: async (id) => {
    if (!id) throw new Error('Prescription ID is required for refill.');
    try {
      const response = await axiosInstance.post(`/doctor-prescriptions/${encodeURIComponent(id)}/refill`);
      const res = response.data;
      const returnedData = res?.data || res;

      return {
        success: true,
        data: normalizePrescription(returnedData),
        message: res?.message || 'Prescription refilled successfully.',
        raw: res,
      };
    } catch (err) {
      const errorDetails = extractPrescriptionError(err, `Failed to refill prescription #${id}.`);
      throw errorDetails;
    }
  },

  /**
   * 7. POST /doctor-prescriptions/{id}/cancel
   * Body: { "reason": "..." }
   */
  cancelPrescription: async (id, reason = 'Cancelled by doctor') => {
    if (!id) throw new Error('Prescription ID is required to cancel.');
    try {
      const response = await axiosInstance.post(`/doctor-prescriptions/${encodeURIComponent(id)}/cancel`, {
        reason: String(reason || 'Cancelled by doctor').trim(),
      });
      const res = response.data;
      return {
        success: true,
        data: res?.data ? normalizePrescription(res.data) : null,
        message: res?.message || 'Prescription cancelled successfully.',
        raw: res,
      };
    } catch (err) {
      const errorDetails = extractPrescriptionError(err, `Failed to cancel prescription #${id}.`);
      throw errorDetails;
    }
  },

  /**
   * 8. DELETE /doctor-prescriptions/{id}
   * Body: { "reason": "..." }
   */
  deletePrescription: async (id, reason = 'Deleted by doctor') => {
    if (!id) throw new Error('Prescription ID is required to delete.');
    try {
      const response = await axiosInstance.delete(`/doctor-prescriptions/${encodeURIComponent(id)}`, {
        data: {
          reason: String(reason || 'Deleted by doctor').trim(),
        },
      });
      const res = response.data;
      return {
        success: true,
        message: res?.message || 'Prescription deleted successfully.',
        raw: res,
      };
    } catch (err) {
      const errorDetails = extractPrescriptionError(err, `Failed to delete prescription #${id}.`);
      throw errorDetails;
    }
  },

  /**
   * 9. GET /doctor-prescriptions/presets?category=Cardiology
   * Ready-made medicine sets for a category.
   */
  getPresets: async (category = 'Cardiology') => {
    try {
      const response = await axiosInstance.get('/doctor-prescriptions/presets', {
        params: { category },
      });
      const res = response.data;
      const rawPresets = res?.data || res || [];
      const presets = Array.isArray(rawPresets)
        ? rawPresets.map((p, idx) => ({
          id: p.id || p.PresetId || `preset-${idx}`,
          title: p.title || p.Title || p.category || category,
          category: p.category || p.Category || category,
          chiefComplaints: p.ChiefComplaints || p.chiefComplaints || '',
          generalAdvice: p.GeneralAdvice || p.generalAdvice || '',
          diagnoses: Array.isArray(p.Diagnoses || p.diagnoses)
            ? (p.Diagnoses || p.diagnoses).map((d) => ({
              icdCode: d.IcdCode || d.icdCode || d.code || '',
              diagnosis: d.Diagnosis || d.diagnosis || d.DiagnosisName || d.diagnosisName || d.name || '',
              diagnosisName: d.DiagnosisName || d.diagnosisName || d.Diagnosis || d.diagnosis || d.name || '',
            }))
            : [],
          medicines: Array.isArray(p.Medicines || p.medicines || p.drugs)
            ? (p.Medicines || p.medicines || p.drugs)
              .map((m) => {
                const rawId = m.MedicineId ?? m.medicineId ?? m.medicine_id ?? m.id;
                const numId = rawId !== undefined && rawId !== null && rawId !== '' ? Number(rawId) : null;
                if (!Number.isInteger(numId) || numId <= 0) return null;
                const medName = m.MedicineName ?? m.medicine_name ?? m.drugName ?? m.name ?? '';
                const qty = m.prescribed_quantity ?? m.prescribedQuantity ?? m.quantity ?? 10;
                return {
                  MedicineId: numId,
                  medicineId: numId,
                  drugName: medName,
                  name: medName,
                  dosage: m.dosage ?? m.Dosage ?? m.strength ?? m.Strength ?? '1 tablet',
                  frequency: m.frequency ?? m.Frequency ?? '1-0-1 (Twice daily)',
                  duration: m.duration ?? m.Duration ?? '5 Days',
                  instructions: m.instructions ?? m.Instructions ?? 'Take after food',
                  prescribedQuantity: qty,
                  quantity: qty,
                };
              })
              .filter(Boolean)
            : [],
        }))
        : [];

      return {
        success: true,
        data: presets,
        raw: res,
      };
    } catch (err) {
      console.warn(`[prescriptionService] Could not fetch presets for ${category}:`, err.message);
      return {
        success: false,
        data: [],
        error: err.message,
      };
    }
  },

  /**
   * 10. GET /doctor-prescriptions/medicines?q=para&limit=20&category=&inStockOnly=true
   * For the drug-name autocomplete. Returns database medicines with real MedicineId.
   */
  // options.browse = the whole active formulary (no search text, up to 500, alphabetical).
  searchMedicines: async (query = '', limit = 15, options = {}) => {
    const q = String(query || '').trim();
    if (!options?.browse && q.length < 2) return [];
    try {
      const params = {
        ...(q ? { q } : {}),
        limit: Math.min(Math.max(Number(limit) || 15, 1), options?.browse ? 500 : 50),
      };
      if (options?.category) params.category = options.category;
      if (options?.inStockOnly) params.inStockOnly = true;

      const requestConfig = {
        params,
        timeout: options?.timeout ?? 15000,
      };
      if (options?.signal) {
        requestConfig.signal = options.signal;
      }

      const response = await axiosInstance.get('/doctor-prescriptions/medicines', requestConfig);
      const res = response.data;
      const items = res?.data || res || [];
      if (Array.isArray(items)) {
        return items
          .map((item) => {
            if (!item || typeof item !== 'object') return null;
            const rawId = item.MedicineId ?? item.medicineId ?? item.medicine_id ?? item.id;
            const numId = rawId !== undefined && rawId !== null && rawId !== '' ? Number(rawId) : NaN;
            if (!Number.isInteger(numId) || numId <= 0) return null;

            const name = item.MedicineName ?? item.medicineName ?? item.medicine_name ?? item.drugName ?? item.name ?? '';
            const strength = item.Strength ?? item.strength ?? '';
            const dosageForm = item.DosageForm ?? item.dosageForm ?? item.dosage_form ?? '';
            return {
              ...item,
              MedicineId: numId,
              medicineId: numId,
              id: numId,
              drugName: name,
              name,
              genericName: item.GenericName ?? item.genericName ?? item.generic_name ?? '',
              strength,
              dosage: item.dosage ?? item.Dosage ?? strength ?? '',
              dosageForm,
              unit: item.Unit ?? item.unit ?? '',
              categoryName: item.CategoryName ?? item.categoryName ?? '',
              availableStock: Number(item.AvailableStock ?? item.availableStock ?? 0),
              // false when the API sent no stock figure at all (then "0" would be a guess)
              stockKnown: (item.AvailableStock ?? item.availableStock) != null,
              isActive: item.IsActive !== undefined ? Boolean(item.IsActive) : true,
            };
          })
          .filter(Boolean);
      }
      return [];
    } catch (err) {
      const isCanceled = err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError' || err?.name === 'AbortError';
      if (isCanceled) {
        if (options?.throwOnError) throw err;
        return [];
      }
      console.warn(`[prescriptionService] Medicines search failed for "${q}":`, err.message);
      if (options?.throwOnError) {
        throw extractPrescriptionError(err, 'Failed to search pharmacy inventory.');
      }
      return [];
    }
  },

  /**
   * Patient Prescription APIs:
   * GET /patient-prescriptions?page=1&pageSize=10
   */
  getPatientPrescriptions: async (params = {}) => {
    try {
      const response = await axiosInstance.get('/patient-prescriptions', { params });
      const res = response.data;
      const rawList = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
      return {
        success: true,
        data: rawList.map(normalizePrescription).filter(Boolean),
        meta: res?.meta || {},
        raw: res,
      };
    } catch (err) {
      const errorDetails = extractPrescriptionError(err, 'Failed to fetch patient prescriptions.');
      throw errorDetails;
    }
  },

  /**
   * Patient Prescription APIs:
   * GET /patient-prescriptions/{id}
   */
  getPatientPrescriptionById: async (id) => {
    try {
      const response = await axiosInstance.get(`/patient-prescriptions/${encodeURIComponent(id)}`);
      const res = response.data;
      return {
        success: true,
        data: normalizePrescription(res?.data || res),
        raw: res,
      };
    } catch (err) {
      const errorDetails = extractPrescriptionError(err, `Failed to fetch patient prescription #${id}.`);
      throw errorDetails;
    }
  },
};

export default prescriptionService;
