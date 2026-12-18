import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ScanLine, Printer, UserCheck, FileText, PackageSearch, ClipboardCheck, ChevronRight, ChevronLeft, AlertTriangle, CheckCircle2, PackageCheck, PauseCircle, Package, Info, PackageX, ArrowRight } from 'lucide-react';
import { usePharmacyStore } from '../store/pharmacyStore';
import { pharmacyService, apiErrorMessage } from '../services/pharmacyService';
import { useToast } from '../components/Toast';
import { PageHeader, Card, Button, StatusBadge, EmptyState, Table, THead, Th, Tr, Td, PackOnlyBadge, isPackOnly } from '../components/PharmacyUI';
import { getBatchStatus, getTotalStock } from '../utils/pharmacyHelpers';
import { stockLevelFor, TONE, unitPlural } from './Inventory';
import { formatDate } from '../utils/date';
import { cn } from '../../../utils/cn';
import { printDispensingSlip } from '../utils/print';
import { useAuth } from '../../../features/auth/hooks/useAuth';
import { getUserDisplayName } from '../../../utils/format.jsx';

const rxApi = pharmacyService.prescriptions;

const STEPS = [
  { key: 'patient', label: 'Verify Patient', icon: UserCheck },
  { key: 'review', label: 'Review Prescription', icon: FileText },
  { key: 'availability', label: 'Availability & Batches', icon: PackageSearch },
  { key: 'confirm', label: 'Confirm & Dispense', icon: ClipboardCheck },
];

function pickDefaultBatch(medicine) {
  const usable = (medicine?.batches || []).filter((b) => b.quantity > 0 && getBatchStatus(b) !== 'Expired');
  if (!usable.length) return null;
  return usable.reduce((earliest, b) => (b.expiryDate < earliest.expiryDate ? b : earliest), usable[0]);
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// ---- Pack-only dispensing (prototype) ---------------------------------------
// For a pack-only medicine the quantity control counts sealed PACKS, never units:
// units dispensed = packs × packSize. Min 1 pack, max = the packs that cover the
// prescription (or fewer, if the batch holds less).
const PackSelector = ({ line, onChange, className = 'w-[200px]' }) => {
  const { packs, maxPacks, recommendedPacks, packSize, unitLabel } = line.pack;
  if (maxPacks < 1) {
    return <div className="text-[11px] font-medium text-slate-600 max-w-[200px]">{line.required === 0 ? 'Already fully dispensed' : 'Less than one sealed pack in this batch'}</div>;
  }
  const stepCls = 'w-9 h-9 shrink-0 flex items-center justify-center rounded-lg border border-slate-300 bg-white text-base text-slate-700 hover:bg-slate-50 hover:border-slate-400 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/50 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white';
  return (
    <div className={cn('rounded-xl border border-slate-200 bg-slate-50/70 p-2.5', className)}>
      <div className="flex items-start gap-2">
        <Package className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" aria-hidden="true" />
        <div className="leading-tight">
          <div className="text-xs font-semibold text-slate-800">Full pack</div>
          <div className="text-[11px] text-slate-500">{packSize} {unitLabel} per pack</div>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 mt-2.5" role="group" aria-label={`Packs of ${line.name}`}>
        <button type="button" aria-label={`Remove one pack of ${line.name}`} disabled={packs <= 1} onClick={() => onChange(packs - 1)} className={stepCls}>−</button>
        <span className="text-sm font-bold text-slate-900 tabular-nums" aria-live="polite">{plural(packs, 'pack')}</span>
        <button type="button" aria-label={`Add one pack of ${line.name}`} disabled={packs >= maxPacks} onClick={() => onChange(packs + 1)} className={stepCls}>+</button>
      </div>
      <div className="text-[11px] text-slate-600 mt-2 text-center tabular-nums">
        {packs} × {packSize} = <span className="font-semibold text-slate-900">{packs * packSize} {unitLabel}</span>
      </div>
      <div className="text-[11px] text-slate-500 text-center mt-0.5">
        recommended {plural(recommendedPacks, 'pack')}
      </div>
    </div>
  );
};

const PackSummary = ({ line, onChange, onConfirm }) => {
  const { packs, packSize, unitLabel, recommendedPacks, needsConfirm, confirmed } = line.pack;
  const total = packs * packSize;
  const notExact = line.required % packSize !== 0;
  const id = `pack-confirm-${line.medicineId}`;
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <span className="text-sm font-semibold text-slate-900">{line.name}</span>
        <PackOnlyBadge medicine={line.medicine} showSize />
      </div>
      {/* Below xl the table scrolls sideways, so the pack selector lives here instead. */}
      <div className="xl:hidden mb-4">
        <div className="text-[11px] uppercase tracking-wide text-slate-500 font-semibold mb-1.5">Dispensing unit</div>
        <PackSelector line={line} onChange={onChange} className="w-full sm:max-w-xs" />
      </div>
      <dl className="grid grid-cols-3 gap-3">
        <div className="min-w-0">
          <dt className="text-[11px] uppercase tracking-wide text-slate-500 font-semibold">Prescribed</dt>
          <dd className="text-sm font-semibold text-slate-900 tabular-nums mt-0.5">{line.prescribed} {unitLabel}</dd>
          {line.already > 0 && <dd className="text-[11px] text-slate-500">{line.required} remaining</dd>}
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] uppercase tracking-wide text-slate-500 font-semibold">Dispensing</dt>
          <dd className="text-sm font-semibold text-slate-900 tabular-nums mt-0.5">{plural(packs, 'full pack')}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] uppercase tracking-wide text-slate-500 font-semibold">Total dispensed</dt>
          <dd className="text-sm font-bold text-teal-800 tabular-nums mt-0.5">{total} {unitLabel}</dd>
        </div>
      </dl>
      {total < line.required && (
        <div className="text-xs text-slate-600 mt-3">
          Partial dispense — {line.required - total} {unitLabel} will remain on this prescription.
        </div>
      )}
      {(notExact || packs !== recommendedPacks) && (
        <div className="text-xs text-slate-600 mt-3">
          <span className="font-semibold text-slate-700">Recommended dispensing:</span> {plural(recommendedPacks, 'pack')} · {recommendedPacks * packSize} {unitLabel}
        </div>
      )}
      <div className="flex items-start gap-2 mt-3 text-xs text-sky-800 bg-sky-50 border border-sky-200 rounded-lg px-3 py-2">
        <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
        <span>This medicine is supplied as a sealed pack and cannot be split.</span>
      </div>
      {needsConfirm && (
        <label htmlFor={id} className="flex items-start gap-2.5 mt-3 text-sm text-slate-700 cursor-pointer select-none">
          <input id={id} type="checkbox" checked={confirmed} onChange={(e) => onConfirm(e.target.checked ? packs : null)} className="w-4 h-4 mt-0.5 shrink-0 rounded border-slate-300 text-teal-700 focus:ring-teal-500" />
          <span>I confirm dispensing {plural(packs, 'full pack')} ({total} {unitLabel}) for {line.required} {unitLabel} prescribed.</span>
        </label>
      )}
    </div>
  );
};

