/**
 * BodyMapModule.jsx
 * ─────────────────────────────────────────────────────────────────────────────
 * Interactive body-region symptom reporter for the Lunar Health Patient Portal.
 *
 * Architecture:
 *  • Inline SVG body silhouette (neutral, gender-neutral) with ~12 clickable regions.
 *  • Front / Back toggle — both views use the same region-to-symptom mapping.
 *  • Each region is a <path>/<g> with data-region="..." — no coordinate overlays.
 *  • Symptom panel opens on region click/keyboard activation.
 *  • Keyboard-accessible dropdown fallback (WCAG AA).
 *  • Output object matches the agreed data contract:
 *      { regions: [{ region, symptoms, notes }] }
 *  • No external libraries. Pure CSS animations via inline <style> tag.
 *  • prefers-reduced-motion respected on all pulse/glow animations.
 *
 * STUB NOTE: symptom picklists below are medically plausible stubs.
 * Replace with clinically validated lists before production deployment.
 *
 * getTriageSuggestion(input) is defined here as a single shared function
 * that accepts EITHER this structured region object OR a free-text string,
 * so the same pipeline serves both the body-map and any future chat widget.
 */

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { X, ChevronDown, RotateCcw, Send, AlertCircle, CheckCircle2, Keyboard } from 'lucide-react';

// ─── Constants ────────────────────────────────────────────────────────────────
const PRIMARY = '#0D9488';
const PRIMARY_DARK = '#0F766E';
const HIGHLIGHT = '#0D9488';
const HIGHLIGHT_LIGHT = '#CCFBF1';
const DANGER = '#E11D48';
const WARNING = '#D97706';
const ff = "'Plus Jakarta Sans', system-ui, sans-serif";

// ─── Region → Symptom Mapping ─────────────────────────────────────────────────
// STUB: Replace symptom arrays with clinically validated data before production.
const REGION_SYMPTOMS = {
  head: {
    label: 'Head',
    emoji: '🧠',
    symptoms: ['Headache', 'Dizziness', 'Blurred vision', 'Ringing in ears', 'Fainting', 'Confusion', 'Sensitivity to light'],
  },
  neck: {
    label: 'Neck',
    emoji: '🫀',
    symptoms: ['Stiffness', 'Pain / soreness', 'Swollen glands', 'Difficulty swallowing', 'Lump or mass'],
  },
  chest: {
    label: 'Chest',
    emoji: '❤️',
    symptoms: ['Chest pain', 'Tightness', 'Shortness of breath', 'Palpitations', 'Pressure / heaviness', 'Cough'],
  },
  abdomen: {
    label: 'Abdomen',
    emoji: '🫁',
    symptoms: ['Cramping', 'Nausea', 'Bloating', 'Vomiting', 'Diarrhea', 'Constipation', 'Sharp pain'],
  },
  pelvis: {
    label: 'Pelvis / Groin',
    emoji: '🦴',
    symptoms: ['Pelvic pain', 'Groin pain', 'Urinary discomfort', 'Frequent urination', 'Swelling'],
  },
  upper_back: {
    label: 'Upper Back',
    emoji: '🦴',
    symptoms: ['Upper back pain', 'Muscle stiffness', 'Burning sensation', 'Spasms', 'Radiating pain'],
  },
  lower_back: {
    label: 'Lower Back',
    emoji: '🦴',
    symptoms: ['Lower back pain', 'Sciatica-type pain', 'Stiffness', 'Pain on movement', 'Radiating to legs'],
  },
  left_arm: {
    label: 'Left Arm',
    emoji: '💪',
    symptoms: ['Numbness', 'Tingling', 'Weakness', 'Pain', 'Swelling', 'Limited movement'],
  },
  right_arm: {
    label: 'Right Arm',
    emoji: '💪',
    symptoms: ['Numbness', 'Tingling', 'Weakness', 'Pain', 'Swelling', 'Limited movement'],
  },
  left_hand: {
    label: 'Left Hand / Wrist',
    emoji: '🖐️',
    symptoms: ['Joint pain', 'Swelling', 'Stiffness', 'Numbness', 'Weakness', 'Clicking joint'],
  },
  right_hand: {
    label: 'Right Hand / Wrist',
    emoji: '🖐️',
    symptoms: ['Joint pain', 'Swelling', 'Stiffness', 'Numbness', 'Weakness', 'Clicking joint'],
  },
  left_leg: {
    label: 'Left Leg',
    emoji: '🦵',
    symptoms: ['Leg pain', 'Cramps', 'Swelling / edema', 'Numbness', 'Weakness', 'Heaviness'],
  },
  right_leg: {
    label: 'Right Leg',
    emoji: '🦵',
    symptoms: ['Leg pain', 'Cramps', 'Swelling / edema', 'Numbness', 'Weakness', 'Heaviness'],
  },
  left_foot: {
    label: 'Left Foot / Ankle',
    emoji: '🦶',
    symptoms: ['Left foot pain', 'Left ankle swelling', 'Joint stiffness', 'Numbness', 'Burning', 'Sprain / twisting', 'Balance issues'],
  },
  right_foot: {
    label: 'Right Foot / Ankle',
    emoji: '🦶',
    symptoms: ['Right foot pain', 'Right ankle swelling', 'Joint stiffness', 'Numbness', 'Burning', 'Sprain / twisting', 'Balance issues'],
  },
  feet: {
    label: 'Feet / Ankles (Both)',
    emoji: '🦶',
    symptoms: ['Foot pain', 'Ankle swelling', 'Joint stiffness', 'Numbness', 'Burning', 'Balance issues'],
  },
};

// ─── Shared Triage Function ───────────────────────────────────────────────────
/**
 * getTriageSuggestion(input)
 *
 * Accepts EITHER:
 *   • A structured body-map object: { regions: [{ region, symptoms, notes }] }
 *   • A free-text string: "I have chest pain and shortness of breath"
 *
 * Returns a triage suggestion object. This is currently a STUB — replace the
 * body of this function with a real AI/NLP call before production.
 *
 * STUB NOTE: The urgency logic below is a rule-based approximation only.
 */
