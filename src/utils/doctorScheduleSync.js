import { doctorAvailabilityService, extractAvailabilityError } from '../services/doctorAvailabilityService.js';
import { superAdminAppointmentService } from '../services/superAdminAppointmentService.js';
import { convertTo24Hour, parseTimeRangeTo24H } from '../portals/superadmin/utils/doctorFormValidation.js';

export const DEFAULT_SLOT_MINUTES = 15;
export const MIN_SLOT_MINUTES = 5;
export const MAX_SLOT_MINUTES = 240;

export const FULL_DAYS_ORDER = Object.freeze([
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
]);

export const SHORT_DAYS_ORDER = Object.freeze([
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
  'Sun',
]);

const DAY_ALIASES_TO_FULL = {
  mon: 'Monday',
  monday: 'Monday',
  tue: 'Tuesday',
  tues: 'Tuesday',
  tuesday: 'Tuesday',
  wed: 'Wednesday',
  wednesday: 'Wednesday',
  thu: 'Thursday',
  thur: 'Thursday',
  thurs: 'Thursday',
  thursday: 'Thursday',
  fri: 'Friday',
  friday: 'Friday',
  sat: 'Saturday',
  saturday: 'Saturday',
  sun: 'Sunday',
  sunday: 'Sunday',
};

const JS_WEEKDAY_TO_FULL = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const TERMINAL_APPOINTMENT_STATUSES = new Set([
  'cancelled',
  'canceled',
  'completed',
  'done',
  'noshow',
  'no-show',
  'no show',
]);

export function normalizeDayToFullName(day) {
  if (!day || typeof day !== 'string') return '';
  const cleaned = day.trim().toLowerCase();
  if (DAY_ALIASES_TO_FULL[cleaned]) return DAY_ALIASES_TO_FULL[cleaned];
  const prefix = cleaned.slice(0, 3);
  return DAY_ALIASES_TO_FULL[prefix] || '';
}

export function normalizeDaysToFullList(days) {
  let raw = days;
  if (typeof raw === 'string') {
    raw = raw.split(',').map((d) => d.trim());
  }
  if (!Array.isArray(raw)) return [];
  const unique = new Set();
  raw.forEach((d) => {
    const full = normalizeDayToFullName(String(d ?? ''));
    if (full) unique.add(full);
  });
  return FULL_DAYS_ORDER.filter((d) => unique.has(d));
}

export function normalizeDaysToShortList(days) {
  return normalizeDaysToFullList(days).map((d) => d.slice(0, 3));
}

/**
 * Extracts normalized 24-hour "HH:mm" time from "HH:mm", "HH:mm:ss", "09:00 AM", or ISO timestamps.
 */
export function extractAvailabilityTimeHHMM(val) {
  if (!val) return '';
  const str = String(val).trim();
  if (!str) return '';

  if (str.includes('T')) {
    const parsed = new Date(str);
    if (!Number.isNaN(parsed.getTime())) {
      const hh = String(parsed.getUTCHours()).padStart(2, '0');
      const mm = String(parsed.getUTCMinutes()).padStart(2, '0');
      return `${hh}:${mm}`;
    }
    const isoPart = str.split('T')[1]?.slice(0, 5);
    if (isoPart && /^\d{2}:\d{2}$/.test(isoPart)) return isoPart;
  }

  const converted = convertTo24Hour(str);
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(converted) ? converted : '';
}

