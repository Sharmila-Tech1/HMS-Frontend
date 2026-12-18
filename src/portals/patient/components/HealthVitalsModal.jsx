import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Heart,
  Activity,
  Scale,
  Ruler,
  Droplets,
  Thermometer,
  Wind,
  Gauge,
  TrendingUp,
  Calendar,
  FileText,
  AlertTriangle,
  Edit3,
  Check,
  ArrowRight,
  User,
  ShieldCheck,
} from 'lucide-react';

const TEAL = '#0D9488';
const TEAL_DARK = '#0F766E';
const CYAN = '#0891B2';
const ROSE = '#E11D48';
const AMBER = '#D97706';
const GREEN = '#059669';
const ff = "'Plus Jakarta Sans', system-ui, sans-serif";
const ffMono = "'Space Grotesk', monospace";

const calculateAge = (dob) => {
  if (!dob) return null;
  const birthDate = new Date(dob);
  if (Number.isNaN(birthDate.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age -= 1;
  }
  return age >= 0 && age < 150 ? age : null;
};

const getBmiMeta = (bmi) => {
  if (!bmi || bmi <= 0) {
    return { label: 'Not Calculated', color: '#64748B', bg: '#F1F5F9', pct: 0 };
  }
  if (bmi < 18.5) {
    return { label: 'Underweight', color: AMBER, bg: '#FEF3C7', pct: Math.max(8, Math.min(24, (bmi / 18.5) * 25)) };
  }
  if (bmi <= 24.9) {
    return { label: 'Normal', color: GREEN, bg: '#D1FAE5', pct: 25 + ((bmi - 18.5) / (24.9 - 18.5)) * 30 };
  }
  if (bmi <= 29.9) {
    return { label: 'Overweight', color: AMBER, bg: '#FEF3C7', pct: 55 + ((bmi - 25) / 5) * 22 };
  }
  return { label: 'Obese', color: ROSE, bg: '#FFE4E6', pct: Math.min(96, 77 + ((bmi - 30) / 10) * 20) };
};

const extractLatestClinicalVitals = (patient, appointments = []) => {
  const fromPatient = patient?.vitals || patient?.Vitals || {};
  const aptWithVitals = (appointments || []).find(
    (a) =>
      a?.vitals ||
      a?.Vitals ||
      a?.bloodPressure ||
      a?.BloodPressure ||
      a?.pulse ||
      a?.Pulse ||
      a?.spo2 ||
      a?.SpO2 ||
      a?.temperature ||
      a?.Temperature
  );
  const fromApt = aptWithVitals?.vitals || aptWithVitals?.Vitals || aptWithVitals || {};

  const pick = (...vals) => {
    for (const v of vals) {
      if (v !== undefined && v !== null && String(v).trim() !== '' && String(v).trim() !== '--') {
        return String(v).trim();
      }
    }
    return null;
  };

  return {
    bp: pick(
      fromPatient.bp,
      fromPatient.bloodPressure,
      patient?.bloodPressure,
      patient?.BloodPressure,
      fromApt.bp,
      fromApt.bloodPressure,
      fromApt.BloodPressure
    ),
    pulse: pick(
      fromPatient.pulse,
      fromPatient.heartRate,
      patient?.pulse,
      patient?.heartRate,
      patient?.Pulse,
      fromApt.pulse,
      fromApt.heartRate,
      fromApt.Pulse
    ),
    spo2: pick(
      fromPatient.spo2,
      fromPatient.SpO2,
      fromPatient.oxygenSaturation,
      patient?.spo2,
      patient?.SpO2,
      fromApt.spo2,
      fromApt.SpO2
    ),
    temp: pick(
      fromPatient.temp,
      fromPatient.temperature,
      patient?.temperature,
      patient?.Temperature,
      fromApt.temp,
      fromApt.temperature,
      fromApt.Temperature
    ),
    recordedDate: aptWithVitals?.date || null,
  };
};

const HealthVitalsModal = ({
  isOpen,
  onClose,
  patient = {},
  appointments = [],
  reports = [],
  healthScore = 70,
  healthScoreBadge = 'Good',
  onUpdateProfile,
  onBookCheckup,
  onOpenProfile,
}) => {
  const [isEditingBody, setIsEditingBody] = useState(false);
  const [heightInput, setHeightInput] = useState('');
  const [weightInput, setWeightInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setHeightInput(patient?.height ? String(patient.height) : '');
      setWeightInput(patient?.weight ? String(patient.weight) : '');
      setIsEditingBody(false);
      setSaveFeedback(null);
    }
  }, [isOpen, patient?.height, patient?.weight]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const patientWeight = parseFloat(patient?.weight) || 0;
  const patientHeight = parseFloat(patient?.height) || 0;
  const patientBmi =
    patientWeight > 0 && patientHeight > 0
      ? parseFloat((patientWeight / Math.pow(patientHeight / 100, 2)).toFixed(1))
      : 0;
  const bmiMeta = getBmiMeta(patientBmi);
  const age = calculateAge(patient?.dob || patient?.dateOfBirth);
  const clinicalVitals = useMemo(
    () => extractLatestClinicalVitals(patient, appointments),
    [patient, appointments]
  );

  const scoreColor = healthScore >= 85 ? GREEN : healthScore >= 70 ? TEAL : AMBER;

  const scoreFactors = [
    {
      label: 'Profile & Contact',
      done: Boolean((patient?.firstName || patient?.fullName) && patient?.phone),
      pts: '+10',
    },
    {
      label: 'Date of Birth',
      done: Boolean(patient?.dob || patient?.dateOfBirth),
      pts: '+5',
    },
    {
      label: 'Blood Group',
      done: Boolean(patient?.bloodGroup && patient.bloodGroup !== 'Not Tested'),
      pts: '+5',
    },
    {
      label: 'Height & Weight',
      done: Boolean(patientWeight > 0 && patientHeight > 0),
      pts: '+10',
    },
    {
      label: 'Clinical Records & Labs',
      done: (reports || []).length > 0,
      pts: '+35',
    },
    {
      label: 'Doctor Consultations',
      done: (appointments || []).some(a => String(a.status || '').toLowerCase() !== 'cancelled'),
      pts: '+25',
    },
  ];

  const handleSaveMeasurements = async (e) => {
    e.preventDefault();
    if (!onUpdateProfile) return;

    const parsedHeight = heightInput.trim() === '' ? null : parseFloat(heightInput);
    const parsedWeight = weightInput.trim() === '' ? null : parseFloat(weightInput);

    if (parsedHeight !== null && (Number.isNaN(parsedHeight) || parsedHeight < 30 || parsedHeight > 260)) {
      setSaveFeedback({ type: 'error', text: 'Please enter a valid height between 30 and 260 cm.' });
      return;
    }
    if (parsedWeight !== null && (Number.isNaN(parsedWeight) || parsedWeight < 2 || parsedWeight > 350)) {
      setSaveFeedback({ type: 'error', text: 'Please enter a valid weight between 2 and 350 kg.' });
      return;
    }

    setIsSaving(true);
    setSaveFeedback(null);
    try {
      await onUpdateProfile({
        ...patient,
        height: parsedHeight,
        weight: parsedWeight,
      });
      setIsEditingBody(false);
      setSaveFeedback({ type: 'success', text: 'Height & weight vitals updated.' });
    } catch (err) {
      setSaveFeedback({
        type: 'error',
        text: err?.message || 'Could not update measurements. Please try again.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (typeof document === 'undefined') return null;

  const modalContent = (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="health-vitals-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="health-vitals-modal-title"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            overflowY: 'auto',
            fontFamily: ff,
          }}
        >
          <motion.div
            key="health-vitals-dialog"
            initial={{ opacity: 0, scale: 0.95, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 680,
              maxHeight: '90vh',
              background: '#FFFFFF',
              borderRadius: 22,
              border: '1px solid #E2E8F0',
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.22)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            {/* ── Header ── */}
            <div
              style={{
                padding: '18px 22px',
                background: 'linear-gradient(135deg, #F0FDFA 0%, #F8FAFC 60%, #ECFDF5 100%)',
                borderBottom: '1px solid #E2E8F0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexShrink: 0,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 12,
                    background: `linear-gradient(135deg, ${TEAL}, ${GREEN})`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 4px 12px rgba(13, 148, 136, 0.28)',
                    flexShrink: 0,
                  }}
                >
                  <Heart size={20} color="#FFFFFF" fill="#FFFFFF" />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 9.5,
                      fontFamily: ffMono,
                      fontWeight: 700,
                      letterSpacing: '0.16em',
                      textTransform: 'uppercase',
                      color: TEAL,
                    }}
                  >
                    Patient Health Summary
                  </div>
                  <h2
                    id="health-vitals-modal-title"
                    style={{
                      margin: 0,
                      fontSize: 18,
                      fontWeight: 800,
                      color: '#0F172A',
                      lineHeight: 1.2,
                    }}
                  >
                    Health Vitals &amp; Biometrics
                  </h2>
                  <div
                    style={{
                      fontSize: 11.5,
                      color: '#64748B',
                      marginTop: 2,
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <span style={{ fontWeight: 700, color: '#334155' }}>
                      {patient?.fullName || patient?.firstName || 'Patient'}
                    </span>
                    <span>·</span>
                    <span style={{ fontFamily: ffMono, fontSize: 11 }}>
                      {patient?.id || 'PAT-PENDING'}
                    </span>
                    {age !== null && (
                      <>
                        <span>·</span>
                        <span>{age} yrs</span>
                      </>
                    )}
                    {patient?.gender && (
                      <>
                        <span>·</span>
                        <span>{patient.gender}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close health vitals modal"
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  border: '1px solid #E2E8F0',
                  background: '#FFFFFF',
                  color: '#64748B',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                <X size={17} />
              </button>
            </div>

            {/* ── Scrollable Body ── */}
            <div
              style={{
                padding: '18px 22px',
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 18,
              }}
            >
              {/* Health Score Banner */}
              <div
                style={{
                  borderRadius: 16,
                  padding: '16px 18px',
                  background: 'linear-gradient(135deg, #F8FAFC 0%, #F0FDFA 100%)',
                  border: '1px solid #CCFBF1',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 16,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{ position: 'relative', width: 70, height: 70, flexShrink: 0 }}>
                    <svg width={70} height={70} viewBox="0 0 70 70">
                      <circle cx={35} cy={35} r={28} fill="none" stroke="#E2E8F0" strokeWidth={6} />
                      <circle
                        cx={35}
                        cy={35}
                        r={28}
                        fill="none"
                        stroke={scoreColor}
                        strokeWidth={6}
                        strokeLinecap="round"
                        strokeDasharray={`${2 * Math.PI * 28 * (healthScore / 100)} ${2 * Math.PI * 28}`}
                        transform="rotate(-90 35 35)"
                      />
                    </svg>
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <span
                        style={{
                          fontSize: 18,
                          fontWeight: 800,
                          color: '#0F172A',
                          fontFamily: ffMono,
                          lineHeight: 1,
                        }}
                      >
                        {healthScore}
                      </span>
                      <span style={{ fontSize: 8.5, color: '#64748B', fontFamily: ffMono, fontWeight: 700 }}>
                        /100
                      </span>
                    </div>
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 14, fontWeight: 800, color: '#0F172A' }}>
                        Overall Health Score
                      </span>
                      <span
                        style={{
                          fontSize: 10,
                          fontFamily: ffMono,
                          fontWeight: 700,
                          color: scoreColor,
                          background: `${scoreColor}15`,
                          border: `1px solid ${scoreColor}30`,
                          padding: '2px 8px',
                          borderRadius: 999,
                          textTransform: 'uppercase',
                        }}
                      >
                        {healthScoreBadge}
                      </span>
                    </div>
                    <p style={{ margin: '4px 0 0', fontSize: 12, color: '#64748B', lineHeight: 1.4 }}>
                      Based on your recorded vitals, medical identifiers, and clinical records.
                    </p>
                  </div>
                </div>

                {/* Compact score checklist */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {scoreFactors.map((item) => (
                    <span
                      key={item.label}
                      style={{
                        fontSize: 10,
                        fontFamily: ffMono,
                        fontWeight: 600,
                        padding: '3px 8px',
                        borderRadius: 8,
                        background: item.done ? '#ECFDF5' : '#F1F5F9',
                        color: item.done ? '#047857' : '#64748B',
                        border: `1px solid ${item.done ? '#A7F3D0' : '#E2E8F0'}`,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <span>{item.done ? '✓' : '○'}</span>
                      <span>{item.label}</span>
                    </span>
                  ))}
                </div>
              </div>

              {/* Body & Biometric Vitals */}
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    marginBottom: 10,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Activity size={14} color={TEAL} />
                    <span
                      style={{
                        fontSize: 10.5,
                        fontFamily: ffMono,
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.14em',
                        color: '#0F172A',
                      }}
                    >
                      Body &amp; Biometric Vitals
                    </span>
                  </div>
                  {onUpdateProfile && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingBody((prev) => !prev);
                        setSaveFeedback(null);
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        fontSize: 10.5,
                        fontFamily: ffMono,
                        fontWeight: 700,
                        color: TEAL,
                        background: '#F0FDFA',
                        border: '1px solid #CCFBF1',
                        borderRadius: 8,
                        padding: '4px 10px',
                        cursor: 'pointer',
                      }}
                    >
                      <Edit3 size={12} />
                      {isEditingBody ? 'Cancel' : 'Update Height & Weight'}
                    </button>
                  )}
                </div>

                {saveFeedback && (
                  <div
                    style={{
                      marginBottom: 10,
                      padding: '8px 12px',
                      borderRadius: 10,
                      fontSize: 12,
                      fontWeight: 600,
                      background: saveFeedback.type === 'success' ? '#ECFDF5' : '#FFF1F2',
                      border: `1px solid ${saveFeedback.type === 'success' ? '#A7F3D0' : '#FECDD3'}`,
                      color: saveFeedback.type === 'success' ? '#047857' : '#BE123C',
                    }}
                  >
                    {saveFeedback.text}
                  </div>
                )}

                {isEditingBody && (
                  <form
                    onSubmit={handleSaveMeasurements}
                    style={{
                      marginBottom: 12,
                      padding: 12,
                      borderRadius: 12,
                      background: '#F8FAFC',
                      border: '1px solid #CBD5E1',
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                      gap: 10,
                      alignItems: 'end',
                    }}
                  >
                    <div>
                      <label
                        htmlFor="vitals-weight-input"
                        style={{
                          display: 'block',
                          fontSize: 10,
                          fontFamily: ffMono,
                          fontWeight: 700,
                          color: '#475569',
                          textTransform: 'uppercase',
                          marginBottom: 4,
                        }}
                      >
                        Weight (kg)
                      </label>
                      <input
                        id="vitals-weight-input"
                        type="number"
                        step="0.1"
                        min="2"
                        max="350"
                        value={weightInput}
                        onChange={(e) => setWeightInput(e.target.value)}
                        placeholder="e.g. 68"
                        style={{
                          width: '100%',
                          padding: '8px 10px',
                          borderRadius: 8,
                          border: '1px solid #CBD5E1',
                          background: '#FFFFFF',
                          fontSize: 13,
                          color: '#0F172A',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="vitals-height-input"
                        style={{
                          display: 'block',
                          fontSize: 10,
                          fontFamily: ffMono,
                          fontWeight: 700,
                          color: '#475569',
                          textTransform: 'uppercase',
                          marginBottom: 4,
                        }}
                      >
                        Height (cm)
                      </label>
                      <input
                        id="vitals-height-input"
                        type="number"
                        step="0.1"
                        min="30"
                        max="260"
                        value={heightInput}
                        onChange={(e) => setHeightInput(e.target.value)}
                        placeholder="e.g. 172"
                        style={{
                          width: '100%',
                          padding: '8px 10px',
                          borderRadius: 8,
                          border: '1px solid #CBD5E1',
                          background: '#FFFFFF',
                          fontSize: 13,
                          color: '#0F172A',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isSaving}
                      style={{
                        height: 36,
                        borderRadius: 8,
                        border: 'none',
                        background: `linear-gradient(135deg, ${TEAL}, ${TEAL_DARK})`,
                        color: '#FFFFFF',
                        fontSize: 11.5,
                        fontFamily: ffMono,
                        fontWeight: 700,
                        cursor: isSaving ? 'wait' : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        opacity: isSaving ? 0.7 : 1,
                      }}
                    >
                      <Check size={14} />
                      {isSaving ? 'Saving...' : 'Save Vitals'}
                    </button>
                  </form>
                )}

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                    gap: 10,
                  }}
                >
                  {[
                    {
                      label: 'Weight',
                      value: patientWeight > 0 ? `${patientWeight}` : '--',
                      unit: patientWeight > 0 ? 'kg' : 'Not recorded',
                      color: AMBER,
                      icon: Scale,
                      badge: patientWeight > 0 ? 'Recorded' : 'Missing',
                    },
                    {
                      label: 'Height',
                      value: patientHeight > 0 ? `${patientHeight}` : '--',
                      unit: patientHeight > 0 ? 'cm' : 'Not recorded',
                      color: CYAN,
                      icon: Ruler,
                      badge: patientHeight > 0 ? 'Recorded' : 'Missing',
                    },
                    {
                      label: 'BMI Index',
                      value: patientBmi > 0 ? `${patientBmi}` : '--',
                      unit: patientBmi > 0 ? 'kg/m²' : 'Needs height & weight',
                      color: bmiMeta.color,
                      icon: TrendingUp,
                      badge: bmiMeta.label,
                    },
                    {
                      label: 'Blood Group',
                      value: patient?.bloodGroup && patient.bloodGroup !== 'Not Tested' ? patient.bloodGroup : '--',
                      unit: patient?.bloodGroup && patient.bloodGroup !== 'Not Tested' ? 'Verified type' : 'Not tested',
                      color: ROSE,
                      icon: Droplets,
                      badge: patient?.bloodGroup && patient.bloodGroup !== 'Not Tested' ? 'On File' : 'Pending',
                    },
                  ].map((v) => {
                    const Icon = v.icon;
                    return (
                      <div
                        key={v.label}
                        style={{
                          padding: '12px 14px',
                          borderRadius: 14,
                          background: '#F8FAFC',
                          border: '1px solid #E2E8F0',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                          <div
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: 8,
                              background: `${v.color}16`,
                              border: `1px solid ${v.color}30`,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Icon size={14} color={v.color} />
                          </div>
                          <span
                            style={{
                              fontSize: 9,
                              fontFamily: ffMono,
                              fontWeight: 700,
                              color: v.color,
                              background: `${v.color}14`,
                              padding: '2px 7px',
                              borderRadius: 999,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {v.badge}
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
                          <span style={{ fontSize: 22, fontWeight: 800, color: '#0F172A', fontFamily: ffMono, lineHeight: 1 }}>
                            {v.value}
                          </span>
                          <span style={{ fontSize: 10.5, color: '#64748B', fontWeight: 600 }}>{v.unit}</span>
                        </div>
                        <div style={{ fontSize: 11, fontWeight: 600, color: '#475569' }}>{v.label}</div>
                      </div>
                    );
                  })}
                </div>

                {/* Visual BMI scale when BMI is available */}
                {patientBmi > 0 && (
                  <div
                    style={{
                      marginTop: 10,
                      padding: '10px 12px',
                      borderRadius: 12,
                      background: '#F8FAFC',
                      border: '1px solid #E2E8F0',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontFamily: ffMono, color: '#64748B', marginBottom: 6 }}>
                      <span>Underweight (&lt;18.5)</span>
                      <span style={{ color: GREEN, fontWeight: 700 }}>Normal (18.5–24.9)</span>
                      <span>Overweight (25–29.9)</span>
                      <span>Obese (30+)</span>
                    </div>
                    <div style={{ position: 'relative', height: 7, borderRadius: 999, background: 'linear-gradient(90deg, #F59E0B 0%, #10B981 30%, #10B981 55%, #F59E0B 72%, #E11D48 100%)' }}>
                      <div
                        style={{
                          position: 'absolute',
                          top: '50%',
                          left: `${bmiMeta.pct}%`,
                          transform: 'translate(-50%, -50%)',
                          width: 14,
                          height: 14,
                          borderRadius: '50%',
                          background: '#0F172A',
                          border: '2.5px solid #FFFFFF',
                          boxShadow: '0 2px 6px rgba(15,23,42,0.35)',
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Clinical Triage Vitals */}
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 10,
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <ShieldCheck size={14} color={CYAN} />
                    <span
                      style={{
                        fontSize: 10.5,
                        fontFamily: ffMono,
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.14em',
                        color: '#0F172A',
                      }}
                    >
                      Clinical Triage Vitals
                    </span>
                  </div>
                  <span style={{ fontSize: 10, fontFamily: ffMono, color: '#64748B' }}>
                    {clinicalVitals.recordedDate
                      ? `Last recorded: ${clinicalVitals.recordedDate}`
                      : 'Updated at clinic checkups'}
                  </span>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                    gap: 10,
                  }}
                >
                  {[
                    {
                      label: 'Blood Pressure',
                      value: clinicalVitals.bp,
                      refRange: 'Normal: 90/60–120/80 mmHg',
                      color: ROSE,
                      icon: Gauge,
                    },
                    {
                      label: 'Heart Rate',
                      value: clinicalVitals.pulse,
                      refRange: 'Normal: 60–100 bpm',
                      color: TEAL,
                      icon: Heart,
                    },
                    {
                      label: 'Oxygen (SpO₂)',
                      value: clinicalVitals.spo2,
                      refRange: 'Normal: 95–100%',
                      color: CYAN,
                      icon: Wind,
                    },
                    {
                      label: 'Temperature',
                      value: clinicalVitals.temp,
                      refRange: 'Normal: 97.0–99.0 °F',
                      color: AMBER,
                      icon: Thermometer,
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.label}
                        style={{
                          padding: '11px 12px',
                          borderRadius: 12,
                          background: '#FFFFFF',
                          border: '1px solid #E2E8F0',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                          <Icon size={13} color={item.color} />
                          <span style={{ fontSize: 11, fontWeight: 700, color: '#334155' }}>
                            {item.label}
                          </span>
                        </div>
                        <div
                          style={{
                            fontSize: item.value ? 16 : 12.5,
                            fontWeight: item.value ? 800 : 600,
                            color: item.value ? '#0F172A' : '#94A3B8',
                            fontFamily: item.value ? ffMono : ff,
                            marginBottom: 4,
                          }}
                        >
                          {item.value || 'Not Recorded'}
                        </div>
                        <div style={{ fontSize: 9.5, fontFamily: ffMono, color: '#64748B' }}>
                          {item.refRange}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Clinical Activity & Alerts */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: 10,
                }}
              >
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: 14,
                    background: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                    <AlertTriangle size={13} color={ROSE} />
                    <span
                      style={{
                        fontSize: 10,
                        fontFamily: ffMono,
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.12em',
                        color: '#0F172A',
                      }}
                    >
                      Allergies &amp; Conditions
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {(patient?.allergies || []).length > 0 ? (
                      patient.allergies.map((a) => (
                        <span
                          key={a}
                          style={{
                            fontSize: 10.5,
                            fontFamily: ffMono,
                            fontWeight: 700,
                            color: ROSE,
                            background: '#FFF1F2',
                            border: '1px solid #FECDD3',
                            borderRadius: 999,
                            padding: '2px 9px',
                          }}
                        >
                          {a}
                        </span>
                      ))
                    ) : (
                      <span style={{ fontSize: 12, color: '#64748B' }}>No known allergies recorded</span>
                    )}
                    {(patient?.chronicConditions || []).map((c) => (
                      <span
                        key={c}
                        style={{
                          fontSize: 10.5,
                          fontFamily: ffMono,
                          fontWeight: 700,
                          color: AMBER,
                          background: '#FFFBEB',
                          border: '1px solid #FDE68A',
                          borderRadius: 999,
                          padding: '2px 9px',
                        }}
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                </div>

                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: 14,
                    background: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-around',
                    gap: 10,
                  }}
                >
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5, color: TEAL }}>
                      <Calendar size={14} />
                      <span style={{ fontSize: 18, fontWeight: 800, color: '#0F172A', fontFamily: ffMono }}>
                        {(appointments || []).length}
                      </span>
                    </div>
                    <div style={{ fontSize: 10, color: '#64748B', fontFamily: ffMono, fontWeight: 600 }}>
                      Clinic Visits
                    </div>
                  </div>
                  <div style={{ width: 1, height: 32, background: '#E2E8F0' }} />
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5, color: CYAN }}>
                      <FileText size={14} />
                      <span style={{ fontSize: 18, fontWeight: 800, color: '#0F172A', fontFamily: ffMono }}>
                        {(reports || []).length}
                      </span>
                    </div>
                    <div style={{ fontSize: 10, color: '#64748B', fontFamily: ffMono, fontWeight: 600 }}>
                      Lab Reports
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* ── Footer ── */}
            <div
              style={{
                padding: '14px 22px',
                borderTop: '1px solid #E2E8F0',
                background: '#F8FAFC',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
                flexShrink: 0,
              }}
            >
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onOpenProfile) onOpenProfile();
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '9px 14px',
                  borderRadius: 10,
                  border: '1px solid #E2E8F0',
                  background: '#FFFFFF',
                  color: '#334155',
                  fontSize: 11.5,
                  fontFamily: ffMono,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <User size={13} color={TEAL} />
                Medical Profile
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button
                  type="button"
                  onClick={onClose}
                  style={{
                    padding: '9px 16px',
                    borderRadius: 10,
                    border: '1px solid #E2E8F0',
                    background: '#FFFFFF',
                    color: '#475569',
                    fontSize: 11.5,
                    fontFamily: ffMono,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    if (onBookCheckup) onBookCheckup();
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '9px 16px',
                    borderRadius: 10,
                    border: 'none',
                    background: `linear-gradient(135deg, ${TEAL}, ${TEAL_DARK})`,
                    color: '#FFFFFF',
                    fontSize: 11.5,
                    fontFamily: ffMono,
                    fontWeight: 700,
                    cursor: 'pointer',
                    boxShadow: '0 3px 10px rgba(13, 148, 136, 0.28)',
                  }}
                >
                  Book Checkup
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return createPortal(modalContent, document.body);
};

export default HealthVitalsModal;
