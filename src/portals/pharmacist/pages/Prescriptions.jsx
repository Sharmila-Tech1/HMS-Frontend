import React, { useEffect, useRef, useState } from 'react';
import { formatPersonName, formatDoctorDisplayName } from '../../../utils/format.jsx';
import { createPortal } from 'react-dom';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  ClipboardCheck, PackageCheck, PauseCircle, PlayCircle, Printer, MoreHorizontal, Ban, AlertTriangle,
  User, Stethoscope, Pill,
} from 'lucide-react';
import { pharmacyService, apiErrorMessage } from '../services/pharmacyService';
import { useToast } from '../components/Toast';
import { Drawer, ConfirmDialog } from '../components/Overlay';
import { PageHeader, SearchInput, Select, Table, THead, Th, Tr, Td, StatusBadge, EmptyState, Button, FilterChip, PackOnlyBadge } from '../components/PharmacyUI';
import { formatDate } from '../utils/date';
import { cn } from '../../../utils/cn';
import { printPrescription } from '../utils/print';
import { unitPlural } from './Inventory';

const rxApi = pharmacyService.prescriptions;

const STATUSES = ['New', 'Pending Review', 'Partially Dispensed', 'Dispensed', 'Cancelled', 'On Hold'];
const PRIORITIES = ['Emergency', 'Normal', 'Low'];
// A prescription without a priority (e.g. from the doctor) counts as Normal until the pharmacist changes it.
const priorityOf = (rx) => rx.priority || 'Normal';
const DATE_RANGES = ['All', 'Today', '7 Days', '30 Days'];
const NOT_DISPENSABLE = ['Dispensed', 'Cancelled', 'On Hold'];

// ---------------------------------------------------------------------------
// Small presentational pieces
// ---------------------------------------------------------------------------

// Normal / Low priority read as plain text so Emergency stands out.
const Priority = ({ priority }) =>
  priority === 'Emergency' ? (
    <StatusBadge status={priority} />
  ) : (
    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 whitespace-nowrap">{priority} priority</span>
  );

// Priority dropdown while the prescription is still waiting (Emergency in red);
// finished ones (Dispensed / Cancelled) just show it, since priority no longer matters.
const PriorityPicker = ({ rx, onChange }) =>
  ['Dispensed', 'Cancelled'].includes(rx.status) ? (
    <Priority priority={priorityOf(rx)} />
  ) : (
    <select
      value={priorityOf(rx)}
      onChange={(e) => onChange(rx, e.target.value)}
      onClick={(e) => e.stopPropagation()}
      aria-label={`Priority of ${rx.id}`}
      className={cn(
        'text-[11px] font-semibold uppercase tracking-wide rounded-md border px-1.5 py-1 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/50',
        priorityOf(rx) === 'Emergency' ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-slate-200 bg-white text-slate-600'
      )}
    >
      {PRIORITIES.map((p) => <option key={p} value={p}>{p} priority</option>)}
    </select>
  );

const SectionLabel = ({ icon: Icon, children, right }) => (
  <div className="flex items-center justify-between mb-2.5">
    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
      {Icon && <Icon className="w-3.5 h-3.5" />}
      {children}
    </div>
    {right}
  </div>
);

const KV = ({ label, children }) => (
  <div className="min-w-0">
    <dt className="text-[11px] font-medium text-slate-500">{label}</dt>
    <dd className="text-sm text-slate-900 mt-0.5">{children}</dd>
  </div>
);

