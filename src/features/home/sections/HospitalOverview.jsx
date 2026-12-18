import React from 'react';
import { AnimatedNumber } from '../../../components/ui/AnimatedNumber';
import { ScrollBackgroundText } from '../../../components/motion/ScrollBackgroundText';
import { ScrollSlideIn } from '../../../components/motion/ScrollSlideIn';
import { motion } from 'framer-motion';
import { Stethoscope, Award, Building2, Clock, ShieldCheck } from 'lucide-react';
export const HospitalOverviewSection = () => {
    const METRICS = [
        {
            number: 38,
            suffix: '',
            label: 'MEDICAL SPECIALITIES',
            description: 'Comprehensive clinical faculties led by board-certified chairs.',
            color: 'from-teal-600 to-emerald-600',
            badge: 'bg-teal-50 text-teal-800 border-teal-200/80',
            dot: 'bg-teal-500',
            badgeText: 'ACTIVE UNIT',
            icon: Stethoscope,
        },
        {
            number: 120,
            suffix: '+',
            label: 'SPECIALIST CONSULTANTS',
            description: 'Consultant physicians with international subspeciality training.',
            color: 'from-cyan-600 to-blue-600',
            badge: 'bg-cyan-50 text-cyan-800 border-cyan-200/80',
            dot: 'bg-cyan-500',
            badgeText: 'ACTIVE UNIT',
            icon: Award,
        },
        {
            number: 250,
            suffix: '+',
            label: 'INPATIENT BEDS',
            description: 'Includes 50 acoustic private ICU suites with HEPA laminar air filtration.',
            color: 'from-blue-600 to-indigo-600',
            badge: 'bg-blue-50 text-blue-800 border-blue-200/80',
            dot: 'bg-blue-500',
            badgeText: 'ACTIVE UNIT',
            icon: Building2,
        },
        {
            number: 24,
            suffix: ' / 7',
            label: 'EMERGENCY & TRAUMA CARE',
            description: 'Immediate level 1 resuscitation protocols with zero triage delay.',
            color: 'from-rose-600 to-pink-600',
            badge: 'bg-rose-50 text-rose-800 border-rose-200/80',
            dot: 'bg-rose-500',
            badgeText: 'ACTIVE UNIT',
            icon: Clock,
        },
        {
            number: 99,
            suffix: '%',
            label: 'CLINICAL SUCCESS RATE',
            description: 'Exceeding global clinical benchmarks in surgical & recovery safety.',
            color: 'from-purple-600 to-violet-600',
            badge: 'bg-purple-50 text-purple-800 border-purple-200/80',
            dot: 'bg-purple-500',
            badgeText: 'ACCREDITED',
            icon: ShieldCheck,
        },
    ];
    return (<section id="about" className="scroll-mt-20 py-10 sm:py-12 bg-gradient-to-b from-[#FAFBF8] via-[#F0FDFA] to-[#FAFBF8] text-slate-900 relative z-10 border-t border-teal-500/20 overflow-hidden">
      <div id="at-a-glance" className="scroll-mt-20 absolute -top-20"/>
      <div id="overview" className="scroll-mt-20 absolute -top-20"/>
      {/* Background Horizontal Kinetic Scrolling Text */}
      <ScrollBackgroundText text="LUNAR HOSPITALS • HEALTHCARE ENGINEERING" direction="left" topOffset="top-10"/>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section Header */}
        <ScrollSlideIn from="left" className="mb-6">
          <div className="inline-flex items-center gap-2 text-[10.5px] font-mono tracking-widest text-teal-800 font-bold uppercase mb-2 px-3 py-1 bg-teal-100/90 rounded-full border border-teal-300">
            <span>01 / HOSPITAL AT A GLANCE</span>
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-slate-900 uppercase font-sans leading-tight max-w-3xl">
            HEALTHCARE ENGINEERING BUILT AROUND{' '}
            <span className="bg-gradient-to-r from-teal-600 to-emerald-600 bg-clip-text text-transparent">
              LIFE.
            </span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-2 max-w-xl">
            A next-generation multispeciality medical institution uniting high-acuity surgical infrastructure with deep patient empathy.
          </p>
        </ScrollSlideIn>

        {/* 5 Classy Compact Cards in an Adaptive Row (2 per row on mobile, decreased size) */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-4">
          {METRICS.map((metric, idx) => (<ScrollSlideIn key={metric.label} from="bottom" delay={idx * 0.08} className={`h-full ${idx === 4 ? 'col-span-2 md:col-span-1' : ''}`}>
              <motion.div whileHover={{ y: -4, transition: { duration: 0.2 } }} className="p-3 sm:p-4.5 bg-white/95 backdrop-blur-md border border-slate-200/80 rounded-xl flex flex-col justify-between h-full group hover:border-teal-500/40 hover:shadow-lg hover:shadow-teal-900/5 transition-all shadow-2xs relative overflow-hidden min-h-[165px] sm:min-h-[220px]">
                {/* Refined Top Accent Gradient Line */}
                <div className={`absolute top-0 left-0 right-0 h-[2px] sm:h-[2.5px] bg-gradient-to-r ${metric.color}`}/>

                {/* Header: Index, Unit Icon & Pulse Badge */}
                <div className="flex items-center justify-between pt-0.5 gap-1">
                  <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                    <span className="text-[9px] sm:text-[10px] font-mono text-slate-400 font-bold">0{idx + 1}</span>
                    <span className="w-1 h-1 rounded-full bg-slate-200"/>
                    <metric.icon className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-slate-400 group-hover:text-slate-600 transition-colors"/>
                  </div>
                  <span className={`text-[7.5px] sm:text-[8.5px] font-mono px-1.5 sm:px-2 py-0.5 rounded-full font-bold uppercase border flex items-center gap-1 shrink-0 ${metric.badge}`}>
                    <span className={`w-1 h-1 rounded-full ${metric.dot} animate-pulse`}/>
                    <span className="truncate">{metric.badgeText}</span>
                  </span>
                </div>

                {/* Metric Number & Label */}
                <div className="my-auto py-1.5 sm:py-2">
                  <div className={`text-xl sm:text-3xl lg:text-[32px] font-extrabold font-mono tracking-tight leading-none bg-gradient-to-r ${metric.color} bg-clip-text text-transparent`}>
                    <AnimatedNumber value={metric.number} suffix={metric.suffix}/>
                  </div>
                  <div className="text-[10px] sm:text-xs font-bold tracking-tight sm:tracking-wider uppercase text-slate-900 mt-1 sm:mt-2 leading-tight">
                    {metric.label}
                  </div>
                </div>

                {/* Description */}
                <p className="font-body-editorial text-[9.5px] sm:text-[11px] text-slate-500 font-normal leading-snug sm:leading-relaxed border-t border-slate-100 pt-2 sm:pt-2.5 mt-1">
                  {metric.description}
                </p>
              </motion.div>
            </ScrollSlideIn>))}
        </div>
      </div>
    </section>);
};
