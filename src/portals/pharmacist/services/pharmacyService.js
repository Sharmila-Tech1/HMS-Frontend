// Data-access layer for the pharmacist portal.
// Every function here calls the real backend API.
import axiosInstance from '../../../axios/axios';

// Pharmacy APIs (inventory + profile) use the SAME backend as login (axios.js baseURL): the token's user id
// only exists in that backend's database. Set VITE_PHARMACY_API_BASE_URL only if pharmacy really runs elsewhere.
// undefined -> axios falls back to the shared instance's baseURL.
const PHARMACY_API = import.meta.env.VITE_PHARMACY_API_BASE_URL || undefined;
const api = (config) => axiosInstance.request({ baseURL: PHARMACY_API, timeout: 20000, ...config }).then((r) => r.data);
// "All" / blank filters are left out of the query string.
const clean = (params) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null && v !== 'All'));

// The message to show for a failed API call: the server's own text, or the 422 field messages.
// The backend answers "Route not found" (404) for an API it doesn't have yet.
export const isMissingApi = (error) => error?.response?.status === 404 && /^Route not found/i.test(error?.response?.data?.message || '');

export const apiErrorMessage = (error, fallback = 'Something went wrong. Please try again.') => {
  const data = error?.response?.data;
  if (isMissingApi(error)) return 'This option is not available on the server yet — the backend API still needs to be added.';
  if (Array.isArray(data?.errors) && data.errors.length) return data.errors.map((e) => e.message).join(' ');
  if (data?.message) return data.message;
  if (!error?.response) return 'Cannot reach the pharmacy server. Check your connection and try again.';
  return fallback;
};

// ---- Prescription field mapping --------------------------------------------
// The API passes the stored-procedure columns through unchanged and their names are not confirmed
// yet, so each field reads the expected name first and then the alternatives from the API document.
const pick = (row, ...keys) => {
  for (const k of keys) if (row?.[k] !== undefined && row[k] !== null) return row[k];
  return undefined;
};
const day = (iso) => (iso ? String(iso).slice(0, 10) : null);
// Allergy text from the doctor -> list. "no", "none", "nil", "NA", "-" mean no allergy, not an allergy called "no".
const NO_ALLERGY = /^(no|none|nil|na|n\/a|not known|no known allerg(y|ies)|nka|nkda|-+)$/i;
const allergyList = (text) => (text ? String(text).split(/\s*,\s*/).map((a) => a.trim()).filter((a) => a && !NO_ALLERGY.test(a)) : []);
// First row of a one-row result (some APIs send an object, some a one-item array).
const one = (data) => (Array.isArray(data) ? data[0] : data) || {};
// 'YYYY-MM-DD' -> local midnight Date (no timezone shift).
const localDate = (key) => { const [y, m, d] = String(key).split('-').map(Number); return new Date(y, m - 1, d); };

// One prescription (list row or detail header) -> the fields the pages render.
// key = database id (API calls and URLs); id = Rx number (shown on screen).
const toRx = (r) => {
  const key = pick(r, 'PrescriptionId', 'prescriptionId');
  return {
    key: key != null ? String(key) : '',
    id: pick(r, 'RxNumber', 'rxNumber') || String(key ?? ''),
    date: pick(r, 'PrescriptionDate', 'PrescribedOn', 'prescriptionDate', 'prescribedOn'),
    patientKey: pick(r, 'PatientId', 'patientId'),
    patientId: pick(r, 'PatientCode', 'UHID', 'patientCode', 'uhid') ?? pick(r, 'PatientId', 'patientId'),
    patientName: pick(r, 'PatientName', 'patientName') || '',
    doctorName: pick(r, 'DoctorName', 'doctorName') || '',
    department: pick(r, 'DepartmentName', 'Department', 'departmentName', 'department') || '',
    priority: pick(r, 'Priority', 'priority') || 'Normal',
    status: pick(r, 'Status', 'status') || 'New',
    itemCount: Number(pick(r, 'ItemCount', 'MedicineCount', 'itemCount', 'medicineCount') ?? 0),
    firstMedicine: pick(r, 'FirstMedicineName', 'firstMedicineName') || '',
    allergyWarning: allergyList(pick(r, 'AllergyWarning', 'allergyWarning')).join(', '),
    diagnosis: pick(r, 'Diagnosis', 'diagnosis') || '',
    notes: pick(r, 'Notes', 'DoctorNotes', 'notes') || '',
  };
};

