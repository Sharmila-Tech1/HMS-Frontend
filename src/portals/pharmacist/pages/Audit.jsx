import React, { useEffect, useState } from 'react';
import { Download, ShieldCheck, FileText, PackageCheck, Boxes, ClipboardList, Undo2, CalendarClock, Repeat, AlertTriangle } from 'lucide-react';
import { pharmacyService, apiErrorMessage } from '../services/pharmacyService';
import { PageHeader, Select, SearchInput, Table, THead, Th, Tr, Td, EmptyState, Button, Pagination } from '../components/PharmacyUI';
import { useToast } from '../components/Toast';
import { downloadCsv } from '../utils/csv';
import { formatDateTime } from '../utils/date';

// Audit & Compliance: the pharmacy activity log from GET /pharmacy-activity (sp_Pharmacy_GetActivityLog).
// Search, category and date range are filtered by the server; the list is paged (max 100 rows a page).
const activityApi = pharmacyService.activity;
const CATEGORY_META = {
  prescription_received: { category: 'Prescription', icon: FileText, tone: 'bg-sky-50 text-sky-700' },
  prescription_status: { category: 'Prescription', icon: FileText, tone: 'bg-sky-50 text-sky-700' },
  dispensed: { category: 'Dispensing', icon: PackageCheck, tone: 'bg-emerald-50 text-emerald-700' },
  stock_adjusted: { category: 'Inventory', icon: Boxes, tone: 'bg-amber-50 text-amber-700' },
  received: { category: 'Purchase', icon: PackageCheck, tone: 'bg-teal-50 text-teal-700' },
  po_created: { category: 'Purchase', icon: ClipboardList, tone: 'bg-teal-50 text-teal-700' },
  returned: { category: 'Inventory', icon: Undo2, tone: 'bg-amber-50 text-amber-700' },
  expiry_alert: { category: 'Compliance', icon: CalendarClock, tone: 'bg-rose-50 text-rose-700' },
  transfer: { category: 'Transfer', icon: Repeat, tone: 'bg-sky-50 text-sky-700' },
  medicine_updated: { category: 'Inventory', icon: Boxes, tone: 'bg-amber-50 text-amber-700' },
};
const OTHER_META = { category: 'Compliance', icon: ShieldCheck, tone: 'bg-slate-100 text-slate-600' };
// The server's Category wins; the icon and colour come from the type (or the category's usual type).
const TONE_BY_CATEGORY = Object.fromEntries(Object.values(CATEGORY_META).map((m) => [m.category, m]));
const metaOf = (a) => {
  const byType = CATEGORY_META[a.type];
  const category = a.category || byType?.category || OTHER_META.category;
  return { ...(byType || TONE_BY_CATEGORY[category] || OTHER_META), category };
};
const CATEGORIES = ['Prescription', 'Dispensing', 'Inventory', 'Purchase', 'Compliance'];
const DATE_RANGES = ['Today', '7 Days', '30 Days', 'All'];
const RANGE_DAYS = { Today: 0, '7 Days': 7, '30 Days': 30 };
// Local calendar date N days ago as YYYY-MM-DD (not UTC, so early-morning IST still means today).
const localDaysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toLocaleDateString('en-CA'); };