function getTriageSuggestion(input) {
  // Normalise input into a flat symptom list for rule matching
  let allSymptoms = [];
  let regionList = [];

  if (typeof input === 'string') {
    allSymptoms = [input.toLowerCase()];
    regionList = [{ region: 'general', symptoms: [input], notes: '' }];
  } else if (input?.regions) {
    regionList = input.regions;
    allSymptoms = input.regions.flatMap((r) =>
      r.symptoms.map((s) => s.toLowerCase()).concat(r.notes ? [r.notes.toLowerCase()] : [])
    );
  }

  // Rule-based urgency (STUB — replace with AI inference)
  const EMERGENCY_KEYWORDS = ['chest pain', 'tightness', 'shortness of breath', 'palpitations', 'fainting', 'confusion', 'pressure'];
  const URGENT_KEYWORDS = ['vomiting', 'swelling', 'radiating', 'numbness', 'weakness', 'sciatica'];

  const isEmergency = allSymptoms.some((s) => EMERGENCY_KEYWORDS.some((k) => s.includes(k)));
  const isUrgent = !isEmergency && allSymptoms.some((s) => URGENT_KEYWORDS.some((k) => s.includes(k)));

  const urgency = isEmergency ? 'emergency' : isUrgent ? 'urgent' : 'routine';

  const suggestions = {
    emergency: {
      urgency: 'emergency',
      label: 'Seek Immediate Care',
      color: DANGER,
      message:
        'Your reported symptoms may indicate a serious condition requiring immediate medical attention. Please go to the nearest emergency department or call emergency services (911) now.',
      recommendation: 'Emergency Department — Immediate',
      icon: '🚨',
    },
    urgent: {
      urgency: 'urgent',
      label: 'Schedule Within 24–48 Hours',
      color: WARNING,
      message:
        'Your symptoms suggest you should be seen by a doctor soon. Please book an appointment or contact the clinic to discuss same-day or next-day availability.',
      recommendation: 'Priority Outpatient Consultation',
      icon: '⚠️',
    },
    routine: {
      urgency: 'routine',
      label: 'Schedule a Routine Appointment',
      color: PRIMARY,
      message:
        'Based on your reported symptoms, a routine consultation is recommended. Book at your convenience within the next 1–2 weeks.',
      recommendation: 'Routine OPD Consultation',
      icon: '📋',
    },
  };

  return {
    ...suggestions[urgency],
    regions: regionList,
    timestamp: new Date().toISOString(),
  };
}

