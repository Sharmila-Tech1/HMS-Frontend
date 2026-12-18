import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useDoctorStore } from '../stores/useDoctorStore';
import { DiagnosisSelector } from '../components/consultation/DiagnosisSelector';
import { LabOrderModal } from '../components/consultation/LabOrderModal';
import { RxQuickAdd } from '../components/consultation/RxQuickAdd';
import { PrescriptionPreviewModal } from '../components/prescriptions/PrescriptionPreviewModal';
import { CheckupFilesModal } from '../components/appointments/CheckupFilesModal';
import { StatusBadge } from '../components/common/StatusBadge';
import { ICD10_DIAGNOSES, LAB_INVESTIGATIONS } from '../data/medicalDictionary';
import { resolvePrescriptionCategory } from '../../../services/prescriptionService';
import {
  Stethoscope,
  User,
  AlertTriangle,
  HeartPulse,
  FileCheck,
  TestTube2,
  Pill,
  Clock,
  CheckCircle2,
  Calendar,
  Save,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Sparkles,
  Zap,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  FileText,
  Plus,
  Trash2,
  Search,
  X,
  RotateCcw,
  Layers,
  ListFilter,
  Eye,
  Printer,
  ChevronDown,
  Info,
  Thermometer,
  Wind,
  Weight,
  Droplets,
  Heart,
  Users,
  Paperclip,
  History,
  RefreshCw,
} from 'lucide-react';

// Enhanced 1-Click Clinical OPD Templates with Specialty Icons, Subtitles & Color Theming
const CLINICAL_TEMPLATES = [
  {
    id: 'general',
    label: 'General OPD',
    badge: 'General',
    subtitle: 'Fatigue • Malaise • Paracetamol',
    icon: Stethoscope,
    badgeColor: 'bg-teal-50 text-teal-800 border-teal-200',
    iconColor: 'bg-teal-50 text-teal-700 border-teal-200',
    borderColor: 'hover:border-teal-400',
    complaints: 'General fatigue, mild body ache, and malaise for 3 days. No fever, no cough, normal appetite.',
    observations: 'Conscious, oriented, afebrile. Chest clear bilaterally, vesicular breath sounds. S1 S2 heard normal, no murmurs.',
    diagnoses: [
      { code: 'R53.83', name: 'Other fatigue and malaise', category: 'General' },
    ],
    medicines: [
      {
        drugName: 'Paracetamol',
        dosage: '650mg',
        frequency: 'SOS (As needed)',
        duration: '3 Days',
        instructions: 'Take post food if headache or body ache',
        quantity: 10,
      },
      {
        drugName: 'Multivitamin',
        dosage: '1 Tab',
        frequency: '1-0-0 (Morning)',
        duration: '15 Days',
        instructions: 'Take after breakfast with water',
        quantity: 15,
      },
    ],
    labs: ['CBC (Complete Blood Count)'],
    advice: 'Adequate hydration (2.5L/day), balanced nutritious diet, 7-8 hours sleep.',
    followUpInDays: 7,
  },
  {
    id: 'htn-cardiac',
    label: 'Cardiology & HTN',
    badge: 'Cardio',
    subtitle: 'BP 140/90 • ECG • Statin',
    icon: HeartPulse,
    badgeColor: 'bg-rose-50 text-rose-800 border-rose-200',
    iconColor: 'bg-rose-50 text-rose-700 border-rose-200',
    borderColor: 'hover:border-rose-400',
    complaints: 'Occasional morning headache, mild palpitations on exertion for 2 weeks. No chest pain, no syncope, no orthopnea.',
    observations: 'BP: 140/90 mmHg, Pulse: 78/min regular. S1 S2 heard normal, no murmurs. JVP not elevated, no pedal edema.',
    diagnoses: [
      { code: 'I10', name: 'Essential (primary) hypertension', category: 'Cardiology' },
      { code: 'E78.5', name: 'Hyperlipidemia, unspecified', category: 'Metabolic' },
    ],
    medicines: [
      {
        drugName: 'Telmisartan',
        dosage: '40mg',
        frequency: '1-0-0 (Morning)',
        duration: '30 Days',
        instructions: 'Take at fixed morning time after breakfast',
        quantity: 30,
      },
      {
        drugName: 'Atorvastatin',
        dosage: '20mg',
        frequency: '0-0-1 (Night)',
        duration: '30 Days',
        instructions: 'Take post dinner with water',
        quantity: 30,
      },
    ],
    labs: ['Lipid Profile', 'ECG 12-Lead', 'Serum Creatinine & Urea'],
    advice: 'Strict low salt diet (<2g/day), 30 mins brisk morning walk, maintain daily BP logbook, avoid stress.',
    followUpInDays: 14,
  },
  {
    id: 'fever-urti',
    label: 'Fever & Viral URTI',
    badge: 'Infectious',
    subtitle: 'Chills • Throat • Antibiotic',
    icon: Thermometer,
    badgeColor: 'bg-amber-50 text-amber-800 border-amber-200',
    iconColor: 'bg-amber-50 text-amber-700 border-amber-200',
    borderColor: 'hover:border-amber-400',
    complaints: 'Fever with chills for 2 days, sore throat, runny nose, dry cough. Generalized myalgia and headache.',
    observations: 'Temp: 101.2°F, Pharyngeal erythema present, tonsils mildly enlarged without exudate. Chest clear, no rhonchi.',
    diagnoses: [
      { code: 'J06.9', name: 'Acute upper respiratory infection, unspecified', category: 'Respiratory' },
    ],
    medicines: [
      {
        drugName: 'Paracetamol',
        dosage: '650mg',
        frequency: '1-0-1 (Twice daily)',
        duration: '5 Days',
        instructions: 'Take after meals for fever/pain',
        quantity: 10,
      },
      {
        drugName: 'Amoxicillin',
        dosage: '625mg',
        frequency: '1-0-1 (Twice daily)',
        duration: '5 Days',
        instructions: 'Complete full 5-day antibiotic course post meals',
        quantity: 10,
      },
      {
        drugName: 'Pantoprazole',
        dosage: '40mg',
        frequency: '1-0-0 (Morning)',
        duration: '5 Days',
        instructions: 'Take 30 mins before breakfast',
        quantity: 5,
      },
    ],
    labs: ['CBC (Complete Blood Count)'],
    advice: 'Warm saline gargles 3x/day, warm fluids, steam inhalation, rest, return if breathlessness develops.',
    followUpInDays: 5,
  },
  {
    id: 'gastritis',
    label: 'Gastritis & GERD',
    badge: 'GI',
    subtitle: 'Dyspepsia • Antacid • PPI',
    icon: Pill,
    badgeColor: 'bg-purple-50 text-purple-800 border-purple-200',
    iconColor: 'bg-purple-50 text-purple-700 border-purple-200',
    borderColor: 'hover:border-purple-400',
    complaints: 'Epigastric burning discomfort, acid reflux, postprandial bloating for 5 days. Aggravated by spicy food.',
    observations: 'Epigastric tenderness on deep palpation, abdomen soft, no rebound tenderness. Bowel sounds normal.',
    diagnoses: [
      { code: 'K29.70', name: 'Gastritis, unspecified, without bleeding', category: 'Gastroenterology' },
      { code: 'K21.9', name: 'Gastro-esophageal reflux disease without esophagitis', category: 'Gastroenterology' },
    ],
    medicines: [
      {
        drugName: 'Pantoprazole',
        dosage: '40mg',
        frequency: '1-0-0 (Morning)',
        duration: '14 Days',
        instructions: 'Take 30 mins before morning breakfast',
        quantity: 14,
      },
      {
        drugName: 'Domperidone',
        dosage: '10mg',
        frequency: '1-1-1 (Thrice daily)',
        duration: '7 Days',
        instructions: 'Take before meals as needed',
        quantity: 14,
      },
    ],
    labs: ['Ultrasound Abdomen', 'CBC'],
    advice: 'Bland diet, avoid spicy/oily food, avoid caffeine, do not lie down immediately after meals.',
    followUpInDays: 7,
  },
  {
    id: 'follow-up',
    label: 'Routine Review',
    badge: 'Review',
    subtitle: 'Adherence • Stable • Refill',
    icon: CheckCircle2,
    badgeColor: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    iconColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    borderColor: 'hover:border-emerald-400',
    complaints: 'Follow-up review for existing medication adherence and symptom stability. Prior lab reports reviewed.',
    observations: 'General condition stable. Vitals maintained within target ranges. No adverse drug reactions.',
    diagnoses: [
      { code: 'Z09', name: 'Encounter for follow-up examination after completed treatment', category: 'Follow-Up' },
    ],
    medicines: [],
    labs: [],
    advice: 'Continue current medication regimen as prescribed. Maintain healthy diet and active lifestyle.',
    followUpInDays: 30,
  },
];

// Common Rapid Lab Requisitions
const COMMON_LAB_TESTS = [
  'CBC (Complete Blood Count)',
  'Lipid Profile',
  'HbA1c & Fasting Glucose',
  'ECG 12-Lead',
  'Chest X-Ray (PA View)',
  '2D Echocardiogram',
  'Serum Creatinine & Urea',
  'Liver Function Tests (LFT)',
  'Thyroid Profile (TSH)',
  'Urine Routine & Micro',
];

