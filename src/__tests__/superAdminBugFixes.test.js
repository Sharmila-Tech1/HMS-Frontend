import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  REGISTRATION_HEADER_BTN_CLASS,
  REGISTRATION_PRIMARY_BTN_CLASS,
  REGISTRATION_COMPACT_PRIMARY_BTN_CLASS,
  DASHBOARD_BANNER_PRIMARY_BTN_CLASS,
  DASHBOARD_BANNER_SECONDARY_BTN_CLASS,
  DASHBOARD_KPI_CARD_CLASS,
  DASHBOARD_KPI_ICON_CLASS,
  DASHBOARD_LINK_BTN_CLASS,
  MODAL_CANCEL_BTN_CLASS,
  MODAL_SUBMIT_BTN_CLASS,
} from '../portals/superadmin/utils/buttonStyles.js';

import {
  PORTAL_PASSWORD_MIN_LENGTH,
  PORTAL_PASSWORD_MAX_LENGTH,
  PORTAL_PASSWORD_HELPER_TEXT,
  PORTAL_PASSWORD_LENGTH_ERROR,
  validatePortalPasswordFields,
} from '../portals/superadmin/utils/portalPasswordValidation.js';

import {
  PATIENT_FORM_FIELD_ALIASES,
  PHARMACIST_FORM_FIELD_ALIASES,
  mapBackendErrorFields,
  parseStructuredApiError,
} from '../portals/superadmin/utils/apiErrorParser.js';

import { validatePasswordStrength } from '../utils/patientValidation.js';
import {
  acquireScrollLock,
  releaseScrollLock,
  resetScrollLocksForTest,
  scrollContainerToTop,
} from '../hooks/useScrollLock.js';
import {
  SENSITIVE_LOCAL_STORAGE_KEYS,
  clearClientSessionStorage,
} from '../utils/sessionCleanup.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_ROOT = path.resolve(__dirname, '..');

const readSrc = (relPath) => fs.readFileSync(path.join(SRC_ROOT, relPath), 'utf8');

test('Bug-001 & Bug-002: shared Super Admin button & dashboard hover classes are consistent', () => {
  assert.match(REGISTRATION_HEADER_BTN_CLASS, /hover:bg-teal-600/);
  assert.match(REGISTRATION_HEADER_BTN_CLASS, /hover:text-white/);
  assert.match(REGISTRATION_HEADER_BTN_CLASS, /transition-all duration-150/);

  assert.match(REGISTRATION_PRIMARY_BTN_CLASS, /bg-teal-600 hover:bg-teal-700/);
  assert.match(REGISTRATION_COMPACT_PRIMARY_BTN_CLASS, /bg-teal-600 hover:bg-teal-700/);
  assert.match(MODAL_SUBMIT_BTN_CLASS, /bg-teal-600 hover:bg-teal-700/);
  assert.match(MODAL_CANCEL_BTN_CLASS, /bg-slate-100 hover:bg-slate-200/);

  assert.match(DASHBOARD_BANNER_PRIMARY_BTN_CLASS, /hover:bg-teal-400/);
  assert.match(DASHBOARD_BANNER_SECONDARY_BTN_CLASS, /hover:bg-teal-400/);
  assert.match(DASHBOARD_BANNER_SECONDARY_BTN_CLASS, /hover:text-slate-950/);
  assert.match(DASHBOARD_BANNER_SECONDARY_BTN_CLASS, /hover:border-teal-300/);
  assert.match(DASHBOARD_KPI_CARD_CLASS, /hover:border-teal-300/);
  assert.match(DASHBOARD_KPI_ICON_CLASS, /group-hover:bg-teal-600 group-hover:text-white/);
  assert.match(DASHBOARD_LINK_BTN_CLASS, /hover:text-teal-900/);
  assert.match(DASHBOARD_LINK_BTN_CLASS, /cursor-pointer/);

  const headerSrc = readSrc('portals/superadmin/components/Header.jsx');
  assert.equal((headerSrc.match(/REGISTRATION_HEADER_BTN_CLASS/g) || []).length >= 3, true);
  assert.equal(headerSrc.includes('text-sky-600'), false);

  const dashboardSrc = readSrc('portals/superadmin/components/DashboardOverview.jsx');
  assert.equal(dashboardSrc.includes('DASHBOARD_BANNER_SECONDARY_BTN_CLASS'), true);
  assert.equal(dashboardSrc.includes('DASHBOARD_KPI_ICON_CLASS'), true);
  assert.equal(dashboardSrc.includes('DASHBOARD_LINK_BTN_CLASS'), true);
  assert.equal(dashboardSrc.includes('group-hover:bg-sky-600'), false);
  assert.equal(dashboardSrc.includes('group-hover:bg-indigo-600'), false);

  const pharmacySrc = readSrc('portals/superadmin/components/PharmacyView.jsx');
  assert.equal(pharmacySrc.includes('REGISTRATION_PRIMARY_BTN_CLASS'), true);
  assert.equal(pharmacySrc.includes('bg-teal-700 hover:bg-teal-800'), false);
});

