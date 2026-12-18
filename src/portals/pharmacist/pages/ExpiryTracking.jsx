import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { CalendarClock, Eye, Trash2, Undo2, Truck, CheckCircle2 } from 'lucide-react';
import { useToast } from '../components/Toast';
import { ConfirmDialog } from '../components/Overlay';
import { PageHeader, StatusBadge, Table, THead, Th, Tr, Td, EmptyState, IconButton, Button, SearchInput } from '../components/PharmacyUI';
import { pharmacyService, apiErrorMessage } from '../services/pharmacyService';
import { formatDate } from '../utils/date';
import { cn } from '../../../utils/cn';

const expiryApi = pharmacyService.expiry;

const GROUPS = [
  { key: 'expired', label: 'Expired', tone: 'text-rose-700 bg-rose-50 border-rose-200', test: (d) => d < 0 },
  { key: '7', label: 'Within 7 Days', tone: 'text-rose-700 bg-rose-50/70 border-rose-100', test: (d) => d >= 0 && d <= 7 },
  { key: '30', label: 'Within 30 Days', tone: 'text-amber-700 bg-amber-50 border-amber-200', test: (d) => d > 7 && d <= 30 },
  { key: '90', label: 'Within 90 Days', tone: 'text-sky-700 bg-sky-50 border-sky-200', test: (d) => d > 30 && d <= 90 },
  { key: '90plus', label: '90+ Days', tone: 'text-slate-600 bg-slate-50 border-slate-200', test: (d) => d > 90 },
];

const day = (iso) => (iso ? String(iso).slice(0, 10) : null); // API dates are ISO; the screen uses YYYY-MM-DD

// GET /pharmacy-expiry/batches row -> screen row. Tabs use the server's DaysLeft (same ranges as the Bucket column).
const toBatch = (r) => {
  const days = Number(r.DaysLeft);
  return {
    batchId: r.BatchId,
    medicineId: r.MedicineId,
    medicineName: r.MedicineName,
    batchNumber: r.BatchNumber,
    expiryDate: day(r.ExpiryDate),
    quantity: r.Quantity,
    unit: r.Unit || '',
    supplier: r.SupplierName || '',
    days,
    group: GROUPS.find((g) => g.test(days))?.key,
    batchStatus: days < 0 ? 'Expired' : days <= 30 ? 'Expiring Soon' : 'Active',
  };
};

// GET /pharmacy-expiry/returns row -> Returns log row.
const toReturn = (r) => ({
  returnId: r.ReturnId,
  id: r.ReturnNumber,
  date: day(r.CreatedAt),
  medicineName: r.MedicineName,
  batchNumber: r.BatchNumber,
  type: r.ReturnType || 'Supplier Return',
  quantity: r.Quantity,
  source: r.Source || r.SupplierName || '',
  reason: r.Reason || '',
  status: r.Status,
});

