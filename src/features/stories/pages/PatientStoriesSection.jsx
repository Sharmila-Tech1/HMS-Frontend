import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, Star, CheckCircle2, Clock, UserCheck, Award, Quote, HeartHandshake, } from 'lucide-react';
import { PATIENT_STORIES } from '../data/stories';
import { ScrollBackgroundText } from '../../../components/motion/ScrollBackgroundText';
import { ScrollSlideIn } from '../../../components/motion/ScrollSlideIn';
const TOTAL = PATIENT_STORIES.length;
const AUTO_PLAY_INTERVAL = 2000;
export const PatientStoriesSection = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const timerRef = useRef(null);
  const currentStory = PATIENT_STORIES[activeIndex];
  const prev = useCallback(() => {
    setActiveIndex((p) => (p - 1 + TOTAL) % TOTAL);
  }, []);
  const next = useCallback(() => {
    setActiveIndex((p) => (p + 1) % TOTAL);
  }, []);
  useEffect(() => {
    if (isHovered) {
      if (timerRef.current)
        clearInterval(timerRef.current);
      return;
    }
    timerRef.current = setInterval(() => {
      next();
    }, AUTO_PLAY_INTERVAL);
    return () => {
      if (timerRef.current)
        clearInterval(timerRef.current);
    };
  }, [isHovered, next]);
  return (<section id="patient-care" className="scroll-mt-20 relative overflow-hidden py-10 sm:py-12 bg-gradient-to-b from-[#FAFBF8] via-[#F1F8F5] to-[#FAFBF8] border-t border-teal-500/20 text-slate-900">
    <div id="patient-stories" className="scroll-mt-20 absolute -top-20" />
    <div id="services" className="scroll-mt-20 absolute -top-20" />
    <ScrollBackgroundText text="PATIENT VOICES • CLINICAL RECOVERY • HEALING OUTCOMES" direction="right" topOffset="top-3" />

    {/* Decorative ambient background glows */}
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -top-32 -left-32 w-[550px] h-[550px] rounded-full" style={{
        background: 'radial-gradient(circle, rgba(13,148,136,0.08) 0%, transparent 70%)',
      }} />
      <div className="absolute -bottom-32 -right-24 w-[500px] h-[500px] rounded-full" style={{
        background: 'radial-gradient(circle, rgba(16,185,129,0.07) 0%, transparent 70%)',
      }} />
    </div>

    <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 z-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">

        {/* ── LEFT COLUMN: Editorial Context & Trust Metrics (5 cols) ── */}
        <ScrollSlideIn from="left" className="lg:col-span-5 flex flex-col gap-5">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-mono tracking-widest text-teal-800 font-bold uppercase mb-3 px-3 py-1 bg-teal-100/90 rounded-full border border-teal-300">
              <HeartHandshake className="w-3.5 h-3.5 text-teal-700" />
              <span>04 / REAL PATIENT EXPERIENCES</span>
            </div>

            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 uppercase font-sans leading-tight">
              CARE IS MORE THAN{' '}
              <span className="bg-gradient-to-r from-teal-600 to-emerald-600 bg-clip-text text-transparent">
                MEDICINE.
              </span>
            </h2>
          </div>

          <p className="text-slate-600 font-sans text-sm sm:text-base leading-relaxed">
            Authentic stories from individuals and families whose lives were restored through compassionate clinical excellence, personalized therapies, and robotic precision.
          </p>

          {/* Credibility & Trust Badges */}
          <div className="grid grid-cols-2 gap-3 py-2">
            <div className="p-3.5 rounded-2xl bg-white/90 border border-slate-200/90 shadow-xs">
              <div className="flex items-center gap-1.5 text-amber-500 mb-1">
                {[...Array(5)].map((_, i) => (<Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />))}
                <span className="text-xs font-bold text-slate-800 ml-1 font-mono">4.9 / 5.0</span>
              </div>
              <p className="text-xs font-bold text-slate-800">Verified Patient Trust</p>
              <p className="text-[11px] text-slate-500 font-mono">12,000+ Annual Reviews</p>
            </div>

            <div className="p-3.5 rounded-2xl bg-white/90 border border-slate-200/90 shadow-xs">
              <div className="flex items-center gap-1.5 text-teal-600 mb-1">
                <Award className="w-4 h-4 text-teal-600" />
                <span className="text-xs font-bold text-slate-800 font-mono">99.4%</span>
              </div>
              <p className="text-xs font-bold text-slate-800">Clinical Excellence</p>
              <p className="text-[11px] text-slate-500 font-mono">Positive Recovery Rate</p>
            </div>
          </div>

          {/* Quick Carousel Controls */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-200/80">
            <div className="flex items-center gap-1.5">
              <button onClick={prev} className="p-2.5 rounded-full bg-white border border-slate-200 text-slate-700 hover:bg-teal-600 hover:text-white hover:border-teal-600 transition-all cursor-pointer shadow-xs active:scale-95" aria-label="Previous story">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button onClick={next} className="p-2.5 rounded-full bg-white border border-slate-200 text-slate-700 hover:bg-teal-600 hover:text-white hover:border-teal-600 transition-all cursor-pointer shadow-xs active:scale-95" aria-label="Next story">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs font-mono text-slate-500 font-bold">
              <span className="text-teal-700 font-black">
                {(activeIndex + 1).toString().padStart(2, '0')}
              </span>
              <span> / {TOTAL.toString().padStart(2, '0')}</span>
            </div>
          </div>
        </ScrollSlideIn>

        {/* ── RIGHT COLUMN: Natural Patient Review Experience Card (7 cols) ── */}
        <div className="lg:col-span-7" onMouseEnter={() => setIsHovered(true)} onMouseLeave={() => setIsHovered(false)}>
          <AnimatePresence mode="wait">
            <motion.div key={currentStory.id} initial={{ opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -12, scale: 0.98 }} transition={{ duration: 0.25, ease: 'easeOut' }} className="bg-white rounded-3xl border border-teal-500/20 shadow-xl shadow-teal-900/5 overflow-hidden flex flex-col relative">
              {/* 2-Second Visual Pace Indicator Bar */}
              {!isHovered && (<motion.div key={`progress-${activeIndex}`} initial={{ width: '0%' }} animate={{ width: '100%' }} transition={{ duration: 2, ease: 'linear' }} className="h-[2.5px] bg-gradient-to-r from-teal-500 to-emerald-500" />)}

              {/* Top Header Row with Verified Badge & Star Rating */}
              <div className="p-5 sm:p-6 pb-4 bg-gradient-to-r from-teal-50/70 via-white to-emerald-50/50 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="px-3 py-1 bg-teal-600 text-white text-[10px] font-mono font-bold uppercase tracking-wider rounded-full shadow-xs">
                    {currentStory.department}
                  </span>
                  <div className="flex items-center gap-1 text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 rounded-full text-[11px] font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Verified Care Review</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <div className="flex text-amber-400">
                    {[...Array(5)].map((_, i) => (<Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />))}
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-500">{currentStory.date}</span>
                </div>
              </div>

              {/* Patient Profile Row */}
              <div className="p-5 sm:p-6 pb-2 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                <div className="relative">
                  <img src={currentStory.image} alt={currentStory.patientName} className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl object-cover object-top border-2 border-teal-200 shadow-sm" />
                  <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center border-2 border-white shadow-xs">
                    <UserCheck className="w-3 h-3" />
                  </div>
                </div>

                <div className="flex-1">
                  <h3 className="text-lg sm:text-xl font-bold text-slate-900 font-sans leading-tight">
                    {currentStory.patientName}
                  </h3>
                  <p className="text-xs text-slate-500 font-mono mt-0.5">
                    Age {currentStory.age} • {currentStory.location}
                  </p>
                  <div className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-teal-800 bg-teal-50 px-2.5 py-0.5 rounded-md font-semibold border border-teal-100">
                    <span>Procedure:</span>
                    <span className="font-bold text-slate-800">{currentStory.treatment}</span>
                  </div>
                </div>
              </div>

              {/* Patient Quote Body */}
              <div className="p-5 sm:p-6 pt-2 pb-5 relative">
                <Quote className="w-10 h-10 text-teal-100 absolute top-0 right-6 -z-0" />
                <blockquote className="text-base sm:text-lg text-slate-800 font-medium leading-relaxed italic relative z-10">
                  "{currentStory.quote}"
                </blockquote>

                {/* Backstory snippet */}
                <p className="mt-3 text-xs sm:text-sm text-slate-500 font-sans leading-relaxed">
                  {currentStory.storySnippet}
                </p>
              </div>

              {/* Footer Metadata: Treating Doctor & Recovery Time */}
              <div className="p-4 sm:p-5 bg-slate-50/90 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-slate-400 font-mono uppercase text-[10px] tracking-wider">Attending Specialist:</span>
                  <span className="font-bold text-teal-800 bg-teal-100/80 px-2.5 py-1 rounded-full border border-teal-200">
                    {currentStory.doctorName}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 text-slate-700 font-medium">
                  <Clock className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="font-mono text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                    {currentStory.recoveringTime}
                  </span>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Interactive Patient Thumbnails Row */}
          <div className="mt-4 flex items-center justify-center sm:justify-start gap-1.5 flex-wrap">
            {PATIENT_STORIES.map((story, idx) => {
              const isCurrent = idx === activeIndex;
              return (<button key={story.id} onClick={() => setActiveIndex(idx)} className={`flex items-center gap-1.5 p-1 pr-2.5 rounded-full transition-all duration-200 cursor-pointer border ${isCurrent
                ? 'bg-white border-teal-500 shadow-sm ring-2 ring-teal-500/20 scale-102'
                : 'bg-white/70 hover:bg-white border-slate-200/80 opacity-70 hover:opacity-100'}`} title={story.patientName}>
                <img src={story.image} alt={story.patientName} className="w-6 h-6 rounded-full object-cover object-top border border-slate-200" />
                <span className={`text-[10.5px] font-bold ${isCurrent ? 'text-teal-800' : 'text-slate-600'}`}>
                  {story.patientName.split('&')[0].trim().split(' ')[0]}
                </span>
              </button>);
            })}
          </div>
        </div>

      </div>
    </div>
  </section>);
};
export default PatientStoriesSection;
