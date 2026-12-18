import axiosInstance from '../axios/axios.js';
import { formatPersonName } from '../utils/format.jsx';

/**
 * Super Admin User Management API Service
 * Integrates all 7 documented endpoints under /superadmin/users
 * Strict Role Requirement: SuperAdmin only
 */

export const extractApiError = (error, defaultMsg = 'An unexpected error occurred.') => {
  const status = error?.response?.status;
  const data = error?.response?.data;
  const message = data?.message || data?.Message || error?.message || defaultMsg;
  const fieldErrors = {};
  if (Array.isArray(data?.errors)) {
    data.errors.forEach((err) => {
      if (err?.field) {
        fieldErrors[err.field] = err.message;
      }
    });
  }
  return { status, message, fieldErrors, raw: data };
};

export const superAdminUserService = {
  /**
   * 1. List users
   * GET /superadmin/users
   * @param {Object} [filters] - { roleName, isActive, page, pageSize }
   * @returns {Promise<{ users: Array, meta: Object, message: string }>}
   */
  getUsers: async (filters = {}) => {
    const params = new URLSearchParams();

    const page = filters.page != null ? Math.max(1, Number(filters.page) || 1) : 1;
    const pageSize = filters.pageSize != null ? Math.min(100, Math.max(1, Number(filters.pageSize) || 10)) : 10;
    params.set('page', String(page));
    params.set('pageSize', String(pageSize));

    if (filters.search && String(filters.search).trim()) {
      params.set('search', String(filters.search).trim());
    }

    if (filters.roleName && filters.roleName !== 'All') {
      params.set('roleName', String(filters.roleName).trim());
    }

    if (filters.isActive !== undefined && filters.isActive !== 'All' && filters.isActive !== '') {
      params.set('isActive', String(String(filters.isActive) === 'true'));
    }

    const response = await axiosInstance.get(`/superadmin/users?${params.toString()}`);
    const data = response?.data;
    const rawUsers = Array.isArray(data?.data)
      ? data.data
      : Array.isArray(data?.data?.users)
      ? data.data.users
      : Array.isArray(data?.users)
      ? data.users
      : Array.isArray(data)
      ? data
      : [];
    const users = rawUsers.filter(Boolean).map((u) => ({
      ...u,
      id: u.UserId ?? u.id ?? u.userId,
      UserId: u.UserId ?? u.id ?? u.userId,
      userId: u.UserId ?? u.id ?? u.userId,
      username: u.Username ?? u.username ?? '',
      Username: u.Username ?? u.username ?? '',
      email: u.Email ?? u.email ?? '',
      Email: u.Email ?? u.email ?? '',
      roleName: u.RoleName ?? u.roleName ?? '',
      RoleName: u.RoleName ?? u.roleName ?? '',
      isActive: Boolean(u.IsActive ?? u.isActive),
      IsActive: Boolean(u.IsActive ?? u.isActive),
      isLocked: Boolean(u.IsLocked ?? u.isLocked),
      IsLocked: Boolean(u.IsLocked ?? u.isLocked),
      createdAt: u.CreatedAt ?? u.createdAt ?? null,
      CreatedAt: u.CreatedAt ?? u.createdAt ?? null,
      fullName: (u.FullName || u.fullName) ? formatPersonName(u.FullName || u.fullName) : null,
      FullName: (u.FullName || u.fullName) ? formatPersonName(u.FullName || u.fullName) : null,
      phone: u.Phone ?? u.phone ?? null,
      Phone: u.Phone ?? u.phone ?? null,
    }));

    const meta = data?.meta || data?.pagination || {
      total: data?.total ?? users.length,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil((data?.total ?? users.length) / pageSize)),
      overallTotal: data?.total ?? users.length,
    };

    return {
      users,
      meta,
      message: data?.message || `${users.length} user(s) found.`,
      raw: data,
    };
  },

  /**
   * 2. Get user by ID
   * GET /superadmin/users/:id
   * @param {string|number} id
   * @returns {Promise<Object>} user object
   */
  getUserById: async (id) => {
    const response = await axiosInstance.get(`/superadmin/users/${encodeURIComponent(id)}`);
    const raw = response.data?.data || response.data;
    if (!raw || typeof raw !== 'object') return raw;
    return {
      ...raw,
      id: raw.UserId ?? raw.id,
      UserId: raw.UserId ?? raw.id,
      userId: raw.UserId ?? raw.id,
      username: raw.Username ?? raw.username ?? '',
      Username: raw.Username ?? raw.username ?? '',
      email: raw.Email ?? raw.email ?? '',
      Email: raw.Email ?? raw.email ?? '',
      roleName: raw.RoleName ?? raw.roleName ?? '',
      RoleName: raw.RoleName ?? raw.roleName ?? '',
      isActive: Boolean(raw.IsActive ?? raw.isActive),
      IsActive: Boolean(raw.IsActive ?? raw.isActive),
      isLocked: Boolean(raw.IsLocked ?? raw.isLocked),
      IsLocked: Boolean(raw.IsLocked ?? raw.isLocked),
      createdAt: raw.CreatedAt ?? raw.createdAt ?? null,
      CreatedAt: raw.CreatedAt ?? raw.createdAt ?? null,
      fullName: (raw.FullName || raw.fullName) ? formatPersonName(raw.FullName || raw.fullName) : null,
      FullName: (raw.FullName || raw.fullName) ? formatPersonName(raw.FullName || raw.fullName) : null,
      phone: raw.Phone ?? raw.phone ?? null,
      Phone: raw.Phone ?? raw.phone ?? null,
    };
  },

  /**
   * 3. Update user
   * PUT /superadmin/users/:id
   * @param {string|number} id
   * @param {Object} payload - { username, email }
   * @returns {Promise<Object>} updated user
   */
  updateUser: async (id, { username, email }) => {
    const response = await axiosInstance.put(`/superadmin/users/${encodeURIComponent(id)}`, {
      username: username?.trim(),
      email: email?.trim(),
    });
    return response.data;
  },

  /**
   * 4. Activate / deactivate user
   * PATCH /superadmin/users/:id/status
   * @param {string|number} id
   * @param {boolean} isActive
   * @returns {Promise<Object>}
   */
  setUserActive: async (id, isActive) => {
    const response = await axiosInstance.patch(`/superadmin/users/${encodeURIComponent(id)}/status`, {
      isActive: Boolean(isActive),
    });
    return response.data;
  },

  /**
   * 5. Lock / unlock user
   * PATCH /superadmin/users/:id/lock
   * @param {string|number} id
   * @param {boolean} isLocked
   * @returns {Promise<Object>}
   */
  setUserLock: async (id, isLocked) => {
    const response = await axiosInstance.patch(`/superadmin/users/${encodeURIComponent(id)}/lock`, {
      isLocked: Boolean(isLocked),
    });
    return response.data;
  },

  /**
   * 6. Reset password
   * PATCH /superadmin/users/:id/password
   * @param {string|number} id
   * @param {string} newPassword
   * @returns {Promise<Object>}
   */
  resetPassword: async (id, newPassword) => {
    const response = await axiosInstance.patch(`/superadmin/users/${encodeURIComponent(id)}/password`, {
      newPassword,
    });
    return response.data;
  },

  /**
   * 7. Delete user
   * DELETE /superadmin/users/:id
   * @param {string|number} id
   * @returns {Promise<Object>}
   */
  deleteUser: async (id) => {
    const response = await axiosInstance.delete(`/superadmin/users/${encodeURIComponent(id)}`);
    return response.data;
  },
};

export default superAdminUserService;
