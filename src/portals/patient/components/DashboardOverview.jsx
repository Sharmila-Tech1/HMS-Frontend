/**
 * DashboardOverview.jsx — Light Aesthetic Dashboard (matching Landing Page)
 * Hero greeting · Next appointment card · Quick actions · Interactive anatomy
 * Health vitals rings · Activity stream · Symptom body map widget
 */
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion } from 'framer-motion';
import { usePatient } from '../context/PatientContext';
import {
  Calendar, Clock, Video, MapPin, ArrowRight, FileText,
  CreditCard, Activity, Heart, Sparkles, Stethoscope,
  TrendingUp, Zap, ChevronLeft, ChevronRight,
  AlertCircle, Phone, ShieldPlus, Star,
} from 'lucide-react';

import InteractiveAnatomy from './InteractiveAnatomy';
import HealthVitalsModal from './HealthVitalsModal';

// ── Design tokens (matching landing page) ────────────────────────────────────
const TEAL = '#0D9488';
const TEAL_DARK = '#0F766E';
const CYAN = '#0891B2';
const ROSE = '#E11D48';
const AMBER = '#D97706';
const GREEN = '#059669';
const ff = "'Plus Jakarta Sans', system-ui, sans-serif";
const ffMono = "'Space Grotesk', monospace";

// Toggle to temporarily mark the Hospital Services Banner inactive
const IS_HOSPITAL_SERVICES_BANNER_ACTIVE = false;

// ── Animated counter ───────────────────────────────────────────────────────────
const AnimCounter = ({ target, suffix = '', duration = 1200 }) => {
  const [val, setVal] = useState(0);
  const prevNumRef = useRef(0);
  useEffect(() => {
    const num = parseFloat(String(target).replace(/[^0-9.]/g, '')) || 0;
    const from = prevNumRef.current;
    const start = Date.now();
    let rafId;
    const tick = () => {
      const elapsed = Date.now() - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(from + (num - from) * eased);
      setVal(next);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevNumRef.current = num;
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, duration]);
  return <span style={{ animation: 'counterUp 0.4s ease-out' }}>{val}{suffix}</span>;
};

const HealthRing = ({ value, max, color, label, icon: Icon, doctorName, doctorSpec, onBook }) => {
  const [flipped, setFlipped] = useState(false);
  const [hovered, setHovered] = useState(false);
  const r = 22;
  const circ = 2 * Math.PI * r;
  const numericValue = Number.isFinite(parseFloat(value)) ? Math.max(0, parseFloat(value)) : 0;
  const safeRatio = max > 0 ? Math.min(numericValue / max, 1) : 0;
  const filled = safeRatio * circ;
  const pct = Math.round(safeRatio * 100);

  return (
    <div
      onClick={() => { setFlipped(f => !f); }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        perspective: 600,
        width: 88, height: 90,
        cursor: 'pointer',
        flexShrink: 0,
      }}
    >
      <motion.div
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        style={{
          width: '100%', height: '100%',
          transformStyle: 'preserve-3d',
          position: 'relative',
        }}
      >
        {/* ── FRONT ── */}
        <motion.div
          animate={{
            y: hovered && !flipped ? -4 : 0,
            boxShadow: hovered && !flipped
              ? `0 8px 24px ${color}40`
              : `0 2px 8px ${color}18`,
          }}
          transition={{ type: 'spring', stiffness: 300, damping: 22 }}
          style={{
            position: 'absolute', inset: 0,
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            background: `linear-gradient(145deg, #fff 60%, ${color}08)`,
            border: `1.5px solid ${color}28`,
            borderRadius: 12,
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center', gap: 2,
            padding: '4px',
          }}
        >
          {/* Glow ring */}
          <div style={{ position: 'relative', width: 40, height: 40 }}>
            {/* Ambient glow */}
            <motion.div
              animate={{ opacity: [0.3, 0.7, 0.3], scale: [1, 1.08, 1] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
              style={{
                position: 'absolute', inset: -2,
                borderRadius: '50%',
                background: `radial-gradient(circle, ${color}30 0%, transparent 70%)`,
                pointerEvents: 'none',
              }}
            />
            <svg width={40} height={40} viewBox="0 0 40 40" style={{ transform: 'rotate(-90deg)' }}>
              <circle cx={20} cy={20} r={14} fill="none" stroke={`${color}18`} strokeWidth={3.5} />
              <motion.circle
                cx={20} cy={20} r={14}
                fill="none" stroke={`url(#ring-grad-${label.replace(/\s/g, '-')})`} strokeWidth={3.5}
                strokeLinecap="round"
                initial={{ strokeDasharray: `0 ${circ}` }}
                animate={{ strokeDasharray: `${filled} ${circ - filled}` }}
                transition={{ duration: 1.4, ease: [0.4, 0, 0.2, 1], delay: 0.2 }}
              />
              <defs>
                <linearGradient id={`ring-grad-${label.replace(/\s/g, '-')}`} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor={color} />
                  <stop offset="100%" stopColor={`${color}99`} />
                </linearGradient>
              </defs>
            </svg>
            <div style={{
              position: 'absolute', inset: 0,
              display: 'flex', flexDirection: 'column',
              alignItems: 'center', justifyContent: 'center', gap: 1,
            }}>
              <motion.div
                animate={{ scale: hovered && !flipped ? [1, 1.2, 1] : 1 }}
                transition={{ duration: 0.5 }}
              >
                <Icon size={9} color={color} />
              </motion.div>
              <span style={{ fontSize: 8, fontWeight: 800, color: '#0F172A', fontFamily: ffMono, lineHeight: 1 }}>
                {value}
              </span>
            </div>
          </div>

          {/* Label */}
          <span style={{ fontSize: 7, color: '#64748B', fontFamily: ffMono, textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 700, textAlign: 'center', lineHeight: 1.1 }}>
            {label}
          </span>

          {/* % bar */}
          <div style={{ width: '80%', height: 2, borderRadius: 2, background: '#F1F5F9', overflow: 'hidden' }}>
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 1.2, ease: 'easeOut', delay: 0.4 }}
              style={{ height: '100%', borderRadius: 2, background: color }}
            />
          </div>

          {/* Tap hint */}
          <span style={{ fontSize: 6.5, color: `${color}99`, fontFamily: ffMono, fontWeight: 600 }}>Tap to book</span>
        </motion.div>

        {/* ── BACK ── */}
        <div style={{
          position: 'absolute', inset: 0,
          backfaceVisibility: 'hidden',
          WebkitBackfaceVisibility: 'hidden',
          transform: 'rotateY(180deg)',
          background: `linear-gradient(145deg, ${color}18, ${color}08)`,
          border: `1.5px solid ${color}50`,
          borderRadius: 12,
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', gap: 3,
          padding: '6px',
        }}>
          <div style={{
            width: 22, height: 22, borderRadius: '50%',
            background: `${color}20`, border: `2px solid ${color}50`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Icon size={10} color={color} />
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 7, fontWeight: 800, color: '#0F172A', fontFamily: ffMono, lineHeight: 1.3 }}>{doctorName}</div>
            <div style={{ fontSize: 6.5, color: color, fontFamily: ffMono, fontWeight: 700, marginTop: 1 }}>{doctorSpec}</div>
          </div>
          <motion.button
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.94 }}
            onClick={(e) => { e.stopPropagation(); onBook(); }}
            style={{
              background: color, border: 'none', borderRadius: 6,
              padding: '3px 7px', color: '#fff',
              fontSize: 7, fontFamily: ffMono, fontWeight: 700,
              cursor: 'pointer', letterSpacing: '0.05em',
              boxShadow: `0 2px 6px ${color}50`,
            }}
          >
            Book Now →
          </motion.button>
        </div>
      </motion.div>
    </div>
  );
};

// ── Appointment countdown ──────────────────────────────────────────────────────
const parseTargetAppointmentTime = (dateStr, timeStr, isoDateTime) => {
  if (isoDateTime) {
    const clean = String(isoDateTime).replace('Z', '').split('.')[0];
    const [dPart, tPart] = clean.split('T');
    if (dPart) {
      const [y, m, d] = dPart.split('-').map(Number);
      let hour = 0;
      let min = 0;
      if (tPart) {
        const [h, mi] = tPart.split(':').map(Number);
        hour = isNaN(h) ? 0 : h;
        min = isNaN(mi) ? 0 : mi;
      }
      return new Date(y, m - 1, d, hour, min, 0);
    }
  }

  if (dateStr) {
    const cleanDate = String(dateStr).trim().split('T')[0];
    const [y, m, d] = cleanDate.split('-').map(Number);
    let hour = 0;
    let min = 0;
    if (timeStr) {
      const match = String(timeStr).match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
      if (match) {
        hour = parseInt(match[1], 10);
        min = parseInt(match[2], 10);
        const ampm = match[3]?.toUpperCase();
        if (ampm === 'PM' && hour < 12) hour += 12;
        if (ampm === 'AM' && hour === 12) hour = 0;
      }
    }
    return new Date(y, m - 1, d, hour, min, 0);
  }

  return null;
};

