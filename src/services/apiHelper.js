import axiosInstance from '../axios/axios.js';

/**
 * Builds safe URLSearchParams from an options object.
 * Properly handles strings, numbers, booleans, and filters.
 * Encodes special characters like '+' in 'B+' -> 'B%2B'.
 *
 * @param {Object} options
 * @param {string} [options.search]
 * @param {number} [options.page]
 * @param {number} [options.pageSize]
 * @param {Object} [options.filters]
 * @returns {URLSearchParams}
 */
export const buildQueryParams = ({ search = '', page = 1, pageSize = 10, ...filters } = {}) => {
  const params = new URLSearchParams();

  if (page != null) {
    const p = Math.max(1, Number(page) || 1);
    params.set('page', String(p));
  }

  if (pageSize != null) {
    const ps = Math.min(100, Math.max(1, Number(pageSize) || 10));
    params.set('pageSize', String(ps));
  }

  if (search != null && String(search).trim() !== '') {
    params.set('search', String(search).trim());
  }

  // Handle explicit filters or dynamic filter[Column] entries
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === null || value === '' || value === 'All') {
      continue;
    }

    // If key is an object or array of filters
    if (key === 'filter' && typeof value === 'object') {
      for (const [colKey, colVal] of Object.entries(value)) {
        if (colVal !== undefined && colVal !== null && colVal !== '' && colVal !== 'All') {
          params.set(`filter[${colKey}]`, String(colVal).trim());
        }
      }
    } else {
      params.set(key, String(value).trim());
    }
  }

  return params;
};

/**
 * Standardizes API error extraction across Super Admin GET services.
 * Handles HTTP 401, 403, 404, 422, 500, 502, and network drops.
 *
 * @param {Error} error
 * @param {string} fallbackMsg
 * @returns {{ status: number|undefined, message: string, fieldErrors: Object, raw: any, isServerError: boolean }}
 */
export const extractApiError = (error, fallbackMsg = 'An unexpected error occurred.') => {
  const status = error?.response?.status;
  const data = error?.response?.data;
  let message = data?.message || data?.Message || error?.message || fallbackMsg;
  const fieldErrors = {};

  if (Array.isArray(data?.errors)) {
    data.errors.forEach((err) => {
      const field = err?.field || err?.name || (Array.isArray(err?.loc) ? err.loc[err.loc.length - 1] : null);
      if (field) {
        fieldErrors[field] = err.message || err.msg || String(err);
      }
    });
  } else if (data?.errors && typeof data.errors === 'object') {
    Object.entries(data.errors).forEach(([field, val]) => {
      fieldErrors[field] = Array.isArray(val) ? val.join(', ') : String(val);
    });
  } else if (Array.isArray(data?.detail)) {
    data.detail.forEach((err) => {
      const field = Array.isArray(err?.loc) ? err.loc[err.loc.length - 1] : err?.loc;
      if (field) {
        fieldErrors[field] = err.msg || err.message || String(err);
      }
    });
  } else if (data?.fieldErrors && typeof data.fieldErrors === 'object') {
    Object.entries(data.fieldErrors).forEach(([field, val]) => {
      fieldErrors[field] = Array.isArray(val) ? val.join(', ') : String(val);
    });
  }

  if (!status) {
    if (error?.code === 'ERR_NETWORK' || error?.message?.includes('Network Error')) {
      message = 'Network Error: Backend server is unreachable or connection was dropped. Please check the API base URL and connection.';
    }
  } else if (status === 401) {
    message = data?.message || 'Authentication session missing or expired (HTTP 401). Please log in again.';
  } else if (status === 403) {
    message = data?.message || 'Access forbidden (HTTP 403): Only Super Admin users can perform this action.';
  } else if (status === 404) {
    message = data?.message || 'The requested record or endpoint was not found (HTTP 404).';
  } else if (status === 422) {
    const errorDetails = Object.values(fieldErrors).join(', ');
    message = errorDetails
      ? `Validation failed (HTTP 422): ${errorDetails}`
      : (data?.message || 'Validation failed (HTTP 422): Please check your query parameters.');
  } else if (status === 500) {
    message = data?.message || 'Backend internal server error (HTTP 500). Please check backend logs or retry.';
  } else if (status === 502) {
    message = 'Bad Gateway (HTTP 502): The backend server on the devtunnel host is restarting or temporarily unavailable.';
  }

  return {
    status,
    message,
    fieldErrors,
    raw: data,
    isServerError: Boolean(status && status >= 500),
  };
};

/**
 * Generic GET helper for paginated list endpoints.
 * Builds query params with URLSearchParams, performs request via axiosInstance,
 * and normalizes the envelope: { success, message, data, meta }
 *
 * @param {string} path - API endpoint path, e.g. '/superadmin/users'
 * @param {Object} [options] - { search, page, pageSize, ...filters }
 * @param {Object} [axiosConfig] - Optional axios configuration
 * @returns {Promise<{ success: boolean, message: string, data: Array, meta: Object, raw: any }>}
 */
export const getList = async (path, options = {}, axiosConfig = {}) => {
  const queryParams = buildQueryParams(options);
  const queryString = queryParams.toString();
  const url = queryString ? `${path}?${queryString}` : path;

  const response = await axiosInstance.get(url, axiosConfig);
  const body = response.data;

  const rawList =
    body?.data?.rows ||
    body?.data?.list ||
    (Array.isArray(body?.data) ? body.data : null) ||
    (Array.isArray(body) ? body : []);

  const meta = body?.meta || {
    total: rawList.length,
    page: options.page || 1,
    pageSize: options.pageSize || 10,
    totalPages: Math.max(1, Math.ceil(rawList.length / (options.pageSize || 10))),
    overallTotal: rawList.length,
  };

  return {
    success: body?.success ?? true,
    message: body?.message || `${rawList.length} record(s) found.`,
    data: rawList,
    meta,
    raw: body,
  };
};

export default {
  buildQueryParams,
  extractApiError,
  getList,
};

