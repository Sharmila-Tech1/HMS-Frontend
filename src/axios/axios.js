import axios from 'axios';
import { getValidAuthSession, performLogout } from '../utils/authSession.js';

// 1. Base API URL
// Set VITE_API_BASE_URL in .env (or CI/CD build environment) to point at the backend.
// In local dev without VITE_API_BASE_URL, use same-origin /api/v1 so Vite's dev proxy forwards requests without CORS issues.
const envBaseUrl = (import.meta.env?.VITE_API_BASE_URL || '').trim();
if (!envBaseUrl && !import.meta.env?.DEV) {
  console.error('VITE_API_BASE_URL is not configured; defaulting to same-origin /api/v1.');
}
const rawBaseUrl = envBaseUrl || '/api/v1';

const cleanBaseUrl = (rawBaseUrl || '').trim().replace(/\/+$/, '');
const BASE_URL = cleanBaseUrl.endsWith('/api/v1')
  ? cleanBaseUrl
  : `${cleanBaseUrl}/api/v1`;

// Server origin without /api/v1 for public static assets (e.g. /uploads/doctors/...)
export const API_BASE_URL = BASE_URL.replace(/\/+$/, '');
export const API_SERVER_URL = BASE_URL.replace(/\/api\/v1\/?$/i, '');
export const getApiOrigin = () => API_SERVER_URL;

/**
 * Resolves a backend-returned relative asset path (e.g. ProfileImageUrl)
 * against the server origin without /api/v1.
 */
export const DEFAULT_DOCTOR_IMAGE = '/assets/doctor-profile.png';

export const resolveServerAssetUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed === 'null' || trimmed === 'undefined') return null;
  if (/^(https?:\/\/|data:|blob:)/i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/assets/')) return trimmed;
  const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${API_SERVER_URL}${normalizedPath}`;
};

export const handleDoctorImageError = (event) => {
  const img = event?.currentTarget;
  if (!img || img.dataset.fallbackApplied) return;
  img.dataset.fallbackApplied = '1';
  img.src = DEFAULT_DOCTOR_IMAGE;
};

// Create Axios instance
const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor
axiosInstance.interceptors.request.use(
  (config) => {
    // Remove duplicate /api/v1 from endpoint (with or without leading slash)
    if (typeof config.url === 'string') {
      config.url = config.url.replace(/^\/?api\/v1(?=\/|$)/, '');
    }
    // Never force Content-Type for FormData so the browser sets multipart/form-data with boundary
    if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
      if (typeof config.headers?.delete === 'function') {
        config.headers.delete('Content-Type');
      } else if (config.headers) {
        delete config.headers['Content-Type'];
        delete config.headers['content-type'];
      }
    }
    const shouldSkipAuth =
      config.skipAuth === true ||
      config.headers?.Authorization === false ||
      config.headers?.Authorization === null ||
      config.headers?.Authorization === '';
    if (shouldSkipAuth) {
      delete config.headers.Authorization;
      delete config.headers.skipAuth;
      return config;
    }
    const { token } = getValidAuthSession();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    } else {
      delete config.headers.Authorization;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// In-flight GET request deduplication map
const inFlightGetRequests = new Map();
// Short-term response cache (protects against StrictMode remounts and rapid repeated triggers)
const getResponseCache = new Map();
const CACHE_TTL_MS = 5000;

// Helper to construct a unique deduplication key
export const getRequestDedupeKey = (config) => {
  const method = (config.method || 'get').toLowerCase();
  const url = (config.url || '').replace(/^\/api\/v1(?=\/|$)/, '');
  const params = config.params ? JSON.stringify(config.params) : '';
  const auth = config.headers?.Authorization || config.headers?.authorization || '';
  return `${method}:${url}:${params}:${auth}`;
};

// Clear in-flight and cache maps (e.g., on logout or cache reset)
export const clearInFlightRequests = () => {
  inFlightGetRequests.clear();
  getResponseCache.clear();
};

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('auth-logout', () => {
    clearInFlightRequests();
    if (axiosInstance?.defaults?.headers?.common) {
      delete axiosInstance.defaults.headers.common['Authorization'];
    }
  });
}

// Resolve default adapter safely across environments
const defaultAdapter =
  typeof axiosInstance.defaults.adapter === 'function'
    ? axiosInstance.defaults.adapter
    : typeof axios.getAdapter === 'function'
      ? axios.getAdapter(axiosInstance.defaults.adapter || ['xhr', 'http'])
      : axios.defaults.adapter;

// Wrap adapter to deduplicate identical concurrent in-flight GET requests and cache short-term
axiosInstance.defaults.adapter = function (config) {
  const method = (config.method || 'get').toLowerCase();
  const isGet = method === 'get';
  const force = Boolean(config.forceRefresh);

  // Invalidate matching cached responses on mutation requests
  if (!isGet) {
    const targetUrl = (config.url || '').replace(/^\/api\/v1(?=\/|$)/, '');
    const baseResource = targetUrl.split('?')[0].split('/')[1] || '';
    const isAppointmentMutation = /appointment/i.test(targetUrl);
    const isScheduleMutation = /doctor-availability|doctor-profiles/i.test(targetUrl);
    for (const key of getResponseCache.keys()) {
      if (
        key.includes(targetUrl) ||
        (baseResource && key.includes(`/${baseResource}`)) ||
        (isAppointmentMutation && key.includes('/doctor-availability')) ||
        (isScheduleMutation && (key.includes('/doctor-availability') || key.includes('/patient-appointments/doctors')))
      ) {
        getResponseCache.delete(key);
      }
    }
    return defaultAdapter(config);
  }

  if (config.skipDedupe) {
    return defaultAdapter(config);
  }

  const key = getRequestDedupeKey(config);

  // 1. Check if cached response is still fresh (unless explicitly forced)
  if (!force && getResponseCache.has(key)) {
    const entry = getResponseCache.get(key);
    if (Date.now() - entry.time < CACHE_TTL_MS) {
      return Promise.resolve(entry.response);
    }
    getResponseCache.delete(key);
  }

  // 2. Check if identical request is currently in flight
  if (inFlightGetRequests.has(key)) {
    return inFlightGetRequests.get(key);
  }

  // 3. Dispatch single network request and cache resolved response
  const requestPromise = defaultAdapter(config)
    .then((response) => {
      getResponseCache.set(key, { time: Date.now(), response });
      return response;
    })
    .finally(() => {
      inFlightGetRequests.delete(key);
    });

  inFlightGetRequests.set(key, requestPromise);
  return requestPromise;
};

// Response interceptor
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error.config?.url || '';
    const isAuthEndpoint =
      /(^|\/)(login|register)(\/|$|\?)/i.test(requestUrl);
    if (
      error.response?.status === 401 &&
      !isAuthEndpoint
    ) {
      clearInFlightRequests();
      performLogout(window.location.pathname !== '/login' ? '/login' : null);
    }
    return Promise.reject(error);
  }
);

export default axiosInstance;
