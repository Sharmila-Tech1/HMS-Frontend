/**
 * Centralized authentication & session lifecycle manager.
 *
 * Security model:
 * - Active session credentials live strictly in `sessionStorage` (tab-scoped, cleared on tab close),
 *   never in `localStorage`, preventing cross-tab or post-logout token persistence.
 * - Any logout, 401 response, or navigation back to the public website (`/`) or `/login`
 *   atomically wipes all storage keys, Axios caches/headers, and broadcasts `auth-logout`.
 */

const SESSION_AUTH_KEYS = [
  'authToken',
  'refreshToken',
  'authUser',
  'doctorToken',
  'doctorUser',
  'patient_profile',
];

const LEGACY_LOCAL_AUTH_KEYS = [
  'token',
  'authToken',
  'refreshToken',
  'role',
  'authUser',
  'doctorToken',
  'doctorUser',
  'user',
  'patient_profile',
  'care_patient_token',
  'care_local_booked_appointments',
  'care_paid_invoices',
  'care_patient_notifications',
  'care_patient_read_reminders',
];

export const normalizeRole = (role) => {
  const normalized = String(role || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  return normalized === 'superadmin' ? 'super_admin' : normalized;
};

export const getRolePortalPath = (role) => {
  switch (normalizeRole(role)) {
    case 'super_admin':
      return '/portal/super_admin';
    case 'admin':
      return '/portal/admin';
    case 'doctor':
      return '/portal/doctor';
    case 'patient':
      return '/portal/patient';
    case 'pharmacist':
      return '/portal/pharmacist';
    case 'staff':
      return '/portal/staff';
    default:
      return '/login';
  }
};

/**
 * Checks whether a 3-part JWT has an expired `exp` claim.
 * Non-JWT opaque/demo tokens without a numeric `exp` claim return false.
 */
export const isTokenExpired = (token) => {
  if (!token || typeof token !== 'string') return true;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payload = JSON.parse(atob(padded));
    if (typeof payload?.exp === 'number') {
      return payload.exp * 1000 <= Date.now();
    }
    return false;
  } catch {
    return false;
  }
};

const CLINICAL_LOCAL_KEY_PREFIXES = ['lunar_', 'doctor_', 'care_', 'staff_'];

const purgeLegacyLocalAuthKeys = () => {
  if (typeof window === 'undefined') return;
  try {
    for (const key of LEGACY_LOCAL_AUTH_KEYS) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors (e.g. private browsing restrictions)
  }
};

const purgeClinicalLocalStorage = () => {
  if (typeof window === 'undefined') return;
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (CLINICAL_LOCAL_KEY_PREFIXES.some((prefix) => key.startsWith(prefix))) {
        window.localStorage.removeItem(key);
      }
    }
  } catch {
    // Ignore storage access errors (e.g. private browsing restrictions)
  }
};

/**
 * Atomically clears all tokens, user profiles, legacy localStorage keys, and broadcasts
 * logout events so Axios caches and listeners reset synchronously.
 */
export const clearAuthSession = ({ broadcast = true } = {}) => {
  if (typeof window === 'undefined') return;

  try {
    for (const key of SESSION_AUTH_KEYS) {
      window.sessionStorage.removeItem(key);
    }
    window.sessionStorage.clear();
  } catch {
    // Ignore storage errors
  }

  purgeLegacyLocalAuthKeys();
  purgeClinicalLocalStorage();

  if (broadcast) {
    window.dispatchEvent(new CustomEvent('auth-logout'));
    window.dispatchEvent(new Event('auth-change'));
    window.dispatchEvent(new Event('storage'));
  }
};

/**
 * Stores an authenticated session strictly in `sessionStorage` after wiping any prior session.
 */
export const setAuthSession = ({ token, refreshToken = null, user = null } = {}) => {
  if (typeof window === 'undefined') return;
  if (!token || typeof token !== 'string' || !token.trim()) {
    throw new Error('Authentication token was not provided.');
  }

  const normalizedRole = normalizeRole(user?.role || user?.roleName);
  if (!normalizedRole) {
    throw new Error('User role was not provided.');
  }

  clearAuthSession({ broadcast: false });

  const normalizedUser = {
    ...(user || {}),
    role: normalizedRole,
  };

  window.sessionStorage.setItem('authToken', token);
  window.sessionStorage.setItem('authUser', JSON.stringify(normalizedUser));

  if (refreshToken) {
    window.sessionStorage.setItem('refreshToken', refreshToken);
  }

  if (normalizedRole === 'doctor') {
    window.sessionStorage.setItem('doctorToken', token);
    window.sessionStorage.setItem('doctorUser', JSON.stringify(normalizedUser));
  }

  window.dispatchEvent(new Event('auth-change'));
  window.dispatchEvent(new Event('storage'));
};

/**
 * Reads and validates the active tab session.
 * Automatically clears corrupted or expired sessions instead of returning partial credentials.
 */
export const getValidAuthSession = () => {
  if (typeof window === 'undefined') {
    return { isAuthenticated: false, token: null, user: null, role: null };
  }

  purgeLegacyLocalAuthKeys();

  let token = null;
  let rawUser = null;
  try {
    token = window.sessionStorage.getItem('authToken');
    rawUser = window.sessionStorage.getItem('authUser');
  } catch {
    return { isAuthenticated: false, token: null, user: null, role: null };
  }

  if (!token || !String(token).trim()) {
    return { isAuthenticated: false, token: null, user: null, role: null };
  }

  if (isTokenExpired(token)) {
    clearAuthSession();
    return { isAuthenticated: false, token: null, user: null, role: null };
  }

  let user = null;
  try {
    user = rawUser ? JSON.parse(rawUser) : null;
  } catch {
    user = null;
  }

  const role = normalizeRole(user?.role || user?.roleName);
  if (!user || !role || getRolePortalPath(role) === '/login') {
    clearAuthSession();
    return { isAuthenticated: false, token: null, user: null, role: null };
  }

  return {
    isAuthenticated: true,
    token,
    user: { ...user, role },
    role,
  };
};

let activeLogoutRedirect = null;

export const isLogoutRedirectInProgress = () => activeLogoutRedirect !== null;

/**
 * Terminates the active session globally and replaces browser history with the target public route.
 */
export const performLogout = (redirectTo = '/login') => {
  if (activeLogoutRedirect !== null) return;
  activeLogoutRedirect = redirectTo || '';

  try {
    clearAuthSession({ broadcast: true });

    if (typeof window !== 'undefined' && redirectTo && window.location.pathname !== redirectTo) {
      window.location.replace(redirectTo);
      setTimeout(() => {
        activeLogoutRedirect = null;
      }, 1000);
    } else {
      activeLogoutRedirect = null;
    }
  } catch {
    activeLogoutRedirect = null;
  }
};