export function timeHHMMToMinutes(hhmm) {
  const clean = extractAvailabilityTimeHHMM(hhmm);
  if (!clean) return null;
  const [h, m] = clean.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

export function normalizeSlotMinutes(val, fallback = DEFAULT_SLOT_MINUTES) {
  if (val === undefined || val === null || String(val).trim() === '') return fallback;
  const num = Number(val);
  if (!Number.isInteger(num) || num < MIN_SLOT_MINUTES || num > MAX_SLOT_MINUTES) {
    return fallback;
  }
  return num;
}

/**
 * Generates discrete appointment slot start times ("HH:mm") matching backend slot generation
 * (every interval [t, t + slotMinutes] completely contained in [startTime, endTime]).
 */
export function generateExpectedTimeSlots({ startTime, endTime, slotMinutes = DEFAULT_SLOT_MINUTES }) {
  const startMin = timeHHMMToMinutes(startTime);
  const endMin = timeHHMMToMinutes(endTime);
  const step = normalizeSlotMinutes(slotMinutes, DEFAULT_SLOT_MINUTES);

  if (startMin === null || endMin === null || endMin <= startMin || step <= 0) {
    return [];
  }

  const slots = [];
  for (let current = startMin; current + step <= endMin; current += step) {
    const hh = String(Math.floor(current / 60)).padStart(2, '0');
    const mm = String(current % 60).padStart(2, '0');
    slots.push(`${hh}:${mm}`);
  }
  return slots;
}

function resolveScheduleTimes(schedule = {}) {
  let start = extractAvailabilityTimeHHMM(schedule.opdStartTime ?? schedule.startTime ?? schedule.StartTime);
  let end = extractAvailabilityTimeHHMM(schedule.opdEndTime ?? schedule.endTime ?? schedule.EndTime);
  if ((!start || !end) && (schedule.opdTimings || schedule.ShiftTime || schedule.shiftTime)) {
    const parsed = parseTimeRangeTo24H(schedule.opdTimings || schedule.ShiftTime || schedule.shiftTime);
    start = start || parsed.opdStartTime;
    end = end || parsed.opdEndTime;
  }
  return {
    startTime: start || '09:00',
    endTime: end || '14:00',
  };
}

/**
 * Compares previous vs next OPD schedule (days, startTime, endTime, optional slotMinutes).
 * Intentionally ignores consultationFee, personal details, qualifications, cabin, or status.
 */
export function hasDoctorScheduleChanged(previousSchedule = {}, nextSchedule = {}) {
  const prevDays = normalizeDaysToFullList(
    previousSchedule.availableDays ?? previousSchedule.selectedDays ?? previousSchedule.AvailableDays
  );
  const nextDays = normalizeDaysToFullList(
    nextSchedule.availableDays ?? nextSchedule.selectedDays ?? nextSchedule.AvailableDays
  );

  if (prevDays.length !== nextDays.length || prevDays.some((d, i) => d !== nextDays[i])) {
    return true;
  }

  const prevTimes = resolveScheduleTimes(previousSchedule);
  const nextTimes = resolveScheduleTimes(nextSchedule);
  if (prevTimes.startTime !== nextTimes.startTime || prevTimes.endTime !== nextTimes.endTime) {
    return true;
  }

  const rawPrevSlot = previousSchedule.slotMinutes ?? previousSchedule.SlotMinutes ?? previousSchedule.slotDuration;
  const rawNextSlot = nextSchedule.slotMinutes ?? nextSchedule.SlotMinutes ?? nextSchedule.slotDuration;
  const prevSlot = rawPrevSlot != null && rawPrevSlot !== '' ? normalizeSlotMinutes(rawPrevSlot, null) : null;
  const nextSlot = rawNextSlot != null && rawNextSlot !== '' ? normalizeSlotMinutes(rawNextSlot, null) : null;

  if (prevSlot !== null && nextSlot !== null && prevSlot !== nextSlot) {
    return true;
  }

  return false;
}

function groupActiveAvailabilityByDay(rows = []) {
  const byDay = new Map();
  if (!Array.isArray(rows)) return byDay;

  rows.forEach((row) => {
    if (!row || typeof row !== 'object') return;
    if (row.IsActive === false || row.isActive === false || row.IsDeleted === true || row.isDeleted === true) {
      return;
    }
    const dayFull = normalizeDayToFullName(row.DayOfWeek ?? row.dayOfWeek);
    if (!dayFull) return;
    if (!byDay.has(dayFull)) {
      byDay.set(dayFull, []);
    }
    byDay.get(dayFull).push(row);
  });
  return byDay;
}

function isRowMatchingSchedule(row, { startTime, endTime, slotMinutes }) {
  const rowStart = extractAvailabilityTimeHHMM(row.StartTime ?? row.startTime);
  const rowEnd = extractAvailabilityTimeHHMM(row.EndTime ?? row.endTime);
  const rowSlot = normalizeSlotMinutes(row.SlotMinutes ?? row.slotMinutes, DEFAULT_SLOT_MINUTES);
  return rowStart === startTime && rowEnd === endTime && rowSlot === slotMinutes;
}

async function fetchSafeExistingAvailability(doctorId, availabilityApi) {
  try {
    const rows = await availabilityApi.getDoctorAvailability(doctorId);
    return Array.isArray(rows) ? rows : [];
  } catch (err) {
    const status = err?.response?.status ?? err?.status;
    if (status === 404) return [];
    throw err;
  }
}

function parseAppointmentTimestamp(apt) {
  if (!apt || typeof apt !== 'object') return null;
  const rawDt = apt.appointmentDateTime ?? apt.AppointmentDateTime;
  if (rawDt) {
    // Strip trailing Z / timezone offset because backend stores literal hospital clinic local time
    const clean = String(rawDt).trim().replace(/(?:Z|[+-]\d{2}:?\d{2})$/, '').split('.')[0];
    const parts = clean.split(/[T\s]/);
    const datePart = parts[0] || '';
    const timePart = extractAvailabilityTimeHHMM(parts[1] || '') || '00:00';
    if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
      const parsed = new Date(`${datePart}T${timePart}:00`);
      if (!Number.isNaN(parsed.getTime())) {
        return {
          date: parsed,
          dayOfWeek: JS_WEEKDAY_TO_FULL[parsed.getDay()],
          timeHHMM: timePart,
        };
      }
    }
    const fallback = new Date(rawDt);
    if (!Number.isNaN(fallback.getTime())) {
      const hhmm = `${String(fallback.getHours()).padStart(2, '0')}:${String(fallback.getMinutes()).padStart(2, '0')}`;
      return {
        date: fallback,
        dayOfWeek: JS_WEEKDAY_TO_FULL[fallback.getDay()],
        timeHHMM: hhmm,
      };
    }
  }

  const rawDate = apt.date ?? apt.AppointmentDate ?? apt.appointmentDate;
  const rawTime = apt.time24 ?? apt.SlotTime ?? apt.slotTime ?? apt.time;
  if (rawDate && /^\d{4}-\d{2}-\d{2}/.test(String(rawDate))) {
    const datePart = String(rawDate).slice(0, 10);
    const timePart = extractAvailabilityTimeHHMM(rawTime) || '00:00';
    const parsed = new Date(`${datePart}T${timePart}:00`);
    if (!Number.isNaN(parsed.getTime())) {
      return {
        date: parsed,
        dayOfWeek: JS_WEEKDAY_TO_FULL[parsed.getDay()],
        timeHHMM: timePart,
      };
    }
  }
  return null;
}

