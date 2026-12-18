import React from 'react';
import { Clock } from 'lucide-react';

const DEFAULT_PRIMARY = '#0D9488';

export const getLocalDateStr = (offsetDays = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

export const normalizeRawSlotTime = (slotStr) => {
  if (!slotStr) return '';
  const clean = String(slotStr).trim();
  const match = clean.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (match) {
    return `${match[1].padStart(2, '0')}:${match[2]}`;
  }
  return clean;
};

export const formatSlotTo24h = (dateStr, slotStr) => {
  if (!dateStr || !slotStr) return '';
  const clean = String(slotStr).trim();
  const timeMatch = clean.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (timeMatch) {
    const h = timeMatch[1].padStart(2, '0');
    const m = timeMatch[2];
    return `${dateStr}T${h}:${m}`;
  }
  const match = clean.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (match) {
    let h = parseInt(match[1], 10);
    const m = match[2];
    const period = match[3].toUpperCase();
    if (period === 'PM' && h < 12) h += 12;
    if (period === 'AM' && h === 12) h = 0;
    const h24 = String(h).padStart(2, '0');
    return `${dateStr}T${h24}:${m}`;
  }
  return `${dateStr}T${clean}`;
};

export const formatSlotTo12h = (slotStr) => {
  if (!slotStr) return '';
  const clean = String(slotStr).trim();
  const match12 = clean.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (match12) return clean;
  const [hStr, mStr] = clean.split(':');
  const hNum = parseInt(hStr, 10);
  if (isNaN(hNum)) return clean;
  let period = 'AM';
  let h12 = hNum;
  if (hNum >= 12) {
    period = 'PM';
    if (hNum > 12) h12 = hNum - 12;
  } else if (hNum === 0) {
    h12 = 12;
  }
  return `${String(h12).padStart(2, '0')}:${(mStr || '00').slice(0, 2)} ${period}`;
};

const toMinutes = (hhmm) => {
  const normalized = normalizeRawSlotTime(hhmm);
  if (!normalized) return null;
  const [h, m] = normalized.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
};

const isMinuteWithinRange = (minute, startMin, endMin, inclusiveEnd = false) => {
  if (minute === null || startMin === null || endMin === null) return false;
  return inclusiveEnd ? (minute >= startMin && minute <= endMin) : (minute >= startMin && minute < endMin);
};

/**
 * Normalizes raw slots from GET /api/v1/doctor-availability/{doctorId}/slots?date=YYYY-MM-DD.
 * Keeps both Available and Booked/Blocked slots so non-available slots are shown as disabled;
 * filters out slots that have already passed for today's date, slots outside configured clinic hours,
 * and slots falling within configured break or blocked periods.
 */
export const processDoctorSlots = (slots, selectedDate, scheduleOptions = {}) => {
  const todayStr = getLocalDateStr(0);
  const isToday = selectedDate === todayStr;
  const now = new Date();
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();

  const startMin = toMinutes(scheduleOptions.startTime);
  const endMin = toMinutes(scheduleOptions.endTime);
  const slotMinutes = Number(scheduleOptions.slotMinutes) > 0 ? Number(scheduleOptions.slotMinutes) : 15;
  const breakStartMin = toMinutes(scheduleOptions.breakStartTime);
  const breakEndMin = toMinutes(scheduleOptions.breakEndTime);
  const blockedPeriods = Array.isArray(scheduleOptions.blockedPeriods) ? scheduleOptions.blockedPeriods : [];

  const byTime = new Map();

  (slots || []).forEach((s) => {
    const slotTimeRaw = s.SlotTime || s.slotTime || s.time || '';
    const rawTime = normalizeRawSlotTime(slotTimeRaw);
    if (!rawTime) return;

    const display12h = formatSlotTo12h(rawTime);
    const statusRaw = s.SlotStatus || s.slotStatus;
    let status = statusRaw
      ? String(statusRaw).trim()
      : (s.available !== undefined ? (s.available ? 'Available' : 'Booked') : 'Available');

    if (s.isBlocked || s.blocked) status = 'Blocked';
    if (s.isBreak || s.break) status = 'Break';

    const slotMin = toMinutes(rawTime);

    // Exclude slots outside configured clinic hours when schedule bounds are provided
    if (slotMin !== null && startMin !== null && endMin !== null && endMin > startMin) {
      if (slotMin < startMin || slotMin + slotMinutes > endMin) {
        return;
      }
    }

    // Exclude slots overlapping configured doctor break or blocked periods
    if (slotMin !== null && breakStartMin !== null && breakEndMin !== null && breakEndMin > breakStartMin) {
      if (isMinuteWithinRange(slotMin, breakStartMin, breakEndMin)) {
        return;
      }
    }
    if (slotMin !== null && blockedPeriods.length > 0) {
      for (const period of blockedPeriods) {
        const pStart = toMinutes(period?.startTime || period?.StartTime || period?.from);
        const pEnd = toMinutes(period?.endTime || period?.EndTime || period?.to);
        if (pStart !== null && pEnd !== null && pEnd > pStart && isMinuteWithinRange(slotMin, pStart, pEnd)) {
          return;
        }
      }
    }

    let isPast = false;
    if (isToday) {
      const [h, m] = rawTime.split(':').map(Number);
      if (!isNaN(h) && !isNaN(m) && (h < currentHour || (h === currentHour && m <= currentMinute))) {
        isPast = true;
      }
    }
    if (isPast) return;

    const isBooked = status.toLowerCase() !== 'available';
    const slotId = s.SlotId || s.slotId || s.id || null;
    const item = {
      slotId,
      rawTime,
      display12h,
      isBooked,
      isPast,
      status,
    };

    const existing = byTime.get(rawTime);
    if (!existing || (!existing.isBooked && item.isBooked)) {
      byTime.set(rawTime, item);
    }
  });

  return Array.from(byTime.values());
};

export const DoctorSlotGrid = ({
  slots = [],
  selectedSlot = '',
  onSelectSlot,
  maxHeightClass = 'max-h-60',
  primaryColor = DEFAULT_PRIMARY,
}) => {
  return (
    <div className={`grid grid-cols-2 sm:grid-cols-3 gap-2 ${maxHeightClass} overflow-y-auto pr-1 scrollbar-thin`}>
      {slots.map((slot) => {
        const isSelected =
          !slot.isBooked && (selectedSlot === slot.rawTime || selectedSlot === slot.display12h);

        if (slot.isBooked) {
          const badgeLabel = /block|leave|unavailable/i.test(slot.status)
            ? 'Blocked'
            : /break/i.test(slot.status)
              ? 'Break'
              : 'Booked';
          return (
            <button
              key={slot.rawTime}
              type="button"
              disabled
              aria-disabled="true"
              className="w-full py-2 px-2.5 rounded-xl text-[10.5px] font-mono border border-slate-200 bg-slate-100 text-slate-400 select-none cursor-not-allowed flex items-center justify-between opacity-60"
              title={`This slot is ${badgeLabel.toLowerCase()}`}
            >
              <span className="truncate line-through">{slot.display12h}</span>
              <span className="text-[8.5px] font-bold uppercase text-rose-500 ml-1 shrink-0">{badgeLabel}</span>
            </button>
          );
        }

        return (
          <button
            key={slot.rawTime}
            type="button"
            onClick={() => onSelectSlot?.(slot.rawTime)}
            className="w-full py-2 px-2.5 rounded-xl text-[10.5px] font-mono font-bold border transition-all cursor-pointer flex items-center justify-center gap-1.5 active:scale-[0.98]"
            style={
              isSelected
                ? { background: primaryColor, color: 'white', borderColor: primaryColor }
                : { background: 'white', color: '#334155', borderColor: '#e2e8f0' }
            }
          >
            <Clock className="w-3 h-3 shrink-0" />
            <span className="truncate">{slot.display12h}</span>
          </button>
        );
      })}
    </div>
  );
};

export default DoctorSlotGrid;
