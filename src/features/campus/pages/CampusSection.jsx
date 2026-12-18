import React, { useState } from 'react';
import { HOSPITAL_INFO } from '../../../constants/hospital';
import { Campus3DMap } from '../../../components/visual/Campus3DMap';
import { ScrollBackgroundText } from '../../../components/motion/ScrollBackgroundText';
import { ScrollSlideIn } from '../../../components/motion/ScrollSlideIn';
import { MapPin, Car, Navigation, Building2, Layers, Eye, Box, } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
const CAMPUS_BUILDINGS = [
  {
    id: 'clinical-tower',
    name: '01 CLINICAL TOWER',
    code: 'BUILDING 01',
    building: 'Central Inpatient Tower • Floors 1-10',
    floor: 'Ground & Upper 10 Floors',
    description: 'Central glass-atrium inpatient tower housing 240 private recovery suites, presidential healing residences, and chief consultant evaluation clinics.',
    keyUnits: ['Central Atrium & Concierge', 'Executive Inpatient Suites', 'Comprehensive Speciality Outpatient'],
    floorBreakdown: [
      { level: 'Floors 7-10', label: 'Executive Inpatient Suites & Healing Gardens' },
      { level: 'Floors 4-6', label: 'Acute Care & Step-Down Monitoring Units' },
      { level: 'Floors 1-3', label: 'Chief Consultant Clinics & Central Atrium' },
    ],
    image: 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=80',
    badge: 'CENTRAL CAMPUS ICON',
    stats: [
      { label: 'Total Beds', value: '240 Suites' },
      { label: 'Air Filtration', value: 'HEPA Class 100' },
      { label: 'Rooftop Access', value: 'Helipad Clearance' },
    ],
  },
  {
    id: 'diagnostics-hub',
    name: '02 DIAGNOSTICS & IMAGING HUB',
    code: 'BUILDING 02',
    building: 'Wing C • Ground & Sub-Level Diagnostics',
    floor: 'Ground & Acoustic Sub-Level',
    description: 'High-throughput diagnostic facility equipped with 3.0T Spectral MRI, 256-slice dual-source CT, and automated micro-pathology robotics.',
    keyUnits: ['3.0T MRI Scan Suite', 'PET-CT Molecular Imaging', 'Automated Genomic Pathology'],
    floorBreakdown: [
      { level: 'Level 1', label: 'Blood Collection & Ultra-Fast Report Hub' },
      { level: 'Ground Level', label: 'PET-CT & 256-Slice Cardiovascular CT' },
      { level: 'Basement B1', label: '3.0T Shielded MRI Suite & Molecular Lab' },
    ],
    image: 'https://images.unsplash.com/photo-1516549655169-df83a0774514?auto=format&fit=crop&w=1200&q=80',
    badge: 'ADVANCED IMAGING',
    stats: [
      { label: 'MRI Field', value: '3.0 Tesla' },
      { label: 'Scan Cycle', value: '< 15 Mins' },
      { label: 'AI Triaging', value: 'Instant Flag' },
    ],
  },
  {
    id: 'heart-institute',
    name: '03 HEART INSTITUTE',
    code: 'BUILDING 03',
    building: 'Tower D • Dedicated Cardiac Wing',
    floor: 'Floors 1 to 3 Direct Access',
    description: 'Purpose-engineered cardiac center featuring twin hybrid catheterization suites, electro-physiology mapping labs, and 40-bed dedicated coronary ICU.',
    keyUnits: ['Twin Hybrid Cath Labs', 'Coronary ICU (CCU)', '3D Echocardiography Bay'],
    floorBreakdown: [
      { level: 'Floor 3', label: 'Coronary Intensive Care Unit (CCU)' },
      { level: 'Floor 2', label: 'Twin Hybrid Cath Labs & Electrophysiology' },
      { level: 'Floor 1', label: 'Non-Invasive Cardiac Diagnostics & TMT' },
    ],
    image: 'https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=1200&q=80',
    badge: 'HYBRID CATH LABS',
    stats: [
      { label: 'Cath Suites', value: '2 Hybrid' },
      { label: 'Door-to-Balloon', value: '< 45 Mins' },
      { label: 'CCU Capacity', value: '40 Private Beds' },
    ],
  },
  {
    id: 'neuroscience-center',
    name: '04 NEUROSCIENCE & BRAIN WING',
    code: 'BUILDING 04',
    building: 'Tower E • Comprehensive Neurosciences',
    floor: 'Floors 2 to 4',
    description: 'State-of-the-art neuro-surgical center with 3D intraoperative navigation, high-speed neuro-vascular biplane suites, and video EEG monitoring.',
    keyUnits: ['Intraoperative Neuro MRI', 'Neurovascular Biplane Suite', 'Stroke Resuscitation Unit'],
    floorBreakdown: [
      { level: 'Floor 4', label: 'Neuro ICU & Long-Term Video EEG Suites' },
      { level: 'Floor 3', label: 'Robotic Spine & Micro-Neurosurgery ORs' },
      { level: 'Floor 2', label: 'Stroke Resuscitation & Outpatient Neuro Clinics' },
    ],
    image: 'https://images.unsplash.com/photo-1551076805-e1869033e561?auto=format&fit=crop&w=1200&q=80',
    badge: '3D INTRAOP NEURO',
    stats: [
      { label: 'Intraop MRI', value: '3.0T High-Field' },
      { label: 'Stroke Response', value: 'Code-Stroke Fast' },
      { label: 'Neuro ORs', value: '4 Sterile Suites' },
    ],
  },
  {
    id: 'childrens-centre',
    name: "05 WOMEN'S & CHILDREN'S CENTRE",
    code: 'BUILDING 05',
    building: 'Building F • Family Healing Sanctuary',
    floor: 'Ground & 1st Floor Direct Access',
    description: 'Acoustic-calmed birthing suites, Level-IV neonatal intensive care unit (NICU), and pediatric play therapy gardens designed for comfort and peace.',
    keyUnits: ['Level IV NICU', 'Private LDR Birthing Suites', 'Pediatric Therapy Courtyard'],
    floorBreakdown: [
      { level: 'Floor 2', label: 'Level IV NICU & Pediatric ICU' },
      { level: 'Floor 1', label: 'Private LDR Luxury Birthing Suites' },
      { level: 'Ground Level', label: 'Well-Baby Clinic & Play Courtyard' },
    ],
    image: 'https://images.unsplash.com/photo-1512678080530-7760d81faba6?auto=format&fit=crop&w=1200&q=80',
    badge: 'LEVEL-IV NICU',
    stats: [
      { label: 'LDR Suites', value: '16 Private' },
      { label: 'NICU Pods', value: '24 Sterile Beds' },
      { label: 'Acoustic Index', value: 'Sound Insulated' },
    ],
  },
  {
    id: 'emergency-trauma',
    name: '06 EMERGENCY & TRAUMA COMPLEX',
    code: 'BUILDING 06',
    building: 'Building A • 24/7 Red-Zone Access',
    floor: 'Ground Level Ramp & Rooftop Helipad',
    description: 'Level-1 trauma center with direct underground ambulance expressway, high-speed triage resuscitation bays, and rooftop air-ambulance helipad.',
    keyUnits: ['Level-1 Resuscitation Bays', 'Dedicated Trauma CT Bay', 'Air Ambulance Helipad'],
    floorBreakdown: [
      { level: 'Rooftop', label: 'Medical Evacuation Helipad (Air Ambulance)' },
      { level: 'Ground Level', label: 'Level-1 Trauma Bays & Emergency Triage' },
      { level: 'Underground', label: 'Direct Ambulance Bay & Rapid Dispatch Hub' },
    ],
    image: 'https://images.unsplash.com/photo-1587351021759-3e566b6af7cc?auto=format&fit=crop&w=1200&q=80',
    badge: '24/7 LEVEL-1 TRAUMA',
    stats: [
      { label: 'Triage Time', value: '0.00s Latency' },
      { label: 'Ambulances', value: '8 Telemetry GPS' },
      { label: 'Air Helipad', value: 'ICAO Certified' },
    ],
  },
];
export const CampusSection = () => {
  const [selectedBuilding, setSelectedBuilding] = useState(CAMPUS_BUILDINGS[0]);
  const [viewMode, setViewMode] = useState('photo');
  return (<section id="campus" className="scroll-mt-20 py-10 sm:py-12 bg-gradient-to-b from-[#FAFBF8] via-[#F2F7F4] to-[#FAFBF8] text-slate-900 relative z-10 border-t border-teal-500/20 overflow-hidden">
    <ScrollBackgroundText text="LUNAR MEDICAL BOULEVARD • FINANCIAL DISTRICT CAMPUS" direction="left" topOffset="top-3" />

    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">

      {/* Section Header */}
      <ScrollSlideIn from="left" className="mb-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-mono tracking-widest text-teal-800 font-bold uppercase mb-2 px-3 py-1 bg-teal-100/90 rounded-full border border-teal-300">
              <Building2 className="w-3.5 h-3.5 text-teal-700" />
              <span>06 / CAMPUS BLUEPRINT & WAYFINDING</span>
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 uppercase font-sans leading-tight">
              EXPLORE THE{' '}
              <span className="bg-gradient-to-r from-teal-600 to-emerald-600 bg-clip-text text-transparent">
                CAMPUS.
              </span>
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-1 max-w-xl">
              Interactive architectural digital twin and floor-by-floor blueprint of Lunar Hospitals, Financial District, Hyderabad.
            </p>
          </div>

          {/* View Mode Switcher */}
          <div className="flex items-center gap-1.5 p-1 bg-white/95 rounded-full border border-slate-200/90 shadow-xs">
            <button onClick={() => setViewMode('3d')} className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-mono font-bold transition-all cursor-pointer ${viewMode === '3d'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'}`}>
              <Box className="w-3.5 h-3.5" />
              <span>3D DIGITAL TWIN</span>
            </button>
            <button onClick={() => setViewMode('photo')} className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-mono font-bold transition-all cursor-pointer ${viewMode === 'photo'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'}`}>
              <Eye className="w-3.5 h-3.5" />
              <span>PHOTO VIEW</span>
            </button>
          </div>
        </div>

        {/* Interactive Building Quick-Tabs */}
        <div className="mt-6 flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold mr-1 flex-shrink-0">
            BUILDINGS:
          </span>
          {CAMPUS_BUILDINGS.map((b) => {
            const isSelected = selectedBuilding.id === b.id;
            return (<button key={b.id} onClick={() => setSelectedBuilding(b)} className={`px-3.5 py-1.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer flex items-center gap-1.5 flex-shrink-0 border ${isSelected
              ? 'bg-teal-700 text-white border-teal-700 shadow-sm scale-105'
              : 'bg-white/80 hover:bg-white text-slate-600 border-slate-200 hover:border-slate-300'}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-teal-200 animate-pulse' : 'bg-teal-600'}`} />
              <span>{b.name}</span>
            </button>);
          })}
        </div>
      </ScrollSlideIn>

      {/* 3D Architectural Model & Building Inspector Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">

        {/* Left: 3D WebGL Campus Model OR Photo View Window (7 cols) */}
        <div className="lg:col-span-7 bg-slate-950 text-white rounded-3xl overflow-hidden shadow-2xl border border-slate-800/80 flex flex-col justify-between relative min-h-[460px] sm:min-h-[520px]">

          {/* Top HUD Overlay */}
          <div className="relative z-20 p-4 sm:p-5 flex items-center justify-between border-b border-white/10 backdrop-blur-md bg-slate-950/60">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              <span className="text-[10px] font-mono tracking-widest text-emerald-300 font-bold uppercase">
                {viewMode === '3d' ? '3D ARCHITECTURAL TWIN ACTIVE' : 'ARCHITECTURAL SUITE INSPECTION'}
              </span>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-teal-500/20 border border-teal-500/40 text-teal-300 text-[10px] font-mono font-bold">
              {selectedBuilding.code}
            </span>
          </div>

          {/* Main Stage View */}
          <div className="relative flex-1 flex items-center justify-center overflow-hidden">
            {viewMode === '3d' ? (<Campus3DMap selectedZoneId={selectedBuilding.id} onSelectZone={(id) => {
              const found = CAMPUS_BUILDINGS.find((b) => b.id === id);
              if (found)
                setSelectedBuilding(found);
            }} />) : (<AnimatePresence mode="wait">
              <motion.div key={selectedBuilding.id} initial={{ opacity: 0, scale: 1.05 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.05 }} transition={{ duration: 0.4 }} className="absolute inset-0 w-full h-full">
                <img src={selectedBuilding.image} alt={selectedBuilding.name} className="w-full h-full object-cover object-center" />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />
              </motion.div>
            </AnimatePresence>)}
          </div>

          {/* Bottom HUD Bar */}
          <div className="relative z-20 p-4 sm:p-5 border-t border-white/10 backdrop-blur-md bg-slate-950/70 flex items-center justify-between text-[10px] font-mono text-slate-400">
            <span className="flex items-center gap-1.5 text-slate-300">
              <MapPin className="w-3.5 h-3.5 text-teal-400" />
              <span>FINANCIAL DISTRICT · GACHIBOWLI</span>
            </span>
            <span>
              {viewMode === '3d' ? 'CLICK OR DRAG 3D MODEL TO ROTATE' : 'HIGH-DEFINITION PHOTO VIEW'}
            </span>
          </div>
        </div>

        {/* Right Selected Building Inspector Info (5 cols) */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-4">
          <AnimatePresence mode="wait">
            <motion.div key={selectedBuilding.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.3 }} className="bg-white rounded-3xl p-6 sm:p-7 border border-teal-500/20 shadow-xl shadow-teal-900/5 space-y-5 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-teal-700 uppercase font-bold tracking-wider">
                    {selectedBuilding.code}
                  </span>
                  <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 font-bold uppercase">
                    {selectedBuilding.badge}
                  </span>
                </div>

                <h3 className="text-xl sm:text-2xl font-black text-slate-900 uppercase tracking-tight mt-1 font-sans">
                  {selectedBuilding.name}
                </h3>
                <p className="text-xs font-mono text-slate-500 mt-0.5">{selectedBuilding.building}</p>

                <p className="text-xs sm:text-sm text-slate-600 font-sans mt-3 leading-relaxed">
                  {selectedBuilding.description}
                </p>
              </div>

              {/* Building Key Specs Grid */}
              <div className="grid grid-cols-3 gap-2 py-1">
                {selectedBuilding.stats.map((st, i) => (<div key={i} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  <span className="text-[9px] font-mono text-slate-400 uppercase tracking-wider block truncate">
                    {st.label}
                  </span>
                  <span className="text-xs font-bold font-mono text-slate-900 block mt-0.5 truncate">
                    {st.value}
                  </span>
                </div>))}
              </div>

              {/* Floor Breakdown Blueprint */}
              <div className="p-4 rounded-2xl bg-teal-50/60 border border-teal-100 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-mono text-teal-900 uppercase font-bold">
                  <Layers className="w-3.5 h-3.5 text-teal-700" />
                  <span>Floor-by-Floor Directory</span>
                </div>
                <div className="space-y-1.5">
                  {selectedBuilding.floorBreakdown.map((f, idx) => (<div key={idx} className="flex items-start gap-2 text-xs">
                    <span className="font-mono font-bold text-teal-800 text-[10px] min-w-[70px] bg-white px-1.5 py-0.5 rounded border border-teal-200">
                      {f.level}
                    </span>
                    <span className="text-slate-700 text-[11px] leading-tight font-medium">{f.label}</span>
                  </div>))}
                </div>
              </div>

              {/* Parking & Address Meta */}
              <div className="p-3.5 rounded-2xl border border-slate-200/80 space-y-2 text-xs font-mono text-slate-600 bg-slate-50/50">
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                  <span className="text-[11px]">{HOSPITAL_INFO.location.address}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Car className="w-4 h-4 text-teal-700 shrink-0" />
                  <span className="text-[11px]">500+ Automated Underground Visitor Parking Bays</span>
                </div>
              </div>

              {/* Directions CTA */}
              <a href="#emergency" className="inline-flex items-center justify-center gap-2 w-full py-3.5 bg-slate-900 text-white text-xs font-mono font-bold uppercase tracking-wider hover:bg-teal-700 transition-all duration-300 cursor-pointer shadow-md rounded-xl group active:scale-95">
                <Navigation className="w-4 h-4 transition-transform group-hover:rotate-45 text-teal-400" />
                <span>Get Directions To {selectedBuilding.code}</span>
              </a>
            </motion.div>
          </AnimatePresence>
        </div>

      </div>
    </div>
  </section>);
};
export default CampusSection;