async function fetchOpenFutureBookings(doctorId, appointmentApi, now = new Date()) {
  if (!appointmentApi?.getAppointments) return [];
  try {
    const res = await appointmentApi.getAppointments({ doctorId, page: 1, pageSize: 100 });
    const list = Array.isArray(res?.appointments) ? res.appointments : [];
    const bookings = [];
    list.forEach((apt) => {
      const status = String(apt?.status ?? apt?.Status ?? '').trim().toLowerCase();
      if (status && TERMINAL_APPOINTMENT_STATUSES.has(status)) return;
      const parsed = parseAppointmentTimestamp(apt);
      if (!parsed) return;
      if (parsed.date.getTime() >= now.getTime()) {
        bookings.push(parsed);
      }
    });
    return bookings;
  } catch {
    // Gracefully rely on backend HTTP 409 guards if appointments endpoint is inaccessible
    return [];
  }
}

/**
 * Generates initial weekly availability schedule rules after POST /doctor-auth/register.
 * First inspects GET /doctor-availability/:doctorId so any backend-created schedules are not duplicated.
 */
export async function syncDoctorAvailabilityOnRegister(
  {
    doctorId,
    availableDays,
    opdStartTime,
    opdEndTime,
    slotMinutes = DEFAULT_SLOT_MINUTES,
    consultationFee = 0,
  },
  { availabilityApi = doctorAvailabilityService } = {}
) {
  const numDoctorId = Number(doctorId);
  if (!Number.isFinite(numDoctorId) || numDoctorId <= 0) {
    return {
      skipped: true,
      reason: 'missing_doctor_id',
      createdDays: [],
      skippedDays: [],
      conflicts: [],
      errors: [],
      slotsPerDay: 0,
    };
  }

  const targetDays = normalizeDaysToFullList(availableDays);
  const { startTime, endTime } = resolveScheduleTimes({ opdStartTime, opdEndTime });
  const targetSlotMinutes = normalizeSlotMinutes(slotMinutes, DEFAULT_SLOT_MINUTES);
  const targetFee = Math.max(0, Number(consultationFee) || 0);
  const slotsPerDay = generateExpectedTimeSlots({ startTime, endTime, slotMinutes: targetSlotMinutes }).length;

  let existingRows = [];
  try {
    existingRows = await fetchSafeExistingAvailability(numDoctorId, availabilityApi);
  } catch (err) {
    const parsed = extractAvailabilityError(err, 'Failed to check existing doctor availability.');
    return {
      skipped: false,
      createdDays: [],
      skippedDays: [],
      conflicts: [],
      errors: [{ dayOfWeek: 'All', message: parsed.message }],
      slotsPerDay,
    };
  }

  const existingByDay = groupActiveAvailabilityByDay(existingRows);
  const createdDays = [];
  const skippedDays = [];
  const conflicts = [];
  const errors = [];

  for (const dayOfWeek of targetDays) {
    if (existingByDay.has(dayOfWeek)) {
      skippedDays.push(dayOfWeek);
      continue;
    }

    try {
      await availabilityApi.createDoctorAvailability({
        doctorId: numDoctorId,
        dayOfWeek,
        startTime,
        endTime,
        slotMinutes: targetSlotMinutes,
        consultationFee: targetFee,
      });
      createdDays.push(dayOfWeek);
    } catch (err) {
      const parsed = extractAvailabilityError(err, `Failed to create ${dayOfWeek} availability.`);
      if (parsed.status === 409) {
        conflicts.push({ dayOfWeek, message: parsed.message });
      } else {
        errors.push({ dayOfWeek, message: parsed.message });
      }
    }
  }

  return {
    skipped: false,
    startTime,
    endTime,
    slotMinutes: targetSlotMinutes,
    slotsPerDay,
    createdDays,
    skippedDays,
    conflicts,
    errors,
  };
}

