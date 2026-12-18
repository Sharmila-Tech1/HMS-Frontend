import React from 'react';

// Lightweight, dependency-free chart primitives — no charting library is
// installed in this project, and these visuals are simple enough that
// hand-rolled SVG is less code than wiring one in.

export const HorizontalBarList = ({ items, valueKey = 'qty', labelKey = 'name', color = '#0D9488', suffix = ' units' }) => {
  const max = Math.max(1, ...items.map((i) => i[valueKey]));
  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div key={item[labelKey]} className="group">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-slate-700 font-medium truncate pr-2 transition-colors group-hover:text-slate-900">{item[labelKey]}</span>
            <span className="text-slate-500 shrink-0">{item[valueKey]}{item[valueKey] === 1 && suffix === ' units' ? ' unit' : suffix}</span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full rounded-full transition-all duration-300 group-hover:opacity-80" style={{ width: `${(item[valueKey] / max) * 100}%`, backgroundColor: color }} />
          </div>
        </div>
      ))}
    </div>
  );
};
