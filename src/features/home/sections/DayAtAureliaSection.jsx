import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ScrollBackgroundText } from '../../../components/motion/ScrollBackgroundText';
import { ScrollSlideIn } from '../../../components/motion/ScrollSlideIn';
import { motion, AnimatePresence } from 'framer-motion';
import { Sunrise, Sun, Sunset, Moon, Clock, ShieldCheck, Cpu, Play, Pause, ChevronRight, Radio, Stethoscope, } from 'lucide-react';
const DAY_TIMELINE = [
    {
        time: '07:00',
        hour: 7,
        period: 'AM',
        title: 'The Hospital Wakes.',
        subtitle: 'ICU Rounds & Handover',
        department: 'Critical Care & Acute Units',
        description: 'Multidisciplinary physician teams complete morning patient bedside rounds across 50 private ICU suites, calibrating biometric telemetry and syncing individualized treatment plans.',
        badge: 'MORNING DAWN',
        icon: Sunrise,
        image: 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=80',
        themeColor: '#0D9488',
        bgGlow: 'rgba(13, 148, 136, 0.15)',
        skyTone: 'from-amber-500/20 via-teal-900/80 to-slate-950',
        metrics: [
            { label: 'ICU Suites Active', value: '50 / 50', detail: '100% Monitored' },
            { label: 'Telemetry Sync', value: '0.04s', detail: 'Real-time AI telemetry' },
            { label: 'Handover Completed', value: '100%', detail: 'Triple-check protocol' },
        ],
        liveStatus: 'ICU SHIFT ROTATION ACTIVE',
    },
    {
        time: '09:30',
        hour: 9.5,
        period: 'AM',
        title: 'Outpatient Care Begins.',
        subtitle: '120+ Specialist Consultations',
        department: 'Comprehensive Outpatient Center',
        description: 'Consultant physicians initiate scheduled evaluations across 38 clinical subspecialities. Zero-wait digital concierge check-in ensures seamless patient flow with acoustic privacy.',
        badge: 'PEAK CLINICAL DAY',
        icon: Sun,
        image: 'https://images.unsplash.com/photo-1629909613654-28e377c37b09?auto=format&fit=crop&w=1200&q=80',
        themeColor: '#0284C7',
        bgGlow: 'rgba(2, 132, 199, 0.15)',
        skyTone: 'from-sky-500/20 via-slate-900/85 to-slate-950',
        metrics: [
            { label: 'Active Specialists', value: '128', detail: 'Across 38 Specialities' },
            { label: 'Average Wait Time', value: '8.4 Min', detail: 'Digital Smart Queue' },
            { label: 'Patient Satisfaction', value: '99.2%', detail: 'Live Check-in Feedback' },
        ],
        liveStatus: 'OUTPATIENT SESSIONS IN PROGRESS',
    },
    {
        time: '12:15',
        hour: 12.25,
        period: 'PM',
        title: 'Diagnostics In Motion.',
        subtitle: '3.0T MRI & Deep Biomarker Array',
        department: 'Advanced Imaging & Pathology',
        description: 'High-field 3.0T MRI, dual-source spectral CT, and robotic micro-pathology process urgent oncology and cardiovascular scans with real-time AI image reconstruction.',
        badge: 'MIDDAY HIGH-PRECISION',
        icon: Cpu,
        image: 'https://images.unsplash.com/photo-1516549655169-df83a0774514?auto=format&fit=crop&w=1200&q=80',
        themeColor: '#6366F1',
        bgGlow: 'rgba(99, 102, 241, 0.15)',
        skyTone: 'from-indigo-500/20 via-slate-900/85 to-slate-950',
        metrics: [
            { label: 'Scan Resolution', value: '0.28 mm', detail: 'Ultra-High-Definition' },
            { label: 'AI Triaging Index', value: '< 90 sec', detail: 'Automated Anomaly Scan' },
            { label: 'Lab Diagnostic Run', value: '450/hr', detail: 'Automated Bio-track' },
        ],
        liveStatus: 'HIGH-FIELD MRI SUITES ENGAGED',
    },
    {
        time: '15:40',
        hour: 15.66,
        period: 'PM',
        title: 'Surgical Precision.',
        subtitle: 'Robotic Operating Theatres',
        department: 'Robotic Surgery & Cath Labs',
        description: 'Ultra-clean HEPA laminar-flow theatres execute computer-assisted robotic coronary revascularizations, micro-neurosurgery, and joint reconstructions with sub-millimeter accuracy.',
        badge: 'AFTERNOON THEATRES',
        icon: Stethoscope,
        image: 'https://images.unsplash.com/photo-1551076805-e1869033e561?auto=format&fit=crop&w=1200&q=80',
        themeColor: '#059669',
        bgGlow: 'rgba(5, 150, 105, 0.15)',
        skyTone: 'from-emerald-500/20 via-teal-950/85 to-slate-950',
        metrics: [
            { label: 'Active OR Suites', value: '12 / 14', detail: 'Laminar Air Class 100' },
            { label: 'Robotic Precision', value: '0.12 mm', detail: 'Sub-millimeter Tremor Filter' },
            { label: 'Infection Rate', value: '0.00%', detail: 'Positive Pressure Air' },
        ],
        liveStatus: 'ROBOTIC THEATRES OPERATING',
    },
    {
        time: '19:20',
        hour: 19.33,
        period: 'PM',
        title: 'Families Reconnect.',
        subtitle: 'Caregiver Update Lounges',
        department: 'Family Care & Recovery Lounges',
        description: 'Attending physicians meet patient families in private acoustic consultation suites, reviewing intraoperative video summaries and providing peaceful healing updates.',
        badge: 'EVENING TWILIGHT',
        icon: Sunset,
        image: 'https://images.unsplash.com/photo-1586773860418-d37222d8fce3?auto=format&fit=crop&w=1200&q=80',
        themeColor: '#D97706',
        bgGlow: 'rgba(217, 119, 6, 0.15)',
        skyTone: 'from-amber-600/20 via-slate-900/90 to-slate-950',
        metrics: [
            { label: 'Family Briefings', value: '64 Completed', detail: 'Private Acoustic Suites' },
            { label: 'Portal Updates Sent', value: '100%', detail: 'Encrypted Family App' },
            { label: 'Comfort Score', value: '99.6%', detail: 'Acoustic Privacy Index' },
        ],
        liveStatus: 'VISITING & CARE BRIEFING PHASE',
    },
    {
        time: '02:10',
        hour: 2.16,
        period: 'AM',
        title: 'Emergency Never Sleeps.',
        subtitle: '24/7 Level-1 Trauma & Mobile Cath',
        department: 'Emergency & Acute Resuscitation',
        description: 'Mobile telemetry GPS ambulances stay linked to on-duty trauma surgeons while emergency cardiac cath labs and stroke teams stand by with zero triage latency through the night.',
        badge: 'NIGHT VIGIL',
        icon: Moon,
        image: 'https://images.unsplash.com/photo-1587351021759-3e566b6af7cc?auto=format&fit=crop&w=1200&q=80',
        themeColor: '#E11D48',
        bgGlow: 'rgba(225, 29, 72, 0.18)',
        skyTone: 'from-rose-500/20 via-slate-950 to-black',
        metrics: [
            { label: 'Ambulance Response', value: '4.8 Min', detail: 'Rapid Dispatch Telemetry' },
            { label: 'Trauma Triage Delay', value: '0.0 Sec', detail: 'Direct Red-Zone Entry' },
            { label: 'Cath Lab Readiness', value: '< 15 Min', detail: 'Door-to-Balloon Standard' },
        ],
        liveStatus: '24/7 LEVEL-1 RESUSCITATION ON STANDBY',
    },
];
const AUTO_CYCLE_DURATION = 5000;
export const DayAtAureliaSection = () => {
    const [activeStep, setActiveStep] = useState(0);
    const [isAutoPlaying, setIsAutoPlaying] = useState(true);
    const [isHovered, setIsHovered] = useState(false);
    const [progressKey, setProgressKey] = useState(0);
    const timerRef = useRef(null);
    const currentEvent = DAY_TIMELINE[activeStep];
    const IconComponent = currentEvent.icon;
    const nextStep = useCallback(() => {
        setActiveStep((prev) => (prev + 1) % DAY_TIMELINE.length);
        setProgressKey((k) => k + 1);
    }, []);
    const selectStep = (idx) => {
        setActiveStep(idx);
        setProgressKey((k) => k + 1);
    };
    useEffect(() => {
        if (!isAutoPlaying || isHovered) {
            if (timerRef.current)
                clearInterval(timerRef.current);
            return;
        }
        timerRef.current = setInterval(() => {
            nextStep();
        }, AUTO_CYCLE_DURATION);
        return () => {
            if (timerRef.current)
                clearInterval(timerRef.current);
        };
    }, [isAutoPlaying, isHovered, nextStep, activeStep]);
    return (<section id="day-at-aurelia" className="py-16 sm:py-20 bg-gradient-to-b from-[#FAFBF8] via-[#F2F7F4] to-[#FAFBF8] text-slate-900 relative z-10 border-t border-teal-500/20 overflow-hidden">
      <ScrollBackgroundText text="24-HOUR CONTINUOUS CLINICAL ECOSYSTEM • LIVING CARE PULSE" direction="right" topOffset="top-3"/>

      {/* Dynamic ambient backdrop light */}
      <div className="pointer-events-none absolute inset-0 transition-all duration-700 opacity-60" style={{
            background: `radial-gradient(circle at 70% 40%, ${currentEvent.bgGlow} 0%, transparent 60%)`,
        }}/>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Header */}
        <ScrollSlideIn from="left" className="mb-10 sm:mb-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-[11px] font-mono tracking-widest text-teal-800 font-bold uppercase mb-2 px-3 py-1 bg-teal-100/90 rounded-full border border-teal-300">
                <Clock className="w-3.5 h-3.5 text-teal-700"/>
                <span>05 / 24-HOUR CLINICAL PULSE</span>
              </div>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 uppercase font-sans leading-tight">
                A DAY INSIDE{' '}
                <span className="bg-gradient-to-r from-teal-600 to-emerald-600 bg-clip-text text-transparent">
                  LUNAR HOSPITALS.
                </span>
              </h2>
              <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-xl">
                Experience 24 hours of synchronized clinical operations, robotic precision, and patient empathy operating around the clock.
              </p>
            </div>

            {/* Play/Pause & Live Clock Badge */}
            <div className="flex items-center gap-3">
              <button onClick={() => setIsAutoPlaying(!isAutoPlaying)} className="flex items-center gap-2 px-3.5 py-1.5 bg-white/95 rounded-full border border-slate-200/90 text-xs font-mono font-bold text-slate-700 hover:border-teal-400 hover:text-teal-700 shadow-xs transition-all cursor-pointer group active:scale-95">
                {isAutoPlaying && !isHovered ? (<span className="flex items-center gap-1.5 text-teal-700">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-400 opacity-75"/>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-teal-600"/>
                    </span>
                    <Pause className="w-3 h-3 text-teal-600"/>
                    <span>24H CYCLE ACTIVE</span>
                  </span>) : (<span className="flex items-center gap-1.5 text-slate-500">
                    <Play className="w-3 h-3 text-slate-600 fill-slate-600"/>
                    <span>{isHovered ? 'HOVER PAUSED' : 'AUTO-CYCLE'}</span>
                  </span>)}
              </button>

              <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-white/90 rounded-full border border-slate-200 text-xs font-mono font-bold text-slate-700 shadow-xs">
                <Radio className="w-3.5 h-3.5 text-emerald-500 animate-pulse"/>
                <span>HOSPITAL LOAD: OPTIMAL</span>
              </div>
            </div>
          </div>

          {/* 24-Hour Cycle Progress Bar */}
          <div className="w-full bg-slate-200/70 h-1.5 rounded-full overflow-hidden mt-6">
            <motion.div key={progressKey} initial={{ width: '0%' }} animate={{ width: isAutoPlaying && !isHovered ? '100%' : '0%' }} transition={{
            duration: AUTO_CYCLE_DURATION / 1000,
            ease: 'linear',
        }} className="h-full bg-gradient-to-r from-teal-500 via-emerald-500 to-cyan-500 rounded-full"/>
          </div>
        </ScrollSlideIn>

        {/* 24-Hour Interactive Timeline & Visual Showcase */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch" onMouseEnter={() => setIsHovered(true)} onMouseLeave={() => setIsHovered(false)}>
          
          {/* Left: Interactive 24-Hour Timeline Track (4 cols) */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-2.5">
            {DAY_TIMELINE.map((item, idx) => {
            const isSelected = idx === activeStep;
            const ItemIcon = item.icon;
            return (<button key={item.time} onClick={() => selectStep(idx)} className={`group relative w-full text-left p-3.5 sm:p-4 rounded-2xl transition-all duration-300 cursor-pointer border ${isSelected
                    ? 'bg-white shadow-lg border-teal-500/80 scale-[1.02] ring-2 ring-teal-500/20'
                    : 'bg-white/70 hover:bg-white border-slate-200/80 hover:border-slate-300 opacity-80 hover:opacity-100'}`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      {/* Phase Icon Circle */}
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-300 ${isSelected
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 group-hover:bg-slate-200'}`}>
                        <ItemIcon className="w-4 h-4"/>
                      </div>

                      {/* Time & Title */}
                      <div>
                        <div className="flex items-center gap-2">
                          <span className={`text-sm sm:text-base font-extrabold font-mono ${isSelected ? 'text-teal-700' : 'text-slate-700'}`}>
                            {item.time}
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-bold">
                            {item.period}
                          </span>
                        </div>
                        <h4 className="text-xs sm:text-sm font-bold text-slate-900 leading-tight mt-0.5 font-sans">
                          {item.title}
                        </h4>
                        <p className="text-[10px] font-mono text-slate-500 truncate max-w-[200px] sm:max-w-[260px]">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>

                    {/* Indicator Pill */}
                    {isSelected ? (<div className="flex items-center gap-1.5 px-2 py-0.5 bg-teal-50 border border-teal-200 rounded-full text-[9px] font-mono font-bold text-teal-800">
                        <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse"/>
                        <span>LIVE</span>
                      </div>) : (<ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 transition-colors"/>)}
                  </div>
                </button>);
        })}
          </div>

          {/* Right: Immersive Cinematic Operational Window (7 cols) */}
          <div className="lg:col-span-7 flex">
            <AnimatePresence mode="wait">
              <motion.div key={activeStep} initial={{ opacity: 0, scale: 0.97, y: 15 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97, y: -15 }} transition={{ duration: 0.35, ease: 'easeOut' }} className="relative w-full rounded-3xl overflow-hidden shadow-2xl border border-slate-800/20 flex flex-col justify-between min-h-[460px] sm:min-h-[520px] bg-slate-950 text-white">
                {/* Background Photography with Lighting Tone Overlay */}
                <img src={currentEvent.image} alt={currentEvent.title} className="absolute inset-0 w-full h-full object-cover object-center transform scale-105 transition-transform duration-1000"/>

                {/* Cinematic Gradient Vignette */}
                <div className={`absolute inset-0 bg-gradient-to-t ${currentEvent.skyTone} opacity-90 transition-opacity duration-500`}/>
                <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/60 to-transparent"/>

                {/* Subtle operational grid lines overlay */}
                <div className="absolute inset-0 opacity-10 pointer-events-none" style={{
            backgroundImage: 'linear-gradient(to right, rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.1) 1px, transparent 1px)',
            backgroundSize: '40px 40px',
        }}/>

                {/* Card Top HUD Bar */}
                <div className="relative z-10 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 backdrop-blur-xs bg-slate-950/40">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"/>
                    <span className="text-[10px] font-mono tracking-widest uppercase font-bold text-emerald-300">
                      {currentEvent.liveStatus}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-[10px] font-mono font-bold uppercase tracking-wider text-teal-300">
                      {currentEvent.badge}
                    </span>
                    <span className="px-3 py-1 rounded-full bg-slate-900/80 border border-slate-700 text-xs font-mono font-black text-white">
                      {currentEvent.time} {currentEvent.period}
                    </span>
                  </div>
                </div>

                {/* Card Main Narrative Body */}
                <div className="relative z-10 p-6 sm:p-8 my-auto space-y-3 max-w-xl">
                  <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-teal-300 uppercase tracking-wide">
                    <IconComponent className="w-3.5 h-3.5"/>
                    <span>{currentEvent.department}</span>
                  </div>

                  <h3 className="text-2xl sm:text-4xl font-extrabold uppercase tracking-tight font-sans text-white drop-shadow-sm leading-tight">
                    {currentEvent.title}
                  </h3>

                  <p className="text-xs sm:text-sm text-slate-200 font-sans leading-relaxed drop-shadow-xs">
                    {currentEvent.description}
                  </p>
                </div>

                {/* Card Bottom: Live Real-Time Telemetry HUD Metrics */}
                <div className="relative z-10 p-4 sm:p-6 bg-slate-950/80 backdrop-blur-md border-t border-white/10">
                  <div className="grid grid-cols-3 gap-2 sm:gap-4">
                    {currentEvent.metrics.map((metric, i) => (<div key={i} className="p-2.5 sm:p-3 rounded-xl bg-white/5 border border-white/10 backdrop-blur-xs">
                        <span className="text-[9px] sm:text-[10px] font-mono text-slate-400 uppercase tracking-wider block truncate">
                          {metric.label}
                        </span>
                        <span className="text-sm sm:text-lg font-black font-mono text-white block mt-0.5">
                          {metric.value}
                        </span>
                        <span className="text-[9px] sm:text-[10px] text-teal-300 font-sans block truncate opacity-90">
                          {metric.detail}
                        </span>
                      </div>))}
                  </div>

                  <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between text-[10px] font-mono text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <ShieldCheck className="w-3 h-3 text-teal-400"/>
                      <span>CONTINUOUS CLINICAL MONITORING</span>
                    </span>
                    <span>PHASE 0{activeStep + 1} / 06</span>
                  </div>
                </div>

              </motion.div>
            </AnimatePresence>
          </div>

        </div>

      </div>
    </section>);
};
export default DayAtAureliaSection;