/**
 * Updates weekly availability schedule rules after PUT /doctor-profiles/:key ONLY when OPD days,
 * start/end timings, or slot duration actually changed. Preserves existing/past bookings and avoids duplicates.
 */
export async function syncDoctorAvailabilityOnEdit(
  {
    doctorId,
    previousSchedule = {},
    nextSchedule = {},
    scheduleChanged,
    existingAvailability = null,
    consultationFee,
    now = new Date(),
  },
  {
    availabilityApi = doctorAvailabilityService,
    appointmentApi = superAdminAppointmentService,
  } = {}
) {
  const didChange =
    typeof scheduleChanged === 'boolean'
      ? scheduleChanged
      : hasDoctorScheduleChanged(previousSchedule, nextSchedule);

  if (!didChange) {
    return {
      changed: false,
      skipped: true,
      createdDays: [],
      updatedDays: [],
      deletedDays: [],
      unchangedDays: [],
      preservedBookedDays: [],
      conflicts: [],
      errors: [],
    };
  }

  const numDoctorId = Number(doctorId);
  if (!Number.isFinite(numDoctorId) || numDoctorId <= 0) {
    return {
      changed: true,
      skipped: true,
      reason: 'missing_doctor_id',
      createdDays: [],
      updatedDays: [],
      deletedDays: [],
      unchangedDays: [],
      preservedBookedDays: [],
      conflicts: [],
      errors: [],
    };
  }

  const targetDays = normalizeDaysToFullList(
    nextSchedule.availableDays ?? nextSchedule.selectedDays ?? nextSchedule.AvailableDays
  );
  const { startTime, endTime } = resolveScheduleTimes(nextSchedule);
  const fallbackSlot = normalizeSlotMinutes(
    previousSchedule.slotMinutes ?? previousSchedule.SlotMinutes,
    DEFAULT_SLOT_MINUTES
  );
  const targetSlotMinutes = normalizeSlotMinutes(
    nextSchedule.slotMinutes ?? nextSchedule.SlotMinutes ?? nextSchedule.slotDuration,
    fallbackSlot
  );
  const targetFee = Math.max(0, Number(consultationFee ?? nextSchedule.consultationFee ?? 0) || 0);

  let currentRows;
  try {
    currentRows = await fetchSafeExistingAvailability(numDoctorId, availabilityApi);
  } catch (err) {
    if (Array.isArray(existingAvailability)) {
      currentRows = existingAvailability;
    } else {
      const parsed = extractAvailabilityError(err, 'Failed to fetch current availability schedule.');
      return {
        changed: true,
        skipped: false,
        createdDays: [],
        updatedDays: [],
        deletedDays: [],
        unchangedDays: [],
        preservedBookedDays: [],
        conflicts: [],
        errors: [{ dayOfWeek: 'All', message: parsed.message }],
      };
    }
  }

  const existingByDay = groupActiveAvailabilityByDay(currentRows);
  const futureBookings = await fetchOpenFutureBookings(numDoctorId, appointmentApi, now);
  const targetStartMin = timeHHMMToMinutes(startTime);
  const targetEndMin = timeHHMMToMinutes(endTime);

  const createdDays = [];
  const updatedDays = [];
  const deletedDays = [];
  const unchangedDays = [];
  const preservedBookedDays = [];
  const conflicts = [];
  const errors = [];

  // 1. Add or update target OPD days without creating duplicates or dropping booked times
  for (const dayOfWeek of targetDays) {
    const rowsForDay = existingByDay.get(dayOfWeek) || [];

    if (rowsForDay.length === 0) {
      try {
        await availabilityApi.createDoctorAvailability({
          doctorId: numDoctorId,
          dayOfWeek,
          startTime,
          endTime,
          slotMinutes: targetSlotMinutes,
          consultationFee: targetFee,
        });
        createdDays.push(dayOfWeek);
      } catch (err) {
        const parsed = extractAvailabilityError(err, `Failed to add ${dayOfWeek} availability.`);
        if (parsed.status === 409) {
          conflicts.push({ dayOfWeek, message: parsed.message });
        } else {
          errors.push({ dayOfWeek, message: parsed.message });
        }
      }
      continue;
    }

    if (rowsForDay.some((row) => isRowMatchingSchedule(row, { startTime, endTime, slotMinutes: targetSlotMinutes }))) {
      unchangedDays.push(dayOfWeek);
      continue;
    }

    const bookingsOutsideNewWindow = futureBookings.filter((b) => {
      if (b.dayOfWeek !== dayOfWeek) return false;
      const bMin = timeHHMMToMinutes(b.timeHHMM);
      if (bMin === null || targetStartMin === null || targetEndMin === null) return false;
      return bMin < targetStartMin || bMin >= targetEndMin;
    });

    if (bookingsOutsideNewWindow.length > 0) {
      preservedBookedDays.push({
        dayOfWeek,
        message: `${dayOfWeek} has ${bookingsOutsideNewWindow.length} future booked appointment(s) outside ${startTime}–${endTime}; existing schedule preserved.`,
      });
      continue;
    }

    const primaryRow = rowsForDay[0];
    const availabilityId = primaryRow.AvailabilityId ?? primaryRow.availabilityId ?? primaryRow.id;
    const rowFee = consultationFee ?? primaryRow.ConsultationFee ?? primaryRow.consultationFee ?? targetFee;

    try {
      await availabilityApi.updateDoctorAvailability(availabilityId, {
        doctorId: numDoctorId,
        dayOfWeek,
        startTime,
        endTime,
        slotMinutes: targetSlotMinutes,
        consultationFee: Math.max(0, Number(rowFee) || 0),
      });
      updatedDays.push(dayOfWeek);
    } catch (err) {
      const parsed = extractAvailabilityError(err, `Failed to update ${dayOfWeek} availability.`);
      if (parsed.status === 409) {
        preservedBookedDays.push({ dayOfWeek, message: parsed.message });
      } else {
        errors.push({ dayOfWeek, message: parsed.message });
      }
    }
  }

  // 2. Remove dropped weekdays ONLY if no open future bookings exist on those days
  const targetDaySet = new Set(targetDays);
  for (const [dayOfWeek, rowsForDay] of existingByDay.entries()) {
    if (targetDaySet.has(dayOfWeek)) continue;

    const futureForRemovedDay = futureBookings.filter((b) => b.dayOfWeek === dayOfWeek);
    if (futureForRemovedDay.length > 0) {
      preservedBookedDays.push({
        dayOfWeek,
        message: `${dayOfWeek} kept active because ${futureForRemovedDay.length} future booked appointment(s) exist.`,
      });
      continue;
    }

    for (const row of rowsForDay) {
      const availabilityId = row.AvailabilityId ?? row.availabilityId ?? row.id;
      if (!availabilityId) continue;
      try {
        await availabilityApi.deleteDoctorAvailability(availabilityId);
        deletedDays.push(dayOfWeek);
      } catch (err) {
        const parsed = extractAvailabilityError(err, `Failed to remove ${dayOfWeek} availability.`);
        if (parsed.status === 409) {
          preservedBookedDays.push({ dayOfWeek, message: parsed.message });
        } else {
          errors.push({ dayOfWeek, message: parsed.message });
        }
      }
    }
  }

  return {
    changed: true,
    skipped: false,
    startTime,
    endTime,
    slotMinutes: targetSlotMinutes,
    slotsPerDay: generateExpectedTimeSlots({ startTime, endTime, slotMinutes: targetSlotMinutes }).length,
    createdDays,
    updatedDays,
    deletedDays,
    unchangedDays,
    preservedBookedDays,
    conflicts,
    errors,
  };
}

