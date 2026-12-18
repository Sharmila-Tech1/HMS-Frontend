import React from 'react';

// Small dependency-free SVG charts for the Reports view.

export function BarChart({ data, valueKey = 'value', labelKey = 'label', color = '#2563eb', height = 180 }) {
  const max = Math.max(1, ...data.map((d) => d[valueKey]));
  const barWidth = 100 / data.length;

  return (
    <div>
      <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="w-full" style={{ height }}>
        {data.map((d, i) => {
          const barHeight = (d[valueKey] / max) * (height - 24);
          const x = i * barWidth + barWidth * 0.2;
          const w = barWidth * 0.6;
          return (
            <g key={d[labelKey]}>
              <rect x={x} y={height - 20 - barHeight} width={w} height={barHeight} rx="1.5" fill={color} opacity={0.85} />
              <text x={x + w / 2} y={height - 20 - barHeight - 3} fontSize="4.5" textAnchor="middle" fill="#334155" fontWeight="700">
                {d[valueKey]}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="flex mt-1">
        {data.map((d) => (
          <div key={d[labelKey]} style={{ width: `${barWidth}%` }} className="text-center text-[10px] font-semibold text-slate-500 truncate px-0.5">
            {d[labelKey]}
          </div>
        ))}
      </div>
    </div>
  );
}

const DONUT_COLORS = ['#2563eb', '#0d9488', '#d97706', '#e11d48', '#7c3aed', '#0891b2'];

export function DonutChart({ data, valueKey = 'value', labelKey = 'label', size = 160 }) {
  const total = data.reduce((sum, d) => sum + d[valueKey], 0) || 1;
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex items-center gap-5">
      <svg viewBox="0 0 100 100" width={size} height={size} className="shrink-0 -rotate-90">
        <circle cx="50" cy="50" r={radius} fill="none" stroke="#f1f5f9" strokeWidth="16" />
        {data.map((d, i) => {
          const fraction = d[valueKey] / total;
          const dash = fraction * circumference;
          const circle = (
            <circle
              key={d[labelKey]}
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke={DONUT_COLORS[i % DONUT_COLORS.length]}
              strokeWidth="16"
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={-offset}
            />
          );
          offset += dash;
          return circle;
        })}
      </svg>
      <ul className="flex flex-col gap-1.5 text-xs">
        {data.map((d, i) => (
          <li key={d[labelKey]} className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }} />
            <span className="text-slate-600 font-medium">{d[labelKey]}</span>
            <span className="text-slate-400">({d[valueKey]})</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
