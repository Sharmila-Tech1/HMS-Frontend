import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import adminService from '../services/adminService';
import { getUserDisplayName } from '../../../utils/format.jsx';

// ponytail: the backend has no notifications API, so the bell is built from the newest rows of the real lists
// (appointments by createdAt / updatedAt, patients and doctors newest first) and polled every minute.
// Ceiling: only the 100 appointments with the latest dates are scanned; add a notifications endpoint when that falls short.
const POLL_MS = 60000;
const MAX_STORED_READ_KEYS = 200;
const STATUS_EVENTS = ['Cancelled', 'Rescheduled', 'In Consultation', 'Completed', 'NoShow'];

export const parseNotificationTimeMs = (at) => {
  if (!at) return 0;
  if (at instanceof Date) {
    const t = at.getTime();
    return Number.isNaN(t) ? 0 : t;
  }
  const ms = Date.parse(String(at).trim());
  return Number.isNaN(ms) ? 0 : ms;
};

// The API sends hospital-local times with a trailing Z, so they are shown as received (UTC = no shift).
export const formatNotificationTime = (at) => {
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

export const buildEvents = (appointments = [], patients = [], doctors = []) => {
  const eventMap = new Map();
  const put = (ev) => {
    const prev = eventMap.get(ev.key);
    if (!prev || parseNotificationTimeMs(ev.at) > parseNotificationTimeMs(prev.at)) {
      eventMap.set(ev.key, ev);
    }
  };

  appointments.forEach((a) => {
    const createdAt = a.CreatedAt ?? a.createdAt;
    const updatedAt = a.UpdatedAt ?? a.updatedAt;
    const when = formatNotificationTime(a.appointmentDateTime);
    const who = `${a.patientName} with ${a.doctorName}`;
    if (createdAt) {
      put({
        key: `apt-new-${a.id}`,
        kind: 'appointment',
        id: a.id,
        at: createdAt,
        title: 'New appointment booked',
        text: `${who} · ${when}`,
      });
    }
    if (updatedAt && updatedAt !== createdAt && STATUS_EVENTS.includes(a.status)) {
      put({
        key: `apt-${a.status}-${a.id}`,
        kind: 'appointment',
        id: a.id,
        at: updatedAt,
        status: a.status,
        title: `Appointment ${a.status}`,
        text: `${who} · ${when}`,
      });
    }
  });

  patients.forEach((p) => {
    if (p.createdAt) {
      put({
        key: `pat-${p.id}`,
        kind: 'patient',
        record: p,
        at: p.createdAt,
        title: 'New patient registered',
        text: `${p.FullName || p.name} · ${p.mrn}`,
      });
    }
  });

  doctors.forEach((d) => {
    if (d.createdAt) {
      put({
        key: `doc-${d.id}`,
        kind: 'doctor',
        record: d,
        at: d.createdAt,
        title: 'New doctor registered',
        text: `${d.DoctorName || d.name} · ${d.specialty}`,
      });
    }
  });

  return [...eventMap.values()]
    .sort((x, y) => parseNotificationTimeMs(y.at) - parseNotificationTimeMs(x.at))
    .slice(0, 30);
};

const readStoredState = (storageKey) => {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return { readAtMs: 0, readKeys: [] };
    if (raw.startsWith('{')) {
      const parsed = JSON.parse(raw);
      return {
        readAtMs: Number(parsed.readAtMs) || 0,
        readKeys: Array.isArray(parsed.readKeys) ? parsed.readKeys : [],
      };
    }
    // Backwards-compatible migration from legacy raw ISO timestamp string
    return { readAtMs: parseNotificationTimeMs(raw), readKeys: [] };
  } catch {
    return { readAtMs: 0, readKeys: [] };
  }
};

const writeStoredState = (storageKey, state) => {
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify({
        readAtMs: state.readAtMs || 0,
        readKeys: (state.readKeys || []).slice(-MAX_STORED_READ_KEYS),
      })
    );
  } catch {
    /* private mode: read state lasts this session only */
  }
};

