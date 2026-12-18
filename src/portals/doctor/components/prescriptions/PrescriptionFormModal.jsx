import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useDoctorStore } from '../../stores/useDoctorStore';
import doctorService from '../../services/doctorService';
import {
  generateIdempotencyKey,
  resolvePrescriptionCategory,
} from '../../../../services/prescriptionService';
import { RxQuickAdd } from '../consultation/RxQuickAdd';
import {
  Pill,
  X,
  Check,
  FileText,
  User,
  Plus,
  Calendar,
  Sparkles,
  Activity,
  Heart,
  Stethoscope,
  Clock,
  ShieldCheck,
  AlertCircle,
  AlertTriangle,
  Hash,
  ChevronDown,
  ChevronUp,
  Search,
} from 'lucide-react';

// Appointment statuses that still have to move to "In Consultation" before a prescription is saved.
const WAITING_STATUSES = ['Scheduled', 'Booked', 'Rescheduled', 'Confirmed', 'Waiting'];

export const PrescriptionFormModal = ({ onClose, defaultPatient, editPrescription }) => {
  const {
    createPrescription,
    updatePrescription,
    updateAppointmentStatus,
    appointments,
    prescriptions,
    fetchAppointments,
    activeDoctor,
    prescriptionOptions,
    fetchPrescriptionOptions,
  } = useDoctorStore();

  const isEdit = Boolean(editPrescription);
  const [idempotencyKey, setIdempotencyKey] = useState(() => generateIdempotencyKey());
  const [allergyAlert, setAllergyAlert] = useState(null);
  const [modalAppointments, setModalAppointments] = useState([]);
  const [searchedAppointments, setSearchedAppointments] = useState(null);
  const [loadingQueue, setLoadingQueue] = useState(false);

  // Fetch prescription options and doctor appointments across dates (not just today)
  useEffect(() => {
    fetchPrescriptionOptions();
    if (!appointments || appointments.length === 0) {
      fetchAppointments().catch(() => { });
    }
    if (!isEdit) {
      let active = true;
      setLoadingQueue(true);
      doctorService
        .getDoctorAppointments({ date: 'all', pageSize: 50, sort: 'desc' })
        .then((res) => {
          if (active && res?.success && Array.isArray(res.appointments)) {
            setModalAppointments(res.appointments);
          }
        })
        .catch(() => { })
        .finally(() => {
          if (active) setLoadingQueue(false);
        });
      return () => {
        active = false;
      };
    }
    return undefined;
  }, [fetchPrescriptionOptions, fetchAppointments, isEdit]);

  // Patient Fields
  const [patientId, setPatientId] = useState(
    editPrescription?.patientId || defaultPatient?.patientId || ''
  );
  const [appointmentId, setAppointmentId] = useState(
    editPrescription?.appointmentId || defaultPatient?.appointmentId || defaultPatient?.id || ''
  );
  const [selectedAptStatus, setSelectedAptStatus] = useState(
    defaultPatient?.status || ''
  );
  const [patientName, setPatientName] = useState(
    editPrescription?.patientName || defaultPatient?.patientName || ''
  );
  const [uhid, setUhid] = useState(
    editPrescription?.uhid || defaultPatient?.uhid || ''
  );
  const [age, setAge] = useState(
    editPrescription?.age || defaultPatient?.age || ''
  );
  const [gender, setGender] = useState(
    editPrescription?.gender || defaultPatient?.gender || ''
  );
  const [phone, setPhone] = useState(
    editPrescription?.phone || defaultPatient?.phone || ''
  );

  // Patient Queue Search & Selection State
  const [patientSearchQuery, setPatientSearchQuery] = useState(
    editPrescription?.patientName || defaultPatient?.patientName || ''
  );
  const [showPatientDropdown, setShowPatientDropdown] = useState(false);
  const patientDropdownRef = useRef(null);

  // Close patient dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (patientDropdownRef.current && !patientDropdownRef.current.contains(e.target)) {
        setShowPatientDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced server-side appointment search when typing a query
  useEffect(() => {
    if (isEdit || !showPatientDropdown) return undefined;
    const q = patientSearchQuery.trim();
    if (q.length < 2) {
      setSearchedAppointments(null);
      return undefined;
    }
    let active = true;
    const timer = setTimeout(() => {
      doctorService
        .getDoctorAppointments({ date: 'all', search: q, pageSize: 25, sort: 'desc' })
        .then((res) => {
          if (active && res?.success && Array.isArray(res.appointments)) {
            setSearchedAppointments(res.appointments);
          }
        })
        .catch(() => { });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [patientSearchQuery, showPatientDropdown, isEdit]);

  // Merge store appointments (live statuses), modal appointments, and live search results
  const mergedAppointments = useMemo(() => {
    const map = new Map();
    const addList = (list) => {
      if (!Array.isArray(list)) return;
      list.forEach((apt) => {
        if (!apt) return;
        const key = String(apt.appointmentId || apt.id || '');
        if (!key) return;
        const existing = map.get(key);
        map.set(key, existing ? { ...existing, ...apt } : apt);
      });
    };
    addList(modalAppointments);
    addList(searchedAppointments);
    addList(appointments);
    return Array.from(map.values());
  }, [appointments, modalAppointments, searchedAppointments]);

  // Filter appointments by search query
  const filteredAppointments = useMemo(() => {
    const q = patientSearchQuery.trim().toLowerCase();
    if (!q) return mergedAppointments;
    return mergedAppointments.filter((apt) => {
      const name = (apt.patientName || '').toLowerCase();
      const u = (apt.uhid || '').toLowerCase();
      const p = (apt.phone || '').toLowerCase();
      return name.includes(q) || u.includes(q) || p.includes(q);
    });
  }, [mergedAppointments, patientSearchQuery]);

  // Fallback list of registered patients from existing prescriptions (when no appointment row is matched)
  const knownPatientsFromRx = useMemo(() => {
    const aptPatientIds = new Set(
      mergedAppointments
        .map((a) => Number(a.patientId ?? a.PatientId))
        .filter((n) => Number.isInteger(n) && n > 0)
    );
    const seen = new Map();
    (prescriptions || []).forEach((rx) => {
      const numId = Number(rx?.patientId);
      if (!Number.isInteger(numId) || numId <= 0 || aptPatientIds.has(numId) || seen.has(numId)) {
        return;
      }
      seen.set(numId, {
        patientId: String(numId),
        patientName: rx.patientName || `Patient #${numId}`,
        uhid: rx.uhid || '',
        age: rx.age || 45,
        gender: rx.gender || 'Male',
        phone: rx.phone || '',
      });
    });
    const q = patientSearchQuery.trim().toLowerCase();
    const list = Array.from(seen.values());
    if (!q) return list.slice(0, 10);
    return list.filter(
      (p) =>
        p.patientName.toLowerCase().includes(q) ||
        p.uhid.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q)
    );
  }, [prescriptions, mergedAppointments, patientSearchQuery]);

  const parseNumericVital = (val) => {
    if (val === undefined || val === null || val === '') return '';
    const match = String(val).match(/[\d.]+/);
    return match ? match[0] : '';
  };

  const handleSelectQueueAppointment = (apt) => {
    // apt.id is the appointment id, never the patient id.
    setPatientId(apt.patientId || '');
    setAppointmentId(apt.id || '');
    setPatientName(apt.patientName || '');
    setPatientSearchQuery(apt.patientName || '');
    setUhid(apt.uhid || ''); // the real UHID, or empty (the database fills it from the patient record)
    setAge(apt.age || '');
    setGender(apt.gender || '');
    setPhone(apt.phone || '');
    setErrorMessage('');
    if (apt.chiefComplaints) {
      setDiagnosis(apt.chiefComplaints);
      setChiefComplaints(apt.chiefComplaints);
    }
    if (apt.vitals) {
      if (apt.vitals.bp) setVitalsBp(apt.vitals.bp);
      if (apt.vitals.pulse) setVitalsPulse(parseNumericVital(apt.vitals.pulse));
      if (apt.vitals.spo2) setVitalsSpo2(parseNumericVital(apt.vitals.spo2));
      if (apt.vitals.temp) setVitalsTemp(parseNumericVital(apt.vitals.temp));
      if (apt.vitals.weight) setVitalsWeight(parseNumericVital(apt.vitals.weight));
      if (apt.vitals.height) setVitalsHeight(parseNumericVital(apt.vitals.height));
      if (apt.vitals.bmi) setVitalsBmi(parseNumericVital(apt.vitals.bmi));
      if (apt.vitals.rbs) setVitalsRbs(parseNumericVital(apt.vitals.rbs));
      setShowVitals(true);
    }
    setShowPatientDropdown(false);
  };

  const handleSelectKnownPatient = (pat) => {
    setPatientId(String(pat.patientId));
    setAppointmentId('');
    setSelectedAptStatus('');
    setPatientName(pat.patientName || '');
    setPatientSearchQuery(pat.patientName || '');
    setUhid(pat.uhid || '');
    setAge(pat.age || 45);
    setGender(pat.gender || 'Male');
    setPhone(pat.phone || '');
    setErrorMessage('');
    setShowPatientDropdown(false);
  };

  const handleClearSelectedPatient = () => {
    setPatientId('');
    setAppointmentId('');
    setSelectedAptStatus('');
    setPatientName('');
    setPatientSearchQuery('');
    setUhid('');
    setPhone('');
    setErrorMessage('');
    setShowPatientDropdown(true);
  };

  const handlePatientSearchChange = (e) => {
    const val = e.target.value;
    setPatientSearchQuery(val);
    setPatientName(val);
    if (!isEdit) {
      setShowPatientDropdown(true);
    }
  };

  // Clinical Fields
  const [category, setCategory] = useState(() =>
    editPrescription?.category ||
    resolvePrescriptionCategory(
      activeDoctor?.department || activeDoctor?.specialization,
      prescriptionOptions?.categories
    )
  );
  const [priority, setPriority] = useState(
    editPrescription?.priority || 'Normal'
  );
  const [adviceLanguage, setAdviceLanguage] = useState(
    editPrescription?.adviceLanguage || 'English'
  );
  const [amendmentNote, setAmendmentNote] = useState(
    editPrescription?.amendmentNote || ''
  );
  const [diagnosis, setDiagnosis] = useState(
    editPrescription?.diagnosis || defaultPatient?.chiefComplaints || 'Essential Hypertension (ICD-10: I10)'
  );
  const [chiefComplaints, setChiefComplaints] = useState(
    editPrescription?.chiefComplaints || defaultPatient?.chiefComplaints || ''
  );
  const [clinicalObservations, setClinicalObservations] = useState(
    editPrescription?.clinicalObservations || defaultPatient?.clinicalObservations || ''
  );

  // Vitals
  const [showVitals, setShowVitals] = useState(false);
  const [vitalsBp, setVitalsBp] = useState(editPrescription?.vitalsBp || defaultPatient?.vitals?.bp || '');
  const [vitalsPulse, setVitalsPulse] = useState(editPrescription?.vitalsPulse || defaultPatient?.vitals?.pulse || '');
  const [vitalsSpo2, setVitalsSpo2] = useState(editPrescription?.vitalsSpo2 || defaultPatient?.vitals?.spo2 || '');
  const [vitalsTemp, setVitalsTemp] = useState(editPrescription?.vitalsTemp || defaultPatient?.vitals?.temp || '');
  const [vitalsWeight, setVitalsWeight] = useState(editPrescription?.vitalsWeight || defaultPatient?.vitals?.weight || '');
  const [vitalsHeight, setVitalsHeight] = useState(editPrescription?.vitalsHeight || defaultPatient?.vitals?.height || '');
  const [vitalsBmi, setVitalsBmi] = useState(editPrescription?.vitalsBmi || defaultPatient?.vitals?.bmi || '');
  const [vitalsRbs, setVitalsRbs] = useState(editPrescription?.vitalsRbs || defaultPatient?.vitals?.rbs || '');

  // Medicines & Orders
  const [medicines, setMedicines] = useState(
    editPrescription?.medicines ? editPrescription.medicines.map((m) => ({ ...m })) : []
  );
  const [generalAdvice, setGeneralAdvice] = useState(
    editPrescription?.generalAdvice || 'Maintain low-salt diet (<4g/day). 30 mins brisk walking. Regular hydration.'
  );
  const [investigations, setInvestigations] = useState(
    editPrescription?.investigations || ''
  );
  const [followUpDate, setFollowUpDate] = useState(
    editPrescription?.followUpDate || '30 Days (Review BP log)'
  );

  // Submission & Validation States
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Dropdown options
  const categoryOptions = prescriptionOptions?.categories || [
    'Cardiology',
    'Endocrine & Diabetes',
    'General Medicine',
    'Nephrology',
    'Orthopedics',
    'Pulmonology',
    'Gastroenterology',
    'Neurology',
  ];

  const priorityOptions = ['Low', 'Normal', 'Emergency'];
  const languageOptions = ['English', 'Hindi', 'Bengali', 'Telugu', 'Tamil', 'Kannada', 'Marathi', 'Gujarati'];
  const genderOptions = prescriptionOptions?.genders || ['Male', 'Female', 'Other'];

  // Quick Diagnosis suggestions
  const diagnosisSuggestions = [
    'Essential Hypertension (ICD-10: I10)',
    'Type 2 Diabetes Mellitus (ICD-10: E11.9)',
    'Coronary Artery Disease - Chronic Angina',
    'Mixed Dyslipidemia / Hypercholesterolemia',
    'Acute Upper Respiratory Infection & Bronchitis',
    'Gastroesophageal Reflux Disease (GERD)',
    'Bilateral Knee Osteoarthritis (Grade II)',
    'Heart Failure with reduced EF (Compensated)',
  ];

  // Quick Dietary / Lifestyle Advice
  const lifestyleSuggestions = [
    'Low-sodium diet (<3g/day)',
    'Diabetic low-carb meal plan',
    '30 minutes brisk daily walking',
    'Adequate hydration (2.5L water/day)',
    'Avoid NSAID painkillers & alcohol',
    'Maintain daily morning BP & blood sugar log',
  ];

  // Quick Investigation Tests
  const investigationOptions = [
    'Lipid Profile (Fasting)',
    'HbA1c & Fasting Blood Glucose',
    'ECG 12-Lead Baseline',
    'Serum Creatinine & Electrolytes',
    'Complete Blood Count (CBC)',
    '2D Echocardiogram with Doppler',
    'Liver Function Test (LFT)',
    'Urine Microalbumin / Creatinine Ratio',
  ];

  // Follow-up durations
  const followUpPills = ['3 Days', '1 Week', '15 Days', '30 Days', '60 Days', 'SOS / As Needed'];

  // Handle selecting an appointment from queue
  const handleSelectPatient = (e) => {
    const pId = e.target.value;
    setPatientId(pId);
    if (!pId) return;

    const apt = appointments.find((a) => a.patientId === pId || a.id === pId);
    if (apt) {
      setAppointmentId(apt.id || '');
      setPatientName(apt.patientName || '');
      setUhid(apt.uhid || ''); // the real UHID, or empty (the database fills it from the patient record)
      setAge(apt.age || '');
      setGender(apt.gender || '');
      setPhone(apt.phone || '+91 98450 12345');
      if (apt.chiefComplaints) {
        setDiagnosis(apt.chiefComplaints);
        setChiefComplaints(apt.chiefComplaints);
      }
      if (apt.vitals) {
        if (apt.vitals.bp) setVitalsBp(apt.vitals.bp);
        if (apt.vitals.pulse) setVitalsPulse(apt.vitals.pulse);
        if (apt.vitals.spo2) setVitalsSpo2(apt.vitals.spo2);
        if (apt.vitals.temp) setVitalsTemp(apt.vitals.temp);
        if (apt.vitals.weight) setVitalsWeight(apt.vitals.weight);
        if (apt.vitals.height) setVitalsHeight(apt.vitals.height);
        if (apt.vitals.bmi) setVitalsBmi(apt.vitals.bmi);
        if (apt.vitals.rbs) setVitalsRbs(apt.vitals.rbs);
        setShowVitals(true);
      }
    }
  };

  const handleGenerateUhid = () => {
    setUhid(`LH-2026-${Math.floor(1000 + Math.random() * 9000)}`);
  };

  const handleToggleInvestigation = (test) => {
    const list = investigations
      ? investigations.split(', ').map((s) => s.trim()).filter(Boolean)
      : [];
    if (list.includes(test)) {
      setInvestigations(list.filter((t) => t !== test).join(', '));
    } else {
      setInvestigations([...list, test].join(', '));
    }
  };

  const handleAppendLifestyle = (item) => {
    if (!generalAdvice.includes(item)) {
      setGeneralAdvice((prev) => (prev ? `${prev}. ${item}` : item));
    }
  };

  const handleSubmit = async (e, overrideAllergy = false) => {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
    if (!patientName.trim()) {
      setErrorMessage('Patient Name is required.');
      return;
    }

    if (!diagnosis.trim()) {
      setErrorMessage('Clinical Diagnosis / Medical Indication is required.');
      return;
    }

    const validMedicines = (medicines || []).filter(
      (m) => Boolean((m.drugName && m.drugName.trim()) || m.medicineId || m.MedicineId)
    );
    const hasInvestigations = Boolean(investigations && investigations.trim());

    if (validMedicines.length === 0 && !hasInvestigations) {
      setErrorMessage('At least one medicine or lab order is required to issue a prescription.');
      return;
    }

    const missingIdMeds = validMedicines.filter((m) => {
      const medId = Number(m.MedicineId ?? m.medicineId ?? m.id);
      return !Number.isInteger(medId) || medId <= 0;
    });
    if (missingIdMeds.length > 0) {
      setErrorMessage(
        `Every medicine must be selected from the live database inventory (MedicineId missing for: ${missingIdMeds
          .map((m) => m.drugName || m.name || 'item')
          .join(', ')}).`
      );
      return;
    }

    // The database saves a prescription only for a registered patient (it needs the patient id).
    // A name typed by hand has no id, so stop here with a clear message instead of a server error.
    const regPatId = Number(patientId);
    if (!isEdit && !(Number.isInteger(regPatId) && regPatId > 0)) {
      setErrorMessage('Select the patient from the queue. A walk-in patient must be registered first.');
      return;
    }

    setErrorMessage('');
    setAllergyAlert(null);

    const numericAptId = Number(appointmentId);
    const hasNumericAptId = Number.isInteger(numericAptId) && numericAptId > 0;
    const numericPatId = Number(patientId);
    const hasNumericPatId = Number.isInteger(numericPatId) && numericPatId > 0;

    if (!isEdit && !hasNumericPatId) {
      setErrorMessage(
        'Please select a registered patient from the queue. Walk-in patients must be registered first before issuing a prescription.'
      );
      return;
    }

    setIsSubmitting(true);

    try {
      // Ensure linked appointment is In Consultation or Completed before creating prescription
      if (!isEdit && hasNumericAptId) {
        let linkedApt =
          mergedAppointments.find(
            (a) => Number(a.appointmentId || a.id) === numericAptId
          ) || null;

        if (!linkedApt) {
          try {
            const aptRes = await doctorService.getDoctorAppointmentById(numericAptId);
            linkedApt = aptRes?.data || null;
          } catch {
            // If lookup fails, let backend validate appointment ownership/existence
          }
        }

        const aptStatus = linkedApt?.status || selectedAptStatus || '';
        const statusLower = String(aptStatus).trim().toLowerCase();

        if (['cancelled', 'canceled', 'noshow', 'no-show', 'no show'].includes(statusLower)) {
          setErrorMessage(
            `Cannot issue prescription: Appointment #${numericAptId} is ${aptStatus}. Select an active appointment instead.`
          );
          setIsSubmitting(false);
          return;
        }

        if (
          linkedApt &&
          statusLower !== 'in consultation' &&
          statusLower !== 'in-consultation' &&
          statusLower !== 'completed'
        ) {
          try {
            await updateAppointmentStatus(numericAptId, 'In Consultation');
            setSelectedAptStatus('In Consultation');
            setModalAppointments((prev) =>
              prev.map((a) =>
                Number(a.appointmentId || a.id) === numericAptId
                  ? { ...a, status: 'In Consultation' }
                  : a
              )
            );
          } catch (statusErr) {
            // Re-verify in case server status was already In Consultation or Completed
            let resolvedOk = false;
            try {
              const fresh = await doctorService.getDoctorAppointmentById(numericAptId);
              const freshStatus = String(fresh?.data?.status || '').trim().toLowerCase();
              if (
                freshStatus === 'in consultation' ||
                freshStatus === 'in-consultation' ||
                freshStatus === 'completed'
              ) {
                resolvedOk = true;
                setSelectedAptStatus(fresh.data.status);
              }
            } catch {
              // ignore lookup failure
            }
            if (!resolvedOk) {
              throw statusErr;
            }
          }
        }
      }

      // Build structured labs list, preserving metadata from editPrescription.labs when available
      const existingLabsMap = new Map(
        (editPrescription?.labs || []).map((l) => [
          String(l.labName || l.diagnosisLab || '').trim().toLowerCase(),
          l,
        ])
      );
      const parsedLabs = (investigations || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((name) => {
          const prev = existingLabsMap.get(name.toLowerCase());
          return {
            diagnosisLab: name,
            priority: prev?.priority || 'Routine',
            testCode: prev?.testCode || '',
            instructions: prev?.instructions || 'Collect blood sample',
          };
        });

      const payload = {
        ...(isEdit
          ? {}
          : {
            patientId: hasNumericPatId ? numericPatId : undefined,
            appointmentId: hasNumericAptId ? numericAptId : undefined,
            overrideAllergyWarning: Boolean(overrideAllergy),
          }),
        patientName: patientName.trim(),
        uhid: uhid.trim() || undefined,
        age: age !== '' && age !== null && age !== undefined ? Number(age) : undefined,
        gender: gender || undefined,
        phone: phone.trim() || undefined,
        category: category || 'General Medicine',
        priority: priority || 'Normal',
        diagnosis: diagnosis.trim(),
        chiefComplaints: chiefComplaints.trim() || undefined,
        clinicalObservations: clinicalObservations.trim() || undefined,
        vitalsBp: vitalsBp || undefined,
        vitalsPulse: vitalsPulse || undefined,
        vitalsSpo2: vitalsSpo2 || undefined,
        vitalsTemp: vitalsTemp || undefined,
        vitalsWeight: vitalsWeight || undefined,
        vitalsHeight: vitalsHeight || undefined,
        vitalsBmi: vitalsBmi || undefined,
        vitalsRbs: vitalsRbs || undefined,
        medicines: validMedicines,
        labs: parsedLabs,
        generalAdvice: generalAdvice.trim(),
        adviceLanguage: adviceLanguage || 'English',
        followUpDate: followUpDate.trim() || '15 Days',
        ...(isEdit
          ? {
            amendmentNote: amendmentNote.trim() || 'Prescription modified by doctor',
          }
          : {}),
      };

      if (isEdit) {
        await updatePrescription(editPrescription.id, payload);
      } else {
        let keyToSend = idempotencyKey;
        if (overrideAllergy) {
          keyToSend = generateIdempotencyKey();
          setIdempotencyKey(keyToSend);
        }
        // Same as the Consultation page: writing a prescription starts the consultation.
        // The database saves a prescription only for an appointment that is In Consultation or Completed.
        if (hasNumericAptId) {
          const apt = appointments.find((a) => String(a.appointmentId ?? a.id) === String(numericAptId));
          if (apt && WAITING_STATUSES.includes(apt.status)) {
            await updateAppointmentStatus(numericAptId, 'In Consultation');
          }
        }
        await createPrescription(payload, keyToSend);
      }

      onClose();
    } catch (err) {
      if (err.allergyWarning || err.status === 409) {
        setAllergyAlert({
          message: err.message || 'Patient allergy detected for one of the prescribed medicines.',
          matchedMedicine: err.matchedMedicine || '',
        });
      } else {
        setErrorMessage(err.message || 'Failed to save prescription. Please review form entries.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
        />

        {/* Modal Window */}
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 16 }}
          transition={{ type: 'spring', damping: 26, stiffness: 320 }}
          className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-slate-100 z-10 my-6 flex flex-col max-h-[92vh] overflow-hidden"
        >
          {/* Pinned Sticky Header */}
          <div className="flex items-center justify-between p-5 border-b border-slate-100 bg-white shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-teal-50 border border-teal-100 flex items-center justify-center text-teal-800 shadow-2xs">
                <Pill className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-extrabold text-slate-900">
                    {isEdit ? `Edit Prescription (${editPrescription.rxNumber || editPrescription.id})` : 'New Prescription'}
                  </h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                    {activeDoctor?.name || 'Dr. Doctor'}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Formulary-verified digital prescription with official institutional letterhead & digital signature
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="w-8 h-8 rounded-xl flex items-center justify-center hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Validation Error Banner (names field as per HTTP 422 spec) */}
          {errorMessage && (
            <div className="mx-6 mt-4 p-3.5 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-2.5 text-xs text-rose-800 shrink-0">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span className="font-semibold">{errorMessage}</span>
            </div>
          )}

          {/* Allergy Warning Confirmation Box (HTTP 409 spec) */}
          {allergyAlert && (
            <div className="mx-6 mt-4 p-4 bg-amber-50 border-2 border-amber-300 rounded-2xl flex flex-col gap-2.5 text-xs text-amber-950 shrink-0 shadow-sm">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                <span className="font-bold text-sm text-amber-900">Patient Drug Allergy Warning</span>
              </div>
              <p className="text-amber-900 font-medium leading-relaxed">
                {allergyAlert.message}
              </p>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleSubmit(null, true)}
                  className="px-3.5 py-1.5 bg-amber-700 hover:bg-amber-800 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer shadow-xs"
                >
                  Confirm & Override Allergy Warning
                </button>
                <button
                  type="button"
                  onClick={() => setAllergyAlert(null)}
                  className="px-3.5 py-1.5 text-xs text-amber-800 font-bold hover:bg-amber-100 rounded-xl transition-colors cursor-pointer"
                >
                  Change Medications
                </button>
              </div>
            </div>
          )}

          {/* Scrollable Form Body */}
          <form id="rx-form" onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5 flex-1">
            {/* If Edit Mode: Status & Amendment Note */}
            {isEdit && (
              <div className="p-4 bg-amber-50/80 rounded-2xl border border-amber-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-amber-700" />
                    <span>Prescription Amendment</span>
                  </span>
                  <span className="text-[10px] text-amber-700 font-mono font-bold">
                    Audit Tracking Enabled
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-amber-900 uppercase mb-1">
                      Amendment Note / Clinical Revision Reason *
                    </label>
                    <input
                      type="text"
                      required={isEdit}
                      value={amendmentNote}
                      onChange={(e) => setAmendmentNote(e.target.value)}
                      placeholder="e.g. Dose altered following review of blood pressure log"
                      className="w-full px-3 py-2 bg-white border border-amber-300 rounded-xl text-xs text-slate-900 focus:ring-2 focus:ring-teal-700 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 1. Patient Demographics Section */}
            <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-teal-700" />
                  <span>1. Patient Identification</span>
                </span>
                <span className="text-[10px] text-slate-400 font-mono">
                  OPD & Outpatient Registry
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                {/* Patient Full Name with Live Queue Search */}
                <div className="col-span-full relative" ref={patientDropdownRef}>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[10px] font-bold text-slate-600 uppercase">
                      Patient Full Name *
                    </label>
                    {!isEdit && (
                      <button
                        type="button"
                        onClick={() => setShowPatientDropdown((prev) => !prev)}
                        className="text-[9px] text-teal-700 hover:text-teal-900 font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <span>
                          {loadingQueue
                            ? 'Loading queue...'
                            : `Queue: ${mergedAppointments.length} appointment${mergedAppointments.length === 1 ? '' : 's'}`}
                        </span>
                        <ChevronDown className={`w-3 h-3 transition-transform ${showPatientDropdown ? 'rotate-180' : ''}`} />
                      </button>
                    )}
                  </div>

                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={patientSearchQuery}
                      onChange={handlePatientSearchChange}
                      onFocus={() => {
                        if (!isEdit) setShowPatientDropdown(true);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (!isEdit && showPatientDropdown && filteredAppointments.length > 0) {
                            handleSelectQueueAppointment(filteredAppointments[0]);
                          }
                        }
                      }}
                      placeholder="Search registered patient by name, UHID (e.g. PAT000028), or phone..."
                      className="w-full pl-3.5 pr-9 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:ring-2 focus:ring-teal-700 focus:outline-none"
                    />
                    <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>

                  {/* Selected Registered Patient / Appointment Indicator */}
                  {!isEdit && (
                    <div className="mt-1.5 flex items-center justify-between gap-2 flex-wrap">
                      {Number.isInteger(Number(patientId)) && Number(patientId) > 0 ? (
                        <div className="flex items-center gap-2 flex-wrap text-[10px]">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 font-bold">
                            Linked Patient #{patientId}
                            {uhid ? ` • ${uhid}` : ''}
                          </span>
                          {Number.isInteger(Number(appointmentId)) && Number(appointmentId) > 0 && (
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-bold ${['cancelled', 'canceled', 'noshow', 'no-show', 'no show'].includes(
                                String(selectedAptStatus || '').toLowerCase()
                              )
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-slate-100 text-slate-700 border-slate-200'
                                }`}
                            >
                              Appt #{appointmentId}
                              {selectedAptStatus ? ` (${selectedAptStatus})` : ''}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[10px] font-medium text-amber-700">
                          Select a registered patient from the queue dropdown above (walk-in patients must be registered first).
                        </span>
                      )}
                      {(patientId || appointmentId) && (
                        <button
                          type="button"
                          onClick={handleClearSelectedPatient}
                          className="text-[10px] font-bold text-slate-500 hover:text-rose-600 transition-colors cursor-pointer"
                        >
                          Change patient
                        </button>
                      )}
                    </div>
                  )}

                  {/* Dropdown for Queue Search Results & Registered Patients */}
                  {!isEdit && showPatientDropdown && (
                    <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl z-40 max-h-60 overflow-y-auto divide-y divide-slate-100">
                      {filteredAppointments.length > 0 ? (
                        filteredAppointments.map((apt) => {
                          const aptKey = String(apt.appointmentId || apt.id);
                          const isSelected = Boolean(appointmentId) && String(appointmentId) === aptKey;
                          const isCancelled = ['cancelled', 'canceled', 'noshow', 'no-show', 'no show'].includes(
                            String(apt.status || '').toLowerCase()
                          );
                          return (
                            <button
                              key={aptKey}
                              type="button"
                              onClick={() => handleSelectQueueAppointment(apt)}
                              className={`w-full text-left px-3.5 py-2.5 text-xs hover:bg-teal-50 flex items-center justify-between gap-2 transition-colors cursor-pointer ${isSelected ? 'bg-teal-50/80' : ''
                                }`}
                            >
                              <div className="min-w-0">
                                <span className="font-bold text-slate-900 block truncate">
                                  {apt.patientName}
                                </span>
                                <span className="text-[10px] text-slate-500 font-mono block truncate">
                                  UHID: {apt.uhid || 'N/A'} • {apt.appointmentDate || 'Today'} • {apt.slotTime || apt.appointmentTime || ''}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {apt.status && (
                                  <span
                                    className={`text-[9px] font-bold px-2 py-0.5 rounded border ${isCancelled
                                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                                      : apt.status === 'In Consultation' || apt.status === 'Completed'
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : 'bg-amber-50 text-amber-800 border-amber-200'
                                      }`}
                                  >
                                    {apt.status}
                                  </span>
                                )}
                                <span className="text-[9px] font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                                  {isSelected ? 'Selected' : 'Select'}
                                </span>
                              </div>
                            </button>
                          );
                        })
                      ) : knownPatientsFromRx.length === 0 ? (
                        <div className="p-3 text-center text-xs text-slate-500">
                          No registered appointment or patient matched "{patientSearchQuery}". Walk-in patients must be registered at Reception/Admin first.
                        </div>
                      ) : null}

                      {knownPatientsFromRx.length > 0 && (
                        <>
                          <div className="px-3.5 py-1.5 bg-slate-50 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                            Registered Patients (From Recent Prescriptions)
                          </div>
                          {knownPatientsFromRx.map((pat) => {
                            const isSelected = !appointmentId && String(patientId) === String(pat.patientId);
                            return (
                              <button
                                key={`rx-pat-${pat.patientId}`}
                                type="button"
                                onClick={() => handleSelectKnownPatient(pat)}
                                className={`w-full text-left px-3.5 py-2.5 text-xs hover:bg-teal-50 flex items-center justify-between transition-colors cursor-pointer ${isSelected ? 'bg-teal-50/80' : ''
                                  }`}
                              >
                                <div>
                                  <span className="font-bold text-slate-900 block">
                                    {pat.patientName}
                                  </span>
                                  <span className="text-[10px] text-slate-500 font-mono">
                                    Patient #{pat.patientId} {pat.uhid ? `• UHID: ${pat.uhid}` : ''}
                                  </span>
                                </div>
                                <span className="text-[9px] font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                                  {isSelected ? 'Selected' : 'Select'}
                                </span>
                              </button>
                            );
                          })}
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* UHID */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[10px] font-bold text-slate-600 uppercase">
                      UHID Number
                    </label>
                    <button
                      type="button"
                      onClick={handleGenerateUhid}
                      className="text-[9px] font-bold text-teal-700 hover:underline"
                    >
                      Auto
                    </button>
                  </div>
                  <input
                    type="text"
                    value={uhid}
                    onChange={(e) => setUhid(e.target.value)}
                    placeholder="LH-2026-0045 (Optional)"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono font-bold text-teal-900 focus:ring-2 focus:ring-teal-700 focus:outline-none"
                  />
                </div>

                {/* Age */}
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                    Age (Years)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="120"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:ring-2 focus:ring-teal-700 focus:outline-none"
                  />
                </div>

                {/* Gender */}
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                    Gender
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:ring-2 focus:ring-teal-700 focus:outline-none"
                  >
                    <option value="">Select</option>
                    {genderOptions.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Phone */}
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                    Contact Phone
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98450 12345"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:ring-2 focus:ring-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              {/* Collapsible Vitals Strip */}
              <div className="pt-2 border-t border-slate-200/80">
                <button
                  type="button"
                  onClick={() => setShowVitals(!showVitals)}
                  className="flex items-center gap-1.5 text-xs font-bold text-teal-800 hover:text-teal-950 transition-colors cursor-pointer"
                >
                  <Activity className="w-3.5 h-3.5" />
                  <span>Clinical Vitals Record</span>
                  {showVitals ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  <span className="text-[10px] font-normal text-slate-400">
                    {vitalsBp || vitalsPulse ? `(BP: ${vitalsBp || '-'}, HR: ${vitalsPulse || '-'})` : '(Optional)'}
                  </span>
                </button>

                {showVitals && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3">
                    <div>
                      <label className="text-[9px] font-bold text-slate-500 uppercase block mb-1">BP (mmHg)</label>
                      <input
                        type="text"
                        value={vitalsBp}
                        onChange={(e) => setVitalsBp(e.target.value)}
                        placeholder="120/80"
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-bold text-slate-500 uppercase block mb-1">Pulse (bpm)</label>
                      <input
                        type="number"
                        value={vitalsPulse}
                        onChange={(e) => setVitalsPulse(e.target.value)}
                        placeholder="72"
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-bold text-slate-500 uppercase block mb-1">SpO2 (%)</label>
                      <input
                        type="number"
                        value={vitalsSpo2}
                        onChange={(e) => setVitalsSpo2(e.target.value)}
                        placeholder="98"
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-bold text-slate-500 uppercase block mb-1">Temp (°F)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={vitalsTemp}
                        onChange={(e) => setVitalsTemp(e.target.value)}
                        placeholder="98.6"
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-bold text-slate-500 uppercase block mb-1">Weight (kg)</label>
                      <input
                        type="number"
                        value={vitalsWeight}
                        onChange={(e) => setVitalsWeight(e.target.value)}
                        placeholder="70"
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-bold text-slate-500 uppercase block mb-1">Height (cm)</label>
                      <input
                        type="number"
                        value={vitalsHeight}
                        onChange={(e) => setVitalsHeight(e.target.value)}
                        placeholder="170"
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-bold text-slate-500 uppercase block mb-1">BMI</label>
                      <input
                        type="number"
                        step="0.1"
                        value={vitalsBmi}
                        onChange={(e) => setVitalsBmi(e.target.value)}
                        placeholder="24.2"
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-bold text-slate-500 uppercase block mb-1">RBS (mg/dL)</label>
                      <input
                        type="number"
                        value={vitalsRbs}
                        onChange={(e) => setVitalsRbs(e.target.value)}
                        placeholder="110"
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-mono"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 2. Medications & Dosage Builder (RxQuickAdd) */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Pill className="w-3.5 h-3.5 text-teal-700" />
                  <span>2. Prescribed Medication ({medicines.length})</span>
                </label>
                <span className="text-[10px] text-teal-700 font-bold bg-teal-50 px-2 py-0.5 rounded-full border border-teal-200">
                  Formulary Verified
                </span>
              </div>

              <RxQuickAdd
                medicines={medicines}
                onChange={setMedicines}
                category={category}
                onApplyPreset={(preset) => {
                  if (preset.chiefComplaints && !chiefComplaints) {
                    setChiefComplaints(preset.chiefComplaints);
                  }
                  if (preset.generalAdvice) {
                    setGeneralAdvice(preset.generalAdvice);
                  }
                  if (Array.isArray(preset.diagnoses) && preset.diagnoses.length > 0) {
                    const names = preset.diagnoses
                      .map((d) => d.diagnosisName || d.diagnosis)
                      .filter(Boolean);
                    if (names.length > 0) {
                      setDiagnosis(names.join(', '));
                    }
                  }
                }}
              />
            </div>

            {/* 3. Lifestyle & Dietary Instructions */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Heart className="w-3.5 h-3.5 text-teal-700" />
                  <span>3. Dietary Instructions</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Language:</span>
                  <select
                    value={adviceLanguage}
                    onChange={(e) => setAdviceLanguage(e.target.value)}
                    className="px-2 py-0.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-teal-800 focus:ring-1 focus:ring-teal-700 focus:outline-none"
                  >
                    {languageOptions.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <textarea
                rows={2}
                value={generalAdvice}
                onChange={(e) => setGeneralAdvice(e.target.value)}
                placeholder="Enter customized patient lifestyle guidelines..."
                className="w-full p-3 bg-white border border-slate-200 rounded-2xl text-xs text-slate-800 focus:ring-2 focus:ring-teal-700 focus:outline-none"
              />

              <div className="flex items-center gap-2">
                <label className="text-[10px] font-bold text-slate-400 uppercase shrink-0">
                  Add Advice:
                </label>
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) {
                      handleAppendLifestyle(e.target.value);
                    }
                  }}
                  className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:ring-1 focus:ring-teal-700 focus:outline-none max-w-full"
                >
                  <option value="">Select advice to add...</option>
                  {lifestyleSuggestions.map((adv, idx) => (
                    <option key={idx} value={adv}>
                      {generalAdvice.includes(adv) ? `✓ ${adv}` : `+ ${adv}`}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 4. Clinical Diagnosis & Department */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-teal-700" />
                  <span>4. Clinical Diagnosis *</span>
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Specialty:</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-teal-800 focus:ring-1 focus:ring-teal-700 focus:outline-none"
                  >
                    {categoryOptions.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>

                  <span className="text-[10px] font-bold text-slate-500 uppercase ml-1">Priority:</span>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-teal-800 focus:ring-1 focus:ring-teal-700 focus:outline-none"
                  >
                    {priorityOptions.map((pr) => (
                      <option key={pr} value={pr}>
                        {pr}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <input
                type="text"
                required
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                placeholder="e.g. Primary Essential Hypertension, Dyslipidemia, Post-PTCA..."
                className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-2xl text-xs font-bold text-slate-900 focus:ring-2 focus:ring-teal-700 focus:outline-none"
              />

              {/* Quick Diagnosis Suggestion Dropdown */}
              <div className="flex items-center gap-2 pt-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase shrink-0">
                  Quick Chips:
                </label>
                <select
                  value={diagnosisSuggestions.includes(diagnosis) ? diagnosis : ''}
                  onChange={(e) => {
                    if (e.target.value) setDiagnosis(e.target.value);
                  }}
                  className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:ring-1 focus:ring-teal-700 focus:outline-none max-w-full"
                >
                  <option value="">Select a common diagnosis...</option>
                  {diagnosisSuggestions.map((item, idx) => (
                    <option key={idx} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                    Chief Complaints
                  </label>
                  <input
                    type="text"
                    value={chiefComplaints}
                    onChange={(e) => setChiefComplaints(e.target.value)}
                    placeholder="e.g. Chest pain, exertional dyspnea..."
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:ring-2 focus:ring-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                    Clinical Observations
                  </label>
                  <input
                    type="text"
                    value={clinicalObservations}
                    onChange={(e) => setClinicalObservations(e.target.value)}
                    placeholder="e.g. BP high, chest clear..."
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 focus:ring-2 focus:ring-teal-700 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* 5. Recommended Investigations & Lab Tests */}
            <div className="space-y-2 pt-2">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-teal-700" />
                <span>5. Medical Tests & Investigations</span>
              </label>

              <input
                type="text"
                value={investigations}
                onChange={(e) => setInvestigations(e.target.value)}
                placeholder="e.g. Fasting Lipid Profile, HbA1c, ECG 12-lead..."
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-2xl text-xs text-slate-800 focus:ring-2 focus:ring-teal-700 focus:outline-none"
              />

              <div className="flex items-center gap-2">
                <label className="text-[10px] font-bold text-slate-400 uppercase shrink-0">
                  Quick Tests:
                </label>
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) {
                      handleToggleInvestigation(e.target.value);
                    }
                  }}
                  className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:ring-1 focus:ring-teal-700 focus:outline-none max-w-full"
                >
                  <option value="">Select test / investigation...</option>
                  {investigationOptions.map((test, idx) => {
                    const isSelected = investigations.includes(test);
                    return (
                      <option key={idx} value={test}>
                        {isSelected ? `✓ ${test}` : `+ ${test}`}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {/* 6. Follow-up Review */}
            <div className="space-y-2 pt-2">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-teal-700" />
                <span>6. Next Follow-Up Review</span>
              </label>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  placeholder="e.g. 30 Days (Review BP log and serum lipids)"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-2xl text-xs font-bold text-slate-800 focus:ring-2 focus:ring-teal-700 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Review Period:</span>
                {followUpPills.map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setFollowUpDate(`${p} Review`)}
                    className="text-[10px] px-2.5 py-1 bg-slate-100 hover:bg-teal-50 hover:text-teal-900 text-slate-700 rounded-lg border border-slate-200 font-medium cursor-pointer transition-colors"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </form>

          {/* Pinned Sticky Action Footer */}
          <div className="flex items-center justify-between p-4 px-6 border-t border-slate-100 bg-slate-50 shrink-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
              <ShieldCheck className="w-4 h-4 text-teal-700" />
              <span>Signed as <strong>{activeDoctor?.name || 'Dr. Doctor'}</strong></span>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                type="submit"
                form="rx-form"
                disabled={!patientName.trim() || isSubmitting}
                className="px-5 py-2.5 bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-xs hover:shadow-md flex items-center gap-2 transition-all cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>
                  {isSubmitting
                    ? 'Saving...'
                    : isEdit
                      ? 'Save Changes'
                      : 'Issue Official Prescription'}
                </span>
              </motion.button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
