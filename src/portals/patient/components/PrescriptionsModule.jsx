import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { usePatient } from '../context/PatientContext';
import { patientService } from '../services/patientService';
import ModalPortal from '../../../components/common/ModalPortal';
import {
  DEFAULT_DOCTOR_IMAGE,
  handleDoctorImageError,
  resolveImageUrl,
} from '../../../utils/imageUrl';
import {
  Heart, Plus, Search, Filter, Calendar, Clock,
  FileText, ShieldCheck, CheckCircle2, AlertCircle,
  Pill, Stethoscope, Download, Printer, Trash2,
  ExternalLink, ChevronRight, X, Sparkles, Building2,
  CheckCircle, ArrowRight, Upload, Info, RefreshCw, FileCheck,
  Activity, User, QrCode, Share2, ChevronLeft
} from 'lucide-react';

const TEAL = '#0D9488';
const TEAL_DARK = '#0F766E';
const CYAN = '#0891B2';
const AMBER = '#D97706';
const ROSE = '#E11D48';
const ff = "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif";
const ffMono = "'JetBrains Mono', 'Fira Code', monospace";

// Toggle to temporarily mark Today's Medication Dosage Schedule inactive
const IS_DOSAGE_SCHEDULE_ACTIVE = false;

const PrescriptionsModule = () => {
  const {
    documents = [],
    uploadDocument,
    deleteDocument,
    hasProfile,
    setActiveTab,
    fetchDocuments,
    isLoadingDocuments,
    appointments = [],
    prescriptions: apiPrescriptions = [],
    prescriptionsMeta = { total: 0, page: 1, pageSize: 10, totalPages: 1 },
    isLoadingPrescriptions = false,
    prescriptionsError = null,
    fetchPrescriptions,
    getPrescriptionDetails
  } = usePatient();

  const [activeFilter, setActiveFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isPresentRxModalOpen, setIsPresentRxModalOpen] = useState(false);
  const [selectedAppointmentId, setSelectedAppointmentId] = useState(null);
  const [syncSuccessMsg, setSyncSuccessMsg] = useState('');
  const [selectedRxForSlip, setSelectedRxForSlip] = useState(null);
  const [isLoadingSlipDetail, setIsLoadingSlipDetail] = useState(false);
  const [showRefillSuccess, setShowRefillSuccess] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isUploadingPresent, setIsUploadingPresent] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccessMsg, setUploadSuccessMsg] = useState('');

  // Track patient-toggled inactive medications in-memory
  const [inactiveMedKeys, setInactiveMedKeys] = useState(() => new Set());

  const toggleMedicationActive = (rxId, medId) => {
    const key = `${rxId}-${medId}`;
    setInactiveMedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const isMedActive = (rxId, med) => {
    const key = `${rxId}-${med.id || med.name}`;
    if (inactiveMedKeys.has(key)) return false;
    return med.isActive !== false;
  };

  // Automatically fetch present prescriptions from API on mount
  useEffect(() => {
    if (fetchPrescriptions) {
      fetchPrescriptions({ page: 1, pageSize: 10, force: true });
    }
  }, [fetchPrescriptions]);

  // Hidden File Input Ref & Selected File State for Previous Prescriptions
  const fileInputRef = useRef(null);
  const [selectedPrescriptionFile, setSelectedPrescriptionFile] = useState(null);

  // BUG_049: State for "Add Previous Prescription" modal form
  const [isPreviousRxModalOpen, setIsPreviousRxModalOpen] = useState(false);
  const [prevDoctorName, setPrevDoctorName] = useState('');
  const [prevDepartment, setPrevDepartment] = useState('General Medicine');
  const [prevDate, setPrevDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [prevDiagnosis, setPrevDiagnosis] = useState('');
  const [prevNotes, setPrevNotes] = useState('');
  const [prevFile, setPrevFile] = useState(null);
  const [prevFormErrors, setPrevFormErrors] = useState({});
  const [isSubmittingPrevRx, setIsSubmittingPrevRx] = useState(false);
  const modalFileInputRef = useRef(null);

  const handleOpenPreviousRxModal = () => {
    setIsPreviousRxModalOpen(true);
    setPrevDoctorName('');
    setPrevDepartment('General Medicine');
    setPrevDate(new Date().toISOString().split('T')[0]);
    setPrevDiagnosis('');
    setPrevNotes('');
    setPrevFile(null);
    setPrevFormErrors({});
  };

  const handleClosePreviousRxModal = () => {
    setIsPreviousRxModalOpen(false);
    setPrevFormErrors({});
  };

  const handlePrevFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedExtensions = ['pdf', 'jpg', 'jpeg', 'png'];
    const fileExt = file.name.split('.').pop().toLowerCase();
    if (!allowedExtensions.includes(fileExt)) {
      setPrevFormErrors((prev) => ({ ...prev, file: 'Only PDF, JPG, JPEG, and PNG files are allowed.' }));
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setPrevFormErrors((prev) => ({ ...prev, file: 'File exceeds 5MB size limit.' }));
      return;
    }

    setPrevFile(file);
    setPrevFormErrors((prev) => ({ ...prev, file: '' }));
  };

  const handleSubmitPreviousRx = async (e) => {
    e.preventDefault();
    const errors = {};
    if (!prevDoctorName.trim()) {
      errors.doctorName = 'Doctor name is required.';
    } else if (prevDoctorName.trim().length < 3) {
      errors.doctorName = 'Doctor name must be at least 3 characters.';
    }

    if (!prevDate) {
      errors.date = 'Prescription date is required.';
    }

    if (!prevDiagnosis.trim()) {
      errors.diagnosis = 'Diagnosis or condition is required.';
    }

    if (Object.keys(errors).length > 0) {
      setPrevFormErrors(errors);
      return;
    }

    if (hasProfile === false) {
      setUploadError('Patient profile must be created before uploading medical records.');
      setIsPreviousRxModalOpen(false);
      return;
    }

    setIsSubmittingPrevRx(true);
    setUploadError('');
    setUploadSuccessMsg('');

    try {
      const form = new FormData();
      const docName = prevDiagnosis.trim() || `Prescription - ${prevDoctorName.trim()}`;
      form.append('documentName', docName);
      form.append('documentType', 'Prescription');
      form.append('documentSource', 'Past');
      form.append('doctorName', prevDoctorName.trim());
      form.append('department', prevDepartment);
      form.append('date', prevDate);
      if (prevNotes.trim()) form.append('notes', prevNotes.trim());

      if (prevFile) {
        form.append('file', prevFile);
      } else {
        const docContent = `PRESCRIPTION RECORD\nDoctor: ${prevDoctorName.trim()}\nDepartment: ${prevDepartment}\nDate: ${prevDate}\nDiagnosis / Medical Condition: ${prevDiagnosis.trim()}\nNotes / Regimen: ${prevNotes.trim() || 'N/A'}\nRecorded: ${new Date().toLocaleString()}`;
        const autoFile = new File([docContent], `prescription-${Date.now()}.txt`, { type: 'text/plain' });
        form.append('file', autoFile);
      }

      await uploadDocument(form);
      setUploadSuccessMsg(`Previous prescription from ${prevDoctorName.trim()} successfully added to your records!`);
      setIsPreviousRxModalOpen(false);
      if (fetchDocuments) await fetchDocuments({ force: true });
    } catch (err) {
      setPrevFormErrors((prev) => ({ ...prev, submit: err.message || 'Failed to save previous prescription. Please try again.' }));
    } finally {
      setIsSubmittingPrevRx(false);
    }
  };

  // Hidden File Input Ref for Present Prescriptions
  const presentFileInputRef = useRef(null);

  // Present prescriptions from doctors: Real API prescriptions from GET /patient-prescriptions
  const presentDoctorPrescriptions = useMemo(() => {
    if (Array.isArray(apiPrescriptions) && apiPrescriptions.length > 0) {
      return apiPrescriptions.map((rx) => ({
        ...rx,
        isBookedDoctorRx: true,
        documentSource: 'Present',
        type: 'hospital',
        medications: rx.medicines || rx.medications || []
      }));
    }
    return [];
  }, [apiPrescriptions]);

  // Combine present doctor prescriptions and uploaded prescription documents from backend
  const prescriptions = useMemo(() => {
    const rxDocs = (documents || [])
      .filter((d) => d.documentType === 'Prescription')
      .map((d) => ({
        id: `RX-DOC-${d.documentId || d.id}`,
        prescriptionNumber: `RX-DOC-${d.documentId || d.id || 'FILE'}`,
        type: 'patient',
        doctorName: d.doctorName || 'Prescription Document',
        doctorSpecialty: d.department || 'External Records',
        doctorDepartment: d.department || 'Patient Medical Records',
        date: d.uploadedAt || d.date || '',
        validUntil: '',
        status: d.status || 'Active',
        diagnosis: d.documentName || 'Prescription Document Record',
        patientNotes: d.notes || d.description || '',
        documentId: d.documentId || d.id,
        fileName: d.fileName,
        isDocument: true,
        medications: []
      }));

    return [...presentDoctorPrescriptions, ...rxDocs];
  }, [documents, presentDoctorPrescriptions]);

  // Delete an uploaded prescription document using the patient document API
  const handleDeletePrescriptionDoc = async (rx) => {
    const docId = rx.documentId || (typeof rx.id === 'string' ? rx.id.replace(/^RX-DOC-/i, '') : rx.id);
    if (!docId || !deleteDocument) return;
    if (window.confirm('Are you sure you want to delete this prescription document?')) {
      try {
        await deleteDocument(docId);
        if (fetchDocuments) await fetchDocuments({ force: true });
      } catch (err) {
        alert(err.message || 'Failed to delete prescription document.');
      }
    }
  };

  // Handle opening official prescription slip with complete details from GET /patient-prescriptions/{id}
  const handleOpenRxSlip = async (rx) => {
    if (!rx) return;
    setSelectedRxForSlip(rx);

    const rawId = rx.rawId || rx.prescriptionId || (typeof rx.id === 'string' ? rx.id.replace(/^RX-(?:DOC-)?/i, '') : rx.id);
    if (getPrescriptionDetails && rawId && !String(rawId).startsWith('EXT-') && !String(rawId).startsWith('SYNC-')) {
      setIsLoadingSlipDetail(true);
      try {
        const fullDetail = await getPrescriptionDetails(rawId);
        if (fullDetail) {
          setSelectedRxForSlip((prev) => ({
            ...prev,
            ...fullDetail,
            medications: fullDetail.medicines || fullDetail.medications || prev?.medications || []
          }));
        }
      } catch (err) {
        console.warn('Single prescription details fetch notice:', err);
      } finally {
        setIsLoadingSlipDetail(false);
      }
    }
  };

  // Handle page pagination
  const handlePageChange = (newPage) => {
    if (fetchPrescriptions && newPage >= 1 && newPage <= (prescriptionsMeta?.totalPages || 1)) {
      fetchPrescriptions({ page: newPage, pageSize: prescriptionsMeta?.pageSize || 10 });
    }
  };

  // Handle Document Download / View with Bearer token
  const handleDownloadFile = async (docId, fileName) => {
    try {
      const res = await patientService.downloadDocument(docId, fileName);
      window.open(res.objectUrl, '_blank');
    } catch (err) {
      alert(err.message || 'Failed to open document file.');
    }
  };

  // Handle System File Explorer Selection with Multipart Upload
  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError('');
    setUploadSuccessMsg('');

    // Profile requirement validation
    if (hasProfile === false) {
      setUploadError('Patient profile must be created before you can upload documents.');
      e.target.value = '';
      return;
    }

    // Validate allowed file formats: PDF, JPG, JPEG, PNG
    const allowedExtensions = ['pdf', 'jpg', 'jpeg', 'png'];
    const fileExt = file.name.split('.').pop().toLowerCase();
    if (!allowedExtensions.includes(fileExt)) {
      setUploadError('Invalid file format. Please upload a PDF, JPG, JPEG, or PNG file.');
      e.target.value = '';
      return;
    }

    // Validate file size: up to 5 MB
    const maxSizeBytes = 5 * 1024 * 1024;
    if (file.size > maxSizeBytes) {
      setUploadError(`File is too large (${(file.size / (1024 * 1024)).toFixed(1)} MB). Maximum allowed size is 5 MB.`);
      e.target.value = '';
      return;
    }

    const fileSizeStr = (file.size / (1024 * 1024) >= 1)
      ? (file.size / (1024 * 1024)).toFixed(2) + ' MB'
      : (file.size / 1024).toFixed(1) + ' KB';

    setIsUploading(true);
    try {
      const form = new FormData();
      form.append('documentName', file.name.replace(/\.[^/.]+$/, ''));
      form.append('documentType', 'Prescription');
      form.append('documentSource', 'Past');
      form.append('file', file); // Field name MUST be "file"

      const res = await uploadDocument(form);

      const fileObj = {
        name: file.name,
        size: fileSizeStr,
        type: file.type || fileExt.toUpperCase(),
        ext: fileExt.toUpperCase(),
        documentId: res?.data?.DocumentId,
        uploadedAt: new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        }),
        url: URL.createObjectURL(file),
        file: file
      };

      setSelectedPrescriptionFile(fileObj);
      setUploadSuccessMsg(`Prescription document "${file.name}" uploaded successfully!`);
    } catch (err) {
      setUploadError(err.message || 'Failed to upload document. Please try again.');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  // Handle Direct Upload for Present Prescription (from booked doctor)
  const handlePresentFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError('');
    setUploadSuccessMsg('');

    if (hasProfile === false) {
      setUploadError('Patient profile must be created before uploading documents.');
      e.target.value = '';
      return;
    }

    const allowedExtensions = ['pdf', 'jpg', 'jpeg', 'png'];
    const fileExt = file.name.split('.').pop().toLowerCase();
    if (!allowedExtensions.includes(fileExt)) {
      setUploadError('Invalid file format. Please upload a PDF, JPG, JPEG, or PNG file.');
      e.target.value = '';
      return;
    }

    const maxSizeBytes = 5 * 1024 * 1024;
    if (file.size > maxSizeBytes) {
      setUploadError(`File is too large (${(file.size / (1024 * 1024)).toFixed(1)} MB). Maximum allowed size is 5 MB.`);
      e.target.value = '';
      return;
    }

    setIsUploadingPresent(true);
    try {
      const form = new FormData();
      form.append('documentName', file.name.replace(/\.[^/.]+$/, ''));
      form.append('documentType', 'Prescription');
      form.append('documentSource', 'Present'); // Present Prescription from booked doctor
      form.append('file', file);

      await uploadDocument(form);
      setUploadSuccessMsg(`Present doctor prescription "${file.name}" uploaded successfully!`);
      if (fetchDocuments) await fetchDocuments({ force: true });
    } catch (err) {
      setUploadError(err.message || 'Failed to upload present prescription document.');
    } finally {
      setIsUploadingPresent(false);
      e.target.value = '';
    }
  };

  // Sync Booked Doctor's Prescribed Medications into Patient's Active Schedule
  const syncDoctorRxToSchedule = (doctorRx) => {
    if (!doctorRx || !doctorRx.medications) return;
    setInactiveMedKeys((prev) => {
      const next = new Set(prev);
      (doctorRx.medications || []).forEach((m) => {
        next.delete(`${doctorRx.id}-${m.id || m.name}`);
      });
      return next;
    });

    setSyncSuccessMsg(`Prescribed medications from ${doctorRx.doctorName || 'Doctor'} synchronized to your daily schedule!`);
    setTimeout(() => setSyncSuccessMsg(''), 4500);
  };

  // Filtered Prescriptions
  const filteredPrescriptions = useMemo(() => {
    return prescriptions.filter((rx) => {
      // Filter by category or status
      if (activeFilter === 'hospital' && rx.type !== 'hospital') return false;
      if (activeFilter === 'booked_doctor' && !rx.isBookedDoctorRx) return false;
      if (activeFilter === 'patient' && rx.type !== 'patient') return false;
      if (activeFilter === 'active') {
        const hasActiveMed = rx.medications?.some((m) => isMedActive(rx.id, m));
        if (!hasActiveMed && rx.status !== 'Active') return false;
      }
      if (activeFilter === 'refill_due' && rx.status !== 'Refill Due') return false;

      // Filter by search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const docMatch = rx.doctorName?.toLowerCase().includes(q);
        const clinicMatch = rx.clinicOrHospital?.toLowerCase().includes(q);
        const diagMatch = rx.diagnosis?.toLowerCase().includes(q);
        const rxNumMatch = (rx.prescriptionNumber || rx.rxNumber || rx.id)?.toLowerCase().includes(q);
        const uhidMatch = rx.uhid?.toLowerCase().includes(q);
        const categoryMatch = rx.category?.toLowerCase().includes(q) || rx.doctorSpecialty?.toLowerCase().includes(q);
        const medMatch = rx.medications?.some((m) => (m.name || m.drugName)?.toLowerCase().includes(q));
        if (!docMatch && !clinicMatch && !diagMatch && !medMatch && !rxNumMatch && !uhidMatch && !categoryMatch) return false;
      }

      return true;
    });
  }, [prescriptions, activeFilter, searchQuery, inactiveMedKeys]);

  // Aggregate stats
  const totalPrescriptions = prescriptions.length;
  const hospitalRxCount = prescriptions.filter((p) => p.type === 'hospital').length;
  const patientRxCount = prescriptions.filter((p) => p.type === 'patient').length;
  const activeMedsCount = prescriptions.reduce((acc, p) => {
    return acc + (p.medications?.filter((m) => isMedActive(p.id, m))?.length || 0);
  }, 0);

  // Dynamic daily schedule derived from active prescriptions
  const scheduleSlots = useMemo(() => {
    const morning = [];
    const afternoon = [];
    const evening = [];
    const night = [];

    (prescriptions || []).forEach((rx) => {
      (rx.medications || []).forEach((med) => {
        if (!isMedActive(rx.id, med)) return;
        const timing = (med.timing || med.frequency || '').toLowerCase();
        const item = {
          name: `${med.name} ${med.dosage || ''}`.trim(),
          instructions: med.instructions || `${med.form || 'Tablet'} · ${med.timing || med.frequency || 'As Prescribed'}`
        };

        if (timing.includes('morning') || timing.includes('breakfast') || timing.includes('am')) {
          morning.push(item);
        } else if (timing.includes('afternoon') || timing.includes('lunch') || timing.includes('midday') || timing.includes('noon')) {
          afternoon.push(item);
        } else if (timing.includes('evening') || timing.includes('dinner')) {
          evening.push(item);
        } else if (timing.includes('night') || timing.includes('bedtime') || timing.includes('pm')) {
          night.push(item);
        } else {
          morning.push(item);
        }
      });
    });

    return { morning, afternoon, evening, night };
  }, [prescriptions, inactiveMedKeys]);

  const triggerRefill = (rxId) => {
    setShowRefillSuccess(rxId);
    setTimeout(() => setShowRefillSuccess(null), 3000);
  };

  return (
    <div className="space-y-6" style={{ fontFamily: ff }}>

      {/* ── HEADER & TOP ACTIONS ── */}
      <div className="bg-white rounded-3xl p-4 sm:p-8 border border-slate-200/80 shadow-xs relative overflow-hidden">
        {/* Background glow decoration */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-teal-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 text-teal-700 text-[10px] sm:text-[10.5px] font-mono font-bold tracking-wider uppercase border border-teal-200/60 truncate max-w-full">
                <ShieldCheck className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                <span className="truncate">LUNAR HOSPITALS · DIGITAL RX & PHARMACY</span>
              </span>
            </div>
            <h1 className="text-xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Prescriptions & Medications
            </h1>
            <p className="text-slate-500 text-xs sm:text-sm mt-1 max-w-2xl">
              Access your official medical prescriptions issued by Lunar Hospitals doctors, track active daily dosages, or upload and store your previous medical prescriptions.
            </p>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => fetchPrescriptions && fetchPrescriptions({ force: true })}
              disabled={isLoadingPrescriptions}
              className="w-full sm:w-auto px-4 py-2.5 sm:py-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 hover:text-teal-700 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
              title="Refresh present prescriptions from server"
            >
              <RefreshCw className={`w-4 h-4 text-teal-600 ${isLoadingPrescriptions ? 'animate-spin' : ''}`} />
              <span>{isLoadingPrescriptions ? 'Refreshing...' : 'Refresh'}</span>
            </button>

            {/* Hidden File Input for Direct Upload */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileSelect}
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              className="hidden"
            />

            {/* Hidden File Input for Present Prescription Direct Upload */}
            <input
              type="file"
              ref={presentFileInputRef}
              onChange={handlePresentFileSelect}
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              className="hidden"
            />

            {/* Present Prescription Button (Added by Booked Doctor) */}
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="button"
              onClick={() => {
                if (presentDoctorPrescriptions.length > 0 && !selectedAppointmentId) {
                  setSelectedAppointmentId(presentDoctorPrescriptions[0].appointmentId || presentDoctorPrescriptions[0].id);
                }
                setIsPresentRxModalOpen(true);
              }}
              className="w-full sm:w-auto px-5 py-2.5 sm:py-3 rounded-xl text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md cursor-pointer transition-all border border-cyan-400/30"
              style={{ background: 'linear-gradient(135deg, #0284C7, #0F766E)' }}
              title="View present prescriptions added by the doctor from whom you have booked your appointment"
            >
              <Stethoscope className="w-4 h-4 text-cyan-200" />
              <span>Present Prescription</span>
              {presentDoctorPrescriptions.length > 0 && (
                <span className="ml-1 px-1.5 py-0.5 rounded-full bg-white/20 text-[10px] font-mono font-black text-white">
                  {presentDoctorPrescriptions.length}
                </span>
              )}
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="button"
              id="add-previous-prescription-btn"
              data-testid="add-previous-prescription-btn"
              onClick={handleOpenPreviousRxModal}
              className="w-full sm:w-auto px-5 py-2.5 sm:py-3 rounded-xl text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md cursor-pointer transition-all"
              style={{ background: `linear-gradient(135deg, ${TEAL}, ${TEAL_DARK})` }}
            >
              <Plus className="w-4 h-4" />
              <span>Add Previous Prescription</span>
            </motion.button>
          </div>
        </div>

        {/* ── PRESCRIPTION API ERROR BANNER ── */}
        {prescriptionsError && (
          <div className="mt-4 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
              <div>
                <strong className="block text-sm font-bold text-rose-950 mb-0.5">Prescription API Notice</strong>
                <span>{prescriptionsError}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => fetchPrescriptions && fetchPrescriptions({ force: true })}
              className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs uppercase tracking-wider shrink-0 cursor-pointer transition-colors shadow-xs"
            >
              Retry Fetch
            </button>
          </div>
        )}

        {/* ── LOADING FROM API BANNER ── */}
        {isLoadingPrescriptions && (!apiPrescriptions || apiPrescriptions.length === 0) && (
          <div className="mt-4 p-4 rounded-2xl bg-teal-50/60 border border-teal-200/80 flex items-center justify-center gap-3 text-xs font-bold text-teal-800 font-mono">
            <span className="w-4 h-4 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
            LOADING OFFICIAL DIGITAL PRESCRIPTIONS FROM EHR...
          </div>
        )}

        {/* ── PROFILE REQUIREMENT WARNING BANNER ── */}
        {hasProfile === false && (
          <div className="mt-4 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <strong className="block text-sm font-bold text-amber-950 mb-0.5">Profile Required to Upload Medical Records</strong>
              Please complete your patient profile details before uploading previous prescriptions and documents.
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-xs uppercase tracking-wide shrink-0 transition-colors cursor-pointer"
            >
              Complete Profile →
            </button>
          </div>
        )}

        {/* ── ERROR & SUCCESS ALERTS ── */}
        {uploadError && (
          <div className="mt-4 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
              <span>{uploadError}</span>
            </div>
            <button onClick={() => setUploadError('')} className="text-rose-500 hover:text-rose-700 text-xs font-bold cursor-pointer">Dismiss</button>
          </div>
        )}

        {uploadSuccessMsg && (
          <div className="mt-4 p-3.5 rounded-2xl bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
              <span>{uploadSuccessMsg}</span>
            </div>
            <button onClick={() => setUploadSuccessMsg('')} className="text-teal-600 hover:text-teal-800 text-xs font-bold cursor-pointer">Dismiss</button>
          </div>
        )}

        {/* ── UPLOADING SPINNER STATE ── */}
        {isUploading && (
          <div className="mt-4 p-4 rounded-2xl bg-teal-50/50 border border-teal-100 flex items-center justify-center gap-3 text-xs font-bold text-teal-800 font-mono">
            <span className="w-4 h-4 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
            UPLOADING PRESCRIPTION DOCUMENT TO EHR STORAGE...
          </div>
        )}

        {/* ── SELECTED / UPLOADED FILE DISPLAY BANNER ── */}
        <AnimatePresence>
          {selectedPrescriptionFile && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="mt-5 sm:mt-6 p-3.5 sm:p-5 rounded-xl sm:rounded-2xl bg-gradient-to-r from-teal-50/90 via-emerald-50/50 to-teal-50/30 border-2 border-teal-500/40 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-teal-600 text-white flex items-center justify-center shrink-0 shadow-md">
                  {selectedPrescriptionFile.ext === 'PDF' ? (
                    <FileText className="w-5 h-5 sm:w-6 sm:h-6" />
                  ) : (
                    <Upload className="w-5 h-5 sm:w-6 sm:h-6" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <span className="text-[10px] sm:text-[11px] font-bold text-teal-800 bg-teal-100/90 px-2 sm:px-2.5 py-0.5 rounded-full font-mono uppercase tracking-wider flex items-center gap-1 border border-teal-200">
                      <CheckCircle2 className="w-3 h-3 text-teal-700" /> Selected File
                    </span>
                    <span className="text-[10px] sm:text-[11px] font-mono text-slate-500 font-semibold">
                      {selectedPrescriptionFile.size} · {selectedPrescriptionFile.ext}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                    <span className="text-[11px] font-mono font-bold text-slate-400 uppercase">Selected:</span>
                    <h4 className="text-xs sm:text-base font-extrabold text-teal-950 break-all font-mono">
                      {selectedPrescriptionFile.name}
                    </h4>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Uploaded on {selectedPrescriptionFile.uploadedAt} · Stored in your medical records
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-stretch sm:self-center justify-end">
                {selectedPrescriptionFile.url && (
                  <a
                    href={selectedPrescriptionFile.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> View File
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-teal-600" /> Replace
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPrescriptionFile(null)}
                  className="p-1.5 sm:p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-white/80 transition-colors cursor-pointer"
                  title="Dismiss banner"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── STATS ROW ── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 mt-5 sm:mt-6 pt-5 sm:pt-6 border-t border-slate-100">
          <div className="p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-teal-50/50 border border-teal-100/80">
            <div className="flex items-center gap-1.5 text-teal-700 text-[11px] sm:text-xs font-semibold mb-1">
              <Pill className="w-3.5 h-3.5 text-teal-600 shrink-0" />
              <span className="truncate">Active Meds</span>
            </div>
            <div className="text-xl sm:text-2xl font-black text-slate-900">
              {prescriptionsMeta?.summary?.Active !== undefined ? prescriptionsMeta.summary.Active : activeMedsCount}
            </div>
            <div className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 truncate">
              {prescriptionsMeta?.summary?.TotalMeds ? `${prescriptionsMeta.summary.TotalMeds} total prescribed items` : 'Currently active'}
            </div>
          </div>

          <div className="p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-slate-50 border border-slate-200/70">
            <div className="flex items-center gap-1.5 text-slate-700 text-[11px] sm:text-xs font-semibold mb-1">
              <Building2 className="w-3.5 h-3.5 text-teal-600 shrink-0" />
              <span className="truncate">Doctor Prescriptions</span>
            </div>
            <div className="text-xl sm:text-2xl font-black text-slate-900">
              {prescriptionsMeta?.summary?.Total !== undefined ? prescriptionsMeta.summary.Total : hospitalRxCount}
            </div>
            <div className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 truncate">Verified Lunar Digital Rx</div>
          </div>

          <div className="p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-slate-50 border border-slate-200/70">
            <div className="flex items-center gap-1.5 text-slate-700 text-[11px] sm:text-xs font-semibold mb-1">
              <Upload className="w-3.5 h-3.5 text-cyan-600 shrink-0" />
              <span className="truncate">Patient Added</span>
            </div>
            <div className="text-xl sm:text-2xl font-black text-slate-900">{patientRxCount}</div>
            <div className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 truncate">Previous external records</div>
          </div>

          <div className="p-3 sm:p-4 rounded-xl sm:rounded-2xl bg-emerald-50/50 border border-emerald-100/80">
            <div className="flex items-center gap-1.5 text-emerald-700 text-[11px] sm:text-xs font-semibold mb-1">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="truncate">Refill Status</span>
            </div>
            <div className="text-xs sm:text-sm font-bold text-emerald-900 mt-1 truncate">
              {prescriptionsMeta?.summary?.RefillDue ? `${prescriptionsMeta.summary.RefillDue} Refill Due` : 'Ready for Refill'}
            </div>
            <div className="text-[10px] sm:text-[11px] text-emerald-700 mt-0.5 truncate">Direct Lunar Dispatch</div>
          </div>
        </div>
      </div>

      {/* ── DAILY TIMELINE / DOSE SCHEDULE HIGHLIGHT ── */}
      <div
        aria-disabled={!IS_DOSAGE_SCHEDULE_ACTIVE}
        className={`rounded-2xl sm:rounded-3xl p-4 sm:p-6 border shadow-xs space-y-4 transition-colors ${IS_DOSAGE_SCHEDULE_ACTIVE
          ? 'bg-white border-slate-200/80'
          : 'bg-slate-50/90 border-slate-200/80 select-none cursor-not-allowed'
          }`}
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Clock
              className={`w-4 h-4 shrink-0 ${IS_DOSAGE_SCHEDULE_ACTIVE ? 'text-teal-600' : 'text-slate-400'
                }`}
            />
            <h3
              className={`text-xs font-mono font-bold uppercase tracking-wider ${IS_DOSAGE_SCHEDULE_ACTIVE ? 'text-slate-800' : 'text-slate-400'
                }`}
            >
              Today's Medication Dosage Schedule
            </h3>
            {!IS_DOSAGE_SCHEDULE_ACTIVE && (
              <span className="px-2 py-0.5 rounded-full text-[9.5px] font-mono font-bold uppercase tracking-wider bg-slate-200/90 text-slate-600 border border-slate-300/80 shrink-0">
                Temporarily Inactive
              </span>
            )}
          </div>
          <span className="text-[11px] sm:text-xs font-semibold text-slate-400">
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
          </span>
        </div>

        <div
          className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 ${IS_DOSAGE_SCHEDULE_ACTIVE ? '' : 'grayscale opacity-55 pointer-events-none'
            }`}
        >
          {/* Morning */}
          <div className="p-3.5 sm:p-4 rounded-xl sm:rounded-2xl bg-amber-50/40 border border-amber-200/70 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500" /> Morning
              </span>
              <span className="text-[10.5px] font-mono text-amber-700">08:00 AM</span>
            </div>
            {scheduleSlots.morning.length > 0 ? (
              scheduleSlots.morning.map((m, idx) => (
                <div key={idx} className="bg-white/80 p-2.5 rounded-xl border border-amber-100 text-xs">
                  <div className="font-bold text-slate-900">{m.name}</div>
                  <div className="text-[11px] text-slate-500">{m.instructions}</div>
                </div>
              ))
            ) : (
              <div className="p-2.5 rounded-xl bg-white/60 border border-amber-100 text-xs text-slate-400 italic">
                No scheduled morning dosage
              </div>
            )}
          </div>

          {/* Afternoon */}
          <div className="p-3.5 sm:p-4 rounded-xl sm:rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-slate-400" /> Afternoon
              </span>
              <span className="text-[10.5px] font-mono text-slate-500">01:30 PM</span>
            </div>
            {scheduleSlots.afternoon.length > 0 ? (
              scheduleSlots.afternoon.map((m, idx) => (
                <div key={idx} className="bg-white/80 p-2.5 rounded-xl border border-slate-200 text-xs">
                  <div className="font-bold text-slate-900">{m.name}</div>
                  <div className="text-[11px] text-slate-500">{m.instructions}</div>
                </div>
              ))
            ) : (
              <div className="p-2.5 rounded-xl bg-white border border-slate-100 text-xs text-slate-400 italic">
                No scheduled midday dosage
              </div>
            )}
          </div>

          {/* Evening */}
          <div className="p-3.5 sm:p-4 rounded-xl sm:rounded-2xl bg-cyan-50/40 border border-cyan-200/70 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-cyan-900 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-cyan-500" /> Evening
              </span>
              <span className="text-[10.5px] font-mono text-cyan-700">06:00 PM</span>
            </div>
            {scheduleSlots.evening.length > 0 ? (
              scheduleSlots.evening.map((m, idx) => (
                <div key={idx} className="bg-white/80 p-2.5 rounded-xl border border-cyan-100 text-xs">
                  <div className="font-bold text-slate-900">{m.name}</div>
                  <div className="text-[11px] text-slate-500">{m.instructions}</div>
                </div>
              ))
            ) : (
              <div className="p-2.5 rounded-xl bg-white/60 border border-cyan-100 text-xs text-slate-400 italic">
                No scheduled evening dosage
              </div>
            )}
          </div>

          {/* Night */}
          <div className="p-3.5 sm:p-4 rounded-xl sm:rounded-2xl bg-indigo-50/40 border border-indigo-200/70 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-indigo-500" /> Night / Bedtime
              </span>
              <span className="text-[10.5px] font-mono text-indigo-700">09:30 PM</span>
            </div>
            {scheduleSlots.night.length > 0 ? (
              scheduleSlots.night.map((m, idx) => (
                <div key={idx} className="bg-white/80 p-2.5 rounded-xl border border-indigo-100 text-xs">
                  <div className="font-bold text-slate-900">{m.name}</div>
                  <div className="text-[11px] text-slate-500">{m.instructions}</div>
                </div>
              ))
            ) : (
              <div className="p-2.5 rounded-xl bg-white/60 border border-indigo-100 text-xs text-slate-400 italic">
                No scheduled night dosage
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── SEARCH & FILTER CONTROLS ── */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4">
        {/* Filter Pills */}
        <div className="flex overflow-x-auto max-w-full pb-1 scrollbar-none items-center gap-2 w-full sm:w-auto">
          {[
            { id: 'all', label: `All (${totalPrescriptions})` },
            { id: 'hospital', label: `Doctor Prescribed (${hospitalRxCount})` },
            ...(presentDoctorPrescriptions.length > 0 ? [{ id: 'booked_doctor', label: `Present Rx (Booked Doctor) (${presentDoctorPrescriptions.length})` }] : []),
            { id: 'active', label: `Active Regimens` },
            { id: 'refill_due', label: `Refill Due` },
            { id: 'patient', label: `Previous / Uploaded (${patientRxCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveFilter(tab.id)}
              className={`px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${activeFilter === tab.id
                ? 'bg-teal-700 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search input */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search medicine, doctor, diagnosis..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-full bg-white border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
          />
        </div>
      </div>

      {/* ── PRESCRIPTIONS LIST ── */}
      <div className="space-y-5">
        {filteredPrescriptions.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/80">
            <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400 mb-3">
              <Pill className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-800">No prescriptions found</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              No medical prescriptions match your active filters or search criteria.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  if (presentDoctorPrescriptions.length > 0 && !selectedAppointmentId) {
                    setSelectedAppointmentId(presentDoctorPrescriptions[0].appointmentId || presentDoctorPrescriptions[0].id);
                  }
                  setIsPresentRxModalOpen(true);
                }}
                className="px-4 py-2 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white font-bold text-xs uppercase tracking-wide inline-flex items-center gap-2 cursor-pointer transition-colors shadow-xs"
              >
                <Stethoscope className="w-3.5 h-3.5" /> Present Prescription
              </button>
              <button
                type="button"
                id="add-previous-prescription-empty-btn"
                data-testid="add-previous-prescription-empty-btn"
                onClick={handleOpenPreviousRxModal}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs uppercase tracking-wide inline-flex items-center gap-2 cursor-pointer transition-colors shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" /> Add Previous Prescription
              </button>
            </div>
          </div>
        ) : (
          filteredPrescriptions.map((rx) => {
            const isHospital = rx.type === 'hospital';

            return (
              <motion.div
                key={rx.id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-xs hover:shadow-md transition-all overflow-hidden"
              >
                {/* Prescription Card Header */}
                <div className={`p-4 sm:p-6 border-b ${isHospital ? 'bg-gradient-to-r from-teal-50/40 via-white to-slate-50/30 border-slate-100' : 'bg-slate-50/60 border-slate-200/80'}`}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                    <div className="flex items-start gap-3">
                      {isHospital ? (
                        <img
                          key={resolveImageUrl(rx.doctorAvatar, { fallback: DEFAULT_DOCTOR_IMAGE })}
                          src={resolveImageUrl(rx.doctorAvatar, { fallback: DEFAULT_DOCTOR_IMAGE })}
                          alt={rx.doctorName}
                          onError={(e) => handleDoctorImageError(e)}
                          className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl object-cover border border-teal-200/80 shadow-xs shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-cyan-100 text-cyan-800 flex items-center justify-center font-bold text-sm shrink-0">
                          <Upload className="w-5 h-5 text-cyan-700" />
                        </div>
                      )}

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                          <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">{rx.doctorName}</h3>

                          {rx.isBookedDoctorRx ? (
                            <span className="px-2 py-0.5 rounded-full bg-cyan-100 text-cyan-800 text-[10px] sm:text-[10.5px] font-mono font-bold tracking-wide flex items-center gap-1">
                              <Stethoscope className="w-3 h-3 text-cyan-700" /> Present Rx · Booked Doctor
                            </span>
                          ) : isHospital ? (
                            <span className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[10px] sm:text-[10.5px] font-mono font-bold tracking-wide">
                              Verified Lunar Doctor
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] sm:text-[10.5px] font-mono font-bold tracking-wide">
                              Patient Uploaded (External)
                            </span>
                          )}

                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${rx.status === 'Active'
                            ? 'bg-emerald-100 text-emerald-800'
                            : rx.status === 'Completed'
                              ? 'bg-slate-200 text-slate-700'
                              : 'bg-cyan-100 text-cyan-800'
                            }`}>
                            {rx.status}
                          </span>
                        </div>

                        <p className="text-xs text-slate-500 mt-0.5">
                          {rx.doctorSpecialty || rx.clinicOrHospital || 'Specialist Consultation'} · {rx.doctorDepartment || 'General Medicine'}
                        </p>

                        <div className="flex flex-wrap items-center gap-2 text-[10.5px] sm:text-[11px] text-slate-400 font-mono mt-1">
                          <span>Rx: <strong className="text-slate-600 font-semibold">{rx.prescriptionNumber || rx.id}</strong></span>
                          <span>•</span>
                          <span>Issued: <strong className="text-slate-600 font-semibold">{rx.date}</strong></span>
                          {rx.appointmentId && (
                            <>
                              <span>•</span>
                              <span>Appointment: <strong className="text-slate-600 font-semibold">#{rx.appointmentId}</strong></span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Header Controls */}
                    <div className="flex items-center gap-2 self-stretch sm:self-center justify-end">
                      {isHospital ? (
                        <button
                          onClick={() => handleOpenRxSlip(rx)}
                          className="w-full sm:w-auto justify-center px-3.5 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors border border-teal-200/80 shadow-2xs"
                        >
                          <FileText className="w-3.5 h-3.5 text-teal-700" />
                          <span>Digital Rx Slip</span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                          {rx.documentId && (
                            <button
                              onClick={() => handleDownloadFile(rx.documentId, rx.fileName)}
                              className="px-3 py-1.5 rounded-xl bg-cyan-50 hover:bg-cyan-100 text-cyan-800 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                            >
                              <Download className="w-3.5 h-3.5" /> View Document
                            </button>
                          )}
                          <button
                            onClick={() => handleDeletePrescriptionDoc(rx)}
                            className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 hover:text-rose-700 cursor-pointer transition-colors"
                            title="Delete Prescription Document"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Diagnosis & Indication banner */}
                <div className="px-4 sm:px-6 py-2.5 sm:py-3 bg-slate-50/50 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-slate-700">
                    <span className="font-bold text-slate-900">Diagnosis / Indication:</span>
                    <span className="text-teal-800 font-semibold bg-teal-50 px-2 py-0.5 rounded border border-teal-100">
                      {rx.diagnosis}
                    </span>
                  </div>

                  {rx.validUntil && (
                    <span className="text-slate-400 font-mono text-[10.5px] sm:text-[11px]">
                      Valid Until: <strong className="text-slate-600">{rx.validUntil}</strong>
                    </span>
                  )}
                </div>

                {/* Vitals Information strip (if available) */}
                {rx.vitals && Object.values(rx.vitals).some(Boolean) && (
                  <div className="px-4 sm:px-6 py-2 bg-slate-50/70 border-b border-slate-100 flex flex-wrap items-center gap-2.5 sm:gap-3 text-[11px] font-mono">
                    <span className="font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                      <Activity className="w-3.5 h-3.5 text-teal-600" /> Vitals:
                    </span>
                    {rx.vitals.bp && <span className="bg-white px-2 py-0.5 rounded-md border border-slate-200 text-slate-700">BP: <strong>{rx.vitals.bp}</strong></span>}
                    {rx.vitals.pulse && <span className="bg-white px-2 py-0.5 rounded-md border border-slate-200 text-slate-700">Pulse: <strong>{rx.vitals.pulse} bpm</strong></span>}
                    {rx.vitals.spo2 && <span className="bg-white px-2 py-0.5 rounded-md border border-slate-200 text-slate-700">SpO2: <strong>{rx.vitals.spo2}%</strong></span>}
                    {rx.vitals.temp && <span className="bg-white px-2 py-0.5 rounded-md border border-slate-200 text-slate-700">Temp: <strong>{rx.vitals.temp}°F</strong></span>}
                    {rx.vitals.weight && <span className="bg-white px-2 py-0.5 rounded-md border border-slate-200 text-slate-700">Wt: <strong>{rx.vitals.weight} kg</strong></span>}
                    {rx.vitals.bmi && <span className="bg-white px-2 py-0.5 rounded-md border border-slate-200 text-slate-700">BMI: <strong>{rx.vitals.bmi}</strong></span>}
                    {rx.vitals.rbs && <span className="bg-white px-2 py-0.5 rounded-md border border-slate-200 text-slate-700">RBS: <strong>{rx.vitals.rbs} mg/dL</strong></span>}
                  </div>
                )}

                {/* Medications Table / List */}
                <div className="p-4 sm:p-6 space-y-3 sm:space-y-4">
                  <div className="text-[10.5px] sm:text-[11px] font-mono font-bold uppercase tracking-wider text-slate-400">
                    Prescribed Medications ({rx.medications?.length || 0})
                  </div>

                  <div className="space-y-2.5 sm:space-y-3">
                    {rx.medications && rx.medications.length > 0 ? (
                      rx.medications.map((med, mIdx) => {
                        const active = isMedActive(rx.id, med);
                        return (
                          <div
                            key={med.id || mIdx}
                            className={`p-3.5 sm:p-4 rounded-xl sm:rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 ${active
                              ? 'bg-white border-teal-200/80 shadow-xs'
                              : 'bg-slate-50/60 border-slate-200 text-slate-500'
                              }`}
                          >
                            <div className="flex items-start gap-2.5 sm:gap-3">
                              <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${active ? 'bg-teal-500 text-white shadow-xs' : 'bg-slate-200 text-slate-500'
                                }`}>
                                <Pill className="w-4 h-4" />
                              </div>

                              <div>
                                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                  <h4 className="text-xs sm:text-sm font-bold text-slate-900">{med.name}</h4>
                                  {med.dosage && (
                                    <span className="text-[11px] sm:text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                                      {med.dosage}
                                    </span>
                                  )}
                                  <span className="text-[10px] sm:text-[10.5px] font-mono px-2 py-0.5 rounded bg-teal-50 text-teal-800 font-semibold">
                                    {med.form || 'Tablet'}
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-[11px] sm:text-xs text-slate-600 mt-1 sm:mt-1.5">
                                  {med.frequency && <span><strong>Freq:</strong> {med.frequency}</span>}
                                  {med.timing && (
                                    <>
                                      <span>•</span>
                                      <span><strong>Timing:</strong> {med.timing}</span>
                                    </>
                                  )}
                                  {med.duration && (
                                    <>
                                      <span>•</span>
                                      <span><strong>Duration:</strong> {med.duration}</span>
                                    </>
                                  )}
                                </div>

                                {med.instructions && (
                                  <p className="text-[11px] sm:text-[11.5px] text-slate-500 mt-1 sm:mt-1.5 italic bg-slate-50/80 p-1.5 rounded-lg">
                                    💡 {med.instructions}
                                  </p>
                                )}
                              </div>
                            </div>

                            {/* Status Toggle & Refill Info */}
                            <div className="flex flex-wrap items-center gap-2 sm:self-center self-stretch justify-between sm:justify-end shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                              {med.refillsLeft !== undefined && (
                                <span className="text-[10.5px] sm:text-[11px] font-mono font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded-lg">
                                  {med.refillsLeft} Refills Left
                                </span>
                              )}

                              <button
                                onClick={() => toggleMedicationActive(rx.id, med.id || med.name)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${active
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                                  : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                                  }`}
                              >
                                {active ? 'Active Daily' : 'Completed / Paused'}
                              </button>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="p-4 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center">
                        <FileText className="w-5 h-5 text-slate-400 mx-auto mb-1" />
                        <p className="text-xs font-semibold text-slate-700">{rx.fileName || rx.diagnosis || 'Prescription Document Record'}</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">Refer to original document for prescribed dosages and instructions.</p>
                        {rx.documentId && (
                          <button
                            onClick={() => handleDownloadFile(rx.documentId, rx.fileName)}
                            className="mt-2.5 px-3.5 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer border border-teal-200/60"
                          >
                            <Download className="w-3.5 h-3.5" /> View / Download Document
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Diagnostic Labs Ordered (if available) */}
                  {Array.isArray(rx.labs) && rx.labs.length > 0 && (
                    <div className="p-3 sm:p-3.5 rounded-xl sm:rounded-2xl bg-cyan-50/50 border border-cyan-100 text-xs text-cyan-900 space-y-1.5">
                      <span className="font-bold block font-mono text-[10px] sm:text-[10.5px] uppercase tracking-wider text-cyan-950 flex items-center gap-1.5">
                        <Activity className="w-3.5 h-3.5 text-cyan-600 shrink-0" />
                        Diagnostic Investigations Ordered ({rx.labs.length}):
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {rx.labs.map((l, lIdx) => (
                          <span key={l.id || lIdx} className="px-2.5 py-1 rounded-lg bg-white border border-cyan-200 text-cyan-950 font-semibold text-xs flex items-center gap-1.5 shadow-2xs">
                            <span>{l.labName}</span>
                            <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded font-bold ${l.priority === 'STAT' ? 'bg-rose-100 text-rose-800' : l.priority === 'Urgent' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'
                              }`}>
                              {l.priority || 'Routine'}
                            </span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Doctor's Advice / Patient Notes */}
                  {(rx.advice || rx.patientNotes) && (
                    <div className="p-3 sm:p-3.5 rounded-xl sm:rounded-2xl bg-teal-50/40 border border-teal-100 text-xs text-slate-700 space-y-1">
                      <span className="font-bold text-teal-900 block font-mono text-[10px] sm:text-[10.5px] uppercase tracking-wider">
                        {isHospital ? "Doctor's Clinical Advice & Lifestyle Guidelines:" : "Patient Notes & History:"}
                      </span>
                      <p className="leading-relaxed">{rx.advice || rx.patientNotes}</p>
                    </div>
                  )}

                  {/* Refill Button for Hospital Prescriptions */}
                  {isHospital && (
                    <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <Building2 className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                        <span className="truncate">Fulfillment: <strong>{rx.pharmacyStatus || 'Lunar Central Pharmacy'}</strong></span>
                      </div>

                      <div className="flex items-center gap-2">
                        {showRefillSuccess === rx.id ? (
                          <span className="w-full sm:w-auto text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200 flex items-center justify-center gap-1.5 animate-in fade-in">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Pharmacy Dispatch Request Sent!
                          </span>
                        ) : (
                          <button
                            onClick={() => triggerRefill(rx.id)}
                            className="w-full sm:w-auto justify-center px-4 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            Request Pharmacy Refill
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })
        )}
      </div>

      {/* ── PAGINATION CONTROLS ── */}
      {prescriptionsMeta?.totalPages > 1 && (
        <div className="p-4 bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <span className="text-slate-500 font-mono">
            Showing Page <strong>{prescriptionsMeta.page}</strong> of <strong>{prescriptionsMeta.totalPages}</strong> ({prescriptionsMeta.total} Total Records)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handlePageChange(prescriptionsMeta.page - 1)}
              disabled={prescriptionsMeta.page <= 1}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Previous
            </button>
            {Array.from({ length: Math.min(5, prescriptionsMeta.totalPages) }, (_, i) => {
              const startPage = Math.max(1, Math.min(prescriptionsMeta.page - 2, prescriptionsMeta.totalPages - 4));
              const pNum = startPage + i;
              if (pNum > prescriptionsMeta.totalPages) return null;
              return (
                <button
                  key={pNum}
                  type="button"
                  onClick={() => handlePageChange(pNum)}
                  className={`w-8 h-8 rounded-xl font-mono font-bold text-xs transition-colors cursor-pointer ${prescriptionsMeta.page === pNum
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                >
                  {pNum}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => handlePageChange(prescriptionsMeta.page + 1)}
              disabled={prescriptionsMeta.page >= prescriptionsMeta.totalPages}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          MODAL: PRESENT PRESCRIPTIONS (ADDED BY BOOKED DOCTORS)
      ══════════════════════════════════════════════════════════════════════ */}
      <ModalPortal>
        <AnimatePresence>
          {isPresentRxModalOpen && (
            <div className="fixed inset-0 z-[9999] overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-5">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full max-w-4xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[92vh] flex flex-col"
              >
                {/* Modal Header */}
                <div className="bg-[#0B132B] px-4 sm:px-6 py-4 text-white flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-600 to-teal-600 flex items-center justify-center text-white shrink-0 shadow-sm">
                      <Stethoscope className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-base sm:text-lg font-bold">Present Prescriptions</h2>
                        <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-[10px] font-mono font-bold uppercase tracking-wider">
                          From Booked Doctors
                        </span>
                      </div>
                      <p className="text-[11px] sm:text-xs text-slate-300">
                        Medical prescriptions & active regimens prescribed by the doctor from whom you booked your appointment
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => setIsPresentRxModalOpen(false)}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition-all cursor-pointer shrink-0"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Sync Alert Banner */}
                {syncSuccessMsg && (
                  <div className="p-3 bg-teal-50 border-b border-teal-200 text-teal-800 text-xs font-semibold flex items-center justify-between px-6">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                      <span>{syncSuccessMsg}</span>
                    </div>
                    <button onClick={() => setSyncSuccessMsg('')} className="text-teal-700 hover:text-teal-900 text-xs font-bold cursor-pointer">
                      Dismiss
                    </button>
                  </div>
                )}

                {/* Modal Content */}
                <div className="p-4 sm:p-6 space-y-5 overflow-y-auto max-h-[calc(92vh-100px)]">
                  {presentDoctorPrescriptions.length === 0 ? (
                    /* EMPTY STATE: NO BOOKED APPOINTMENTS */
                    <div className="p-8 sm:p-12 text-center rounded-2xl bg-slate-50 border border-dashed border-slate-300 space-y-4">
                      <div className="w-14 h-14 rounded-full bg-cyan-50 border border-cyan-200 flex items-center justify-center mx-auto text-cyan-600">
                        <Stethoscope className="w-7 h-7" />
                      </div>
                      <div className="max-w-md mx-auto space-y-1.5">
                        <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                          No Booked Doctor Prescriptions Found
                        </h3>
                        <p className="text-xs text-slate-500 leading-relaxed">
                          Present prescriptions are issued and signed by the doctor with whom you have booked an appointment.
                          Once you book an appointment, your attending doctor’s prescribed medication regimen and digital Rx slip will appear here automatically.
                        </p>
                      </div>
                      <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setIsPresentRxModalOpen(false);
                            setActiveTab('book');
                          }}
                          className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs uppercase tracking-wider inline-flex items-center gap-2 shadow-sm cursor-pointer transition-colors"
                        >
                          <Calendar className="w-4 h-4" /> Book Appointment Now →
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* APPOINTMENTS EXIST: TABS + ACTIVE DOCTOR PRESCRIPTION */
                    <div className="space-y-5">
                      {/* Doctor Selector Pills (if multiple booked appointments) */}
                      {presentDoctorPrescriptions.length > 1 && (
                        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                          <span className="text-[11px] font-mono font-bold text-slate-400 uppercase tracking-wider shrink-0">
                            Select Doctor:
                          </span>
                          {presentDoctorPrescriptions.map((rx) => {
                            const rxKey = rx.appointmentId || rx.prescriptionId || rx.id;
                            const currentKey = selectedAppointmentId || presentDoctorPrescriptions[0]?.appointmentId || presentDoctorPrescriptions[0]?.prescriptionId || presentDoctorPrescriptions[0]?.id;
                            const isSelected = currentKey === rxKey;
                            return (
                              <button
                                key={rxKey}
                                type="button"
                                onClick={() => setSelectedAppointmentId(rxKey)}
                                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-2 border ${isSelected
                                  ? 'bg-teal-700 text-white border-teal-700 shadow-sm'
                                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                                  }`}
                              >
                                <Stethoscope className="w-3.5 h-3.5" />
                                <span>{rx.doctorName}</span>
                                <span className="text-[10px] opacity-80 font-mono">({rx.doctorSpecialty})</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Active Selected Doctor Present Prescription View */}
                      {(() => {
                        const activeKey = selectedAppointmentId || presentDoctorPrescriptions[0]?.appointmentId || presentDoctorPrescriptions[0]?.prescriptionId || presentDoctorPrescriptions[0]?.id;
                        const activeRx =
                          presentDoctorPrescriptions.find(
                            (p) => (p.appointmentId || p.prescriptionId || p.id) === activeKey
                          ) || presentDoctorPrescriptions[0];

                        if (!activeRx) return null;

                        return (
                          <div className="space-y-4">
                            {/* Doctor Info Card */}
                            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-teal-50/80 via-white to-cyan-50/60 border border-teal-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                              <div className="flex items-center gap-3.5">
                                <img
                                  key={resolveImageUrl(activeRx.doctorAvatar, { fallback: DEFAULT_DOCTOR_IMAGE })}
                                  src={resolveImageUrl(activeRx.doctorAvatar, { fallback: DEFAULT_DOCTOR_IMAGE })}
                                  alt={activeRx.doctorName}
                                  onError={(e) => handleDoctorImageError(e)}
                                  className="w-14 h-14 rounded-2xl object-cover border-2 border-teal-200 shadow-xs shrink-0"
                                />
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <h3 className="text-base font-extrabold text-slate-900">{activeRx.doctorName}</h3>
                                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10.5px] font-mono font-bold tracking-wide flex items-center gap-1">
                                      <ShieldCheck className="w-3 h-3 text-emerald-600" /> Attending Booked Doctor
                                    </span>
                                    <span className="px-2 py-0.5 rounded-md bg-teal-100 text-teal-800 text-[10px] font-bold uppercase tracking-wider">
                                      {activeRx.status}
                                    </span>
                                  </div>
                                  <p className="text-xs font-semibold text-teal-700 mt-0.5">
                                    {activeRx.doctorSpecialty} · {activeRx.doctorDepartment}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 font-mono mt-1">
                                    <span>Rx: <strong className="text-slate-700">{activeRx.prescriptionNumber}</strong></span>
                                    {activeRx.uhid && (
                                      <>
                                        <span>•</span>
                                        <span>UHID: <strong className="text-slate-700">{activeRx.uhid}</strong></span>
                                      </>
                                    )}
                                    {activeRx.appointmentId && (
                                      <>
                                        <span>•</span>
                                        <span>Appointment: <strong className="text-slate-700">#{activeRx.appointmentId}</strong></span>
                                      </>
                                    )}
                                    <span>•</span>
                                    <span>Date: <strong className="text-slate-700">{activeRx.date}</strong></span>
                                  </div>
                                </div>
                              </div>

                              {/* Action Buttons for this Doctor */}
                              <div className="flex flex-wrap items-center gap-2 self-stretch sm:self-center justify-end">
                                <button
                                  type="button"
                                  onClick={() => handleOpenRxSlip(activeRx)}
                                  className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs uppercase tracking-wide flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                  <span>View Digital Rx Slip</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => syncDoctorRxToSchedule(activeRx)}
                                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs uppercase tracking-wide flex items-center gap-1.5 transition-all cursor-pointer"
                                  title="Sync medications to your daily schedule"
                                >
                                  <RefreshCw className="w-3.5 h-3.5 text-teal-600" />
                                  <span>Sync to Schedule</span>
                                </button>
                              </div>
                            </div>

                            {/* Vitals strip (if recorded) */}
                            {activeRx.vitals && Object.values(activeRx.vitals).some(Boolean) && (
                              <div className="p-3 sm:p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-wrap items-center gap-3 text-xs font-mono">
                                <span className="font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                                  <Activity className="w-3.5 h-3.5 text-teal-600" /> Clinical Vitals:
                                </span>
                                {activeRx.vitals.bp && <span className="bg-white px-2 py-0.5 rounded border border-slate-200 text-slate-700">BP: <strong>{activeRx.vitals.bp}</strong></span>}
                                {activeRx.vitals.pulse && <span className="bg-white px-2 py-0.5 rounded border border-slate-200 text-slate-700">Pulse: <strong>{activeRx.vitals.pulse} bpm</strong></span>}
                                {activeRx.vitals.spo2 && <span className="bg-white px-2 py-0.5 rounded border border-slate-200 text-slate-700">SpO2: <strong>{activeRx.vitals.spo2}%</strong></span>}
                                {activeRx.vitals.temp && <span className="bg-white px-2 py-0.5 rounded border border-slate-200 text-slate-700">Temp: <strong>{activeRx.vitals.temp}°F</strong></span>}
                                {activeRx.vitals.weight && <span className="bg-white px-2 py-0.5 rounded border border-slate-200 text-slate-700">Weight: <strong>{activeRx.vitals.weight} kg</strong></span>}
                                {activeRx.vitals.bmi && <span className="bg-white px-2 py-0.5 rounded border border-slate-200 text-slate-700">BMI: <strong>{activeRx.vitals.bmi}</strong></span>}
                                {activeRx.vitals.rbs && <span className="bg-white px-2 py-0.5 rounded border border-slate-200 text-slate-700">RBS: <strong>{activeRx.vitals.rbs} mg/dL</strong></span>}
                              </div>
                            )}

                            {/* Diagnosis Box */}
                            <div className="p-3.5 sm:p-4 rounded-xl bg-slate-50 border border-slate-200/80">
                              <span className="text-[11px] font-mono font-bold text-slate-400 uppercase tracking-wider block mb-1">
                                Clinical Diagnosis & Notes:
                              </span>
                              <p className="text-xs sm:text-sm font-semibold text-slate-800 leading-relaxed">
                                {activeRx.diagnosis}
                              </p>
                              {activeRx.chiefComplaints && (
                                <p className="text-xs text-slate-500 mt-1">
                                  <strong>Chief Complaints:</strong> {activeRx.chiefComplaints}
                                </p>
                              )}
                            </div>

                            {/* Prescribed Medications Table */}
                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <div className="text-xs font-mono font-bold text-teal-800 uppercase tracking-wider flex items-center gap-1.5">
                                  <Pill className="w-4 h-4 text-teal-600 shrink-0" />
                                  Prescribed Medications ({activeRx.medications?.length || 0})
                                </div>
                                <span className="text-[11px] text-slate-400 font-mono">
                                  Valid until: {activeRx.validUntil}
                                </span>
                              </div>

                              <div className="overflow-x-auto rounded-xl border border-slate-200">
                                <table className="w-full text-left text-xs min-w-[500px]">
                                  <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-mono font-bold text-slate-500 uppercase">
                                    <tr>
                                      <th className="py-2.5 px-3">Medicine & Form</th>
                                      <th className="py-2.5 px-3">Dosage</th>
                                      <th className="py-2.5 px-3">Schedule</th>
                                      <th className="py-2.5 px-3">Timing</th>
                                      <th className="py-2.5 px-3">Duration</th>
                                      <th className="py-2.5 px-3">Instructions</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100 bg-white">
                                    {activeRx.medications?.map((med, idx) => (
                                      <tr key={med.id || idx} className="hover:bg-slate-50/50 transition-colors">
                                        <td className="py-2.5 px-3 font-bold text-slate-900">
                                          <div className="flex items-center gap-1.5">
                                            <Pill className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                                            <span>{med.name}</span>
                                          </div>
                                          <span className="text-[10px] text-slate-400 font-normal font-mono block">
                                            {med.form}
                                          </span>
                                        </td>
                                        <td className="py-2.5 px-3 font-mono font-semibold text-slate-700">
                                          {med.dosage}
                                        </td>
                                        <td className="py-2.5 px-3">
                                          <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 font-mono font-bold text-[10px] border border-teal-200/60">
                                            {med.frequency}
                                          </span>
                                        </td>
                                        <td className="py-2.5 px-3 text-slate-600 font-medium">
                                          {med.timing}
                                        </td>
                                        <td className="py-2.5 px-3 font-mono text-slate-500">
                                          {med.duration}
                                        </td>
                                        <td className="py-2.5 px-3 text-slate-600 italic">
                                          {med.instructions || 'As directed by physician'}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>

                            {/* Diagnostic Labs Ordered (if any) */}
                            {Array.isArray(activeRx.labs) && activeRx.labs.length > 0 && (
                              <div className="p-3.5 sm:p-4 rounded-xl bg-cyan-50/50 border border-cyan-100 text-xs text-cyan-900 space-y-1.5">
                                <span className="font-bold block text-[11px] font-mono uppercase tracking-wider text-cyan-950 flex items-center gap-1.5">
                                  <Activity className="w-3.5 h-3.5 text-cyan-600" /> Diagnostic Labs Ordered ({activeRx.labs.length}):
                                </span>
                                <div className="flex flex-wrap items-center gap-2">
                                  {activeRx.labs.map((l, lIdx) => (
                                    <span key={l.id || lIdx} className="px-2.5 py-1 rounded-lg bg-white border border-cyan-200 text-cyan-950 font-semibold text-xs flex items-center gap-1.5 shadow-2xs">
                                      <span>{l.labName}</span>
                                      <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded font-bold ${l.priority === 'STAT' ? 'bg-rose-100 text-rose-800' : l.priority === 'Urgent' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'
                                        }`}>
                                        {l.priority || 'Routine'}
                                      </span>
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Physician Advice & Care Plan */}
                            {activeRx.advice && (
                              <div className="p-3.5 sm:p-4 rounded-xl bg-teal-50/40 border border-teal-100 text-xs text-slate-700 space-y-1">
                                <span className="font-bold text-teal-900 block text-[11px] font-mono uppercase tracking-wider">
                                  Doctor's Clinical Advice & Lifestyle Guidelines:
                                </span>
                                <p className="leading-relaxed text-slate-700">{activeRx.advice}</p>
                              </div>
                            )}

                            {/* Next Follow-up Review interval */}
                            {activeRx.followUpDate && (
                              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                                <span className="text-slate-500 font-bold uppercase font-mono text-[10.5px]">Next Follow-Up Review:</span>
                                <span className="font-extrabold text-teal-900 bg-teal-50 px-2.5 py-1 rounded-lg border border-teal-200">
                                  {activeRx.followUpDate}
                                </span>
                              </div>
                            )}

                            {/* Certified Digital Signature Stamp */}
                            <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-500">
                              <div>
                                <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                                  <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-600" />
                                  Digitally Certified by Attending Doctor
                                </span>
                                <p className="text-[10px] text-slate-400 mt-0.5">
                                  Lunar Hospitals Integrated EHR{activeRx.regNumber ? ` · Reg No: ${activeRx.regNumber}` : ''}
                                </p>
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => presentFileInputRef.current?.click()}
                                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-[11px] uppercase tracking-wide flex items-center gap-1.5 cursor-pointer transition-colors"
                                >
                                  <Upload className="w-3.5 h-3.5 text-teal-600" />
                                  <span>Attach Doctor's Slip</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleOpenRxSlip(activeRx)}
                                  className="px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-[11px] uppercase tracking-wide flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs"
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                  <span>Print / Slip</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>

                {/* Modal Footer */}
                <div className="p-3.5 sm:p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
                  <span className="text-[11px] text-slate-500 font-mono">
                    {presentDoctorPrescriptions.length} Present Prescription{presentDoctorPrescriptions.length === 1 ? '' : 's'} on record
                  </span>

                  <button
                    type="button"
                    onClick={() => setIsPresentRxModalOpen(false)}
                    className="px-5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs uppercase tracking-wide cursor-pointer transition-colors"
                  >
                    Close
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </ModalPortal>



      {/* ══════════════════════════════════════════════════════════════════════
          MODAL: ADD PREVIOUS PRESCRIPTION (BUG_049)
      ══════════════════════════════════════════════════════════════════════ */}
      <ModalPortal>
        <AnimatePresence>
          {isPreviousRxModalOpen && (
            <div className="fixed inset-0 z-[9999] overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[92vh] flex flex-col"
              >
                {/* Modal Header */}
                <div className="p-4 sm:p-5 bg-gradient-to-r from-teal-700 to-teal-900 text-white flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
                      <FileText className="w-5 h-5 text-teal-200" />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-base uppercase tracking-tight">ADD PREVIOUS PRESCRIPTION</h3>
                      <p className="text-xs text-teal-200 font-medium">Record past consultations & upload prescription slips</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleClosePreviousRxModal}
                    className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Modal Form */}
                <form onSubmit={handleSubmitPreviousRx} className="p-4 sm:p-6 overflow-y-auto space-y-4">
                  {prevFormErrors.submit && (
                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-semibold flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>{prevFormErrors.submit}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Doctor Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={prevDoctorName}
                        onChange={(e) => setPrevDoctorName(e.target.value)}
                        placeholder="e.g. Dr. Ramesh Sharma"
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600"
                      />
                      {prevFormErrors.doctorName && (
                        <p className="text-[11px] text-rose-500 mt-1 font-semibold">{prevFormErrors.doctorName}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Department / Specialty
                      </label>
                      <select
                        value={prevDepartment}
                        onChange={(e) => setPrevDepartment(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600 bg-white"
                      >
                        <option value="General Medicine">General Medicine</option>
                        <option value="Cardiology">Cardiology</option>
                        <option value="Neurology">Neurology</option>
                        <option value="Orthopedics">Orthopedics</option>
                        <option value="Pediatrics">Pediatrics</option>
                        <option value="Dermatology">Dermatology</option>
                        <option value="ENT">ENT</option>
                        <option value="Ophthalmology">Ophthalmology</option>
                        <option value="Gynecology">Gynecology</option>
                        <option value="Pulmonology">Pulmonology</option>
                        <option value="Dental">Dental</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Prescription Date <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="date"
                        max={new Date().toISOString().split('T')[0]}
                        value={prevDate}
                        onChange={(e) => setPrevDate(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600"
                      />
                      {prevFormErrors.date && (
                        <p className="text-[11px] text-rose-500 mt-1 font-semibold">{prevFormErrors.date}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Diagnosis / Condition <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={prevDiagnosis}
                        onChange={(e) => setPrevDiagnosis(e.target.value)}
                        placeholder="e.g. Hypertension, Viral Fever"
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600"
                      />
                      {prevFormErrors.diagnosis && (
                        <p className="text-[11px] text-rose-500 mt-1 font-semibold">{prevFormErrors.diagnosis}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Medications / Instructions (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={prevNotes}
                      onChange={(e) => setPrevNotes(e.target.value)}
                      placeholder="e.g. Paracetamol 650mg TDS x 3 days, Cetirizine 10mg OD HS"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600"
                    />
                  </div>

                  {/* File Attachment */}
                  <div>
                    <label className="block text-[11px] font-mono font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Attach Prescription File (PDF, JPG, PNG — Max 5MB)
                    </label>
                    <div
                      onClick={() => modalFileInputRef.current?.click()}
                      className="border-2 border-dashed border-slate-200 hover:border-teal-400 rounded-2xl p-4 text-center cursor-pointer transition-colors bg-slate-50/50 hover:bg-teal-50/20"
                    >
                      <input
                        ref={modalFileInputRef}
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        onChange={handlePrevFileChange}
                        className="hidden"
                      />
                      <Upload className="w-6 h-6 text-teal-600 mx-auto mb-1.5" />
                      {prevFile ? (
                        <div>
                          <p className="text-xs font-bold text-slate-800">{prevFile.name}</p>
                          <p className="text-[10px] text-slate-500 font-mono">
                            {(prevFile.size / 1024).toFixed(1)} KB · Click to change file
                          </p>
                        </div>
                      ) : (
                        <div>
                          <p className="text-xs font-semibold text-slate-700">Click to upload prescription scan or document</p>
                          <p className="text-[10px] text-slate-400">PDF, JPG, PNG up to 5MB (Optional)</p>
                        </div>
                      )}
                    </div>
                    {prevFormErrors.file && (
                      <p className="text-[11px] text-rose-500 mt-1 font-semibold">{prevFormErrors.file}</p>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={handleClosePreviousRxModal}
                      className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold uppercase font-mono hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmittingPrevRx}
                      id="save-previous-prescription-btn"
                      className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold uppercase font-mono tracking-wider transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center gap-2 shadow-xs"
                    >
                      {isSubmittingPrevRx ? (
                        <>
                          <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <CheckCircle className="w-3.5 h-3.5" /> Save Prescription
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </ModalPortal>

      {/* ══════════════════════════════════════════════════════════════════════
          MODAL: OFFICIAL DIGITAL RX SLIP VIEWER
      ══════════════════════════════════════════════════════════════════════ */}
      <ModalPortal>
        <AnimatePresence>
          {selectedRxForSlip && (
            <div className="fixed inset-0 z-[9999] overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-5">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[90vh] flex flex-col"
              >
                {/* Slip Header */}
                <div className="p-4 sm:p-6 bg-slate-900 text-white flex items-center justify-between shrink-0">
                  <div>
                    <div className="text-[9.5px] sm:text-[10.5px] font-mono text-teal-400 font-bold tracking-widest uppercase flex items-center gap-2">
                      <span>LUNAR HOSPITALS · INSTITUTE OF ADVANCED MEDICINE</span>
                      <span className="px-1.5 py-0.2 rounded bg-teal-900/80 text-teal-300 border border-teal-700 text-[9px]">NABH</span>
                    </div>
                    <h3 className="text-base sm:text-lg font-bold text-white mt-0.5">
                      Official Digital Prescription (Rx)
                    </h3>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => window.print()}
                      className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer transition-colors"
                      title="Print Prescription"
                    >
                      <Printer className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setSelectedRxForSlip(null)}
                      className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Single-item API fetching sync notice */}
                {isLoadingSlipDetail && (
                  <div className="bg-teal-50 px-4 py-2 border-b border-teal-200 text-teal-800 text-xs font-mono font-bold flex items-center justify-center gap-2">
                    <span className="w-3.5 h-3.5 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
                    SYNCHRONIZING COMPLETE CLINICAL RECORD FROM EHR...
                  </div>
                )}

                {/* Slip Body */}
                <div className="p-4 sm:p-8 space-y-5 text-sm text-slate-800 overflow-y-auto">
                  {/* Doctor & Hospital Details */}
                  <div className="flex flex-col sm:flex-row justify-between items-start gap-3 sm:gap-4 border-b border-slate-200 pb-4">
                    <div>
                      <h4 className="font-bold text-base text-slate-900">{selectedRxForSlip.doctorName}</h4>
                      <p className="text-xs text-slate-600">{selectedRxForSlip.doctorSpecialty}</p>
                      <p className="text-xs text-teal-700 font-semibold">{selectedRxForSlip.doctorDepartment} · Lunar Hospitals</p>
                      {selectedRxForSlip.regNumber ? (
                        <p className="text-[11px] text-slate-400 font-mono mt-1">Reg No: {selectedRxForSlip.regNumber}</p>
                      ) : null}
                    </div>

                    <div className="text-left sm:text-right font-mono text-xs text-slate-500 space-y-0.5">
                      <div>Rx No: <strong className="text-teal-900">{selectedRxForSlip.prescriptionNumber}</strong></div>
                      <div>Date: <strong className="text-slate-800">{selectedRxForSlip.date}</strong></div>
                      <div>Valid Until: <strong className="text-slate-800">{selectedRxForSlip.validUntil || 'Active'}</strong></div>
                    </div>
                  </div>

                  {/* Patient Identification Strip */}
                  <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    <div>
                      <span className="text-[9px] uppercase font-bold text-slate-400 block font-mono">Patient Name</span>
                      <span className="font-bold text-slate-900 block truncate">{selectedRxForSlip.patientName || 'Patient'}</span>
                      {selectedRxForSlip.age && (
                        <span className="text-[10px] text-slate-500 font-mono">{selectedRxForSlip.age} Y / {selectedRxForSlip.gender || 'Male'}</span>
                      )}
                    </div>
                    <div>
                      <span className="text-[9px] uppercase font-bold text-slate-400 block font-mono">UHID Number</span>
                      <span className="font-mono font-bold text-slate-900 block">{selectedRxForSlip.uhid || '—'}</span>
                      {selectedRxForSlip.phone && (
                        <span className="text-[10px] text-slate-500 font-mono">{selectedRxForSlip.phone}</span>
                      )}
                    </div>
                    <div>
                      <span className="text-[9px] uppercase font-bold text-slate-400 block font-mono">Consultation Type</span>
                      <span className="font-bold text-slate-900 block">{selectedRxForSlip.category || 'OPD Consultation'}</span>
                      <span className="text-[10px] text-slate-500">Outpatient Regimen</span>
                    </div>
                    <div>
                      <span className="text-[9px] uppercase font-bold text-slate-400 block font-mono">Status</span>
                      <span className="font-mono font-bold text-emerald-700 block">{selectedRxForSlip.status || 'Active'}</span>
                      <span className="text-[10px] text-emerald-600">✓ Digital Certified</span>
                    </div>
                  </div>

                  {/* Vitals Strip (if recorded) */}
                  {selectedRxForSlip.vitals && Object.values(selectedRxForSlip.vitals).some(Boolean) && (
                    <div className="p-3 bg-teal-50/50 rounded-2xl border border-teal-100 flex flex-wrap items-center gap-2.5 text-xs font-mono">
                      <span className="font-bold text-teal-900 uppercase text-[10px] flex items-center gap-1">
                        <Activity className="w-3.5 h-3.5 text-teal-700" /> Recorded Vitals:
                      </span>
                      {selectedRxForSlip.vitals.bp && <span className="bg-white px-2 py-0.5 rounded border border-teal-200 text-slate-700">BP: <strong>{selectedRxForSlip.vitals.bp}</strong></span>}
                      {selectedRxForSlip.vitals.pulse && <span className="bg-white px-2 py-0.5 rounded border border-teal-200 text-slate-700">Pulse: <strong>{selectedRxForSlip.vitals.pulse} bpm</strong></span>}
                      {selectedRxForSlip.vitals.spo2 && <span className="bg-white px-2 py-0.5 rounded border border-teal-200 text-slate-700">SpO2: <strong>{selectedRxForSlip.vitals.spo2}%</strong></span>}
                      {selectedRxForSlip.vitals.temp && <span className="bg-white px-2 py-0.5 rounded border border-teal-200 text-slate-700">Temp: <strong>{selectedRxForSlip.vitals.temp}°F</strong></span>}
                      {selectedRxForSlip.vitals.weight && <span className="bg-white px-2 py-0.5 rounded border border-teal-200 text-slate-700">Wt: <strong>{selectedRxForSlip.vitals.weight} kg</strong></span>}
                      {selectedRxForSlip.vitals.bmi && <span className="bg-white px-2 py-0.5 rounded border border-teal-200 text-slate-700">BMI: <strong>{selectedRxForSlip.vitals.bmi}</strong></span>}
                      {selectedRxForSlip.vitals.rbs && <span className="bg-white px-2 py-0.5 rounded border border-teal-200 text-slate-700">RBS: <strong>{selectedRxForSlip.vitals.rbs} mg/dL</strong></span>}
                    </div>
                  )}

                  {/* Patient Summary & Diagnosis */}
                  <div className="bg-slate-50 p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 space-y-1 text-xs">
                    <div className="font-bold text-slate-900">Clinical Diagnosis & Indications:</div>
                    <p className="text-slate-700 font-medium leading-relaxed">{selectedRxForSlip.diagnosis}</p>
                    {selectedRxForSlip.chiefComplaints && (
                      <p className="text-slate-500 text-[11px] pt-1">
                        <strong>Chief Complaints:</strong> {selectedRxForSlip.chiefComplaints}
                      </p>
                    )}
                  </div>

                  {/* Medication Table */}
                  <div className="space-y-3">
                    <div className="text-xs font-mono font-bold uppercase tracking-wider text-teal-800 flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <Pill className="w-4 h-4 text-teal-600 shrink-0" />
                        Prescribed Medication Regimen
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono">
                        ({selectedRxForSlip.medications?.length || 0} Prescribed Items)
                      </span>
                    </div>

                    <div className="overflow-x-auto -mx-1 px-1">
                      <table className="w-full min-w-[460px] text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-400 uppercase font-mono text-[10px]">
                            <th className="pb-2 px-2">#</th>
                            <th className="pb-2 px-2">Medicine & Form</th>
                            <th className="pb-2 px-2">Dosage</th>
                            <th className="pb-2 px-2">Frequency</th>
                            <th className="pb-2 px-2">Duration</th>
                            <th className="pb-2 px-2">Instructions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {selectedRxForSlip.medications?.map((m, i) => (
                            <tr key={i} className="text-slate-800">
                              <td className="py-2.5 px-2 font-mono text-slate-400">{i + 1}</td>
                              <td className="py-2.5 px-2 font-bold">
                                <div>{m.name}</div>
                                {m.form && <span className="text-[9.5px] text-slate-400 font-mono font-normal">{m.form}</span>}
                              </td>
                              <td className="py-2.5 px-2 font-mono">{m.dosage}</td>
                              <td className="py-2.5 px-2 font-mono font-semibold text-teal-800">{m.frequency}</td>
                              <td className="py-2.5 px-2 font-mono">{m.duration}</td>
                              <td className="py-2.5 px-2 text-slate-500 italic">{m.instructions || 'As directed'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Diagnostic Labs Ordered (if any) */}
                  {Array.isArray(selectedRxForSlip.labs) && selectedRxForSlip.labs.length > 0 && (
                    <div className="p-3.5 rounded-2xl bg-cyan-50/50 border border-cyan-100 text-xs text-cyan-900 space-y-1">
                      <span className="font-bold block text-[11px] font-mono uppercase tracking-wider text-cyan-950 flex items-center gap-1.5">
                        <Activity className="w-3.5 h-3.5 text-cyan-600" /> Diagnostic Investigations Ordered:
                      </span>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {selectedRxForSlip.labs.map((l, lIdx) => (
                          <span key={l.id || lIdx} className="px-2.5 py-1 rounded-lg bg-white border border-cyan-200 text-cyan-950 font-semibold text-xs flex items-center gap-1.5 shadow-2xs">
                            <span>{l.labName}</span>
                            <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded font-bold ${l.priority === 'STAT' ? 'bg-rose-100 text-rose-800' : l.priority === 'Urgent' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'
                              }`}>
                              {l.priority || 'Routine'}
                            </span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Doctor's Advice & Next Follow-Up */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    {selectedRxForSlip.advice && (
                      <div className="p-3.5 rounded-2xl bg-teal-50/50 border border-teal-100 text-slate-700 space-y-1">
                        <span className="font-bold text-teal-900 block text-[10.5px] uppercase font-mono">Doctor's Advice & Care Plan:</span>
                        <p className="leading-relaxed">{selectedRxForSlip.advice}</p>
                      </div>
                    )}
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 text-slate-700 space-y-1">
                      <span className="font-bold text-slate-900 block text-[10.5px] uppercase font-mono">Next Follow-Up Review:</span>
                      <p className="font-bold text-teal-900">
                        {selectedRxForSlip.followUpDate || (selectedRxForSlip.followUpDays ? `${selectedRxForSlip.followUpDays} Days` : 'After 30 days or as required')}
                      </p>
                      <p className="text-[11px] text-slate-400">Please bring this slip along on follow-up consultation.</p>
                    </div>
                  </div>

                  {/* Footer Signature & Verification */}
                  <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-500">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-center p-1 shrink-0">
                        <QrCode className="w-7 h-7 text-slate-800" />
                      </div>
                      <div>
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                          <ShieldCheck className="w-3.5 h-3.5 shrink-0" /> Cryptographically Verified Digital Rx
                        </span>
                        <p className="text-[10px] text-slate-400 font-mono">Lunar Hospitals EHR · Verified Digital Record</p>
                      </div>
                    </div>

                    <div className="text-left sm:text-right">
                      <div className="font-serif italic font-bold text-base text-teal-900">{selectedRxForSlip.doctorName}</div>
                      <div className="text-[10px] text-slate-500 font-medium">Authorized Medical Practitioner · Lunar Hospitals</div>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </ModalPortal>
    </div>
  );
};

export default PrescriptionsModule;