// ─── SVG Body — Front View ────────────────────────────────────────────────────
const FrontBodySVG = ({ selectedRegions, onRegionClick }) => (
  <svg
    viewBox="0 0 200 440"
    aria-label="Body diagram front view — click a region to report symptoms"
    role="img"
    style={{ width: '100%', maxWidth: 165 }}
  >
    {/* ── Head ── */}
    <g
      data-region="head"
      tabIndex={0}
      role="button"
      aria-label="Head region"
      aria-pressed={selectedRegions.includes('head')}
      onClick={() => onRegionClick('head')}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onRegionClick('head')}
      style={{ cursor: 'pointer', outline: 'none' }}
    >
      {/* Neck */}
      <rect x="88" y="77" width="24" height="20" rx="6"
        className={`body-region ${selectedRegions.includes('head') ? 'region-selected' : ''}`}
        data-region="head"
      />
      {/* Head ellipse */}
      <ellipse cx="100" cy="50" rx="32" ry="38"
        className={`body-region ${selectedRegions.includes('head') ? 'region-selected' : ''}`}
        data-region="head"
      />
      {/* Face details — non-interactive */}
      <ellipse cx="89" cy="46" rx="4" ry="5" fill="rgba(255,255,255,0.35)" />
      <ellipse cx="111" cy="46" rx="4" ry="5" fill="rgba(255,255,255,0.35)" />
      <path d="M93 60 Q100 66 107 60" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" fill="none" strokeLinecap="round" />
    </g>

    {/* ── Neck (separate region) ── */}
    <g
      data-region="neck"
      tabIndex={0}
      role="button"
      aria-label="Neck region"
      aria-pressed={selectedRegions.includes('neck')}
      onClick={() => onRegionClick('neck')}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onRegionClick('neck')}
      style={{ cursor: 'pointer', outline: 'none' }}
    >
      <rect x="88" y="88" width="24" height="18" rx="6"
        className={`body-region ${selectedRegions.includes('neck') ? 'region-selected' : ''}`}
        data-region="neck"
      />
    </g>

    {/* ── Torso shell ── */}
    {/* Left arm */}
    <g
      data-region="left_arm"
      tabIndex={0}
      role="button"
      aria-label="Left arm region"
      aria-pressed={selectedRegions.includes('left_arm')}
      onClick={() => onRegionClick('left_arm')}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onRegionClick('left_arm')}
      style={{ cursor: 'pointer', outline: 'none' }}
    >
      <path d="M58 108 Q42 115 38 165 Q36 185 44 190 Q52 195 58 185 Q62 170 66 150 Q70 130 74 108 Z"
        className={`body-region ${selectedRegions.includes('left_arm') ? 'region-selected' : ''}`}
        data-region="left_arm"
      />
    </g>

    {/* Right arm */}
    <g
      data-region="right_arm"
      tabIndex={0}
      role="button"
      aria-label="Right arm region"
      aria-pressed={selectedRegions.includes('right_arm')}
      onClick={() => onRegionClick('right_arm')}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onRegionClick('right_arm')}
      style={{ cursor: 'pointer', outline: 'none' }}
    >
      <path d="M142 108 Q158 115 162 165 Q164 185 156 190 Q148 195 142 185 Q138 170 134 150 Q130 130 126 108 Z"
        className={`body-region ${selectedRegions.includes('right_arm') ? 'region-selected' : ''}`}
        data-region="right_arm"
      />
    </g>

    {/* Left hand */}
    <g
      data-region="left_hand"
      tabIndex={0}
      role="button"
      aria-label="Left hand and wrist region"
      aria-pressed={selectedRegions.includes('left_hand')}
      onClick={() => onRegionClick('left_hand')}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onRegionClick('left_hand')}
      style={{ cursor: 'pointer', outline: 'none' }}
    >
      <ellipse cx="44" cy="205" rx="14" ry="20"
        className={`body-region ${selectedRegions.includes('left_hand') ? 'region-selected' : ''}`}
        data-region="left_hand"
      />
    </g>

    {/* Right hand */}
    <g
      data-region="right_hand"
      tabIndex={0}
      role="button"
      aria-label="Right hand and wrist region"
      aria-pressed={selectedRegions.includes('right_hand')}
      onClick={() => onRegionClick('right_hand')}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onRegionClick('right_hand')}
      style={{ cursor: 'pointer', outline: 'none' }}
    >
      <ellipse cx="156" cy="205" rx="14" ry="20"
        className={`body-region ${selectedRegions.includes('right_hand') ? 'region-selected' : ''}`}
        data-region="right_hand"
      />
    </g>

    {/* Chest */}
    <g
      data-region="chest"
      tabIndex={0}
      role="button"
      aria-label="Chest region"
      aria-pressed={selectedRegions.includes('chest')}
      onClick={() => onRegionClick('chest')}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onRegionClick('chest')}
      style={{ cursor: 'pointer', outline: 'none' }}
    >
      <path d="M72 106 Q100 100 128 106 L130 172 Q100 178 70 172 Z"
        className={`body-region ${selectedRegions.includes('chest') ? 'region-selected' : ''}`}
        data-region="chest"
      />
      {/* Chest cross-hatch line detail */}
      <line x1="100" y1="114" x2="100" y2="170" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
    </g>

    {/* Abdomen */}
    <g
      data-region="abdomen"
      tabIndex={0}
      role="button"
      aria-label="Abdomen region"
      aria-pressed={selectedRegions.includes('abdomen')}
      onClick={() => onRegionClick('abdomen')}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onRegionClick('abdomen')}
      style={{ cursor: 'pointer', outline: 'none' }}
    >
      <path d="M70 172 Q100 178 130 172 L128 230 Q100 238 72 230 Z"
        className={`body-region ${selectedRegions.includes('abdomen') ? 'region-selected' : ''}`}
        data-region="abdomen"
      />
    </g>

    {/* Pelvis */}
    <g
      data-region="pelvis"
      tabIndex={0}
      role="button"
      aria-label="Pelvis and groin region"
      aria-pressed={selectedRegions.includes('pelvis')}
      onClick={() => onRegionClick('pelvis')}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onRegionClick('pelvis')}
      style={{ cursor: 'pointer', outline: 'none' }}
    >
      <path d="M72 230 Q100 238 128 230 L124 268 Q100 278 76 268 Z"
        className={`body-region ${selectedRegions.includes('pelvis') ? 'region-selected' : ''}`}
        data-region="pelvis"
      />
    </g>

    {/* Left leg */}
    <g
      data-region="left_leg"
      tabIndex={0}
      role="button"
      aria-label="Left leg region"
      aria-pressed={selectedRegions.includes('left_leg')}
      onClick={() => onRegionClick('left_leg')}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onRegionClick('left_leg')}
      style={{ cursor: 'pointer', outline: 'none' }}
    >
      <path d="M76 268 Q83 270 88 272 L84 370 Q80 380 72 380 Q64 380 64 370 Z"
        className={`body-region ${selectedRegions.includes('left_leg') ? 'region-selected' : ''}`}
        data-region="left_leg"
      />
    </g>

    {/* Right leg */}
    <g
      data-region="right_leg"
      tabIndex={0}
      role="button"
      aria-label="Right leg region"
      aria-pressed={selectedRegions.includes('right_leg')}
      onClick={() => onRegionClick('right_leg')}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onRegionClick('right_leg')}
      style={{ cursor: 'pointer', outline: 'none' }}
    >
      <path d="M124 268 Q117 270 112 272 L116 370 Q120 380 128 380 Q136 380 136 370 Z"
        className={`body-region ${selectedRegions.includes('right_leg') ? 'region-selected' : ''}`}
        data-region="right_leg"
      />
    </g>

    {/* Left Foot / Ankle */}
    <g
      data-region="left_foot"
      tabIndex={0}
      role="button"
      aria-label="Left foot and ankle region"
      aria-pressed={selectedRegions.includes('left_foot') || selectedRegions.includes('feet')}
      onClick={() => onRegionClick('left_foot')}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onRegionClick('left_foot')}
      style={{ cursor: 'pointer', outline: 'none' }}
    >
      <ellipse cx="74" cy="400" rx="16" ry="22"
        className={`body-region ${selectedRegions.includes('left_foot') || selectedRegions.includes('feet') ? 'region-selected' : ''}`}
        data-region="left_foot"
      />
      <text x="74" y="403" textAnchor="middle" fontSize="5.5" fill="rgba(255,255,255,0.7)" fontFamily="monospace" pointerEvents="none">L</text>
    </g>

    {/* Right Foot / Ankle */}
    <g
      data-region="right_foot"
      tabIndex={0}
      role="button"
      aria-label="Right foot and ankle region"
      aria-pressed={selectedRegions.includes('right_foot') || selectedRegions.includes('feet')}
      onClick={() => onRegionClick('right_foot')}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onRegionClick('right_foot')}
      style={{ cursor: 'pointer', outline: 'none' }}
    >
      <ellipse cx="126" cy="400" rx="16" ry="22"
        className={`body-region ${selectedRegions.includes('right_foot') || selectedRegions.includes('feet') ? 'region-selected' : ''}`}
        data-region="right_foot"
      />
      <text x="126" y="403" textAnchor="middle" fontSize="5.5" fill="rgba(255,255,255,0.7)" fontFamily="monospace" pointerEvents="none">R</text>
    </g>

    {/* Shoulder silhouette lines — decorative */}
    <path d="M72 106 Q60 104 58 108" stroke="rgba(100,120,120,0.3)" strokeWidth="1.5" fill="none" />
    <path d="M128 106 Q140 104 142 108" stroke="rgba(100,120,120,0.3)" strokeWidth="1.5" fill="none" />

    {/* Region labels (small, only shown on non-mobile) */}
    <text x="100" y="53" textAnchor="middle" fontSize="7" fill="rgba(255,255,255,0.7)" fontFamily="monospace" pointerEvents="none">HEAD</text>
    <text x="100" y="142" textAnchor="middle" fontSize="6.5" fill="rgba(255,255,255,0.7)" fontFamily="monospace" pointerEvents="none">CHEST</text>
    <text x="100" y="204" textAnchor="middle" fontSize="6.5" fill="rgba(255,255,255,0.7)" fontFamily="monospace" pointerEvents="none">ABDOMEN</text>
    <text x="100" y="249" textAnchor="middle" fontSize="6" fill="rgba(255,255,255,0.7)" fontFamily="monospace" pointerEvents="none">PELVIS</text>
    <text x="44" y="155" textAnchor="middle" fontSize="5.5" fill="rgba(255,255,255,0.6)" fontFamily="monospace" pointerEvents="none" transform="rotate(-15,44,155)">L ARM</text>
    <text x="156" y="155" textAnchor="middle" fontSize="5.5" fill="rgba(255,255,255,0.6)" fontFamily="monospace" pointerEvents="none" transform="rotate(15,156,155)">R ARM</text>
    <text x="74" y="325" textAnchor="middle" fontSize="5.5" fill="rgba(255,255,255,0.6)" fontFamily="monospace" pointerEvents="none">L LEG</text>
    <text x="126" y="325" textAnchor="middle" fontSize="5.5" fill="rgba(255,255,255,0.6)" fontFamily="monospace" pointerEvents="none">R LEG</text>
  </svg>
);