export const Audit = () => {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [range, setRange] = useState('30 Days');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [list, setList] = useState({ rows: [], total: 0, loading: true, error: '' });
  const [allTotal, setAllTotal] = useState(null);
  const [exporting, setExporting] = useState(false);

  // Search waits until typing pauses; any filter change goes back to page 1.
  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => setPage(1), [query, category, range, pageSize]);

  // Today = today's date; 7 / 30 Days = from that many days ago up to now (calendar days).
  const filters = {
    search: query,
    category,
    ...(range !== 'All' && { fromDate: localDaysAgo(RANGE_DAYS[range]) }),
  };
  const filterKey = JSON.stringify(filters);

  useEffect(() => {
    let stale = false;
    setList((l) => ({ ...l, loading: true, error: '' }));
    activityApi.list({ ...filters, pageNumber: page, pageSize })
      .then((r) => { if (!stale) setList({ ...r, loading: false, error: '' }); })
      .catch((e) => { if (!stale) setList({ rows: [], total: 0, loading: false, error: apiErrorMessage(e, 'Could not load the activity log.') }); });
    return () => { stale = true; };
  }, [filterKey, page, pageSize]); // eslint-disable-line react-hooks/exhaustive-deps

  // "N of M recorded actions": M = every activity, without filters.
  useEffect(() => {
    activityApi.list({ pageNumber: 1, pageSize: 1 }).then((r) => setAllTotal(r.total)).catch(() => {});
  }, []);

  // CSV = every matching activity, fetched page by page (the server sends at most 100 rows a page).
  const exportCsv = async () => {
    setExporting(true);
    try {
      const all = [];
      for (let n = 1; ; n += 1) {
        const r = await activityApi.list({ ...filters, pageNumber: n, pageSize: 100 });
        all.push(...r.rows);
        if (!r.rows.length || all.length >= r.total) break;
      }
      downloadCsv(`audit-${new Date().toISOString().slice(0, 10)}.csv`, all.map((a) => ({ Timestamp: a.timestamp, Category: metaOf(a).category, Description: a.message, 'Performed by': a.by || '' })));
    } catch (e) {
      toast(apiErrorMessage(e, 'Could not export the activity log.'), 'error');
    } finally {
      setExporting(false);
    }
  };

  const rows = list.rows.map((a) => ({ ...a, meta: metaOf(a) }));

  return (
    <div>
      <PageHeader
        title="Audit & Compliance"
        subtitle={list.loading && allTotal == null ? 'Loading…' : `${list.total} of ${allTotal ?? list.total} recorded actions`}
        actions={<Button variant="secondary" icon={Download} loading={exporting} disabled={list.total === 0 || exporting} onClick={exportCsv}>Export CSV</Button>}
      />

      <div className="flex flex-wrap items-center gap-2.5 mb-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Search activity..." className="w-full sm:w-72" />
        <Select value={category} onChange={setCategory} className="w-44" label="Category" options={[{ value: 'All', label: 'All Categories' }, ...CATEGORIES.map((c) => ({ value: c, label: c }))]} />
        <Select value={range} onChange={setRange} className="w-36" label="Date range" options={DATE_RANGES.map((r) => ({ value: r, label: r }))} />
      </div>

      {list.error ? (
        <EmptyState icon={AlertTriangle} title="Could not load the activity log" subtitle={list.error} />
      ) : list.loading && rows.length === 0 ? (
        <p className="py-12 text-center text-sm text-slate-500" aria-busy="true">Loading activity…</p>
      ) : rows.length === 0 ? (
        <EmptyState icon={ShieldCheck} title="No audit records found" subtitle="Try adjusting search or filter criteria." />
      ) : (
        <>
        <Table>
          <THead>
            <Th>Timestamp</Th>
            <Th>Category</Th>
            <Th>Description</Th>
            <Th>Performed By</Th>
          </THead>
          <tbody>
            {rows.map((a) => (
              <Tr key={a.id}>
                <Td className="whitespace-nowrap text-slate-500">{formatDateTime(a.timestamp)}</Td>
                <Td>
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${a.meta.tone}`}>
                    <a.meta.icon className="w-3 h-3" /> {a.meta.category}
                  </span>
                </Td>
                <Td className="text-slate-700">{a.message}</Td>
                <Td className="whitespace-nowrap text-slate-500">{a.by || '—'}</Td>
              </Tr>
            ))}
          </tbody>
        </Table>
        <Pagination label="Activity pages" page={page} pageSize={pageSize} total={list.total} onPage={setPage} onPageSize={setPageSize} loading={list.loading} />
        </>
      )}
    </div>
  );
};
