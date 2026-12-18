/**
 * Utility formatting functions for Aurelia Nova frontend
 */
export function formatExperienceYears(years) {
    return `${years}+ Years Experience`;
}
export function formatPrice(amount) {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0,
    }).format(amount);
}
export function formatTimeSlot(time) {
    return time;
}
export function truncateText(text, maxLength) {
    if (text.length <= maxLength)
        return text;
    return `${text.slice(0, maxLength)}...`;
}

export function formatRoleLabel(role) {
  if (!role) return 'Authorized User';
  const clean = String(role).toLowerCase().replace(/[-_]/g, ' ').trim();
  switch (clean) {
    case 'super admin':
    case 'superadmin':
      return 'Super Admin';
    case 'admin':
      return 'Hospital Admin';
    case 'doctor':
      return 'Doctor';
    case 'pharmacist':
      return 'Pharmacist';
    case 'patient':
      return 'Patient';
    case 'staff':
      return 'Nursing Staff';
    default:
      return clean.charAt(0).toUpperCase() + clean.slice(1);
  }
}

// Backend login responses use inconsistent casing per role (Username/Email for admin & superadmin,
// lowercase for others) — check both so the display layer doesn't silently fall back to "User".
const pickField = (user, keys) => {
  for (const key of keys) {
    const value = user?.[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return undefined;
};

export function getUserEmail(user) {
  return pickField(user, ['email', 'Email']);
}

const HONORIFIC_MAP = {
  dr: 'Dr.',
  'dr.': 'Dr.',
  mr: 'Mr.',
  'mr.': 'Mr.',
  mrs: 'Mrs.',
  'mrs.': 'Mrs.',
  ms: 'Ms.',
  'ms.': 'Ms.',
  prof: 'Prof.',
  'prof.': 'Prof.',
  jr: 'Jr.',
  'jr.': 'Jr.',
  sr: 'Sr.',
  'sr.': 'Sr.',
};

const ROMAN_NUMERALS = new Set(['ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x']);

const capitalizeSubpart = (sub) => {
  if (!sub) return '';
  const lower = sub.toLowerCase();
  if (ROMAN_NUMERALS.has(lower)) return lower.toUpperCase();
  return sub.charAt(0).toUpperCase() + sub.slice(1).toLowerCase();
};

const capitalizeToken = (token) => {
  if (!token) return '';
  const lower = token.toLowerCase();
  if (HONORIFIC_MAP[lower]) {
    return HONORIFIC_MAP[lower];
  }
  if (token.includes('-')) {
    return token
      .split('-')
      .map((part) => {
        if (part.includes("'")) {
          return part.split("'").map(capitalizeSubpart).join("'");
        }
        return capitalizeSubpart(part);
      })
      .join('-');
  }
  if (token.includes("'")) {
    return token.split("'").map(capitalizeSubpart).join("'");
  }
  if (token.includes('.') && token.length > 2) {
    return token.split('.').map(capitalizeSubpart).join('.');
  }
  return capitalizeSubpart(token);
};

/**
 * Standardizes display of person names into proper Title Case.
 * Handles single names, multi-part names, honorific prefixes, hyphens, and apostrophes.
 * Examples:
 *  'radha' -> 'Radha'
 *  'jagadishwar chary' -> 'Jagadishwar Chary'
 *  'DR. RAHUL KUMAR' -> 'Dr. Rahul Kumar'
 *  'mary-jane' -> 'Mary-Jane'
 *  'o\'connor' -> 'O\'Connor'
 */
export function formatPersonName(name) {
  if (!name || typeof name !== 'string') return '';
  const trimmed = name.trim();
  if (!trimmed) return '';
  return trimmed
    .split(/\s+/)
    .map(capitalizeToken)
    .join(' ');
}

/**
 * Formats a doctor's display name with proper Title Case and "Dr." honorific prefix.
 */
export function formatDoctorDisplayName(name) {
  if (!name) return 'Dr. Medical Specialist';
  const formatted = formatPersonName(name);
  if (!formatted) return 'Dr. Medical Specialist';
  return formatted.startsWith('Dr.') ? formatted : `Dr. ${formatted}`;
}

export function getUserDisplayName(user) {
  if (!user) return 'User';
  const name = pickField(user, ['name', 'Name', 'fullName', 'FullName', 'username', 'Username']);
  if (name) return formatPersonName(name);
  const email = getUserEmail(user);
  return email ? formatPersonName(email.split('@')[0]) : 'User';
}

export function getUserInitials(name) {
  if (!name || typeof name !== 'string') return 'LH';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

// Name fields accept letters (any script, incl. Indian vowel signs) and spaces only;
// digits and special characters are dropped as the user types or pastes. Used by Register and Edit Patient.
export const lettersOnly = (value) => String(value).replace(/[^\p{L}\p{M}\s]/gu, '').replace(/\s{2,}/g, ' ');