/**
 * Real-data notifications for the Admin bell.
 * reloadKey: reload when it changes (e.g. appointmentsVersion after a booking).
 * onNew(event): called for the newest event that arrived since the last poll (not on the first load).
 */
export const useAdminNotifications = ({ user, reloadKey, onNew }) => {
  const storageKey = `adminNotificationsReadState:${user?.id ?? user?.username ?? getUserDisplayName(user)}`;
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [readState, setReadState] = useState(() => readStoredState(storageKey));

  const newestMsRef = useRef(null); // newest event epoch ms from previous load; null = first load
  const loadSeqRef = useRef(0);
  const onNewRef = useRef(onNew);
  onNewRef.current = onNew;

  // Keep read state synced if user identity resolves after mount
  useEffect(() => {
    setReadState(readStoredState(storageKey));
  }, [storageKey]);

  const load = useCallback(async () => {
    const seq = ++loadSeqRef.current;
    setLoading(true);
    // each list fails on its own, so one broken endpoint doesn't empty the bell
    const [apts, pats, docs] = await Promise.all([
      adminService.getAppointmentsPage({ page: 1, pageSize: 100, forceRefresh: true }).then((r) => r.items).catch(() => null),
      adminService.getPatientsPage({ page: 1, pageSize: 10, forceRefresh: true }).then((r) => r.items).catch(() => null),
      adminService.getDoctorsPage({ page: 1, pageSize: 10, forceRefresh: true }).then((r) => r.items).catch(() => null),
    ]);
    if (seq !== loadSeqRef.current) return;
    setLoading(false);
    if (!apts && !pats && !docs) {
      setError('Could not load notifications.');
      return;
    }
    setError('');
    const events = buildEvents(apts || [], pats || [], docs || []);
    const newestMs = events[0] ? parseNotificationTimeMs(events[0].at) : 0;
    if (newestMsRef.current !== null && newestMs > newestMsRef.current) {
      onNewRef.current?.(events[0]);
    }
    newestMsRef.current = newestMs;
    setItems(events);
  }, []);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  useEffect(() => {
    const timer = setInterval(() => document.visibilityState === 'visible' && load(), POLL_MS);
    return () => clearInterval(timer);
  }, [load]);

  const readKeysSet = useMemo(() => new Set(readState.readKeys || []), [readState.readKeys]);

  const isRead = useCallback(
    (event) => {
      if (!event) return true;
      if (readKeysSet.has(event.key)) return true;
      const evMs = parseNotificationTimeMs(event.at);
      return readState.readAtMs > 0 && evMs > 0 && evMs <= readState.readAtMs;
    },
    [readKeysSet, readState.readAtMs]
  );

  const markAllRead = useCallback(() => {
    if (items.length === 0) return;
    setReadState((prev) => {
      const mergedKeys = Array.from(new Set([...(prev.readKeys || []), ...items.map((e) => e.key)])).slice(
        -MAX_STORED_READ_KEYS
      );
      const maxEventMs = items.reduce((max, e) => Math.max(max, parseNotificationTimeMs(e.at)), prev.readAtMs || 0);
      const next = { readAtMs: maxEventMs, readKeys: mergedKeys };
      writeStoredState(storageKey, next);
      return next;
    });
  }, [items, storageKey]);

  const markOneRead = useCallback(
    (key) => {
      if (!key) return;
      setReadState((prev) => {
        if ((prev.readKeys || []).includes(key)) return prev;
        const next = {
          ...prev,
          readKeys: [...(prev.readKeys || []), key].slice(-MAX_STORED_READ_KEYS),
        };
        writeStoredState(storageKey, next);
        return next;
      });
    },
    [storageKey]
  );

  const unreadCount = useMemo(() => items.filter((e) => !isRead(e)).length, [items, isRead]);

  return {
    items,
    loading,
    error,
    readAt: readState.readAtMs,
    unreadCount,
    isRead,
    reload: load,
    markAllRead,
    markOneRead,
  };
};
