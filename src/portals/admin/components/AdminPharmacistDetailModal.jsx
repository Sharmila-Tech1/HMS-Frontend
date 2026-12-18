import React from 'react';
import { useAdmin } from '../context/AdminContext';
import adminService from '../services/adminService';
import { HMSContext } from '../../superadmin/context/HMSContext.jsx';
import { PharmacistDetailModal } from '../../superadmin/components/PharmacistDetailModal.jsx';

// One pharmacist (opened from the Pharmacists page or the header search): the Super Admin details popup,
// view only, loaded with GET /admin/pharmacists/:id.
export const AdminPharmacistDetailModal = () => {
  const { selectedPharmacist, setSelectedPharmacist, showToast } = useAdmin();
  if (!selectedPharmacist) return null;
  const id = selectedPharmacist.PharmacistId ?? selectedPharmacist.pharmacistId ?? selectedPharmacist.id;

  return (
    <HMSContext.Provider value={{ showToast }}>
      <PharmacistDetailModal
        key={id}
        isOpen
        readOnly
        pharmacist={selectedPharmacist}
        fetchById={adminService.getPharmacistById}
        onClose={() => setSelectedPharmacist(null)}
      />
    </HMSContext.Provider>
  );
};

export default AdminPharmacistDetailModal;
