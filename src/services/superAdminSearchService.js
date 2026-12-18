import axiosInstance from '../axios/axios.js';

/**
 * Super Admin Global Search Service
 * Integrates GET /superadmin/search
 * Searches across Users, Patients, Doctors, Pharmacists, and Appointments in one call.
 * Each section has its own data array and meta pagination object.
 */
export const superAdminSearchService = {
  /**
   * Search across all sections
   * GET /superadmin/search?search=xyz&page=1&pageSize=10
   *
   * @param {Object} options
   * @param {string} [options.search] - Search text
   * @param {number} [options.page=1] - Page number
   * @param {number} [options.pageSize=10] - Rows per section
   * @returns {Promise<{
   *   users: { data: Array, meta: Object },
   *   patients: { data: Array, meta: Object },
   *   doctors: { data: Array, meta: Object },
   *   pharmacists: { data: Array, meta: Object },
   *   appointments: { data: Array, meta: Object },
   *   message: string,
   *   raw: any
   * }>}
   */
  search: async ({ search = '', page = 1, pageSize = 10 } = {}) => {
    const params = new URLSearchParams();
    if (page != null) params.set('page', String(Math.max(1, Number(page) || 1)));
    if (pageSize != null) params.set('pageSize', String(Math.min(100, Math.max(1, Number(pageSize) || 10))));
    if (search && String(search).trim()) params.set('search', String(search).trim());

    const response = await axiosInstance.get(`/superadmin/search?${params.toString()}`);
    const body = response.data;
    const data = body?.data || {};

    const normalizeSection = (sec) => {
      if (!sec) return { data: [], meta: { total: 0, page: 1, pageSize, totalPages: 0 } };
      const rawData = Array.isArray(sec?.data) ? sec.data : (Array.isArray(sec) ? sec : []);
      const meta = sec?.meta || {
        total: rawData.length,
        page: 1,
        pageSize,
        totalPages: Math.max(1, Math.ceil(rawData.length / pageSize)),
      };
      return { data: rawData, meta };
    };

    return {
      users: normalizeSection(data.users),
      patients: normalizeSection(data.patients),
      doctors: normalizeSection(data.doctors),
      pharmacists: normalizeSection(data.pharmacists),
      appointments: normalizeSection(data.appointments),
      message: body?.message || '',
      raw: body,
    };
  },
};

export default superAdminSearchService;

