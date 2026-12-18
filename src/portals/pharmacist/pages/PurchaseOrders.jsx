import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Plus, Eye, Trash2, ClipboardList, CheckCircle2, PackageCheck } from 'lucide-react';
import { useToast } from '../components/Toast';
import { MoreMenu, unitPlural } from './Inventory';
import { Modal, Drawer, ConfirmDialog } from '../components/Overlay';
import { PageHeader, Button, StatusBadge, SearchInput, Select, SearchSelect, Pagination, Table, THead, Th, Tr, Td, EmptyState, IconButton, cleanText } from '../components/PharmacyUI';
import { AddSupplierModal } from '../components/AddSupplierModal';
import { pharmacyService, apiErrorMessage } from '../services/pharmacyService';
import { formatDate } from '../utils/date';
import { cn } from '../../../utils/cn';
import { formatCurrency } from '../utils/pharmacyHelpers';

const poApi = pharmacyService.purchaseOrders;
// One approval: Approve moves the PO to In Progress (saved as Ordered in one call — the backend allows Pending Approval -> Ordered),
// and Goods Received then makes it Partially Received / Received.
const STATUSES = ['Pending Approval', 'In Progress', 'Partially Received', 'Received', 'Cancelled'];
const STATUS_LABEL = { Approved: 'In Progress', Ordered: 'In Progress' };
// Status-only steps. Receiving is NOT a status change here: it goes through
// Goods Received, which adds the stock to inventory.
const RECEIVABLE = ['Ordered', 'Partially Received'];
const fieldCls = 'w-full px-2.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500';
const isQty = (v) => /^\d+$/.test(String(v).trim()) && Number(v) > 0;
const bad = 'border-rose-400 focus:ring-rose-500/30 focus:border-rose-500';
const isMoney = (v) => /^\d+(\.\d{1,2})?$/.test(String(v).trim()) && Number(v) > 0;
// Only numeric ids are database ids (a link may carry anything else, e.g. a PO number).
const isDbId = (id) => /^\d+$/.test(String(id ?? ''));

// ---- API rows -> the fields this page renders --------------------------------
const day = (iso) => (iso ? String(iso).slice(0, 10) : null); // API dates are ISO; the screen uses YYYY-MM-DD
export const toPO = (r) => ({
  id: r.PurchaseOrderId,
  poNumber: r.PoNumber || `PO-${r.PurchaseOrderId}`,
  supplierName: r.SupplierName || '',
  orderDate: day(r.OrderDate),
  itemCount: r.ItemCount ?? (r.items || []).length,
  totalAmount: Number(r.TotalAmount) || 0,
  dbStatus: r.Status, // the backend's status, used for the actions
  status: STATUS_LABEL[r.Status] || r.Status, // what the screen shows
});
// GET /pharmacy-purchase-orders/:id -> View drawer and the Receive Goods drawer.
export const toPODetail = (d) => ({
  ...toPO(d),
  supplierId: d.SupplierId,
  priority: d.Priority || 'Normal',
  notes: d.Notes || '',
  items: (d.items || []).map((i) => ({
    id: i.PurchaseOrderItemId,
    medicineId: i.MedicineId,
    medicineName: i.MedicineName,
    unit: i.Unit || 'unit',
    quantity: Number(i.OrderedQty) || 0,
    receivedQty: Number(i.ReceivedQty) || 0,
    dueQty: Number(i.DueQty) || 0,
    unitCost: Number(i.UnitCost) || 0,
  })),
});
// GET /pharmacy-purchase-orders/medicines -> Create PO medicine picker.
const toPOMedicine = (m) => ({
  id: m.MedicineId,
  name: m.MedicineName,
  unit: m.Unit || 'unit',
  supplierId: m.SupplierId ?? null,
  supplier: m.SupplierName || '',
  purchasePrice: m.PurchasePrice != null ? Number(m.PurchasePrice) : null,
  stock: Number(m.AvailableStock) || 0,
  reorderLevel: Number(m.ReorderLevel) || 0,
  onOrder: Number(m.OnOrderQty) || 0,
  suggested: Math.max(1, Number(m.SuggestedQty) || 1),
});