// Row "more" menu: same actions and rules as before, rendered in a portal so
// the table's scroll container never clips it.
const RowMenu = ({ rx, onReview, onHold, onResume, onPrint, onCancel }) => {
  const [pos, setPos] = useState(null);
  const btnRef = useRef(null);
  const menuRef = useRef(null);
  const onHoldStatus = rx.status === 'On Hold';
  const canReview = rx.status === 'New';
  const canHold = !['Dispensed', 'Cancelled', 'On Hold'].includes(rx.status);
  const canCancel = !['Dispensed', 'Cancelled'].includes(rx.status);

  const place = () => {
    const r = btnRef.current.getBoundingClientRect();
    const height = 4 * 38 + 12;
    const top = r.bottom + 4 + height > window.innerHeight ? r.top - 4 - height : r.bottom + 4;
    setPos({ top, right: window.innerWidth - r.right });
  };

  const open = !!pos;
  useEffect(() => {
    if (!open) return undefined;
    const close = () => setPos(null);
    const onDown = (e) => {
      if (!menuRef.current?.contains(e.target) && !btnRef.current?.contains(e.target)) close();
    };
    const onKey = (e) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', onDown);
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', close);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = (fn) => () => { setPos(null); fn(); };
  const item = 'w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-left disabled:opacity-40 disabled:cursor-not-allowed';

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={() => (pos ? setPos(null) : place())}
        aria-label="More actions"
        title="More actions"
        aria-haspopup="menu"
        aria-expanded={open}
        className={cn('inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/40', open && 'bg-slate-100 text-slate-800')}
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>
      {open &&
        createPortal(
          <div ref={menuRef} role="menu" style={{ position: 'fixed', top: pos.top, right: pos.right }} className="z-[60] w-52 bg-white rounded-lg border border-slate-200 shadow-lg py-1.5">
            <button role="menuitem" disabled={!canReview} onClick={run(onReview)} className={cn(item, 'text-slate-700 hover:bg-slate-50')}>
              <ClipboardCheck className="w-4 h-4 text-slate-400" /> Mark Reviewed
            </button>
            {onHoldStatus ? (
              <button role="menuitem" onClick={run(onResume)} className={cn(item, 'font-semibold text-teal-700 hover:bg-teal-50')}>
                <PlayCircle className="w-4 h-4" /> Resume
              </button>
            ) : (
              <button role="menuitem" disabled={!canHold} onClick={run(onHold)} className={cn(item, 'text-slate-700 hover:bg-slate-50')}>
                <PauseCircle className="w-4 h-4 text-slate-400" /> Hold
              </button>
            )}
            <button role="menuitem" onClick={run(onPrint)} className={cn(item, 'text-slate-700 hover:bg-slate-50')}>
              <Printer className="w-4 h-4 text-slate-400" /> Print
            </button>
            <div className="my-1 border-t border-slate-100" />
            <button role="menuitem" disabled={!canCancel} onClick={run(onCancel)} className={cn(item, 'text-rose-600 hover:bg-rose-50')}>
              <Ban className="w-4 h-4" /> Cancel Prescription
            </button>
          </div>,
          document.body
        )}
    </>
  );
};

const RowActions = ({ rx, onView, onDispense, menu }) => {
  const blocked = NOT_DISPENSABLE.includes(rx.status);
  return (
    <div className="flex items-center justify-end gap-0.5">
      <button type="button" onClick={onView} className="px-1.5 py-1.5 rounded-md text-xs font-semibold text-teal-700 hover:bg-teal-50 focus:outline-none focus:ring-2 focus:ring-teal-500/40">
        View
      </button>
      <button
        type="button"
        onClick={onDispense}
        disabled={blocked}
        title={blocked ? `Cannot dispense — prescription is ${rx.status.toLowerCase()}` : 'Dispense this prescription'}
        className="px-1.5 py-1.5 rounded-md text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:text-slate-300 disabled:hover:bg-transparent disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-teal-500/40"
      >
        Dispense
      </button>
      {menu}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Detail drawer (phase 1: important fields only)
// ---------------------------------------------------------------------------

const PatientCard = ({ rx }) => (
  <div className="rounded-xl border border-slate-200 p-4">
    <SectionLabel icon={User}>Patient</SectionLabel>
    <div className="text-base font-semibold text-slate-900">{formatPersonName(rx.patientName)}</div>
    <div className="text-xs text-slate-500 mt-0.5">
      <span className="font-mono font-semibold text-slate-700">{rx.patientId}</span>
    </div>
  </div>
);

// Sealed-pack rule for a prescribed medicine (renders nothing for loose units).
const PackHint = ({ line }) => <PackOnlyBadge medicine={{ ...line, packUnit: unitPlural(line.unit) }} showSize className="mt-1" />;

const PrescriptionTab = ({ rx }) => (
  <div className="space-y-5">
    <PatientCard rx={rx} />

    <div className="rounded-xl border border-slate-200 p-4">
      <SectionLabel icon={Stethoscope}>Prescription</SectionLabel>
      <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3.5">
        <KV label="Prescription ID"><span className="font-mono font-semibold">{rx.id}</span></KV>
        <KV label="Date">{formatDate(rx.date)}</KV>
        <KV label="Doctor">{rx.doctorName}</KV>
        <KV label="Department">{rx.department}</KV>
      </dl>
    </div>

    <div>
      <SectionLabel icon={Pill} right={<span className="text-xs text-slate-500">{rx.itemCount} item{rx.itemCount === 1 ? '' : 's'}</span>}>
        Medicines
      </SectionLabel>
      {!rx.medicines ? (
        <div className="rounded-xl border border-slate-200 p-4 text-sm text-slate-500" aria-busy="true">Loading medicines…</div>
      ) : (
      <ol className="rounded-xl border border-slate-200 divide-y divide-slate-100">
        {rx.medicines.map((m, i) => (
          <li key={i} className="p-4">
            <div className="flex items-baseline justify-between gap-3">
              <div className="font-semibold text-sm text-slate-900">
                <span className="text-slate-400 font-medium mr-1.5">{i + 1}.</span>{m.name}
                <div><PackHint line={m} /></div>
              </div>
              <div className="text-xs text-slate-500 whitespace-nowrap">Qty <span className="font-semibold text-slate-800">{m.quantity}</span></div>
            </div>
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2 mt-2.5">
              <KV label="Dosage">{m.dosage}</KV>
              <KV label="Frequency">{m.frequency}</KV>
              <KV label="Duration">{m.duration}</KV>
            </dl>
          </li>
        ))}
      </ol>
      )}
    </div>
  </div>
);

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export const Prescriptions = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  // Links from other screens pass the prescription's database id; anything else (e.g. an Rx number) is searched for.
  const focus = location.state?.focusId;
  const focusKey = /^\d+$/.test(String(focus ?? '')) ? String(focus) : null;

  const [search, setSearch] = useState(focus && !focusKey ? String(focus) : '');
  const [query, setQuery] = useState(search.trim()); // search text sent to the API, 300 ms after typing stops
  const [status, setStatus] = useState(location.state?.status || 'All');
  const [priority, setPriority] = useState('All');
  const [doctor, setDoctor] = useState('All'); // doctor id from the filters API
  const [department, setDepartment] = useState('All'); // department id from the filters API
  const [dateRange, setDateRange] = useState(location.state?.dateRange || 'All');
  const [activeId, setActiveId] = useState(focusKey); // database id of the prescription open in the drawer
  const [detail, setDetail] = useState(null); // that prescription with its medicines
  const [cancelRx, setCancelRx] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState('');
  const [list, setList] = useState({ rows: [], total: 0, loading: true, error: '' });
  const [allCount, setAllCount] = useState(null); // prescriptions with no filter applied
  const [options, setOptions] = useState({ doctors: [], departments: [] });
  const [reload, setReload] = useState(0);
  const refresh = () => setReload((n) => n + 1);

  // A link opened while this page is already showing (e.g. from the header search).
  useEffect(() => {
    if (focusKey) setActiveId(focusKey);
    else if (focus) setSearch(String(focus));
  }, [location.key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    rxApi.filters().then(setOptions).catch(() => {}); // without them the dropdowns just list "All"
  }, []);

  useEffect(() => {
    let stale = false;
    const unfiltered = !query && [status, priority, doctor, department, dateRange].every((v) => v === 'All');
    setList((l) => ({ ...l, loading: true, error: '' }));
    // ponytail: every matching row in one call (pageSize 0); add the shared Pagination if the list grows large.
    rxApi.list({ search: query, status, priority, doctorId: doctor, departmentId: department, dateRange, pageSize: 0 })
      .then(({ rows, total }) => {
        if (stale) return;
        setList({ rows, total, loading: false, error: '' });
        if (unfiltered) setAllCount(total);
      })
      .catch((e) => { if (!stale) setList({ rows: [], total: 0, loading: false, error: apiErrorMessage(e, 'Could not load prescriptions.') }); });
    return () => { stale = true; };
  }, [query, status, priority, doctor, department, dateRange, reload]);

  useEffect(() => {
    if (!activeId) { setDetail(null); return undefined; }
    let stale = false;
    rxApi.get(activeId)
      .then((d) => { if (!stale) setDetail(d); })
      .catch((e) => {
        if (stale) return;
        toast(apiErrorMessage(e, 'Could not load the prescription.'), 'error');
        setActiveId(null);
      });
    return () => { stale = true; };
  }, [activeId, reload]); // eslint-disable-line react-hooks/exhaustive-deps

  const prescriptions = list.rows;
  const filtered = prescriptions; // the API applies search and filters
  // The drawer opens at once with the list row; medicines appear when the details arrive.
  const active = activeId ? (detail?.key === activeId ? detail : prescriptions.find((p) => p.key === activeId) || null) : null;
  const hasAllergy = !!(active && (active.allergyWarning || active.allergies?.length > 0));

  const nameOf = (items, id) => items.find((o) => o.id === id)?.name || id;
  const activeFilters = [
    status !== 'All' && { key: 'status', label: `Status: ${status}`, clear: () => setStatus('All') },
    priority !== 'All' && { key: 'priority', label: `Priority: ${priority}`, clear: () => setPriority('All') },
    doctor !== 'All' && { key: 'doctor', label: `Doctor: ${nameOf(options.doctors, doctor)}`, clear: () => setDoctor('All') },
    department !== 'All' && { key: 'department', label: `Dept: ${nameOf(options.departments, department)}`, clear: () => setDepartment('All') },
    dateRange !== 'All' && { key: 'date', label: dateRange, clear: () => setDateRange('All') },
  ].filter(Boolean);

  const openDetails = (rx) => setActiveId(rx.key);
  const dispense = (rx) => navigate(`/portal/pharmacist/dispensing/${rx.key}`);

  // Every change is saved by the API, then the list (and open drawer) reload. Undo sends the old value back.
  const save = async (call, message, type = 'info', undo) => {
    try {
      await call();
      if (message) toast(message, type, undo);
    } catch (e) {
      toast(apiErrorMessage(e, 'Could not save the change.'), 'error');
    }
    refresh();
  };
  const changeStatus = (rx, next, message, type = 'info', reason) => {
    const previous = rx.status;
    save(() => rxApi.setStatus(rx.key, next, reason), message, type, { label: 'Undo', onClick: () => save(() => rxApi.setStatus(rx.key, previous)) });
  };
  const changePriority = (rx, next) => {
    const previous = priorityOf(rx);
    if (previous === next) return;
    // Show the new priority straight away; the reload confirms it (or puts it back if the save failed).
    setList((l) => ({ ...l, rows: l.rows.map((p) => (p.key === rx.key ? { ...p, priority: next } : p)) }));
    setDetail((d) => (d?.key === rx.key ? { ...d, priority: next } : d));
    save(() => rxApi.setPriority(rx.key, next), `Prescription ${rx.id} priority set to ${next}.`, 'info', { label: 'Undo', onClick: () => save(() => rxApi.setPriority(rx.key, previous)) });
  };
  const handleReview = (rx) => changeStatus(rx, 'Pending Review', `Prescription ${rx.id} marked for review.`);
  const handleHold = (rx) => changeStatus(rx, 'On Hold', `Prescription ${rx.id} placed on hold.`);
  const handleResume = (rx) => changeStatus(rx, 'Pending Review', `Prescription ${rx.id} resumed and returned to the queue.`, 'success');
  const handlePrint = async (rx) => {
    try {
      const d = detail?.key === rx.key ? detail : await rxApi.get(rx.key);
      printPrescription(d, d.age || d.gender ? { age: d.age, gender: d.gender, allergies: d.allergies } : null);
    } catch (e) {
      toast(apiErrorMessage(e, 'Could not load the prescription to print.'), 'error');
    }
  };
  const openCancel = (rx) => { setCancelRx(rx); setCancelReason(''); setCancelError(''); };
  const closeCancel = () => setCancelRx(null);
  const confirmCancel = () => {
    const reason = cancelReason.trim();
    if (!reason) { setCancelError('Enter a reason for cancelling.'); return; }
    changeStatus(cancelRx, 'Cancelled', `Prescription ${cancelRx.id} cancelled.`, 'error', reason);
    closeCancel();
  };

  const menuFor = (rx) => (
    <RowMenu rx={rx} onReview={() => handleReview(rx)} onHold={() => handleHold(rx)} onResume={() => handleResume(rx)} onPrint={() => handlePrint(rx)} onCancel={() => openCancel(rx)} />
  );

  // The list has the first medicine's name and the item count; the drawer loads every medicine.
  const medicineSummary = (rx) => ({ first: rx.firstMedicine, more: rx.itemCount - 1 });

  return (
    <div>
      <PageHeader title="Prescriptions" subtitle="Review prescriptions received from doctors before dispensing" />

      {/* Search + date on one line, the four filters below. */}
      <div className="space-y-2.5 mb-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <SearchInput value={search} onChange={setSearch} placeholder="Search by RX ID, patient name or ID..." className="w-full sm:w-96" />
          <div role="group" aria-label="Date" className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            {DATE_RANGES.map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={dateRange === d}
                onClick={() => setDateRange(d)}
                className={cn('px-3 py-1.5 text-xs font-semibold rounded-md', dateRange === d ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50')}
              >
                {d === 'All' ? 'All dates' : d}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 w-full sm:w-auto">
            <Select value={status} onChange={setStatus} className="sm:w-44" label="Status" options={[{ value: 'All', label: 'All Statuses' }, ...STATUSES.map((s) => ({ value: s, label: s }))]} />
            <Select value={priority} onChange={setPriority} className="sm:w-40" label="Priority" options={[{ value: 'All', label: 'All Priorities' }, ...PRIORITIES.map((s) => ({ value: s, label: s }))]} />
            <Select value={doctor} onChange={setDoctor} className="sm:w-48" label="Doctor" options={[{ value: 'All', label: 'All Doctors' }, ...options.doctors.map((d) => ({ value: d.id, label: d.name }))]} />
            <Select value={department} onChange={setDepartment} className="sm:w-48" label="Department" options={[{ value: 'All', label: 'All Departments' }, ...options.departments.map((d) => ({ value: d.id, label: d.name }))]} />
          </div>
          <div className="text-xs text-slate-500" aria-live="polite">
            Showing <span className="font-semibold text-slate-700">{filtered.length}</span> of {allCount ?? list.total} prescriptions
          </div>
        </div>
      </div>

      {activeFilters.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-4">
          {activeFilters.map((f) => <FilterChip key={f.key} label={f.label} onClear={f.clear} />)}
        </div>
      )}

      {list.error ? (
        <EmptyState icon={AlertTriangle} title="Could not load prescriptions" subtitle={list.error} action={<Button onClick={refresh}>Try again</Button>} />
      ) : list.loading && filtered.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-500" aria-busy="true">Loading prescriptions…</div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={AlertTriangle} title="No prescriptions match your filters" subtitle="Try adjusting search or filter criteria." />
      ) : (
        <>
          {/* Desktop: table */}
          <Table className="xl:block bg-white">
            <THead>
              <Th className="px-3">Prescription</Th>
              <Th className="px-3">Patient</Th>
              <Th className="px-3">Doctor</Th>
              <Th className="px-3">Medicines</Th>
              <Th className="px-3">Status / Priority</Th>
              <Th className="px-3 text-right">Actions</Th>
            </THead>
            <tbody>
              {filtered.map((rx) => {
                const { first, more } = medicineSummary(rx);
                return (
                  <Tr key={rx.key} className={cn(activeId === rx.key && 'bg-teal-50/40')}>
                    <Td className="px-3 align-top">
                      <button type="button" onClick={() => openDetails(rx)} className="font-mono font-semibold text-slate-900 hover:text-teal-700 whitespace-nowrap">{rx.id}</button>
                      <div className="text-xs text-slate-500 whitespace-nowrap">{formatDate(rx.date)}</div>
                    </Td>
                    <Td className="px-3 align-top">
                      <div className="font-semibold text-slate-900 whitespace-nowrap">{rx.patientName}</div>
                      <div className="text-xs text-slate-500 font-mono">{rx.patientId}</div>
                    </Td>
                    <Td className="px-3 align-top">
                      <div className="text-slate-800 whitespace-nowrap">{formatDoctorDisplayName(rx.doctorName)}</div>
                      <div className="text-xs text-slate-500">{rx.department}</div>
                    </Td>
                    <Td className="px-3 align-top max-w-[165px]">
                      <div className="text-slate-800 truncate" title={first}>{first}</div>
                      <div className="text-xs text-slate-500">{more > 0 ? `+${more} more · ` : ''}{rx.itemCount} item{rx.itemCount === 1 ? '' : 's'}</div>
                    </Td>
                    <Td className="px-3 align-top">
                      <div className="flex flex-col items-start gap-1.5">
                        <StatusBadge status={rx.status} />
                        <PriorityPicker rx={rx} onChange={changePriority} />
                      </div>
                    </Td>
                    <Td className="px-3 align-top"><RowActions rx={rx} onView={() => openDetails(rx)} onDispense={() => dispense(rx)} menu={menuFor(rx)} /></Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>

          {/* Tablet / mobile: cards */}
          <div className="xl:hidden grid gap-3 md:grid-cols-2">
            {filtered.map((rx) => {
              const { first, more } = medicineSummary(rx);
              return (
                <div key={rx.key} className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex items-start justify-between gap-3">
                    <button type="button" onClick={() => openDetails(rx)} className="text-left min-w-0">
                      <div className="text-[11px] font-mono font-semibold text-slate-500">{rx.id} · {formatDate(rx.date)}</div>
                      <div className="font-semibold text-slate-900 mt-0.5">{formatPersonName(rx.patientName)} <span className="text-xs font-mono font-normal text-slate-500 whitespace-nowrap">{rx.patientId}</span></div>
                    </button>
                    <StatusBadge status={rx.status} />
                  </div>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3 mt-3">
                    <KV label="Doctor"><div className="truncate">{formatDoctorDisplayName(rx.doctorName)}</div><div className="text-xs text-slate-500">{rx.department}</div></KV>
                    <KV label="Priority"><PriorityPicker rx={rx} onChange={changePriority} /></KV>
                    <div className="col-span-2"><KV label="Medicines"><span className="truncate">{first}</span>{more > 0 && <span className="text-xs text-slate-500"> +{more} more</span>}</KV></div>
                  </dl>
                  <div className="mt-3 pt-3 border-t border-slate-100">
                    <RowActions rx={rx} onView={() => openDetails(rx)} onDispense={() => dispense(rx)} menu={menuFor(rx)} />
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      <Drawer
        open={!!active}
        onClose={() => setActiveId(null)}
        width="max-w-2xl"
        title={active ? `Prescription ${active.id}` : ''}
        subtitle={active ? `${formatPersonName(active.patientName)} · ${active.patientId} · ${formatDate(active.date)}` : ''}
        footer={
          active && (
            <>
              <Button variant="ghost" onClick={() => setActiveId(null)}>Close</Button>
              <Button variant="ghost" icon={Printer} onClick={() => handlePrint(active)} className="mr-auto order-first">Print</Button>
              {active.status === 'On Hold' ? (
                <Button icon={PlayCircle} onClick={() => handleResume(active)}>Resume</Button>
              ) : (
                !['Dispensed', 'Cancelled'].includes(active.status) && (
                  <>
                    <Button variant="secondary" icon={PauseCircle} onClick={() => handleHold(active)}>Hold</Button>
                    <Button icon={PackageCheck} onClick={() => dispense(active)}>Dispense</Button>
                  </>
                )
              )}
            </>
          )
        }
      >
        {active && (
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <StatusBadge status={active.status} />
              <PriorityPicker rx={active} onChange={changePriority} />
            </div>

            {hasAllergy && (
              <div role="alert" className="flex items-start gap-2.5 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-3 mb-4">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold uppercase tracking-wide text-rose-700">Allergy warning</div>
                  <div className="text-sm text-rose-700 mt-0.5">{active.allergyWarning || `Known allergies: ${active.allergies.join(', ')}`}</div>
                </div>
              </div>
            )}

            <PrescriptionTab rx={active} />
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={!!cancelRx}
        onClose={closeCancel}
        onConfirm={confirmCancel}
        title="Cancel prescription?"
        description={`This will mark ${cancelRx?.id} as Cancelled. This action can be reviewed later but the prescription will no longer be dispensable.`}
        confirmLabel="Cancel Prescription"
        tone="danger"
      >
        <label htmlFor="cancel-reason" className="block text-xs font-semibold text-slate-600 mt-4 mb-1.5">Reason <span className="text-rose-600">*</span></label>
        <textarea
          id="cancel-reason"
          rows={2}
          maxLength={500}
          value={cancelReason}
          onChange={(e) => { setCancelReason(e.target.value); setCancelError(''); }}
          placeholder="e.g. Duplicate prescription"
          aria-invalid={!!cancelError}
          aria-describedby={cancelError ? 'cancel-reason-error' : undefined}
          className={cn('w-full px-3 py-2 text-sm text-slate-900 bg-white border rounded-lg placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/40', cancelError ? 'border-rose-400' : 'border-slate-300')}
        />
        {cancelError && <p id="cancel-reason-error" className="mt-1 text-xs font-medium text-rose-700">{cancelError}</p>}
      </ConfirmDialog>
    </div>
  );
};
