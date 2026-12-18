import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText, PackageCheck, CalendarClock, ChevronRight, CheckCircle2, PackagePlus,
  SlidersHorizontal, ClipboardList, Undo2, ArrowLeftRight, Activity, Clock, AlertTriangle,
} from 'lucide-react';

// Every dashboard block is its own card, separated by whitespace.
const CARD = 'bg-white rounded-xl border border-slate-200 shadow-sm';
import { usePharmacyStore } from '../store/pharmacyStore';
import { pharmacyService } from '../services/pharmacyService';
import { Skeleton } from '../components/PharmacyUI';
import { DispensingChart, ChartLegend } from '../components/DispensingChart';
import { fetchLowStock } from './Inventory';
import { daysUntil } from '../utils/date';
import { cn } from '../../../utils/cn';
import { useAuth } from '../../../features/auth/hooks/useAuth';
import { getUserDisplayName } from '../../../utils/format.jsx';

// Data sources:
// - Overview cards, Inventory health and Needs attention: the real APIs (Prescriptions,
//   Inventory, Stock Alerts) — counted the same way as those pages, so the numbers match.
// - Prescription & Dispensing chart: Reports API (dispensing-trend, last N days).
// - Recent activity: Activity log API (GET /pharmacy-activity, latest 5).

const BASE = '/portal/pharmacist';
const NAVY = 'text-[#0F2A44]';
const MAX_ATTENTION = 5;

// Actionable issues only, most urgent first. Stock problems are the Stock Alerts API rows
// (GET /pharmacy-stock-alerts); one row per medicine and problem (the soonest-expiring batch).
function buildAttention(alerts, prescriptions) {
  const items = [];
  const seen = new Set();
  [...alerts].sort((a, b) => Number(a.DaysToExpiry ?? 0) - Number(b.DaysToExpiry ?? 0)).forEach((a) => {
    const unit = a.Unit || 'units';
    const stockLink = { to: `${BASE}/inventory`, state: { focusId: a.MedicineId }, cta: 'View inventory' };
    const add = (item) => { if (!seen.has(item.id)) { seen.add(item.id); items.push({ title: a.MedicineName, ...stockLink, ...item }); } };
    if (a.AlertType === 'OUT_OF_STOCK') add({ id: `oos-${a.MedicineId}`, rank: 0, tone: 'critical', label: 'Out of stock', detail: `0 ${unit} available · Reorder level ${a.ReorderLevel}` });
    if (a.AlertType === 'EXPIRED') add({ id: `exp-${a.MedicineId}`, rank: 1, tone: 'critical', label: 'Expired stock', detail: `${a.ExpiredQuantity != null ? `${a.ExpiredQuantity} ${unit} ` : ''}expired — remove from stock` });
    if (a.AlertType === 'LOW_STOCK') add({ id: `low-${a.MedicineId}`, rank: 3, tone: 'warning', label: 'Low stock', detail: `${a.AvailableQuantity} ${unit} remaining · Reorder at ${a.ReorderLevel}` });
    if (a.AlertType === 'EXPIRING_SOON') {
      const days = Number(a.DaysToExpiry);
      add({ id: `soon-${a.MedicineId}`, rank: 4, sort: days, tone: 'warning', label: 'Expiring soon', detail: days === 0 ? 'Expires today' : `Expires in ${days} day${days === 1 ? '' : 's'}` });
    }
  });
  // `prescriptions` is the dispensing queue from the API (already only the pending ones).
  prescriptions.forEach((p) => {
    const urgent = p.priority === 'Emergency';
    const age = -daysUntil(p.date);
    items.push({
      id: `rx-${p.id}`, rank: urgent ? 2 : 5, sort: -age, tone: urgent ? 'warning' : 'info',
      label: urgent ? `${p.priority} · pending` : 'Pending dispensing',
      title: `${p.id} · ${p.patientName}`,
      detail: `${p.status === 'Partially Dispensed' ? 'Balance pending' : 'Waiting for dispensing'} · ${p.itemCount} medicine${p.itemCount === 1 ? '' : 's'} · ${age === 0 ? 'today' : `${age}d ago`}`,
      to: `${BASE}/prescriptions`, state: { focusId: p.key }, cta: 'Open prescription',
    });
  });
  return items.sort((a, b) => a.rank - b.rank || (a.sort ?? 0) - (b.sort ?? 0));
}

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