const Countdown = ({ dateStr, timeStr, appointmentDateTime, isToday }) => {
  const [diff, setDiff] = useState(null);

  useEffect(() => {
    const calc = () => {
      const target = parseTargetAppointmentTime(dateStr, timeStr, appointmentDateTime);
      if (!target) {
        setDiff(null);
        return;
      }
      const now = new Date();
      const ms = target.getTime() - now.getTime();

      if (ms > 0) {
        const d = Math.floor(ms / 86400000);
        const h = Math.floor((ms % 86400000) / 3600000);
        const m = Math.floor((ms % 3600000) / 60000);
        setDiff({ d, h, m, isDue: false });
      } else if (isToday) {
        setDiff({ d: 0, h: 0, m: 0, isDue: true });
      } else {
        setDiff(null);
      }
    };
    calc();
    const id = setInterval(calc, 30000);
    return () => clearInterval(id);
  }, [dateStr, timeStr, appointmentDateTime, isToday]);

  if (!diff) {
    if (isToday) {
      return (
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 5,
          padding: '3px 8px', borderRadius: 6,
          background: '#ECFDF5', border: '1px solid #A7F3D0',
          color: '#047857', fontSize: 10, fontFamily: ffMono, fontWeight: 700,
          textTransform: 'uppercase', letterSpacing: '0.05em'
        }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10B981', display: 'inline-block' }} />
          Today
        </div>
      );
    }
    return null;
  }

  if (diff.isDue) {
    return (
      <div style={{
        display: 'inline-flex', alignItems: 'center', gap: 5,
        padding: '3px 8px', borderRadius: 6,
        background: '#ECFDF5', border: '1px solid #A7F3D0',
        color: '#047857', fontSize: 10, fontFamily: ffMono, fontWeight: 700,
        textTransform: 'uppercase', letterSpacing: '0.05em'
      }}>
        <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10B981', display: 'inline-block' }} />
        Happening Today
      </div>
    );
  }

  const seg = (v, l) => (
    <div style={{ textAlign: 'center' }}>
      <div style={{ fontSize: 17, fontWeight: 800, color: '#0F172A', fontFamily: ffMono, lineHeight: 1 }}>{String(v).padStart(2, '0')}</div>
      <div style={{ fontSize: 8.5, color: '#64748B', fontFamily: ffMono, textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600 }}>{l}</div>
    </div>
  );
  const sep = <div style={{ fontSize: 14, color: '#94A3B8', fontFamily: ffMono, marginBottom: 8 }}>:</div>;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
      {seg(diff.d, 'Days')}{sep}{seg(diff.h, 'Hrs')}{sep}{seg(diff.m, 'Min')}
    </div>
  );
};

// ── Stagger variants ───────────────────────────────────────────────────────────
const staggerContainer = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.1, delayChildren: 0.05 } },
};
const fadeUp = {
  hidden: { opacity: 0, y: 28, rotateX: 12, scale: 0.96 },
  visible: {
    opacity: 1, y: 0, rotateX: 0, scale: 1,
    transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
  },
};