test('Bug-003: Doctor, Pharmacist, and Super Admin Patient forms enforce aligned 6-128 password validation without weakening patient portal policy', () => {
  assert.equal(PORTAL_PASSWORD_MIN_LENGTH, 6);
  assert.equal(PORTAL_PASSWORD_MAX_LENGTH, 128);
  assert.match(PORTAL_PASSWORD_HELPER_TEXT, /6[–-]128/);

  assert.deepEqual(validatePortalPasswordFields('', ''), {
    password: 'Password is required',
    confirmPassword: 'Please confirm the password',
  });
  assert.equal(validatePortalPasswordFields('12345', '12345').password, PORTAL_PASSWORD_LENGTH_ERROR);
  assert.equal(validatePortalPasswordFields('123456', '123456').password, undefined);
  assert.equal(validatePortalPasswordFields('a'.repeat(128), 'a'.repeat(128)).password, undefined);
  assert.equal(validatePortalPasswordFields('a'.repeat(129), 'a'.repeat(129)).password, PORTAL_PASSWORD_LENGTH_ERROR);
  assert.equal(validatePortalPasswordFields('secret1', 'secret2').confirmPassword, 'Passwords do not match');
  assert.deepEqual(validatePortalPasswordFields('secret1', 'secret1'), {});

  // Public/Patient self-registration validator remains strictly >= 8 chars
  assert.notEqual(validatePasswordStrength('123456', true), '');
  assert.equal(validatePasswordStrength('12345678', true), '');

  const doctorModalSrc = readSrc('portals/superadmin/components/DoctorRegistrationModal.jsx');
  const pharmacistModalSrc = readSrc('portals/superadmin/components/PharmacistRegistrationModal.jsx');
  const patientModalSrc = readSrc('portals/superadmin/components/PatientRegistrationModal.jsx');

  assert.equal(doctorModalSrc.includes('validatePortalPasswordFields'), true);
  assert.equal(pharmacistModalSrc.includes('validatePortalPasswordFields'), true);
  assert.equal(patientModalSrc.includes('validatePortalPasswordFields'), true);
  assert.equal(doctorModalSrc.includes('PORTAL_PASSWORD_HELPER_TEXT'), true);
  assert.equal(pharmacistModalSrc.includes('PORTAL_PASSWORD_HELPER_TEXT'), true);
  assert.equal(doctorModalSrc.includes('maxLength={PORTAL_PASSWORD_MAX_LENGTH}'), true);
  assert.equal(pharmacistModalSrc.includes('maxLength={PORTAL_PASSWORD_MAX_LENGTH}'), true);
});