const formatWhen = (iso) => {
  const ago = -daysUntil(iso);
  // Date-only values (no time recorded) show just the day, not a made-up time.
  const time = iso.length > 10 ? `, ${new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}` : '';
  if (ago === 0) return `Today${time}`;
  if (ago === 1) return `Yesterday${time}`;
  return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
};

const pad = (n) => (typeof n === 'number' ? String(n).padStart(2, '0') : n);
// Shown instead of a count when its API call failed, so a failure never looks like "0".
const NA = '—';

const SectionTitle = ({ children, right }) => (
  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-3">
    <h3 className={cn('text-sm font-semibold', NAVY)}>{children}</h3>
    {right}
  </div>
);

const LinkButton = ({ onClick, children, className }) => (
  <button type="button" onClick={onClick} className={cn('group inline-flex items-center gap-0.5 text-xs font-semibold text-teal-700 hover:text-teal-800 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/50 whitespace-nowrap', className)}>
    {children} <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
  </button>
);

const RANGES = [
  { id: 1, label: 'Today' },
  { id: 7, label: '7 Days' },
  { id: 30, label: '30 Days' },
];

const HEALTH = [
  { status: 'In Stock', label: 'In stock', color: '#059669', dot: 'bg-emerald-600' },
  { status: 'Low Stock', label: 'Low stock', color: '#D97706', dot: 'bg-amber-600' },
  { status: 'Expiring Soon', label: 'Expiring', color: '#FBBF24', dot: 'bg-amber-400' },
  { status: 'Out of Stock', label: 'Out of stock', color: '#E11D48', dot: 'bg-rose-600' },
  { status: 'Expired', label: 'Expired', color: '#9F1239', dot: 'bg-rose-800' },
];

