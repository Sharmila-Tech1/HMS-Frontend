const MONTHS = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

/**
 * Parses an appointment date/time string or Date into epoch milliseconds.
 * Supports ISO 8601 strings, "YYYY-MM-DD HH:mm", "DD/MM/YYYY hh:mm AM/PM",
 * and "DD Mon YYYY - hh:mm AM/PM" formats without relying on alphabetical comparison.
 */
export const parseAppointmentTimestamp = (value) => {
  if (value instanceof Date) {
    const t = value.getTime();
    return Number.isNaN(t) ? null : t;
  }
  if (value === undefined || value === null) return null;
  const str = String(value).trim();
  if (!str) return null;

  // 1. DD/MM/YYYY [hh:mm[:ss] [AM|PM]]
  const dmyMatch = str.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[\sT,-]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?$/i
  );
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]) - 1;
    const year = Number(dmyMatch[3]);
    let hour = dmyMatch[4] ? Number(dmyMatch[4]) : 0;
    const min = dmyMatch[5] ? Number(dmyMatch[5]) : 0;
    const sec = dmyMatch[6] ? Number(dmyMatch[6]) : 0;
    const ampm = dmyMatch[7]?.toUpperCase();
    if (ampm === 'PM' && hour < 12) hour += 12;
    if (ampm === 'AM' && hour === 12) hour = 0;
    const d = new Date(year, month, day, hour, min, sec, 0);
    return Number.isNaN(d.getTime()) ? null : d.getTime();
  }

  // 2. "17 Dec 2026 - 09:00 AM" or "17 Dec 2026, 14:30"
  const namedMatch = str.match(
    /^(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})(?:[\s,-]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?$/i
  );
  if (namedMatch) {
    const day = Number(namedMatch[1]);
    const month = MONTHS[namedMatch[2].slice(0, 3).toLowerCase()];
    const year = Number(namedMatch[3]);
    if (month !== undefined) {
      let hour = namedMatch[4] ? Number(namedMatch[4]) : 0;
      const min = namedMatch[5] ? Number(namedMatch[5]) : 0;
      const sec = namedMatch[6] ? Number(namedMatch[6]) : 0;
      const ampm = namedMatch[7]?.toUpperCase();
      if (ampm === 'PM' && hour < 12) hour += 12;
      if (ampm === 'AM' && hour === 12) hour = 0;
      const d = new Date(year, month, day, hour, min, sec, 0);
      return Number.isNaN(d.getTime()) ? null : d.getTime();
    }
  }

  // 3. "YYYY-MM-DD HH:mm[:ss] [AM|PM]"
  const ymdTimeMatch = str.match(
    /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[\sT]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?$/i
  );
  if (ymdTimeMatch && !str.includes('Z') && !/[+-]\d{2}:?\d{2}$/.test(str)) {
    const year = Number(ymdTimeMatch[1]);
    const month = Number(ymdTimeMatch[2]) - 1;
    const day = Number(ymdTimeMatch[3]);
    let hour = ymdTimeMatch[4] ? Number(ymdTimeMatch[4]) : 0;
    const min = ymdTimeMatch[5] ? Number(ymdTimeMatch[5]) : 0;
    const sec = ymdTimeMatch[6] ? Number(ymdTimeMatch[6]) : 0;
    const ampm = ymdTimeMatch[7]?.toUpperCase();
    if (ampm === 'PM' && hour < 12) hour += 12;
    if (ampm === 'AM' && hour === 12) hour = 0;
    const d = new Date(year, month, day, hour, min, sec, 0);
    return Number.isNaN(d.getTime()) ? null : d.getTime();
  }

  // 4. Standard ISO 8601 (with Z or timezone offset)
  const parsed = Date.parse(str);
  return Number.isNaN(parsed) ? null : parsed;
};

const numericIdOf = (apt) => {
  const raw = apt?.appointmentId ?? apt?.AppointmentId ?? apt?.id;
  const num = Number(raw);
  return Number.isFinite(num) ? num : 0;
};

const createdAtMsOf = (apt) =>
  parseAppointmentTimestamp(apt?.CreatedAt ?? apt?.createdAt ?? apt?.created_at ?? apt?.UpdatedAt ?? apt?.updatedAt);

/**
 * Deduplicates appointments by appointmentId/id, keeping the first occurrence.
 */
export const dedupeAppointments = (list = []) => {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const result = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const key = String(item.appointmentId ?? item.AppointmentId ?? item.id ?? '');
    if (key) {
      if (seen.has(key)) continue;
      seen.add(key);
    }
    result.push(item);
  }
  return result;
};

/**
 * Sorts appointments in ascending chronological order (earliest appointmentDateTime first),
 * with a deterministic tie-breaker on creation timestamp and appointment ID.
 */
export const sortAppointmentsChronologicalAsc = (list = []) => {
  if (!Array.isArray(list)) return [];
  return [...list].sort((a, b) => {
    const tA = parseAppointmentTimestamp(a?.appointmentDateTime ?? a?.AppointmentDateTime);
    const tB = parseAppointmentTimestamp(b?.appointmentDateTime ?? b?.AppointmentDateTime);

    if (tA !== null && tB !== null && tA !== tB) return tA - tB;
    if (tA !== null && tB === null) return -1;
    if (tA === null && tB !== null) return 1;

    const cA = createdAtMsOf(a);
    const cB = createdAtMsOf(b);
    if (cA !== null && cB !== null && cA !== cB) return cA - cB;

    return numericIdOf(a) - numericIdOf(b);
  });
};

/**
 * Sorts appointments with the most recently booked record first (descending createdAt,
 * falling back to descending appointmentId, then ascending appointmentDateTime).
 */
export const sortAppointmentsNewestBookedFirst = (list = []) => {
  if (!Array.isArray(list)) return [];
  return [...list].sort((a, b) => {
    const cA = createdAtMsOf(a);
    const cB = createdAtMsOf(b);
    if (cA !== null && cB !== null && cA !== cB) return cB - cA;
    if (cA !== null && cB === null) return -1;
    if (cA === null && cB !== null) return 1;

    const idA = numericIdOf(a);
    const idB = numericIdOf(b);
    if (idA !== idB) return idB - idA;

    const tA = parseAppointmentTimestamp(a?.appointmentDateTime ?? a?.AppointmentDateTime);
    const tB = parseAppointmentTimestamp(b?.appointmentDateTime ?? b?.AppointmentDateTime);
    if (tA !== null && tB !== null && tA !== tB) return tA - tB;

    return 0;
  });
};