const POPULAR_DIAGNOSES = [
  { code: 'I10', name: 'Essential (primary) hypertension' },
  { code: 'E11.9', name: 'Type 2 diabetes mellitus' },
  { code: 'J06.9', name: 'Acute upper respiratory infection' },
  { code: 'I25.10', name: 'Atherosclerotic heart disease (CAD)' },
  { code: 'E78.5', name: 'Hyperlipidemia' },
  { code: 'K29.70', name: 'Gastritis, unspecified' },
  { code: 'I20.9', name: 'Angina pectoris' },
];

export const ConsultationPage = () => {
  const {
    selectedPatientId,
    setSelectedPatientId,
    startConsultationForPatient,
    appointments = [],
    fetchAppointments,
    fetchPrescriptionOptions,
    prescriptionOptions,
    searchMedicines,
    activeConsultation,
    updateConsultationDraft,
    completeConsultation,
    updateAppointmentStatus,
    fetchPatientPrescriptionHistory,
    setActiveTab,
    addToast,
    activeDoctor,
  } = useDoctorStore();

  // Workflow states
  const [activeStep, setActiveStep] = useState(1); // 1: Notes (Opt), 2: Diagnosis (Opt), 3: Rx & Labs (Mandatory), 4: Advice & Review (Opt)
  const [viewMode, setViewMode] = useState('steps'); // 'steps' | 'all'
  const [isLabModalOpen, setIsLabModalOpen] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isCheckupFilesOpen, setIsCheckupFilesOpen] = useState(false);
  const [isRxHistoryOpen, setIsRxHistoryOpen] = useState(false);
  const [rxHistoryList, setRxHistoryList] = useState([]);
  const [rxHistoryLoading, setRxHistoryLoading] = useState(false);
  const [rxHistoryError, setRxHistoryError] = useState('');
  const [historyPreviewRx, setHistoryPreviewRx] = useState(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isCompletedModalOpen, setIsCompletedModalOpen] = useState(false);
  const [consultationSeconds, setConsultationSeconds] = useState(0);
  const [lastSavedTime, setLastSavedTime] = useState('Just now');
  const [consultationAllergyAlert, setConsultationAllergyAlert] = useState(null);
  const [isSubmittingConsultation, setIsSubmittingConsultation] = useState(false);
  const [isApplyingTemplate, setIsApplyingTemplate] = useState(false);

  // Fast Diagnosis inputs
  const [diagSearch, setDiagSearch] = useState('');
  const [diagCategory, setDiagCategory] = useState('All');
  const [customDiagName, setCustomDiagName] = useState('');

  // Custom Lab test input
  const [customLabName, setCustomLabName] = useState('');
  const [showLabSuggestions, setShowLabSuggestions] = useState(false);
  const customLabInputRef = useRef(null);
  const labDropdownRef = useRef(null);

  useEffect(() => {
    const handleLabOutside = (e) => {
      if (labDropdownRef.current && !labDropdownRef.current.contains(e.target)) {
        setShowLabSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleLabOutside);
    return () => document.removeEventListener('mousedown', handleLabOutside);
  }, []);

  const resolvedDoctorCategory = resolvePrescriptionCategory(
    activeDoctor?.department || activeDoctor?.specialization,
    prescriptionOptions?.categories
  );

  // Ensure prescription options & today's appointments are loaded on mount
  useEffect(() => {
    if (fetchPrescriptionOptions) {
      fetchPrescriptionOptions().catch(() => {});
    }
    if ((!appointments || appointments.length === 0) && fetchAppointments) {
      fetchAppointments().catch(() => {});
    }
  }, [fetchPrescriptionOptions, fetchAppointments]);

  // Active Patient Resolution
  const patientIndex = appointments.findIndex(
    (a) =>
      String(a.patientId) === String(selectedPatientId) ||
      String(a.id) === String(selectedPatientId) ||
      String(a.appointmentId) === String(selectedPatientId)
  );
  const patient =
    patientIndex >= 0
      ? appointments[patientIndex]
      : (activeConsultation?.patientName ? activeConsultation : appointments[0] || null);

  // Auto-select first active appointment when appointments arrive and no patient is loaded yet
  useEffect(() => {
    if (!activeConsultation?.patientName && appointments.length > 0 && startConsultationForPatient) {
      const preferred =
        appointments.find(
          (a) => a.status === 'In Consultation' || a.status === 'In-Room' || a.status === 'Waiting'
        ) ||
        appointments[0];
      if (preferred) {
        startConsultationForPatient(preferred.patientId || preferred.id, preferred, {
          autoSelectOnly: true,
        });
      }
    }
  }, [appointments, activeConsultation?.patientName, startConsultationForPatient]);

  // Validation: Rx & Lab Orders Mandatory check
  const hasMedications = (activeConsultation.provisionalMedicines?.length || 0) > 0;
  const hasLabs = (activeConsultation.orderedLabs?.length || 0) > 0;
  const hasRxOrLabs = hasMedications || hasLabs;

  // Consultation elapsed timer
  useEffect(() => {
    const timer = setInterval(() => {
      setConsultationSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTimer = (sec) => {
    const mins = Math.floor(sec / 60);
    const s = sec % 60;
    return `${mins.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Keyboard shortcut: Ctrl + Enter to submit consultation
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handleSubmitConsultation(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeConsultation, hasRxOrLabs]);

  // Unified patient switcher handler
  const handleSelectPatient = (pid) => {
    if (!pid) return;
    const matchedApt = appointments.find(
      (a) =>
        String(a.patientId) === String(pid) ||
        String(a.id) === String(pid) ||
        String(a.appointmentId) === String(pid)
    );
    if (startConsultationForPatient) {
      startConsultationForPatient(pid, matchedApt || null, { autoSelectOnly: true });
    } else if (setSelectedPatientId) {
      setSelectedPatientId(pid);
    }
    setConsultationSeconds(0);
  };

  // Explicit Start Consult / Complete Consult status transitions
  const currentAptId = patient?.appointmentId || patient?.id || activeConsultation?.appointmentId;
  const numericAptId = Number(String(currentAptId || '').replace(/^APT-/i, ''));
  const hasValidAptId = Number.isInteger(numericAptId) && numericAptId > 0;
  const currentAptStatus = patient?.status || activeConsultation?.status || 'Scheduled';

  const handleStartConsultStatus = async () => {
    if (!hasValidAptId || !updateAppointmentStatus) return;
    setIsUpdatingStatus(true);
    try {
      await updateAppointmentStatus(numericAptId, 'In Consultation');
    } catch {
      // Error toast shown by store
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleCompleteConsultStatus = async () => {
    if (!hasValidAptId || !updateAppointmentStatus) return;
    setIsUpdatingStatus(true);
    try {
      await updateAppointmentStatus(numericAptId, 'Completed');
    } catch {
      // Error toast shown by store
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleOpenRxHistory = async () => {
    setIsRxHistoryOpen(true);
    setRxHistoryError('');
    const rawPatId = patient?.patientId || activeConsultation?.patientId || selectedPatientId;
    const numericPatId = Number(String(rawPatId || '').replace(/^p-/i, ''));
    if (!Number.isInteger(numericPatId) || numericPatId <= 0) {
      setRxHistoryList([]);
      setRxHistoryError('No linked patient ID found for this consultation.');
      return;
    }
    setRxHistoryLoading(true);
    try {
      const res = await fetchPatientPrescriptionHistory(numericPatId);
      setRxHistoryList(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setRxHistoryList([]);
      setRxHistoryError(err?.message || 'Unable to load prescription history.');
    } finally {
      setRxHistoryLoading(false);
    }
  };

  // Navigate patient queue
  const handlePrevPatient = () => {
    if (patientIndex > 0) {
      const prevApt = appointments[patientIndex - 1];
      handleSelectPatient(prevApt.patientId || prevApt.id);
    }
  };

  const handleNextPatient = () => {
    if (patientIndex >= 0 && patientIndex < appointments.length - 1) {
      const nextApt = appointments[patientIndex + 1];
      handleSelectPatient(nextApt.patientId || nextApt.id);
    }
  };

  // Quick template application (1-Click Fill; resolves medicines against GET /doctor-prescriptions/medicines?q=...)
  const handleApplyTemplate = async (tmpl) => {
    setIsApplyingTemplate(true);
    updateConsultationDraft({
      chiefComplaints: tmpl.complaints,
      clinicalObservations: tmpl.observations,
      diagnoses: tmpl.diagnoses,
      orderedLabs: tmpl.labs,
      nursingInstructions: tmpl.advice,
      followUpInDays: tmpl.followUpInDays,
    });

    if (Array.isArray(tmpl.medicines) && tmpl.medicines.length > 0 && searchMedicines) {
      try {
        const resolvedResults = await Promise.all(
          tmpl.medicines.map(async (med) => {
            const matches = await searchMedicines(med.drugName, 5);
            const firstMatch = Array.isArray(matches)
              ? matches.find((m) => Number.isInteger(Number(m.medicineId)) && Number(m.medicineId) > 0 && m.isActive !== false)
              : null;
            if (!firstMatch) return null;
            const qty = Number(med.quantity ?? med.prescribedQuantity) || 10;
            return {
              id: `med-${firstMatch.medicineId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              medicineId: Number(firstMatch.medicineId),
              MedicineId: Number(firstMatch.medicineId),
              drugName: firstMatch.drugName || firstMatch.name || med.drugName,
              genericName: firstMatch.genericName || '',
              dosageForm: firstMatch.dosageForm || '',
              dosage: med.dosage || firstMatch.strength || '1 tablet',
              frequency: med.frequency || '1-0-0 (Morning)',
              duration: med.duration || '5 Days',
              instructions: med.instructions || 'Take after food',
              quantity: qty,
              prescribedQuantity: qty,
            };
          })
        );

        const matchedMeds = resolvedResults.filter(Boolean);
        updateConsultationDraft({ provisionalMedicines: matchedMeds });

        if (matchedMeds.length < tmpl.medicines.length) {
          addToast(
            `Applied "${tmpl.label}". ${matchedMeds.length}/${tmpl.medicines.length} medicines matched in hospital inventory; search remaining drugs below.`,
            'info'
          );
        } else {
          addToast(`Applied preset: "${tmpl.label}" with verified MedicineIds.`, 'success');
        }
      } catch {
        addToast(`Applied "${tmpl.label}" notes & diagnoses. Pick medicines from database search.`, 'info');
      } finally {
        setIsApplyingTemplate(false);
      }
    } else {
      updateConsultationDraft({ provisionalMedicines: [] });
      setIsApplyingTemplate(false);
      addToast(`Applied preset: "${tmpl.label}". Details populated.`, 'success');
    }
    setLastSavedTime('Just now');
  };

  const handleResetConsultation = () => {
    updateConsultationDraft({
      chiefComplaints: '',
      clinicalObservations: '',
      diagnoses: [],
      provisionalMedicines: [],
      orderedLabs: [],
      nursingInstructions: '',
      followUpInDays: 14,
    });
    addToast('Cleared consultation draft fields to empty.', 'info');
  };

  // Quick-append helpers
  const handleAppendComplaint = (snippet) => {
    const current = activeConsultation.chiefComplaints || '';
    const updated = current.trim() ? `${current.trim()}, ${snippet}` : snippet;
    updateConsultationDraft({ chiefComplaints: updated });
    setLastSavedTime('Just now');
  };

  const handleAppendObservation = (snippet) => {
    const current = activeConsultation.clinicalObservations || '';
    const updated = current.trim() ? `${current.trim()}. ${snippet}` : snippet;
    updateConsultationDraft({ clinicalObservations: updated });
    setLastSavedTime('Just now');
  };

  const handleAppendAdvice = (snippet) => {
    const current = activeConsultation.nursingInstructions || '';
    const updated = current.trim() ? `${current.trim()}. ${snippet}` : snippet;
    updateConsultationDraft({ nursingInstructions: updated });
    setLastSavedTime('Just now');
  };

  // Diagnosis add/remove
  const handleAddDiagnosis = (diag) => {
    const current = activeConsultation.diagnoses || [];
    if (!current.some((d) => d.code === diag.code)) {
      updateConsultationDraft({ diagnoses: [...current, diag] });
      setLastSavedTime('Just now');
    }
    setDiagSearch('');
  };

  const handleAddCustomDiagnosis = (e) => {
    if (e) e.preventDefault();
    if (!customDiagName.trim()) return;
    const custom = {
      code: 'PROV-' + Math.floor(100 + Math.random() * 900),
      name: customDiagName.trim(),
      category: 'Provisional Clinical',
    };
    const current = activeConsultation.diagnoses || [];
    updateConsultationDraft({ diagnoses: [...current, custom] });
    setCustomDiagName('');
    setLastSavedTime('Just now');
  };

  const handleRemoveDiagnosis = (code) => {
    const current = activeConsultation.diagnoses || [];
    updateConsultationDraft({
      diagnoses: current.filter((d) => d.code !== code),
    });
  };

  const handleAddCustomLab = (e, explicitName = null) => {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    const test = (explicitName !== null ? explicitName : customLabName).trim();
    if (!test) {
      setShowLabSuggestions(true);
      if (customLabInputRef.current) {
        customLabInputRef.current.focus();
      }
      addToast('Type a lab/imaging test name or pick one from the suggestions.', 'info');
      return;
    }
    const current = activeConsultation.orderedLabs || [];
    const alreadyExists = current.some((t) => String(t).toLowerCase() === test.toLowerCase());
    if (!alreadyExists) {
      updateConsultationDraft({ orderedLabs: [...current, test] });
      setLastSavedTime('Just now');
      addToast(`Lab test added: ${test}`, 'success');
    } else {
      addToast(`"${test}" is already in ordered labs.`, 'info');
    }
    setCustomLabName('');
    setShowLabSuggestions(false);
  };

  const handleRemoveLab = (testName) => {
    const current = activeConsultation.orderedLabs || [];
    updateConsultationDraft({ orderedLabs: current.filter((t) => t !== testName) });
    setLastSavedTime('Just now');
  };

  // Build the complete preview prescription object
  const previewPrescription = {
    id: `rx-preview-${patient?.patientId || patient?.id || 'temp'}`,
    rxNumber: activeConsultation.rxNumber || null,
    patientId: patient?.patientId || patient?.id,
    patientName: patient?.patientName || 'Patient',
    uhid: patient?.uhid || '',
    age: patient?.age || null,
    gender: patient?.gender || '',
    phone: patient?.phone || '',
    date: new Date().toISOString().split('T')[0],
    diagnosis:
      activeConsultation.diagnoses?.map((d) => d.name).join(', ') ||
      activeConsultation.chiefComplaints ||
      'General OPD Clinical Review',
    doctorName: activeDoctor?.name || 'Dr. Doctor',
    speciality: activeDoctor?.department || activeDoctor?.specialization || 'General Medicine',
    medicines: activeConsultation.provisionalMedicines || [],
    orderedLabs: activeConsultation.orderedLabs || [],
    generalAdvice: activeConsultation.nursingInstructions || 'Adequate hydration, follow prescribed medicine schedule.',
    advice: activeConsultation.nursingInstructions || 'Adequate hydration, follow prescribed medicine schedule.',
    followUpDate: `${activeConsultation.followUpInDays || 14} Days`,
    followUpDays: activeConsultation.followUpInDays || 14,
    vitals: patient?.vitals || null,
    vitalsBp: patient?.vitals?.bp,
    vitalsPulse: patient?.vitals?.pulse,
    vitalsSpo2: patient?.vitals?.spo2,
    vitalsTemp: patient?.vitals?.temp,
    vitalsWeight: patient?.vitals?.weight,
    vitalsBmi: patient?.vitals?.bmi,
    status: 'New',
  };

  // Open Prescription Preview Modal
  const handleOpenPreview = () => {
    if (!hasRxOrLabs) {
      addToast('Rx & Lab Orders are mandatory! Please add at least one medication or lab order first.', 'info');
      setActiveStep(3);
      return;
    }
    setIsPreviewOpen(true);
  };

  // Submit Consultation Action (Validates mandatory Rx & Lab Orders + MedicineIds)
  const handleSubmitConsultation = async (overrideAllergy = false) => {
    if (!hasRxOrLabs) {
      addToast('Rx & Lab Orders are mandatory! Please prescribe at least one medication or lab investigation before submitting.', 'error');
      setActiveStep(3);
      return;
    }

    const meds = activeConsultation.provisionalMedicines || [];
    const invalidMed = meds.find((m) => {
      const medId = Number(m.MedicineId ?? m.medicineId ?? m.id);
      return !Number.isInteger(medId) || medId <= 0;
    });
    if (invalidMed) {
      addToast(
        `Medicine "${invalidMed.drugName || invalidMed.name || 'Item'}" must be picked from the live database search so it has a valid MedicineId.`,
        'error'
      );
      setActiveStep(3);
      return;
    }

    setConsultationAllergyAlert(null);
    setIsSubmittingConsultation(true);

    try {
      await completeConsultation({
        chiefComplaints: activeConsultation.chiefComplaints || 'General OPD consultation review',
        clinicalObservations: activeConsultation.clinicalObservations || 'Systemic clinical examination completed.',
        diagnoses:
          activeConsultation.diagnoses?.length > 0
            ? activeConsultation.diagnoses
            : [{ code: 'Z00.00', name: 'General medical examination without abnormal findings', category: 'General' }],
        provisionalMedicines: meds,
        orderedLabs: activeConsultation.orderedLabs || [],
        orderedLabPriority: activeConsultation.orderedLabPriority || 'Routine',
        orderedLabInstructions: activeConsultation.orderedLabInstructions || 'Collect blood sample',
        nursingInstructions: activeConsultation.nursingInstructions || 'Follow prescribed medication regimen and hydration.',
        followUpInDays: activeConsultation.followUpInDays ?? 14,
        overrideAllergyWarning: overrideAllergy === true,
        idempotencyKey: activeConsultation.idempotencyKey,
      });

      setIsCompletedModalOpen(true);
    } catch (err) {
      if (err.allergyWarning || err.status === 409) {
        setConsultationAllergyAlert({
          message: err.message || 'Patient drug allergy warning detected for prescribed medication.',
          matchedMedicine: err.matchedMedicine || '',
        });
        setActiveStep(3);
      } else {
        addToast(err.message || 'Failed to submit consultation. Please review entries.', 'error');
      }
    } finally {
      setIsSubmittingConsultation(false);
    }
  };

  const targetMinutes = 15;
  const isOvertime = consultationSeconds > targetMinutes * 60;

  // Filter diagnoses for search
  const filteredDiagnoses = ICD10_DIAGNOSES.filter((d) => {
    const matchesQuery =
      d.name.toLowerCase().includes(diagSearch.toLowerCase()) ||
      d.code.toLowerCase().includes(diagSearch.toLowerCase()) ||
      d.category.toLowerCase().includes(diagSearch.toLowerCase());
    const matchesCategory =
      diagCategory === 'All' ? true : d.category.toLowerCase().includes(diagCategory.toLowerCase());
    return matchesQuery && matchesCategory;
  });

  // Patient details safe fallbacks for clean display
  // Missing details show "—" — never a made-up age, gender, UHID or name.
  const patientAgeDisplay = patient?.age ? `${patient.age} yrs` : '—';
  const patientGenderDisplay = patient?.gender || '—';
  const patientUhidDisplay = patient?.uhid || patient?.patientMRN || '—';
  const patientNameDisplay = patient?.patientName || patient?.name || '—';
  const patientTokenDisplay = patient?.tokenNumber || (patientIndex >= 0 ? `TK-${String(patientIndex + 1).padStart(2, '0')}` : 'TK-01');
  const patientPhoneDisplay = patient?.phone || 'Not provided';
  const patientBloodDisplay = patient?.bloodGroup || '—';
  const hasAllergies = Boolean(
    patient?.allergies &&
    (Array.isArray(patient.allergies)
      ? patient.allergies.length > 0 && !patient.allergies.some(a => ['nkda', 'none', 'no known drug allergies'].includes(String(a).trim().toLowerCase()))
      : !['nkda', 'none', 'no known drug allergies'].includes(String(patient.allergies).trim().toLowerCase()))
  );
  const allergyText = hasAllergies
    ? (Array.isArray(patient.allergies) ? patient.allergies.join(', ') : patient.allergies)
    : 'No known drug allergies';

  // Stepper tabs definition: Step 3 is explicitly marked Mandatory
  const STEPS = [
    { id: 1, label: 'Clinical Notes', icon: HeartPulse, isComplete: Boolean(activeConsultation.chiefComplaints), isMandatory: false },
    { id: 2, label: 'Diagnosis (ICD-10)', icon: FileCheck, isComplete: (activeConsultation.diagnoses?.length || 0) > 0, isMandatory: false },
    { id: 3, label: 'Rx & Lab Orders', icon: Pill, isComplete: hasRxOrLabs, isMandatory: true },
    { id: 4, label: 'Advice & Sign', icon: ShieldCheck, isComplete: Boolean(activeConsultation.nursingInstructions), isMandatory: false },
  ];

  return (
    <div className="space-y-4">
      {/* ============================================================== */}
      {/* 1. TOP BAR: Dashboard, Patient Switcher & Consult Timer        */}
      {/* ============================================================== */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Dashboard Return Button */}
        <button
          type="button"
          onClick={() => setActiveTab('dashboard')}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-slate-700 hover:text-teal-900 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200/90 transition-all cursor-pointer shadow-2xs shrink-0 self-start sm:self-center"
          title="Return to Doctor Dashboard"
        >
          <ArrowLeft className="w-4 h-4 text-slate-600" />
          <span>Dashboard</span>
        </button>

        {/* Patient Switcher (Previous / Next + Dropdown) */}
        <div className="flex items-center gap-1.5 bg-slate-50 p-1 rounded-xl border border-slate-200/90 shadow-2xs justify-center flex-1 max-w-md mx-auto">
          <button
            type="button"
            onClick={handlePrevPatient}
            disabled={patientIndex <= 0}
            className="p-1.5 hover:bg-white rounded-lg text-slate-600 hover:text-teal-800 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer transition-colors"
            title="Previous Patient in Queue"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="relative flex-1">
            <select
              value={selectedPatientId || patient?.patientId || patient?.id || ''}
              onChange={(e) => handleSelectPatient(e.target.value)}
              className="w-full pl-8 pr-8 py-1.5 bg-white border border-slate-200 hover:border-teal-400 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-teal-700 cursor-pointer shadow-2xs transition-colors appearance-none text-center"
            >
              {appointments.length === 0 ? (
                <option value="">No appointments loaded for today</option>
              ) : (
                appointments.map((a, i) => (
                  <option key={a.id || a.patientId} value={a.patientId || a.id}>
                    #{a.tokenNumber || `TK-${String(i + 1).padStart(2, '0')}`} - {a.patientName} ({a.status || 'Scheduled'})
                  </option>
                ))
              )}
            </select>
            <User className="w-3.5 h-3.5 text-teal-700 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <button
            type="button"
            onClick={handleNextPatient}
            disabled={patientIndex >= appointments.length - 1}
            className="p-1.5 hover:bg-white rounded-lg text-slate-600 hover:text-teal-800 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer transition-colors"
            title="Next Patient in Queue"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Consult Timer */}
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/90 text-xs font-mono font-bold text-slate-800 shadow-2xs shrink-0 self-end sm:self-center">
          <Clock className={`w-4 h-4 ${isOvertime ? 'text-rose-600 animate-pulse' : 'text-teal-700'}`} />
          <span>{formatTimer(consultationSeconds)}</span>
          <span className="text-[11px] text-slate-400 font-sans font-normal">/ 15m</span>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 2. PATIENT CARD: Grouped Details & Calm Green Allergy Box     */}
      {/* ============================================================== */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Left: Patient Name, Token, Demographics */}
        <div className="space-y-2">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              {patientNameDisplay}
            </h1>
            <span className="px-2.5 py-0.5 rounded-lg bg-teal-800 text-white font-mono font-bold text-xs shadow-2xs">
              {patientTokenDisplay}
            </span>
            {hasValidAptId && <StatusBadge status={currentAptStatus} size="xs" />}
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-600 flex-wrap font-medium">
            <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md font-semibold">
              {patientAgeDisplay} • {patientGenderDisplay}
            </span>
            <span className="text-slate-300">•</span>
            <span>
              Blood: <strong className="text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">{patientBloodDisplay}</strong>
            </span>
            <span className="text-slate-300">•</span>
            <span>Phone: <strong className="text-slate-800">{patientPhoneDisplay}</strong></span>
            <span className="text-slate-300">•</span>
            <span className="font-mono text-slate-500 bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
              UHID: {patientUhidDisplay}
            </span>
          </div>
        </div>

        {/* Right: Consult Status Controls, Docs, Rx History & Allergy Notice */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {hasValidAptId &&
            ['Scheduled', 'Booked', 'Rescheduled', 'Confirmed', 'Waiting'].includes(
              currentAptStatus
            ) && (
              <button
                type="button"
                disabled={isUpdatingStatus}
                onClick={handleStartConsultStatus}
                className="px-3 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Stethoscope className="w-3.5 h-3.5" />
                <span>{isUpdatingStatus ? 'Starting...' : 'Start Consult'}</span>
              </button>
            )}

          {hasValidAptId &&
            ['In Consultation', 'In-Room'].includes(currentAptStatus) && (
              <button
                type="button"
                disabled={isUpdatingStatus}
                onClick={handleCompleteConsultStatus}
                className="px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{isUpdatingStatus ? 'Completing...' : 'Complete Consult'}</span>
              </button>
            )}

          {hasValidAptId && (
            <button
              type="button"
              onClick={() => setIsCheckupFilesOpen(true)}
              className="px-3 py-2 rounded-xl bg-teal-50/80 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
              title="View patient documents attached to this appointment"
            >
              <Paperclip className="w-3.5 h-3.5 text-teal-700" />
              <span>Documents</span>
              {(patient?.checkupFiles?.length || 0) > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-teal-700 text-white text-[10px] font-bold">
                  {patient.checkupFiles.length}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={handleOpenRxHistory}
            className="px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-800 border border-slate-200 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
            title="View patient's past prescriptions"
          >
            <History className="w-3.5 h-3.5 text-teal-700" />
            <span>Rx History</span>
          </button>

          {hasAllergies ? (
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold shadow-2xs">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>Allergies: {allergyText}</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold shadow-2xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>No known drug allergies</span>
            </div>
          )}
        </div>
      </div>

      {/* ============================================================== */}
      {/* 3. TEMPLATES: Start with a Template (5 Equal Cards)          */}
      {/* ============================================================== */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
              Start with a template
            </h3>
            <p className="text-xs text-slate-500">
              Click any preset to prefill complaints, examination, ICD-10 and medications — everything remains fully editable.
            </p>
          </div>

          <button
            type="button"
            onClick={handleResetConsultation}
            className="px-3 py-1.5 text-slate-600 hover:text-rose-600 bg-slate-50 hover:bg-rose-50 rounded-xl text-xs font-bold border border-slate-200 transition-colors flex items-center gap-1.5 self-start sm:self-center cursor-pointer shadow-2xs shrink-0"
            title="Clear all consultation fields to blank draft"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Draft</span>
          </button>
        </div>

        {/* 5 Equal Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {CLINICAL_TEMPLATES.map((tmpl) => {
            const Icon = tmpl.icon;
            return (
              <button
                key={tmpl.id}
                type="button"
                onClick={() => handleApplyTemplate(tmpl)}
                className={`p-3.5 bg-slate-50/70 hover:bg-white rounded-xl border border-slate-200/90 ${tmpl.borderColor} transition-all duration-150 cursor-pointer text-left shadow-2xs hover:shadow-sm hover:-translate-y-0.5 active:scale-98 group flex flex-col justify-between space-y-2.5`}
              >
                <div className="flex items-center justify-between w-full">
                  <div className={`w-8 h-8 rounded-lg ${tmpl.iconColor} border flex items-center justify-center shrink-0 shadow-2xs transition-transform group-hover:scale-105`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${tmpl.badgeColor}`}>
                    {tmpl.badge}
                  </span>
                </div>

                <div>
                  <span className="text-xs font-black text-slate-900 group-hover:text-teal-900 block tracking-tight">
                    {tmpl.label}
                  </span>
                  <span className="text-[11px] text-slate-500 font-medium block truncate mt-0.5">
                    {tmpl.subtitle}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ============================================================== */}
      {/* 3. STEPPER & VIEW MODE SELECTOR (Clean Buttons, No Scroll)     */}
      {/* ============================================================== */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-2.5 rounded-2xl border border-slate-200 shadow-2xs">
        {/* Step Navigation Tabs - Clean Non-scrolling buttons matching reference */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          {STEPS.map((step) => {
            const isActive = activeStep === step.id;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => setActiveStep(step.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${isActive
                    ? 'bg-teal-800 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
              >
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${isActive
                      ? 'bg-white text-teal-900'
                      : step.isComplete
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                >
                  {step.isComplete ? '✓' : step.id}
                </span>

                <span className="whitespace-nowrap">{step.label}</span>

                {step.isMandatory && !isActive && (
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" title="Mandatory section" />
                )}
              </button>
            );
          })}
        </div>

        {/* Right Controls: < 1 of 4 > Step Navigator (Image 8) + View Mode Toggle */}
        <div className="flex items-center gap-2.5 self-end md:self-center shrink-0">
          {/* < 1 of 4 > Navigation Pill */}
          <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-full px-2 py-0.5 shadow-2xs">
            <button
              type="button"
              onClick={() => setActiveStep((prev) => Math.max(1, prev - 1))}
              disabled={activeStep === 1}
              className="p-1 rounded-full hover:bg-slate-100 text-slate-600 disabled:opacity-25 disabled:hover:bg-transparent cursor-pointer transition-colors"
              title="Previous Step"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-black text-slate-800 font-mono px-1">
              {activeStep} of 4
            </span>
            <button
              type="button"
              onClick={() => setActiveStep((prev) => Math.min(4, prev + 1))}
              disabled={activeStep === 4}
              className="p-1 rounded-full hover:bg-slate-100 text-slate-600 disabled:opacity-25 disabled:hover:bg-transparent cursor-pointer transition-colors"
              title="Next Step"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* View Mode Toggle: Step-by-Step vs All-in-One */}
          <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-xl">
            <button
              type="button"
              onClick={() => setViewMode('steps')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${viewMode === 'steps' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-900'
                }`}
            >
              Steps
            </button>
            <button
              type="button"
              onClick={() => setViewMode('all')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${viewMode === 'all' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-900'
                }`}
            >
              All
            </button>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 4. WORKSTATION MAIN CONTENT (Guided Steps or All Sections)      */}
      {/* ============================================================== */}
      <div className="space-y-4">
        {/* ------------------------------------------------------------ */}
        {/* STEP 1: CLINICAL NOTES & PHYSICAL EXAMINATION (OPTIONAL)     */}
        {/* ------------------------------------------------------------ */}
        {(viewMode === 'all' || activeStep === 1) && (
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-800">
                  <HeartPulse className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                      1. Clinical Notes
                    </h3>
                    <span className="text-[10px] font-bold text-slate-400 bg-slate-100 px-1.5 py-0.2 rounded">
                      Optional (Can Skip)
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Record symptoms and physical examination findings, or skip directly to Rx & Lab Orders.
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-mono text-slate-400">Step 1 of 4</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Symptoms Box */}
              <div className="space-y-2 p-3.5 bg-slate-50/60 rounded-xl border border-slate-200">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                    <span>Symptoms</span>
                  </label>
                  <span className="text-[10px] text-slate-400 font-mono">Auto-saved</span>
                </div>

                {/* Symptom Dropdown */}
                <div className="relative">
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) {
                        handleAppendComplaint(e.target.value);
                      }
                    }}
                    className="w-full pl-3 pr-8 py-2 bg-white border border-slate-200 hover:border-teal-400 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-teal-700 cursor-pointer transition-colors appearance-none"
                  >
                    <option value="">Select a symptom...</option>
                    {[
                      'Chest Heaviness',
                      'Exertional Dyspnea',
                      'Palpitations',
                      'Fever & Chills',
                      'Headache',
                      'Pedal Edema',
                      'Dry Cough',
                      'Fatigue',
                    ].map((symptom) => (
                      <option key={symptom} value={symptom}>
                        {symptom}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                <textarea
                  rows={4}
                  value={activeConsultation.chiefComplaints || ''}
                  onChange={(e) => {
                    updateConsultationDraft({ chiefComplaints: e.target.value });
                    setLastSavedTime('Just now');
                  }}
                  placeholder="Type symptoms, or skip to Step 3 if you just want to prescribe medicines..."
                  className="w-full p-3 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-700 placeholder:text-slate-400"
                />
              </div>

              {/* Physical Exam Box */}
              <div className="space-y-2 p-3.5 bg-slate-50/60 rounded-xl border border-slate-200">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                    <span>Physical Examination</span>
                  </label>
                  <span className="text-[10px] text-slate-400 font-mono">Systemic Exam</span>
                </div>

                {/* Physical Exam Dropdown */}
                <div className="relative">
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) {
                        handleAppendObservation(e.target.value);
                      }
                    }}
                    className="w-full pl-3 pr-8 py-2 bg-white border border-slate-200 hover:border-teal-400 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-teal-700 cursor-pointer transition-colors appearance-none"
                  >
                    <option value="">Select a finding...</option>
                    {[
                      'S1 S2 Normal, No Murmurs',
                      'Vesicular Breath Sounds',
                      'JVP Not Elevated',
                      'Pedal Edema Negative',
                      'Radial Pulses Synchronous',
                      'Soft Non-tender Abdomen',
                    ].map((finding) => (
                      <option key={finding} value={finding}>
                        {finding}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                <textarea
                  rows={4}
                  value={activeConsultation.clinicalObservations || ''}
                  onChange={(e) => {
                    updateConsultationDraft({ clinicalObservations: e.target.value });
                    setLastSavedTime('Just now');
                  }}
                  placeholder="Physical exam observations, auscultation, peripheral pulses..."
                  className="w-full p-3 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-700 placeholder:text-slate-400"
                />
              </div>
            </div>

            {viewMode === 'steps' && (
              <div className="flex justify-between items-center pt-2">
                <button
                  type="button"
                  onClick={() => setActiveStep(3)}
                  className="text-xs font-bold text-slate-500 hover:text-teal-800 underline cursor-pointer"
                >
                  Skip to Mandatory Rx & Lab Orders →
                </button>

                <button
                  type="button"
                  onClick={() => setActiveStep(2)}
                  className="px-4 py-2 bg-teal-800 hover:bg-teal-900 text-white text-xs font-bold rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Next: Diagnosis</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* STEP 2: ICD-10 DIAGNOSES & CLINICAL ASSESSMENT (OPTIONAL)     */}
        {/* ------------------------------------------------------------ */}
        {(viewMode === 'all' || activeStep === 2) && (
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-800">
                  <FileCheck className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                      2. Final Diagnoses
                    </h3>
                    <span className="text-[10px] font-bold text-slate-400 bg-slate-100 px-1.5 py-0.2 rounded">
                      Optional (Can Skip)
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Select ICD-10 codes, enter custom impressions, or skip directly to Rx & Lab Orders.
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-mono font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded-md border border-teal-200">
                {activeConsultation.diagnoses?.length || 0} Selected
              </span>
            </div>

            {/* Selected Diagnoses List */}
            <div className="p-3 bg-slate-50/70 rounded-xl border border-slate-200 min-h-[46px] flex flex-wrap items-center gap-2">
              {(activeConsultation.diagnoses?.length || 0) === 0 ? (
                <span className="text-xs text-slate-400 italic flex items-center gap-1.5">
                  <Bookmark className="w-3.5 h-3.5 text-slate-300" />
                  No diagnosis added yet (Optional). Select below or skip to Step 3.
                </span>
              ) : (
                activeConsultation.diagnoses.map((diag) => (
                  <span
                    key={diag.code}
                    className="inline-flex items-center gap-1.5 bg-white border border-teal-200 px-3 py-1 rounded-xl text-xs font-semibold shadow-2xs"
                  >
                    <span className="text-slate-800">{diag.name}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveDiagnosis(diag.code)}
                      className="p-0.5 hover:bg-rose-50 hover:text-rose-600 rounded text-slate-400 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))
              )}
            </div>

            {/* Popular Diagnoses Dropdown */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Popular Common Diagnoses:
              </span>
              <div className="relative">
                <select
                  value=""
                  onChange={(e) => {
                    const selected = POPULAR_DIAGNOSES.find((item) => item.code === e.target.value);
                    if (selected) {
                      handleAddDiagnosis(selected);
                    }
                  }}
                  className="w-full pl-3 pr-8 py-2 bg-white border border-slate-200 hover:border-teal-400 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-teal-700 cursor-pointer transition-colors appearance-none"
                >
                  <option value="">Select a diagnosis...</option>
                  {POPULAR_DIAGNOSES.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Search ICD-10 & Custom Add */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-1">
              <div className="md:col-span-8 relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={diagSearch}
                  onChange={(e) => setDiagSearch(e.target.value)}
                  placeholder="Search ICD-10 code, disease name, keyword (e.g. Hypertension, I10, Asthma)..."
                  className="w-full pl-9 pr-3 py-2 bg-slate-50/60 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-700"
                />

                {diagSearch && (
                  <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-48 overflow-y-auto z-20 divide-y divide-slate-100">
                    {filteredDiagnoses.length === 0 ? (
                      <p className="p-3 text-xs text-slate-400">No matching diagnoses found.</p>
                    ) : (
                      filteredDiagnoses.map((d) => (
                        <div
                          key={d.code}
                          onClick={() => handleAddDiagnosis(d)}
                          className="p-2.5 hover:bg-teal-50 flex items-center justify-between cursor-pointer text-xs"
                        >
                          <div>
                            <span className="font-bold text-slate-900">{d.name}</span>
                            <span className="text-[10px] text-slate-400 block">{d.category}</span>
                          </div>
                          <span className="font-mono text-[10px] font-black text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                            {d.code}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Custom Diagnosis */}
              <div className="md:col-span-4 flex items-center gap-1.5">
                <input
                  type="text"
                  value={customDiagName}
                  onChange={(e) => setCustomDiagName(e.target.value)}
                  placeholder="Or custom diagnosis..."
                  className="w-full px-3 py-2 bg-slate-50/60 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-700"
                />
                <button
                  type="button"
                  onClick={handleAddCustomDiagnosis}
                  className="px-3 py-2 bg-teal-800 hover:bg-teal-900 text-white rounded-xl text-xs font-bold shrink-0 cursor-pointer"
                >
                  Add
                </button>
              </div>
            </div>

            {viewMode === 'steps' && (
              <div className="flex justify-between items-center pt-2">
                <button
                  type="button"
                  onClick={() => setActiveStep(1)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer"
                >
                  ← Back to Notes
                </button>
                <button
                  type="button"
                  onClick={() => setActiveStep(3)}
                  className="px-4 py-2 bg-teal-800 hover:bg-teal-900 text-white text-xs font-bold rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Next: Rx & Labs (Mandatory *)</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* STEP 3: PRESCRIPTIONS & DIAGNOSTIC LAB ORDERS (MANDATORY *)  */}
        {/* ------------------------------------------------------------ */}
        {(viewMode === 'all' || activeStep === 3) && (
          <div className="bg-white rounded-2xl border-2 border-teal-600/90 shadow-sm p-5 space-y-5">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-teal-100 text-teal-900 border border-teal-300 flex items-center justify-center">
                  <Pill className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                      3. Medication Prescription
                    </h3>
                    <span className="text-[10px] font-black text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">
                      Mandatory to Fill *
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Add at least one prescription drug or diagnostic test. This section is required before submitting.
                  </p>
                </div>
              </div>
              <span className={`text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg border ${hasRxOrLabs ? 'bg-emerald-50 text-emerald-800 border-emerald-200 font-black' : 'bg-rose-50 text-rose-700 border-rose-200 animate-pulse'
                }`}>
                {hasRxOrLabs ? '✓ Requirements Satisfied' : '⚠️ Action Required'}
              </span>
            </div>

            {/* Live Database Medicine Search & Prescription Builder (GET /doctor-prescriptions/medicines?q=...) */}
            <RxQuickAdd
              medicines={activeConsultation.provisionalMedicines || []}
              onChange={(updatedMeds) => {
                updateConsultationDraft({ provisionalMedicines: updatedMeds });
                setLastSavedTime('Just now');
              }}
              onApplyPreset={(preset) => {
                const updates = {};
                if (preset.chiefComplaints && !activeConsultation.chiefComplaints) {
                  updates.chiefComplaints = preset.chiefComplaints;
                }
                if (preset.generalAdvice && !activeConsultation.nursingInstructions) {
                  updates.nursingInstructions = preset.generalAdvice;
                }
                if (Array.isArray(preset.diagnoses) && preset.diagnoses.length > 0) {
                  const existing = activeConsultation.diagnoses || [];
                  const existingNames = new Set(existing.map((d) => (d.name || d.diagnosis || '').toLowerCase()));
                  const newDiags = preset.diagnoses
                    .filter((d) => {
                      const label = (d.diagnosisName || d.diagnosis || '').trim();
                      return label && !existingNames.has(label.toLowerCase());
                    })
                    .map((d, idx) => ({
                      code: d.icdCode || `PRESET-${idx + 1}`,
                      name: d.diagnosisName || d.diagnosis,
                      category: preset.category || resolvedDoctorCategory,
                    }));
                  if (newDiags.length > 0) {
                    updates.diagnoses = [...existing, ...newDiags];
                  }
                }
                if (Object.keys(updates).length > 0) {
                  updateConsultationDraft(updates);
                }
                setLastSavedTime('Just now');
                addToast(`Applied "${preset.title || preset.category}" preset regimen.`, 'success');
              }}
              category={resolvedDoctorCategory}
            />

            {/* Diagnostic Investigations (Inline) */}
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <TestTube2 className="w-4 h-4 text-purple-700" />
                  <span className="text-xs font-black text-slate-800 uppercase tracking-wider">
                    Diagnostic Lab:
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsLabModalOpen(true)}
                  className="text-xs font-bold text-purple-800 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Full Lab Directory Modal</span>
                </button>
              </div>

              {/* Fast Lab Dropdown */}
              <div className="relative">
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) {
                      handleAddCustomLab(null, e.target.value);
                    }
                  }}
                  className="w-full pl-3 pr-8 py-2 bg-white border border-slate-200 hover:border-purple-400 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-purple-700 cursor-pointer transition-colors appearance-none"
                >
                  <option value="">Select a lab test...</option>
                  {COMMON_LAB_TESTS.map((test) => {
                    const isSelected = (activeConsultation.orderedLabs || []).includes(test);
                    return (
                      <option key={test} value={test}>
                        {isSelected ? `✓ ${test} (Added)` : test}
                      </option>
                    );
                  })}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              {/* Custom Lab Input with Live Suggestions & Active Add Lab Button */}
              <div className="relative max-w-lg pt-1" ref={labDropdownRef}>
                <div className="flex items-center gap-2">
                  <input
                    ref={customLabInputRef}
                    type="text"
                    value={customLabName}
                    onFocus={() => setShowLabSuggestions(true)}
                    onChange={(e) => {
                      setCustomLabName(e.target.value);
                      setShowLabSuggestions(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomLab(e);
                      }
                    }}
                    placeholder="Or type custom test name (e.g. Troponin-I, CT Chest)..."
                    className="w-full px-3 py-1.5 bg-slate-50/70 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-purple-700"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomLab}
                    className="px-3.5 py-1.5 bg-purple-700 hover:bg-purple-800 active:scale-95 text-white rounded-xl text-xs font-bold shrink-0 cursor-pointer shadow-xs transition-all flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Lab</span>
                  </button>
                </div>

                {showLabSuggestions && (() => {
                  const q = customLabName.trim().toLowerCase();
                  const matchingTests = LAB_INVESTIGATIONS.filter(
                    (t) =>
                      !q ||
                      t.name.toLowerCase().includes(q) ||
                      t.department.toLowerCase().includes(q)
                  );
                  return (
                    <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-purple-200 rounded-xl shadow-xl z-30 max-h-48 overflow-y-auto divide-y divide-slate-100">
                      <div className="px-3 py-1.5 bg-purple-50/70 text-[10px] font-bold text-purple-900 uppercase tracking-wider flex items-center justify-between sticky top-0 z-10 border-b border-purple-100">
                        <span>Lab & Imaging Directory ({matchingTests.length})</span>
                        <button
                          type="button"
                          onClick={() => setShowLabSuggestions(false)}
                          className="text-purple-700 hover:text-purple-950 font-bold cursor-pointer"
                        >
                          Close
                        </button>
                      </div>
                      {matchingTests.length > 0 ? (
                        matchingTests.map((test) => {
                          const alreadyAdded = (activeConsultation.orderedLabs || []).includes(test.name);
                          return (
                            <button
                              key={test.id}
                              type="button"
                              onClick={() => handleAddCustomLab(null, test.name)}
                              className="w-full text-left px-3 py-2 text-xs hover:bg-purple-50 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                            >
                              <div>
                                <span className="font-bold text-slate-900 block">{test.name}</span>
                                <span className="text-[10px] text-slate-400">{test.department} · TAT: {test.turnAroundTime}</span>
                              </div>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                                  alreadyAdded
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-purple-50 text-purple-800 border-purple-200'
                                }`}
                              >
                                {alreadyAdded ? '✓ Added' : '+ Add'}
                              </span>
                            </button>
                          );
                        })
                      ) : (
                        <button
                          type="button"
                          onClick={handleAddCustomLab}
                          className="w-full text-left px-3 py-2.5 text-xs text-purple-800 font-bold hover:bg-purple-50 cursor-pointer"
                        >
                          + Add custom test "{customLabName.trim()}"
                        </button>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* Ordered Labs Summary Strip (shows all selected & custom labs visibly) */}
              {(activeConsultation.orderedLabs || []).length > 0 && (
                <div className="p-3 bg-purple-50/50 border border-purple-200/80 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-purple-900 uppercase tracking-wider">
                      Ordered Lab & Imaging Tests ({activeConsultation.orderedLabs.length}) · Priority: {activeConsultation.orderedLabPriority || 'Routine'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeConsultation.orderedLabs.map((labName) => (
                      <span
                        key={labName}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-purple-200 text-purple-950 rounded-lg text-[11px] font-bold shadow-2xs"
                      >
                        <TestTube2 className="w-3 h-3 text-purple-700" />
                        <span>{labName}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveLab(labName)}
                          className="p-0.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                          title={`Remove ${labName}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Actions in Step 3: Fast View & Submit directly if skipping Step 4 */}
            {viewMode === 'steps' && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setActiveStep(2)}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer"
                >
                  ← Back to Diagnosis
                </button>

                <div className="flex items-center gap-2 ml-auto">
                  {/* Quick View Button */}
                  <button
                    type="button"
                    onClick={handleOpenPreview}
                    className="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold rounded-xl border border-slate-300 transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    title="View Prescription Details"
                  >
                    <Eye className="w-3.5 h-3.5 text-teal-700" />
                    <span>View</span>
                  </button>

                  {/* Quick Submit Button */}
                  <button
                    type="button"
                    onClick={() => handleSubmitConsultation(false)}
                    disabled={!hasRxOrLabs || isSubmittingConsultation}
                    className={`px-4 py-2 text-white text-xs font-black uppercase tracking-wider rounded-xl transition-all flex items-center gap-1.5 shadow-md ${hasRxOrLabs && !isSubmittingConsultation
                        ? 'bg-teal-800 hover:bg-teal-900 cursor-pointer'
                        : 'bg-slate-300 text-slate-500 cursor-not-allowed opacity-60'
                      }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                    <span>{isSubmittingConsultation ? 'Saving...' : 'Submit'}</span>
                  </button>

                  {/* Next Step: Advice */}
                  <button
                    type="button"
                    onClick={() => setActiveStep(4)}
                    className="px-3.5 py-2 bg-slate-100 hover:bg-teal-50 hover:text-teal-900 text-slate-700 text-xs font-bold rounded-xl border border-slate-200 transition-all flex items-center gap-1 cursor-pointer"
                  >
                    <span>Advice & Review →</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ------------------------------------------------------------ */}
        {/* STEP 4: CARE ADVICE, FOLLOW-UP & DIGITAL SUBMIT               */}
        {/* ------------------------------------------------------------ */}
        {(viewMode === 'all' || activeStep === 4) && (
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-800">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                      4. Review Scheduling
                    </h3>
                    <span className="text-[10px] font-bold text-slate-400 bg-slate-100 px-1.5 py-0.2 rounded">
                      Optional (Can Skip)
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Patient lifestyle / dietary directions and review scheduling before final submission.
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-mono font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded-md border border-teal-200">
                Final Step
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left Column: Advice & Follow-Up */}
              <div className="lg:col-span-7 space-y-3">
                {/* Advice Textarea & Chips */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-800 uppercase tracking-wide block">
                    Care Advice & Dietary Directions
                  </label>

                  {/* Quick Advice Dropdown */}
                  <div className="relative">
                    <select
                      value=""
                      onChange={(e) => {
                        if (e.target.value) {
                          handleAppendAdvice(e.target.value);
                        }
                      }}
                      className="w-full pl-3 pr-8 py-2 bg-white border border-slate-200 hover:border-teal-400 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-teal-700 cursor-pointer transition-colors appearance-none"
                    >
                      <option value="">Select care advice...</option>
                      {[
                        'Low Salt Diet (<2g/day)',
                        'Daily Morning BP Log',
                        'Adequate Hydration (2.5L)',
                        'Avoid Strenuous Exertion',
                        'SOS Emergency Protocol',
                      ].map((advice) => (
                        <option key={advice} value={advice}>
                          {advice}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>

                  <textarea
                    rows={3}
                    value={activeConsultation.nursingInstructions || ''}
                    onChange={(e) => {
                      updateConsultationDraft({ nursingInstructions: e.target.value });
                      setLastSavedTime('Just now');
                    }}
                    placeholder="Enter discharge instructions, diet restrictions, precautions, activity guidance..."
                    className="w-full p-3 bg-slate-50/60 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-700"
                  />
                </div>

                {/* Follow-up Days */}
                <div className="space-y-1.5 pt-1">
                  <label className="text-xs font-bold text-slate-800 uppercase tracking-wide block">
                    Next Follow-up Review
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {[5, 7, 14, 30, 60].map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => updateConsultationDraft({ followUpInDays: days })}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${activeConsultation.followUpInDays === days
                          ? 'bg-teal-800 text-white border-teal-800 shadow-xs'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                      >
                        {days} Days
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => updateConsultationDraft({ followUpInDays: 0 })}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${activeConsultation.followUpInDays === 0
                        ? 'bg-teal-800 text-white border-teal-800 shadow-xs'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                    >
                      SOS Only
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Column: Live Summary Checklist & VIEW + SUBMIT Buttons */}
              <div className="lg:col-span-5 bg-gradient-to-br from-slate-50 to-teal-50/40 p-4 rounded-2xl border border-teal-200/80 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <span className="text-xs font-black text-slate-900 uppercase tracking-wider block">
                    Consultation Record Summary:
                  </span>

                  <ul className="space-y-1.5 text-xs">
                    <li className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2">
                        <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] ${activeConsultation.chiefComplaints ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-500'}`}>
                          {activeConsultation.chiefComplaints ? '✓' : '•'}
                        </span>
                        <span className="text-slate-700">Clinical Notes:</span>
                      </span>
                      <span className={`font-semibold ${activeConsultation.chiefComplaints ? 'text-emerald-700' : 'text-slate-400'}`}>
                        {activeConsultation.chiefComplaints ? 'Recorded' : 'Optional (Skipped)'}
                      </span>
                    </li>

                    <li className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2">
                        <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] ${(activeConsultation.diagnoses?.length || 0) > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-500'}`}>
                          {(activeConsultation.diagnoses?.length || 0) > 0 ? '✓' : '•'}
                        </span>
                        <span className="text-slate-700">ICD-10 Diagnoses:</span>
                      </span>
                      <span className={`font-semibold ${(activeConsultation.diagnoses?.length || 0) > 0 ? 'text-emerald-700' : 'text-slate-400'}`}>
                        {(activeConsultation.diagnoses?.length || 0) > 0 ? `${activeConsultation.diagnoses.length} selected` : 'Optional (Skipped)'}
                      </span>
                    </li>

                    <li className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2">
                        <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] ${hasMedications ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800 font-bold'}`}>
                          {hasMedications ? '✓' : '!'}
                        </span>
                        <span className="text-slate-700">Rx Medications:</span>
                      </span>
                      <span className={`font-bold ${hasMedications ? 'text-emerald-700' : 'text-rose-600'}`}>
                        {hasMedications ? `${activeConsultation.provisionalMedicines.length} drugs` : 'Mandatory * (0 drugs)'}
                      </span>
                    </li>

                    <li className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2">
                        <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] ${hasLabs ? 'bg-purple-100 text-purple-800' : 'bg-slate-200 text-slate-500'}`}>
                          {hasLabs ? '✓' : '•'}
                        </span>
                        <span className="text-slate-700">Lab & Scans:</span>
                      </span>
                      <span className={`font-semibold ${hasLabs ? 'text-purple-700 font-bold' : 'text-slate-400'}`}>
                        {hasLabs ? `${activeConsultation.orderedLabs.length} ordered` : 'None ordered'}
                      </span>
                    </li>

                    <li className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2">
                        <span className="w-4 h-4 rounded-full bg-teal-100 text-teal-800 flex items-center justify-center text-[10px]">
                          ✓
                        </span>
                        <span className="text-slate-700">Follow-up:</span>
                      </span>
                      <span className="font-bold text-slate-800">
                        {activeConsultation.followUpInDays ? `${activeConsultation.followUpInDays} Days` : 'SOS Only'}
                      </span>
                    </li>
                  </ul>
                </div>

                {!hasRxOrLabs && (
                  <div className="p-2 bg-rose-50 border border-rose-200 rounded-xl text-[11px] text-rose-700 flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    <span>Step 3 (Rx & Lab Orders) is mandatory to submit.</span>
                  </div>
                )}

                {/* Allergy Alert Confirmation Box */}
                {consultationAllergyAlert && (
                  <div className="p-3 bg-amber-50 border-2 border-amber-300 rounded-xl space-y-2 text-xs text-amber-950">
                    <div className="flex items-center gap-1.5 font-bold text-amber-900">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>Allergy Warning</span>
                    </div>
                    <p className="text-[11px] text-amber-900 leading-relaxed font-medium">
                      {consultationAllergyAlert.message}
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={isSubmittingConsultation}
                        onClick={() => handleSubmitConsultation(true)}
                        className="px-3 py-1 bg-amber-700 hover:bg-amber-800 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer shadow-xs"
                      >
                        Confirm & Override
                      </button>
                      <button
                        type="button"
                        onClick={() => setConsultationAllergyAlert(null)}
                        className="px-2.5 py-1 text-xs text-amber-900 font-bold hover:bg-amber-100 rounded-lg transition-colors cursor-pointer"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                )}

                {/* TWO BUTTONS: VIEW & SUBMIT */}
                <div className="space-y-2 pt-2 border-t border-teal-200/60">
                  <div className="grid grid-cols-2 gap-2">
                    {/* View Button */}
                    <button
                      type="button"
                      onClick={handleOpenPreview}
                      className="py-3 px-3 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold rounded-xl border border-slate-300 hover:border-teal-700 transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs group"
                      title="Preview full prescription before submitting"
                    >
                      <Eye className="w-4 h-4 text-teal-700 group-hover:scale-110 transition-transform" />
                      <span>View</span>
                    </button>

                    {/* Submit Button */}
                    <button
                      type="button"
                      onClick={() => handleSubmitConsultation(false)}
                      disabled={!hasRxOrLabs || isSubmittingConsultation}
                      className={`py-3 px-3 text-white text-xs font-black uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-md ${hasRxOrLabs && !isSubmittingConsultation
                          ? 'bg-teal-800 hover:bg-teal-900 cursor-pointer hover:shadow-lg active:scale-98'
                          : 'bg-slate-300 text-slate-500 cursor-not-allowed opacity-60'
                        }`}
                      title={!hasRxOrLabs ? 'Rx & Lab Orders are mandatory to fill' : 'Submit Consultation & Sign'}
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                      <span>{isSubmittingConsultation ? 'Saving...' : 'Submit'}</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                    <span className="flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3 text-teal-700" />
                      <span>Legally Signed Record</span>
                    </span>
                    <span>Shortcut: <kbd className="px-1 py-0.2 bg-white rounded border border-slate-200 font-bold">Ctrl+Enter</kbd></span>
                  </div>
                </div>
              </div>
            </div>

            {viewMode === 'steps' && (
              <div className="flex justify-start pt-2">
                <button
                  type="button"
                  onClick={() => setActiveStep(3)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer"
                >
                  ← Back to Prescriptions & Labs
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* 5. MODALS: LAB ORDERS, PRESCRIPTION PREVIEW & COMPLETED        */}
      {/* ============================================================== */}
      {/* Lab Order Modal */}
      {isLabModalOpen && (
        <LabOrderModal
          currentOrders={activeConsultation.orderedLabs}
          initialPriority={activeConsultation.orderedLabPriority}
          initialNotes={activeConsultation.orderedLabInstructions}
          onClose={() => setIsLabModalOpen(false)}
          onSave={(labs, priority, notes) => {
            updateConsultationDraft({
              orderedLabs: labs,
              orderedLabPriority: priority || 'Routine',
              orderedLabInstructions: notes || 'Collect blood sample',
            });
            addToast(`Ordered ${labs.length} diagnostic investigations (${priority})`, 'success');
          }}
        />
      )}

      {/* Prescription Preview Popup Modal (Opened by "View" button or Rx History) */}
      {(isPreviewOpen || historyPreviewRx) && (
        <PrescriptionPreviewModal
          prescription={historyPreviewRx || previewPrescription}
          onClose={() => {
            setIsPreviewOpen(false);
            setHistoryPreviewRx(null);
          }}
          onSubmit={
            historyPreviewRx || activeConsultation.rxNumber
              ? undefined
              : () => handleSubmitConsultation(false)
          }
        />
      )}

      {/* Patient Appointment Documents Modal (GET /doctor-appointments/:id/documents) */}
      {isCheckupFilesOpen && patient && (
        <CheckupFilesModal
          appointment={patient}
          onClose={() => setIsCheckupFilesOpen(false)}
        />
      )}

      {/* Patient Prescription History Modal (GET /doctor-prescriptions/patients/:patientId/history) */}
      {isRxHistoryOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setIsRxHistoryOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200/90 border-t-4 border-t-teal-700 overflow-hidden flex flex-col max-h-[85vh]"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 flex items-center justify-center shrink-0">
                  <History className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-slate-900 truncate">
                    Prescription History — {patientNameDisplay}
                  </h3>
                  <p className="text-[11px] text-slate-500 font-mono truncate">
                    UHID: {patientUhidDisplay}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleOpenRxHistory}
                  disabled={rxHistoryLoading}
                  className="p-2 rounded-xl text-slate-500 hover:text-teal-700 hover:bg-teal-50 border border-slate-200 transition-colors cursor-pointer disabled:opacity-50"
                  title="Refresh history"
                >
                  <RefreshCw className={`w-4 h-4 ${rxHistoryLoading ? 'animate-spin text-teal-600' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsRxHistoryOpen(false)}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto flex-1 space-y-3">
              {rxHistoryError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                  <span>{rxHistoryError}</span>
                </div>
              )}

              {rxHistoryLoading ? (
                <div className="py-12 text-center space-y-2">
                  <RefreshCw className="w-6 h-6 animate-spin text-teal-700 mx-auto" />
                  <p className="text-xs font-semibold text-slate-600">
                    Loading patient&apos;s prescription history...
                  </p>
                </div>
              ) : rxHistoryList.length === 0 ? (
                <div className="py-10 px-6 bg-slate-50 border border-dashed border-slate-200 rounded-2xl text-center space-y-2">
                  <Pill className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-sm font-bold text-slate-700">No Prior Prescriptions Found</p>
                  <p className="text-xs text-slate-500">
                    Past prescriptions issued for {patientNameDisplay} will appear here.
                  </p>
                </div>
              ) : (
                rxHistoryList.map((rx, idx) => (
                  <div
                    key={rx.id || rx.rxNumber || idx}
                    className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 hover:border-teal-300 transition-all space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-black text-teal-900 bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-lg">
                          {rx.rxNumber || `RX-${rx.id}`}
                        </span>
                        <span className="text-xs font-bold text-slate-800">
                          {rx.diagnosis || 'General Consultation'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500">
                        <span>{rx.date || rx.dateIssued || '—'}</span>
                        <StatusBadge status={rx.status || 'New'} size="xs" />
                        <button
                          type="button"
                          onClick={() => setHistoryPreviewRx(rx)}
                          className="px-2.5 py-1 rounded-lg bg-white hover:bg-teal-50 text-teal-800 border border-slate-200 hover:border-teal-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View</span>
                        </button>
                      </div>
                    </div>

                    {(rx.medicines || []).length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {rx.medicines.map((med, mIdx) => (
                          <div
                            key={med.medicineId || mIdx}
                            className="p-2 rounded-xl bg-white border border-slate-200/80 text-[11px]"
                          >
                            <span className="font-bold text-slate-900 block">
                              {med.drugName || `Medicine #${med.medicineId}`}
                            </span>
                            <span className="text-slate-500">
                              {[med.dosage, med.frequency, med.duration].filter(Boolean).join(' • ')}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : rx.firstThreeDrugNames ? (
                      <p className="text-xs text-slate-600">{rx.firstThreeDrugNames}</p>
                    ) : null}
                  </div>
                ))
              )}
            </div>

            <div className="px-6 py-3 border-t border-slate-100 bg-slate-50/70 flex justify-end">
              <button
                type="button"
                onClick={() => setIsRxHistoryOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200/70 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Consultation Completed Confirmation Modal */}
      {isCompletedModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setIsCompletedModalOpen(false)}
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92 }}
            className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 text-center z-10 border border-slate-200/80 space-y-4"
          >
            <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center mx-auto shadow-xs">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div>
              <h3 className="text-lg font-black text-slate-900 tracking-tight">
                Consultation Completed & Submitted
              </h3>
              {activeConsultation.rxNumber && (
                <span className="inline-block mt-1.5 px-2.5 py-0.5 rounded-lg bg-teal-50 text-teal-900 border border-teal-200 font-mono text-xs font-black">
                  Rx # {activeConsultation.rxNumber}
                </span>
              )}
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                Official electronic records for <strong>{patient?.patientName}</strong> have been digitally signed. Prescriptions and investigations dispatched to pharmacy and diagnostics lab.
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setIsCompletedModalOpen(false);
                  setIsPreviewOpen(true);
                }}
                className="flex-1 py-2.5 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold rounded-xl border border-slate-200 transition-all cursor-pointer shadow-2xs flex items-center justify-center gap-1.5"
              >
                <Eye className="w-3.5 h-3.5 text-teal-700" />
                <span>View Prescription</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsCompletedModalOpen(false);
                  if (patientIndex >= 0 && patientIndex < appointments.length - 1) {
                    handleNextPatient();
                  } else {
                    setActiveTab('schedule');
                  }
                }}
                className="flex-1 py-2.5 bg-teal-800 hover:bg-teal-900 text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>{patientIndex >= 0 && patientIndex < appointments.length - 1 ? 'Next Patient' : 'Back to Schedule'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default ConsultationPage;