/**
 * Reconciles backend-returned appointment slots with the doctor's configured availability shifts
 * so updated slotMinutes (e.g. 15 -> 30) are respected even if /slots lags behind availability config,
 * while preserving breaks, unavailable windows, and existing booked slots.
 */
export function reconcileSlotsWithShifts(backendSlots = [], matchingShifts = []) {
  if (!Array.isArray(backendSlots) || backendSlots.length === 0) return [];
  if (!Array.isArray(matchingShifts) || matchingShifts.length === 0) return backendSlots;

  const shiftGrids = matchingShifts
    .map((sh) => {
      const startTime = extractAvailabilityTimeHHMM(sh.StartTime ?? sh.startTime);
      const endTime = extractAvailabilityTimeHHMM(sh.EndTime ?? sh.endTime);
      const step = normalizeSlotMinutes(
        sh.SlotMinutes ?? sh.slotMinutes ?? sh.slot_minutes ?? sh.slotDuration ?? sh.durationMinutes,
        DEFAULT_SLOT_MINUTES
      );
      const starts = generateExpectedTimeSlots({ startTime, endTime, slotMinutes: step });
      return { step, starts };
    })
    .filter((g) => g.starts.length > 0);

  if (shiftGrids.length === 0) return backendSlots;

  const allExpectedSet = new Set(shiftGrids.flatMap((g) => g.starts));
  if (backendSlots.every((s) => allExpectedSet.has(s.time))) {
    return backendSlots;
  }

  const backendByTime = new Map(backendSlots.map((s) => [s.time, s]));
  const backendWithMins = backendSlots
    .map((s) => ({ ...s, mins: timeHHMMToMinutes(s.time) }))
    .filter((s) => s.mins !== null);

  const reconciledMap = new Map();
  shiftGrids.forEach(({ step, starts }) => {
    starts.forEach((time) => {
      const exact = backendByTime.get(time);
      if (!exact) return;
      const startMin = timeHHMMToMinutes(time);
      const endMin = startMin + step;
      const hasBookedOverlap = backendWithMins.some(
        (b) => b.mins >= startMin && b.mins < endMin && !b.available
      );
      reconciledMap.set(time, {
        ...exact,
        time,
        available: Boolean(exact.available) && !hasBookedOverlap,
      });
    });
  });

  if (reconciledMap.size === 0) return backendSlots;
  return [...reconciledMap.values()].sort((a, b) => a.time.localeCompare(b.time));
}