const Donut = ({ counts, total }) => {
  const r = 15.9155;
  let offset = 0;
  return (
    <div className="relative w-24 h-24 shrink-0">
      <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90" role="img" aria-label={`Inventory: ${HEALTH.map((h) => `${counts[h.status] || 0} ${h.label}`).join(', ')}`}>
        <circle cx="18" cy="18" r={r} fill="none" stroke="#F1F5F9" strokeWidth="3.4" />
        {total > 0 && HEALTH.map((h) => {
          const pct = ((counts[h.status] || 0) / total) * 100;
          if (!pct) return null;
          const el = <circle key={h.status} cx="18" cy="18" r={r} fill="none" stroke={h.color} strokeWidth="3.4" strokeDasharray={`${pct} ${100 - pct}`} strokeDashoffset={-offset} />;
          offset += pct;
          return el;
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={cn('text-xl font-semibold leading-none tabular-nums', NAVY)}>{total}</span>
        <span className="text-[11px] text-slate-500 mt-0.5">medicines</span>
      </div>
    </div>
  );
};

const TONE_LABEL = { critical: 'text-rose-700', warning: 'text-amber-700', info: 'text-slate-600' };
const TONE_DOT = { critical: 'bg-rose-600', warning: 'bg-amber-500', info: 'bg-slate-400' };

const ACTIVITY_ICON = {
  dispensed: PackageCheck, received: PackagePlus, stock_adjusted: SlidersHorizontal, po_created: ClipboardList,
  returned: Undo2, prescription_received: FileText, prescription_status: FileText, expiry_alert: CalendarClock, transfer: ArrowLeftRight,
  medicine_updated: SlidersHorizontal,
};

export const Dashboard = () => {
  const navigate = useNavigate();
  const profile = usePharmacyStore((s) => s.profile);
  const { user } = useAuth();
  const firstName = (profile?.firstName || getUserDisplayName(user)).split(/[\s.@_]/)[0];
  // Prescription counts and the pending queue: Prescriptions API.
  // Inventory health: Inventory API, counted exactly like the Inventory page cards.
  // Stock problems in Needs attention: Stock Alerts API.
  const [rxSummary, setRxSummary] = useState({});
  const [queue, setQueue] = useState([]);
  const [health, setHealth] = useState({ total: 0 });
  const [alerts, setAlerts] = useState([]);
  // Which API calls failed: rx (summary), queue, health, alerts.
  const [failed, setFailed] = useState({});
  useEffect(() => {
    let stale = false;
    const fail = (key) => () => { if (!stale) setFailed((f) => ({ ...f, [key]: true })); };
    pharmacyService.prescriptions.summary().then((s) => { if (!stale) setRxSummary(s); }).catch(fail('rx'));
    pharmacyService.prescriptions.list({ queueOnly: true, pageSize: 0 }).then(({ rows }) => { if (!stale) setQueue(rows); }).catch(fail('queue'));
    const countOf = (status) => pharmacyService.inventory.medicines({ status, pageNumber: 1, pageSize: 1 }).then((r) => r.total);
    Promise.all([countOf(), countOf('In Stock'), fetchLowStock({}).then((rows) => rows.length), countOf('Expiring Soon'), countOf('Out of Stock'), countOf('Expired')])
      .then(([total, inStock, low, expiring, out, expired]) => {
        if (!stale) setHealth({ total, 'In Stock': inStock, 'Low Stock': low, 'Expiring Soon': expiring, 'Out of Stock': out, Expired: expired });
      })
      .catch(fail('health'));
    pharmacyService.stockAlerts.list().then(({ rows }) => { if (!stale) setAlerts(rows); }).catch(fail('alerts'));
    return () => { stale = true; };
  }, []);
  const count = (...keys) => keys.map((k) => rxSummary[k]).find((v) => v != null);
  const isLoading = usePharmacyStore((s) => s.isLoading);
  const [range, setRange] = useState(7);
  const go = (to, state) => navigate(to, state ? { state } : undefined);

  // Chart: prescriptions received / dispensed per day for the chosen range. null = loading or failed.
  const [series, setSeries] = useState(null);
  useEffect(() => {
    let stale = false;
    setSeries(null);
    pharmacyService.reports.dispensingTrend({ days: range }).then((rows) => { if (!stale) setSeries(rows); }).catch(() => {});
    return () => { stale = true; };
  }, [range]);
  const totals = (series || []).reduce((t, d) => ({ received: t.received + d.received, dispensed: t.dispensed + d.dispensed }), { received: 0, dispensed: 0 });

  const overview = [
    { value: failed.rx ? NA : Number(count('ReceivedToday', 'receivedToday') ?? 0), label: 'Prescriptions', sub: 'received today', icon: FileText, tint: 'bg-sky-50 text-sky-700', onClick: () => go(`${BASE}/prescriptions`, { dateRange: 'Today' }) },
    { value: failed.rx && failed.queue ? NA : Number(count('PendingCount', 'pendingCount') ?? queue.length), label: 'Pending', sub: 'to dispense', icon: Clock, tint: 'bg-indigo-50 text-indigo-700', onClick: () => go(`${BASE}/dispensing`) },
    { value: failed.rx ? NA : Number(count('DispensedToday', 'dispensedToday') ?? 0), label: 'Dispensed', sub: 'today', icon: PackageCheck, tint: 'bg-teal-50 text-teal-700', onClick: () => go(`${BASE}/prescriptions`, { status: 'Dispensed' }) },
    { value: failed.health ? NA : health['Low Stock'] || 0, label: 'Low stock', sub: 'below reorder level', warn: true, icon: AlertTriangle, tint: 'bg-amber-50 text-amber-700', onClick: () => go(`${BASE}/inventory`, { status: 'Low Stock' }) },
    { value: failed.health ? NA : health['Expiring Soon'] || 0, label: 'Expiring', sub: 'within 30 days', warn: true, icon: CalendarClock, tint: 'bg-amber-50 text-amber-700', onClick: () => go(`${BASE}/inventory`, { status: 'Expiring Soon' }) },
  ];

  const attention = useMemo(() => buildAttention(alerts, queue), [alerts, queue]);
  const critical = attention.filter((a) => a.tone === 'critical').length;
  const toReview = attention.length - critical;
  // "All clear" only when both sources actually loaded.
  const attentionUnknown = attention.length === 0 && (failed.alerts || failed.queue);
  const scrollToAttention = () => document.getElementById('needs-attention')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const indicatorCls = 'inline-flex items-center gap-1.5 rounded px-1 -mx-1 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/50';
  // Latest 5 activities (the API returns newest first). null = loading or failed.
  const [recent, setRecent] = useState(null);
  useEffect(() => {
    let stale = false;
    pharmacyService.activity.list({ pageNumber: 1, pageSize: 5 }).then((r) => { if (!stale) setRecent(r.rows); }).catch(() => {});
    return () => { stale = true; };
  }, []);

  if (isLoading) {
    return (
      <div className="space-y-5" aria-busy="true" aria-label="Loading dashboard">
        <Skeleton className="h-11 w-72" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h2 className={cn('text-xl sm:text-2xl font-semibold tracking-tight', NAVY)}>{greeting()}, {firstName}</h2>
          <p className="text-sm text-slate-500 mt-0.5">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
        </div>
        <div className="flex items-center gap-2 text-[13px] text-slate-600">
          <span className="font-medium text-slate-700">Main Pharmacy</span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          {attentionUnknown ? (
            <span className="text-slate-500">{NA}</span>
          ) : attention.length === 0 ? (
            <span className="inline-flex items-center gap-1.5 text-emerald-700"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden="true" />All clear</span>
          ) : (
            // Two separate buttons, so hovering one highlights only that one.
            <span className="inline-flex items-center gap-1.5">
              {critical > 0 && <>
                <button type="button" onClick={scrollToAttention} className={indicatorCls}>
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-600" aria-hidden="true" /><span className="text-rose-700 font-medium">{critical} critical</span>
                </button>
                <span className="text-slate-300" aria-hidden="true">·</span>
              </>}
              <button type="button" onClick={scrollToAttention} className={indicatorCls}>
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" aria-hidden="true" />{toReview} to review
              </button>
            </span>
          )}
        </div>
      </div>

      {/* Today's overview — five separate cards */}
      <section aria-labelledby="overview-title">
        <h3 id="overview-title" className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Today's overview</h3>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
          {overview.map((m, i) => (
            <button
              key={m.label}
              type="button"
              onClick={m.onClick}
              className={cn(CARD, 'group text-left p-4 transition hover:border-teal-300 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/50', i === overview.length - 1 && 'col-span-2 lg:col-span-1')}
            >
              <div className="flex items-start justify-between gap-2">
                <div className={cn('text-[28px] font-semibold leading-none tabular-nums tracking-tight', m.warn && m.value > 0 ? 'text-amber-700' : NAVY)}>{pad(m.value)}</div>
                <span className={cn('w-8 h-8 rounded-lg flex items-center justify-center shrink-0', m.tint)} aria-hidden="true"><m.icon className="w-4 h-4" /></span>
              </div>
              <div className="mt-3 text-[13px] font-semibold text-slate-800 group-hover:text-teal-800">{m.label}</div>
              <div className="text-xs text-slate-500">{m.sub}</div>
            </button>
          ))}
        </div>
      </section>

      {/* Workload + inventory health — two cards */}
      <section className="grid lg:grid-cols-[1fr_320px] gap-4">
        <div className={cn(CARD, 'p-4 sm:p-5 min-w-0')}>
          <SectionTitle
            right={
              <div className="flex items-center gap-3">
                <div role="group" aria-label="Time range" className="inline-flex rounded-md border border-slate-200 p-0.5">
                  {RANGES.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      aria-pressed={range === r.id}
                      onClick={() => setRange(r.id)}
                      className={cn('px-2.5 py-1 text-xs font-semibold rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/50', range === r.id ? 'bg-[#0F2A44] text-white' : 'text-slate-600 hover:bg-slate-50')}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
                <LinkButton onClick={() => go(`${BASE}/prescriptions`)}>View details</LinkButton>
              </div>
            }
          >
            Prescription &amp; Dispensing
          </SectionTitle>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <ChartLegend />
            <p className="text-xs text-slate-500">
              <span className={cn('font-semibold', NAVY)}>{series ? totals.received : NA}</span> received · <span className={cn('font-semibold', NAVY)}>{series ? totals.dispensed : NA}</span> dispensed {range === 1 ? 'today' : `in ${range} days`}
            </p>
          </div>
          <DispensingChart data={series || []} />
        </div>

        <div className={cn(CARD, 'p-4 sm:p-5')}>
          <SectionTitle>Inventory health</SectionTitle>
          <div className="flex items-center gap-5">
            <Donut counts={health} total={health.total} />
            <ul className="flex-1 min-w-0 -my-1">
              {HEALTH.map((h) => (
                <li key={h.status}>
                  <button type="button" onClick={() => go(`${BASE}/inventory`, { status: h.status })} className="w-full flex items-center gap-2 rounded px-1.5 py-1 text-[13px] text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/50">
                    <span className={cn('w-2 h-2 rounded-sm shrink-0', h.dot)} aria-hidden="true" />
                    <span className={cn('w-5 text-right font-semibold tabular-nums', NAVY)}>{failed.health ? NA : health[h.status] || 0}</span>
                    <span className="truncate">{h.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-[11px] text-slate-500 mt-3">Each medicine is counted once, by its most urgent status.</p>
        </div>
      </section>

      {/* Needs attention + recent activity — two cards */}
      <section className="grid lg:grid-cols-[1fr_360px] gap-4">
        <div id="needs-attention" className={cn(CARD, 'p-4 sm:p-5 min-w-0 scroll-mt-24')}>
          <SectionTitle right={attention.length > MAX_ATTENTION ? <span className="text-xs text-slate-500">Top {MAX_ATTENTION} of {attention.length}</span> : null}>
            Needs attention
          </SectionTitle>
          {attentionUnknown ? (
            <p className="py-6 text-[13px] text-slate-500">Could not load. Refresh the page to try again.</p>
          ) : attention.length === 0 ? (
            <p className="flex items-center gap-2 py-6 text-[13px] font-medium text-emerald-700"><CheckCircle2 className="w-4 h-4" /> All pharmacy operations are up to date</p>
          ) : (
            <>
              <ul className="divide-y divide-slate-100 border-y border-slate-100">
                {attention.slice(0, MAX_ATTENTION).map((a) => (
                  <li key={a.id}>
                    <button type="button" onClick={() => go(a.to, a.state)} className="group w-full grid grid-cols-[1fr_auto] sm:grid-cols-[150px_1fr_auto] items-center gap-x-4 gap-y-0.5 px-1 py-2.5 text-left hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-500/50">
                      <span className={cn('col-span-2 sm:col-span-1 flex items-center gap-2 text-xs font-semibold', TONE_LABEL[a.tone])}>
                        <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', TONE_DOT[a.tone])} aria-hidden="true" />{a.label}
                      </span>
                      <span className="min-w-0">
                        <span className={cn('block text-[13.5px] font-semibold truncate', NAVY)}>{a.title}</span>
                        <span className="block text-xs text-slate-500 truncate">{a.detail}</span>
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-teal-700 whitespace-nowrap">
                        <span className="hidden sm:inline">{a.cta}</span> <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-x-5 gap-y-1 mt-3">
                <LinkButton onClick={() => go(`${BASE}/alerts`)}>All stock alerts</LinkButton>
                <LinkButton onClick={() => go(`${BASE}/dispensing`)}>Dispensing queue</LinkButton>
              </div>
            </>
          )}
        </div>

        <div className={cn(CARD, 'p-4 sm:p-5')}>
          <SectionTitle right={<LinkButton onClick={() => go(`${BASE}/audit`)}>View all</LinkButton>}>Recent activity</SectionTitle>
          {!recent ? (
            <p className="text-[13px] text-slate-500 py-6">{NA}</p>
          ) : recent.length === 0 ? (
            <p className="text-[13px] text-slate-500 py-6">No activity recorded yet.</p>
          ) : (
            <ul className="space-y-3">
              {recent.map((a) => {
                const Icon = ACTIVITY_ICON[a.type] || Activity;
                return (
                  <li key={a.id} className="flex items-start gap-2.5">
                    <Icon className="w-4 h-4 mt-0.5 text-slate-500 shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-[13px] text-slate-700 leading-snug">{a.message}</p>
                      {a.timestamp && <p className="text-xs text-slate-500 mt-0.5">{formatWhen(a.timestamp)}</p>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
};