// ─── SVG Body — Back View ─────────────────────────────────────────────────────
const BackBodySVG = ({ selectedRegions, onRegionClick }) => (
  <svg
    viewBox="0 0 200 440"
    aria-label="Body diagram back view — click a region to report symptoms"
    role="img"
    style={{ width: '100%', maxWidth: 165 }}
  >
    {/* Head (back) */}
    <g
      data-region="head"
      tabIndex={0}
      role="button"
      aria-label="Head region (back)"
      aria-pressed={selectedRegions.includes('head')}
      onClick={() => onRegionClick('head')}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onRegionClick('head')}
      style={{ cursor: 'pointer', outline: 'none' }}
    >
      <ellipse cx="100" cy="50" rx="32" ry="38"
        className={`body-region ${selectedRegions.includes('head') ? 'region-selected' : ''}`}
      />
      <rect x="88" y="77" width="24" height="20" rx="6"
        className={`body-region ${selectedRegions.includes('head') ? 'region-selected' : ''}`}
      />
      {/* Hair suggestion */}
      <ellipse cx="100" cy="20" rx="28" ry="8" fill="rgba(255,255,255,0.12)" />
    </g>

    {/* Neck (back) */}
    <g
      data-region="neck"
      tabIndex={0}
      role="button"
      aria-label="Neck region (back)"
      aria-pressed={selectedRegions.includes('neck')}
      onClick={() => onRegionClick('neck')}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onRegionClick('neck')}
      style={{ cursor: 'pointer', outline: 'none' }}
    >
      <rect x="88" y="88" width="24" height="18" rx="6"
        className={`body-region ${selectedRegions.includes('neck') ? 'region-selected' : ''}`}
      />
    </g>

    {/* Left arm (back) */}
    <g
      data-region="left_arm"
      tabIndex={0}
      role="button"
      aria-label="Left arm region (back)"
      aria-pressed={selectedRegions.includes('left_arm')}
      onClick={() => onRegionClick('left_arm')}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onRegionClick('left_arm')}
      style={{ cursor: 'pointer', outline: 'none' }}
    >
      <path d="M58 108 Q42 115 38 165 Q36 185 44 190 Q52 195 58 185 Q62 170 66 150 Q70 130 74 108 Z"
        className={`body-region ${selectedRegions.includes('left_arm') ? 'region-selected' : ''}`}
      />
    </g>

    {/* Right arm (back) */}
    <g
      data-region="right_arm"
      tabIndex={0}
      role="button"
      aria-label="Right arm region (back)"
      aria-pressed={selectedRegions.includes('right_arm')}
      onClick={() => onRegionClick('right_arm')}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onRegionClick('right_arm')}
      style={{ cursor: 'pointer', outline: 'none' }}
    >
      <path d="M142 108 Q158 115 162 165 Q164 185 156 190 Q148 195 142 185 Q138 170 134 150 Q130 130 126 108 Z"
        className={`body-region ${selectedRegions.includes('right_arm') ? 'region-selected' : ''}`}
      />
    </g>

    {/* Left hand (back) */}
    <g
      data-region="left_hand"
      tabIndex={0}
      role="button"
      aria-label="Left hand region (back)"
      aria-pressed={selectedRegions.includes('left_hand')}
      onClick={() => onRegionClick('left_hand')}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onRegionClick('left_hand')}
      style={{ cursor: 'pointer', outline: 'none' }}
    >
      <ellipse cx="44" cy="205" rx="14" ry="20"
        className={`body-region ${selectedRegions.includes('left_hand') ? 'region-selected' : ''}`}
      />
    </g>

    {/* Right hand (back) */}
    <g
      data-region="right_hand"
      tabIndex={0}
      role="button"
      aria-label="Right hand region (back)"
      aria-pressed={selectedRegions.includes('right_hand')}
      onClick={() => onRegionClick('right_hand')}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onRegionClick('right_hand')}
      style={{ cursor: 'pointer', outline: 'none' }}
    >
      <ellipse cx="156" cy="205" rx="14" ry="20"
        className={`body-region ${selectedRegions.includes('right_hand') ? 'region-selected' : ''}`}
      />
    </g>

    {/* Upper back */}
    <g
      data-region="upper_back"
      tabIndex={0}
      role="button"
      aria-label="Upper back region"
      aria-pressed={selectedRegions.includes('upper_back')}
      onClick={() => onRegionClick('upper_back')}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onRegionClick('upper_back')}
      style={{ cursor: 'pointer', outline: 'none' }}
    >
      <path d="M72 106 Q100 100 128 106 L130 172 Q100 176 70 172 Z"
        className={`body-region ${selectedRegions.includes('upper_back') ? 'region-selected' : ''}`}
      />
      {/* Spine line */}
      <line x1="100" y1="108" x2="100" y2="170" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" strokeDasharray="3 3" />
      {/* Shoulder blade suggestions */}
      <ellipse cx="84" cy="128" rx="8" ry="12" fill="rgba(255,255,255,0.06)" />
      <ellipse cx="116" cy="128" rx="8" ry="12" fill="rgba(255,255,255,0.06)" />
      <text x="100" y="142" textAnchor="middle" fontSize="6.5" fill="rgba(255,255,255,0.7)" fontFamily="monospace" pointerEvents="none">UPPER BACK</text>
    </g>

    {/* Lower back */}
    <g
      data-region="lower_back"
      tabIndex={0}
      role="button"
      aria-label="Lower back region"
      aria-pressed={selectedRegions.includes('lower_back')}
      onClick={() => onRegionClick('lower_back')}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onRegionClick('lower_back')}
      style={{ cursor: 'pointer', outline: 'none' }}
    >
      <path d="M70 172 Q100 176 130 172 L128 235 Q100 242 72 235 Z"
        className={`body-region ${selectedRegions.includes('lower_back') ? 'region-selected' : ''}`}
      />
      <line x1="100" y1="174" x2="100" y2="232" stroke="rgba(255,255,255,0.2)" strokeWidth="1.5" strokeDasharray="3 3" />
      <text x="100" y="207" textAnchor="middle" fontSize="6" fill="rgba(255,255,255,0.7)" fontFamily="monospace" pointerEvents="none">LOWER BACK</text>
    </g>

    {/* Pelvis (back) */}
    <g
      data-region="pelvis"
      tabIndex={0}
      role="button"
      aria-label="Pelvis region (back)"
      aria-pressed={selectedRegions.includes('pelvis')}
      onClick={() => onRegionClick('pelvis')}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onRegionClick('pelvis')}
      style={{ cursor: 'pointer', outline: 'none' }}
    >
      <path d="M72 235 Q100 242 128 235 L124 270 Q100 280 76 270 Z"
        className={`body-region ${selectedRegions.includes('pelvis') ? 'region-selected' : ''}`}
      />
      <text x="100" y="257" textAnchor="middle" fontSize="6" fill="rgba(255,255,255,0.7)" fontFamily="monospace" pointerEvents="none">PELVIS</text>
    </g>

    {/* Left leg (back) */}
    <g
      data-region="left_leg"
      tabIndex={0}
      role="button"
      aria-label="Left leg region (back)"
      aria-pressed={selectedRegions.includes('left_leg')}
      onClick={() => onRegionClick('left_leg')}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onRegionClick('left_leg')}
      style={{ cursor: 'pointer', outline: 'none' }}
    >
      <path d="M76 270 Q83 272 88 274 L84 370 Q80 382 72 382 Q64 382 64 372 Z"
        className={`body-region ${selectedRegions.includes('left_leg') ? 'region-selected' : ''}`}
      />
    </g>

    {/* Right leg (back) */}
    <g
      data-region="right_leg"
      tabIndex={0}
      role="button"
      aria-label="Right leg region (back)"
      aria-pressed={selectedRegions.includes('right_leg')}
      onClick={() => onRegionClick('right_leg')}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onRegionClick('right_leg')}
      style={{ cursor: 'pointer', outline: 'none' }}
    >
      <path d="M124 270 Q117 272 112 274 L116 370 Q120 382 128 382 Q136 382 136 372 Z"
        className={`body-region ${selectedRegions.includes('right_leg') ? 'region-selected' : ''}`}
      />
    </g>

    {/* Left Foot / Ankle (back) */}
    <g
      data-region="left_foot"
      tabIndex={0}
      role="button"
      aria-label="Left foot and ankle region (back)"
      aria-pressed={selectedRegions.includes('left_foot') || selectedRegions.includes('feet')}
      onClick={() => onRegionClick('left_foot')}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onRegionClick('left_foot')}
      style={{ cursor: 'pointer', outline: 'none' }}
    >
      <ellipse cx="74" cy="402" rx="16" ry="22"
        className={`body-region ${selectedRegions.includes('left_foot') || selectedRegions.includes('feet') ? 'region-selected' : ''}`}
        data-region="left_foot"
      />
      <text x="74" y="403" textAnchor="middle" fontSize="5.5" fill="rgba(255,255,255,0.6)" fontFamily="monospace" pointerEvents="none">L</text>
    </g>

    {/* Right Foot / Ankle (back) */}
    <g
      data-region="right_foot"
      tabIndex={0}
      role="button"
      aria-label="Right foot and ankle region (back)"
      aria-pressed={selectedRegions.includes('right_foot') || selectedRegions.includes('feet')}
      onClick={() => onRegionClick('right_foot')}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onRegionClick('right_foot')}
      style={{ cursor: 'pointer', outline: 'none' }}
    >
      <ellipse cx="126" cy="402" rx="16" ry="22"
        className={`body-region ${selectedRegions.includes('right_foot') || selectedRegions.includes('feet') ? 'region-selected' : ''}`}
        data-region="right_foot"
      />
      <text x="126" y="403" textAnchor="middle" fontSize="5.5" fill="rgba(255,255,255,0.6)" fontFamily="monospace" pointerEvents="none">R</text>
    </g>

    <text x="100" y="53" textAnchor="middle" fontSize="7" fill="rgba(255,255,255,0.7)" fontFamily="monospace" pointerEvents="none">HEAD</text>
    <text x="44" y="155" textAnchor="middle" fontSize="5.5" fill="rgba(255,255,255,0.6)" fontFamily="monospace" pointerEvents="none" transform="rotate(-15,44,155)">L ARM</text>
    <text x="156" y="155" textAnchor="middle" fontSize="5.5" fill="rgba(255,255,255,0.6)" fontFamily="monospace" pointerEvents="none" transform="rotate(15,156,155)">R ARM</text>
    <text x="74" y="325" textAnchor="middle" fontSize="5.5" fill="rgba(255,255,255,0.6)" fontFamily="monospace" pointerEvents="none">L LEG</text>
    <text x="126" y="325" textAnchor="middle" fontSize="5.5" fill="rgba(255,255,255,0.6)" fontFamily="monospace" pointerEvents="none">R LEG</text>
  </svg>
);