// Under each order line: the same stock figures Inventory shows, so the quantity can be checked.
const LineStock = ({ medicine, supplierId }) => {
  if (!medicine) return null;
  const units = unitPlural(medicine.unit);
  const low = medicine.stock <= medicine.reorderLevel;
  return (
    <div className="col-span-full -mt-1 space-y-0.5">
    <p className="text-xs text-slate-500 tabular-nums">
      Quantity and price are per <span className="font-semibold text-slate-700">{String(medicine.unit).toLowerCase()}</span>{' · '}
      In stock <span className={low ? 'font-semibold text-rose-700' : 'font-semibold text-slate-700'}>{medicine.stock}</span> {units}
      {' · '}Reorder level <span className="font-semibold text-slate-700">{medicine.reorderLevel}</span>
      {medicine.onOrder > 0 && <>{' · '}Already on order <span className="font-semibold text-slate-700">{medicine.onOrder}</span></>}
    </p>
    {medicine.supplierId && supplierId && String(medicine.supplierId) !== String(supplierId) && medicine.supplier && (
      <p className="text-xs font-medium text-amber-700">Usually supplied by {medicine.supplier} — check this supplier stocks it.</p>
    )}
    </div>
  );
};

// ── Create PO Modal ────────────────────────────────────────────────────────
// One order's details (View). Shared with Stock Alerts; `po` is null while it loads.
export const PODetailDrawer = ({ open, po, onClose }) => (
  <Drawer open={open} onClose={onClose} title={po?.poNumber || 'Purchase order'} subtitle={po ? `${po.supplierName} · ${po.status}` : ''}>
    {!po ? (
      <p className="py-10 text-center text-sm text-slate-500">Loading order…</p>
    ) : (
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div><div className="text-[11px] uppercase text-slate-400 font-semibold mb-0.5">Order Date</div><div className="text-slate-800 font-medium">{formatDate(po.orderDate)}</div></div>
          <div><div className="text-[11px] uppercase text-slate-400 font-semibold mb-0.5">Priority</div><StatusBadge status={po.priority} /></div>
          <div><div className="text-[11px] uppercase text-slate-400 font-semibold mb-0.5">Status</div><StatusBadge status={po.status} /></div>
        </div>
        <Table>
          <THead><Th>Medicine</Th><Th>Ordered</Th><Th>Received</Th><Th>Price each</Th><Th className="text-right">Subtotal</Th></THead>
          <tbody>
            {po.items.map((i) => (
              <Tr key={i.id}>
                <Td className="font-medium text-slate-800">{i.medicineName}</Td>
                <Td className="whitespace-nowrap">{i.quantity} <span className="text-xs text-slate-500">{unitPlural(i.unit)}</span></Td>
                <Td className="whitespace-nowrap">{i.receivedQty} <span className="text-xs text-slate-500">of {i.quantity}</span></Td>
                <Td>{formatCurrency(i.unitCost)}</Td>
                <Td className="text-right font-semibold">{formatCurrency(i.quantity * i.unitCost)}</Td>
              </Tr>
            ))}
          </tbody>
        </Table>
        <div className="flex justify-end text-sm font-bold text-slate-800">Total: {formatCurrency(po.totalAmount)}</div>
        {po.notes && <div><div className="text-[11px] uppercase text-slate-400 font-semibold mb-0.5">Notes</div><p className="text-sm text-slate-600">{po.notes}</p></div>}
      </div>
    )}
  </Drawer>
);

