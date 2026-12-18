import React, { useEffect, useRef, useState } from 'react';
import { cn } from '../../../utils/cn';

// Grouped bars (Received vs Dispensed) per day. Plain HTML/CSS so labels stay
// crisp at any width; used by the Dashboard and Reports.
export const RECEIVED_BG = 'bg-[#1E3A5F]';
export const DISPENSED_BG = 'bg-teal-500';

export const ChartLegend = ({ className }) => (
  <div className={cn('flex items-center gap-4 text-xs text-slate-600', className)}>
    <span className="flex items-center gap-1.5"><span className={cn('w-2.5 h-2.5 rounded-sm', RECEIVED_BG)} aria-hidden="true" />Received</span>
    <span className="flex items-center gap-1.5"><span className={cn('w-2.5 h-2.5 rounded-sm', DISPENSED_BG)} aria-hidden="true" />Dispensed</span>
  </div>
);

// Top of scale with headroom; only three gridlines (0, middle, top).
const scale = (max) => {
  const top = max <= 2 ? max + 1 : Math.ceil((max * 1.2) / 2) * 2;
  return { top, ticks: [top, top / 2, 0] };
};

const label = (d, n, i) => {
  if (n === 1) return { top: 'Today', bottom: d.date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) };
  if (n <= 14) return { top: d.date.toLocaleDateString('en-IN', { weekday: 'short' }), bottom: String(d.date.getDate()) };
  const every = n <= 31 ? 5 : 10;
  return i % every === 0 || i === n - 1 ? { top: d.date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }), bottom: '' } : null;
};

export const DispensingChart = ({ data, height = 'h-36' }) => {
  const [active, setActive] = useState(null);
  const scrollRef = useRef(null);
  const n = data.length;
  const dense = n > 14;
  const max = Math.max(0, ...data.flatMap((d) => [d.received, d.dispensed]));
  const { top, ticks } = scale(max);
  const barW = dense ? 'w-[4px] sm:w-[6px]' : n === 1 ? 'w-10' : 'w-3 sm:w-4';
  const hovered = active !== null ? data[active] : null;
  const total = data.reduce((t, d) => ({ r: t.r + d.received, s: t.s + d.dispensed }), { r: 0, s: 0 });

  // When the chart scrolls (many days on a small screen), start at the latest days.
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollLeft = scrollRef.current.scrollWidth;
  }, [n]);

  return (
    <div ref={scrollRef} className={cn('pt-2', dense && 'overflow-x-auto')}>
      <div className={cn('relative', dense && (n > 31 ? 'min-w-[900px]' : 'min-w-[520px]'))}>
        <div className="flex">
          <div className={cn('sticky left-0 z-[1] bg-white w-6 shrink-0 flex flex-col justify-between text-[11px] text-slate-500 tabular-nums text-right pr-1.5 -mt-[7px]', height)} aria-hidden="true">
            {ticks.map((t) => <span key={t} className="leading-[14px]">{Number.isInteger(t) ? t : ''}</span>)}
          </div>
          <div
            className={cn('relative flex-1 border-b border-slate-300', height)}
            role="img"
            aria-label={`${total.r} prescriptions received and ${total.s} dispensed over ${n} day${n === 1 ? '' : 's'}`}
          >
            <div className="absolute inset-x-0 top-0 border-t border-slate-100" aria-hidden="true" />
            <div className="absolute inset-x-0 top-1/2 border-t border-slate-100" aria-hidden="true" />
            <div className="absolute inset-0 flex">
              {data.map((d, i) => (
                <div
                  key={d.key}
                  tabIndex={0}
                  onMouseEnter={() => setActive(i)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  aria-label={`${d.date.toDateString()}: ${d.received} received, ${d.dispensed} dispensed`}
                  className={cn('relative flex-1 flex items-end justify-center gap-[3px] outline-none rounded-sm focus-visible:ring-2 focus-visible:ring-teal-500/50', active === i && 'bg-slate-50')}
                >
                  {['received', 'dispensed'].map((k) => (
                    <div
                      key={k}
                      className={cn('relative rounded-t-[2px]', barW, k === 'received' ? RECEIVED_BG : DISPENSED_BG)}
                      style={{ height: `${(d[k] / top) * 100}%`, minHeight: d[k] > 0 ? 2 : 0 }}
                    >
                      {!dense && d[k] > 0 && (
                        <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-[10px] font-semibold text-slate-600 tabular-nums">{d[k]}</span>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
            {max === 0 && <div className="absolute inset-0 flex items-center justify-center text-[13px] text-slate-500">No prescriptions in this period</div>}
            {hovered && (
              <div
                className="absolute z-10 -translate-x-1/2 top-0 pointer-events-none rounded-md bg-[#0F2A44] text-white text-xs px-2.5 py-2 shadow-lg whitespace-nowrap"
                style={{ left: `${Math.min(88, Math.max(12, ((active + 0.5) / n) * 100))}%` }}
              >
                <div className="font-semibold mb-1">{hovered.date.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' })}</div>
                <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm bg-[#8FB3DE]" />Received<span className="font-semibold ml-auto pl-3 tabular-nums">{hovered.received}</span></div>
                <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm bg-teal-400" />Dispensed<span className="font-semibold ml-auto pl-3 tabular-nums">{hovered.dispensed}</span></div>
              </div>
            )}
          </div>
        </div>
        <div className="flex pl-6 mt-1.5" aria-hidden="true">
          {data.map((d, i) => {
            const l = label(d, n, i);
            return (
              <div key={d.key} className="flex-1 text-center leading-tight min-w-0">
                {l && <div className="text-[11px] font-medium text-slate-600 whitespace-nowrap">{l.top}</div>}
                {l && l.bottom && <div className="text-[10px] text-slate-500">{l.bottom}</div>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