const toBatch = (b) => ({
  batchId: pick(b, 'BatchId', 'batchId'),
  medicineId: pick(b, 'MedicineId', 'medicineId'),
  batchNumber: pick(b, 'BatchNumber', 'batchNumber') || '',
  expiryDate: day(pick(b, 'ExpiryDate', 'expiryDate')),
  quantity: Number(pick(b, 'Quantity', 'QuantityAvailable', 'quantity') ?? 0),
});

// GET /pharmacy-prescriptions/:id -> header + medicine lines, each with the batches it can be dispensed from.
const toRxDetail = (d) => {
  const header = d.header || d;
  const flat = (d.batches || []).map(toBatch);
  const medicines = (d.medicines || []).map((m) => {
    const medicineId = pick(m, 'MedicineId', 'medicineId') ?? null;
    const rule = String(pick(m, 'DispensingRule', 'dispensingRule') ?? '').toLowerCase();
    const packOnly = rule === 'pack' || pick(m, 'IsPackOnly', 'isPackOnly') === true || pick(m, 'IsPackOnly', 'isPackOnly') === 1;
    return {
      detailId: pick(m, 'PrescriptionDetailId', 'prescriptionDetailId'),
      medicineId,
      name: pick(m, 'MedicineName', 'medicineName') || '',
      dosage: pick(m, 'Dosage', 'dosage') || '',
      frequency: pick(m, 'Frequency', 'frequency') || '',
      duration: pick(m, 'Duration', 'duration') || '',
      instructions: pick(m, 'Instructions', 'instructions') || '',
      quantity: Number(pick(m, 'Quantity', 'PrescribedQty', 'PrescribedQuantity', 'prescribedQty') ?? 0),
      dispensed: Number(pick(m, 'DispensedQty', 'dispensedQty') ?? 0),
      unit: pick(m, 'Unit', 'unit') || '',
      unitPrice: Number(pick(m, 'SellingPrice', 'UnitPrice', 'unitPrice') ?? 0),
      packSize: Number(pick(m, 'PackSize', 'packSize') ?? 0) || null,
      dispensingRule: packOnly ? 'Pack' : 'Unit',
      reorderLevel: Number(pick(m, 'ReorderLevel', 'reorderLevel') ?? 0),
      expiredStock: Number(pick(m, 'ExpiredStock', 'expiredStock') ?? 0),
      batches: m.batches ? m.batches.map(toBatch) : flat.filter((b) => medicineId != null && String(b.medicineId) === String(medicineId)),
    };
  });
  const allergies = pick(header, 'PatientAllergies', 'patientAllergies');
  return {
    ...toRx(header),
    phone: pick(header, 'Phone', 'phone') || '',
    age: pick(header, 'Age', 'age'),
    gender: pick(header, 'Gender', 'gender') || '',
    allergies: allergyList(allergies),
    itemCount: medicines.length,
    medicines,
  };
};

// GET /pharmacy-activity row -> one activity. ActivityType is stored in capitals (DISPENSED); the screens use lower case.
const toActivity = (r) => ({
  id: pick(r, 'ActivityId', 'activityId'),
  type: String(pick(r, 'ActivityType', 'activityType') || '').toLowerCase(),
  category: pick(r, 'Category', 'category') || '',
  message: pick(r, 'Message', 'message') || '',
  by: pick(r, 'PerformedBy', 'performedBy') || '',
  timestamp: pick(r, 'ActivityTime', 'activityTime') || null,
});

