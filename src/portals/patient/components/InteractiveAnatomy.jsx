/**
 * InteractiveAnatomy.jsx — Webpage-Matching Theme
 * Styled to seamlessly harmonize with the patient portal's light aesthetic,
 * using 'Plus Jakarta Sans', crisp white cards, and teal (#0D9488) accents.
 */

import React from 'react';
import { motion } from 'framer-motion';
import { Activity, Zap } from 'lucide-react';
import BodyMapModule from './BodyMapModule';

const ff = "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif";
const PRIMARY = '#0D9488';
const PRIMARY_DARK = '#0F766E';

export const InteractiveAnatomy = ({ onBookAppointment, onSubmit }) => {
  return (
    <div style={{ fontFamily: ff, width: '100%', maxWidth: '100%', boxSizing: 'border-box' }}>
      {/* ── Module Header ── */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 36, height: 36, borderRadius: '50%',
              background: `${PRIMARY}12`, border: `1.5px solid ${PRIMARY}30`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <Activity size={18} color={PRIMARY} />
          </div>
          <div>
            <div style={{ fontSize: 9.5, fontFamily: ff, fontWeight: 700, color: PRIMARY, textTransform: 'uppercase', letterSpacing: '0.12em' }}>
              Lunar Health · Interactive Anatomy
            </div>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#0F172A', letterSpacing: '-0.02em', lineHeight: 1.2 }}>
              Interactive Human Body &amp; Symptom Mapper
            </div>
          </div>
        </div>

        {onBookAppointment && (
          <motion.button
            whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
            onClick={onBookAppointment}
            style={{
              display: 'flex', alignItems: 'center', gap: 6, padding: '6px 14px', borderRadius: 20,
              background: `linear-gradient(135deg, ${PRIMARY}, ${PRIMARY_DARK})`,
              border: 'none', color: '#FFFFFF', fontSize: 11, fontFamily: ff, fontWeight: 700,
              cursor: 'pointer', letterSpacing: '0.04em',
              boxShadow: `0 3px 10px ${PRIMARY}40`,
            }}
          >
            <Zap size={13} /> Book Specialist
          </motion.button>
        )}
      </motion.div>

      {/* ── Full Width Interactive Body Map ── */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        style={{
          background: '#FFFFFF',
          border: '1px solid #E2E8F0',
          borderRadius: 14,
          padding: '16px 18px',
          boxSizing: 'border-box',
          width: '100%',
          boxShadow: '0 1px 3px rgba(15,23,42,0.04), 0 4px 16px rgba(15,23,42,0.02)',
        }}
      >
        <BodyMapModule onSubmit={onSubmit} onBookAppointment={onBookAppointment} />
      </motion.div>
    </div>
  );
};

export default InteractiveAnatomy;

