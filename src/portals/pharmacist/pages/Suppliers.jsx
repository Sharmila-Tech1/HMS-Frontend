import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Phone, Mail, Truck, Pill, MapPin, Plus } from 'lucide-react';
import { Drawer } from '../components/Overlay';
import { AddSupplierModal } from '../components/AddSupplierModal';
import { PageHeader, Card, Button, StatusBadge, SearchInput, Select, EmptyState, Table, THead, Th, Tr, Td } from '../components/PharmacyUI';
import { pharmacyService, apiErrorMessage } from '../services/pharmacyService';
import { formatDate } from '../utils/date';
import { formatCurrency, formatPhone } from '../utils/pharmacyHelpers';
import { toPO } from './PurchaseOrders';

const invApi = pharmacyService.inventory;
const poApi = pharmacyService.purchaseOrders;

// Open orders and last order are derived from the real purchase orders, so the
// supplier list can never disagree with the Purchase Orders page.
const OPEN_DB = ['Pending Approval', 'Approved', 'Ordered', 'Partially Received'];
const nameKey = (v) => String(v || '').trim().replace(/\s+/g, ' ').toLowerCase();

// GET /pharmacy-inventory/suppliers row -> card. IsActive is shown once the DB returns it; until then every supplier is Active.
const toSupplier = (r) => ({
  id: r.SupplierId,
  name: r.SupplierName || '',
  contactPerson: r.ContactPerson || '',
  phone: r.Phone || '',
  email: r.Email || '',
  address: r.Address || '',
  status: r.IsActive === false || r.IsActive === 0 ? 'Inactive' : 'Active',
  // Counted by the database (sp_GetSuppliers, by SupplierId). null while the API doesn't return it.
  openOrders: r.OpenOrders != null ? Number(r.OpenOrders) : null,
});

