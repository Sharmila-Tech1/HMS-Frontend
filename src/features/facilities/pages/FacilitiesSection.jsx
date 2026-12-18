import React from 'react';
import { FACILITIES_DATA } from '../data/facilities';
import { ScrollSlideIn } from '../../../components/motion/ScrollSlideIn';
import { ScrollBackgroundText } from '../../../components/motion/ScrollBackgroundText';
import { Check, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { useUIStore } from '../../../stores/uiStore';
const CATEGORY_COLORS = {
  'Critical Care': {
    badge: 'bg-rose-500/15 text-rose-700 border-rose-300',
    border: 'hover:border-rose-400',
    bar: 'from-rose-500 to-red-600',
  },
  'Surgical Suites': {
    badge: 'bg-teal-500/15 text-teal-700 border-teal-300',
    border: 'hover:border-teal-400',
    bar: 'from-teal-500 to-emerald-600',
  },
  'Diagnostics': {
    badge: 'bg-cyan-500/15 text-cyan-700 border-cyan-300',
    border: 'hover:border-cyan-400',
    bar: 'from-cyan-500 to-blue-600',
  },
  'Inpatient Care': {
    badge: 'bg-purple-500/15 text-purple-700 border-purple-300',
    border: 'hover:border-purple-400',
    bar: 'from-purple-500 to-indigo-600',
  },
};
export const FacilitiesSection = () => {
  const { openAppointmentModal } = useUIStore();
  return (<section id="facilities" className="scroll-mt-20 py-10 sm:py-12 bg-gradient-to-b from-[#FAFBF8] via-[#F4F9F6] to-[#FAFBF8] text-slate-900 relative z-10 border-t border-teal-500/20 overflow-hidden">
    {/* Background Kinetic Text */}
    <ScrollBackgroundText text="ARCHITECTURAL PRECISION • HEALING INFRASTRUCTURE" direction="left" topOffset="top-3" />

    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">

      {/* Section Header */}
      <ScrollSlideIn from="left" className="mb-6">
        <div className="inline-flex items-center gap-2 text-[11px] font-mono tracking-widest text-teal-800 font-bold uppercase mb-2 px-3 py-1 bg-teal-100/90 rounded-full border border-teal-300">
          <span>05 / ADVANCED INFRASTRUCTURE</span>
        </div>
        <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 uppercase font-sans leading-tight max-w-3xl">
          DESIGNED AROUND{' '}
          <span className="bg-gradient-to-r from-teal-600 to-emerald-600 bg-clip-text text-transparent">
            RECOVERY.
          </span>
        </h2>
        <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-xl">
          Surgically sterile cleanrooms, biophilic healing atriums, and robotic diagnostic labs engineered for optimal clinical outcomes.
        </p>
      </ScrollSlideIn>

      {/* Single Line Parallel Vertical Cards (1 by 1) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-5">
        {FACILITIES_DATA.map((facility, idx) => {
          const theme = CATEGORY_COLORS[facility.category] || {
            badge: 'bg-slate-100 text-slate-700 border-slate-200',
            border: 'hover:border-teal-400',
            bar: 'from-teal-500 to-cyan-600',
          };
          return (<ScrollSlideIn key={facility.id} from="bottom" delay={idx * 0.08}>
            <motion.div whileHover={{ y: -8, scale: 1.02 }} className={`bg-white rounded-2xl overflow-hidden flex flex-col justify-between border border-slate-200/90 shadow-md hover:shadow-xl transition-all duration-300 h-full relative group min-h-[460px] ${theme.border}`}>
              {/* Top Color Strip */}
              <div className={`h-1.5 w-full bg-gradient-to-r ${theme.bar}`} />

              {/* Vertical Image Header */}
              <div className="relative h-44 w-full overflow-hidden bg-slate-900">
                <img src={facility.image} alt={facility.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />

                <div className="absolute top-3 left-3">
                  <span className={`text-[9px] font-mono px-2 py-0.5 rounded-full font-bold uppercase backdrop-blur-md border ${theme.badge}`}>
                    {facility.category}
                  </span>
                </div>

                <div className="absolute bottom-2.5 right-3 text-white font-mono text-[10px] font-bold">
                  0{idx + 1} / 0{FACILITIES_DATA.length}
                </div>
              </div>

              {/* Card Body */}
              <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-3">
                <div>
                  <div className="text-[10px] font-mono text-slate-400 uppercase tracking-wider font-semibold mb-1">
                    {facility.operatingHours}
                  </div>

                  <h3 className="text-base font-extrabold tracking-tight uppercase font-sans text-slate-900 leading-snug group-hover:text-teal-700 transition-colors">
                    {facility.name}
                  </h3>

                  <p className="text-xs text-slate-600 font-normal leading-relaxed mt-2 line-clamp-3">
                    {facility.description}
                  </p>
                </div>

                {/* Features List */}
                <div className="pt-3 border-t border-slate-100 space-y-1.5">
                  <div className="text-[9px] font-mono uppercase font-bold text-slate-400 tracking-wider">
                    KEY SPECS:
                  </div>
                  <ul className="space-y-1">
                    {facility.features.slice(0, 2).map((feat, fIdx) => (<li key={fIdx} className="text-[10px] text-slate-700 flex items-start gap-1.5 leading-tight">
                      <Check className="w-3 h-3 text-teal-600 shrink-0 mt-0.5" />
                      <span className="line-clamp-1">{feat}</span>
                    </li>))}
                  </ul>
                </div>

                {/* Action Button */}
                <div className="pt-3 border-t border-slate-100">
                  <button onClick={() => openAppointmentModal()} className="text-[11px] font-mono font-bold uppercase text-teal-700 hover:text-teal-900 flex items-center justify-between w-full cursor-pointer group/btn">
                    <span>BOOK TOUR / ACCESS</span>
                    <ArrowRight className="w-3 h-3 transition-transform group-hover/btn:translate-x-1" />
                  </button>
                </div>
              </div>
            </motion.div>
          </ScrollSlideIn>);
        })}
      </div>

    </div>
  </section>);
};
