import React, { useRef, useState, useEffect } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { useUIStore } from '../../../stores/uiStore';
import { HeroHeart3D } from '../../../components/visual/HeroHeart3D';
import { ORBITING_ORGANS } from '../../../components/visual/orbitingOrgansData';
import { ScrollBackgroundText } from '../../../components/motion/ScrollBackgroundText';
import { ArrowRight, Users, Shield, Heart, TrendingUp, UserPlus } from 'lucide-react';
const ORGAN_METRICS = {
  heart: {
    title: 'CARDIAC TELEMETRY',
    subtitle: 'Myocardial Synapse & Vascular Rhythm',
    metrics: [
      { label: 'HEART RATE', value: '72', unit: 'bpm', status: 'Optimal' },
      { label: 'BLOOD PRESSURE', value: '120/80', unit: 'mmHg', status: 'Normotensive' },
      { label: 'EJECTION FRACTION', value: '64', unit: '%', status: 'Strong' },
      { label: 'CARDIAC OUTPUT', value: '5.2', unit: 'L/min', status: 'Ideal' },
    ],
  },
  brain: {
    title: 'NEURAL MONITOR',
    subtitle: 'Cerebral Hemodynamics & Synaptic Sync',
    metrics: [
      { label: 'ALPHA RHYTHM', value: '14.8', unit: 'Hz', status: 'Synchronized' },
      { label: 'NEURAL VELOCITY', value: '118', unit: 'm/s', status: 'Peak' },
      { label: 'CEREBRAL PERFUSION', value: '52', unit: 'mL/100g', status: 'Optimal' },
      { label: 'COGNITIVE INDEX', value: '99.4', unit: '%', status: 'Coherent' },
    ],
  },
  lungs: {
    title: 'PULMONARY BIO-SCAN',
    subtitle: 'Gas Exchange & Alveolar Dynamics',
    metrics: [
      { label: 'OXYGEN SAT (SpO₂)', value: '99', unit: '%', status: 'Optimal' },
      { label: 'RESPIRATORY RATE', value: '15', unit: 'bpm', status: 'Eupneic' },
      { label: 'TIDAL VOLUME', value: '520', unit: 'mL', status: 'Standard' },
      { label: 'PEAK FLOW', value: '580', unit: 'L/min', status: 'Clear' },
    ],
  },
  liver: {
    title: 'HEPATIC FUNCTION',
    subtitle: 'Metabolic Detoxification & Synthesis',
    metrics: [
      { label: 'ALANINE AMINO (ALT)', value: '22', unit: 'U/L', status: 'Healthy' },
      { label: 'ASPARTATE (AST)', value: '24', unit: 'U/L', status: 'Normal' },
      { label: 'SERUM ALBUMIN', value: '4.6', unit: 'g/dL', status: 'Optimal' },
      { label: 'METABOLIC EFFICIENCY', value: '98.5', unit: '%', status: 'Balanced' },
    ],
  },
  kidney: {
    title: 'RENAL FILTRATION',
    subtitle: 'Glomerular Clearance & Fluid Balance',
    metrics: [
      { label: 'eGFR CLEARANCE', value: '>90', unit: 'mL/min', status: 'Stage 1 Peak' },
      { label: 'SERUM CREATININE', value: '0.88', unit: 'mg/dL', status: 'Optimal' },
      { label: 'ELECTROLYTE SYNC', value: '99.8', unit: '%', status: 'Homeostatic' },
      { label: 'HYDRO-HOMEOSTASIS', value: '100', unit: '%', status: 'Stable' },
    ],
  },
  spine: {
    title: 'ORTHOPEDIC & NEURAL AXIS',
    subtitle: 'Spinal Biomechanics & Axonal Conduction',
    metrics: [
      { label: 'AXIAL ALIGNMENT', value: '100', unit: '%', status: 'Neutral' },
      { label: 'NEURAL CONDUCTION', value: '1.8', unit: 'ms', status: 'Instant' },
      { label: 'DISC HYDRATION', value: '96', unit: '%', status: 'Resilient' },
      { label: 'MOTOR RESPONSE', value: 'Intact', unit: '', status: 'Reflexive' },
    ],
  },
};
export const HeroSection = () => {
  const { openAppointmentModal, openPatientRegisterModal, setCursorMode } = useUIStore();
  const [selectedOrganId, setSelectedOrganId] = useState(null);
  const heroRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const textYProgress = useTransform(scrollYProgress, [0, 1], [0, -60]);
  // Live heart rate micro-fluctuation for stats display
  const [bpm, setBpm] = useState(72);
  useEffect(() => {
    const interval = setInterval(() => {
      setBpm(() => 70 + Math.floor(Math.random() * 5));
    }, 2200);
    return () => clearInterval(interval);
  }, []);
  const activeMetrics = selectedOrganId ? ORGAN_METRICS[selectedOrganId] : null;
  const currentOrganDef = selectedOrganId ? ORBITING_ORGANS.find((o) => o.id === selectedOrganId) : null;
  return (<section ref={heroRef} id="hero" onClick={(e) => {
    const target = e.target;
    if (target && !target.closest('button') && !target.closest('a') && !target.closest('[data-interactive="true"]')) {
      setSelectedOrganId(null);
    }
  }} className="relative h-screen min-h-[560px] max-h-[100dvh] w-full flex flex-col justify-between pt-16 sm:pt-20 pb-1 overflow-hidden bg-slate-50 text-slate-900 selection:bg-teal-500 selection:text-white">
    {/* 3D Animated Anatomical Flesh Human Body & Orbiting Organs Canvas */}
    <HeroHeart3D scrollProgress={0} activeOrganId={selectedOrganId} onSelectOrgan={(id) => setSelectedOrganId(id)} />

    {/* Kinetic Background Scrolling Watermark Text */}
    <ScrollBackgroundText text="LUNAR HOSPITALS • MEDICINE REIMAGINED" direction="right" topOffset="top-28" />

    {/* Soft Vignette / Lighting Gradient Overlays */}
    <div className="absolute inset-0 bg-gradient-to-r from-slate-50/95 via-slate-50/50 to-transparent pointer-events-none z-0" />
    <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-slate-50/80 pointer-events-none z-0" />

    {/* FLOATING TELEMETRY & BACKGROUND WATERMARKS (Right & Center Background) */}
    <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      {/* Mobile Top Subtle Telemetry Pill */}
      <div className="lg:hidden absolute top-16 right-4 flex items-center gap-2 text-[9px] font-mono tracking-[0.15em] text-slate-500 uppercase bg-white/70 backdrop-blur-sm px-2.5 py-1 rounded-full border border-slate-200/60">
        <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-pulse" />
        <span>PRECISION • CARE</span>
      </div>

      {/* Top Center Subtle Brand Stamp */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 0.6, y: 0 }} transition={{ duration: 1, delay: 0.2 }} className="absolute top-20 left-[38%] hidden lg:flex items-center gap-2 text-[10px] font-mono tracking-[0.25em] text-slate-400 font-medium uppercase">
        <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
        <span>PRECISION • CARE • INNOVATION</span>
      </motion.div>

      {/* Dynamic Organ Biometric Telemetry Box (Desktop Bottom Right) */}
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, delay: 0.6 }} data-interactive="true" className="absolute bottom-10 right-6 hidden xl:block bg-white/95 backdrop-blur-md border border-slate-200/90 p-3 rounded-2xl shadow-xl text-[10px] font-mono text-slate-700 min-w-[230px] pointer-events-auto">
        {currentOrganDef && activeMetrics ? (<>
          <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-slate-200/80">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: currentOrganDef.accentHex }} />
              <span className="font-bold text-slate-900 tracking-wider text-[10px]">
                {activeMetrics.title}
              </span>
            </div>
            <button onClick={() => setSelectedOrganId(null)} className="text-[8.5px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider text-white hover:opacity-80 transition-opacity cursor-pointer" style={{ backgroundColor: currentOrganDef.accentHex }} title="Click to deselect">
              ✕ {currentOrganDef.department}
            </button>
          </div>

          <div className="space-y-1">
            {activeMetrics.metrics.map((m, idx) => (<div key={idx} className="flex justify-between items-center py-0.5 border-b border-slate-100/80 text-[9.5px]">
              <span className="text-slate-500">{m.label}</span>
              <div className="flex items-center gap-1">
                <span className="font-bold text-slate-900">
                  {m.label.includes('HEART RATE') ? bpm : m.value} {m.unit}
                </span>
                <span className="text-[8.5px] text-emerald-600 bg-emerald-50 px-1 rounded font-semibold">
                  {m.status}
                </span>
              </div>
            </div>))}
          </div>

          <div className="mt-2 pt-1.5 border-t border-slate-100 flex items-center justify-between text-[8.5px] text-slate-400">
            <span>3D ANATOMICAL FEED</span>
            <span className="text-teal-600 font-bold">CLICK TO CLEAR</span>
          </div>
        </>) : (<>
          <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-slate-200/80">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse" />
              <span className="font-bold text-slate-900 tracking-wider text-[10px]">
                ANATOMICAL BIO-SCAN
              </span>
            </div>
            <span className="text-[8.5px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider bg-teal-700 text-white">
              STANDBY
            </span>
          </div>
          <p className="text-[9.5px] text-slate-500 leading-relaxed font-sans py-0.5">
            Click on any anatomical organ to activate real-time telemetry diagnostics.
          </p>
          <div className="mt-1.5 pt-1.5 border-t border-slate-100 flex items-center justify-between text-[8.5px] text-slate-400">
            <span>SYSTEM SCANNER</span>
            <span className="text-teal-600 font-semibold flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
              READY
            </span>
          </div>
        </>)}
      </motion.div>

      {/* Bottom Right Corner Watermark */}
      <div className="absolute bottom-4 right-8 hidden lg:block text-right text-[9px] font-mono tracking-[0.2em] text-slate-400 uppercase font-light">
        A BRIGHTER, HEALTHIER YOU
      </div>
    </div>

    {/* MAIN CONTAINER (Left Editorial Column) */}
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full my-auto py-1 sm:py-2">
      <motion.div style={{ y: textYProgress }} className="max-w-xl lg:max-w-2xl space-y-3 sm:space-y-3.5">
        {/* Eyebrow Label with Dash Accent */}
        <motion.div initial={{ opacity: 0, x: -15 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.8 }} className="flex items-center gap-3">
          <div className="flex flex-col">
            <span className="text-[11px] sm:text-xs font-mono tracking-[0.22em] text-slate-900 font-bold uppercase">
              LUNAR HOSPITALS
            </span>
            <div className="flex items-center gap-2">
              <span className="text-[9.5px] sm:text-[11px] font-mono tracking-[0.18em] text-teal-800 font-semibold uppercase">
                ADVANCED MULTISPECIALITY CARE
              </span>
              <span className="w-6 sm:w-8 h-[1px] bg-slate-400 inline-block" />
            </div>
          </div>
        </motion.div>

        {/* Headline Matching Exact Typography - Calibrated to Single Screen */}
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15 }} className="space-y-0.5">
          <h1 className="font-sans font-extrabold text-3xl sm:text-4xl md:text-5xl lg:text-[48px] xl:text-[54px] tracking-tight leading-[1.03] text-[#0F172A] uppercase">
            MEDICINE,
            <br />
            REIMAGINED
            <br />
            <span className="text-[#0F172A]">AROUND YOU.</span>
          </h1>
        </motion.div>

        {/* Subtitle */}
        <motion.p initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.25 }} className="text-slate-600 text-xs sm:text-[14.5px] font-normal max-w-lg leading-relaxed">
          World-class anatomical expertise. Human-first care.
          <br />
          Explore real-time vital systems and personalized medicine.
        </motion.p>

        {/* Pill Action Buttons */}
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.35 }} className="flex flex-wrap items-center gap-3 pt-1.5">
          <button onClick={() => openAppointmentModal()} onMouseEnter={() => setCursorMode('book')} onMouseLeave={() => setCursorMode('default')} className="px-6 sm:px-7 py-3 sm:py-3.5 bg-[#1B494D] hover:bg-[#13383C] text-white font-mono text-[10.5px] sm:text-[11.5px] font-bold uppercase tracking-[0.15em] transition-all duration-300 cursor-pointer shadow-md flex items-center gap-2.5 rounded-full group active:scale-98">
            <span>BOOK AN APPOINTMENT</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </button>

          {/* <button
              id="hero-register-patient-btn"
              onClick={() => openPatientRegisterModal()}
              onMouseEnter={() => setCursorMode('book')}
              onMouseLeave={() => setCursorMode('default')}
              className="px-6 sm:px-7 py-3 sm:py-3.5 bg-teal-800/90 hover:bg-teal-900 text-white font-mono text-[10.5px] sm:text-[11.5px] font-bold uppercase tracking-[0.15em] transition-all duration-300 cursor-pointer shadow-md flex items-center gap-2.5 rounded-full group active:scale-98 border border-teal-600/30"
            >
              <UserPlus className="w-4 h-4 text-emerald-300 transition-transform group-hover:scale-110" />
              <span>REGISTER PATIENT</span>
            </button> */}


          <a href="#at-a-glance" onMouseEnter={() => setCursorMode('explore')} onMouseLeave={() => setCursorMode('default')} className="px-6 sm:px-7 py-3 sm:py-3.5 bg-white/90 hover:bg-slate-100 border border-slate-300 text-slate-800 font-mono text-[10.5px] sm:text-[11.5px] font-bold uppercase tracking-[0.15em] transition-all duration-300 cursor-pointer flex items-center gap-2.5 rounded-full group shadow-2xs active:scale-98">
            <span>EXPLORE LUNAR</span>
            <ArrowRight className="w-4 h-4 text-slate-600 transition-transform group-hover:translate-x-1" />
          </a>
        </motion.div>

        {/* Mobile/Tablet Live Vitals Diagnostic Telemetry Box (Active when organ selected) */}
        {currentOrganDef && activeMetrics && (<motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} data-interactive="true" className="lg:hidden bg-white/90 backdrop-blur-md border border-slate-200/90 p-2.5 rounded-xl shadow-sm text-[10px] font-mono text-slate-700 max-w-md">
          <div className="flex items-center justify-between pb-1 mb-1 border-b border-slate-100 text-[9px] text-slate-500 uppercase tracking-wider font-semibold">
            <span className="flex items-center gap-1.5 text-teal-800">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500" />
              </span>
              <span>{activeMetrics.title}</span>
            </span>
            <button onClick={() => setSelectedOrganId(null)} className="text-[8.5px] px-1.5 py-0.5 rounded font-bold text-white uppercase cursor-pointer" style={{ backgroundColor: currentOrganDef.accentHex }}>
              ✕ {currentOrganDef.department}
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-center">
            {activeMetrics.metrics.map((m, idx) => (<div key={idx} className="p-1.5 bg-slate-50/90 rounded-lg border border-slate-100">
              <div className="text-[7.5px] text-slate-400 uppercase truncate">{m.label}</div>
              <div className="font-bold text-slate-900 text-[11px] mt-0.5">
                {m.label.includes('HEART RATE') ? bpm : m.value}{' '}
                {m.unit && <span className="text-[7.5px] text-slate-400 font-normal">{m.unit}</span>}
              </div>
            </div>))}
          </div>
        </motion.div>)}

        {/* 4 Feature Badges Row - Screen Fit */}
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.45 }} className="pt-3 sm:pt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5 border-t border-slate-200/70 max-w-xl">
          <div className="flex items-center gap-2 pr-2 sm:border-r border-slate-200">
            <Users className="w-4 h-4 text-slate-700 shrink-0" />
            <span className="text-[10.5px] sm:text-[11px] font-medium text-slate-700 leading-tight">
              Expert<br />Specialists
            </span>
          </div>

          <div className="flex items-center gap-2 pr-2 sm:border-r border-slate-200">
            <Shield className="w-4 h-4 text-slate-700 shrink-0" />
            <span className="text-[10.5px] sm:text-[11px] font-medium text-slate-700 leading-tight">
              Advanced<br />Technology
            </span>
          </div>

          <div className="flex items-center gap-2 pr-2 sm:border-r border-slate-200">
            <Heart className="w-4 h-4 text-slate-700 shrink-0" />
            <span className="text-[10.5px] sm:text-[11px] font-medium text-slate-700 leading-tight">
              Compassionate<br />Patient Care
            </span>
          </div>

          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-slate-700 shrink-0" />
            <span className="text-[10.5px] sm:text-[11px] font-medium text-slate-700 leading-tight">
              Better<br />Tomorrows
            </span>
          </div>
        </motion.div>
      </motion.div>
    </div>

    {/* BOTTOM BLUEPRINT LINE & FOOTER STRIP */}
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full relative z-10 py-1.5 border-t border-slate-200/50 flex items-center justify-between text-[9px] font-mono tracking-[0.2em] text-slate-400 uppercase font-medium">
      <div className="flex items-center gap-2.5">
        <span className="w-5 h-[1px] bg-slate-300" />
        <span>PEOPLE</span>
        <span className="text-slate-300">|</span>
        <span>SCIENCE</span>
        <span className="text-slate-300">|</span>
        <span>A HEALTHIER TOMORROW</span>
      </div>
    </div>
  </section>);
};
