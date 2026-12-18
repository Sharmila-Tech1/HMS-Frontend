import React, { useEffect, useState } from 'react';
import { PackageCheck, Truck, CheckCircle2, ArrowLeft } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useToast } from '../components/Toast';
import { Drawer } from '../components/Overlay';
import { PageHeader, Card, Button, StatusBadge, Table, THead, Th, Tr, Td, EmptyState } from '../components/PharmacyUI';
import { pharmacyService, apiErrorMessage } from '../services/pharmacyService';
import { formatDate } from '../utils/date';
import { formatCurrency, BATCH_RE, BATCH_MESSAGE } from '../utils/pharmacyHelpers';
import { unitPlural } from './Inventory';
import { toPO, toPODetail } from './PurchaseOrders';
import { cn } from '../../../utils/cn';

const poApi = pharmacyService.purchaseOrders;
const recvInput = 'w-full px-2.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500';
const recvBad = 'border-rose-400 focus:ring-rose-500/30 focus:border-rose-500';
const normBatch = (v) => String(v || '').trim().toLowerCase();
const isDbId = (id) => /^\d+$/.test(String(id ?? ''));

// po = toPODetail(GET /pharmacy-purchase-orders/:id). Lines are keyed by PurchaseOrderItemId.
const ReceiveDrawer = ({ open, po, onClose, onReceived }) => {
  const toast = useToast();
  const [lines, setLines] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [attempted, setAttempted] = useState(false);

  // Start from what is still due, at the price agreed on the order. Batch and expiry are
  // left blank on purpose: they must be copied from the box, never guessed.
  useEffect(() => {
    if (!po) return;
    const initial = {};
    po.items.forEach((item) => {
      if (item.dueQty <= 0) return;
      initial[item.id] = { quantity: String(item.dueQty), batchNumber: '', expiryDate: '', purchasePrice: String(item.unitCost ?? '') };
    });
    setLines(initial);
    setSubmitting(false);
    setAttempted(false);
  }, [po]);

  const pendingItems = po ? po.items.filter((item) => item.dueQty > 0) : [];
  const updateLine = (itemId, patch) => setLines((prev) => ({ ...prev, [itemId]: { ...prev[itemId], ...patch } }));
  const today = new Date().toLocaleDateString('en-CA'); // local date (YYYY-MM-DD), not UTC
  const tomorrow = (() => { const d = new Date(); d.setDate(d.getDate() + 1); return d.toLocaleDateString('en-CA'); })(); // earliest expiry the picker offers

  // Per-line problems. A line received as 0 needs nothing else (it simply hasn't arrived).
  // Batch numbers already in the database are checked by the server (409 message).
  const problems = {};
  pendingItems.forEach((item) => {
    const l = lines[item.id] || {};
    const remaining = item.dueQty;
    const p = {};
    const q = String(l.quantity ?? '').trim();
    if (!/^\d+$/.test(q) || Number(q) > remaining) p.quantity = `Enter 0 to ${remaining}.`;
    else if (Number(q) > 0) {
      const b = normBatch(l.batchNumber);
      const dupInForm = pendingItems.some((o) => o !== item && normBatch(lines[o.id]?.batchNumber) === b && Number(lines[o.id]?.quantity) > 0);
      if (!b) p.batchNumber = 'Enter the batch number from the box.';
      else if (!BATCH_RE.test(b)) p.batchNumber = BATCH_MESSAGE;
      else if (dupInForm) p.batchNumber = 'This batch number is used twice on this receipt.';
      if (!l.expiryDate) p.expiryDate = 'Enter the expiry date from the box.';
      else if (l.expiryDate <= today) p.expiryDate = 'Expired or expiring today — do not accept.';
      if (!/^\d+(\.\d{1,2})?$/.test(String(l.purchasePrice ?? '').trim()) || Number(l.purchasePrice) <= 0) p.purchasePrice = 'Enter the price paid.';
    }
    if (Object.keys(p).length) problems[item.id] = p;
  });
  const receivingAny = pendingItems.some((item) => Number(lines[item.id]?.quantity) > 0);
  const valid = receivingAny && Object.keys(problems).length === 0;

  const submit = async () => {
    if (submitting || !po) return;
    if (!valid) { setAttempted(true); return; }
    setSubmitting(true);
    // One line per item still due; a line received as 0 sends only its id and quantity.
    const receiveLines = pendingItems.map((item) => {
      const l = lines[item.id];
      const quantity = Number(l.quantity);
      return quantity > 0
        ? { purchaseOrderItemId: item.id, quantity, batchNumber: l.batchNumber.trim(), expiryDate: l.expiryDate, purchasePrice: Number(l.purchasePrice) }
        : { purchaseOrderItemId: item.id, quantity: 0 };
    });
    try {
      const res = await poApi.receive(po.id, receiveLines);
      toast(res.message || `Stock received against ${po.poNumber}.`, 'success');
      onClose();
      onReceived();
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
      setSubmitting(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={po ? `Receive Goods — ${po.poNumber}` : 'Receive Goods'}
      subtitle={po ? `Supplier: ${po.supplierName}` : ''}
      width="max-w-2xl"
      footer={<>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button icon={PackageCheck} onClick={submit} loading={submitting} disabled={!po || pendingItems.length === 0}>Confirm Receipt</Button>
      </>}
    >
      {!po ? (
        <p className="py-10 text-center text-sm text-slate-500">Loading order…</p>
      ) : (
      <div className="space-y-4">
        <div className="flex items-start gap-2 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5">
          <Truck className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>Check each box: enter the quantity that arrived, and copy the batch number and expiry date from the pack. Put <b>0</b> for anything that hasn't arrived — the order stays open for the rest.</span>
        </div>
        {pendingItems.length === 0 && <p className="text-sm text-slate-500">Nothing is still due on this order.</p>}
        {pendingItems.map((item) => {
          const l = lines[item.id] || {};
          const remaining = item.dueQty;
          const units = unitPlural(item.unit);
          const p = attempted ? problems[item.id] || {} : {};
          const skipped = String(l.quantity).trim() === '0';
          return (
            <div key={item.id} className={cn('border rounded-xl p-3.5', skipped ? 'border-slate-200 bg-slate-50/60' : 'border-slate-200')}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <span className="font-semibold text-sm text-slate-900">{item.medicineName}</span>
                <span className="text-xs text-slate-500 tabular-nums">Ordered {item.quantity} {units}{item.receivedQty ? ` · Already received ${item.receivedQty}` : ''} · Due {remaining}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label htmlFor={`rq-${item.id}`} className="block text-[11px] font-semibold text-slate-600 mb-1">Received <span className="font-normal text-slate-500">({units})</span></label>
                  <input id={`rq-${item.id}`} type="number" inputMode="numeric" min={0} max={remaining} step={1} value={l.quantity ?? ''} onChange={(e) => updateLine(item.id, { quantity: e.target.value })} aria-invalid={!!p.quantity} className={cn(recvInput, p.quantity && recvBad)} />
                  {p.quantity && <p className="mt-1 text-[11px] font-medium text-rose-700">{p.quantity}</p>}
                </div>
                <div>
                  <label htmlFor={`rb-${item.id}`} className="block text-[11px] font-semibold text-slate-600 mb-1">Batch number</label>
                  <input id={`rb-${item.id}`} value={l.batchNumber || ''} onChange={(e) => updateLine(item.id, { batchNumber: e.target.value })} disabled={skipped} maxLength={50} placeholder="e.g. BATCH-2501" aria-invalid={!!p.batchNumber} className={cn(recvInput, 'disabled:bg-slate-100 disabled:text-slate-400', p.batchNumber && recvBad)} />
                  {p.batchNumber && <p className="mt-1 text-[11px] font-medium text-rose-700">{p.batchNumber}</p>}
                </div>
                <div>
                  <label htmlFor={`re-${item.id}`} className="block text-[11px] font-semibold text-slate-600 mb-1">Expiry date</label>
                  <input id={`re-${item.id}`} type="date" min={tomorrow} max="9999-12-31" value={l.expiryDate || ''} onChange={(e) => updateLine(item.id, { expiryDate: e.target.value })} disabled={skipped} aria-invalid={!!p.expiryDate} className={cn(recvInput, 'disabled:bg-slate-100 disabled:text-slate-400', p.expiryDate && recvBad)} />
                  {p.expiryDate && <p className="mt-1 text-[11px] font-medium text-rose-700">{p.expiryDate}</p>}
                </div>
                <div>
                  <label htmlFor={`rp-${item.id}`} className="block text-[11px] font-semibold text-slate-600 mb-1">Price each <span className="font-normal text-slate-500">(₹)</span></label>
                  <input id={`rp-${item.id}`} type="number" inputMode="decimal" min={0} step="0.01" value={l.purchasePrice ?? ''} onChange={(e) => updateLine(item.id, { purchasePrice: e.target.value })} disabled={skipped} aria-invalid={!!p.purchasePrice} className={cn(recvInput, 'disabled:bg-slate-100 disabled:text-slate-400', p.purchasePrice && recvBad)} />
                  {p.purchasePrice ? <p className="mt-1 text-[11px] font-medium text-rose-700">{p.purchasePrice}</p>
                    : Number(l.purchasePrice) !== Number(item.unitCost) && !skipped && <p className="mt-1 text-[11px] text-amber-700">Order price was {formatCurrency(item.unitCost)}</p>}
                </div>
              </div>
            </div>
          );
        })}
        {attempted && !receivingAny && <p className="text-xs font-medium text-rose-700" role="alert">Enter a received quantity for at least one medicine.</p>}
        {attempted && receivingAny && !valid && <p className="text-xs font-medium text-rose-700" role="alert">Fix the fields marked in red to confirm the receipt.</p>}
      </div>
      )}
    </Drawer>
  );
};

export const GoodsReceived = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [list, setList] = useState({ rows: [], loading: true, error: '' });
  const [receipts, setReceipts] = useState([]);
  // Opened from Purchase Orders → "Receive goods": open that order straight away.
  const [receivingId, setReceivingId] = useState(isDbId(location.state?.receiveId) ? Number(location.state.receiveId) : null);
  const [receivingPo, setReceivingPo] = useState(null);
  const [version, setVersion] = useState(0);
  const refresh = () => setVersion((v) => v + 1);

  // Orders that can be received (Ordered + Partially Received) and the latest receipts.
  useEffect(() => {
    let live = true;
    setList((l) => ({ ...l, loading: true, error: '' }));
    poApi.list({ receivableOnly: true })
      .then(({ rows }) => live && setList({ rows: rows.map(toPO), loading: false, error: '' }))
      .catch((e) => live && setList({ rows: [], loading: false, error: apiErrorMessage(e, 'Could not load orders awaiting receipt.') }));
    poApi.recentReceipts(8)
      .then((rows) => live && setReceipts(rows.map((r) => ({
        id: r.RowId,
        message: r.MedicineName ? `${r.MedicineName}: ${r.Message}` : r.Message,
        timestamp: r.CreatedAt,
      }))))
      .catch(() => live && setReceipts([]));
    return () => { live = false; };
  }, [version]);

  // The order being received, with its items and what is still due.
  useEffect(() => {
    if (receivingId == null) { setReceivingPo(null); return undefined; }
    let live = true;
    setReceivingPo(null);
    poApi.get(receivingId)
      .then((d) => live && setReceivingPo(toPODetail(d)))
      .catch((e) => {
        if (!live) return;
        toast(apiErrorMessage(e, 'Could not open this purchase order.'), 'error');
        setReceivingId(null);
      });
    return () => { live = false; };
  }, [receivingId]); // eslint-disable-line react-hooks/exhaustive-deps

  const eligible = list.rows;

  return (
    <div>
      <PageHeader title="Goods Received" subtitle="Receive incoming stock against open purchase orders." actions={<Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/portal/pharmacist/purchase-orders')}>Back to Purchase Orders</Button>} />

      {list.error ? (
        <EmptyState icon={PackageCheck} title="Could not load orders" subtitle={list.error} action={<Button variant="secondary" onClick={refresh}>Try again</Button>} />
      ) : list.loading && !eligible.length ? (
        <p className="py-16 text-center text-sm text-slate-500">Loading orders awaiting receipt…</p>
      ) : eligible.length === 0 ? (
        <EmptyState icon={PackageCheck} title="Nothing awaiting receipt" subtitle="Purchase orders will appear here once they're approved." />
      ) : (
        <Table>
          <THead>
            <Th>PO Number</Th>
            <Th>Supplier</Th>
            <Th>Items</Th>
            <Th>Total</Th>
            <Th>Status</Th>
            <Th className="text-right">Action</Th>
          </THead>
          <tbody>
            {eligible.map((po) => (
              <Tr key={po.id}>
                <Td className="font-semibold text-slate-900">{po.poNumber}</Td>
                <Td>{po.supplierName}</Td>
                <Td>{po.itemCount}</Td>
                <Td className="font-medium">{formatCurrency(po.totalAmount)}</Td>
                <Td><StatusBadge status={po.status} /></Td>
                <Td className="text-right"><Button size="sm" icon={PackageCheck} onClick={() => setReceivingId(po.id)}>Receive</Button></Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}

      <Card className="p-4 sm:p-5 mt-6 shadow-none rounded-xl">
        <div className="flex items-center gap-2 mb-3">
          <CheckCircle2 className="w-4 h-4 text-teal-700" />
          <h3 className="text-[15px] font-semibold text-slate-800">Recent Receipts</h3>
        </div>
        {receipts.length === 0 ? (
          <p className="text-[13px] text-slate-400">No stock has been received yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {receipts.map((a) => (
              <div key={a.id} className="flex items-center justify-between py-2.5 text-[13px]">
                <span className="text-slate-700">{a.message}</span>
                <span className="text-slate-400 text-xs whitespace-nowrap">{formatDate(a.timestamp)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <ReceiveDrawer open={receivingId != null} po={receivingPo} onClose={() => setReceivingId(null)} onReceived={refresh} />
    </div>
  );
};