export const ExpiryTracking = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [active, setActive] = useState(location.state?.bucket || 'expired');
  const [search, setSearch] = useState('');
  const [disposeRow, setDisposeRow] = useState(null);
  const [returnRow, setReturnRow] = useState(null);
  const [saving, setSaving] = useState(false);
  const [statusBusy, setStatusBusy] = useState(null); // returnId being updated
  const [batches, setBatches] = useState({ rows: [], loading: true, error: '' });
  const [returnsList, setReturnsList] = useState({ rows: [], loading: true, error: '' });

  const loadBatches = useCallback(() => {
    setBatches((b) => ({ ...b, loading: true, error: '' }));
    return expiryApi.batches()
      .then((rows) => setBatches({ rows: rows.map(toBatch).sort((a, b) => a.days - b.days), loading: false, error: '' }))
      .catch((e) => setBatches({ rows: [], loading: false, error: apiErrorMessage(e, 'Could not load batches.') }));
  }, []);
  const loadReturns = useCallback(() => {
    setReturnsList((r) => ({ ...r, loading: true, error: '' }));
    return expiryApi.returns()
      .then((rows) => setReturnsList({ rows: rows.map(toReturn), loading: false, error: '' }))
      .catch((e) => setReturnsList({ rows: [], loading: false, error: apiErrorMessage(e, 'Could not load the returns log.') }));
  }, []);
  useEffect(() => { loadBatches(); loadReturns(); }, [loadBatches, loadReturns]);

  const rows = batches.rows;
  const returns = returnsList.rows;
  // Search narrows every tab (medicine, batch or supplier), so the tab counts show where the matches are.
  const q = search.trim().toLowerCase();
  const matched = q ? rows.filter((r) => `${r.medicineName} ${r.batchNumber} ${r.supplier}`.toLowerCase().includes(q)) : rows;
  const counts = Object.fromEntries(GROUPS.map((g) => [g.key, matched.filter((r) => r.group === g.key).length]));
  const activeRows = matched.filter((r) => r.group === active);
  const otherTabs = q && !activeRows.length ? GROUPS.filter((g) => counts[g.key] > 0) : [];

  // Sending a batch back takes it out of stock, so it asks for confirmation first.
  const confirmReturn = async () => {
    const r = returnRow;
    setSaving(true);
    try {
      const body = { batchId: r.batchId, quantity: r.quantity, reason: r.days < 0 ? 'Batch expired' : `Batch expiring in ${r.days} days` };
      if (r.supplier) body.source = r.supplier; // blank -> the database uses the supplier name
      const res = await expiryApi.createReturn(body);
      toast(res?.message || 'Supplier return created.', 'success');
      setReturnRow(null);
      loadBatches();
      loadReturns();
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
    } finally {
      setSaving(false);
    }
  };
  const NEXT_RETURN = { Pending: ['Dispatched', 'Mark sent', Truck], Dispatched: ['Accepted', 'Supplier accepted', CheckCircle2] };

  const changeReturnStatus = async (r, status) => {
    setStatusBusy(r.returnId);
    try {
      const res = await expiryApi.setReturnStatus(r.returnId, status);
      toast(res?.message || `${r.id} marked as ${status}.`, 'info');
      loadReturns();
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
      loadReturns();
    } finally {
      setStatusBusy(null);
    }
  };

  const confirmDispose = async () => {
    if (!disposeRow) return;
    setSaving(true);
    try {
      const res = await pharmacyService.inventory.adjustStock(disposeRow.medicineId, {
        batchId: disposeRow.batchId,
        adjustmentType: 'Expired',
        quantity: disposeRow.quantity,
        reason: 'Marked for disposal from Expiry Tracking',
      });
      toast(res?.message || 'Batch marked for disposal.', 'success');
      setDisposeRow(null);
      loadBatches();
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader title="Expiry Tracking" subtitle="Batches grouped by time remaining until expiry." />

      <SearchInput value={search} onChange={setSearch} placeholder="Search medicine, batch or supplier..." className="w-full sm:w-80 mb-4" />

      <div className="flex flex-wrap gap-2 mb-5">
        {GROUPS.map((g) => (
          <button
            key={g.key}
            onClick={() => setActive(g.key)}
            className={cn('px-4 py-2 rounded-lg text-xs font-semibold border transition-colors', active === g.key ? 'bg-teal-800 text-white border-teal-800' : cn('hover:brightness-95', g.tone))}
          >
            {g.label} <span className="opacity-70">({counts[g.key] || 0})</span>
          </button>
        ))}
      </div>

      {batches.loading && !rows.length ? (
        <p className="py-16 text-center text-sm text-slate-500">Loading batches…</p>
      ) : batches.error ? (
        <EmptyState icon={CalendarClock} title="Could not load batches" subtitle={batches.error} />
      ) : activeRows.length === 0 ? (
        q ? (
          <EmptyState
            icon={CalendarClock}
            title={`No batches match “${search.trim()}” in this tab`}
            subtitle={otherTabs.length ? `Found in: ${otherTabs.map((g) => `${g.label} (${counts[g.key]})`).join(', ')}.` : 'Try a different medicine, batch or supplier.'}
            action={otherTabs.length ? <Button size="sm" variant="secondary" onClick={() => setActive(otherTabs[0].key)}>Show {otherTabs[0].label}</Button> : <Button size="sm" variant="secondary" onClick={() => setSearch('')}>Clear search</Button>}
          />
        ) : (
          <EmptyState icon={CalendarClock} title="Nothing in this window" subtitle="No batches fall into this expiry range." />
        )
      ) : (
        <Table>
          <THead>
            <Th>Medicine</Th>
            <Th>Batch</Th>
            <Th>Expiry Date</Th>
            <Th>Days Left</Th>
            <Th>Quantity</Th>
            <Th>Supplier</Th>
            <Th>Status</Th>
            <Th className="text-right">Actions</Th>
          </THead>
          <tbody>
            {activeRows.map((r) => (
              <Tr key={r.batchId}>
                <Td className="font-medium text-slate-800">{r.medicineName}</Td>
                <Td>{r.batchNumber}</Td>
                <Td>{formatDate(r.expiryDate)}</Td>
                <Td className={cn('font-semibold', r.days < 0 ? 'text-rose-600' : r.days <= 7 ? 'text-rose-600' : r.days <= 30 ? 'text-amber-600' : 'text-slate-500')}>{r.days < 0 ? `${Math.abs(r.days)}d overdue` : `${r.days}d`}</Td>
                <Td>{r.quantity} {r.unit}</Td>
                <Td className="max-w-[160px] truncate">{r.supplier}</Td>
                <Td><StatusBadge status={r.batchStatus} /></Td>
                <Td className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <IconButton icon={Eye} label="View batch" onClick={() => navigate('/portal/pharmacist/inventory', { state: { focusId: r.medicineId } })} />
                    <IconButton icon={Undo2} label="Return to supplier" onClick={() => setReturnRow(r)} />
                    <IconButton icon={Trash2} label="Mark for disposal" onClick={() => setDisposeRow(r)} />
                  </div>
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}

      <section className="mt-8">
        <h2 className="text-sm font-bold text-slate-800 mb-1">Returns log</h2>
        <p className="text-xs text-slate-500 mb-3">Supplier returns are removed from stock when logged. Track them until the supplier accepts the return.</p>
        {returnsList.loading && !returns.length ? (
          <p className="py-10 text-center text-sm text-slate-500">Loading returns…</p>
        ) : returnsList.error ? (
          <EmptyState icon={Undo2} title="Could not load the returns log" subtitle={returnsList.error} />
        ) : returns.length === 0 ? (
          <EmptyState icon={Undo2} title="No returns yet" subtitle="Use “Return to supplier” on a batch above." />
        ) : (
          <Table>
            <THead>
              <Th>Return</Th>
              <Th>Medicine / Batch</Th>
              <Th>Type</Th>
              <Th>Qty</Th>
              <Th>Supplier / Source</Th>
              <Th>Status</Th>
              <Th className="text-right">Action</Th>
            </THead>
            <tbody>
              {returns.map((r) => {
                const next = r.type === 'Supplier Return' && NEXT_RETURN[r.status];
                return (
                  <Tr key={r.returnId}>
                    <Td className="whitespace-nowrap"><div className="font-medium text-slate-800">{r.id}</div><div className="text-[11px] text-slate-400">{formatDate(r.date)}</div></Td>
                    <Td><div className="text-slate-800">{r.medicineName}</div><div className="text-[11px] text-slate-400">{r.batchNumber}</div></Td>
                    <Td className="whitespace-nowrap">{r.type}</Td>
                    <Td>{r.quantity}</Td>
                    <Td className="max-w-[180px]"><div className="truncate" title={r.source}>{r.source}</div><div className="text-[11px] text-slate-400 truncate" title={r.reason}>{r.reason}</div></Td>
                    <Td><StatusBadge status={r.status} /></Td>
                    <Td className="text-right">
                      {next ? <Button size="sm" variant="secondary" icon={next[2]} loading={statusBusy === r.returnId} disabled={statusBusy != null} onClick={() => changeReturnStatus(r, next[0])}>{next[1]}</Button> : <span className="text-xs text-slate-400">—</span>}
                    </Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </section>

      <ConfirmDialog
        open={!!returnRow}
        onClose={() => !saving && setReturnRow(null)}
        onConfirm={confirmReturn}
        loading={saving}
        title="Return batch to supplier?"
        description={returnRow ? `All ${returnRow.quantity} ${returnRow.unit} of batch ${returnRow.batchNumber} (${returnRow.medicineName}) will be removed from stock and logged as a return to ${returnRow.supplier || 'the supplier'}.` : ''}
        confirmLabel="Return to supplier"
      />

      <ConfirmDialog
        open={!!disposeRow}
        onClose={() => !saving && setDisposeRow(null)}
        onConfirm={confirmDispose}
        loading={saving}
        title="Mark batch for disposal?"
        description={disposeRow ? `This will remove all ${disposeRow.quantity} ${disposeRow.unit} of batch ${disposeRow.batchNumber} (${disposeRow.medicineName}) from stock as disposed/expired.` : ''}
        confirmLabel="Mark for Disposal"
        tone="danger"
      />
    </div>
  );
};