test('Bug-004: extractPharmacistApiError handles 409/422/400 without TDZ ReferenceError', async () => {
  const originalWindow = globalThis.window;
  globalThis.window = {
    location: { pathname: '/' },
    sessionStorage: {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
      clear: () => {},
    },
    localStorage: {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    },
  };

  try {
    const { extractPharmacistApiError, pharmacistService } = await import('../services/pharmacistService.js');
    const { default: axiosInstance } = await import('../axios/axios.js');

    const conflictUser = extractPharmacistApiError({
      response: { status: 409, data: { message: 'Username already exists.' } },
    });
    assert.equal(conflictUser.status, 409);
    assert.equal(conflictUser.fieldErrors.username, 'Username already exists.');
    assert.equal(conflictUser.message, 'Username already exists.');

    const conflictEmail = extractPharmacistApiError({
      response: { status: 409, data: { Message: 'Email address is already registered.' } },
    });
    assert.equal(conflictEmail.status, 409);
    assert.equal(conflictEmail.fieldErrors.email, 'Email address is already registered.');

    const conflictPhone = extractPharmacistApiError({
      response: { status: 409, data: { message: 'Phone number already exists.' } },
    });
    assert.equal(conflictPhone.status, 409);
    assert.equal(conflictPhone.fieldErrors.phone, 'Phone number already exists.');

    const validationErr = extractPharmacistApiError({
      response: {
        status: 422,
        data: {
          message: 'Validation failed.',
          errors: [
            { field: 'ShiftStartTime', message: 'Invalid shift start format.' },
            { path: 'email', msg: 'Enter a valid official email.' },
          ],
        },
      },
    });
    assert.equal(validationErr.status, 422);
    assert.equal(validationErr.fieldErrors.shiftStartTime, 'Invalid shift start format.');
    assert.equal(validationErr.fieldErrors.email, 'Enter a valid official email.');
    assert.match(validationErr.message, /Invalid shift start format/);
    assert.match(validationErr.message, /Enter a valid official email/);

    const requestedUrls = [];
    const originalGet = axiosInstance.get;
    axiosInstance.get = async (url, cfg) => {
      requestedUrls.push({ url, cfg });
      return { data: { data: [], meta: { total: 0, page: 1, pageSize: 10, totalPages: 1 } } };
    };
    try {
      await pharmacistService.getPharmacists({ page: 1, pageSize: 10, forceRefresh: true });
      assert.equal(requestedUrls[0].url, '/superadmin/pharmacists?page=1&pageSize=10');
      assert.equal(requestedUrls[0].cfg.forceRefresh, true);
    } finally {
      axiosInstance.get = originalGet;
    }
  } finally {
    globalThis.window = originalWindow;
  }
});

test('Bug-006: parseStructuredApiError & mapBackendErrorFields extract detailed Patient validation reasons and map backend keys', () => {
  const err422 = {
    response: {
      status: 422,
      data: {
        message: 'Validation failed.',
        errors: [
          { field: 'dateOfBirth', message: 'Date of birth cannot be in the future.' },
          { field: 'relativeRelationship', message: 'Relationship is required.' },
          { field: 'doctorId', message: 'Assigned doctor does not exist.' },
        ],
      },
    },
  };

  const parsed = parseStructuredApiError(err422, 'Could not register patient.', {
    aliasMap: PATIENT_FORM_FIELD_ALIASES,
  });

  assert.equal(parsed.status, 422);
  assert.equal(parsed.fieldErrors.dob, 'Date of birth cannot be in the future.');
  assert.equal(parsed.fieldErrors.relationship, 'Relationship is required.');
  assert.equal(parsed.fieldErrors.assignedDoctorId, 'Assigned doctor does not exist.');
  assert.doesNotMatch(parsed.message, /^Validation failed\.$/);
  assert.match(parsed.message, /Date of birth cannot be in the future/);

  const err400Object = {
    response: {
      status: 400,
      data: {
        Message: 'Bad Request',
        Errors: {
          FullName: ['Full name must be at least 2 characters.'],
          Phone: 'Phone number must be 10 Indian digits.',
        },
      },
    },
  };

  const parsed400 = parseStructuredApiError(err400Object, 'Fallback', {
    aliasMap: PATIENT_FORM_FIELD_ALIASES,
  });
  assert.equal(parsed400.fieldErrors.firstName, 'Full name must be at least 2 characters.');
  assert.equal(parsed400.fieldErrors.phone, 'Phone number must be 10 Indian digits.');
  assert.match(parsed400.message, /Full name must be at least 2 characters/);
  assert.match(parsed400.message, /Phone number must be 10 Indian digits/);

  assert.deepEqual(
    mapBackendErrorFields({ ShiftEndTime: 'End time invalid' }, PHARMACIST_FORM_FIELD_ALIASES),
    { shiftEndTime: 'End time invalid' }
  );
});

