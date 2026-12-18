import React from 'react';
import { AnimatedCounter } from './AnimatedCounter';
import { ArrowUpRight } from 'lucide-react';

export const StatCard = ({
  title,
  value,
  subtitle,
  icon: Icon,
  badgeText,
  badgeType = 'teal', // 'teal', 'indigo', 'rose', 'amber'
  tagLabel,
  accentBarColor,
  onClick,
  className = '',
}) => {
  const themeConfig = {
    teal: {
      accentColor: 'text-teal-700',
      accentBar: 'bg-teal-600',
      badgeBg: 'bg-emerald-50 text-emerald-800 border-emerald-200/90',
      iconBox: 'bg-teal-50/80 text-teal-700 border-teal-200/70 group-hover:bg-teal-100/60',
      dotColor: 'bg-emerald-500',
      tagLabel: 'Outpatient Clinic',
    },
    indigo: {
      accentColor: 'text-indigo-700',
      accentBar: 'bg-indigo-600',
      badgeBg: 'bg-indigo-50 text-indigo-800 border-indigo-200/90',
      iconBox: 'bg-indigo-50/80 text-indigo-700 border-indigo-200/70 group-hover:bg-indigo-100/60',
      dotColor: 'bg-indigo-500',
      tagLabel: 'Inpatient Wards',
    },
    rose: {
      accentColor: 'text-rose-700',
      accentBar: 'bg-rose-600',
      badgeBg: 'bg-rose-50 text-rose-800 border-rose-200/90',
      iconBox: 'bg-rose-50/80 text-rose-700 border-rose-200/70 group-hover:bg-rose-100/60',
      dotColor: 'bg-rose-500',
      tagLabel: 'Emergency Triage',
    },
    amber: {
      accentColor: 'text-amber-700',
      accentBar: 'bg-amber-500',
      badgeBg: 'bg-amber-50 text-amber-800 border-amber-200/90',
      iconBox: 'bg-amber-50/80 text-amber-700 border-amber-200/70 group-hover:bg-amber-100/60',
      dotColor: 'bg-amber-500',
      tagLabel: 'Monthly Metrics',
    },
  };

  const theme = themeConfig[badgeType] || themeConfig.teal;

  return (
    <div
      onClick={onClick}
      className={`group relative overflow-hidden rounded-2xl p-5 bg-white border border-slate-200/80 shadow-[0_1px_3px_rgba(0,0,0,0.03),0_4px_12px_rgba(0,0,0,0.02)] hover:border-slate-300 hover:shadow-[0_12px_24px_-4px_rgba(0,0,0,0.06),0_4px_8px_-2px_rgba(0,0,0,0.03)] hover:-translate-y-1 transition-all duration-300 select-none flex flex-col justify-between ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
    >
      {/* Refined Top Color Accent Indicator Bar */}
      <div className={`absolute top-0 left-0 right-0 h-1 ${accentBarColor || theme.accentBar} opacity-80 group-hover:opacity-100 transition-opacity`} />

      <div>
        {/* Header: Micro Status Label + Title & Icon */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="space-y-1">
            {/* Domain Label with Live Pulse Indicator */}
            <div className="flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 rounded-full ${theme.dotColor}`} />
              <span className="text-[10px] font-bold tracking-wider uppercase text-slate-400 font-sans">
                {tagLabel || theme.tagLabel}
              </span>
            </div>

            {/* Main Title */}
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 group-hover:text-slate-900 transition-colors">
              {title}
            </h4>
          </div>

          {/* Icon Box */}
          {Icon && (
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center border transition-all duration-300 shrink-0 shadow-2xs group-hover:scale-105 group-hover:-translate-y-0.5 ${theme.iconBox}`}
            >
              <Icon className="w-5 h-5" />
            </div>
          )}
        </div>

        {/* Hero Value & Status Pill Badge */}
        <div className="flex items-baseline gap-2.5 mb-2.5">
          <span className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 font-mono">
            <AnimatedCounter value={value} />
          </span>

          {badgeText && (
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full border shadow-2xs ${theme.badgeBg}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${theme.dotColor}`} />
              <span>{badgeText}</span>
            </span>
          )}
        </div>
      </div>

      {/* Subtitle & Professional Action Prompt */}
      <div className="flex items-center justify-between gap-2 text-xs pt-2.5 border-t border-slate-100 mt-2">
        <p className="text-slate-500 font-medium text-[11px] sm:text-xs leading-snug line-clamp-1">
          {subtitle}
        </p>

        {onClick && (
          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-50 group-hover:bg-teal-50 text-slate-500 group-hover:text-teal-800 border border-slate-200/80 group-hover:border-teal-200 text-[10px] font-bold transition-all shrink-0">
            <span className="hidden sm:inline">View</span>
            <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>
        )}
      </div>
    </div>
  );
};
