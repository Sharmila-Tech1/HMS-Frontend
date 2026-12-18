import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { DOCTORS_DATA } from '../data/doctors';
import { useLandingStore } from '../../../stores/landingStore';
import { resolveDoctorProfileImage } from '../../../portals/superadmin/utils/doctorFormValidation.js';
import { useUIStore } from '../../../stores/uiStore';
import { handleDoctorImageError } from '../../../axios/axios';
import { ScrollBackgroundText } from '../../../components/motion/ScrollBackgroundText';
import { ScrollSlideIn } from '../../../components/motion/ScrollSlideIn';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Star, Award, Calendar, Clock, ArrowRight, ArrowLeft, ChevronRight, X, Globe, Sparkles, Activity, CheckCircle2, Stethoscope, ShieldCheck, HeartPulse, } from 'lucide-react';
const DEPT_THEMES = {
  cardiology: {
    primary: 'from-rose-500 to-red-600',
    badgeBg: 'bg-rose-50 text-rose-700 border-rose-200',
    border: 'border-rose-200 hover:border-rose-300',
    glow: 'rgba(244, 63, 94, 0.16)',
    accentText: 'text-rose-600',
    accentColor: '#E11D48',
    lightBg: 'from-rose-50/40 via-white to-rose-50/20',
  },
  neurology: {
    primary: 'from-indigo-500 to-purple-600',
    badgeBg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    border: 'border-indigo-200 hover:border-indigo-300',
    glow: 'rgba(99, 102, 241, 0.16)',
    accentText: 'text-indigo-600',
    accentColor: '#4F46E5',
    lightBg: 'from-indigo-50/40 via-white to-indigo-50/20',
  },
  orthopaedics: {
    primary: 'from-teal-500 to-emerald-600',
    badgeBg: 'bg-teal-50 text-teal-800 border-teal-200',
    border: 'border-teal-200 hover:border-teal-300',
    glow: 'rgba(13, 148, 136, 0.16)',
    accentText: 'text-teal-600',
    accentColor: '#0D9488',
    lightBg: 'from-teal-50/40 via-white to-emerald-50/20',
  },
  obstetrics: {
    primary: 'from-pink-500 to-rose-500',
    badgeBg: 'bg-pink-50 text-pink-700 border-pink-200',
    border: 'border-pink-200 hover:border-pink-300',
    glow: 'rgba(236, 72, 153, 0.16)',
    accentText: 'text-pink-600',
    accentColor: '#EC4899',
    lightBg: 'from-pink-50/40 via-white to-pink-50/20',
  },
  gastroenterology: {
    primary: 'from-amber-500 to-orange-600',
    badgeBg: 'bg-amber-50 text-amber-800 border-amber-200',
    border: 'border-amber-200 hover:border-amber-300',
    glow: 'rgba(217, 119, 6, 0.16)',
    accentText: 'text-amber-600',
    accentColor: '#D97706',
    lightBg: 'from-amber-50/40 via-white to-orange-50/20',
  },
  paediatrics: {
    primary: 'from-cyan-500 to-blue-500',
    badgeBg: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    border: 'border-cyan-200 hover:border-cyan-300',
    glow: 'rgba(6, 182, 212, 0.16)',
    accentText: 'text-cyan-600',
    accentColor: '#06B6D4',
    lightBg: 'from-cyan-50/40 via-white to-blue-50/20',
  },
  emergency: {
    primary: 'from-red-600 to-rose-600',
    badgeBg: 'bg-red-50 text-red-800 border-red-200',
    border: 'border-red-200 hover:border-red-300',
    glow: 'rgba(225, 29, 72, 0.16)',
    accentText: 'text-red-600',
    accentColor: '#DC2626',
    lightBg: 'from-red-50/40 via-white to-rose-50/20',
  },
  oncology: {
    primary: 'from-violet-600 to-indigo-700',
    badgeBg: 'bg-violet-50 text-violet-800 border-violet-200',
    border: 'border-violet-200 hover:border-violet-300',
    glow: 'rgba(124, 58, 237, 0.16)',
    accentText: 'text-violet-600',
    accentColor: '#7C3AED',
    lightBg: 'from-violet-50/40 via-white to-indigo-50/20',
  },
};
const DEFAULT_THEME = {
  primary: 'from-teal-600 to-emerald-600',
  badgeBg: 'bg-teal-50 text-teal-800 border-teal-200',
  border: 'border-teal-200 hover:border-teal-300',
  glow: 'rgba(13, 148, 136, 0.16)',
  accentText: 'text-teal-600',
  accentColor: '#0D9488',
  lightBg: 'from-teal-50/40 via-white to-emerald-50/20',
};
const DOCTOR_CLINICAL_STATS = {
  'dr-samatha-mehra': {
    stat1: '4,500+',
    label1: 'Angioplasties',
    stat2: '99.4%',
    label2: 'TAVI Success',
    stat3: '18+ Yrs',
    label3: 'Leadership',
  },
  'dr-arjun-mehra': {
    stat1: '4,500+',
    label1: 'Angioplasties',
    stat2: '99.4%',
    label2: 'TAVI Success',
    stat3: '18+ Yrs',
    label3: 'Leadership',
  },
  'dr-maya-rao': {
    stat1: '2,800+',
    label1: 'Neurosurgeries',
    stat2: '0.2 mm',
    label2: 'MRI Guidance',
    stat3: '14+ Yrs',
    label3: 'Leadership',
  },
  'dr-kabir-anand': {
    stat1: '3,200+',
    label1: 'Joint Implants',
    stat2: 'Sub-mm',
    label2: 'Robotic Arthro',
    stat3: '16+ Yrs',
    label3: 'Leadership',
  },
  'dr-ananya-iyer': {
    stat1: '4,100+',
    label1: 'Deliveries',
    stat2: '3D HD',
    label2: 'Fetal Scan',
    stat3: '12+ Yrs',
    label3: 'Leadership',
  },
  'dr-rohan-kapoor': {
    stat1: '5,600+',
    label1: 'Endoscopies',
    stat2: 'SpyGlass',
    label2: 'Biliary Visual',
    stat3: '15+ Yrs',
    label3: 'Leadership',
  },
  'dr-leela-menon': {
    stat1: '1,900+',
    label1: 'NICU Care',
    stat2: 'Level 3B',
    label2: 'Acuity Unit',
    stat3: '13+ Yrs',
    label3: 'Leadership',
  },
  'dr-siddharth-varma': {
    stat1: '12,000+',
    label1: 'Trauma Triage',
    stat2: '< 15 min',
    label2: 'STEMI Code',
    stat3: '17+ Yrs',
    label3: 'Leadership',
  },
  'dr-vikramaditya-sen': {
    stat1: '6,400+',
    label1: 'Tumour Reviews',
    stat2: 'CyberKnife',
    label2: 'Precision Ray',
    stat3: '21+ Yrs',
    label3: 'Leadership',
  },
};
export const DoctorsPreviewSection = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [doctorsList, setDoctorsList] = useState(DOCTORS_DATA);
  const [selectedDoctorId, setSelectedDoctorId] = useState(DOCTORS_DATA[0].id);
  const [activeDossierDoctor, setActiveDossierDoctor] = useState(null);
  const { openAppointmentModal } = useUIStore();
  const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const todayAbbr = daysOfWeek[new Date().getDay()];
  const { doctors: storeDoctors, fetchDoctors, isLoadingDoctors: isLoadingLive } = useLandingStore();

  // Load live faculty catalog from centralized landingStore (Public GET /patient-appointments/landing-doctors)
  useEffect(() => {
    fetchDoctors(null, true);
  }, [fetchDoctors]);

  useEffect(() => {
    if (Array.isArray(storeDoctors) && storeDoctors.length > 0) {
      const mappedDocs = storeDoctors.map((doc, idx) => {
        const fallbackDoc = DOCTORS_DATA[idx % DOCTORS_DATA.length] || DOCTORS_DATA[0];
        const specName =
          doc.DepartmentName ||
          doc.departmentName ||
          doc.Department ||
          doc.department ||
          doc.specialization ||
          doc.specialty ||
          fallbackDoc.speciality;
        const specId = specName.toLowerCase().replace(/[^a-z]/g, '');
        const doctorName = doc.DoctorName || doc.doctorName || doc.name || fallbackDoc.name;

        return {
          id: doc.id ?? fallbackDoc.id,
          doctorId: doc.doctorId || doc.DoctorId || fallbackDoc.doctorId,
          username: doc.username || '',
          name: doctorName,
          title: doc.title || `${doc.qualification || fallbackDoc.qualifications?.[0] || 'MBBS'} • ${specName}`,
          speciality: specName,
          specialization: specName,
          department: specName,
          DepartmentName: specName,
          DepartmentId: doc.DepartmentId || doc.departmentId || null,
          specialityId: DEPT_THEMES[specId] ? specId : fallbackDoc.specialityId,
          qualifications: doc.qualifications || fallbackDoc.qualifications,
          experience: Number(doc.experience ?? doc.yearsOfExperience ?? fallbackDoc.experience),
          languages: doc.languages || fallbackDoc.languages || ['English', 'Hindi'],
          rating: Number(doc.rating || fallbackDoc.rating || 4.9),
          availableDays: doc.availableDays || fallbackDoc.availableDays,
          ProfileImageUrl: doc.ProfileImageUrl ?? doc.profileImageUrl ?? null,
          image: resolveDoctorProfileImage(doc) || doc.image || doc.avatar || fallbackDoc.image,
          bio: doc.bio || `Specialist with clinical excellence in ${specName}.`,
          quote: doc.quote || fallbackDoc.quote || 'Medicine is the art of restoring health through precision and empathy.',
          keyTreatments: doc.keyTreatments || fallbackDoc.keyTreatments || ['Clinical Consultation', 'Advanced Diagnostics'],
          isChiefConsultant: Boolean(doc.isChiefConsultant ?? fallbackDoc.isChiefConsultant ?? false),
          consultationFee: doc.consultationFee || doc.fee || 1000,
          opdCabin: doc.opdCabin || doc.roomNumber || 'OPD Suite 201',
          dutyStatus: doc.dutyStatus || doc.status || 'On Duty',
        };
      });
      setDoctorsList(mappedDocs);
      if (mappedDocs[0]?.id) setSelectedDoctorId(mappedDocs[0].id);
    }
  }, [storeDoctors]);

  // Handler to inspect individual doctor via instant in-memory dossier modal (Zero-Network)
  const handleOpenDossier = useCallback((doc) => {
    setActiveDossierDoctor(doc);
  }, []);

  // Filtered doctors based on search
  const filteredDoctors = useMemo(() => {
    if (!searchQuery.trim())
      return doctorsList;
    const q = searchQuery.toLowerCase().trim();
    return doctorsList.filter((doc) => {
      const inName = doc.name.toLowerCase().includes(q);
      const inTitle = doc.title?.toLowerCase().includes(q);
      const inSpeciality = doc.speciality?.toLowerCase().includes(q);
      const inTreatments = doc.keyTreatments?.some((t) => t.toLowerCase().includes(q));
      const inQualifications = doc.qualifications?.some((qual) => qual.toLowerCase().includes(q));
      return inName || inTitle || inSpeciality || inTreatments || inQualifications;
    });
  }, [searchQuery, doctorsList]);

  // Current active doctor in spotlight
  const activeDoctor = useMemo(() => {
    const found = filteredDoctors.find((d) => d.id === selectedDoctorId);
    if (found)
      return found;
    return filteredDoctors[0] || doctorsList[0] || DOCTORS_DATA[0];
  }, [filteredDoctors, selectedDoctorId, doctorsList]);
  const activeIndex = filteredDoctors.findIndex((d) => d.id === activeDoctor.id);
  const currentTheme = DEPT_THEMES[activeDoctor.specialityId] || DEFAULT_THEME;
  const currentStats = DOCTOR_CLINICAL_STATS[activeDoctor.id] || {
    stat1: `${activeDoctor.experience * 250}+`,
    label1: 'Consultations',
    stat2: '99%',
    label2: 'Satisfaction',
    stat3: `${activeDoctor.experience}+ Yrs`,
    label3: 'Experience',
  };
  // Next & Previous Doctor Navigation
  const handleNextDoctor = useCallback(() => {
    if (filteredDoctors.length <= 1)
      return;
    const nextIdx = (activeIndex + 1) % filteredDoctors.length;
    setSelectedDoctorId(filteredDoctors[nextIdx].id);
  }, [activeIndex, filteredDoctors]);
  const handlePrevDoctor = useCallback(() => {
    if (filteredDoctors.length <= 1)
      return;
    const prevIdx = (activeIndex - 1 + filteredDoctors.length) % filteredDoctors.length;
    setSelectedDoctorId(filteredDoctors[prevIdx].id);
  }, [activeIndex, filteredDoctors]);
  // Close modal on escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setActiveDossierDoctor(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
  return (<section id="doctors" className="scroll-mt-20 py-8 sm:py-10 bg-gradient-to-b from-[#FAFBF8] via-[#F4F9F6] to-[#FAFBF8] text-slate-900 relative z-10 border-t border-teal-500/20 overflow-hidden">
    <div id="specialists" className="scroll-mt-20 absolute -top-20" />
    {/* Background Kinetic Scrolling Banner */}
    <ScrollBackgroundText text="DISTINGUISHED MINDS • CLINICAL LEADERSHIP • SURGICAL PRECISION" direction="left" topOffset="top-3" />

    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">

      {/* ==================================================================== */}
      {/* COMPACT SECTION HEADER & LIVE SEARCH */}
      {/* ==================================================================== */}
      <ScrollSlideIn from="left" className="mb-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-[10px] font-mono tracking-widest text-teal-800 font-bold uppercase mb-1.5 px-3 py-0.5 bg-teal-100/90 rounded-full border border-teal-300 shadow-2xs">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600" />
              </span>
              <span>03 / MEDICAL FACULTY SPOTLIGHT</span>
            </div>

            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-slate-900 uppercase font-sans leading-tight">
              THE PEOPLE BEHIND{' '}
              <span className="bg-gradient-to-r from-teal-600 to-emerald-600 bg-clip-text text-transparent">
                THE MEDICINE.
              </span>
            </h2>

            <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl font-normal leading-relaxed">
              Meet Lunar’s distinguished department chairs and internationally trained surgeons dedicated to pioneering clinical breakthroughs.
            </p>
          </div>

          {/* Live Search Bar */}
          <div className="relative min-w-[220px] sm:min-w-[260px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search consultant, procedure..." className="w-full pl-9 pr-8 py-2 bg-white/95 border border-slate-200/90 rounded-full text-xs font-sans text-slate-800 placeholder-slate-400 focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 shadow-2xs transition-all" />
            {searchQuery && (<button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>)}
          </div>
        </div>
      </ScrollSlideIn>

      {/* Empty State */}
      {filteredDoctors.length === 0 ? (<div className="bg-white/85 border border-slate-200 rounded-3xl p-8 text-center my-6 shadow-xs max-w-md mx-auto">
        <Stethoscope className="w-10 h-10 text-slate-300 mx-auto mb-2" />
        <h3 className="text-base font-bold text-slate-900 mb-1">No Faculty Specialists Found</h3>
        <p className="text-xs text-slate-500 mb-3">
          We couldn't find any doctor matching your search query.
        </p>
        <button onClick={() => setSearchQuery('')} className="px-4 py-1.5 bg-teal-600 text-white text-xs font-mono font-bold rounded-full hover:bg-teal-700 transition-colors cursor-pointer">
          Reset Search
        </button>
      </div>) : (
        /* ==================================================================== */
        /* THEATRE STAGE: MASTER SPOTLIGHT CARD (LEFT) + LIVING ROSTER (RIGHT) */
        /* ==================================================================== */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-stretch">
          {/* LEFT / CENTER: MASTER SPOTLIGHT CARD (8 COLUMNS) */}
          <div className="lg:col-span-8 flex flex-col">
            <AnimatePresence mode="wait">
              <motion.div key={activeDoctor.id} initial={{ opacity: 0, y: 12, scale: 0.985 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -12, scale: 0.985 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className={`w-full h-full bg-gradient-to-br ${currentTheme.lightBg} border border-slate-200/90 rounded-2xl sm:rounded-3xl p-4 sm:p-5 lg:p-6 shadow-lg relative overflow-hidden group flex flex-col justify-between`} style={{
                boxShadow: `0 20px 40px -15px ${currentTheme.glow}, 0 2px 6px rgba(0,0,0,0.03)`,
              }}>
                {/* Glowing Ambient Radial Flare */}
                <div className="absolute -top-20 -right-20 w-60 h-60 rounded-full blur-3xl pointer-events-none opacity-35 transition-all duration-700" style={{ backgroundColor: currentTheme.accentColor }} />

                {/* Top Color Accent Bar */}
                <div className={`absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r ${currentTheme.primary}`} />

                {/* Master Card Content Grid */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 lg:gap-5 items-center relative z-10">

                  {/* LEFT: Compact Portrait with Holographic Scan Line & Waveform */}
                  <div className="md:col-span-5 flex flex-col items-center">
                    <div className="relative w-full h-64 sm:h-72 md:h-80 rounded-xl sm:rounded-2xl overflow-hidden shadow-sm border border-slate-200/80 bg-slate-100 group">
                      <img
                        src={activeDoctor.image || '/assets/doctor-profile.png'}
                        alt={activeDoctor.name}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = '/assets/doctor-profile.png';
                        }}
                        className="w-full h-full object-cover object-top group-hover:scale-104 transition-transform duration-700 ease-out"
                      />
                      {/* Film Scrim Gradient */}
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/15 to-transparent" />

                      {/* Animated Holographic Scan Line */}
                      <motion.div animate={{ y: ['-100%', '350%'] }} transition={{ repeat: Infinity, duration: 3.5, ease: 'linear' }} className="absolute top-0 left-0 right-0 h-10 bg-gradient-to-b from-teal-400/0 via-teal-400/25 to-teal-400/0 pointer-events-none" />

                      {/* Top-Left: Speciality Tag */}
                      <div className="absolute top-2.5 left-2.5 bg-slate-950/75 backdrop-blur-md text-white px-2.5 py-0.5 text-[9px] font-mono font-bold uppercase rounded-full border border-white/20 shadow-2xs flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: currentTheme.accentColor }} />
                        <span>{activeDoctor.speciality.split('&')[0].trim()}</span>
                      </div>

                      {/* Top-Right: Rating Pill */}
                      <div className="absolute top-2.5 right-2.5 flex items-center gap-1 bg-black/70 backdrop-blur-md px-2 py-0.5 rounded-full text-[9px] font-mono text-amber-300 font-bold border border-white/10 shadow-2xs">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        <span>{activeDoctor.rating}</span>
                      </div>

                      {/* Animated Vascular ECG Waveform Overlay */}
                      <div className="absolute bottom-9 left-2.5 right-2.5 flex items-center justify-between text-[9px] font-mono text-emerald-400 bg-black/65 backdrop-blur-md px-2.5 py-1 rounded-lg border border-emerald-500/20">
                        <div className="flex items-center gap-1">
                          <HeartPulse className="w-3 h-3 text-rose-500 animate-pulse" />
                          <span className="text-white font-bold tracking-tight">RHYTHM SYNC</span>
                        </div>
                        {/* Animated ECG SVG path */}
                        <svg className="w-20 h-3 text-emerald-400" viewBox="0 0 80 14" fill="none">
                          <motion.path d="M0 7 h15 l3 -5 l4 12 l4 -9 l3 6 l4 -4 h47" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0.2, opacity: 0.6 }} animate={{ pathLength: [0.2, 1, 0.2], opacity: [0.6, 1, 0.6] }} transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }} />
                        </svg>
                      </div>

                      {/* Bottom Bar: Live Availability */}
                      <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between">
                        {Array.isArray(activeDoctor?.availableDays) && activeDoctor.availableDays.includes(todayAbbr) ? (<div className="flex items-center gap-1 px-2 py-0.5 bg-emerald-500/95 backdrop-blur-md text-white text-[9px] font-mono font-bold rounded-full shadow-2xs">
                          <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                          <span>ACTIVE TODAY</span>
                        </div>) : (<div className="flex items-center gap-1 px-2 py-0.5 bg-black/70 backdrop-blur-md text-slate-200 text-[9px] font-mono rounded-full">
                          <Clock className="w-2.5 h-2.5 text-slate-300" />
                          <span>NEXT: {activeDoctor?.availableDays?.[0] || 'Mon'}</span>
                        </div>)}

                        <div className="text-[9px] font-mono font-bold bg-white/95 backdrop-blur-md text-slate-900 px-2 py-0.5 rounded-full border border-slate-200 shadow-2xs">
                          {activeDoctor?.experience || 8}+ YRS EXP
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* RIGHT: Compact Clinical Dossier Content */}
                  <div className="md:col-span-7 space-y-2.5">
                    {/* Top Badges */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className={`text-[9px] font-mono font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider border ${currentTheme.badgeBg}`}>
                        {activeDoctor.title.split('&')[0].trim()}
                      </span>

                      {activeDoctor.isChiefConsultant && (<span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-amber-50 text-amber-900 border border-amber-300/80 rounded-full text-[9px] font-mono font-bold shadow-2xs">
                        <Award className="w-2.5 h-2.5 text-amber-600" />
                        <span>CHIEF FACULTY</span>
                      </span>)}
                    </div>

                    {/* Doctor Name & Speciality */}
                    <div>
                      <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight font-sans leading-tight">
                        {activeDoctor.name}
                      </h3>
                      <p className="text-xs text-teal-800 font-mono font-bold">
                        {activeDoctor.speciality}
                      </p>
                    </div>

                    {/* Qualifications */}
                    <p className="text-[10px] font-mono text-slate-500 line-clamp-1">
                      {activeDoctor.qualifications.join(' • ')}
                    </p>

                    {/* Compact Telemetry Strip */}
                    <div className="grid grid-cols-3 gap-1.5 py-0.5">
                      <div className="p-2 rounded-xl bg-white/95 border border-slate-200/90 shadow-2xs text-center">
                        <div className={`text-sm sm:text-base font-black font-mono tracking-tight bg-gradient-to-r ${currentTheme.primary} bg-clip-text text-transparent`}>
                          {currentStats.stat1}
                        </div>
                        <div className="text-[9px] font-mono text-slate-500 uppercase tracking-tight">
                          {currentStats.label1}
                        </div>
                      </div>

                      <div className="p-2 rounded-xl bg-white/95 border border-slate-200/90 shadow-2xs text-center">
                        <div className={`text-sm sm:text-base font-black font-mono tracking-tight bg-gradient-to-r ${currentTheme.primary} bg-clip-text text-transparent`}>
                          {currentStats.stat2}
                        </div>
                        <div className="text-[9px] font-mono text-slate-500 uppercase tracking-tight">
                          {currentStats.label2}
                        </div>
                      </div>

                      <div className="p-2 rounded-xl bg-white/95 border border-slate-200/90 shadow-2xs text-center">
                        <div className="text-sm sm:text-base font-black font-mono tracking-tight text-slate-900">
                          {currentStats.stat3}
                        </div>
                        <div className="text-[9px] font-mono text-slate-500 uppercase tracking-tight">
                          {currentStats.label3}
                        </div>
                      </div>
                    </div>

                    {/* Quote */}
                    <blockquote className="text-xs text-slate-700 italic border-l-2 border-teal-500 pl-2.5 py-0.5 bg-white/80 rounded-r-lg font-body-editorial line-clamp-2 shadow-2xs">
                      "{activeDoctor.quote}"
                    </blockquote>

                    {/* Focus Tags */}
                    {activeDoctor.keyTreatments && (<div className="flex flex-wrap gap-1 items-center">
                      <span className="text-[9px] font-mono text-slate-400 font-bold mr-0.5">FOCUS:</span>
                      {activeDoctor.keyTreatments.slice(0, 3).map((tr, tIdx) => (<span key={tIdx} className="text-[9px] font-mono bg-slate-100/90 text-slate-800 px-2 py-0.5 rounded border border-slate-200/80 font-medium">
                        {tr}
                      </span>))}
                    </div>)}

                    {/* Clinic Days & Action Buttons */}
                    <div className="pt-2 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="text-[10px] font-mono text-slate-500">
                        <span>Clinic Days: </span>
                        <span className="font-bold text-slate-800">
                          {(activeDoctor?.availableDays || []).map((day, i) => (<span key={day} className={day === todayAbbr ? 'text-emerald-700 underline font-black' : ''}>
                            {day}{i < (activeDoctor?.availableDays?.length || 0) - 1 ? ' • ' : ''}
                          </span>))}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button onClick={() => openAppointmentModal({
                          doctorId: activeDoctor.id,
                          specialityId: activeDoctor.specialityId,
                        })} className={`px-3.5 py-2 bg-gradient-to-r ${currentTheme.primary} text-white text-xs font-mono font-bold uppercase tracking-wider rounded-xl shadow-xs hover:opacity-95 active:scale-98 transition-all cursor-pointer flex items-center gap-1.5`}>
                          <Calendar className="w-3 h-3 text-white" />
                          <span>Book Visit</span>
                          <ChevronRight className="w-3 h-3 text-white/80" />
                        </button>

                        <button onClick={() => handleOpenDossier(activeDoctor)} className="px-3 py-2 bg-white/95 hover:bg-slate-100 text-slate-700 border border-slate-200 font-mono font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer">
                          Full Bio
                        </button>
                      </div>
                    </div>

                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* RIGHT: INTERACTIVE LIVING ROSTER (4 COLUMNS - MATCHED HEIGHT) */}
          <div className="lg:col-span-4 bg-white/90 border border-slate-200/90 rounded-2xl sm:rounded-3xl p-3.5 sm:p-4 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
                  <span className="text-[11px] font-mono font-bold text-slate-900 uppercase tracking-wider">
                    FACULTY ROSTER ({filteredDoctors.length})
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button onClick={handlePrevDoctor} className="p-1 rounded-full bg-slate-100 hover:bg-teal-50 text-slate-600 hover:text-teal-700 transition-colors cursor-pointer" aria-label="Previous consultant">
                    <ArrowLeft className="w-3 h-3" />
                  </button>
                  <button onClick={handleNextDoctor} className="p-1 rounded-full bg-slate-100 hover:bg-teal-50 text-slate-600 hover:text-teal-700 transition-colors cursor-pointer" aria-label="Next consultant">
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Compact Roster Stack */}
              <div className="space-y-1.5 max-h-[310px] sm:max-h-[330px] overflow-y-auto pr-1 scrollbar-thin">
                {filteredDoctors.map((doc, idx) => {
                  const isActive = doc.id === activeDoctor.id;
                  const theme = DEPT_THEMES[doc.specialityId] || DEFAULT_THEME;
                  return (<motion.div key={doc.id} onClick={() => setSelectedDoctorId(doc.id)} whileHover={{ x: 3 }} transition={{ duration: 0.15 }} className={`p-2 rounded-xl transition-all duration-200 cursor-pointer flex items-center justify-between gap-2.5 border ${isActive
                    ? `bg-white border-2 ${theme.border} shadow-sm`
                    : 'bg-white/60 hover:bg-white border-slate-200/70 hover:border-slate-300'}`}>
                    <div className="flex items-center gap-2.5 overflow-hidden">
                      {/* Avatar with Status Ring */}
                      <div className={`relative w-8 h-8 rounded-full overflow-hidden flex-shrink-0 border ${isActive ? 'border-teal-600 shadow-2xs' : 'border-slate-200'}`}>
                        <img
                          src={doc.image || '/assets/doctor-profile.png'}
                          alt={doc.name}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = '/assets/doctor-profile.png';
                          }}
                          className="w-full h-full object-cover object-top"
                        />
                        {isActive && (<span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-emerald-500 border border-white" />)}
                      </div>

                      {/* Info */}
                      <div className="overflow-hidden">
                        <h4 className={`text-xs font-bold font-sans truncate leading-tight ${isActive ? 'text-slate-900' : 'text-slate-700'}`}>
                          {doc.name}
                        </h4>
                        <p className="text-[9px] font-mono text-slate-400 truncate mt-0.5">
                          {doc.speciality.split('&')[0].trim()}
                        </p>
                      </div>
                    </div>

                    {/* Right Pill */}
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      {isActive ? (<span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-teal-600 animate-pulse" />
                        <span>ACTIVE</span>
                      </span>) : (<span className="text-[9px] font-mono text-slate-400">
                        0{idx + 1}
                      </span>)}
                    </div>
                  </motion.div>);
                })}
              </div>
            </div>

            {/* Roster Footer Status */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-mono text-slate-500 mt-2">
              <span>Click to inspect consultant</span>
              <span className="text-teal-700 font-bold">0{activeIndex + 1} / 0{filteredDoctors.length}</span>
            </div>
          </div>
        </div>)}

      {/* Global Faculty Consultation Promise Banner */}
      <div className="mt-8 p-4 sm:p-5 rounded-2xl bg-white/90 border border-slate-200/90 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700 flex-shrink-0 shadow-2xs">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-slate-900">
              Direct Specialist Access & Second Opinions
            </h4>
            <p className="text-[11px] text-slate-500 font-mono">
              Multidisciplinary tumour boards & surgical review panels convene within 24 hours.
            </p>
          </div>
        </div>

        <button onClick={() => openAppointmentModal()} className="px-4 py-2 bg-slate-900 hover:bg-teal-800 text-white font-mono font-bold text-[11px] uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-2xs flex items-center gap-1.5 flex-shrink-0">
          <span>Instant Appointment Desk</span>
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>

    </div>

    {/* ==================================================================== */}
    {/* DETAILED CLINICAL DOSSIER MODAL */}
    {/* ==================================================================== */}
    <AnimatePresence>
      {activeDossierDoctor && (<div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
        {/* Backdrop */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setActiveDossierDoctor(null)} className="fixed inset-0 bg-slate-950/75 backdrop-blur-md cursor-pointer" />

        {/* Modal Card */}
        <motion.div initial={{ opacity: 0, scale: 0.95, y: 15 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 15 }} transition={{ type: 'spring', damping: 28, stiffness: 350 }} className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden z-10 max-h-[88vh] flex flex-col">
          {/* Top Gradient Banner */}
          <div className={`h-2.5 bg-gradient-to-r ${(DEPT_THEMES[activeDossierDoctor.specialityId] || DEFAULT_THEME).primary}`} />

          {/* Close Button */}
          <button onClick={() => setActiveDossierDoctor(null)} className="absolute top-4 right-4 p-1.5 rounded-full bg-white/90 hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition-colors z-20 border border-slate-200 shadow-2xs cursor-pointer" aria-label="Close dossier">
            <X className="w-4 h-4" />
          </button>

          <div className="p-5 sm:p-7 overflow-y-auto space-y-4">
            {/* Header row: Portrait + Overview */}
            <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
              <div className="relative w-24 h-32 rounded-xl overflow-hidden shadow-md border border-slate-200 flex-shrink-0">
                <img
                  src={activeDossierDoctor.image || '/assets/doctor-profile.png'}
                  alt={activeDossierDoctor.name}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = '/assets/doctor-profile.png';
                  }}
                  className="w-full h-full object-cover object-top"
                />
                <div className="absolute bottom-1.5 left-1.5 flex items-center gap-1 bg-black/70 backdrop-blur-md px-1.5 py-0.5 rounded text-[9px] font-mono text-amber-300 font-bold">
                  <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                  <span>{activeDossierDoctor.rating}</span>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[9px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                    {activeDossierDoctor.speciality}
                  </span>
                  {activeDossierDoctor.isChiefConsultant && (<span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-50 text-amber-800 border border-amber-200 rounded-full text-[9px] font-mono font-bold">
                    <Award className="w-2.5 h-2.5 text-amber-600" />
                    <span>CHIEF FACULTY</span>
                  </span>)}
                </div>

                <h3 className="text-xl font-black text-slate-900 tracking-tight font-sans">
                  {activeDossierDoctor.name}
                </h3>

                <p className="text-xs text-slate-600 font-mono font-semibold">
                  {activeDossierDoctor.title}
                </p>

                <div className="pt-0.5 flex items-center gap-3 text-xs font-mono text-slate-500">
                  <div>
                    Leadership: <strong className="text-slate-900">{activeDossierDoctor.experience}+ Years</strong>
                  </div>
                  <span className="w-1 h-1 rounded-full bg-slate-300" />
                  <div className="flex items-center gap-1 text-emerald-700 font-bold">
                    <Activity className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Board Certified</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Biography */}
            <div className="space-y-1">
              <h4 className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold">
                Clinical Background & Leadership
              </h4>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed font-sans">
                {activeDossierDoctor.bio}
              </p>
            </div>

            {/* Philosophy Quote */}
            <blockquote className="p-3 rounded-xl bg-teal-50/60 border-l-4 border-teal-600 text-xs sm:text-sm text-slate-800 italic font-body-editorial">
              "{activeDossierDoctor.quote}"
            </blockquote>

            {/* Credentials & Qualifications */}
            <div className="space-y-1">
              <h4 className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold">
                Fellowships & Qualifications
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {activeDossierDoctor.qualifications.map((qual, qIdx) => (<span key={qIdx} className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono text-slate-800">
                  <CheckCircle2 className="w-3 h-3 text-teal-600" />
                  <span>{qual}</span>
                </span>))}
              </div>
            </div>

            {/* Key Clinical Procedures */}
            {activeDossierDoctor.keyTreatments && activeDossierDoctor.keyTreatments.length > 0 && (<div className="space-y-1">
              <h4 className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold">
                Specialized Procedures & Interventions
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {activeDossierDoctor.keyTreatments.map((tr, trIdx) => (<div key={trIdx} className="p-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs font-sans text-slate-800 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                  <span>{tr}</span>
                </div>))}
              </div>
            </div>)}

            {/* Schedule & Consultation Days */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs font-mono">
              <div>
                <span className="text-slate-500">Weekly Clinic Schedule: </span>
                <span className="font-bold text-slate-900">
                  {(activeDossierDoctor?.availableDays || []).map((d, dIdx) => (<span key={d} className={d === todayAbbr ? 'text-emerald-700 underline font-black' : ''}>
                    {d}
                    {dIdx < (activeDossierDoctor?.availableDays?.length || 0) - 1 ? ' • ' : ''}
                  </span>))}
                </span>
              </div>

              <div className="flex items-center gap-1 text-slate-600">
                <Globe className="w-3 h-3 text-slate-400" />
                <span>Languages: {activeDossierDoctor.languages.join(', ')}</span>
              </div>
            </div>

            {/* Modal CTA */}
            <div className="pt-2 flex gap-2">
              <button onClick={() => {
                const docToBook = activeDossierDoctor;
                setActiveDossierDoctor(null);
                openAppointmentModal({
                  doctorId: docToBook.id,
                  specialityId: docToBook.specialityId,
                });
              }} className="flex-1 py-2.5 px-4 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-mono font-bold text-xs uppercase tracking-wider rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-white" />
                <span>Book Consultation with {activeDossierDoctor.name}</span>
              </button>
            </div>
          </div>
        </motion.div>
      </div>)}
    </AnimatePresence>
  </section>);
};
export default DoctorsPreviewSection;
