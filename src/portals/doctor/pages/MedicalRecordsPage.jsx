import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useDoctorStore } from '../stores/useDoctorStore';
import { LabReportViewerModal } from '../components/emr/LabReportViewerModal';
import { AddEMRNoteModal } from '../components/emr/AddEMRNoteModal';
import {
  FileText,
  Search,
  Calendar,
  Activity,
  TestTube2,
  Image as ImageIcon,
  Plus,
  Clock,
  User,
  AlertTriangle,
  ChevronRight,
  X,
  Stethoscope,
  CheckCircle2,
  Sparkles,
  Droplet,
  ShieldCheck,
  FileCheck,
  Pill,
  RefreshCw,
} from 'lucide-react';

export const MedicalRecordsPage = () => {
  const {
    emrRecords = [],
    emrLoading = false,
    activeDoctor,
    prescriptions = [],
    fetchEmrRecords,
    loadPatientEmrDocuments,
    fetchPatientPrescriptionHistory,
  } = useDoctorStore();

  const [selectedRecordId, setSelectedRecordId] = useState(emrRecords[0]?.id || '');
  const [search, setSearch] = useState('');
  const [activeSubTab, setActiveSubTab] = useState('timeline'); // 'timeline', 'labs', 'imaging', 'prescriptions'
  const [patientHistoryMap, setPatientHistoryMap] = useState({});

  useEffect(() => {
    if (fetchEmrRecords) {
      fetchEmrRecords().catch(() => {});
    }
  }, [fetchEmrRecords]);

  // Keep selectedRecordId valid as live records load
  useEffect(() => {
    if (emrRecords.length === 0) {
      if (selectedRecordId) setSelectedRecordId('');
      return;
    }
    if (!selectedRecordId || !emrRecords.some((r) => r.id === selectedRecordId)) {
      setSelectedRecordId(emrRecords[0].id);
    }
  }, [emrRecords, selectedRecordId]);

  // Modals
  const [activeReportForModal, setActiveReportForModal] = useState(null);
  const [isAddNoteModalOpen, setIsAddNoteModalOpen] = useState(false);

  const activeRecord =
    emrRecords.find((r) => r.id === selectedRecordId) || emrRecords[0];

  useEffect(() => {
    if (!activeRecord) return;
    if (loadPatientEmrDocuments && activeRecord.id) {
      loadPatientEmrDocuments(activeRecord.id).catch(() => {});
    }
    const rawPid = activeRecord.patientId;
    const numericPid = Number(String(rawPid || '').replace(/^p-/i, ''));
    if (
      fetchPatientPrescriptionHistory &&
      Number.isInteger(numericPid) &&
      numericPid > 0
    ) {
      fetchPatientPrescriptionHistory(numericPid)
        .then((res) => {
          if (res?.success && Array.isArray(res.data)) {
            setPatientHistoryMap((prev) => ({
              ...prev,
              [String(numericPid)]: res.data,
            }));
          }
        })
        .catch(() => {});
    }
  }, [activeRecord?.id, activeRecord?.patientId, fetchPatientPrescriptionHistory, loadPatientEmrDocuments]);

  const filteredRecords = emrRecords.filter((r) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (r.patientName || '').toLowerCase().includes(q) ||
      (r.uhid || '').toLowerCase().includes(q)
    );
  });

  const patientPrescriptions = useMemo(() => {
    if (!activeRecord) return [];
    const numericPid = Number(String(activeRecord.patientId || '').replace(/^p-/i, ''));
    if (
      Number.isInteger(numericPid) &&
      numericPid > 0 &&
      Array.isArray(patientHistoryMap[String(numericPid)]) &&
      patientHistoryMap[String(numericPid)].length > 0
    ) {
      return patientHistoryMap[String(numericPid)];
    }
    if (!Array.isArray(prescriptions)) return [];
    const targetUhid = String(activeRecord.uhid || '').trim().toLowerCase();
    const targetName = String(activeRecord.patientName || '').trim().toLowerCase();
    const targetPid = String(activeRecord.patientId || '').trim().toLowerCase();
    return prescriptions.filter((rx) => {
      const rxUhid = String(rx.uhid || '').trim().toLowerCase();
      const rxName = String(rx.patientName || '').trim().toLowerCase();
      const rxPid = String(rx.patientId || '').trim().toLowerCase();
      return (
        (targetUhid && rxUhid && targetUhid === rxUhid) ||
        (targetPid && rxPid && targetPid === rxPid) ||
        (targetName && rxName && targetName === rxName)
      );
    });
  }, [activeRecord, prescriptions, patientHistoryMap]);

  const getInitials = (name) => {
    if (!name) return 'PT';
    const parts = name.trim().split(' ');
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  return (
    <div className="space-y-6 select-none">
      {/* ========================================================================= */}
      {/* 1. HEADER: Title & Add Progress Note Action                               */}
      {/* ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-[0_4px_12px_rgba(16,185,129,0.25)]">
              <FileText className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                  Electronic Medical Records
                </h1>
                <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 shadow-2xs">
                  EMR / EHR Workstation
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                Longitudinal clinical timeline, diagnostic laboratory panels, and multi-modality imaging
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-center">
          <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100/80 border border-slate-200 text-slate-600 text-[11px] font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>MCI Verified Archive</span>
          </span>

          <button
            type="button"
            onClick={() => fetchEmrRecords && fetchEmrRecords()}
            disabled={emrLoading}
            title="Refresh live medical records"
            className="p-2 bg-white hover:bg-slate-50 text-slate-600 rounded-xl border border-slate-200/80 shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${emrLoading ? 'animate-spin text-emerald-600' : ''}`} />
          </button>

          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            disabled={!activeRecord}
            onClick={() => setIsAddNoteModalOpen(true)}
            className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-xs hover:shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Progress Note</span>
          </motion.button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. MAIN EMR LAYOUT: Patient Selector (Left 4 cols) & Records (Right 8 cols)*/}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Patient Selector List */}
        <div className="lg:col-span-4 space-y-3">
          {/* Enhanced Search Box */}
          <div className="relative group">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 group-focus-within:text-emerald-600 transition-colors" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by UHID or Patient Name..."
              className="w-full pl-9 pr-9 py-2.5 bg-white border border-slate-200 rounded-2xl text-xs text-slate-900 placeholder:text-slate-400 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all shadow-[0_2px_8px_rgba(0,0,0,0.02)]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer p-0.5 rounded-full hover:bg-slate-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Directory Count Header */}
          <div className="flex items-center justify-between px-1 text-[11px] font-bold text-slate-500">
            <span>PATIENT DIRECTORY</span>
            <span className="font-mono bg-slate-100 px-2 py-0.5 rounded-md text-slate-600 border border-slate-200/60">
              {filteredRecords.length} Records
            </span>
          </div>

          {/* Distinctive Patient Cards */}
          <div className="space-y-2.5">
            {emrLoading && filteredRecords.length === 0 ? (
              <div className="bg-white rounded-2xl p-8 text-center border border-slate-200 text-xs text-slate-500 shadow-2xs flex items-center justify-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-emerald-600" />
                <span>Loading live patient medical records...</span>
              </div>
            ) : filteredRecords.length === 0 ? (
              <div className="bg-white rounded-2xl p-8 text-center border border-slate-200 text-xs text-slate-400 shadow-2xs">
                {search
                  ? `No patient records match "${search}".`
                  : 'No live patient medical records found yet.'}
              </div>
            ) : (
              filteredRecords.map((r) => {
                const isSelected = r.id === selectedRecordId;
                const initials = getInitials(r.patientName);

                return (
                  <motion.div
                    key={r.id}
                    onClick={() => setSelectedRecordId(r.id)}
                    whileHover={{ x: 4 }}
                    transition={{ duration: 0.2 }}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer relative overflow-hidden ${
                      isSelected
                        ? 'bg-gradient-to-r from-emerald-50/70 via-white to-white border-emerald-400/90 shadow-[0_4px_16px_rgba(16,185,129,0.1)]'
                        : 'bg-white border-slate-200/80 hover:border-slate-300 hover:bg-slate-50/50 shadow-2xs'
                    }`}
                  >
                    {/* Active Left Indicator Bar */}
                    {isSelected && (
                      <div className="absolute top-0 bottom-0 left-0 w-1.5 bg-gradient-to-b from-emerald-600 to-teal-500" />
                    )}

                    <div className="flex items-start gap-3">
                      {/* Patient Avatar Initials */}
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-emerald-600 text-white shadow-2xs'
                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                        }`}
                      >
                        {initials}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-bold text-xs sm:text-sm text-slate-900 truncate">
                            {r.patientName}
                          </h4>
                          <span className="font-mono text-[10px] text-slate-500 bg-slate-100/80 px-1.5 py-0.5 rounded border border-slate-200/60 shrink-0">
                            {r.uhid && r.uhid !== '—' ? r.uhid : 'No UHID'}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-1">
                          <span>
                            {r.age != null && r.age !== '—' ? `${r.age}y` : 'Age —'} / {r.gender || '—'}
                          </span>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-rose-700 bg-rose-50 px-1.5 py-0.2 rounded border border-rose-200/60 text-[10px]">
                            <Droplet className="w-2.5 h-2.5 fill-rose-500 text-rose-500" />
                            {r.bloodGroup || '—'}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-[10.5px] text-slate-600 font-medium mt-2.5 pt-2 border-t border-slate-100">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3 text-slate-400" />
                            {r.timeline?.length || 0} Visits
                          </span>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1">
                            <TestTube2 className="w-3 h-3 text-slate-400" />
                            {r.labReports?.length || 0} Labs
                          </span>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1">
                            <ImageIcon className="w-3 h-3 text-slate-400" />
                            {r.imagingReports?.length || 0} Scans
                          </span>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Detailed Patient EMR */}
        <div className="lg:col-span-8 space-y-4">
          {activeRecord ? (
            <>
              {/* Patient Banner Card */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/90 shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-4 relative overflow-hidden"
              >
                {/* Top Subtle Emerald Accent Bar */}
                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-500" />

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 text-white flex items-center justify-center font-black text-base shadow-[0_4px_12px_rgba(16,185,129,0.3)] shrink-0">
                      {getInitials(activeRecord.patientName)}
                    </div>

                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                          {activeRecord.patientName}
                        </h2>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          Active EMR File
                        </span>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap text-xs text-slate-600 mt-1 font-medium">
                        <span className="font-mono text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md border border-slate-200">
                          UHID: {activeRecord.uhid}
                        </span>
                        <span>•</span>
                        <span>Age: <strong className="text-slate-800">{activeRecord.age}</strong></span>
                        <span>•</span>
                        <span>Gender: <strong className="text-slate-800">{activeRecord.gender}</strong></span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1 text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200/80 font-semibold text-[11px]">
                          <Droplet className="w-3 h-3 fill-rose-500 text-rose-500" />
                          Blood: {activeRecord.bloodGroup}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold self-start sm:self-center shrink-0">
                    <Stethoscope className="w-3.5 h-3.5 text-teal-600" />
                    <span>Attending: {activeDoctor?.name || 'Dr. Medical Specialist'}</span>
                  </div>
                </div>

                {/* Sub-tab Switcher: Visits & Timeline | Diagnostic Labs | Imaging & Scans */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between flex-wrap gap-2">
                  <div className="bg-slate-100/90 p-1 rounded-2xl flex items-center gap-1 border border-slate-200/70 w-full sm:w-auto overflow-x-auto">
                    {[
                      {
                        id: 'timeline',
                        label: 'Visits & Timeline',
                        icon: Clock,
                        count: activeRecord.timeline?.length || 0,
                      },
                      {
                        id: 'labs',
                        label: 'Diagnostic Labs',
                        icon: TestTube2,
                        count: activeRecord.labReports?.length || 0,
                      },
                      {
                        id: 'imaging',
                        label: 'Imaging & Scans',
                        icon: ImageIcon,
                        count: activeRecord.imagingReports?.length || 0,
                      },
                      {
                        id: 'prescriptions',
                        label: 'Prescriptions',
                        icon: Pill,
                        count: patientPrescriptions.length,
                      },
                    ].map((tab) => {
                      const isActive = activeSubTab === tab.id;
                      const Icon = tab.icon;

                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setActiveSubTab(tab.id)}
                          className={`px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                            isActive
                              ? 'bg-white text-slate-900 shadow-sm border border-slate-200/60'
                              : 'text-slate-500 hover:text-slate-900 hover:bg-white/50'
                          }`}
                        >
                          <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-emerald-600' : 'text-slate-400'}`} />
                          <span>{tab.label}</span>
                          <span
                            className={`px-1.5 py-0.2 rounded-md font-mono text-[10px] ${
                              isActive
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {tab.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <span className="text-[11px] text-slate-400 font-medium hidden md:inline">
                    Updated live from Hospital Information System (HIS)
                  </span>
                </div>
              </motion.div>



              {/* Sub-tab 1: Visits & Timeline */}
              {activeSubTab === 'timeline' && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/90 shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-5"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shadow-2xs">
                        <Clock className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-xs sm:text-sm font-black text-slate-900 uppercase tracking-wider">
                          Longitudinal Clinical History
                        </h3>
                        <p className="text-[11px] text-slate-400">Chronological outpatient visits & hospital admissions</p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-xl border border-emerald-200">
                      {activeRecord.timeline?.length || 0} Visits Recorded
                    </span>
                  </div>

                  <div className="relative pl-7 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-gradient-to-b before:from-emerald-500 before:via-teal-400 before:to-slate-200">
                    {(!activeRecord.timeline || activeRecord.timeline.length === 0) ? (
                      <div className="py-8 text-center text-xs text-slate-400">
                        No visits or clinical encounters recorded yet for this patient.
                      </div>
                    ) : (
                      activeRecord.timeline.map((item, idx) => (
                        <motion.div
                          key={item.id || idx}
                          whileHover={{ y: -2, x: 2 }}
                          transition={{ duration: 0.2 }}
                          className="relative group"
                        >
                          {/* Timeline Node Dot */}
                          <div className="absolute -left-[27px] top-3.5 w-3 h-3 rounded-full bg-emerald-500 ring-4 ring-emerald-50 shadow-[0_0_8px_rgba(16,185,129,0.5)] group-hover:scale-125 transition-transform" />

                          {/* Distinctive Timeline Event Card */}
                          <div className="p-4 sm:p-5 bg-white hover:bg-slate-50/40 rounded-2xl border border-slate-200/90 hover:border-emerald-300 transition-all shadow-[0_2px_10px_rgba(0,0,0,0.02)] hover:shadow-md space-y-2.5">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs font-bold text-emerald-900 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200/70 shadow-2xs">
                                  {item.date}
                                </span>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-800 bg-teal-50 px-2 py-0.5 rounded-md border border-teal-200/60">
                                  {item.type || 'Clinical Consultation'}
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5 text-xs text-slate-600 font-medium">
                                <Stethoscope className="w-3.5 h-3.5 text-teal-600" />
                                <span>{item.doctor}</span>
                              </div>
                            </div>

                            <h4 className="font-black text-sm text-slate-900 leading-snug">
                              {item.title}
                            </h4>

                            <p className="text-xs text-slate-600 leading-relaxed font-normal bg-slate-50/70 p-3 rounded-xl border border-slate-100">
                              {item.summary}
                            </p>

                            <div className="flex items-center justify-between pt-1 text-[10.5px] text-slate-400">
                              <span className="flex items-center gap-1 text-emerald-700 font-semibold">
                                <CheckCircle2 className="w-3 h-3" />
                                Verified Medical Encounter
                              </span>
                              <span className="font-mono">Ref ID: {item.refId || `ENC-${idx + 101}`}</span>
                            </div>
                          </div>
                        </motion.div>
                      ))
                    )}
                  </div>
                </motion.div>
              )}

              {/* Sub-tab 2: Diagnostic Labs */}
              {activeSubTab === 'labs' && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-3.5"
                >
                  {activeRecord.labReports?.length === 0 ? (
                    <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/80 shadow-2xs text-xs text-slate-400">
                      No laboratory test records available for this patient.
                    </div>
                  ) : (
                    activeRecord.labReports?.map((report) => (
                      <div
                        key={report.id}
                        className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/90 hover:border-emerald-300 transition-all shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:shadow-md space-y-4"
                      >
                        <div className="flex items-start justify-between pb-3.5 border-b border-slate-100 gap-3 flex-wrap">
                          <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700 shrink-0 shadow-2xs">
                              <TestTube2 className="w-5 h-5" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <h4 className="font-bold text-sm text-slate-900">
                                  {report.title}
                                </h4>
                                {report.isAbnormal && (
                                  <span className="text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded-full inline-flex items-center gap-1 shadow-2xs">
                                    <AlertTriangle className="w-3 h-3" />
                                    Elevated Values
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500 mt-1 font-medium">
                                Collected: <strong className="text-slate-700">{report.date}</strong> • {report.department}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => setActiveReportForModal(report)}
                            className="px-3.5 py-1.5 bg-slate-900 hover:bg-black text-white text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-xs shrink-0"
                          >
                            <span>Open Full Report</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Parameter list preview */}
                        {Array.isArray(report.parameters) && report.parameters.length > 0 && (
                          <div>
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                              Key Analyte Parameters
                            </span>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                              {report.parameters.map((p, i) => (
                                <div
                                  key={i}
                                  className={`p-2.5 rounded-xl border text-xs transition-colors ${
                                    p.status === 'High'
                                      ? 'bg-rose-50/50 border-rose-200'
                                      : 'bg-slate-50/80 border-slate-200/80'
                                  }`}
                                >
                                  <div className="flex items-center justify-between text-[10px] text-slate-500 mb-0.5">
                                    <span className="truncate font-medium">{p.name}</span>
                                    <span
                                      className={`font-bold px-1.5 rounded ${
                                        p.status === 'High'
                                          ? 'bg-rose-100 text-rose-800'
                                          : 'bg-emerald-100 text-emerald-800'
                                      }`}
                                    >
                                      {p.status}
                                    </span>
                                  </div>
                                  <div className="flex items-baseline justify-between mt-1">
                                    <span
                                      className={`font-mono font-black text-sm ${
                                        p.status === 'High' ? 'text-rose-700' : 'text-slate-900'
                                      }`}
                                    >
                                      {p.value} <span className="text-[10px] font-normal text-slate-500">{p.unit}</span>
                                    </span>
                                  </div>
                                  <span className="text-[9.5px] text-slate-400 block mt-0.5 truncate">
                                    Ref: {p.normalRange}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {report.notes && (
                          <div className="p-3 bg-amber-50/40 border border-amber-200/70 rounded-xl text-xs text-amber-950 flex items-start gap-2">
                            <span className="font-bold text-amber-900 shrink-0">Clinical Correlation:</span>
                            <p className="font-normal leading-relaxed">{report.notes}</p>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </motion.div>
              )}

              {/* Sub-tab 3: Imaging & Scans */}
              {activeSubTab === 'imaging' && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-3.5"
                >
                  {activeRecord.imagingReports?.length === 0 ? (
                    <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/80 shadow-2xs text-xs text-slate-400">
                      No imaging scans recorded for this patient.
                    </div>
                  ) : (
                    activeRecord.imagingReports?.map((scan) => (
                      <div
                        key={scan.id}
                        className="bg-white rounded-3xl p-5 border border-slate-200/90 hover:border-emerald-300 transition-all shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:shadow-md flex flex-col sm:flex-row items-center gap-4"
                      >
                        <div className="relative group w-full sm:w-44 h-28 rounded-2xl overflow-hidden border border-slate-200 shrink-0 bg-slate-900 flex items-center justify-center">
                          {scan.imagePreview ? (
                            <img
                              src={scan.imagePreview}
                              alt={scan.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 opacity-90 group-hover:opacity-100"
                            />
                          ) : (
                            <ImageIcon className="w-8 h-8 text-slate-400" />
                          )}
                          <div className="absolute top-2 left-2 px-2 py-0.5 bg-black/75 backdrop-blur-xs text-white rounded-md text-[10px] font-mono font-bold">
                            {scan.modality}
                          </div>
                        </div>

                        <div className="flex-1 min-w-0 space-y-1.5 w-full">
                          <div className="flex items-center gap-2">
                            <h4 className="font-bold text-sm text-slate-900">
                              {scan.title}
                            </h4>
                          </div>
                          <p className="text-[11px] text-slate-500 font-medium">
                            Acquisition Date: <strong className="text-slate-700">{scan.date}</strong>
                          </p>
                          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                            <p className="text-xs text-slate-700 leading-relaxed italic">
                              "{scan.conclusion}"
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setActiveReportForModal(scan)}
                          className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-bold rounded-xl cursor-pointer transition-all shadow-xs shrink-0 self-stretch sm:self-center"
                        >
                          Inspect Scan
                        </button>
                      </div>
                    ))
                  )}
                </motion.div>
              )}

              {/* Sub-tab 4: Live Patient Prescriptions */}
              {activeSubTab === 'prescriptions' && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-3.5"
                >
                  {patientPrescriptions.length === 0 ? (
                    <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/80 shadow-2xs text-xs text-slate-400">
                      No API prescriptions found matching {activeRecord.patientName} ({activeRecord.uhid}).
                    </div>
                  ) : (
                    patientPrescriptions.map((rx) => (
                      <div
                        key={rx.id || rx.rxNumber}
                        className="bg-white rounded-3xl p-5 border border-slate-200/90 hover:border-emerald-300 transition-all shadow-[0_2px_12px_rgba(0,0,0,0.03)] space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-black text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-lg">
                              {rx.rxNumber || `RX-${rx.id}`}
                            </span>
                            <span className="text-xs font-bold text-slate-800">
                              {rx.diagnosis || 'General Consultation'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-slate-500">
                            <span>{rx.date || rx.dateIssued || '—'}</span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              {rx.status || 'New'}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {(rx.medicines || []).length > 0 ? (
                            rx.medicines.map((med, mIdx) => (
                              <div
                                key={med.id || med.medicineId || mIdx}
                                className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs"
                              >
                                <div className="font-bold text-slate-900">
                                  {med.drugName || `Medicine #${med.medicineId}`}
                                </div>
                                <div className="text-[11px] text-slate-600 mt-0.5">
                                  {[med.dosage, med.frequency, med.duration].filter(Boolean).join(' • ')}
                                  {(med.prescribedQuantity || med.quantity) ? ` (Qty: ${med.prescribedQuantity || med.quantity})` : ''}
                                </div>
                              </div>
                            ))
                          ) : (
                            <p className="text-xs text-slate-500 italic">
                              {rx.firstThreeDrugNames || 'Medication details available on Rx view'}
                            </p>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </motion.div>
              )}
            </>
          ) : (
            <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/80 shadow-2xs">
              <User className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-xs text-slate-400">Select a patient from the directory to view longitudinal EMR.</p>
            </div>
          )}
        </div>
      </div>

      {/* Lab / Scan Viewer Modal */}
      {activeReportForModal && (
        <LabReportViewerModal
          report={activeReportForModal}
          patientName={activeRecord?.patientName}
          uhid={activeRecord?.uhid}
          onClose={() => setActiveReportForModal(null)}
        />
      )}

      {/* Add EMR Note Modal */}
      {isAddNoteModalOpen && activeRecord && (
        <AddEMRNoteModal
          patientId={activeRecord.patientId}
          patientName={activeRecord.patientName}
          uhid={activeRecord.uhid}
          onClose={() => setIsAddNoteModalOpen(false)}
        />
      )}
    </div>
  );
};
