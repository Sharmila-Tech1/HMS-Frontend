import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { AnimatedCounter } from '../common/AnimatedCounter';
import {
  BarChart3,
  Zap,
} from 'lucide-react';

// ICD-10 Metadata and aesthetic configs for each pathology
const DIAGNOSIS_CONFIG = [
  {
    code: 'I25.10',
    rankColor: 'from-amber-400 to-amber-600 text-amber-950',
    barGradient: 'from-teal-600 via-emerald-500 to-teal-400',
    glowColor: 'rgba(20, 184, 166, 0.4)',
    accentBg: 'bg-teal-50 border-teal-200 text-teal-800',
    tagBg: 'bg-teal-500/10 text-teal-700 border-teal-500/20',
  },
  {
    code: 'I10.0',
    rankColor: 'from-slate-200 to-slate-400 text-slate-800',
    barGradient: 'from-blue-600 via-indigo-500 to-cyan-400',
    glowColor: 'rgba(59, 130, 246, 0.4)',
    accentBg: 'bg-blue-50 border-blue-200 text-blue-800',
    tagBg: 'bg-blue-500/10 text-blue-700 border-blue-500/20',
  },
  {
    code: 'I50.9',
    rankColor: 'from-amber-600 to-amber-800 text-amber-100',
    barGradient: 'from-purple-600 via-violet-500 to-fuchsia-400',
    glowColor: 'rgba(168, 85, 247, 0.4)',
    accentBg: 'bg-purple-50 border-purple-200 text-purple-800',
    tagBg: 'bg-purple-500/10 text-purple-700 border-purple-500/20',
  },
  {
    code: 'R00.2',
    rankColor: 'from-orange-400 to-orange-600 text-white',
    barGradient: 'from-amber-500 via-orange-500 to-yellow-400',
    glowColor: 'rgba(245, 158, 11, 0.4)',
    accentBg: 'bg-amber-50 border-amber-200 text-amber-800',
    tagBg: 'bg-amber-500/10 text-amber-700 border-amber-500/20',
  },
  {
    code: 'I35.0',
    rankColor: 'from-rose-400 to-rose-600 text-white',
    barGradient: 'from-rose-600 via-pink-500 to-rose-400',
    glowColor: 'rgba(244, 63, 94, 0.4)',
    accentBg: 'bg-rose-50 border-rose-200 text-rose-800',
    tagBg: 'bg-rose-500/10 text-rose-700 border-rose-500/20',
  },
];

export const ClinicalDiagnosesCard = ({ clinicalStats }) => {
  const topDiagnoses = clinicalStats?.topDiagnoses || [];
  const [hoveredIdx, setHoveredIdx] = useState(null);

  // Compute maximum count for relative scaling (top item = 100% width)
  const maxDiagnosisCount = Math.max(
    ...topDiagnoses.map((d) => d.count || d.percent || 1),
    1
  );

  return (
    <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-[0_4px_24px_rgba(0,0,0,0.04)] space-y-5 relative overflow-hidden transition-shadow duration-300 hover:shadow-[0_12px_36px_rgba(0,0,0,0.08)]">
      {/* Dynamic ambient background light */}
      <div className="pointer-events-none absolute -top-16 -right-16 w-52 h-52 rounded-full bg-teal-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-16 -left-16 w-48 h-48 rounded-full bg-blue-500/8 blur-3xl" />

      {/* Header */}
      <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 relative z-10">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-teal-50 border border-teal-200/80 flex items-center justify-center text-teal-700 shadow-2xs">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900 tracking-tight">
              Most Frequent Clinical Diagnoses (ICD-10)
            </h3>
            <p className="text-[11px] text-slate-400">Cardiology Institute • Case-Mix Distribution</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-50 border border-slate-200 text-slate-600 text-[11px] font-mono font-bold shadow-2xs">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>3D Telemetry</span>
        </div>
      </div>

      {/* Ranked Diagnoses Progress Bars */}
      <div className="space-y-4 relative z-10 pt-1">
        {topDiagnoses.map((diag, idx) => {
          const config = DIAGNOSIS_CONFIG[idx % DIAGNOSIS_CONFIG.length];
          const relativeWidth = diag.count
            ? Math.round((diag.count / maxDiagnosisCount) * 100)
            : diag.percent || 0;
          const isHovered = hoveredIdx === idx;

          return (
            <motion.div
              key={idx}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              whileHover={{ x: 3 }}
              transition={{ type: 'spring', stiffness: 350, damping: 25 }}
              className={`p-2.5 -mx-2.5 rounded-2xl transition-colors cursor-pointer ${
                isHovered ? 'bg-slate-50/80 shadow-xs' : 'bg-transparent'
              }`}
            >
              {/* Row Header & Counting Labels */}
              <div className="flex items-center justify-between text-xs mb-1.5">
                <div className="flex items-center gap-2 min-w-0 pr-2">
                  {/* Rank Badge */}
                  <span
                    className={`w-5 h-5 rounded-lg bg-gradient-to-br ${config.rankColor} text-[10px] font-mono font-black flex items-center justify-center shrink-0 shadow-xs border border-white/40`}
                  >
                    #{idx + 1}
                  </span>
                  <span className="font-bold text-slate-800 truncate text-xs">
                    {diag.name}
                  </span>
                  <span className="hidden sm:inline text-[10px] font-mono font-semibold px-1.5 py-0.2 rounded-md bg-slate-100 text-slate-500 border border-slate-200/80 shrink-0">
                    {config.code}
                  </span>
                </div>

                {/* Counting Board Tile */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-slate-900 text-teal-300 font-mono font-bold text-[11px] shadow-[inset_0_1px_2px_rgba(0,0,0,0.5),0_1px_2px_rgba(0,0,0,0.1)] border border-slate-700">
                    <AnimatedCounter value={diag.count} /> pts
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md font-mono font-bold text-[10px] border ${config.tagBg}`}
                  >
                    <AnimatedCounter value={`${diag.percent}%`} />
                  </span>
                </div>
              </div>

              {/* Recessed Bar Track & Glowing Bar Fill */}
              <div className="h-3 w-full rounded-full bg-slate-100/90 shadow-[inset_0_2px_4px_rgba(0,0,0,0.12),inset_0_1px_1px_rgba(0,0,0,0.06)] border border-slate-200/70 p-[1px] relative overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  whileInView={{ width: `${relativeWidth}%` }}
                  viewport={{ once: false }}
                  transition={{ duration: 1.1, delay: idx * 0.08, ease: 'easeOut' }}
                  className={`h-full rounded-full bg-gradient-to-r ${config.barGradient} relative overflow-hidden`}
                  style={{
                    boxShadow: `0 2px 10px ${config.glowColor}`,
                  }}
                >
                  {/* Cylindrical Specular Glare */}
                  <div className="absolute top-0 left-0 right-0 h-[45%] bg-gradient-to-b from-white/40 to-transparent rounded-t-full pointer-events-none" />

                  {/* Animated Shimmer / Light Beam */}
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/45 to-transparent animate-bar-shimmer pointer-events-none" />

                  {/* Glowing Leading Pip */}
                  <div className="absolute top-1/2 right-1 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_6px_#ffffff] animate-pulse-glow-3d" />
                </motion.div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Footer Meta */}
      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 relative z-10">
        <span className="flex items-center gap-1.5">
          <Zap className="w-3.5 h-3.5 text-teal-600" />
          <span>Case-mix distribution across audited patient volume</span>
        </span>
        <span className="font-mono font-bold text-slate-500">
          Rank #1: 100% Normalized
        </span>
      </div>
    </div>
  );
};