test('Bug-005 & Bug-009: acquireScrollLock / releaseScrollLock & scrollContainerToTop lock portal <main> and reset scroll consistently', () => {
  const originalDocument = globalThis.document;
  const originalWindow = globalThis.window;

  const mainScrollCalls = [];
  const mainEl = {
    style: { overflowY: 'auto' },
    scrollTop: 480,
    scrollHeight: 1600,
    clientHeight: 700,
    parentElement: null,
    getBoundingClientRect: () => ({ top: 64 }),
    scrollTo: (opts) => {
      mainScrollCalls.push(opts);
      mainEl.scrollTop = opts.top;
    },
  };

  const tableEl = {
    parentElement: mainEl,
    getBoundingClientRect: () => ({ top: 240 }),
  };

  const navEl = {
    parentElement: mainEl,
  };

  globalThis.document = {
    body: { style: { overflow: '' } },
    documentElement: { style: { overflow: '' } },
    querySelectorAll: () => [mainEl],
  };

  const winScrollCalls = [];
  globalThis.window = {
    scrollY: 0,
    getComputedStyle: (el) => ({ overflowY: el === mainEl ? 'auto' : 'visible' }),
    scrollTo: (opts) => winScrollCalls.push(opts),
  };

  try {
    resetScrollLocksForTest();
    acquireScrollLock();
    acquireScrollLock(); // nested modal simulation
    assert.equal(globalThis.document.body.style.overflow, 'hidden');
    assert.equal(globalThis.document.documentElement.style.overflow, 'hidden');
    assert.equal(mainEl.style.overflowY, 'hidden');

    releaseScrollLock();
    assert.equal(globalThis.document.body.style.overflow, 'hidden');
    assert.equal(mainEl.style.overflowY, 'hidden');

    releaseScrollLock();
    assert.equal(globalThis.document.body.style.overflow, '');
    assert.equal(mainEl.style.overflowY, 'auto');

    scrollContainerToTop(navEl, tableEl, 16);
    assert.equal(mainScrollCalls.length, 1);
    assert.equal(mainScrollCalls[0].top, 640); // 480 + (240 - 64) - 16
    assert.equal(mainScrollCalls[0].behavior, 'smooth');
    assert.equal(winScrollCalls.length, 0);
  } finally {
    resetScrollLocksForTest();
    globalThis.document = originalDocument;
    globalThis.window = originalWindow;
  }
});

test('Bug-007: Sidebar fits standard desktop heights without unnecessary scrollbar while keeping mobile/short-screen scroll', () => {
  const sidebarSrc = readSrc('portals/superadmin/components/Sidebar.jsx');
  const globalsSrc = readSrc('styles/globals.css');

  assert.equal(sidebarSrc.includes('h-dvh'), true);
  assert.equal(sidebarSrc.includes('sidebar-scrollbar'), true);
  assert.equal(sidebarSrc.includes('overflow-y-auto'), true);
  assert.equal(globalsSrc.includes('.sidebar-scrollbar'), true);
});