export const pharmacyService = {
  // ---- Real backend --------------------------------------------------------
  // The logged-in pharmacist's own profile: GET /pharmacist-profile, PUT /pharmacist-profile
  // Resolves to null when no profile has been created yet (404).
  getMyProfile: async () => {
    try {
      const { data: json } = await axiosInstance.get('/pharmacist-profile', { baseURL: PHARMACY_API, timeout: 15000 });
      const p = Array.isArray(json?.data) ? json.data[0] : json?.data;
      if (!p) return null;
      const time = (t) => String(t || '').slice(0, 5); // "09:00" (also trims "09:00:00")
      return {
        pharmacistId: p.PharmacistId ?? p.pharmacistId,
        PharmacistId: p.PharmacistId ?? p.pharmacistId,
        userId: p.UserId ?? p.userId,
        UserId: p.UserId ?? p.userId,
        firstName: p.FirstName || p.firstName || '',
        lastName: p.LastName || p.lastName || '',
        phone: p.Phone || p.phone || '',
        email: p.Email || p.email || '',
        shiftStart: time(p.ShiftStartTime || p.shiftStartTime),
        shiftEnd: time(p.ShiftEndTime || p.shiftEndTime),
      };
    } catch (error) {
      if (error.response?.status === 404) return null;
      throw error;
    }
  },

  updateMyProfile: async ({ firstName, lastName, phone, email }) => {
    const payload = {
      firstName: String(firstName || '').trim(),
      lastName: lastName ? String(lastName).trim() : '',
      phone: String(phone || '').replace(/^\+91\s*/, '').trim(),
      email: String(email || '').trim(),
    };
    const response = await axiosInstance.put('/pharmacist-profile', payload, { baseURL: PHARMACY_API });
    return response.data;
  },

  // ---- Inventory (GET/POST/PUT /pharmacy-inventory/...) ---------------------
  // Raw API rows; pages/Inventory.jsx maps them to the screen's fields.
  inventory: {
    categories: () => api({ url: '/pharmacy-inventory/categories' }).then((j) => j.data || []),
    suppliers: () => api({ url: '/pharmacy-inventory/suppliers' }).then((j) => j.data || []),
    storageLocations: () => api({ url: '/pharmacy-inventory/storage-locations' }).then((j) => j.data || []),
    summary: () => api({ url: '/pharmacy-inventory/summary' }).then((j) => (Array.isArray(j.data) ? j.data[0] : j.data) || {}),
    // params: search, categoryId, supplierId, storageLocation, status, sortBy, sortDir, pageNumber, pageSize (0 = all rows)
    medicines: (params) => api({ url: '/pharmacy-inventory/medicines', params: clean(params) })
      .then((j) => ({ rows: j.data || [], total: j.meta?.totalRows ?? (j.data || []).length })),
    medicine: (id) => api({ url: `/pharmacy-inventory/medicines/${id}` }).then((j) => j.data),
    createMedicine: (body) => api({ method: 'post', url: '/pharmacy-inventory/medicines', data: body }),
    updateMedicine: (id, body) => api({ method: 'put', url: `/pharmacy-inventory/medicines/${id}`, data: body }),
    adjustStock: (id, body) => api({ method: 'post', url: `/pharmacy-inventory/medicines/${id}/adjust-stock`, data: body }),
    stockMovements: (medicineId) => api({ url: '/pharmacy-inventory/stock-movements', params: { medicineId } }).then((j) => j.data || []),
    // New master entries (Add new Category / Supplier). 409 = already exists.
    createCategory: (body) => api({ method: 'post', url: '/pharmacy-inventory/categories', data: body }),
    createSupplier: (body) => api({ method: 'post', url: '/pharmacy-inventory/suppliers', data: body }),
    // Forms already saved on medicines. [] while the backend doesn't have this API yet (404),
    // so the standard form list still shows.
    dosageForms: () => api({ url: '/pharmacy-inventory/dosage-forms' })
      .then((j) => (j.data || []).map((r) => r.DosageForm ?? r.dosage_form).filter(Boolean))
      .catch((e) => { if (e.response?.status === 404) return []; throw e; }),
  },

  // ---- Purchase Orders + Goods Received (/pharmacy-purchase-orders/...) ------
  // Raw API rows; pages/PurchaseOrders.jsx and pages/GoodsReceived.jsx map them to the screen's fields.
  purchaseOrders: {
    // params: search, status, receivableOnly, pageNumber, pageSize. totalOrders = all POs (null when the filtered list is empty).
    // totalRows = matching rows when the server pages the list; null while it doesn't (all rows are returned).
    list: (params) => api({ url: '/pharmacy-purchase-orders', params: clean(params) })
      .then((j) => ({ rows: j.data || [], totalOrders: j.meta?.totalOrders ?? null, totalRows: j.meta?.totalRows ?? null })),
    medicines: () => api({ url: '/pharmacy-purchase-orders/medicines' }).then((j) => j.data || []),
    recentReceipts: (top = 8) => api({ url: '/pharmacy-purchase-orders/recent-receipts', params: { top } }).then((j) => j.data || []),
    get: (id) => api({ url: `/pharmacy-purchase-orders/${id}` }).then((j) => j.data),
    create: (body) => api({ method: 'post', url: '/pharmacy-purchase-orders', data: body }),
    setStatus: (id, status) => api({ method: 'patch', url: `/pharmacy-purchase-orders/${id}/status`, data: { status } }),
    receive: (id, lines) => api({ method: 'post', url: `/pharmacy-purchase-orders/${id}/receive`, data: { lines } }),
  },

  // ---- Stock Alerts (/pharmacy-stock-alerts) ----------------------------------
  // Raw API rows (one per medicine + one per open PO) and meta counts; pages/StockAlerts.jsx maps them.
  stockAlerts: {
    list: (params = {}) => api({ url: '/pharmacy-stock-alerts', params: clean(params) }).then((j) => ({ rows: j.data || [], meta: j.meta || {} })),
    // { alertType, medicineId } or { alertType: 'PURCHASE_ORDER', purchaseOrderId }, reviewed: true = Mark Reviewed, false = Undo.
    setReview: (body) => api({ method: 'put', url: '/pharmacy-stock-alerts/review', data: body }),
  },

  // ---- Prescriptions + Dispensing (/pharmacy-prescriptions/...) -------------
  // Rows are mapped to the fields the Prescriptions and Dispensing pages render (see toRx / toRxDetail).
  prescriptions: {
    // params: search, status, priority, doctorId, departmentId, dateRange, queueOnly, pageNumber, pageSize (0 = all rows)
    // Only real prescriptions (with a PrescriptionId) are listed — e.g. a count row merged into `data` is skipped.
    list: (params = {}) => api({ url: '/pharmacy-prescriptions', params: clean(params) }).then((j) => {
      const rows = (j.data || []).filter((r) => pick(r, 'PrescriptionId', 'prescriptionId') != null).map(toRx);
      return { rows, total: j.meta?.totalRows ?? rows.length };
    }),
    filters: () => api({ url: '/pharmacy-prescriptions/filters' }).then((j) => ({
      doctors: (j.data?.doctors || []).map((d) => ({ id: String(pick(d, 'DoctorId', 'doctorId')), name: pick(d, 'DoctorName', 'doctorName') || '' })),
      departments: (j.data?.departments || []).map((d) => ({ id: String(pick(d, 'DepartmentId', 'departmentId')), name: pick(d, 'DepartmentName', 'departmentName') || '' })),
    })),
    summary: () => api({ url: '/pharmacy-prescriptions/summary' }).then((j) => (Array.isArray(j.data) ? j.data[0] : j.data) || {}),
    get: (id) => api({ url: `/pharmacy-prescriptions/${id}` }).then((j) => toRxDetail(j.data || {})),
    // Cancelled needs a reason.
    setStatus: (id, status, reason) => api({ method: 'patch', url: `/pharmacy-prescriptions/${id}/status`, data: reason ? { status, reason } : { status } }),
    setPriority: (id, priority) => api({ method: 'patch', url: `/pharmacy-prescriptions/${id}/priority`, data: { priority } }),
    // items: [{ prescriptionDetailId, batchId, quantity }] — quantity always in units (packs x pack size).
    dispense: (id, items, allowOverPrescribed = false) =>
      api({ method: 'post', url: `/pharmacy-prescriptions/${id}/dispense`, data: { items, allowOverPrescribed } }).then((j) => {
        const d = j.data || {};
        return {
          message: j.message || d.message,
          status: pick(d, 'NewStatus', 'newStatus'),
          receipt: (d.receipt || []).map((r) => ({
            name: pick(r, 'MedicineName', 'medicineName') || '',
            qty: Number(pick(r, 'Quantity', 'quantity') ?? 0),
            batch: pick(r, 'BatchNumber', 'batchNumber') || '—',
            expiry: day(pick(r, 'ExpiryDate', 'expiryDate')),
            unitPrice: Number(pick(r, 'UnitPrice', 'unitPrice') ?? 0),
          })),
        };
      }),
  },

  // ---- Expiry Tracking (/pharmacy-expiry/...) --------------------------------
  // Raw API rows; pages/ExpiryTracking.jsx maps them. Disposal uses inventory.adjustStock.
  expiry: {
    batches: () => api({ url: '/pharmacy-expiry/batches' }).then((j) => j.data || []),
    returns: () => api({ url: '/pharmacy-expiry/returns' }).then((j) => j.data || []),
    createReturn: (body) => api({ method: 'post', url: '/pharmacy-expiry/returns', data: body }),
    setReturnStatus: (id, status) => api({ method: 'patch', url: `/pharmacy-expiry/returns/${id}/status`, data: { status } }),
  },

  // ---- Activity log (/pharmacy-activity) --------------------------------------
  // params: search, category (Prescription / Dispensing / Inventory / Purchase / Compliance),
  // fromDate, toDate (YYYY-MM-DD), pageNumber, pageSize (max 100). Newest first.
  activity: {
    list: (params) => api({ url: '/pharmacy-activity', params: clean(params) }).then((j) => {
      const data = j.data || [];
      const rows = data.filter((r) => pick(r, 'ActivityId', 'activityId') != null).map(toActivity);
      const total = j.meta?.totalRows ?? j.meta?.total ?? pick(data[0], 'TotalRows', 'totalRows') ?? rows.length;
      return { rows, total: Number(total) };
    }),
  },

  // ---- Reports (/pharmacy-reports/...) ---------------------------------------
  // params: { days } = last N days ending today, or { fromDate, toDate } (YYYY-MM-DD, both days included).
  reports: {
    summary: (params) => api({ url: '/pharmacy-reports/summary', params: clean(params) }).then((j) => {
      const r = one(j.data);
      return {
        received: Number(pick(r, 'PrescriptionsReceived', 'prescriptionsReceived') ?? 0),
        dispensed: Number(pick(r, 'PrescriptionsDispensed', 'prescriptionsDispensed') ?? 0),
        spending: Number(pick(r, 'PurchaseSpending', 'purchaseSpending') ?? 0),
      };
    }),
    // One row per day: { key, date, received, dispensed } — the shape DispensingChart draws.
    dispensingTrend: (params) => api({ url: '/pharmacy-reports/dispensing-trend', params: clean(params) }).then((j) =>
      (j.data || []).map((r) => {
        const key = day(pick(r, 'Day', 'day'));
        return {
          key,
          date: localDate(key),
          received: Number(pick(r, 'ReceivedCount', 'receivedCount') ?? 0),
          dispensed: Number(pick(r, 'DispensedCount', 'dispensedCount') ?? 0),
        };
      })),
    purchaseSpending: (months = 6) => api({ url: '/pharmacy-reports/purchase-spending', params: { months } }).then((j) =>
      (j.data || []).map((r) => ({ monthStart: day(pick(r, 'MonthStart', 'monthStart')), amount: Number(pick(r, 'Amount', 'amount') ?? 0) }))),
    topMedicines: (params) => api({ url: '/pharmacy-reports/top-medicines', params: clean(params) }).then((j) =>
      (j.data || []).map((r) => ({ name: pick(r, 'MedicineName', 'medicineName') || '', qty: Number(pick(r, 'QuantityDispensed', 'quantityDispensed') ?? 0) }))),
    stockMovement: (params) => api({ url: '/pharmacy-reports/stock-movement', params: clean(params) }).then((j) => {
      const r = one(j.data);
      const n = (...k) => Number(pick(r, ...k) ?? 0);
      return {
        received: n('StockReceived', 'stockReceived'),
        dispensed: n('StockDispensed', 'stockDispensed'),
        returned: n('StockReturned', 'stockReturned'),
        toSupplier: n('ReturnedToSupplier', 'returnedToSupplier'),
        writtenOff: n('StockWrittenOff', 'stockWrittenOff'),
      };
    }),
  },
};