// ─── Symptom Panel ─────────────────────────────────────────────────────────────
const SymptomPanel = ({ regionKey, existingData, onSave, onClose }) => {
  const info = REGION_SYMPTOMS[regionKey];
  const [selectedSymptoms, setSelectedSymptoms] = useState(existingData?.symptoms || []);
  const [notes, setNotes] = useState(existingData?.notes || '');
  const panelRef = useRef(null);

  // Sync state if region or existingData changes
  useEffect(() => {
    setSelectedSymptoms(existingData?.symptoms || []);
    setNotes(existingData?.notes || '');
  }, [regionKey, existingData]);

  // Trap focus inside panel for accessibility & support Escape key to close
  useEffect(() => {
    panelRef.current?.focus();
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const toggleSymptom = (symptom) => {
    setSelectedSymptoms((prev) =>
      prev.includes(symptom) ? prev.filter((s) => s !== symptom) : [...prev, symptom]
    );
  };

  const handleSave = (e) => {
    e?.preventDefault();
    e?.stopPropagation();
    onSave(regionKey, { symptoms: selectedSymptoms, notes });
  };

  const handleClose = (e) => {
    e?.preventDefault();
    e?.stopPropagation();
    onClose?.();
  };

  if (!info) return null;

  return (
    <div
      ref={panelRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`Symptom panel for ${info.label}`}
      className="symptom-panel"
      style={{
        background: '#fff',
        border: `1.5px solid ${PRIMARY}30`,
        borderRadius: 16,
        padding: '20px',
        boxShadow: '0 8px 40px rgba(27,73,77,0.18)',
        animation: 'panelSlideIn 0.22s ease-out',
        outline: 'none',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 20 }}>{info.emoji}</span>
          <div>
            <span style={{ fontSize: 9, fontFamily: 'monospace', fontWeight: 700, color: PRIMARY, letterSpacing: '0.18em', textTransform: 'uppercase', display: 'block' }}>
              BODY REGION
            </span>
            <h3 style={{ fontSize: 15, fontWeight: 800, color: '#0F172A', margin: 0, fontFamily: ff }}>
              {info.label}
            </h3>
          </div>
        </div>
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close symptom panel"
          style={{
            background: '#F1F5F9',
            border: 'none',
            borderRadius: 8,
            padding: '6px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#64748b',
            transition: 'all 0.15s ease',
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = '#E2E8F0'; e.currentTarget.style.color = '#0F172A'; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = '#F1F5F9'; e.currentTarget.style.color = '#64748b'; }}
        >
          <X size={16} />
        </button>
      </div>

      {/* Symptom checklist */}
      <div style={{ marginBottom: 14 }}>
        <p style={{ fontSize: 10, fontFamily: 'monospace', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.15em', marginBottom: 8 }}>
          Select all that apply
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {info.symptoms.map((symptom) => {
            const active = selectedSymptoms.includes(symptom);
            return (
              <button
                key={symptom}
                type="button"
                onClick={() => toggleSymptom(symptom)}
                aria-pressed={active}
                style={{
                  padding: '5px 11px',
                  borderRadius: 20,
                  fontSize: 11,
                  fontWeight: 600,
                  fontFamily: ff,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  border: `1.5px solid ${active ? PRIMARY : '#CBD5E1'}`,
                  background: active ? PRIMARY : '#F8FAFC',
                  color: active ? '#fff' : '#475569',
                  boxShadow: active ? `0 2px 8px ${PRIMARY}40` : 'none',
                }}
              >
                {symptom}
              </button>
            );
          })}
        </div>
      </div>

      {/* Free-text notes */}
      <div style={{ marginBottom: 16 }}>
        <label
          htmlFor={`notes-${regionKey}`}
          style={{ fontSize: 10, fontFamily: 'monospace', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.15em', display: 'block', marginBottom: 6 }}
        >
          Additional notes (optional)
        </label>
        <textarea
          id={`notes-${regionKey}`}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={`e.g. worse at night, started 3 days ago…`}
          rows={2}
          style={{
            width: '100%',
            padding: '10px 12px',
            borderRadius: 10,
            border: '1.5px solid #CBD5E1',
            background: '#F8FAFC',
            fontSize: 12,
            fontFamily: ff,
            color: '#1E293B',
            resize: 'none',
            outline: 'none',
            boxSizing: 'border-box',
            transition: 'border-color 0.15s',
          }}
          onFocus={(e) => (e.target.style.borderColor = PRIMARY)}
          onBlur={(e) => (e.target.style.borderColor = '#CBD5E1')}
        />
      </div>

      {/* Actions */}
      <div style={{ display: 'flex', gap: 8 }}>
        <button
          type="button"
          onClick={handleSave}
          disabled={selectedSymptoms.length === 0}
          style={{
            flex: 1,
            padding: '9px 16px',
            borderRadius: 10,
            background: selectedSymptoms.length > 0 ? PRIMARY : '#CBD5E1',
            color: '#fff',
            border: 'none',
            fontSize: 11,
            fontFamily: 'monospace',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.12em',
            cursor: selectedSymptoms.length > 0 ? 'pointer' : 'not-allowed',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            transition: 'background 0.15s',
          }}
          onMouseEnter={(e) => selectedSymptoms.length > 0 && (e.currentTarget.style.background = PRIMARY_DARK)}
          onMouseLeave={(e) => selectedSymptoms.length > 0 && (e.currentTarget.style.background = PRIMARY)}
        >
          <CheckCircle2 size={14} />
          Save Region
        </button>
        <button
          type="button"
          onClick={handleClose}
          style={{
            padding: '9px 14px',
            borderRadius: 10,
            background: '#F1F5F9',
            color: '#64748b',
            border: '1px solid #E2E8F0',
            fontSize: 11,
            fontFamily: 'monospace',
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = '#E2E8F0'; e.currentTarget.style.color = '#0F172A'; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = '#F1F5F9'; e.currentTarget.style.color = '#64748b'; }}
        >
          Cancel
        </button>
      </div>
    </div>
  );
};

// ─── Triage Result Banner ──────────────────────────────────────────────────────
const TriageResultBanner = ({ result, onDismiss, onBookAppointment }) => (
  <div
    role="alert"
    aria-live="polite"
    style={{
      border: `1.5px solid ${result.color}30`,
      borderLeft: `4px solid ${result.color}`,
      background: `${result.color}08`,
      borderRadius: 14,
      padding: '16px 18px',
      animation: 'panelSlideIn 0.3s ease-out',
    }}
  >
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ fontSize: 22 }}>{result.icon}</span>
        <div>
          <span style={{ fontSize: 9, fontFamily: 'monospace', fontWeight: 700, color: result.color, letterSpacing: '0.18em', textTransform: 'uppercase', display: 'block' }}>
            AI TRIAGE ASSESSMENT · STUB
          </span>
          <h4 style={{ fontSize: 14, fontWeight: 800, color: '#0F172A', margin: 0, fontFamily: ff }}>
            {result.label}
          </h4>
        </div>
      </div>
      <button
        type="button"
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); onDismiss?.(); }}
        aria-label="Dismiss triage result"
        style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8', padding: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 6 }}
        onMouseEnter={(e) => (e.currentTarget.style.color = '#475569')}
        onMouseLeave={(e) => (e.currentTarget.style.color = '#94A3B8')}
      >
        <X size={15} />
      </button>
    </div>
    <p style={{ fontSize: 12, color: '#475569', lineHeight: 1.55, fontFamily: ff, marginBottom: 12 }}>
      {result.message}
    </p>
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      <button
        onClick={onBookAppointment}
        style={{
          padding: '7px 16px',
          borderRadius: 20,
          background: result.color,
          color: '#fff',
          border: 'none',
          fontSize: 10.5,
          fontFamily: 'monospace',
          fontWeight: 700,
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
          cursor: 'pointer',
        }}
      >
        Book Appointment →
      </button>
      <span
        style={{
          padding: '7px 12px',
          borderRadius: 20,
          background: `${result.color}12`,
          color: result.color,
          fontSize: 10.5,
          fontFamily: 'monospace',
          fontWeight: 700,
          letterSpacing: '0.1em',
        }}
      >
        {result.recommendation}
      </span>
    </div>
  </div>
);

// ─── Main BodyMapModule Component ─────────────────────────────────────────────
const BodyMapModule = ({ onSubmit, onBookAppointment }) => {
  const [view, setView] = useState('front'); // 'front' | 'back'
  const [selectedRegions, setSelectedRegions] = useState([]); // region keys that have been tapped
  const [activePanel, setActivePanel] = useState(null); // region key of currently open panel
  const [regionData, setRegionData] = useState({}); // { region: { symptoms, notes } }
  const [triageResult, setTriageResult] = useState(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [keyboardRegion, setKeyboardRegion] = useState(''); // for dropdown fallback
  const [showKeyboardMode, setShowKeyboardMode] = useState(false);

  // Build region options for keyboard dropdown
  const regionOptions = Object.entries(REGION_SYMPTOMS).map(([key, val]) => ({
    value: key,
    label: val.label,
  }));

  const handleRegionClick = useCallback((regionKey) => {
    setActivePanel(regionKey);
  }, []);

  const handlePanelSave = useCallback((regionKey, data) => {
    setRegionData((prev) => ({ ...prev, [regionKey]: data }));
    setSelectedRegions((prev) =>
      prev.includes(regionKey) ? prev : [...prev, regionKey]
    );
    setActivePanel(null);
  }, []);

  const handleRemoveRegion = (regionKey) => {
    setSelectedRegions((prev) => prev.filter((r) => r !== regionKey));
    setRegionData((prev) => {
      const next = { ...prev };
      delete next[regionKey];
      return next;
    });
  };

  const handleSubmit = () => {
    if (selectedRegions.length === 0) return;

    const outputPayload = {
      regions: selectedRegions.map((r) => ({
        region: r,
        symptoms: regionData[r]?.symptoms || [],
        notes: regionData[r]?.notes || '',
      })),
    };

    const triage = getTriageSuggestion(outputPayload);
    setTriageResult(triage);
    setIsSubmitted(true);

    // Call parent handler if provided
    if (onSubmit) onSubmit(outputPayload);
  };

  const handleReset = () => {
    setSelectedRegions([]);
    setRegionData({});
    setActivePanel(null);
    setTriageResult(null);
    setIsSubmitted(false);
    setKeyboardRegion('');
  };

  const handleKeyboardRegionSelect = (e) => {
    const key = e.target.value;
    setKeyboardRegion(key);
    if (key) setActivePanel(key);
  };

  return (
    <>
      {/* ── Scoped Styles ─────────────────────────────────────────────────── */}
      <style>{`
        .body-region {
          fill: #CBD5E1;
          stroke: #94A3B8;
          stroke-width: 1;
          transition: fill 0.2s ease, filter 0.2s ease;
        }
        .body-region:hover {
          fill: ${HIGHLIGHT_LIGHT};
          stroke: ${HIGHLIGHT};
          filter: drop-shadow(0 0 6px ${HIGHLIGHT}60);
        }
        .region-selected {
          fill: ${HIGHLIGHT} !important;
          stroke: ${PRIMARY_DARK} !important;
          stroke-width: 1.5;
          animation: regionPulse 2s ease-in-out infinite;
        }
        @keyframes regionPulse {
          0%, 100% { filter: drop-shadow(0 0 4px ${HIGHLIGHT}70); }
          50%       { filter: drop-shadow(0 0 10px ${HIGHLIGHT}CC); }
        }
        @media (prefers-reduced-motion: reduce) {
          .region-selected { animation: none !important; }
          .body-region     { transition: none !important; }
        }
        @keyframes panelSlideIn {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .bm-grid-layout {
          grid-template-columns: 1fr;
        }
        @media (min-width: 700px) {
          .bm-grid-layout {
            grid-template-columns: minmax(165px, 185px) 1fr;
          }
        }
        .bm-view-btn {
          padding: 4px 12px;
          border-radius: 16px;
          font-family: ${ff};
          font-size: 9.5px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          cursor: pointer;
          transition: all 0.15s ease;
          border: 1.5px solid transparent;
        }
        .bm-view-btn-active {
          background: ${PRIMARY};
          color: #fff;
          box-shadow: 0 2px 6px ${PRIMARY}40;
        }
        .bm-view-btn-inactive {
          background: #F1F5F9;
          color: #64748b;
          border-color: #E2E8F0;
        }
        .bm-view-btn-inactive:hover {
          background: #E2E8F0;
          color: #334155;
        }
        .bm-region-chip {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 3px 8px;
          border-radius: 16px;
          font-size: 10px;
          font-weight: 600;
          font-family: ${ff};
          border: 1.5px solid ${PRIMARY}30;
          background: ${PRIMARY}10;
          color: ${PRIMARY};
          animation: panelSlideIn 0.2s ease-out;
        }
        .bm-region-chip-remove {
          background: none;
          border: none;
          cursor: pointer;
          color: ${PRIMARY}80;
          padding: 0;
          display: flex;
          align-items: center;
          transition: color 0.12s;
        }
        .bm-region-chip-remove:hover { color: ${DANGER}; }
        /* Focus ring for keyboard accessibility */
        [data-region]:focus-visible {
          outline: 2.5px solid ${HIGHLIGHT};
          outline-offset: 2px;
          border-radius: 4px;
        }
        .bm-dropdown {
          width: 100%;
          padding: 8px 12px;
          border-radius: 8px;
          border: 1.5px solid #CBD5E1;
          background: #F8FAFC;
          font-size: 12px;
          font-family: ${ff};
          color: #1E293B;
          outline: none;
          cursor: pointer;
          appearance: none;
        }
        .bm-dropdown:focus {
          border-color: ${PRIMARY};
          box-shadow: 0 0 0 3px ${PRIMARY}20;
        }
      `}</style>

      <div style={{ fontFamily: ff, width: '100%', maxWidth: '100%', boxSizing: 'border-box', overflowX: 'hidden' }}>
        {/* ── Section Header ──────────────────────────────────────────────── */}
        <div style={{ marginBottom: 10 }}>
          <span style={{ fontSize: 8.5, fontFamily: ff, fontWeight: 700, color: PRIMARY, letterSpacing: '0.14em', textTransform: 'uppercase', display: 'block', marginBottom: 2 }}>
            LUNAR HOSPITALS · PATIENT TRIAGE
          </span>
          <h2 style={{ fontSize: 15, fontWeight: 800, color: '#0F172A', margin: 0, letterSpacing: '-0.01em', lineHeight: 1.2 }}>
            Symptom Body Map
          </h2>
          <p style={{ fontSize: 11, color: '#64748b', marginTop: 2, marginBottom: 0, lineHeight: 1.4 }}>
            Tap a body region to report symptoms. You may select multiple areas before submitting.
          </p>
        </div>

        {/* ── Triage Result (shown after submit) ──────────────────────────── */}
        {triageResult && (
          <div style={{ marginBottom: 12 }}>
            <TriageResultBanner
              result={triageResult}
              onDismiss={() => setTriageResult(null)}
              onBookAppointment={onBookAppointment}
            />
          </div>
        )}

        <div className="bm-grid-layout" style={{ display: 'grid', gap: 12, alignItems: 'start', width: '100%', maxWidth: '100%', boxSizing: 'border-box' }}>

          {/* ── Left: SVG Map ─────────────────────────────────────────────── */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, width: '100%', maxWidth: 190, margin: '0 auto', boxSizing: 'border-box' }}>
            {/* Front / Back toggle */}
            <div
              role="group"
              aria-label="Body view toggle"
              style={{ display: 'flex', gap: 3, padding: 3, background: '#F1F5F9', borderRadius: 20, border: '1px solid #E2E8F0' }}
            >
              <button
                className={`bm-view-btn ${view === 'front' ? 'bm-view-btn-active' : 'bm-view-btn-inactive'}`}
                onClick={() => setView('front')}
                aria-pressed={view === 'front'}
              >
                Front
              </button>
              <button
                className={`bm-view-btn ${view === 'back' ? 'bm-view-btn-active' : 'bm-view-btn-inactive'}`}
                onClick={() => setView('back')}
                aria-pressed={view === 'back'}
              >
                Back
              </button>
            </div>

            {/* SVG Body Viewport */}
            <div style={{ position: 'relative', width: '100%', display: 'flex', justifyContent: 'center' }}>
              {view === 'front' ? (
                <FrontBodySVG
                  selectedRegions={selectedRegions}
                  onRegionClick={handleRegionClick}
                  activePanel={activePanel}
                />
              ) : (
                <BackBodySVG
                  selectedRegions={selectedRegions}
                  onRegionClick={handleRegionClick}
                />
              )}
            </div>

            {/* Keyboard / a11y toggle */}
            <button
              onClick={() => setShowKeyboardMode(!showKeyboardMode)}
              aria-expanded={showKeyboardMode}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 10,
                fontFamily: 'monospace',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.12em',
                color: '#64748b',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                padding: '4px 8px',
                borderRadius: 6,
                transition: 'color 0.12s',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = PRIMARY)}
              onMouseLeave={(e) => (e.currentTarget.style.color = '#64748b')}
            >
              <Keyboard size={12} />
              {showKeyboardMode ? 'Hide text list' : 'Use text list instead'}
            </button>
          </div>

          {/* ── Right: Panel + Summary ────────────────────────────────────── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

            {/* Keyboard-accessible fallback dropdown */}
            {showKeyboardMode && (
              <div
                role="region"
                aria-label="Keyboard-accessible body region selector"
                style={{
                  background: '#F8FAFC',
                  border: '1.5px solid #E2E8F0',
                  borderRadius: 14,
                  padding: '14px 16px',
                  animation: 'panelSlideIn 0.2s ease-out',
                }}
              >
                <label
                  htmlFor="keyboard-region-select"
                  style={{ fontSize: 10, fontFamily: 'monospace', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.15em', display: 'block', marginBottom: 8 }}
                >
                  <Keyboard size={11} style={{ display: 'inline', marginRight: 5 }} />
                  Select a body area
                </label>
                <div style={{ position: 'relative' }}>
                  <select
                    id="keyboard-region-select"
                    className="bm-dropdown"
                    value={keyboardRegion}
                    onChange={handleKeyboardRegionSelect}
                    aria-label="Choose a body region to report symptoms for"
                  >
                    <option value="">— Choose a region —</option>
                    {regionOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {REGION_SYMPTOMS[opt.value].emoji} {opt.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={14}
                    style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', color: '#94A3B8', pointerEvents: 'none' }}
                  />
                </div>
                <p style={{ fontSize: 10, color: '#94A3B8', marginTop: 6, fontFamily: ff, lineHeight: 1.5 }}>
                  Selecting from this list opens the same symptom panel as clicking the diagram above.
                </p>
              </div>
            )}

            {/* Symptom Panel */}
            {activePanel && (
              <SymptomPanel
                key={activePanel}
                regionKey={activePanel}
                existingData={regionData[activePanel]}
                onSave={handlePanelSave}
                onClose={() => { setActivePanel(null); setKeyboardRegion(''); }}
              />
            )}

            {/* Selected Regions Summary */}
            {selectedRegions.length > 0 && !activePanel && (
              <div
                style={{
                  background: '#fff',
                  border: '1.5px solid #E2E8F0',
                  borderRadius: 14,
                  padding: '16px',
                  animation: 'panelSlideIn 0.2s ease-out',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <span style={{ fontSize: 10, fontFamily: 'monospace', fontWeight: 700, color: PRIMARY, textTransform: 'uppercase', letterSpacing: '0.15em' }}>
                    Reported Regions ({selectedRegions.length})
                  </span>
                  <button
                    onClick={handleReset}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 4,
                      fontSize: 9.5, fontFamily: 'monospace', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.12em',
                      color: '#94A3B8', background: 'none', border: 'none', cursor: 'pointer', padding: '3px 6px',
                    }}
                  >
                    <RotateCcw size={10} /> Clear all
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
                  {selectedRegions.map((rk) => {
                    const info = REGION_SYMPTOMS[rk];
                    const data = regionData[rk];
                    return (
                      <div
                        key={rk}
                        style={{
                          background: '#F8FAFC',
                          border: '1px solid #E2E8F0',
                          borderRadius: 10,
                          padding: '10px 12px',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                          <span style={{ fontSize: 12, fontWeight: 700, color: '#0F172A', fontFamily: ff }}>
                            {info.emoji} {info.label}
                          </span>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              onClick={() => setActivePanel(rk)}
                              title="Edit this region"
                              style={{
                                fontSize: 9, fontFamily: 'monospace', fontWeight: 700, color: PRIMARY,
                                background: `${PRIMARY}12`, border: 'none', borderRadius: 6, padding: '3px 8px', cursor: 'pointer',
                                textTransform: 'uppercase', letterSpacing: '0.1em',
                              }}
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleRemoveRegion(rk)}
                              title={`Remove ${info.label}`}
                              className="bm-region-chip-remove"
                            >
                              <X size={13} />
                            </button>
                          </div>
                        </div>
                        {data?.symptoms?.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                            {data.symptoms.map((s) => (
                              <span key={s} className="bm-region-chip">{s}</span>
                            ))}
                          </div>
                        )}
                        {data?.notes && (
                          <p style={{ fontSize: 11, color: '#64748b', marginTop: 5, fontFamily: ff, fontStyle: 'italic' }}>
                            "{data.notes}"
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Submit button */}
                {!isSubmitted && (
                  <button
                    onClick={handleSubmit}
                    style={{
                      width: '100%',
                      padding: '11px',
                      borderRadius: 12,
                      background: PRIMARY,
                      color: '#fff',
                      border: 'none',
                      fontSize: 11,
                      fontFamily: 'monospace',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.12em',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      transition: 'background 0.15s',
                      boxShadow: `0 4px 16px ${PRIMARY}40`,
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = PRIMARY_DARK)}
                    onMouseLeave={(e) => (e.currentTarget.style.background = PRIMARY)}
                  >
                    <Send size={14} />
                    Run AI Triage Assessment
                  </button>
                )}
              </div>
            )}

            {/* Empty state */}
            {selectedRegions.length === 0 && !activePanel && (
              <div
                style={{
                  background: '#F8FAFC',
                  border: '1.5px dashed #CBD5E1',
                  borderRadius: 12,
                  padding: '14px 14px',
                  textAlign: 'center',
                  color: '#94A3B8',
                }}
                role="status"
                aria-live="polite"
              >
                <AlertCircle size={20} style={{ margin: '0 auto 6px', color: '#CBD5E1' }} />
                <p style={{ fontSize: 11, fontFamily: ff, lineHeight: 1.45, margin: 0 }}>
                  No regions selected yet.<br />
                  <span style={{ fontWeight: 600, color: '#64748b' }}>Tap a body region on the diagram</span>{' '}
                  to report your symptoms.
                </p>
              </div>
            )}

            {/* WCAG: note on stub data */}
            <p
              style={{ fontSize: 8.5, color: '#94A3B8', fontFamily: ff, textAlign: 'center', lineHeight: 1.4, margin: 0 }}
              aria-label="Disclaimer"
            >
              ⚕ TRIAGE IS A STUB — NOT A MEDICAL DIAGNOSIS · Always consult a physician
            </p>
          </div>
        </div>
      </div>
    </>
  );
};

export default BodyMapModule;