// ── 3D Tilt Card ──────────────────────────────────────────────────────────────
const GCard = ({ children, glow, style = {}, className, ...rest }) => {
  const ref = useRef(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [hovered, setHovered] = useState(false);

  const onMove = useCallback((e) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: py * -10, y: px * 10 });
  }, []);

  const onEnter = () => setHovered(true);
  const onLeave = () => { setHovered(false); setTilt({ x: 0, y: 0 }); };

  return (
    <motion.div
      ref={ref}
      onMouseMove={onMove}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      animate={{
        rotateX: tilt.x,
        rotateY: tilt.y,
        y: hovered ? -4 : 0,
        boxShadow: hovered
          ? (glow ? `0 20px 40px ${glow}` : '0 16px 40px rgba(15,23,42,0.10)')
          : '0 1px 3px rgba(15,23,42,0.04), 0 2px 10px rgba(15,23,42,0.02)',
      }}
      transition={{ type: 'spring', stiffness: 260, damping: 22 }}
      style={{
        background: '#FFFFFF',
        border: '1px solid #E2E8F0',
        borderRadius: 18,
        maxWidth: '100%',
        width: '100%',
        boxSizing: 'border-box',
        overflow: 'hidden',
        transformStyle: 'preserve-3d',
        perspective: 800,
        willChange: 'transform',
        ...style,
      }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
};

// ── Quick action button (3D depth) ────────────────────────────────────────────
const QuickAction = ({ icon: Icon, label, sublabel, color, onClick }) => {
  const [hov, setHov] = useState(false);
  return (
    <motion.button
      onHoverStart={() => setHov(true)}
      onHoverEnd={() => setHov(false)}
      whileHover={{ y: -6, rotateX: 4, rotateY: -2, scale: 1.02, boxShadow: `0 12px 28px ${color}28` }}
      whileTap={{ scale: 0.96, rotateX: 0, rotateY: 0 }}
      transition={{ type: 'spring', stiffness: 340, damping: 22 }}
      onClick={onClick}
      style={{
        background: hov ? `${color}07` : '#FFFFFF',
        border: `1px solid ${hov ? color + '40' : '#E2E8F0'}`,
        borderRadius: 14, padding: '14px 14px',
        cursor: 'pointer', textAlign: 'left',
        display: 'flex', flexDirection: 'column', gap: 8,
        fontFamily: ff,
        transformStyle: 'preserve-3d',
        perspective: 600,
        willChange: 'transform',
        transition: 'background 0.2s ease, border-color 0.2s ease',
      }}
    >
      <motion.div
        animate={{ rotateY: hov ? 360 : 0 }}
        transition={{ duration: 0.6, ease: 'easeInOut' }}
        style={{ width: 38, height: 38, borderRadius: 10, background: `${color}14`, border: `1px solid ${color}30`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      >
        <Icon size={18} color={color} />
      </motion.div>
      <div>
        <div style={{ fontSize: 12.5, fontWeight: 700, color: '#0F172A', lineHeight: 1.25 }}>{label}</div>
        {sublabel && <div style={{ fontSize: 10.5, color: '#64748B', marginTop: 2, fontFamily: ffMono, fontWeight: 500 }}>{sublabel}</div>}
      </div>
    </motion.button>
  );
};

// ── DashboardOverview ──────────────────────────────────────────────────────────
const DashboardOverview = () => {
  const {
    patient = {},
    appointments = [],
    reports = [],
    documents = [],
    invoices = [],
    setActiveTab,
    startBookingWithDoctor,
    updateProfile,
    doctors = []
  } = usePatient();

  const [isVitalsModalOpen, setIsVitalsModalOpen] = useState(false);
  const [selectedApptIndex, setSelectedApptIndex] = useState(0);

  // Compute today's local date string YYYY-MM-DD
  const todayStr = useMemo(() => {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }, []);

  const INACTIVE_STATUSES = useMemo(() => new Set([
    'cancelled',
    'canceled',
    'completed',
    'noshow',
    'no-show',
    'no show',
    'missed',
    'rejected'
  ]), []);

  const upcomingAppts = useMemo(() => {
    return (appointments || [])
      .filter((a) => {
        if (!a) return false;
        const st = String(a.status || '').trim().toLowerCase();

        // Never show cancelled or rejected appointments
        if (st === 'cancelled' || st === 'canceled' || st === 'rejected') return false;

        // Extract appointment date
        const rawDate = a.date || a.appointmentDateTime || a.AppointmentDateTime || a.appointmentDate || a.Date || '';
        const match = String(rawDate).trim().match(/^(\d{4}-\d{2}-\d{2})/);
        const aptDate = match ? match[1] : '';

        // If it's today's appointment (or booked today), ALWAYS include it!
        // The patient expects today's booking appointment to be shown in Upcoming Consultations.
        if (aptDate === todayStr) {
          return true;
        }

        // For other dates, exclude inactive appointments (completed, noshow, missed)
        if (INACTIVE_STATUSES.has(st)) return false;

        // Include any future appointments
        if (aptDate) {
          return aptDate > todayStr;
        }

        // Active statuses fallback
        return st === 'upcoming' || st === 'scheduled' || st === 'rescheduled' || st === 'booked' || st === 'in consultation' || st === 'pending';
      })
      .sort((a, b) => {
        const rawDateA = a.date || a.appointmentDateTime || a.AppointmentDateTime || a.appointmentDate || a.Date || '';
        const rawDateB = b.date || b.appointmentDateTime || b.AppointmentDateTime || b.appointmentDate || b.Date || '';
        const matchA = String(rawDateA).trim().match(/^(\d{4}-\d{2}-\d{2})/);
        const matchB = String(rawDateB).trim().match(/^(\d{4}-\d{2}-\d{2})/);
        const dateA = matchA ? matchA[1] : '';
        const dateB = matchB ? matchB[1] : '';

        // Today's appointments always sort first before future appointments
        const isTodayA = dateA === todayStr;
        const isTodayB = dateB === todayStr;
        if (isTodayA && !isTodayB) return -1;
        if (!isTodayA && isTodayB) return 1;

        // 1. Sort by date ascending (Today comes before tomorrow)
        if (dateA && dateB && dateA !== dateB) {
          return dateA.localeCompare(dateB);
        }
        if (dateA && !dateB) return -1;
        if (!dateA && dateB) return 1;

        // 2. Sort by time ascending on the same day
        const timeA = String(a.time24 || a.time || '');
        const timeB = String(b.time24 || b.time || '');
        return timeA.localeCompare(timeB);
      });
  }, [appointments, todayStr, INACTIVE_STATUSES]);

  const safeApptIndex = selectedApptIndex < upcomingAppts.length ? selectedApptIndex : 0;
  const nextAppt = upcomingAppts[safeApptIndex] || upcomingAppts[0];
  const isNextApptToday = Boolean(nextAppt && (
    (nextAppt.date && nextAppt.date === todayStr) ||
    (nextAppt.appointmentDateTime && String(nextAppt.appointmentDateTime).startsWith(todayStr))
  ));

  const allReports = reports?.length > 0 ? reports : documents;
  const pendingInvoices = (invoices || []).filter((i) => i.status === 'Pending');

  // Dynamic greeting
  const greeting = (() => {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  })();

  const firstName = patient?.fullName?.split(' ')[0] || patient?.firstName || 'Patient';

  const patientWeight = parseFloat(patient?.weight) || 0;
  const patientHeight = parseFloat(patient?.height) || 0;
  const patientBmi = (patientWeight > 0 && patientHeight > 0)
    ? parseFloat((patientWeight / Math.pow(patientHeight / 100, 2)).toFixed(1))
    : 0;

  // Active / valid consultations (BUG_019: Exclude cancelled consultations)
  const validConsultations = useMemo(() => {
    return (appointments || []).filter((a) => {
      const st = String(a.status || '').trim().toLowerCase();
      return st !== 'cancelled' && st !== 'canceled';
    });
  }, [appointments]);

  const consultationsCount = validConsultations.length;
  const visitsCount = consultationsCount;

  // Dynamic health score calculation (BUG_014: Calculate score using actual clinical records)
  const calculatedHealthScore = useMemo(() => {
    const hasReports = (allReports || []).length > 0;
    let score = 0;

    // 1. Demographics & profile completion (max 20)
    if (patient?.firstName || patient?.fullName) score += 5;
    if (patient?.phone) score += 5;
    if (patient?.dob || patient?.dateOfBirth) score += 5;
    if (patient?.bloodGroup && patient.bloodGroup !== 'Not Tested') score += 5;

    // 2. Vitals & biometric tracking (max 20)
    if (patientWeight > 0 && patientHeight > 0) score += 10;
    if (patientBmi >= 18.5 && patientBmi <= 24.9) score += 10;
    else if (patientBmi > 0) score += 5;

    // 3. Clinical records & diagnostic history (BUG_014: Requires clinical records!)
    if (hasReports) {
      score += Math.min(35, 20 + ((allReports || []).length * 5));
    }

    // 4. Clinical consultations engagement (max 25)
    if (validConsultations.length > 0) {
      score += Math.min(25, validConsultations.length * 10);
    }

    // Without clinical records, maximum score is capped at 45% (Needs Intake / Pending Records)
    if (!hasReports) {
      return Math.min(score, 45);
    }

    return Math.min(score, 100);
  }, [patient, patientWeight, patientHeight, patientBmi, allReports, validConsultations]);

  const healthScoreBadge = calculatedHealthScore >= 85 ? 'Optimal' : calculatedHealthScore >= 70 ? 'Good' : 'Needs Intake';

  const dynamicSpecialties = Array.from(new Set((doctors || []).map(d => d.specialty).filter(Boolean)));

  const [triageBookingPreset, setTriageBookingPreset] = useState(null);

  // BUG_016: Correct AI Triage button action — do NOT redirect away to appointment page on triage assessment!
  const handleBodyMapSubmit = useCallback((data) => {
    if (!data) return;

    // Extract regions and symptoms
    const regions = Array.isArray(data.regions) ? data.regions : (data.region ? [data] : []);
    let summary = '';
    let targetSpecialty = 'General Medicine';

    if (regions.length > 0) {
      const parts = regions.map((r) => {
        const regName = r.region || r.label || 'Area';
        const symList = Array.isArray(r.symptoms) ? r.symptoms.join(', ') : (r.symptom || '');
        return `${regName}: ${symList}${r.notes ? ` (${r.notes})` : ''}`;
      });
      summary = parts.join('; ');

      // Anatomical region to clinical specialty routing
      const firstReg = String(regions[0].region || '').toLowerCase();
      if (firstReg.includes('head') || firstReg.includes('brain')) targetSpecialty = 'Neurology';
      else if (firstReg.includes('chest') || firstReg.includes('heart')) targetSpecialty = 'Cardiology';
      else if (firstReg.includes('abdomen') || firstReg.includes('stomach') || firstReg.includes('pelvis')) targetSpecialty = 'Gastroenterology';
      else if (firstReg.includes('back') || firstReg.includes('arm') || firstReg.includes('leg') || firstReg.includes('foot') || firstReg.includes('feet') || firstReg.includes('shoulder')) targetSpecialty = 'Orthopedics';
      else if (firstReg.includes('skin')) targetSpecialty = 'Dermatology';
      else if (firstReg.includes('neck') || firstReg.includes('throat')) targetSpecialty = 'ENT';
    } else if (typeof data === 'string') {
      summary = data;
    }

    // Match best specialist from doctor list
    const matchedDoctor = (doctors || []).find((d) =>
      (d.specialty && d.specialty.toLowerCase() === targetSpecialty.toLowerCase()) ||
      (d.specialization && d.specialization.toLowerCase() === targetSpecialty.toLowerCase())
    ) || doctors?.[0];

    const bookingPreset = {
      ...(matchedDoctor || {}),
      initialReason: summary ? `Body Map Symptom Assessment: ${summary}` : 'Consultation based on body symptom map',
      preferredSpecialty: targetSpecialty
    };

    // Keep preset ready for when user clicks "Book Consultation" from the triage result card
    setTriageBookingPreset(bookingPreset);
  }, [doctors]);

  const handleBookFromTriage = useCallback(() => {
    if (triageBookingPreset && startBookingWithDoctor) {
      startBookingWithDoctor(triageBookingPreset);
    } else {
      setActiveTab('book');
    }
  }, [triageBookingPreset, startBookingWithDoctor, setActiveTab]);

  return (
    <motion.div
      variants={staggerContainer}
      initial="hidden"
      animate="visible"
      style={{ display: 'flex', flexDirection: 'column', gap: 16, fontFamily: ff, width: '100%', maxWidth: '100%', overflowX: 'hidden', boxSizing: 'border-box' }}
    >
      {/* ════════════════════════════════════════════════════════════════════
          ZONE A — Hero greeting
         ════════════════════════════════════════════════════════════════════ */}
      <motion.div variants={fadeUp}>
        <GCard className="overview-hero-card" style={{ padding: '24px 28px', position: 'relative', overflow: 'hidden' }}>
          {/* Subtle background glow */}
          <div style={{
            position: 'absolute', top: -60, right: -60, width: 240, height: 240,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(13,148,136,0.08) 0%, transparent 70%)',
            pointerEvents: 'none',
          }} />
          <div style={{
            position: 'absolute', bottom: -50, left: 30, width: 200, height: 200,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(8,145,178,0.06) 0%, transparent 70%)',
            pointerEvents: 'none',
          }} />

          <div style={{ position: 'relative', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: 9.5, fontFamily: ffMono, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase', color: TEAL, marginBottom: 6 }}>
                Lunar Hospitals · Patient Dashboard
              </div>
              <h1 style={{
                fontSize: 'clamp(22px,3.5vw,36px)', fontWeight: 800, color: '#0F172A',
                margin: 0, lineHeight: 1.15, letterSpacing: '-0.025em',
                fontFamily: ff,
              }}>
                {greeting},<br />
                <span style={{ backgroundImage: `linear-gradient(135deg, ${TEAL}, ${CYAN})`, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
                  {firstName}.
                </span>
              </h1>
              <p style={{ fontSize: 13, color: '#64748B', marginTop: 8, lineHeight: 1.5 }}>
                Here's your comprehensive health overview and upcoming appointments.
              </p>
            </div>

            {/* Patient ID card */}
            <div
              className="patient-id-card"
              style={{
                background: '#F8FAFC', border: '1px solid #E2E8F0',
                borderRadius: 14, padding: '12px 16px', maxWidth: '100%',
                display: 'flex', alignItems: 'center', gap: 12, boxSizing: 'border-box',
              }}
            >
              <motion.div
                animate={{ boxShadow: [`0 0 0 0 rgba(13,148,136,0.4)`, `0 0 0 6px rgba(13,148,136,0)`, `0 0 0 0 rgba(13,148,136,0.4)`] }}
                transition={{ duration: 2.5, repeat: Infinity }}
                style={{
                  width: 44, height: 44, borderRadius: 12, flexShrink: 0,
                  background: `linear-gradient(135deg, ${TEAL}, ${CYAN})`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 18, fontWeight: 900, color: '#fff',
                }}
              >
                {firstName.charAt(0)}
              </motion.div>
              <div>
                <div style={{ fontSize: 9, fontFamily: ffMono, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.12em', fontWeight: 600 }}>Medical ID</div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#0F172A', fontFamily: ffMono }}>{patient.id || 'PAT-PENDING'}</div>
                <div style={{ fontSize: 10.5, fontWeight: 700, color: TEAL, marginTop: 2 }}>Blood: {patient.bloodGroup || 'Not Tested'}</div>
              </div>
            </div>
          </div>

          {/* Metric strip */}
          <div
            className="metric-strip-grid"
            style={{
              display: 'grid', gap: 10, marginTop: 14,
              paddingTop: 12, borderTop: '1px solid #F1F5F9',
              width: '100%', maxWidth: '100%', boxSizing: 'border-box',
            }}
          >
            {[
              {
                label: 'Consultations',
                value: consultationsCount,
                badge: upcomingAppts.some((a) => (a.date || '').slice(0, 10) === todayStr || String(a.appointmentDateTime || '').startsWith(todayStr))
                  ? `${upcomingAppts.length} upcoming (Today)`
                  : `${upcomingAppts.length} upcoming`,
                color: TEAL,
                icon: Calendar,
                tab: 'appointments'
              },
              { label: 'Lab Reports', value: (allReports || []).length, badge: (allReports || []).length > 0 ? `${(allReports || []).length} uploaded` : '0 records', color: CYAN, icon: FileText, tab: 'reports' },
              { label: 'Pending Bills', value: `$${(invoices || []).reduce((a, i) => a + (i.status === 'Pending' ? (Number(i.amount) || 0) : 0), 0).toFixed(0)}`, badge: pendingInvoices.length > 0 ? `${pendingInvoices.length} due` : 'All paid', color: pendingInvoices.length > 0 ? ROSE : GREEN, icon: CreditCard, tab: 'payments' },
              { label: 'Health Score', value: calculatedHealthScore, badge: healthScoreBadge, color: GREEN, icon: TrendingUp, onClick: () => setIsVitalsModalOpen(true) },
            ].map((m) => {
              const Icon = m.icon;
              return (
                <motion.button
                  key={m.label}
                  type="button"
                  className="metric-strip-card"
                  whileHover={{ y: -2, borderColor: m.color }}
                  whileTap={{ scale: 0.98 }}
                  onClick={m.onClick || (() => setActiveTab(m.tab))}
                  style={{
                    background: '#F8FAFC', border: '1px solid #E2E8F0',
                    borderRadius: 12, padding: '10px', cursor: 'pointer', textAlign: 'left',
                    transition: 'all 0.18s ease',
                    minWidth: 0,
                    overflow: 'hidden',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 4, marginBottom: 6 }}>
                    <div style={{ width: 26, height: 26, borderRadius: 7, background: `${m.color}15`, border: `1px solid ${m.color}30`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Icon size={13} color={m.color} />
                    </div>
                    <span style={{ fontSize: 'clamp(8px, 2vw, 9.5px)', fontFamily: ffMono, fontWeight: 700, color: m.color, background: `${m.color}12`, padding: '2px 6px', borderRadius: 8, whiteSpace: 'nowrap' }}>
                      {m.badge}
                    </span>
                  </div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: '#0F172A', lineHeight: 1, fontFamily: ffMono }}>
                    <AnimCounter target={m.value} />
                  </div>
                  <div style={{ fontSize: 10.5, color: '#64748B', marginTop: 4, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.label}</div>
                </motion.button>
              );
            })}
          </div>
        </GCard>
      </motion.div>

      {/* ════════════════════════════════════════════════════════════════════
          ZONE B — Main two-column grid
         ════════════════════════════════════════════════════════════════════ */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 16, width: '100%', maxWidth: '100%', boxSizing: 'border-box' }} className="lg:grid-cols-3-1">
        <style>{`
          .metric-strip-grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr) !important;
            gap: 8px !important;
            margin-top: 10px !important;
            padding-top: 10px !important;
          }
          .quick-actions-grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr) !important;
            gap: 10px !important;
          }
          .specialists-grid {
            display: grid;
            grid-template-columns: 1fr !important;
            gap: 10px !important;
          }
          @media (min-width: 520px) {
            .specialists-grid {
              grid-template-columns: 1fr 1fr !important;
            }
          }
          .appointment-meta-grid {
            display: grid;
            grid-template-columns: 1fr !important;
            gap: 6px !important;
          }
          .appt-hero-header {
            flex-wrap: wrap !important;
            gap: 8px !important;
          }
          .appt-countdown-box {
            width: 100% !important;
            text-align: left !important;
            padding-top: 6px !important;
            margin-top: 4px !important;
            border-top: 1px dashed #E2E8F0 !important;
            display: flex !important;
            align-items: center !important;
            justify-content: space-between !important;
          }
          .overview-hero-card {
            padding: 14px 14px !important;
          }
          .patient-id-card {
            width: 100% !important;
          }
          .anatomy-card-wrapper {
            padding: 14px !important;
          }
          @media (max-width: 360px) {
            .appt-card-actions {
              flex-direction: column !important;
            }
            .appt-action-main-btn, .appt-action-sub-btn {
              width: 100% !important;
            }
          }

          @media (max-width: 420px) {
            .specialists-overview-grid {
              grid-template-columns: 1fr !important;
            }
          }

          @media (max-width: 374px) {
            .metric-strip-card {
              padding: 8px 8px !important;
            }
            .metric-value-num {
              font-size: 19px !important;
            }
            .metric-badge-pill {
              font-size: 8px !important;
              padding: 1.5px 5px !important;
            }
            .metric-label-text {
              font-size: 10px !important;
            }
            .overview-hero-card {
              padding: 12px 10px !important;
            }
            .quick-actions-grid {
              gap: 8px !important;
            }
          }

          @media (min-width: 640px) {
            .appointment-meta-grid {
              grid-template-columns: 1fr 1fr !important;
            }
            .appt-hero-header {
              flex-wrap: nowrap !important;
            }
            .appt-countdown-box {
              width: auto !important;
              text-align: right !important;
              padding-top: 0 !important;
              margin-top: 0 !important;
              border-top: none !important;
              display: block !important;
            }
            .patient-id-card {
              width: auto !important;
            }
          }

          @media (min-width: 860px) {
            .metric-strip-grid {
              grid-template-columns: repeat(4, 1fr) !important;
              gap: 10px !important;
              margin-top: 14px !important;
              padding-top: 12px !important;
            }
            .quick-actions-grid {
              grid-template-columns: repeat(3, 1fr) !important;
              gap: 10px !important;
            }
            .specialists-overview-grid {
              grid-template-columns: repeat(2, 1fr) !important;
            }
            .overview-hero-card {
              padding: 20px 24px !important;
            }
            .anatomy-card-wrapper {
              padding: 18px !important;
            }
          }

          @media (min-width: 1024px) {
            .lg\\:grid-cols-3-1 {
              grid-template-columns: 2fr 1fr !important;
            }
          }
        `}</style>

        {/* ── Left column ── */}
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0, maxWidth: '100%', boxSizing: 'border-box' }}>

          {/* Next appointment */}
          <motion.div variants={fadeUp}>
            <GCard style={{ padding: 0, overflow: 'hidden' }}>
              {/* Top bar */}
              <div style={{
                padding: '14px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                borderBottom: '1px solid #F1F5F9',
                background: '#F8FAFC',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ width: 26, height: 26, borderRadius: 7, background: '#CCFBF1', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Calendar size={13} color={TEAL} />
                  </div>
                  <span style={{ fontSize: 10.5, fontFamily: ffMono, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.12em', color: '#0F172A' }}>
                    {isNextApptToday ? "Today's Consultation" : "Upcoming Consultation"}
                  </span>
                  {isNextApptToday && (
                    <span style={{
                      fontSize: 9, fontFamily: ffMono, fontWeight: 800, textTransform: 'uppercase',
                      padding: '2px 7px', borderRadius: 9999,
                      background: '#D1FAE5', color: '#047857', border: '1px solid #A7F3D0',
                      letterSpacing: '0.05em', display: 'inline-flex', alignItems: 'center', gap: 4
                    }}>
                      <span style={{ width: 5, height: 5, borderRadius: '50%', background: '#10B981', display: 'inline-block' }} />
                      Today's Booking
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {upcomingAppts.length > 1 && (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#FFFFFF', padding: '2px 6px', borderRadius: 8, border: '1px solid #E2E8F0' }}>
                      <button
                        type="button"
                        onClick={() => setSelectedApptIndex((prev) => (prev > 0 ? prev - 1 : upcomingAppts.length - 1))}
                        style={{
                          width: 20, height: 20, borderRadius: 4, border: 'none',
                          background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center',
                          cursor: 'pointer', color: '#64748B', padding: 0
                        }}
                        title="Previous consultation"
                        aria-label="Previous consultation"
                      >
                        <ChevronLeft size={13} />
                      </button>
                      <span style={{ fontSize: 9.5, fontFamily: ffMono, fontWeight: 700, color: '#475569', minWidth: 32, textAlign: 'center' }}>
                        {safeApptIndex + 1} / {upcomingAppts.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedApptIndex((prev) => (prev < upcomingAppts.length - 1 ? prev + 1 : 0))}
                        style={{
                          width: 20, height: 20, borderRadius: 4, border: 'none',
                          background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center',
                          cursor: 'pointer', color: '#64748B', padding: 0
                        }}
                        title="Next consultation"
                        aria-label="Next consultation"
                      >
                        <ChevronRight size={13} />
                      </button>
                    </div>
                  )}
                  <button onClick={() => setActiveTab('appointments')}
                    style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, fontFamily: ffMono, fontWeight: 700, color: TEAL, background: 'none', border: 'none', cursor: 'pointer', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                    View All <ArrowRight size={11} />
                  </button>
                </div>
              </div>

              <div className="appt-card-body" style={{ padding: '12px 14px', width: '100%', boxSizing: 'border-box' }}>
                {nextAppt ? (
                  <div>
                    {upcomingAppts.length > 1 && (
                      <div style={{ display: 'flex', gap: 6, marginBottom: 12, overflowX: 'auto', paddingBottom: 2 }}>
                        {upcomingAppts.map((apt, idx) => {
                          const aptRaw = apt.date || apt.appointmentDateTime || '';
                          const isThisToday = String(aptRaw).slice(0, 10) === todayStr;
                          const isSelected = idx === safeApptIndex;
                          return (
                            <button
                              key={apt.id || apt.rawId || idx}
                              type="button"
                              onClick={() => setSelectedApptIndex(idx)}
                              style={{
                                padding: '5px 11px',
                                borderRadius: 8,
                                border: `1.5px solid ${isSelected ? (isThisToday ? '#059669' : TEAL) : (isThisToday ? '#A7F3D0' : '#E2E8F0')}`,
                                background: isSelected ? (isThisToday ? '#ECFDF5' : '#F0FDFA') : (isThisToday ? '#F0FDF4' : '#FFFFFF'),
                                color: isSelected ? (isThisToday ? '#047857' : TEAL_DARK) : (isThisToday ? '#065F46' : '#64748B'),
                                fontSize: 9.5,
                                fontFamily: ffMono,
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 6,
                                cursor: 'pointer',
                                whiteSpace: 'nowrap',
                                boxShadow: isSelected ? '0 1px 3px rgba(0,0,0,0.06)' : 'none',
                                transition: 'all 0.15s ease'
                              }}
                            >
                              <span style={{
                                width: 7, height: 7, borderRadius: '50%',
                                background: isThisToday ? '#10B981' : (isSelected ? TEAL : '#94A3B8'),
                                display: 'inline-block'
                              }} />
                              {isThisToday ? `Today's Booking (${apt.time || 'Today'})` : `${apt.date} · ${apt.doctorName || 'Doctor'}`}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="appt-hero-header" style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginBottom: 10 }}>
                      <div style={{ position: 'relative', flexShrink: 0 }}>
                        <img src={nextAppt.doctorAvatar} alt={nextAppt.doctorName}
                          style={{ width: 56, height: 56, borderRadius: 12, objectFit: 'cover', border: `2px solid #CCFBF1` }} />
                        <div style={{
                          position: 'absolute', bottom: -3, right: -3, width: 14, height: 14, borderRadius: '50%',
                          background: GREEN, border: '2px solid #FFFFFF',
                        }} />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <h3 style={{ fontSize: 15, fontWeight: 700, color: '#0F172A', margin: 0, lineHeight: 1.2, wordBreak: 'break-word' }}>{nextAppt.doctorName}</h3>
                        <p style={{ fontSize: 12, color: TEAL, margin: '3px 0 6px', fontWeight: 600 }}>{nextAppt.doctorSpecialty}</p>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span style={{
                            fontSize: 9.5, fontFamily: ffMono, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em',
                            padding: '3px 8px', borderRadius: 6,
                            background: nextAppt.mode === 'Video Call' ? '#E0F2FE' : '#F0FDFA',
                            color: nextAppt.mode === 'Video Call' ? CYAN : TEAL,
                            border: `1px solid ${nextAppt.mode === 'Video Call' ? '#BAE6FD' : '#CCFBF1'}`,
                          }}>
                            {nextAppt.mode}
                          </span>
                          {isNextApptToday && (
                            <span style={{
                              fontSize: 9.5, fontFamily: ffMono, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em',
                              padding: '3px 8px', borderRadius: 6,
                              background: '#ECFDF5', color: '#047857',
                              border: '1px solid #A7F3D0',
                              display: 'inline-flex', alignItems: 'center', gap: 4
                            }}>
                              <span style={{ width: 5, height: 5, borderRadius: '50%', background: '#10B981' }} />
                              Today
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="appt-countdown-box" style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: 9.5, fontFamily: ffMono, color: '#64748B', textTransform: 'uppercase', marginBottom: 4, fontWeight: 600 }}>Countdown</div>
                        <Countdown dateStr={nextAppt.date} timeStr={nextAppt.time} appointmentDateTime={nextAppt.appointmentDateTime} isToday={isNextApptToday} />
                      </div>
                    </div>

                    <div
                      className="appointment-meta-grid"
                      style={{
                        display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6,
                        padding: '9px 10px', borderRadius: 8,
                        background: '#F8FAFC', border: '1px solid #E2E8F0',
                        marginBottom: 10,
                        width: '100%', boxSizing: 'border-box',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                        <Clock size={14} color={TEAL} style={{ flexShrink: 0 }} />
                        <span style={{ fontSize: 12, color: '#475569', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {isNextApptToday ? <strong style={{ color: '#047857' }}>Today ({nextAppt.date})</strong> : nextAppt.date} · {nextAppt.time}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                        {nextAppt.mode === 'Video Call' ? <Video size={14} color={CYAN} style={{ flexShrink: 0 }} /> : <MapPin size={14} color={TEAL} style={{ flexShrink: 0 }} />}
                        <span style={{ fontSize: 12, color: '#475569', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nextAppt.location}</span>
                      </div>
                    </div>

                    <div className="appt-card-actions" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', width: '100%', boxSizing: 'border-box' }}>
                      <motion.button whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }}
                        onClick={() => setActiveTab('appointments')}
                        className="appt-action-main-btn"
                        style={{
                          flex: '1 1 140px', minWidth: 0, padding: '10px', borderRadius: 10,
                          background: `linear-gradient(135deg, ${TEAL}, ${TEAL_DARK})`,
                          border: 'none', color: '#fff',
                          fontSize: 11, fontFamily: ffMono, fontWeight: 700,
                          textTransform: 'uppercase', letterSpacing: '0.08em', cursor: 'pointer',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                          boxShadow: '0 2px 8px rgba(13,148,136,0.25)',
                        }}>
                        <Zap size={13} /> Manage Appointment
                      </motion.button>
                      <motion.button whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }}
                        onClick={() => setActiveTab('book')}
                        className="appt-action-sub-btn"
                        style={{
                          flex: '0 1 auto',
                          padding: '10px 16px', borderRadius: 10,
                          background: '#FFFFFF', border: '1px solid #E2E8F0',
                          color: '#0F172A', fontSize: 11, fontFamily: ffMono, fontWeight: 700,
                          textTransform: 'uppercase', cursor: 'pointer',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                        }}>
                        <Calendar size={13} color={TEAL} /> New
                      </motion.button>
                    </div>
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', padding: '24px 0' }}>
                    <AlertCircle size={34} color="#94A3B8" style={{ margin: '0 auto 10px' }} />
                    <p style={{ fontSize: 13, color: '#64748B', marginBottom: 14 }}>No upcoming appointments scheduled</p>
                    <motion.button whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }}
                      onClick={() => setActiveTab('book')}
                      style={{
                        padding: '10px 22px', borderRadius: 20,
                        background: `linear-gradient(135deg, ${TEAL}, ${TEAL_DARK})`,
                        border: 'none', color: '#fff',
                        fontSize: 11, fontFamily: ffMono, fontWeight: 700,
                        textTransform: 'uppercase', letterSpacing: '0.08em', cursor: 'pointer',
                        display: 'inline-flex', alignItems: 'center', gap: 6,
                        boxShadow: '0 3px 12px rgba(13,148,136,0.25)',
                      }}>
                      <Calendar size={13} /> Book Now
                    </motion.button>
                  </div>
                )}
              </div>
            </GCard>
          </motion.div>

          {/* Quick Actions */}
          <motion.div variants={fadeUp}>
            <div style={{ marginBottom: 10 }}>
              <span style={{ fontSize: 10, fontFamily: ffMono, fontWeight: 700, letterSpacing: '0.15em', textTransform: 'uppercase', color: '#64748B' }}>
                Quick Actions
              </span>
            </div>
            <motion.div
              variants={staggerContainer}
              className="quick-actions-grid"
              style={{ display: 'grid', gap: 14, width: '100%', maxWidth: '100%', boxSizing: 'border-box' }}
            >
              <QuickAction icon={Calendar} label="Book Appointment" sublabel="See specialists" color={TEAL} onClick={() => setActiveTab('book')} />
              <QuickAction icon={FileText} label="Medical Records" sublabel="Lab & reports" color={CYAN} onClick={() => setActiveTab('reports')} />
              <QuickAction icon={Heart} label="Prescriptions" sublabel="Active meds" color={GREEN} onClick={() => setActiveTab('prescriptions')} />
              <QuickAction icon={Activity} label="Lab Reports" sublabel="Latest results" color={AMBER} onClick={() => setActiveTab('reports')} />
              <QuickAction icon={Stethoscope} label="Contact Doctor" sublabel="Call 1800-LUNAR" color={TEAL} onClick={() => { window.location.href = 'tel:1800-LUNAR'; }} />
              <QuickAction icon={CreditCard} label="Pay Bills" sublabel={pendingInvoices.length > 0 ? `${pendingInvoices.length} pending` : 'All clear'} color={pendingInvoices.length > 0 ? ROSE : GREEN} onClick={() => setActiveTab('payments')} />
            </motion.div>
          </motion.div>

          {/* ── Our Specialists ── */}
          <motion.div variants={fadeUp}>
            <GCard style={{ padding: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Stethoscope size={15} color={TEAL} />
                  <span style={{ fontSize: 11, fontFamily: ffMono, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.15em', color: '#0F172A' }}>Our Specialists</span>
                </div>
                <motion.button
                  whileHover={{ x: 2 }} whileTap={{ scale: 0.97 }}
                  onClick={() => setActiveTab('book')}
                  style={{ fontSize: 10, fontFamily: ffMono, fontWeight: 700, color: TEAL, background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3 }}
                >
                  View All <ArrowRight size={11} />
                </motion.button>
              </div>

              <div className="specialists-grid">
                {(doctors || []).slice(0, 4).map((doc, idx) => {
                  const colors = [ROSE, CYAN, TEAL, AMBER];
                  const docColor = colors[idx % colors.length];
                  return (
                    <motion.button
                      key={doc.id || doc.name}
                      whileHover={{ y: -2, boxShadow: `0 4px 14px ${docColor}18` }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => startBookingWithDoctor(doc)}
                      style={{
                        background: '#FAFAFA', border: `1px solid #E2E8F0`,
                        borderRadius: 12, padding: '12px 12px',
                        cursor: 'pointer', textAlign: 'left',
                        display: 'flex', flexDirection: 'column', gap: 6,
                        transition: 'border-color 0.15s',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {doc.avatar ? (
                          <img src={doc.avatar} alt={doc.name} style={{ width: 36, height: 36, borderRadius: 10, objectFit: 'cover' }} />
                        ) : (
                          <div style={{ width: 36, height: 36, borderRadius: 10, background: `${docColor}18`, border: `1px solid ${docColor}30`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Stethoscope size={16} color={docColor} />
                          </div>
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 11.5, fontWeight: 700, color: '#0F172A', lineHeight: 1.2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{doc.name}</div>
                          <div style={{ fontSize: 10, color: '#64748B', fontFamily: ffMono, marginTop: 2 }}>{doc.specialty || doc.specialization}</div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 }}>
                        <span style={{ fontSize: 9.5, fontFamily: ffMono, color: '#94A3B8' }}>{doc.experience || 'Experienced'}</span>
                        <span style={{ fontSize: 9.5, fontFamily: ffMono, color: AMBER, fontWeight: 700 }}>★ {doc.rating || 4.9}</span>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </GCard>
          </motion.div>

          {/* ── Hospital Services Banner ── */}
          <motion.div variants={fadeUp}>
            <div
              aria-disabled={!IS_HOSPITAL_SERVICES_BANNER_ACTIVE}
              title={!IS_HOSPITAL_SERVICES_BANNER_ACTIVE ? 'Temporarily Inactive' : undefined}
              style={{
                borderRadius: 14,
                background: IS_HOSPITAL_SERVICES_BANNER_ACTIVE
                  ? 'linear-gradient(135deg, #0F172A 0%, #1E3A5F 50%, #0D9488 100%)'
                  : 'linear-gradient(135deg, #334155 0%, #475569 100%)',
                padding: '16px 18px', position: 'relative', overflow: 'hidden',
                ...(IS_HOSPITAL_SERVICES_BANNER_ACTIVE ? {} : {
                  opacity: 0.65,
                  filter: 'grayscale(0.85)',
                  cursor: 'not-allowed',
                  userSelect: 'none',
                }),
              }}
            >
              {/* Decorative blobs */}
              <div style={{ position: 'absolute', top: -30, right: -30, width: 120, height: 120, borderRadius: '50%', background: 'rgba(13,148,136,0.15)' }} />
              <div style={{ position: 'absolute', bottom: -20, left: 60, width: 80, height: 80, borderRadius: '50%', background: 'rgba(255,255,255,0.04)' }} />

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginBottom: 5 }}>
                <div style={{ fontSize: 9, fontFamily: ffMono, fontWeight: 700, color: 'rgba(255,255,255,0.55)', textTransform: 'uppercase', letterSpacing: '0.18em' }}>
                  LunarHealth · 24 / 7
                </div>
                {!IS_HOSPITAL_SERVICES_BANNER_ACTIVE && (
                  <span style={{
                    fontSize: 9,
                    fontFamily: ffMono,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    color: '#E2E8F0',
                    background: 'rgba(15, 23, 42, 0.55)',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    borderRadius: 999,
                    padding: '2px 8px',
                  }}>
                    Temporarily Inactive
                  </span>
                )}
              </div>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#fff', lineHeight: 1.2, marginBottom: 4 }}>
                World-Class Care,<br />Right at Your Fingertips
              </div>
              <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.65)', fontFamily: ffMono, marginBottom: 10, lineHeight: 1.4 }}>
                500+ specialists · 20 departments · NABH accredited
              </div>

              {/* Service pills */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 10 }}>
                {(dynamicSpecialties.length > 0
                  ? dynamicSpecialties.slice(0, 6)
                  : ['General Medicine', 'Cardiology', 'Pediatrics', 'Orthopedics', 'Pathology']
                ).map((s) => (
                  <span key={s} style={{
                    fontSize: 10, fontFamily: ffMono, fontWeight: 600,
                    color: '#fff', background: 'rgba(255,255,255,0.12)',
                    border: '1px solid rgba(255,255,255,0.18)',
                    borderRadius: 20, padding: '3px 10px',
                  }}>{s}</span>
                ))}
              </div>

              <motion.button
                type="button"
                disabled={!IS_HOSPITAL_SERVICES_BANNER_ACTIVE}
                aria-disabled={!IS_HOSPITAL_SERVICES_BANNER_ACTIVE}
                whileHover={IS_HOSPITAL_SERVICES_BANNER_ACTIVE ? { scale: 1.04 } : undefined}
                whileTap={IS_HOSPITAL_SERVICES_BANNER_ACTIVE ? { scale: 0.97 } : undefined}
                onClick={() => {
                  if (IS_HOSPITAL_SERVICES_BANNER_ACTIVE) setActiveTab('book');
                }}
                style={{
                  background: IS_HOSPITAL_SERVICES_BANNER_ACTIVE ? '#0D9488' : '#64748B',
                  border: 'none', borderRadius: 10,
                  padding: '10px 20px', color: '#fff', fontFamily: ffMono,
                  fontSize: 11, fontWeight: 700,
                  cursor: IS_HOSPITAL_SERVICES_BANNER_ACTIVE ? 'pointer' : 'not-allowed',
                  letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: 6,
                  boxShadow: IS_HOSPITAL_SERVICES_BANNER_ACTIVE ? '0 4px 14px rgba(13,148,136,0.4)' : 'none',
                  opacity: IS_HOSPITAL_SERVICES_BANNER_ACTIVE ? 1 : 0.75,
                }}
              >
                Book a Specialist <ArrowRight size={13} />
              </motion.button>
            </div>
          </motion.div>

        </motion.div>

        {/* ── Right column ── */}
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0, maxWidth: '100%', width: '100%', boxSizing: 'border-box' }}>

          {/* Health Vitals */}
          <motion.div variants={fadeUp}>
            <GCard style={{ padding: '10px 12px' }}>
              {/* Header */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <motion.div
                  animate={{ scale: [1, 1.15, 1, 1.08, 1] }}
                  transition={{ duration: 1.5, repeat: Infinity, repeatDelay: 1.5 }}
                >
                  <Heart size={14} color={ROSE} fill={ROSE} />
                </motion.div>
                <span style={{ fontSize: 10, fontFamily: ffMono, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.15em', color: '#0F172A' }}>
                  Health Vitals
                </span>
                <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 7.5, fontFamily: ffMono, color: '#94A3B8', fontWeight: 600, fontStyle: 'italic' }}>tap ring → book doctor</span>
                  <motion.div animate={{ opacity: [1, 0.3, 1] }} transition={{ duration: 1.8, repeat: Infinity }}
                    style={{ width: 5, height: 5, borderRadius: '50%', background: GREEN }} />
                  <span style={{ fontSize: 8.5, fontFamily: ffMono, color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>Live</span>
                </div>
              </div>

              {/* 3D Flip Rings Grid */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '6px 4px',
                justifyItems: 'center',
                marginBottom: 7,
              }}>
                <HealthRing
                  value={patientWeight > 0 ? patientWeight : '--'} max={150} color={AMBER} label="Weight" icon={Sparkles} unit="kg"
                  doctorName={doctors[0]?.name || 'Attending Physician'} doctorSpec={doctors[0]?.specialty || 'General Medicine'}
                  onBook={() => startBookingWithDoctor(doctors[0])}
                />
                <HealthRing
                  value={patientHeight > 0 ? patientHeight : '--'} max={220} color={CYAN} label="Height" icon={Activity} unit="cm"
                  doctorName={doctors[1]?.name || doctors[0]?.name || 'General Practitioner'} doctorSpec={doctors[1]?.specialty || doctors[1]?.specialization || doctors[0]?.specialty || 'General Medicine'}
                  onBook={() => startBookingWithDoctor(doctors[1] || doctors[0])}
                />
                <HealthRing
                  value={patientBmi > 0 ? patientBmi : '--'} max={40} color={patientBmi > 0 && patientBmi <= 24.9 ? GREEN : patientBmi > 24.9 ? ROSE : TEAL} label="BMI Index" icon={TrendingUp} unit="BMI"
                  doctorName={doctors[2]?.name || doctors[0]?.name || 'Cardiologist'} doctorSpec={doctors[2]?.specialty || doctors[2]?.specialization || 'Cardiology'}
                  onBook={() => startBookingWithDoctor(doctors[2] || doctors[0])}
                />
                <HealthRing
                  value={visitsCount} max={Math.max(10, visitsCount)} color={ROSE} label="Visits" icon={Heart} unit="Visits"
                  doctorName={doctors[3]?.name || doctors[0]?.name || 'Lead Specialist'} doctorSpec={doctors[3]?.specialty || doctors[3]?.specialization || 'Neurology'}
                  onBook={() => startBookingWithDoctor(doctors[3] || doctors[0])}
                />
              </div>

              {/* Status bar */}
              <div style={{
                padding: '5px 8px', borderRadius: 7,
                background: 'linear-gradient(90deg, #F0FDFA, #F8FAFC)',
                border: '1px solid #CCFBF1',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              }}>
                <span style={{ fontSize: 9.5, color: '#64748B', fontFamily: ffMono, fontWeight: 600 }}>Overall Status</span>
                <motion.span
                  animate={{ opacity: [1, 0.6, 1] }}
                  transition={{ duration: 2, repeat: Infinity }}
                  style={{ fontSize: 10, fontWeight: 700, color: GREEN, fontFamily: ffMono }}
                >
                  ● {healthScoreBadge.toUpperCase()}
                </motion.span>
              </div>
            </GCard>
          </motion.div>

          {/* Activity Stream (BUG_013 & BUG_028: Newest first, Cancelled activity appears first) */}
          <motion.div variants={fadeUp}>
            <GCard style={{ padding: '12px 14px' }}>
              <div style={{ marginBottom: 5 }}>
                <span style={{ fontSize: 10, fontFamily: ffMono, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.15em', color: '#0F172A' }}>
                  Recent Activity
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                {(() => {
                  const activityList = [];
                  const seenActivityKeys = new Set();

                  // 1. Appointments (BUG_028 & BUG_013: Newest first, Cancelled activity appears first, no duplicates)
                  (appointments || []).forEach((a) => {
                    if (!a) return;
                    const aptKey = String(a.rawId || a.appointmentId || a.id || `${a.date}-${a.time}`);
                    if (seenActivityKeys.has(aptKey)) return;
                    seenActivityKeys.add(aptKey);

                    const isCancelled = String(a.status || '').toLowerCase() === 'cancelled' || String(a.status || '').toLowerCase() === 'canceled';
                    const docSpec = a.doctorSpecialty || a.specialization || a.departmentName || 'Doctor';

                    if (isCancelled) {
                      activityList.push({
                        key: `cancel-${aptKey}`,
                        type: 'appointment_cancelled',
                        timestamp: a.cancelledAt ? new Date(a.cancelledAt).getTime() : Date.now(),
                        title: `Cancelled: ${docSpec} Visit`,
                        sub: `Cancelled • ${a.date || a.displayDateTime || 'Recently'}`,
                        color: ROSE,
                        icon: AlertCircle,
                      });
                    } else {
                      const timeVal = a.updatedAt || a.createdAt || (a.appointmentDateTime ? new Date(a.appointmentDateTime).getTime() : (a.date ? new Date(`${a.date}T10:00:00`).getTime() : Date.now() - 86400000));
                      activityList.push({
                        key: `appt-${aptKey}`,
                        type: 'appointment',
                        timestamp: typeof timeVal === 'number' ? timeVal : (new Date(timeVal).getTime() || Date.now()),
                        title: `${docSpec} Consultation`,
                        sub: `${a.status || 'Scheduled'} • ${a.displayDateTime || a.date || 'Upcoming'}`,
                        color: TEAL,
                        icon: Calendar,
                      });
                    }
                  });

                  // 2. Clinical lab reports / documents
                  (allReports || []).forEach((r) => {
                    if (!r) return;
                    const repKey = String(r.documentId || r.id || r.title || '');
                    if (seenActivityKeys.has(`rep-${repKey}`)) return;
                    seenActivityKeys.add(`rep-${repKey}`);

                    const timeVal = r.uploadedAtRaw || r.uploadedAt || r.date || r.createdAt || Date.now() - 3600000;
                    const docName = (r.title || r.documentName || r.fileName || 'Lab Report').split(' ').slice(0, 3).join(' ');
                    activityList.push({
                      key: `rep-${repKey}`,
                      type: 'report',
                      timestamp: typeof timeVal === 'number' ? timeVal : (new Date(timeVal).getTime() || (Date.now() - 3600000)),
                      title: `${docName}`,
                      sub: `Uploaded • ${r.uploadedAt || r.date || 'Recent'}`,
                      color: CYAN,
                      icon: FileText,
                    });
                  });

                  // 3. Billing & Invoices (Exclude auto-generated invoices for appointments to avoid duplicate activity events)
                  (invoices || []).forEach((i) => {
                    if (!i) return;
                    // Skip appointment invoices since the appointment activity already represents the event
                    if (String(i.id).startsWith('INV-APT-')) return;

                    const invKey = String(i.id);
                    if (seenActivityKeys.has(invKey)) return;
                    seenActivityKeys.add(invKey);

                    const timeVal = i.createdAt || i.date || i.issueDate || Date.now() - 7200000;
                    const isPaid = i.status === 'Paid';
                    activityList.push({
                      key: `inv-${invKey}`,
                      type: 'invoice',
                      timestamp: typeof timeVal === 'number' ? timeVal : (new Date(timeVal).getTime() || (Date.now() - 7200000)),
                      title: (i.service || 'Medical Service').split(' ').slice(0, 3).join(' '),
                      sub: `${i.status || 'Invoice'} • ${i.date || 'Recent'}`,
                      color: isPaid ? GREEN : ROSE,
                      icon: CreditCard,
                    });
                  });

                  // Sort strictly descending by timestamp (newest first!)
                  activityList.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

                  const recentItems = activityList.slice(0, 4);

                  if (recentItems.length === 0) {
                    return (
                      <div style={{ padding: '14px 4px', textAlign: 'center', fontSize: 11, color: '#94A3B8', fontStyle: 'italic', fontFamily: ffMono }}>
                        No recent clinic activity recorded yet.
                      </div>
                    );
                  }
                  return recentItems.map((item, idx, arr) => {
                    const Icon = item.icon;
                    const isLast = idx === arr.length - 1;
                    return (
                      <motion.div key={idx} variants={fadeUp} style={{ display: 'flex', gap: 7, alignItems: 'flex-start', paddingBottom: isLast ? 0 : 5 }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0 }}>
                          <div style={{ width: 22, height: 22, borderRadius: 6, background: `${item.color}14`, border: `1px solid ${item.color}28`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <Icon size={11} color={item.color} />
                          </div>
                          {!isLast && <div style={{ width: 1, flex: 1, minHeight: 8, background: '#E2E8F0', margin: '3px 0' }} />}
                        </div>
                        <div style={{ paddingBottom: isLast ? 0 : 2 }}>
                          <div style={{ fontSize: 10.5, fontWeight: 600, color: '#0F172A', lineHeight: 1.2 }}>{item.title}</div>
                          <div style={{ fontSize: 9, color: '#64748B', fontFamily: ffMono, marginTop: 1 }}>{item.sub}</div>
                        </div>
                      </motion.div>
                    );
                  });
                })()}
              </div>
            </GCard>
          </motion.div>

          {/* Wellness Score */}
          <motion.div variants={fadeUp}>
            <GCard style={{ padding: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <Star size={15} color={AMBER} fill={AMBER} />
                <span style={{ fontSize: 11, fontFamily: ffMono, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.15em', color: '#0F172A' }}>Wellness Score</span>
              </div>

              {/* Big score circle */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 12 }}>
                <div style={{ position: 'relative', width: 90, height: 90 }}>
                  <svg width={90} height={90} viewBox="0 0 90 90">
                    <circle cx={45} cy={45} r={36} fill="none" stroke="#F1F5F9" strokeWidth={8} />
                    <circle cx={45} cy={45} r={36} fill="none" stroke={`url(#ws-grad)`}
                      strokeWidth={8} strokeLinecap="round"
                      strokeDasharray={`${2 * Math.PI * 36 * (calculatedHealthScore / 100)} ${2 * Math.PI * 36}`}
                      strokeDashoffset={0} transform="rotate(-90 45 45)" />
                    <defs>
                      <linearGradient id="ws-grad" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor={TEAL} />
                        <stop offset="100%" stopColor={GREEN} />
                      </linearGradient>
                    </defs>
                  </svg>
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                    <span style={{ fontSize: 22, fontWeight: 800, color: '#0F172A', fontFamily: ffMono, lineHeight: 1 }}>{calculatedHealthScore}</span>
                    <span style={{ fontSize: 9, color: '#64748B', fontFamily: ffMono, fontWeight: 600 }}>/100</span>
                  </div>
                </div>
                <span style={{ fontSize: 11, fontWeight: 700, color: GREEN, fontFamily: ffMono, marginTop: 6 }}>{healthScoreBadge.toUpperCase()}</span>
              </div>

              {/* Breakdown bars */}
              {[
                { label: 'Demographics & Vitals', value: Math.min(calculatedHealthScore + 4, 100), color: TEAL },
                { label: 'Consultations Active', value: (appointments || []).length > 0 ? 95 : 60, color: CYAN },
                { label: 'Clinical Records', value: (allReports || []).length > 0 ? 100 : 50, color: GREEN },
                { label: 'Treatment Adherence', value: Math.min(calculatedHealthScore + 2, 98), color: AMBER },
              ].map((b) => (
                <div key={b.label} style={{ marginBottom: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ fontSize: 10, color: '#64748B', fontFamily: ffMono, fontWeight: 600 }}>{b.label}</span>
                    <span style={{ fontSize: 10, color: b.color, fontFamily: ffMono, fontWeight: 700 }}>{b.value}%</span>
                  </div>
                  <div style={{ height: 5, borderRadius: 3, background: '#F1F5F9', overflow: 'hidden' }}>
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${b.value}%` }}
                      transition={{ duration: 1, ease: 'easeOut', delay: 0.3 }}
                      style={{ height: '100%', borderRadius: 3, background: b.color }}
                    />
                  </div>
                </div>
              ))}
            </GCard>
          </motion.div>

          {/* Quick Contact */}
          <motion.div variants={fadeUp}>
            <GCard style={{ padding: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <Phone size={15} color={TEAL} />
                <span style={{ fontSize: 11, fontFamily: ffMono, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.15em', color: '#0F172A' }}>Quick Contact</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {/* Emergency */}
                <motion.a
                  href="tel:108"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 10,
                    padding: '9px 12px', borderRadius: 10,
                    background: 'linear-gradient(135deg, #FFF1F2, #FFE4E6)',
                    border: '1px solid #FECDD3', textDecoration: 'none', cursor: 'pointer',
                  }}
                >
                  <div style={{ width: 30, height: 30, borderRadius: 8, background: ROSE, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <ShieldPlus size={14} color="#fff" />
                  </div>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#0F172A' }}>Emergency</div>
                    <div style={{ fontSize: 10, color: '#64748B', fontFamily: ffMono, fontWeight: 600 }}>Call 108 · 24 / 7</div>
                  </div>
                  <Phone size={14} color={ROSE} style={{ marginLeft: 'auto' }} />
                </motion.a>

                {/* Doctor Helpline */}
                <motion.a
                  href="tel:1800-LUNAR"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 10,
                    padding: '9px 12px', borderRadius: 10,
                    background: 'linear-gradient(135deg, #F0FDFA, #CCFBF1)',
                    border: '1px solid #99F6E4', textDecoration: 'none', cursor: 'pointer',
                  }}
                >
                  <div style={{ width: 30, height: 30, borderRadius: 8, background: TEAL, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Stethoscope size={14} color="#fff" />
                  </div>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#0F172A' }}>Doctor Helpline</div>
                    <div style={{ fontSize: 10, color: '#64748B', fontFamily: ffMono, fontWeight: 600 }}>1800-LUNAR · Free</div>
                  </div>
                  <Phone size={14} color={TEAL} style={{ marginLeft: 'auto' }} />
                </motion.a>

                {/* Pharmacy */}
                <motion.a
                  href="tel:1800-PHARMA"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 10,
                    padding: '9px 12px', borderRadius: 10,
                    background: 'linear-gradient(135deg, #FEFCE8, #FEF9C3)',
                    border: '1px solid #FDE68A', textDecoration: 'none', cursor: 'pointer',
                  }}
                >
                  <div style={{ width: 30, height: 30, borderRadius: 8, background: AMBER, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Zap size={14} color="#fff" />
                  </div>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#0F172A' }}>Pharmacy</div>
                    <div style={{ fontSize: 10, color: '#64748B', fontFamily: ffMono, fontWeight: 600 }}>Home delivery · 9AM–9PM</div>
                  </div>
                  <Phone size={14} color={AMBER} style={{ marginLeft: 'auto' }} />
                </motion.a>
              </div>
            </GCard>
          </motion.div>

        </motion.div>
      </div>

      {/* ════════════════════════════════════════════════════════════════════
          ZONE C — Full-Width Interactive Human Body Explorer & Symptom Body Map
         ════════════════════════════════════════════════════════════════════ */}
      <motion.div variants={fadeUp} style={{ width: '100%', maxWidth: '100%', boxSizing: 'border-box' }}>
        <GCard className="anatomy-card-wrapper" style={{ padding: 14, width: '100%' }}>
          <InteractiveAnatomy
            onBookAppointment={handleBookFromTriage}
            onSubmit={handleBodyMapSubmit}
          />
        </GCard>
      </motion.div>

      <HealthVitalsModal
        isOpen={isVitalsModalOpen}
        onClose={() => setIsVitalsModalOpen(false)}
        patient={patient}
        appointments={appointments}
        reports={allReports}
        healthScore={calculatedHealthScore}
        healthScoreBadge={healthScoreBadge}
        onUpdateProfile={updateProfile}
        onBookCheckup={() => setActiveTab('book')}
        onOpenProfile={() => setActiveTab('profile')}
      />
    </motion.div>
  );
};

export default DashboardOverview;
