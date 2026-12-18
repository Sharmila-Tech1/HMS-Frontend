import React, { useState, useCallback, useRef } from 'react';
import { useAdmin } from '../context/AdminContext';
import adminService from '../services/adminService';
import { HMSContext, extractApiError } from '../../superadmin/context/HMSContext.jsx';
import { PharmacyView } from '../../superadmin/components/PharmacyView.jsx';

// Pharmacists page: the Super Admin roster, view only, fed by GET /admin/pharmacists (paged, searched on the server).
export const AdminPharmacistsView = () => {
  const { setSelectedPharmacist, formatINR, showToast } = useAdmin();
  const [list, setList] = useState({ pharmacists: [], loading: true, error: null, meta: null });
  const latestRequest = useRef(0); // only the newest search/page answer is shown

  const fetchPharmacists = useCallback(async (opts) => {
    const req = ++latestRequest.current;
    setList((s) => ({ ...s, loading: true, error: null }));
    try {
      const r = await adminService.getPharmacistsPage(opts);
      if (req !== latestRequest.current) return;
      setList({ pharmacists: r.items, loading: false, error: null, meta: { total: r.total, totalPages: r.totalPages, overallTotal: r.overallTotal } });
      if (opts?.manualSync) {
        showToast('Sync Complete', 'Pharmacist records synced successfully.');
      }
    } catch (err) {
      if (req !== latestRequest.current) return;
      setList({ pharmacists: [], loading: false, meta: null, error: { message: 'Unable to sync pharmacist records. Please try again.' } });
      if (opts?.manualSync) {
        showToast('Sync Failed', 'Unable to sync pharmacist records. Please try again.', 'warning');
      }
    }
  }, [showToast]);

  const value = {
    pharmacists: list.pharmacists,
    loadingPharmacists: list.loading,
    pharmacistsError: list.error,
    pharmacistPaginationMeta: list.meta,
    fetchPharmacists,
    setSelectedPharmacistForDetail: setSelectedPharmacist, // opens AdminPharmacistDetailModal
    pharmacyItems: [],
    formatINR,
    pharmacistReadOnly: true,
    pharmacistApiPath: 'GET /api/v1/admin/pharmacists',
  };

  return (
    <HMSContext.Provider value={value}>
      <PharmacyView />
    </HMSContext.Provider>
  );
};

export default AdminPharmacistsView;