test('Bug-008: Super Admin Header has single Logout action and clearClientSessionStorage purges auth & cached PII keys', () => {
  const headerSrc = readSrc('portals/superadmin/components/Header.jsx');
  assert.equal((headerSrc.match(/onClick=\{handleLogout\}/g) || []).length, 1);
  assert.equal(headerSrc.includes('End Session'), false);

  const originalWindow = globalThis.window;
  const sessionStore = new Map([
    ['authToken', 'secret-jwt'],
    ['authUser', '{"role":"super_admin"}'],
  ]);
  const localStore = new Map([
    ['lunar_patients_v2', '[{"name":"Confidential"}]'],
    ['lunar_doctors_v2', '[{"name":"Dr X"}]'],
    ['token', 'legacy-jwt'],
    ['custom_non_pii_pref', 'preserve-me'],
  ]);

  globalThis.window = {
    sessionStorage: {
      clear: () => sessionStore.clear(),
    },
    localStorage: {
      removeItem: (k) => localStore.delete(k),
    },
  };

  try {
    clearClientSessionStorage();
    assert.equal(sessionStore.size, 0);
    for (const k of SENSITIVE_LOCAL_STORAGE_KEYS) {
      assert.equal(localStore.has(k), false, `Expected sensitive key ${k} to be removed`);
    }
    assert.equal(localStore.get('custom_non_pii_pref'), 'preserve-me');
  } finally {
    globalThis.window = originalWindow;
  }
});

test('Bug-011: AppointmentsView handles Apply Filters cleanly without full page refresh or isFetchingRef drops', () => {
  const aptViewSrc = readSrc('portals/superadmin/components/AppointmentsView.jsx');
  const adminAptSrc = readSrc('portals/admin/components/AdminAppointmentsView.jsx');

  assert.equal(aptViewSrc.includes('if (isFetchingRef.current)'), false);
  assert.equal(aptViewSrc.includes('onSubmit={handleApplyFilters}'), true);
  assert.equal(aptViewSrc.includes('e.preventDefault()'), true);
  assert.equal(aptViewSrc.includes('AbortController'), true);
  assert.equal(aptViewSrc.includes('forceRefresh'), true);
  assert.match(adminAptSrc, /<button\s+type="button"\s+onClick=\{reload\}/);
});

test('Bug-014: Specialty and Doctor links point to distinct routes and sections', () => {
  const doctorsPreviewSrc = readSrc('features/doctors/pages/DoctorsPreview.jsx');
  const specialitySrc = readSrc('features/departments/pages/SpecialityExplorer.jsx');
  const appSrc = readSrc('app/App.jsx');
  const navHeaderSrc = readSrc('components/layout/Header.jsx');
  const navConstsSrc = readSrc('constants/navigation.jsx');
  const cmdPaletteSrc = readSrc('components/layout/CommandPalette.jsx');

  assert.equal(doctorsPreviewSrc.includes('id="specialities"'), false);
  assert.equal(doctorsPreviewSrc.includes('id="doctors"'), true);
  assert.equal(specialitySrc.includes('id="specialities"'), true);
  assert.equal(appSrc.includes('SpecialityExplorerSection'), true);
  assert.equal(appSrc.includes('path="/specialities"'), true);
  assert.equal(appSrc.includes('path="/doctors"'), true);
  // Preserve doctor portal redirect route
  assert.equal(appSrc.includes('path="/doctor" element={<Navigate to="/portal/doctor" replace />}'), true);
  assert.equal(navHeaderSrc.includes('to="/specialities"'), true);
  assert.equal(navHeaderSrc.includes('to="/doctors"'), true);
  assert.equal(navConstsSrc.includes("href: '/specialities'"), true);
  assert.equal(navConstsSrc.includes("href: '/doctors'"), true);
  assert.equal(cmdPaletteSrc.includes("window.location.assign('/specialities')"), true);
  assert.equal(cmdPaletteSrc.includes("window.location.assign('/doctors')"), true);
});
