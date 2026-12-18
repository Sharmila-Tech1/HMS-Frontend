import { useState, useEffect } from 'react';
import adminService from '../../portals/admin/services/adminService';

/**
 * Doctor search on the server, for the searchable doctor dropdowns:
 * GET /doctor-profiles?page=1&pageSize=10&search=<typed text>[&filter[departmentName]=<department>]
 * (Admin and Super Admin tokens). Typing reloads after a short pause; a chosen department narrows the results.
 * Deactivated doctors are left out (they can't be booked or assigned).
 * Records are normalized by adminService (id, doctorId, name, specialty, consultationFee, availableDays, ...raw fields).
 */
export const useDoctorSearch = ({ enabled = true, department = '', pageSize = 10, reloadKey = 0 } = {}) => {
  const [query, setQuery] = useState('');
  const [state, setState] = useState({ doctors: [], loading: false, error: '' });

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: '' }));
    const timer = setTimeout(
      () => {
        adminService
          .getDoctorsPage({ page: 1, pageSize, search: query.trim(), filters: { departmentName: department } })
          .then((r) => alive && setState({ doctors: r.items.filter((d) => d.isActive !== false), loading: false, error: '' }))
          .catch((err) =>
            alive && setState({ doctors: [], loading: false, error: err.response?.data?.message || err.message || 'Could not load doctors.' })
          );
      },
      query.trim() ? 300 : 0
    );
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [enabled, department, query, pageSize, reloadKey]);

  return { ...state, query, setQuery };
};

export default useDoctorSearch;