// Before → dispense → after for the selected batch. A live preview only: stock
// actually moves when the prescription is dispensed (POST /pharmacy-prescriptions/:id/dispense).
const StockCalc = ({ line }) => {
  const reduceMotion = useReducedMotion();
  const unit = line.pack ? line.pack.unitLabel : line.medicine.unit;
  const remaining = line.available - line.qty;
  const totalAfter = line.totalStock - line.qty;
  const level = stockLevelFor(totalAfter, line.medicine.reorderLevel);
  const tone = TONE[level.tone];
  const StatusIcon = level.tone === 'emerald' ? CheckCircle2 : AlertTriangle;
  const pct = line.available > 0 ? (remaining / line.available) * 100 : 0;
  return (
    <div className="min-w-[176px] text-xs">
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 tabular-nums">
        <dt className="text-slate-500">Available</dt>
        <dd className="text-right font-medium text-slate-800">{line.available} {unit}</dd>
        <dt className="text-slate-500">Dispensing</dt>
        <dd className="text-right text-slate-800">{line.pack && <span className="text-slate-500">{line.pack.packs} × {line.pack.packSize} = </span>}{line.qty}</dd>
        <dt className="text-slate-500">Remaining</dt>
        <dd className="text-right font-bold text-slate-900" aria-live="polite">
          <motion.span
            key={remaining}
            className="inline-block"
            initial={reduceMotion ? false : { opacity: 0.4, y: -3, color: '#0f766e' }}
            animate={{ opacity: 1, y: 0, color: '#0f172a' }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
          >
            {remaining}
          </motion.span>{' '}
          {unit}
        </dd>
      </dl>
      <div className="mt-1.5 h-1 rounded-full bg-slate-100 overflow-hidden" aria-hidden="true">
        <div className={cn('h-full rounded-full transition-[width] duration-300 ease-out', tone.bar)} style={{ width: `${Math.max(pct, remaining > 0 ? 3 : 0)}%` }} />
      </div>
      <div className={cn('mt-1 flex flex-wrap items-center gap-x-1 font-medium', tone.text)}>
        <StatusIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
        {level.label}
        {line.totalStock !== line.available && <span className="font-normal text-slate-500">· {totalAfter} across batches</span>}
      </div>
    </div>
  );
};

const AVAILABILITY = {
  out: { title: 'Out of stock', icon: AlertTriangle, tone: 'bg-amber-50 text-amber-700', text: (l) => `0 ${l.medicine.unit} available — receive stock before dispensing.` },
  expired: { title: 'No usable stock available', icon: AlertTriangle, tone: 'bg-amber-50 text-amber-700', text: () => 'All batches in stock have expired and cannot be dispensed.' },
  'not-stocked': { title: 'Medicine not stocked', icon: PackageX, tone: 'bg-slate-100 text-slate-600', text: () => 'This medicine is not currently available in the pharmacy inventory.' },
};

const UnavailableNotice = ({ line, onViewInventory }) => {
  const a = AVAILABILITY[line.availability];
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="flex items-start gap-2.5 min-w-0">
        <span className={cn('w-7 h-7 rounded-lg flex items-center justify-center shrink-0', a.tone)}>
          <a.icon className="w-3.5 h-3.5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <div className="text-sm font-semibold text-slate-900">{a.title}</div>
          <div className="text-xs text-slate-500">{a.text(line)}</div>
        </div>
      </div>
      <Button variant="outline" size="sm" onClick={onViewInventory}>
        View Inventory <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
      </Button>
    </div>
  );
};

