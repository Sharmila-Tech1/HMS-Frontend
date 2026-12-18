import React from 'react';

const STATUS_CONFIGS = {
  'Waiting': {
    bg: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: 'bg-amber-500 animate-pulse',
  },
  'Scheduled': {
    bg: 'bg-sky-50 text-sky-800 border-sky-200',
    dot: 'bg-sky-500',
  },
  'Booked': {
    bg: 'bg-sky-50 text-sky-800 border-sky-200',
    dot: 'bg-sky-500',
  },
  'In Consultation': {
    bg: 'bg-teal-50 text-teal-800 border-teal-200',
    dot: 'bg-teal-600 animate-pulse',
  },
  'In-Room': {
    bg: 'bg-teal-50 text-teal-800 border-teal-200',
    dot: 'bg-teal-600 animate-pulse',
  },
  'Confirmed': {
    bg: 'bg-sky-50 text-sky-800 border-sky-200',
    dot: 'bg-sky-500',
  },
  'Completed': {
    bg: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-500',
  },
  'Rescheduled': {
    bg: 'bg-purple-50 text-purple-800 border-purple-200',
    dot: 'bg-purple-500',
  },
  'Cancelled': {
    bg: 'bg-rose-50 text-rose-800 border-rose-200',
    dot: 'bg-rose-500',
  },
  'NoShow': {
    bg: 'bg-slate-100 text-slate-700 border-slate-300',
    dot: 'bg-slate-500',
  },
  'Urgent': {
    bg: 'bg-rose-100 text-rose-900 border-rose-300 font-bold',
    dot: 'bg-rose-600 animate-ping',
  },
  'Emergency': {
    bg: 'bg-rose-600 text-white border-rose-700 font-bold animate-pulse',
    dot: 'bg-white',
  },
  'Routine': {
    bg: 'bg-gray-50 text-gray-700 border-gray-200',
    dot: 'bg-gray-400',
  },
  'Normal': {
    bg: 'bg-slate-50 text-slate-700 border-slate-200',
    dot: 'bg-slate-400',
  },
  'Stable': {
    bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-500',
  },
  'Improving': {
    bg: 'bg-teal-50 text-teal-700 border-teal-200',
    dot: 'bg-teal-500',
  },
  'Guarded / Improving': {
    bg: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
  },
  'Fully Recovered / Discharge Ready': {
    bg: 'bg-emerald-100 text-emerald-900 border-emerald-300 font-bold',
    dot: 'bg-emerald-600',
  }
};

export const StatusBadge = ({ status = 'Normal', size = 'sm', className = '' }) => {
  const config = STATUS_CONFIGS[status] || {
    bg: 'bg-gray-50 text-gray-700 border-gray-200',
    dot: 'bg-gray-400',
  };

  const sizeClasses = size === 'xs' 
    ? 'text-[10px] px-2 py-0.5' 
    : size === 'md' 
    ? 'text-xs px-3 py-1.5' 
    : 'text-[11px] px-2.5 py-1';

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium rounded-full border tracking-wide uppercase ${config.bg} ${sizeClasses} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
      {status}
    </span>
  );
};