export const Suppliers = () => {
  const navigate = useNavigate();
  const [data, setData] = useState({ suppliers: [], orders: [], loading: true, error: '' });
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const [activeId, setActiveId] = useState(null);
  const [adding, setAdding] = useState(false);
  // Medicines supplied, loaded per supplier when its panel opens: { [supplierId]: { loading, error, names } }
  const [medicines, setMedicines] = useState({});

  const load = useCallback(() => {
    setData((d) => ({ ...d, loading: true, error: '' }));
    // pageSize 0 = every PO (the API pages 25 by default, which left older orders out of the drawer).
    Promise.all([invApi.suppliers(), poApi.list({ pageSize: 0 })])
      .then(([sup, po]) => setData({ suppliers: sup.map(toSupplier), orders: po.rows.map(toPO), loading: false, error: '' }))
      .catch((e) => setData({ suppliers: [], orders: [], loading: false, error: apiErrorMessage(e, 'Could not load suppliers.') }));
  }, []);

  useEffect(() => { load(); }, [load]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.suppliers
      .map((s) => {
        // ponytail: matched by name — the PO list has no SupplierId; switch to the id once the API returns it.
        const orders = data.orders.filter((po) => nameKey(po.supplierName) === nameKey(s.name)).sort((a, b) => (a.orderDate < b.orderDate ? 1 : -1));
        // Open count from the database when it sends one; last order from the full order list
        // (the SP's LastOrderDate only looks at open orders until the DB team fixes it).
        return { ...s, orders, open: s.openOrders ?? orders.filter((po) => OPEN_DB.includes(po.dbStatus)).length, lastOrder: orders[0]?.orderDate };
      })
      .filter((s) => {
        if (q && !`${s.name} ${s.contactPerson} ${s.phone} ${s.email}`.toLowerCase().includes(q)) return false;
        if (status !== 'All' && s.status !== status) return false;
        return true;
      });
  }, [data, search, status]);

  const active = rows.find((s) => String(s.id) === String(activeId)) || null;

  const openSupplier = (id) => {
    setActiveId(id);
    if (medicines[id]?.names) return;
    setMedicines((m) => ({ ...m, [id]: { loading: true } }));
    invApi.medicines({ supplierId: id, pageSize: 0 })
      .then(({ rows: meds }) => setMedicines((m) => ({ ...m, [id]: { names: [...new Set(meds.map((x) => x.medicine_name).filter(Boolean))].sort() } })))
      .catch((e) => setMedicines((m) => ({ ...m, [id]: { error: apiErrorMessage(e, 'Could not load medicines.') } })));
  };
  const meds = active ? medicines[active.id] || {} : {};

  // New supplier saved through POST /pharmacy-inventory/suppliers: reload the list and open it.
  // ponytail: Active/Inactive choice comes once the DB has suppliers.is_active and the API accepts it.
  const supplierCreated = ({ SupplierId }) => {
    setAdding(false);
    setSearch('');
    setStatus('All');
    load();
    if (SupplierId != null) openSupplier(SupplierId);
  };

  return (
    <div>
      <PageHeader
        title="Suppliers"
        subtitle={data.loading ? 'Loading suppliers…' : `${rows.length} of ${data.suppliers.length} suppliers`}
        actions={<Button icon={Plus} onClick={() => setAdding(true)} disabled={data.loading || !!data.error}>Add Supplier</Button>}
      />

      <div className="flex flex-wrap items-center gap-2.5 mb-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Search supplier, contact, phone or email..." className="w-full sm:w-80" />
        <Select value={status} onChange={setStatus} className="w-40" label="Status" options={['All', 'Active', 'Inactive'].map((s) => ({ value: s, label: s === 'All' ? 'All Statuses' : s }))} />
      </div>

      {data.loading && !data.suppliers.length ? (
        <p className="py-16 text-center text-sm text-slate-500">Loading suppliers…</p>
      ) : data.error ? (
        <EmptyState icon={Truck} title="Could not load suppliers" subtitle={data.error} action={<Button size="sm" variant="secondary" onClick={load}>Try again</Button>} />
      ) : data.suppliers.length === 0 ? (
        <EmptyState icon={Truck} title="No suppliers yet" subtitle="Add your first supplier to start ordering." action={<Button size="sm" icon={Plus} onClick={() => setAdding(true)}>Add Supplier</Button>} />
      ) : rows.length === 0 ? (
        <EmptyState icon={Truck} title="No suppliers match your search" subtitle="Try a different name, contact, phone or email." />
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {rows.map((s) => (
            <button key={s.id} type="button" onClick={() => openSupplier(s.id)} className="text-left rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/40">
              <Card className="p-5 h-full pp-hover-card hover:border-teal-300">
                <div className="flex items-start justify-between mb-3">
                  <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                    <Truck className="w-5 h-5" />
                  </div>
                  <StatusBadge status={s.status} />
                </div>
                <h3 className="font-bold text-slate-900 text-sm">{s.name}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{s.contactPerson || 'No contact person'}</p>
                <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                  <div className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-slate-400" /> {formatPhone(s.phone) || '—'}</div>
                  <div className="flex items-center gap-1.5 min-w-0"><Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" /> <span className="truncate">{s.email || '—'}</span></div>
                </div>
                <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-100 text-xs">
                  <span className="text-slate-700 font-medium">{s.open} open order{s.open !== 1 ? 's' : ''}</span>
                  <span className="text-slate-500">{s.lastOrder ? `Last order: ${formatDate(s.lastOrder)}` : 'No orders yet'}</span>
                </div>
              </Card>
            </button>
          ))}
        </div>
      )}

      <AddSupplierModal open={adding} existing={data.suppliers.map((x) => ({ SupplierName: x.name, Phone: x.phone, Email: x.email }))} onClose={() => setAdding(false)} onCreated={supplierCreated} />

      <Drawer open={!!active} onClose={() => setActiveId(null)} title={active?.name} subtitle={active?.contactPerson}>
        {active && (
          <div className="space-y-6">
            <div className="flex items-center gap-2"><StatusBadge status={active.status} /></div>
            <div className="grid sm:grid-cols-2 gap-4 text-sm">
              <div>
                <div className="text-xs font-medium text-slate-500 mb-0.5">Phone</div>
                {active.phone ? (
                  <a href={`tel:${active.phone.replace(/\s/g, '')}`} className="inline-flex items-center gap-1.5 font-medium text-slate-900 hover:text-teal-700"><Phone className="w-3.5 h-3.5 text-slate-500" />{formatPhone(active.phone)}</a>
                ) : <span className="text-slate-400">—</span>}
              </div>
              <div>
                <div className="text-xs font-medium text-slate-500 mb-0.5">Email</div>
                {active.email ? (
                  <a href={`mailto:${active.email}`} className="inline-flex items-center gap-1.5 font-medium text-slate-900 hover:text-teal-700 break-all"><Mail className="w-3.5 h-3.5 text-slate-500 shrink-0" />{active.email}</a>
                ) : <span className="text-slate-400">—</span>}
              </div>
              {active.address && (
                <div className="sm:col-span-2">
                  <div className="text-xs font-medium text-slate-500 mb-0.5">Address</div>
                  <div className="inline-flex items-start gap-1.5 text-slate-900"><MapPin className="w-3.5 h-3.5 text-slate-500 mt-0.5 shrink-0" />{active.address}</div>
                </div>
              )}
            </div>

            <div>
              <div className="text-xs font-medium text-slate-500 mb-2">Medicines supplied{meds.names ? ` (${meds.names.length})` : ''}</div>
              {meds.loading ? (
                <p className="text-sm text-slate-500">Loading medicines…</p>
              ) : meds.error ? (
                <p className="text-sm text-rose-700">{meds.error}</p>
              ) : !meds.names?.length ? (
                <p className="text-sm text-slate-500">No medicines in inventory use this supplier yet.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {meds.names.map((m) => (
                    <span key={m} className="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-full px-2.5 py-1 text-xs text-slate-700">
                      <Pill className="w-3 h-3 text-teal-700" /> {m}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="text-xs font-medium text-slate-500 mb-2">Purchase orders ({active.orders.length})</div>
              {active.orders.length === 0 ? (
                <p className="text-sm text-slate-500">No purchase orders with this supplier yet.</p>
              ) : (
                <Table>
                  <THead><Th>PO</Th><Th>Date</Th><Th>Total</Th><Th>Status</Th></THead>
                  <tbody>
                    {active.orders.map((po) => (
                      <Tr key={po.id}>
                        <Td>
                          <button type="button" onClick={() => navigate('/portal/pharmacist/purchase-orders', { state: { focusId: po.id } })} className="font-semibold text-teal-700 hover:underline">{po.poNumber}</button>
                        </Td>
                        <Td className="whitespace-nowrap">{formatDate(po.orderDate)}</Td>
                        <Td className="tabular-nums">{formatCurrency(po.totalAmount)}</Td>
                        <Td><StatusBadge status={po.status} /></Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
};