const PrescriptionPicker = () => {
  const navigate = useNavigate();
  // The dispensing queue: New, Pending Review and Partially Dispensed. On Hold prescriptions must be
  // resumed from Prescriptions first — keeps "on hold" a real pause rather than a state that can be
  // silently skipped straight into dispensing.
  const [queue, setQueue] = useState({ rows: [], loading: true, error: '' });
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let stale = false;
    rxApi.list({ queueOnly: true, pageSize: 0 })
      .then(({ rows }) => { if (!stale) setQueue({ rows, loading: false, error: '' }); })
      .catch((e) => { if (!stale) setQueue({ rows: [], loading: false, error: apiErrorMessage(e, 'Could not load the dispensing queue.') }); });
    return () => { stale = true; };
  }, [reload]);
  const pending = queue.rows;
  // Barcode scanners type the code and press Enter, so a plain input handles them.
  const [code, setCode] = useState('');
  const [scanError, setScanError] = useState('');
  const [scanning, setScanning] = useState(false);
  const scan = async (e) => {
    e.preventDefault();
    const q = code.trim();
    setScanning(true);
    try {
      const { rows } = await rxApi.list({ search: q, pageSize: 0 });
      const rx = rows.find((p) => p.id.toLowerCase() === q.toLowerCase());
      if (rx) navigate(`/portal/pharmacist/dispensing/${rx.key}`);
      else setScanError(`No prescription found for "${q}".`);
    } catch (err) {
      setScanError(apiErrorMessage(err, 'Could not look up the prescription.'));
    }
    setScanning(false);
  };

  return (
    <div>
      <PageHeader title="Dispensing" subtitle="Select a prescription to begin the dispensing workflow." />
      <form onSubmit={scan} className="mb-5 max-w-md">
        <label htmlFor="rx-scan" className="block text-xs font-semibold text-slate-600 mb-1.5">Scan or enter prescription ID</label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <ScanLine className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input id="rx-scan" value={code} onChange={(e) => { setCode(e.target.value); setScanError(''); }} placeholder="e.g. RX-LH-2026-000027" autoComplete="off"
              className="w-full pl-9 pr-3 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500" aria-invalid={!!scanError} aria-describedby={scanError ? 'rx-scan-error' : undefined} />
          </div>
          <Button type="submit" disabled={!code.trim()} loading={scanning}>Open</Button>
        </div>
        {scanError && <p id="rx-scan-error" className="mt-1 text-xs font-medium text-rose-700">{scanError}</p>}
      </form>
      {queue.error ? (
        <EmptyState icon={AlertTriangle} title="Could not load the dispensing queue" subtitle={queue.error} action={<Button onClick={() => setReload((n) => n + 1)}>Try again</Button>} />
      ) : queue.loading ? (
        <div className="py-12 text-center text-sm text-slate-500" aria-busy="true">Loading the dispensing queue…</div>
      ) : pending.length === 0 ? (
        <EmptyState icon={PackageCheck} title="Nothing pending" subtitle="All prescriptions have been dispensed or cancelled." />
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {pending.map((rx) => (
            <button key={rx.key} onClick={() => navigate(`/portal/pharmacist/dispensing/${rx.key}`)} className="text-left">
              <Card className="p-4 h-full pp-hover-card hover:border-teal-300">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-slate-900 text-sm">{rx.id}</span>
                  <StatusBadge status={rx.status} />
                </div>
                <div className="text-sm text-slate-700">{rx.patientName}</div>
                <div className="text-xs text-slate-400 mt-0.5">{rx.doctorName} · {rx.department}</div>
                <div className="text-xs text-slate-500 mt-2">{rx.itemCount} medicine{rx.itemCount === 1 ? '' : 's'} · {formatDate(rx.date)}</div>
              </Card>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

// Keyed by the prescription id, so opening another prescription always starts at step 1 with fresh choices.
export const Dispensing = () => {
  const { prescriptionId } = useParams();
  return <DispensingFlow key={prescriptionId || 'queue'} prescriptionId={prescriptionId} />;
};

const DispensingFlow = ({ prescriptionId }) => {
  const navigate = useNavigate();
  const toast = useToast();

  const [stepIndex, setStepIndex] = useState(0);
  const [patientVerified, setPatientVerified] = useState(false);
  const [dispensed, setDispensed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [slip, setSlip] = useState(null); // what was actually dispensed, for the receipt/labels
  const profile = usePharmacyStore((s) => s.profile);
  const { user } = useAuth();
  const pharmacist = (profile && `${profile.firstName} ${profile.lastName}`.trim()) || getUserDisplayName(user);

  // GET /pharmacy-prescriptions/:id — header, medicine lines and each line's usable batches.
  const [loaded, setLoaded] = useState({ rx: null, loading: !!prescriptionId, error: '', notFound: false });
  useEffect(() => {
    if (!prescriptionId) return undefined;
    let stale = false;
    rxApi.get(prescriptionId)
      .then((d) => { if (!stale) setLoaded({ rx: d, loading: false, error: '', notFound: false }); })
      .catch((e) => {
        if (stale) return;
        const notFound = e.response?.status === 404 && !/^Route not found/i.test(e.response?.data?.message || '');
        setLoaded({ rx: null, loading: false, error: notFound ? '' : apiErrorMessage(e, 'Could not load the prescription.'), notFound });
      });
    return () => { stale = true; };
  }, [prescriptionId]);
  const { rx } = loaded;
  const patient = rx && (rx.age || rx.gender || rx.phone || rx.allergies.length) ? { age: rx.age, gender: rx.gender, phone: rx.phone, allergies: rx.allergies } : null;

  const lines = useMemo(() => {
    if (!rx) return [];
    return rx.medicines.map((m, i) => {
      // No medicine id = the hospital doesn't stock it. Batches come from the API (usable ones, earliest expiry first).
      const medicine = m.medicineId == null ? null : {
        id: m.medicineId, name: m.name, unit: m.unit, unitPrice: m.unitPrice, packSize: m.packSize, packUnit: unitPlural(m.unit),
        dispensingRule: m.dispensingRule, reorderLevel: m.reorderLevel, batches: m.batches,
      };
      const usable = (medicine?.batches || []).some((b) => b.quantity > 0 && getBatchStatus(b) !== 'Expired');
      const availability = !medicine ? 'not-stocked' : usable ? 'available' : m.expiredStock > 0 ? 'expired' : 'out';
      const batch = pickDefaultBatch(medicine);
      const available = batch?.quantity || 0;
      // Remaining balance = prescribed minus anything already dispensed for this line.
      const already = m.dispensed;
      const required = Math.max(0, m.quantity - already);
      return {
        medicineId: String(m.detailId ?? `line-${i}`), // unique per line: React keys and the per-line choices below
        detailId: m.detailId,
        availability,
        name: m.name,
        prescribed: m.quantity,
        already,
        required,
        medicine,
        batchNumber: batch?.batchNumber || '',
        available,
        qty: Math.min(required, available),
      };
    });
  }, [rx]);

  const [qtyOverrides, setQtyOverrides] = useState({});
  const [batchOverrides, setBatchOverrides] = useState({});
  const [packOverrides, setPackOverrides] = useState({});
  // medicineId -> the pack count the pharmacist explicitly confirmed; changing the count un-confirms it.
  const [packConfirmed, setPackConfirmed] = useState({});
  // medicineId -> the unit quantity the pharmacist confirmed when dispensing above the prescription.
  const [qtyConfirmed, setQtyConfirmed] = useState({});

  if (!prescriptionId) return <PrescriptionPicker />;
  if (loaded.loading) return <div className="py-12 text-center text-sm text-slate-500" aria-busy="true">Loading prescription…</div>;
  if (loaded.error) {
    return <EmptyState icon={AlertTriangle} title="Could not load the prescription" subtitle={loaded.error} action={<Button onClick={() => navigate('/portal/pharmacist/dispensing')}>Back to Dispensing</Button>} />;
  }
  if (!rx) {
    return <EmptyState icon={AlertTriangle} title="Prescription not found" subtitle="It may have been removed." action={<Button onClick={() => navigate('/portal/pharmacist/dispensing')}>Back to Dispensing</Button>} />;
  }
  if (['Dispensed', 'Cancelled'].includes(rx.status) && !dispensed) {
    return <EmptyState icon={CheckCircle2} title={`${rx.id} is already ${rx.status.toLowerCase()}`} subtitle="No further dispensing action is needed." action={<Button onClick={() => navigate('/portal/pharmacist/dispensing')}>Back to Dispensing</Button>} />;
  }
  if (rx.status === 'On Hold') {
    return (
      <EmptyState
        icon={PauseCircle}
        title={`${rx.id} is on hold`}
        subtitle="Resume it from Prescriptions before dispensing."
        action={<Button onClick={() => navigate('/portal/pharmacist/prescriptions', { state: { focusId: rx.key } })}>Open in Prescriptions</Button>}
      />
    );
  }

  const resolvedLines = lines.map((l) => {
    // Out of stock / not stocked lines are never dispensable.
    if (l.availability !== 'available') return { ...l, batch: null, available: 0, totalStock: 0, maxQty: 0, raw: '0', qtyError: '', qty: 0 };
    const { medicine } = l;
    const totalStock = getTotalStock(medicine);
    const batchNumber = batchOverrides[l.medicineId] || l.batchNumber;
    const batch = medicine?.batches.find((b) => b.batchNumber === batchNumber);
    const available = batch?.quantity || 0;
    if (isPackOnly(medicine)) {
      const { packSize } = medicine;
      const recommendedPacks = Math.ceil(l.required / packSize);
      // Only batch stock caps the packs — the pharmacist may go above or below the prescription.
      const maxPacks = l.required === 0 ? 0 : Math.floor(available / packSize);
      const packs = Math.min(maxPacks, Math.max(1, packOverrides[l.medicineId] ?? recommendedPacks));
      const qty = packs * packSize;
      const needsConfirm = qty > l.required;
      const pack = { packSize, unitLabel: medicine.packUnit || 'units', packs, maxPacks, recommendedPacks, needsConfirm, confirmed: packConfirmed[l.medicineId] === packs };
      return { ...l, medicine, batch, available, totalStock, maxQty: maxPacks * packSize, raw: String(qty), qtyError: '', qty, pack };
    }
    // Only batch stock caps the quantity — the pharmacist may go above or below the prescription.
    const maxQty = available;
    // The typed text is kept as-is so the field never jumps under the cursor;
    // out-of-range values show an error instead of being silently replaced.
    const raw = qtyOverrides[l.medicineId] ?? String(Math.min(l.qty, maxQty));
    const n = Number(raw);
    let qtyError = '';
    if (raw.trim() === '' || !Number.isInteger(n) || n < 0) qtyError = 'Enter a whole number';
    else if (n > maxQty) qtyError = `Only ${available} in this batch`;
    const qty = qtyError ? 0 : n;
    const overConfirm = { needsConfirm: qty > l.required, confirmed: qtyConfirmed[l.medicineId] === qty };
    return { ...l, medicine, batch, available, totalStock, maxQty, raw, qtyError, qty, overConfirm };
  });
  const hasQtyError = resolvedLines.some((l) => l.qtyError);
  const hasUnconfirmed = resolvedLines.some((l) => (l.pack?.needsConfirm && !l.pack.confirmed) || (l.overConfirm?.needsConfirm && !l.overConfirm.confirmed));
  const setQty = (id, v) => {
    setQtyOverrides((o) => ({ ...o, [id]: String(v) }));
    setQtyConfirmed((c) => ({ ...c, [id]: null }));
  };
  // Any change to the pack count clears the pharmacist's confirmation — it is never re-applied automatically.
  const setPacks = (id, n) => {
    setPackOverrides((o) => ({ ...o, [id]: n }));
    setPackConfirmed((c) => ({ ...c, [id]: null }));
  };

  const hasShortfall = resolvedLines.some((l) => l.availability === 'available' && l.available < l.required);
  const unavailable = resolvedLines.filter((l) => l.availability !== 'available' && l.required > 0);
  const allUnavailable = unavailable.length > 0 && unavailable.length === resolvedLines.filter((l) => l.required > 0).length;
  const viewInventory = (l) => navigate('/portal/pharmacist/inventory', { state: l.medicine ? { focusId: l.medicine.id } : { search: l.name } });
  const hasNearExpiry = resolvedLines.some((l) => l.batch && getBatchStatus(l.batch) === 'Expiring Soon');
  const totalAmount = resolvedLines.reduce((sum, l) => sum + l.qty * (l.medicine?.unitPrice || 0), 0);

  const goNext = () => setStepIndex((i) => Math.min(STEPS.length - 1, i + 1));
  const goBack = () => setStepIndex((i) => Math.max(0, i - 1));

  const handleConfirm = async () => {
    if (confirming) return;
    setConfirming(true);
    const toDispense = resolvedLines.filter((l) => l.qty > 0);
    try {
      const result = await rxApi.dispense(
        rx.key,
        toDispense.map((l) => ({ prescriptionDetailId: l.detailId, batchId: l.batch.batchId, quantity: l.qty })),
        // Quantities above the prescription were confirmed by the pharmacist on step 3.
        toDispense.some((l) => l.qty > l.required),
      );
      toast(result.message || `Prescription ${rx.id} dispensed.`, 'success');
      setSlip({
        status: result.status,
        // The receipt from the server; the chosen lines if it sends none.
        lines: result.receipt.length
          ? result.receipt
          : toDispense.map((l) => ({ name: l.name, qty: l.qty, batch: l.batch?.batchNumber || '—', expiry: l.batch?.expiryDate, unitPrice: l.medicine?.unitPrice || 0 })),
      });
      setDispensed(true);
    } catch (e) {
      toast(apiErrorMessage(e, 'Could not dispense this prescription.'), 'error');
      setConfirming(false);
    }
  };


  const step = STEPS[stepIndex].key;

  return (
    <div>
      <PageHeader title={`Dispense ${rx.id}`} subtitle={`${rx.patientName} · ${rx.doctorName} · ${rx.department}`} actions={<Button variant="ghost" onClick={() => navigate('/portal/pharmacist/dispensing')}>Exit</Button>} />

      <div className="flex items-center gap-2 mb-6 overflow-x-auto pb-1">
        {STEPS.map((s, i) => (
          <React.Fragment key={s.key}>
            <div className={cn('flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold shrink-0', i === stepIndex ? 'bg-teal-800 text-white' : i < stepIndex ? 'bg-teal-50 text-teal-700' : 'bg-slate-100 text-slate-400')}>
              <s.icon className="w-3.5 h-3.5" /> {i + 1}. {s.label}
            </div>
            {i < STEPS.length - 1 && <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />}
          </React.Fragment>
        ))}
      </div>

      {dispensed ? (
        <Card className="p-10 flex flex-col items-center text-center">
          <span className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
            <CheckCircle2 className="w-7 h-7" />
          </span>
          <h3 className="text-lg font-bold text-slate-900">{slip?.status === 'Partially Dispensed' ? `Prescription ${rx.id} partially dispensed` : `Prescription ${rx.id} dispensed successfully`}</h3>
          <p className="text-sm text-slate-500 mt-1 max-w-md">
            {slip?.status === 'Partially Dispensed'
              ? 'Inventory has been updated. The remaining quantity stays pending on this prescription.'
              : 'Inventory has been updated and the activity log now reflects this dispensing action.'}
          </p>
          <div className="flex flex-wrap justify-center gap-2 mt-6">
            {slip && <Button variant="outline" icon={Printer} onClick={() => printDispensingSlip({ rx, patient, lines: slip.lines, pharmacist })}>Print receipt &amp; labels</Button>}
            <Button variant="secondary" onClick={() => navigate('/portal/pharmacist/prescriptions')}>View Prescriptions</Button>
            <Button onClick={() => navigate('/portal/pharmacist/dispensing')}>Dispense Another</Button>
          </div>
        </Card>
      ) : (
        <Card className="p-5 sm:p-6">
          {step === 'patient' && (
            <div>
              <h3 className="text-sm font-bold text-slate-800 mb-4">Step 1 — Verify Patient Identity</h3>
              <div className="grid sm:grid-cols-2 gap-4 text-sm mb-5">
                <div><div className="text-[11px] uppercase text-slate-400 font-semibold mb-0.5">Name</div><div className="font-medium text-slate-800">{rx.patientName}</div></div>
                <div><div className="text-[11px] uppercase text-slate-400 font-semibold mb-0.5">Patient ID</div><div className="font-medium text-slate-800">{rx.patientId}</div></div>
                <div><div className="text-[11px] uppercase text-slate-400 font-semibold mb-0.5">Age / Gender</div><div className="font-medium text-slate-800">{[patient?.age, patient?.gender].filter(Boolean).join(' · ') || '—'}</div></div>
                <div><div className="text-[11px] uppercase text-slate-400 font-semibold mb-0.5">Phone</div><div className="font-medium text-slate-800">{patient?.phone || '—'}</div></div>
              </div>
              {patient?.allergies?.length > 0 && (
                <div className="flex items-start gap-2.5 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-3 mb-5">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="text-xs text-rose-700"><span className="font-bold">Known allergies:</span> {patient.allergies.join(', ')}</div>
                </div>
              )}
              <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer select-none">
                <input type="checkbox" checked={patientVerified} onChange={(e) => setPatientVerified(e.target.checked)} className="w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-500" />
                I have verified this patient's identity
              </label>
            </div>
          )}

          {step === 'review' && (
            <div>
              <h3 className="text-sm font-bold text-slate-800 mb-4">Step 2 — Review Prescription</h3>
              <div className="text-sm text-slate-600 mb-4"><span className="text-slate-400">Diagnosis:</span> {rx.diagnosis}</div>
              {rx.allergyWarning && (
                <div className="flex items-start gap-2.5 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-3 mb-4">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="text-xs text-rose-700">{rx.allergyWarning}</div>
                </div>
              )}
              <div className="space-y-2.5">
                {rx.medicines.map((m, i) => (
                  <div key={i} className="border border-slate-200 rounded-xl px-3.5 py-3 flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-sm text-slate-900">{m.name}</div>
                      <div className="text-xs text-slate-500">{m.dosage} · {m.frequency} · {m.duration}</div>
                      <PackOnlyBadge medicine={lines[i]?.medicine} showSize className="mt-1.5" />
                      {lines[i] && lines[i].availability !== 'available' && (
                        <div className="text-[11px] font-medium text-amber-700 mt-1">{AVAILABILITY[lines[i].availability].title}</div>
                      )}
                    </div>
                    <div className="text-sm font-bold text-slate-700">Qty {m.quantity}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 'availability' && (
            <div>
              <h3 className="text-sm font-bold text-slate-800 mb-1">Step 3 — Check Availability, Batch &amp; Quantity</h3>
              <p className="text-xs text-slate-500 mb-4">Batches are pre-selected using first-expiry-first-out. Adjust batch or quantity if needed.</p>
              <Table>
                <THead>
                  <Th>Medicine</Th>
                  <Th>Required</Th>
                  <Th>Batch</Th>
                  <Th>Expiry</Th>
                  <Th>Available</Th>
                  <Th>Dispense Qty</Th>
                </THead>
                <tbody>
                  {resolvedLines.map((l) => {
                    // Expired batches are never offered for dispensing.
                    const batchOptions = (l.medicine?.batches || []).filter((b) => b.quantity > 0 && getBatchStatus(b) !== 'Expired');
                    const { maxQty } = l;
                    const nearExpiry = l.batch && getBatchStatus(l.batch) === 'Expiring Soon';
                    if (l.availability !== 'available') {
                      return (
                        <Tr key={l.medicineId}>
                          <Td className="font-medium text-slate-800">{l.name}</Td>
                          <Td>{l.required}</Td>
                          <td colSpan={4} className="px-4 py-3.5 align-middle">
                            <UnavailableNotice line={l} onViewInventory={() => viewInventory(l)} />
                          </td>
                        </Tr>
                      );
                    }
                    return (
                      <Tr key={l.medicineId}>
                        <Td className="font-medium text-slate-800">{l.name}</Td>
                        <Td>
                          {l.required}
                          {l.already > 0 && <div className="text-[11px] text-slate-500">{l.already} of {l.prescribed} already dispensed</div>}
                        </Td>
                        <Td>
                          {batchOptions.length > 0 ? (
                            <select value={l.batch?.batchNumber || ''} onChange={(e) => setBatchOverrides((o) => ({ ...o, [l.medicineId]: e.target.value }))} aria-label={`Batch for ${l.name}`} className="text-xs text-slate-900 border border-slate-300 rounded-md px-2 py-1.5 bg-white">
                              {batchOptions.map((b) => <option key={b.batchNumber} value={b.batchNumber}>{b.batchNumber}</option>)}
                            </select>
                          ) : (
                            <span className="text-xs text-rose-600 font-semibold">No batch available</span>
                          )}
                        </Td>
                        <Td className={cn(nearExpiry && 'text-amber-600 font-semibold')}>{l.batch ? formatDate(l.batch.expiryDate) : '—'}</Td>
                        <Td className="align-top"><StockCalc line={l} /></Td>
                        <Td>
                          {l.pack ? (
                            <>
                              <PackSelector line={l} onChange={(n) => setPacks(l.medicineId, n)} className="hidden xl:block w-[200px]" />
                              <div className="xl:hidden">
                                <div className="text-sm font-semibold text-slate-900 tabular-nums">{plural(l.pack.packs, 'pack')}</div>
                                <div className="text-[11px] text-slate-500">{l.qty} {l.pack.unitLabel} · adjust below</div>
                              </div>
                            </>
                          ) : (<>
                          <div className="inline-flex items-center">
                            <button type="button" aria-label={`Decrease ${l.name}`} disabled={l.qty <= 0} onClick={() => setQty(l.medicineId, Math.max(0, Math.min(l.qty, maxQty) - 1))} className="w-8 h-8 rounded-l-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed">−</button>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={l.raw}
                              aria-label={`Dispense quantity for ${l.name}`}
                              aria-invalid={!!l.qtyError}
                              onChange={(e) => setQty(l.medicineId, e.target.value.replace(/[^0-9]/g, ''))}
                              className={cn('w-14 h-8 text-center text-sm font-medium text-slate-900 bg-white border-y border-slate-300 tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500/40', l.qtyError && 'border-rose-400 bg-rose-50')}
                            />
                            <button type="button" aria-label={`Increase ${l.name}`} disabled={l.qty >= maxQty || !!l.qtyError} onClick={() => setQty(l.medicineId, l.qty + 1)} className="w-8 h-8 rounded-r-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed">+</button>
                          </div>
                          {l.qtyError ? (
                            <div className="text-[11px] font-medium text-rose-700 mt-0.5" role="alert">{l.qtyError}</div>
                          ) : (
                            <div className={cn('text-[11px] mt-0.5', l.qty === l.required ? 'text-slate-500' : 'text-amber-700 font-medium')}>
                              {l.qty === l.required ? 'as prescribed' : l.qty > l.required ? `${l.qty - l.required} above prescribed (${l.required})` : `${l.required - l.qty} below prescribed (${l.required})`}
                            </div>
                          )}
                          </>)}
                        </Td>
                      </Tr>
                    );
                  })}
                </tbody>
              </Table>

              {resolvedLines.some((l) => l.pack?.maxPacks > 0) && (
                <div className="mt-4 space-y-3">
                  {resolvedLines.filter((l) => l.pack?.maxPacks > 0).map((l) => (
                    <PackSummary key={l.medicineId} line={l} onChange={(n) => setPacks(l.medicineId, n)} onConfirm={(packs) => setPackConfirmed((c) => ({ ...c, [l.medicineId]: packs }))} />
                  ))}
                </div>
              )}

              {resolvedLines.some((l) => l.overConfirm?.needsConfirm) && (
                <div className="mt-4 space-y-3">
                  {resolvedLines.filter((l) => l.overConfirm?.needsConfirm).map((l) => (
                    <div key={l.medicineId} className="rounded-xl border border-slate-200 bg-white p-4">
                      <div className="text-sm font-semibold text-slate-900 mb-3">{l.name}</div>
                      <dl className="grid grid-cols-3 gap-3">
                        <div className="min-w-0"><dt className="text-[11px] uppercase tracking-wide text-slate-500 font-semibold">Prescribed</dt><dd className="text-sm font-semibold text-slate-900 tabular-nums mt-0.5">{l.required} {l.medicine?.unit}</dd></div>
                        <div className="min-w-0"><dt className="text-[11px] uppercase tracking-wide text-slate-500 font-semibold">Dispensing</dt><dd className="text-sm font-bold text-teal-800 tabular-nums mt-0.5">{l.qty} {l.medicine?.unit}</dd></div>
                        <div className="min-w-0"><dt className="text-[11px] uppercase tracking-wide text-slate-500 font-semibold">Above prescription</dt><dd className="text-sm font-semibold text-amber-700 tabular-nums mt-0.5">+{l.qty - l.required}</dd></div>
                      </dl>
                      <div className="flex items-start gap-2 mt-3 text-xs text-sky-800 bg-sky-50 border border-sky-200 rounded-lg px-3 py-2">
                        <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                        <span>This quantity is more than the doctor prescribed. Please confirm before continuing.</span>
                      </div>
                      <label htmlFor={`qty-confirm-${l.medicineId}`} className="flex items-start gap-2.5 mt-3 text-sm text-slate-700 cursor-pointer select-none">
                        <input id={`qty-confirm-${l.medicineId}`} type="checkbox" checked={l.overConfirm.confirmed} onChange={(e) => setQtyConfirmed((c) => ({ ...c, [l.medicineId]: e.target.checked ? l.qty : null }))} className="w-4 h-4 mt-0.5 shrink-0 rounded border-slate-300 text-teal-700 focus:ring-teal-500" />
                        <span>I confirm dispensing {l.qty} {l.medicine?.unit} for {l.required} prescribed.</span>
                      </label>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-4 space-y-2">
                {unavailable.length > 0 && (
                  <div className="flex items-center gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    {allUnavailable
                      ? 'Nothing on this prescription can be dispensed until stock is available.'
                      : `${plural(unavailable.length, 'medicine')} can't be dispensed now — the rest will be recorded as a partial dispense.`}
                  </div>
                )}
                {hasShortfall && <div className="flex items-center gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2"><AlertTriangle className="w-3.5 h-3.5" /> Available stock is insufficient for the full prescribed quantity — this will be a partial dispense.</div>}
                {hasNearExpiry && <div className="flex items-center gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2"><AlertTriangle className="w-3.5 h-3.5" /> Selected batch for one or more items is expiring within 30 days.</div>}
              </div>
            </div>
          )}

          {step === 'confirm' && (
            <div>
              <h3 className="text-sm font-bold text-slate-800 mb-4">Step 4 — Dispensing Summary</h3>
              <Table>
                <THead>
                  <Th>Medicine</Th>
                  <Th>Batch</Th>
                  <Th>Qty</Th>
                  <Th>Unit Price</Th>
                  <Th className="text-right">Subtotal</Th>
                </THead>
                <tbody>
                  {resolvedLines.map((l) => (
                    <Tr key={l.medicineId}>
                      <Td className="font-medium text-slate-800">{l.name}</Td>
                      <Td>{l.batch?.batchNumber || '—'}</Td>
                      <Td>
                        {l.availability !== 'available' ? <span className="text-slate-500">Not available</span> : l.qty}
                        {l.pack && l.qty > 0 && <div className="text-[11px] text-slate-500">{plural(l.pack.packs, 'pack')} × {l.pack.packSize} {l.pack.unitLabel}</div>}
                      </Td>
                      <Td>₹{l.medicine?.unitPrice || 0}</Td>
                      <Td className="text-right font-semibold">₹{(l.qty * (l.medicine?.unitPrice || 0)).toLocaleString('en-IN')}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
              <div className="flex justify-end mt-3">
                <div className="text-sm font-bold text-slate-800">Total: ₹{totalAmount.toLocaleString('en-IN')}</div>
              </div>
            </div>
          )}
        </Card>
      )}

      {!dispensed && (
        <div className="flex items-center justify-between mt-5">
          <Button variant="ghost" icon={ChevronLeft} onClick={goBack} disabled={stepIndex === 0}>Back</Button>
          {stepIndex < STEPS.length - 1 ? (
            <Button onClick={goNext} disabled={(step === 'patient' && !patientVerified) || (step === 'availability' && (hasQtyError || hasUnconfirmed))}>Continue</Button>
          ) : (
            <Button icon={PackageCheck} onClick={handleConfirm} loading={confirming} disabled={hasQtyError || hasUnconfirmed || resolvedLines.every((l) => l.qty === 0)}>Dispense Prescription</Button>
          )}
        </div>
      )}
    </div>
  );
};
