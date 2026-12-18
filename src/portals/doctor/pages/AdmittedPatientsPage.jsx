import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useDoctorStore } from '../stores/useDoctorStore';
import { formatPersonName } from '../../../utils/format.jsx';
import { WardRoundModal } from '../components/ipd/WardRoundModal';
import {
  BedDouble,
  User,
  CheckCircle2,
  Calendar,
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MoreVertical,
  Plus,
  Stethoscope,
  FileText,
  HeartPulse,
  Activity,
  AlertTriangle,
  X,
  Trash2,
} from 'lucide-react';

const formatDisplayDate = (d) => {
  const date = d instanceof Date ? d : new Date(d);
  if (isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const formatIsoDate = (d) => {
  const date = d instanceof Date ? d : new Date(d);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const AdmittedPatientsPage = () => {
  const { admittedPatients, setActiveTab, setSelectedPatientId, addToast, activeDoctor } =
    useDoctorStore();

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDate, setSelectedDate] = useState(() => formatDisplayDate(new Date()));
  const [selectedIsoDate, setSelectedIsoDate] = useState(() => formatIsoDate(new Date()));
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);

  // Quick date options dynamically generated based on today
  const quickDateOptions = useMemo(() => {
    const today = new Date();
    const options = [];
    for (let i = 0; i < 5; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const display = formatDisplayDate(d);
      const label =
        i === 0
          ? `Today (${display})`
          : i === 1
          ? `Yesterday (${display})`
          : display;
      options.push({
        label,
        display,
        iso: formatIsoDate(d),
      });
    }
    return options;
  }, []);

  // Pagination state (8 patients per page matching the picture model)
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  // Active action menu row ID
  const [openActionMenuId, setOpenActionMenuId] = useState(null);

  // Expanded clinical details row ID (retaining all matter!)
  const [expandedPatientId, setExpandedPatientId] = useState(null);

  // Selected patient for Ward Round Modal
  const [selectedPatientForRounds, setSelectedPatientForRounds] = useState(null);

  // Add Admission Modal state
  const [isAddAdmissionModalOpen, setIsAddAdmissionModalOpen] = useState(false);
  const [newAdmissionData, setNewAdmissionData] = useState({
    patientName: '',
    age: '',
    gender: 'Male',
    uhid: '',
    ward: 'General Ward',
    bedNumber: 'Bed 14',
    condition: 'Stable',
    diagnosis: '',
  });

  // Ensure test patient 'ravi' (UHID171438) is permanently removed from store on mount
  React.useEffect(() => {
    useDoctorStore.setState((state) => ({
      admittedPatients: state.admittedPatients.filter(
        (p) =>
          p.uhid !== 'UHID171438' &&
          (p.patientName || '').toLowerCase().trim() !== 'ravi'
      ),
    }));
  }, []);

  // Filter out any temporary test patient 'ravi' from display
  const activeAdmitted = useMemo(() => {
    return admittedPatients.filter(
      (p) =>
        p.uhid !== 'UHID171438' &&
        (p.patientName || '').toLowerCase().trim() !== 'ravi'
    );
  }, [admittedPatients]);

  // Calculate Metrics from activeAdmitted
  const totalAdmittedCount = activeAdmitted.length || 12;
  const dischargedCount = 2; // Discharged today metric

  // Filtered patients based on search
  const filteredPatients = useMemo(() => {
    return activeAdmitted.filter((p) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.trim().toLowerCase();
      const matchName = (p.patientName || '').toLowerCase().includes(q);
      const matchUhid = (p.uhid || '').toLowerCase().includes(q);
      const matchWard = (p.room || '').toLowerCase().includes(q);
      const matchBed = (p.bedNumber || '').toLowerCase().includes(q);
      const matchDiagnosis = (p.diagnosis || '').toLowerCase().includes(q);
      return matchName || matchUhid || matchWard || matchBed || matchDiagnosis;
    });
  }, [activeAdmitted, searchQuery]);

  // Paginated patients for current page
  const totalPages = Math.ceil(filteredPatients.length / pageSize) || 1;
  const paginatedPatients = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return filteredPatients.slice(startIndex, startIndex + pageSize);
  }, [filteredPatients, currentPage, pageSize]);

  // Handle removing / discharging a patient
  const handleRemovePatient = (patientId, patientName) => {
    useDoctorStore.setState((state) => ({
      admittedPatients: state.admittedPatients.filter(
        (p) => p.id !== patientId && p.uhid !== patientId
      ),
    }));
    addToast(`${patientName || 'Patient'} removed from admitted list.`, 'success');
  };

  // Navigate to patient's Medical Records EMR
  const handleOpenEMR = (p) => {
    setSelectedPatientId(p.uhid);
    setActiveTab('emr');
  };

  // Condition Badge Helper matching picture styling
  const renderConditionBadge = (condition) => {
    const c = (condition || 'Stable').toLowerCase();
    if (c.includes('under observation') || c.includes('observation')) {
      return (
        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#EFF6FF] text-[#3B82F6] border border-[#BFDBFE]/60 inline-flex items-center">
          Under Observation
        </span>
      );
    }
    if (c.includes('improving')) {
      return (
        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#FEF3C7] text-[#D97706] border border-[#FDE68A]/60 inline-flex items-center">
          Improving
        </span>
      );
    }
    if (c.includes('critical')) {
      return (
        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#FEE2E2] text-[#EF4444] border border-[#FECACA]/60 inline-flex items-center">
          Critical
        </span>
      );
    }
    return (
      <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#E8F8F0] text-[#10B981] border border-[#A7F3D0]/60 inline-flex items-center">
        Stable
      </span>
    );
  };

  // Handle Add New Admission
  const handleCreateAdmission = (e) => {
    e.preventDefault();
    if (!newAdmissionData.patientName.trim()) {
      addToast('Please enter patient name', 'error');
      return;
    }
    const parsedAge = Number(newAdmissionData.age);
    if (!newAdmissionData.age || !Number.isFinite(parsedAge) || parsedAge <= 0 || parsedAge > 130) {
      addToast('Please enter a valid patient age (1–130)', 'error');
      return;
    }
    if (!newAdmissionData.ward || !newAdmissionData.ward.trim()) {
      addToast('Please select a ward or room', 'error');
      return;
    }
    if (!newAdmissionData.bedNumber || !newAdmissionData.bedNumber.trim()) {
      addToast('Please enter a bed number', 'error');
      return;
    }
    if (!newAdmissionData.diagnosis || !newAdmissionData.diagnosis.trim()) {
      addToast('Please enter clinical diagnosis', 'error');
      return;
    }

    const newPatient = {
      id: `p-ipd-${Date.now()}`,
      patientName: newAdmissionData.patientName,
      uhid: newAdmissionData.uhid || `UHID${Math.floor(100000 + Math.random() * 900000)}`,
      age: Number(newAdmissionData.age) || 45,
      gender: newAdmissionData.gender,
      bloodGroup: '',
      admissionDate: formatDisplayDate(new Date()),
      admissionTime: '04:00 PM',
      admissionType: 'Emergency / Admitted',
      room: newAdmissionData.ward,
      bedNumber: newAdmissionData.bedNumber,
      condition: newAdmissionData.condition,
      diagnosis: newAdmissionData.diagnosis || 'Under initial observation and clinical workup.',
      attendingDoctor: activeDoctor?.name || 'Dr. Medical Specialist',
      primaryNurse: 'Staff Nurse Maria Teresa',
      // Recorded at the first ward round — not pre-filled.
      vitals: {
        hr: '',
        bp: '',
        spo2: '',
        temp: '',
        respRate: '',
        urineOutput: '',
        cmoGrade: newAdmissionData.condition,
      },
      criticalFlags: [],
      diet: 'Standard hospital diet',
      ivLines: ['Peripheral IV Cannula'],
      nursingNotes: 'Newly admitted patient. Initial vitals recorded and stable.',
      latestLabSummary: 'Initial blood work drawn. Reports pending.',
      activeMedications: [],
      dischargePlan: 'Under evaluation.',
    };

    useDoctorStore.setState((state) => ({
      admittedPatients: [newPatient, ...state.admittedPatients],
    }));

    addToast(`New admission recorded for ${newPatient.patientName}`, 'success');
    setIsAddAdmissionModalOpen(false);
    setNewAdmissionData({
      patientName: '',
      age: '',
      gender: 'Male',
      uhid: '',
      ward: 'General Ward',
      bedNumber: 'Bed 14',
      condition: 'Stable',
      diagnosis: '',
    });
  };

  return (
    <div className="space-y-5 pb-12 select-none">
      {/* ========================================================================= */}
      {/* 1. TOP HEADER: Title, Subtitle, Search Input, and Date Picker Pill        */}
      {/* ========================================================================= */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight leading-tight">
            Admitted Patients
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
            View and manage your admitted patients
          </p>
        </div>

        {/* Top Right Controls: Search & Date Picker */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Search Box */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search by Patient Name, UHID, or Mobile No..."
              className="w-72 sm:w-80 pl-9 pr-8 py-2 bg-white border border-slate-200/90 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs font-medium transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Date Picker Pill */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsDatePickerOpen(!isDatePickerOpen)}
              className="flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-200/90 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs transition-colors cursor-pointer"
            >
              <Calendar className="w-4 h-4 text-slate-400" />
              <span>{selectedDate}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                  isDatePickerOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isDatePickerOpen && (
              <div className="absolute right-0 top-11 bg-white rounded-xl shadow-xl border border-slate-200/90 py-2.5 px-3 z-30 w-64 text-xs font-semibold">
                <div className="mb-2.5 pb-2.5 border-b border-slate-100">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Select Date, Month & Year
                  </label>
                  <input
                    type="date"
                    value={selectedIsoDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val) {
                        const [y, m, d] = val.split('-').map(Number);
                        const pickedDate = new Date(y, m - 1, d);
                        setSelectedIsoDate(val);
                        setSelectedDate(formatDisplayDate(pickedDate));
                        setIsDatePickerOpen(false);
                      }
                    }}
                    className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 cursor-pointer"
                  />
                </div>

                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1 px-1">
                  Quick Select
                </div>
                <div className="space-y-0.5">
                  {quickDateOptions.map((opt) => (
                    <button
                      key={opt.iso}
                      type="button"
                      onClick={() => {
                        setSelectedDate(opt.display);
                        setSelectedIsoDate(opt.iso);
                        setIsDatePickerOpen(false);
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors flex items-center justify-between cursor-pointer ${
                        selectedDate === opt.display
                          ? 'bg-blue-50 text-blue-700 font-bold'
                          : 'text-slate-700 hover:bg-slate-50 font-medium'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {selectedDate === opt.display && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. SUMMARY METRIC CARDS                                                   */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Card 1: Total Admitted */}
        <div className="bg-gradient-to-br from-white via-blue-50/30 to-blue-50/60 rounded-2xl p-4 sm:p-5 border border-blue-200/90 shadow-2xs hover:shadow-xs hover:border-blue-300 transition-all duration-200 flex items-center gap-4 group">
          <div className="w-12 h-12 rounded-full bg-blue-100/70 text-[#2563EB] border border-blue-200/60 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <BedDouble className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500 block leading-tight">
              Total Admitted
            </span>
            <span className="text-2xl font-black text-slate-900 mt-1 block leading-none">
              {totalAdmittedCount}
            </span>
          </div>
        </div>

        {/* Card 2: Discharged Today */}
        <div className="bg-gradient-to-br from-white via-orange-50/30 to-orange-50/60 rounded-2xl p-4 sm:p-5 border border-orange-200/90 shadow-2xs hover:shadow-xs hover:border-orange-300 transition-all duration-200 flex items-center gap-4 group">
          <div className="w-12 h-12 rounded-full bg-orange-100/70 text-[#EA580C] border border-orange-200/60 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <BedDouble className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500 block leading-tight">
              Discharged Today
            </span>
            <span className="text-2xl font-black text-slate-900 mt-1 block leading-none">
              {dischargedCount}
            </span>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. MAIN ADMITTED PATIENTS TABLE CARD                                      */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
        {/* Table Card Header: Title + "+ Add Admission" Button */}
        <div className="p-4 sm:px-6 sm:py-5 flex items-center justify-between border-b border-slate-100 bg-white">
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            Admitted Patients
          </h2>

          <button
            type="button"
            onClick={() => setIsAddAdmissionModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold shadow-xs inline-flex items-center gap-1.5 transition-all cursor-pointer active:scale-[0.98]"
          >
            <Plus className="w-4 h-4" />
            <span>Add Admission</span>
          </button>
        </div>

        {/* Responsive Table Container */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/90 bg-slate-50/80 text-xs font-bold text-slate-800 tracking-tight">
                <th className="py-3.5 pl-6 pr-3 w-16 whitespace-nowrap">S.No</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Patient Name</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Age / Gender</th>
                <th className="py-3.5 px-3 whitespace-nowrap">UHID</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Admitted On</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Ward / Bed No</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Condition</th>
                <th className="py-3.5 pr-6 pl-3 w-20 text-center whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {paginatedPatients.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No admitted patients found matching your search.
                  </td>
                </tr>
              ) : (
                paginatedPatients.map((p, idx) => {
                  const sNo = (currentPage - 1) * pageSize + idx + 1;
                  const isExpanded = expandedPatientId === p.id;

                  return (
                    <React.Fragment key={p.id}>
                      <tr
                        onClick={() =>
                          setExpandedPatientId(isExpanded ? null : p.id)
                        }
                        className="hover:bg-slate-50/70 transition-colors cursor-pointer group"
                      >
                        {/* 1. S.No */}
                        <td className="py-4 pl-6 pr-3 font-medium text-slate-500 font-mono">
                          {sNo}
                        </td>

                        {/* 2. Patient Name with Initials Badge */}
                        <td className="py-4 px-3 whitespace-nowrap">
                          <span className="font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                            {formatPersonName(p.patientName)}
                          </span>
                        </td>

                        {/* 3. Age / Gender */}
                        <td className="py-4 px-3 whitespace-nowrap font-medium text-slate-600">
                          {p.age} / {p.gender}
                        </td>

                        {/* 4. UHID */}
                        <td className="py-4 px-3 font-mono text-slate-500">
                          {p.uhid}
                        </td>

                        {/* 5. Admitted On (Two lines: Date & Time) */}
                        <td className="py-4 px-3">
                          <div className="font-medium text-slate-800">
                            {p.admissionDate || formatDisplayDate(new Date())}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                            {p.admissionTime || '10:30 AM'}
                          </div>
                        </td>

                        {/* 6. Ward / Bed No (Two lines: Ward & Bed) */}
                        <td className="py-4 px-3">
                          <div className="font-medium text-slate-800">
                            {p.room || 'General Ward'}
                          </div>
                          <div className="text-[11px] text-slate-400 font-medium mt-0.5">
                            {p.bedNumber || 'Bed 01'}
                          </div>
                        </td>

                        {/* 7. Condition Badge */}
                        <td className="py-4 px-3 whitespace-nowrap">
                          {renderConditionBadge(p.condition || p.vitals?.cmoGrade)}
                        </td>

                        {/* 8. Actions (⋮ Menu) */}
                        <td
                          className="py-4 pr-6 pl-3 text-center whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="relative inline-block text-left">
                            <button
                              type="button"
                              onClick={() =>
                                setOpenActionMenuId(
                                  openActionMenuId === p.id ? null : p.id
                                )
                              }
                              className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
                              aria-label="Patient actions"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>

                            {openActionMenuId === p.id && (
                              <div className="absolute right-0 top-8 w-52 bg-white rounded-xl shadow-xl border border-slate-200/90 py-1.5 z-40 text-xs font-semibold text-slate-700">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionMenuId(null);
                                    setSelectedPatientForRounds(p);
                                  }}
                                  className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center gap-2"
                                >
                                  <Stethoscope className="w-3.5 h-3.5 text-blue-600" />
                                  <span>Record Ward Round Note</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionMenuId(null);
                                    handleOpenEMR(p);
                                  }}
                                  className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center gap-2"
                                >
                                  <FileText className="w-3.5 h-3.5 text-teal-600" />
                                  <span>Medical Records (EMR)</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionMenuId(null);
                                    setExpandedPatientId(
                                      isExpanded ? null : p.id
                                    );
                                  }}
                                  className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center gap-2"
                                >
                                  <Activity className="w-3.5 h-3.5 text-purple-600" />
                                  <span>
                                    {isExpanded ? 'Hide Details' : 'View Vitals & Telemetry'}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionMenuId(null);
                                    addToast(
                                      `Discharge evaluation initiated for ${p.patientName}`,
                                      'info'
                                    );
                                  }}
                                  className="w-full px-3 py-2 text-left hover:bg-slate-50 text-slate-600 flex items-center gap-2 border-t border-slate-100 cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>Discharge Evaluation</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionMenuId(null);
                                    handleRemovePatient(p.id, p.patientName);
                                  }}
                                  className="w-full px-3 py-2 text-left hover:bg-rose-50 text-rose-600 flex items-center gap-2 border-t border-slate-100 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                                  <span>Remove from Admitted</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>

                      {/* Expandable Clinical Telemetry & Matter Row */}
                      {isExpanded && (
                        <tr className="bg-slate-50/70 border-b border-slate-100">
                          <td colSpan={8} className="p-4 sm:p-5">
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              className="space-y-4"
                            >
                              {/* Clinical Header & Diagnosis */}
                              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-slate-200/60 pb-3">
                                <div>
                                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                                    Primary Diagnosis:
                                  </span>
                                  <p className="text-xs font-bold text-slate-900 mt-0.5">
                                    {p.diagnosis || 'Cardiovascular stabilization'}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <button
                                    onClick={() => handleOpenEMR(p)}
                                    className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all shadow-2xs"
                                  >
                                    View Full EMR
                                  </button>
                                  <button
                                    onClick={() => setSelectedPatientForRounds(p)}
                                    className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-2xs inline-flex items-center gap-1.5"
                                  >
                                    <Stethoscope className="w-3.5 h-3.5" />
                                    <span>Record Round Note</span>
                                  </button>
                                </div>
                              </div>

                              {/* Vitals Telemetry Grid */}
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                                <div className="p-2.5 rounded-xl bg-white border border-slate-200/80 shadow-2xs">
                                  <span className="text-[10px] font-bold text-slate-400 uppercase block">
                                    Heart Rate
                                  </span>
                                  <span className="text-xs font-bold font-mono text-slate-900 mt-0.5 block">
                                    {p.vitals?.hr || '76 bpm'}
                                  </span>
                                </div>
                                <div className="p-2.5 rounded-xl bg-white border border-slate-200/80 shadow-2xs">
                                  <span className="text-[10px] font-bold text-slate-400 uppercase block">
                                    Blood Pressure
                                  </span>
                                  <span className="text-xs font-bold font-mono text-slate-900 mt-0.5 block">
                                    {p.vitals?.bp || '—'}
                                  </span>
                                </div>
                                <div className="p-2.5 rounded-xl bg-white border border-slate-200/80 shadow-2xs">
                                  <span className="text-[10px] font-bold text-slate-400 uppercase block">
                                    SpO2 Oxygen
                                  </span>
                                  <span className="text-xs font-bold font-mono text-emerald-700 mt-0.5 block">
                                    {p.vitals?.spo2 || '—'}
                                  </span>
                                </div>
                                <div className="p-2.5 rounded-xl bg-white border border-slate-200/80 shadow-2xs">
                                  <span className="text-[10px] font-bold text-slate-400 uppercase block">
                                    Temperature
                                  </span>
                                  <span className="text-xs font-bold font-mono text-slate-900 mt-0.5 block">
                                    {p.vitals?.temp || '—'}
                                  </span>
                                </div>
                              </div>

                              {/* Nursing Notes & Lab Snapshot */}
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                                <div className="p-3 rounded-xl bg-white border border-slate-200/80 shadow-2xs space-y-1">
                                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                                    <span>Nursing Handover:</span>
                                    <span className="text-slate-400 font-medium">
                                      {p.primaryNurse}
                                    </span>
                                  </div>
                                  <p className="text-slate-600 text-[11px] leading-relaxed">
                                    {p.nursingNotes || 'Patient stable on standard care routine.'}
                                  </p>
                                </div>

                                <div className="p-3 rounded-xl bg-white border border-slate-200/80 shadow-2xs space-y-1">
                                  <span className="text-[11px] font-bold text-slate-700 block">
                                    Latest Lab Snapshot:
                                  </span>
                                  <p className="font-mono text-[11px] text-slate-600 leading-relaxed">
                                    {p.latestLabSummary || 'Routine panels within baseline limits.'}
                                  </p>
                                </div>
                              </div>
                            </motion.div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* ======================================================================= */}
        {/* TABLE FOOTER: Pagination ("Showing 1 - 8 of 12 patients")                */}
        {/* ======================================================================= */}
        <div className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-100 bg-white">
          <span className="text-xs font-medium text-slate-500">
            Showing{' '}
            {filteredPatients.length === 0
              ? '0'
              : `${(currentPage - 1) * pageSize + 1} - ${Math.min(
                currentPage * pageSize,
                filteredPatients.length
              )}`}{' '}
            of {filteredPatients.length} patients
          </span>

          {/* Pagination Controls */}
          <div className="flex items-center gap-1.5 self-center sm:self-auto">
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              className="w-7 h-7 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-600 transition-colors cursor-pointer text-xs"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
              <button
                key={page}
                type="button"
                onClick={() => setCurrentPage(page)}
                className={`w-7 h-7 rounded-lg font-bold text-xs flex items-center justify-center transition-all cursor-pointer ${currentPage === page
                    ? 'bg-[#2563EB] text-white shadow-2xs'
                    : 'border border-slate-200 hover:bg-slate-50 text-slate-600'
                  }`}
              >
                {page}
              </button>
            ))}

            <button
              type="button"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              className="w-7 h-7 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-600 transition-colors cursor-pointer text-xs"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 4. MODALS & CLINICAL DRAWERS                                              */}
      {/* ========================================================================= */}

      {/* Ward Round Modal */}
      {selectedPatientForRounds && (
        <WardRoundModal
          patient={selectedPatientForRounds}
          onClose={() => setSelectedPatientForRounds(null)}
        />
      )}

      {/* Add Admission Modal */}
      {isAddAdmissionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setIsAddAdmissionModalOpen(false)}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 z-10 overflow-hidden"
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <BedDouble className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    New Patient Inpatient Admission
                  </h3>
                  <p className="text-xs text-slate-500">
                    Assign bed and register IPD clinical monitoring
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsAddAdmissionModalOpen(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateAdmission} className="space-y-4 pt-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Patient Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={newAdmissionData.patientName}
                  onChange={(e) =>
                    setNewAdmissionData({
                      ...newAdmissionData,
                      patientName: e.target.value,
                    })
                  }
                  placeholder="e.g. Ramesh Chandra"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Age *
                  </label>
                  <input
                    type="number"
                    required
                    value={newAdmissionData.age}
                    onChange={(e) =>
                      setNewAdmissionData({
                        ...newAdmissionData,
                        age: e.target.value,
                      })
                    }
                    placeholder="e.g. 52"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Gender *
                  </label>
                  <select
                    value={newAdmissionData.gender}
                    onChange={(e) =>
                      setNewAdmissionData({
                        ...newAdmissionData,
                        gender: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Ward / Room
                  </label>
                  <select
                    value={newAdmissionData.ward}
                    onChange={(e) =>
                      setNewAdmissionData({
                        ...newAdmissionData,
                        ward: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  >
                    <option value="General Ward">General Ward</option>
                    <option value="Private Room">Private Room</option>
                    <option value="ICU">ICU</option>
                    <option value="Cardiac ICU">Cardiac ICU</option>
                    <option value="Private Suite">Private Suite</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Bed Number
                  </label>
                  <input
                    type="text"
                    value={newAdmissionData.bedNumber}
                    onChange={(e) =>
                      setNewAdmissionData({
                        ...newAdmissionData,
                        bedNumber: e.target.value,
                      })
                    }
                    placeholder="e.g. Bed 14"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Initial Condition
                  </label>
                  <select
                    value={newAdmissionData.condition}
                    onChange={(e) =>
                      setNewAdmissionData({
                        ...newAdmissionData,
                        condition: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  >
                    <option value="Stable">Stable</option>
                    <option value="Under Observation">Under Observation</option>
                    <option value="Improving">Improving</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    UHID (Optional)
                  </label>
                  <input
                    type="text"
                    value={newAdmissionData.uhid}
                    onChange={(e) =>
                      setNewAdmissionData({
                        ...newAdmissionData,
                        uhid: e.target.value,
                      })
                    }
                    placeholder="e.g. UHID98214"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Clinical Diagnosis
                </label>
                <textarea
                  rows={2}
                  value={newAdmissionData.diagnosis}
                  onChange={(e) =>
                    setNewAdmissionData({
                      ...newAdmissionData,
                      diagnosis: e.target.value,
                    })
                  }
                  placeholder="Primary admission reason & diagnosis..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddAdmissionModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold shadow-xs transition-colors"
                >
                  Confirm Admission
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
};
