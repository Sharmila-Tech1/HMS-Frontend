import React, { useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { pharmacyService } from '../services/pharmacyService';
import { PageHeader, Select, Button } from '../components/PharmacyUI';
import { downloadCsv } from '../utils/csv';
import { HorizontalBarList } from '../components/PharmacyCharts';
import { DispensingChart, ChartLegend } from '../components/DispensingChart';
import { formatCurrency } from '../utils/pharmacyHelpers';
import { cn } from '../../../utils/cn';

// Every figure comes from the Reports APIs (/pharmacy-reports/...). "Expiring within 30 days"
// is counted by the Inventory API, exactly like the Dashboard, so both pages agree.
// A figure still loading, or whose API failed, shows "—" — never a made-up 0.

const RANGES = ['Today', '7 Days', '30 Days', '3 Months', 'Custom'];
const RANGE_DAYS = { Today: 1, '7 Days': 7, '30 Days': 30, '3 Months': 90 };
const NAVY = 'text-[#0F2A44]';
const NA = '—';
const reportsApi = pharmacyService.reports;
const dateCls = 'px-3 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/40';

const shortDate = (iso, withYear) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', ...(withYear ? { year: 'numeric' } : {}) });

const Panel = ({ title, subtitle, action, children, className }) => (
  <section className={cn('bg-white rounded-xl border border-slate-200 p-4 sm:p-5 min-w-0', className)}>
    <div className="flex items-start justify-between gap-3">
      <div>
        <h3 className={cn('text-sm font-semibold', NAVY)}>{title}</h3>
        {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
      </div>
      {action}
    </div>
    <div className="mt-4">{children}</div>
  </section>
);

export const Reports = () => {
  const [range, setRange] = useState('7 Days');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  // The API query for the selected range: the last N days, or the custom dates (both days included, max 365 days apart).
  const { params, rangeError } = useMemo(() => {
    if (range !== 'Custom') return { params: { days: RANGE_DAYS[range] } };
    if (!customFrom || !customTo) return { rangeError: 'Choose a start and end date.' };
    if (customFrom > customTo) return { rangeError: 'Start date must be on or before the end date.' };
    if ((new Date(customTo) - new Date(customFrom)) / 86400000 > 365) return { rangeError: 'Choose a range of one year or less.' };
    return { params: { fromDate: customFrom, toDate: customTo } };
  }, [range, customFrom, customTo]);
  const paramsKey = JSON.stringify(params || null);
  // Local date as YYYY-MM-DD: the Custom range can't run past today.
  const today = new Date().toLocaleDateString('en-CA');

  // null = still loading, or the API failed.
  const [summary, setSummary] = useState(null);
  const [series, setSeries] = useState(null);
  const [top, setTop] = useState(null);
  const [stock, setStock] = useState(null);
  const [monthly, setMonthly] = useState(null);
  const [expiringSoon, setExpiringSoon] = useState(null);

  // Figures for the selected range.
  useEffect(() => {
    if (!params) return undefined;
    let stale = false;
    const load = (call, set) => { set(null); call(params).then((v) => { if (!stale) set(v); }).catch(() => {}); };
    load(reportsApi.summary, setSummary);
    load(reportsApi.dispensingTrend, setSeries);
    load((p) => reportsApi.topMedicines({ ...p, top: 6 }), setTop);
    load(reportsApi.stockMovement, setStock);
    return () => { stale = true; };
  }, [paramsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Not tied to the range: purchase spending for the last 6 months, and medicines expiring soon.
  useEffect(() => {
    let stale = false;
    reportsApi.purchaseSpending(6)
      .then((rows) => {
        if (stale) return;
        setMonthly(rows.map((r) => ({ key: r.monthStart, label: new Date(`${r.monthStart}T00:00:00`).toLocaleDateString('en-IN', { month: 'short' }), amount: r.amount })));
      })
      .catch(() => {});
    pharmacyService.inventory.medicines({ status: 'Expiring Soon', pageNumber: 1, pageSize: 1 })
      .then((r) => { if (!stale) setExpiringSoon(r.total); })
      .catch(() => {});
    return () => { stale = true; };
  }, []);
  const monthlyMax = Math.max(0, ...(monthly || []).map((m) => m.amount));

  const rangeLabel = range === 'Custom' ? (rangeError ? '' : `${shortDate(customFrom)} – ${shortDate(customTo, true)}`) : range === 'Today' ? 'today' : `last ${range.toLowerCase()}`;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports & Analytics"
        subtitle="Dispensing, inventory and procurement for the selected period."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select value={range} onChange={setRange} className="w-36" label="Date range" options={RANGES.map((r) => ({ value: r, label: r }))} />
            {range === 'Custom' && (
              <>
                <input type="date" aria-label="From date" value={customFrom} max={customTo || today} onChange={(e) => setCustomFrom(e.target.value)} className={dateCls} />
                <span className="text-sm text-slate-500">to</span>
                <input type="date" aria-label="To date" value={customTo} min={customFrom || undefined} max={today} onChange={(e) => setCustomTo(e.target.value)} className={dateCls} />
              </>
            )}
          </div>
        }
      />

      {rangeError ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
          <p className={cn('text-sm font-semibold', NAVY)}>Select a date range</p>
          <p className="text-xs text-slate-600 mt-1" role="alert">{rangeError}</p>
        </div>
      ) : (
        <>
          {/* Summary strip */}
          <section className="bg-white rounded-xl border border-slate-200 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 xl:divide-x divide-slate-200">
            {[
              { label: 'Prescriptions received', value: summary ? summary.received : NA, sub: rangeLabel },
              { label: 'Prescriptions dispensed', value: summary ? summary.dispensed : NA, sub: rangeLabel },
              { label: 'Purchase spending', value: summary ? formatCurrency(summary.spending) : NA, sub: `Goods received, ${rangeLabel}` },
              { label: 'Stock written off', value: stock ? `${stock.writtenOff} units` : NA, sub: 'Expired, damaged, lost' },
              { label: 'Expiring within 30 days', value: expiringSoon == null ? NA : `${expiringSoon} medicine${expiringSoon === 1 ? '' : 's'}`, sub: 'Dispense first or return to supplier' },
            ].map((m) => (
              <div key={m.label} className="px-4 py-3.5">
                <div className="text-xs font-medium text-slate-600">{m.label}</div>
                <div className={cn('text-[22px] font-semibold tabular-nums leading-tight mt-1', NAVY)}>{m.value}</div>
                <div className="text-xs text-slate-500 mt-0.5">{m.sub}</div>
              </div>
            ))}
          </section>

          <div className="grid lg:grid-cols-2 gap-4">
            <Panel title="Prescription & dispensing" subtitle={`Prescriptions per day, ${rangeLabel}`}>
              <ChartLegend className="mb-1" />
              <DispensingChart data={series || []} />
            </Panel>

            <Panel title="Purchase spending" subtitle="Value of goods received, by month of receipt (last 6 months)">
              {!monthly ? (
                <p className="text-sm text-slate-500 py-8 text-center">{NA}</p>
              ) : monthlyMax === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">No goods received in the last 6 months.</p>
              ) : (
                <div className="flex items-end gap-3 h-40">
                  {monthly.map((m) => (
                    <div key={m.key} className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 min-w-0">
                      <span className="text-[11px] font-medium text-slate-700 tabular-nums whitespace-nowrap">{m.amount ? formatCurrency(m.amount) : '—'}</span>
                      <div className="w-full max-w-[34px] rounded-t bg-[#1E3A5F]" style={{ height: `${(m.amount / monthlyMax) * 75}%`, minHeight: m.amount ? 2 : 0 }} />
                      <span className="text-xs text-slate-600">{m.label}</span>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            <Panel title="Top dispensed medicines" subtitle={`Units dispensed, ${rangeLabel}`} action={top?.length > 0 && <Button size="sm" variant="ghost" icon={Download} onClick={() => downloadCsv(`top-dispensed-${new Date().toISOString().slice(0, 10)}.csv`, top.map((t) => ({ Medicine: t.name, 'Units dispensed': t.qty })))}>CSV</Button>}>
              {!top ? <p className="text-sm text-slate-500 py-6 text-center">{NA}</p>
                : top.length ? <HorizontalBarList items={top} /> : <p className="text-sm text-slate-500 py-6 text-center">No medicines dispensed in this period.</p>}
            </Panel>

            <Panel title="Stock movement" subtitle={`Units, ${rangeLabel}`}>
              <dl className="divide-y divide-slate-100">
                {[
                  ['Received from suppliers', stock?.received, 'text-emerald-700', '+'],
                  ['Dispensed to patients', stock?.dispensed, 'text-slate-900', '−'],
                  ['Written off (expired, damaged, lost)', stock?.writtenOff, 'text-rose-700', '−'],
                  ['Returned to stock', stock?.returned, 'text-emerald-700', '+'],
                  ['Returned to suppliers', stock?.toSupplier, 'text-slate-900', '−'],
                ].map(([label, value, tone, sign]) => (
                  <div key={label} className="flex items-center justify-between py-2.5 text-sm">
                    <dt className="text-slate-700">{label}</dt>
                    <dd className={cn('font-semibold tabular-nums', value ? tone : 'text-slate-500')}>{value == null ? NA : value ? `${sign}${value}` : '0'}</dd>
                  </div>
                ))}
              </dl>
            </Panel>
          </div>

        </>
      )}
    </div>
  );
};