export const CreatePOModal = ({ open, onClose, prefillMedicineId, onCreated }) => {
  const toast = useToast();
  const [medicines, setMedicines] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [newSupplierName, setNewSupplierName] = useState(null); // open "Add New Supplier" with this name
  // New supplier saved: reload the supplier list and select it for this order.
  const supplierList = suppliers.map((s) => ({ value: String(s.SupplierId), label: s.SupplierName }));
  const supplierCreated = async (s) => {
    setNewSupplierName(null);
    try {
      const list = await pharmacyService.inventory.suppliers();
      setSuppliers(list);
      const created = list.find((x) => String(x.SupplierId) === String(s.SupplierId)) || list.find((x) => cleanText(x.SupplierName).toLowerCase() === s.SupplierName.toLowerCase());
      if (created) setSupplierId(String(created.SupplierId));
    } catch (e) {
      toast(apiErrorMessage(e, 'Supplier added, but the list could not be reloaded.'), 'error');
    }
  };
  const [loadState, setLoadState] = useState({ loading: false, error: '' });

  const [supplierId, setSupplierId] = useState('');
  const [priority, setPriority] = useState('Normal');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [attempted, setAttempted] = useState(false);

  const makePOItem = (m) => ({
    id: `poi-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    medicineId: m ? String(m.id) : '',
    quantity: m ? m.suggested : 1,
    // Buying price from Inventory (never the selling price); blank only if none was ever recorded.
    unitCost: m?.purchasePrice ? String(m.purchasePrice) : '',
  });

  // Fresh medicines (stock, on order, price) and suppliers every time the form opens.
  useEffect(() => {
    if (!open) return undefined;
    let live = true;
    setNotes('');
    setSubmitting(false);
    setAttempted(false);
    setItems([]);
    setLoadState({ loading: true, error: '' });
    Promise.all([poApi.medicines(), pharmacyService.inventory.suppliers()])
      .then(([meds, sups]) => {
        if (!live) return;
        const list = meds.map(toPOMedicine);
        setMedicines(list);
        setSuppliers(sups);
        const pre = isDbId(prefillMedicineId) ? list.find((m) => String(m.id) === String(prefillMedicineId)) : null;
        const preSupplier = pre && sups.find((s) => s.SupplierId === pre.supplierId);
        setSupplierId(String(preSupplier?.SupplierId ?? sups[0]?.SupplierId ?? ''));
        setPriority(pre ? 'Urgent' : 'Normal');
        setItems(list.length ? [makePOItem(pre || list[0])] : []);
        setLoadState({ loading: false, error: '' });
      })
      .catch((e) => live && setLoadState({ loading: false, error: apiErrorMessage(e, 'Could not load medicines and suppliers.') }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const medicineOf = (id) => medicines.find((m) => String(m.id) === String(id));

  // Field-specific update scoped to item ID
  const updatePurchaseOrderItem = (itemId, field, value) => {
    setItems((prev) =>
      prev.map((it) => (it.id === itemId ? { ...it, [field]: value } : it))
    );
  };

  const removePurchaseOrderItem = (itemId) => {
    setItems((prev) => prev.filter((it) => it.id !== itemId));
  };

  // New row: the first medicine not already on this order (one line per medicine).
  const addPurchaseOrderItem = () => {
    setItems((prev) => {
      const next = medicines.find((m) => !prev.some((it) => it.medicineId === String(m.id)));
      return next ? [...prev, makePOItem(next)] : prev;
    });
  };

  const handleMedicineChange = (itemId, value) => {
    setItems((prev) =>
      prev.map((it) => (it.id === itemId ? { ...makePOItem(medicineOf(value)), id: it.id, medicineId: value } : it))
    );
  };

  const getLineTotal = (item) => {
    const q = Number(item.quantity);
    const c = Number(item.unitCost);
    return Number.isFinite(q) && q > 0 && Number.isFinite(c) && c >= 0 ? q * c : 0;
  };

  const orderTotal = items.reduce((sum, it) => sum + getLineTotal(it), 0);

  const itemError = items.some((it) => !it.medicineId || !isQty(it.quantity) || !isMoney(it.unitCost));

  const supplierError = !supplierId ? 'Select a supplier.' : '';
  const valid = !supplierError && items.length > 0 && !itemError;

  // Problems are shown only after the first Create click, next to the field to fix.
  const submit = async () => {
    if (submitting || loadState.loading || loadState.error) return;
    if (!valid) { setAttempted(true); return; }
    setSubmitting(true);
    try {
      const res = await poApi.create({
        supplierId: Number(supplierId),
        priority,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        items: items.map((i) => ({
          medicineId: Number(i.medicineId),
          quantity: Number(i.quantity),
          unitCost: Number(i.unitCost),
        })),
      });
      toast(res.message || 'Purchase order created.', 'success');
      onClose();
      onCreated();
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
      setSubmitting(false);
    }
  };

  // Per-row medicine options: everything in the Inventory catalogue.
  // A medicine already on another row is left out, so it can't be ordered twice.
  const medicineOptions = (currentId) => {
    const taken = new Set(items.map((it) => it.medicineId).filter((id) => id !== currentId));
    return medicines.filter((m) => !taken.has(String(m.id))).map((m) => ({ value: String(m.id), label: m.name }));
  };

  return (
    <>
    <Modal
      open={open}
      onClose={onClose}
      title="Create Purchase Order"
      size="lg"
      footer={
        <>
          <div className="mr-auto text-sm font-semibold text-slate-700">
            Order Total: <span className="font-bold text-teal-800">{formatCurrency(orderTotal)}</span>
          </div>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} loading={submitting} disabled={loadState.loading || !!loadState.error || !medicines.length}>
            Create Purchase Order
          </Button>
        </>
      }
    >
      {loadState.loading ? (
        <p className="py-10 text-center text-sm text-slate-500">Loading medicines and suppliers…</p>
      ) : loadState.error ? (
        <p className="py-10 text-center text-sm font-medium text-rose-700" role="alert">{loadState.error}</p>
      ) : (
      <>
      <div className="grid sm:grid-cols-2 gap-4 mb-5">
        <div>
          <label htmlFor="po-supplier" className="block text-xs font-semibold text-slate-500 mb-1.5">Supplier</label>
          <SearchSelect id="po-supplier" value={supplierId} onChange={setSupplierId} options={supplierList} onAddNew={setNewSupplierName} addLabel="Add new supplier" noun="supplier" placeholder="Search supplier" aria-invalid={attempted && !!supplierError} className={cn(fieldCls, 'text-left', attempted && supplierError && bad)} />
          {attempted && supplierError && <p className="text-xs text-rose-700 mt-1">{supplierError}</p>}
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-500 mb-1.5">Priority</label>
          <Select value={priority} onChange={setPriority} label="Priority" options={['Normal', 'Urgent', 'Low'].map((p) => ({ value: p, label: p }))} />
        </div>
      </div>

      <div className="mb-2 flex items-center justify-between">
        <label className="block text-xs font-semibold text-slate-500">Medicine Items</label>
        <Button variant="ghost" size="sm" icon={Plus} onClick={addPurchaseOrderItem} disabled={!medicines.length}>
          Add Item
        </Button>
      </div>

      <div className="space-y-3 mb-5">
        <div className="hidden sm:grid grid-cols-[1fr_80px_100px_90px_32px] gap-2 text-[11px] font-semibold text-slate-500 px-0.5">
          <span>Medicine</span>
          <span>Quantity</span>
          <span>Price each (₹)</span>
          <span className="text-right">Line total</span>
          <span />
        </div>

        {items.map((item) => {
          const med = medicineOf(item.medicineId);
          const per = med ? String(med.unit).toLowerCase() : 'unit';
          const qtyBad = attempted && !isQty(item.quantity);
          const priceBad = attempted && !isMoney(item.unitCost);
          return (
          <div key={item.id} className="grid grid-cols-[1fr_80px] sm:grid-cols-[1fr_80px_100px_90px_32px] gap-2 items-center">
            {/* Medicine dropdown: searchable app list (like Supplier), so it opens inside the form, not over it. */}
            <SearchSelect
              id={`po-medicine-${item.id}`}
              aria-label="Medicine"
              value={item.medicineId}
              onChange={(v) => handleMedicineChange(item.id, v)}
              options={medicineOptions(item.medicineId)}
              noun="medicine"
              placeholder="Search medicine"
              className="w-full pl-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 placeholder:text-slate-500 cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-400"
            />

            {/* Quantity */}
            <input
              type="number"
              min={1}
              step={1}
              value={item.quantity}
              onChange={(e) => updatePurchaseOrderItem(item.id, 'quantity', e.target.value)}
              aria-label="Quantity"
              aria-invalid={qtyBad}
              className={cn(fieldCls, qtyBad && bad)}
            />

            {/* Price each — buying price per stock unit, filled in from Inventory */}
            <input
              type="number"
              min={0}
              step="0.01"
              value={item.unitCost}
              onChange={(e) => updatePurchaseOrderItem(item.id, 'unitCost', e.target.value)}
              placeholder="e.g. 12.50"
              aria-label={`Price each, per ${per}`}
              aria-invalid={priceBad}
              className={cn(fieldCls, priceBad && bad)}
            />

            {/* Line total */}
            <span className="text-sm font-medium text-slate-900 text-right tabular-nums">
              {formatCurrency(getLineTotal(item))}
            </span>

            {/* Remove */}
            <button
              type="button"
              aria-label="Remove item"
              disabled={items.length === 1}
              onClick={() => removePurchaseOrderItem(item.id)}
              className="w-8 h-8 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center disabled:opacity-30 disabled:pointer-events-none transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <LineStock medicine={med} supplierId={supplierId} />
            {(qtyBad || priceBad) && (
              <p className="col-span-full -mt-1 text-xs font-medium text-rose-700">
                {[qtyBad && 'Enter a quantity of 1 or more (whole number).', priceBad && `Enter the price you pay per ${per}, e.g. 12.50.`].filter(Boolean).join(' ')}
              </p>
            )}
          </div>
          );
        })}
        {!medicines.length && <p className="text-sm text-slate-500">No active medicines yet.</p>}
        {/* New medicines are added only in Inventory, so the catalogue has one entry point. */}
        <p className="text-xs text-slate-500">
          Medicine not listed?{' '}
          <Link to="/portal/pharmacist/inventory" onClick={onClose} className="font-semibold text-teal-700 hover:text-teal-800 hover:underline">Add it in Inventory first</Link>
          , then use its Create PO button.
        </p>
      </div>

      <div>
        <label htmlFor="po-notes" className="block text-xs font-semibold text-slate-500 mb-1.5">Notes</label>
        <textarea id="po-notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} rows={2} className="w-full px-3 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-teal-500/40" />
      </div>

      {attempted && !valid && <p className="text-xs font-medium text-rose-700 mt-3" role="alert">Fix the fields marked in red to create the order.</p>}
      </>
      )}
    </Modal>
    <AddSupplierModal open={newSupplierName != null} initialName={newSupplierName || ''} existing={suppliers} onClose={() => setNewSupplierName(null)} onCreated={supplierCreated} />
    </>
  );
};

// Uses the inventory row menu (portal + flip-up) so it is never clipped on the last rows.
const RowMenu = ({ po, onApprove, onReceive, onCancel }) => {
  const items = [
    // Approved = half-way (the second save failed): Approve again finishes it.
    ['Pending Approval', 'Approved'].includes(po.dbStatus) && { label: 'Approve Order', icon: CheckCircle2, onClick: onApprove, primary: true },
    RECEIVABLE.includes(po.dbStatus) && { label: 'Receive goods', icon: PackageCheck, onClick: onReceive },
    !['Received', 'Cancelled'].includes(po.status) && { label: 'Cancel order', icon: Trash2, onClick: onCancel, danger: true },
  ].filter(Boolean);
  return items.length ? <MoreMenu items={items} /> : null;
};

export const PurchaseOrders = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [cancelPo, setCancelPo] = useState(null); // PO waiting for cancel confirmation
  const [cancelling, setCancelling] = useState(false);
  const [status, setStatus] = useState('All');
  // Opened from Inventory / Stock Alerts: create a PO for a medicine, or view a specific order.
  const [createOpen, setCreateOpen] = useState(!!location.state?.createFor);
  const [prefillId, setPrefillId] = useState(location.state?.createFor || null);
  const [activeId, setActiveId] = useState(isDbId(location.state?.focusId) ? Number(location.state.focusId) : null);
  const [list, setList] = useState({ rows: [], loading: true, error: '', totalRows: null });
  // Server-side paging: used only once the API returns meta.totalRows. Until then the API sends
  // every order and no page bar is shown (no fake paging on the browser).
  const [pageSize, setPageSize] = useState(25);
  const pageKey = `${query}|${status}|${pageSize}`;
  const [pager, setPager] = useState({ key: pageKey, page: 1 });
  const page = pager.key === pageKey ? pager.page : 1; // new search / status / size → page 1, same request
  const setPage = (n) => setPager({ key: pageKey, page: n });
  const totalOrders = useRef(0); // last known "all POs" count (the API sends null when a filter finds nothing)
  const [detail, setDetail] = useState(null);
  const [version, setVersion] = useState(0);
  const refresh = () => setVersion((v) => v + 1);

  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  // Search and status filter run on the server.
  useEffect(() => {
    let live = true;
    setList((l) => ({ ...l, loading: true, error: '' }));
    poApi.list({ search: query, status: status === 'In Progress' ? 'Ordered' : status, pageNumber: page, pageSize })
      .then(({ rows, totalOrders: total, totalRows }) => {
        if (!live) return;
        if (total != null) totalOrders.current = Number(total);
        setList({ rows: rows.map(toPO), loading: false, error: '', totalRows: totalRows != null ? Number(totalRows) : null });
      })
      .catch((e) => live && setList({ rows: [], loading: false, error: apiErrorMessage(e, 'Could not load purchase orders.'), totalRows: null }));
    return () => { live = false; };
  }, [pageKey, page, version]); // eslint-disable-line react-hooks/exhaustive-deps

  // One order in full for the View drawer.
  useEffect(() => {
    if (activeId == null) { setDetail(null); return undefined; }
    let live = true;
    setDetail(null);
    poApi.get(activeId)
      .then((d) => live && setDetail(toPODetail(d)))
      .catch((e) => {
        if (!live) return;
        toast(apiErrorMessage(e, 'Could not open this purchase order.'), 'error');
        setActiveId(null);
      });
    return () => { live = false; };
  }, [activeId, version]); // eslint-disable-line react-hooks/exhaustive-deps

  // One click, one call: Pending Approval (or Approved) -> Ordered (shown as In Progress), ready for Goods Received.
  // A single call keeps it atomic — the PO can't be left half-way at Approved.
  const approve = async (po) => {
    try {
      await poApi.setStatus(po.id, 'Ordered');
      toast(`${po.poNumber} approved — now in progress. Receive it from Goods Received.`, 'success');
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
    }
    refresh();
  };

  // Cancelling can't be undone, so it is confirmed first.
  const confirmCancel = async () => {
    if (!cancelPo || cancelling) return;
    setCancelling(true);
    try {
      const res = await poApi.setStatus(cancelPo.id, 'Cancelled');
      toast(res.message || `${cancelPo.poNumber} cancelled.`, 'error');
      setCancelPo(null);
      refresh();
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
    } finally {
      setCancelling(false);
    }
  };

  const rows = list.rows;
  const active = activeId != null && detail != null && String(detail.id) === String(activeId) ? detail : null; // API ids may be text
  const total = Math.max(totalOrders.current, rows.length);

  return (
    <div>
      <PageHeader
        title="Purchase Orders"
        subtitle={list.loading && !rows.length ? 'Loading orders…' : `${list.totalRows ?? rows.length} of ${Math.max(total, list.totalRows ?? 0)} orders`}
        actions={<>
          <Button variant="secondary" icon={PackageCheck} onClick={() => navigate('/portal/pharmacist/goods-received')}>Goods Received</Button>
          <Button icon={Plus} onClick={() => setCreateOpen(true)}>Create Purchase Order</Button>
        </>}
      />

      <div className="flex flex-wrap items-center gap-2.5 mb-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Search PO number, supplier..." className="w-full sm:w-72" />
        <Select value={status} onChange={setStatus} className="w-48" label="Status" options={[{ value: 'All', label: 'All Statuses' }, ...STATUSES.map((s) => ({ value: s, label: s }))]} />
      </div>

      {list.error ? (
        <EmptyState icon={ClipboardList} title="Could not load purchase orders" subtitle={list.error} action={<Button variant="secondary" onClick={refresh}>Try again</Button>} />
      ) : list.loading && !rows.length ? (
        <p className="py-16 text-center text-sm text-slate-500">Loading purchase orders…</p>
      ) : rows.length === 0 ? (
        <EmptyState icon={ClipboardList} title="No purchase orders found" subtitle="Create a new order to restock inventory." action={<Button icon={Plus} onClick={() => setCreateOpen(true)}>Create Purchase Order</Button>} />
      ) : (
        <Table minWidth="min-w-0">
          <THead>
            <Th>PO Number</Th>
            <Th className="hidden md:table-cell">Supplier</Th>
            <Th className="hidden lg:table-cell">Order Date</Th>
            <Th className="hidden lg:table-cell">Items</Th>
            <Th className="hidden md:table-cell">Total</Th>
            <Th className="hidden md:table-cell">Status</Th>
            <Th className="text-right">Actions</Th>
          </THead>
          <tbody>
            {rows.map((po) => (
              <Tr key={po.id}>
                <Td className="font-semibold text-slate-900 whitespace-nowrap">
                  {po.poNumber}
                  {/* Small screens: supplier, total and status stack under the PO number. */}
                  <div className="md:hidden mt-0.5 space-y-1.5 font-normal whitespace-normal">
                    <div className="text-xs text-slate-500">{po.supplierName} · <span className="font-medium text-slate-700 tabular-nums">{formatCurrency(po.totalAmount)}</span></div>
                    <StatusBadge status={po.status} />
                  </div>
                </Td>
                <Td className="hidden md:table-cell">{po.supplierName}</Td>
                <Td className="hidden lg:table-cell whitespace-nowrap">{formatDate(po.orderDate)}</Td>
                <Td className="hidden lg:table-cell">{po.itemCount}</Td>
                <Td className="hidden md:table-cell font-medium whitespace-nowrap tabular-nums">{formatCurrency(po.totalAmount)}</Td>
                <Td className="hidden md:table-cell"><StatusBadge status={po.status} /></Td>
                <Td>
                  <div className="flex items-center justify-end gap-1">
                    <IconButton icon={Eye} label="View order" onClick={() => setActiveId(po.id)} />
                    <RowMenu
                      po={po}
                      onApprove={() => approve(po)}
                      onReceive={() => navigate('/portal/pharmacist/goods-received', { state: { receiveId: po.id } })}
                      onCancel={() => setCancelPo(po)}
                    />
                  </div>
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
      {list.totalRows != null && !list.error && (
        <Pagination label="Purchase order pages" page={page} pageSize={pageSize} total={list.totalRows} onPage={setPage} onPageSize={setPageSize} loading={list.loading} />
      )}

      <CreatePOModal open={createOpen} prefillMedicineId={prefillId} onClose={() => { setCreateOpen(false); setPrefillId(null); }} onCreated={refresh} />

      <PODetailDrawer open={activeId != null} po={active} onClose={() => setActiveId(null)} />

      <ConfirmDialog
        open={!!cancelPo}
        onClose={() => setCancelPo(null)}
        onConfirm={confirmCancel}
        loading={cancelling}
        title={`Cancel ${cancelPo?.poNumber || 'order'}?`}
        description="The supplier order will be marked Cancelled and can't be received any more. This can't be undone."
        confirmLabel="Yes, cancel order"
        tone="danger"
      />
    </div>
  );
};
