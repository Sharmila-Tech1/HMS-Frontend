import {
  DEFAULT_DOCTOR_IMAGE,
  getApiOrigin,
  handleDoctorImageError,
} from '../axios/axios.js';

export { DEFAULT_DOCTOR_IMAGE, handleDoctorImageError };

const DOCTOR_IMAGE_KEYS = [
  'ProfileImageUrl',
  'profileImageUrl',
  'profile_image_url',
  'profilePictureUrl',
  'ProfilePictureUrl',
  'photoUrl',
  'photo_url',
  'PhotoUrl',
  'profilePicture',
  'profileImage',
  'ProfilePicture',
  'avatarUrl',
  'avatar',
  'Avatar',
  'image',
];

const NON_UI_FALLBACK_IMAGE_KEYS = new Set([
  'ProfileImageUrl',
  'profileImageUrl',
  'profile_image_url',
  'profilePictureUrl',
  'ProfilePictureUrl',
  'photoUrl',
  'photo_url',
  'PhotoUrl',
]);

const INVALID_IMAGE_VALUES = new Set(['null', 'undefined', 'none', 'n/a']);

const parseFallbackOption = (fallbackOrOptions = '') => {
  if (typeof fallbackOrOptions === 'string') return fallbackOrOptions;
  if (fallbackOrOptions && typeof fallbackOrOptions === 'object') {
    return typeof fallbackOrOptions.fallback === 'string'
      ? fallbackOrOptions.fallback
      : '';
  }
  return '';
};

/**
 * Resolves a raw image URL or relative backend asset path against the API origin
 * (without `/api/v1`), preserving data/blob URLs, external HTTP(S) URLs, and `/assets/` paths.
 *
 * @param {string|null|undefined} rawUrl
 * @param {string|{ fallback?: string }} [fallbackOrOptions='']
 * @returns {string}
 */
export const resolveImageUrl = (rawUrl, fallbackOrOptions = '') => {
  const fallback = parseFallbackOption(fallbackOrOptions);
  if (typeof rawUrl !== 'string') return fallback;

  let trimmed = rawUrl.trim();
  if (!trimmed || INVALID_IMAGE_VALUES.has(trimmed.toLowerCase())) {
    return fallback;
  }

  if (trimmed.startsWith('data:image/') || trimmed.startsWith('blob:')) {
    return trimmed;
  }

  const origin = getApiOrigin();

  if (/^https?:\/\//i.test(trimmed)) {
    if (origin && trimmed.startsWith(`${origin}/api/v1/uploads/`)) {
      return `${origin}${trimmed.slice(`${origin}/api/v1`.length)}`;
    }
    return trimmed;
  }

  if (trimmed.startsWith('/assets/') || trimmed.startsWith('./assets/')) {
    return trimmed;
  }

  trimmed = trimmed.replace(/\\/g, '/').replace(/^\/?api\/v1(?=\/)/i, '');
  const normalizedPath = trimmed.startsWith('/')
    ? trimmed
    : `/${trimmed.replace(/^\.\//, '')}`;
  return origin ? `${origin}${normalizedPath}` : normalizedPath;
};

/**
 * Resolves a doctor's saved ProfileImageUrl (or compatible URL alias),
 * normalizing relative server paths against the backend origin without `/api/v1`.
 * Ignores default placeholder images so callers know whether an uploaded photo exists.
 *
 * @param {Object|string|null|undefined} doctorOrUrl
 * @param {string|{ fallback?: string }} [fallbackOrOptions='']
 * @returns {string}
 */
export const resolveDoctorImageUrl = (doctorOrUrl, fallbackOrOptions = '') => {
  const fallback = parseFallbackOption(fallbackOrOptions);

  if (typeof doctorOrUrl === 'string') {
    const trimmed = doctorOrUrl.trim();
    if (!trimmed || trimmed === DEFAULT_DOCTOR_IMAGE) return fallback;
    return resolveImageUrl(trimmed, fallback);
  }

  if (!doctorOrUrl || typeof doctorOrUrl !== 'object') return fallback;

  const hasExplicitPrimaryField =
    Object.prototype.hasOwnProperty.call(doctorOrUrl, 'ProfileImageUrl') ||
    Object.prototype.hasOwnProperty.call(doctorOrUrl, 'profileImageUrl') ||
    Object.prototype.hasOwnProperty.call(doctorOrUrl, 'profile_image_url');

  const keysToCheck = hasExplicitPrimaryField
    ? [...NON_UI_FALLBACK_IMAGE_KEYS, 'profilePicture', 'ProfilePicture', 'photoUrl']
    : DOCTOR_IMAGE_KEYS;

  for (const key of keysToCheck) {
    const val = doctorOrUrl[key];
    if (typeof val !== 'string') continue;
    const trimmed = val.trim();
    if (!trimmed || trimmed === DEFAULT_DOCTOR_IMAGE) continue;
    const resolved = resolveImageUrl(trimmed, '');
    if (resolved) return resolved;
  }

  return fallback;
};
