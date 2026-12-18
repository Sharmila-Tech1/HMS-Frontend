/**
 * PatientLogin.jsx — Light Aesthetic Login Screen (matching Landing Page)
 * AtmosphericBackground + centered white glass card + Framer Motion animations
 */
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { usePatient } from '../context/PatientContext';
import { useAuth } from '../../../features/auth/hooks/useAuth';
import ForgotPasswordModal from './ForgotPasswordModal';
import { Lock, Mail, Phone, Shield, ArrowRight, AlertCircle, Eye, EyeOff, Activity, Home } from 'lucide-react';
import AtmosphericBackground from './AtmosphericBackground';

const TEAL = '#0D9488';
const TEAL_DARK = '#0F766E';
const CYAN = '#0891B2';
const ff = "'Plus Jakarta Sans', system-ui, sans-serif";
const ffMono = "'Space Grotesk', monospace";

// ── Light input component ───────────────────────────────────────────────────
const GlassInput = ({ id, type, value, onChange, placeholder, icon: Icon, rightSlot }) => {
  const [focused, setFocused] = useState(false);
  return (
    <div style={{ position: 'relative' }}>
      <div style={{
        position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', zIndex: 1, pointerEvents: 'none',
      }}>
        <Icon size={16} color={focused ? TEAL : '#94A3B8'} style={{ transition: 'color 0.18s' }} />
      </div>
      <input
        id={id}
        type={type}
        value={value}
        onChange={onChange}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        autoComplete="off"
        style={{
          width: '100%', padding: '12px 40px 12px 42px',
          background: '#FFFFFF',
          border: `1.5px solid ${focused ? TEAL : '#E2E8F0'}`,
          borderRadius: 12, color: '#0F172A',
          fontSize: 13.5, fontFamily: ff, outline: 'none',
          boxShadow: focused ? `0 0 0 3px rgba(13,148,136,0.15)` : 'none',
          transition: 'all 0.2s ease',
          boxSizing: 'border-box',
        }}
      />
      {rightSlot && (
        <div style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)' }}>
          {rightSlot}
        </div>
      )}
    </div>
  );
};

// ── PatientLogin ─────────────────────────────────────────────────────────────
const PatientLogin = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const { loginUser, setActiveTab } = usePatient();
  const [loginMethod, setLoginMethod] = useState('email');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isForgotOpen, setIsForgotOpen] = useState(false);


  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isLoading) return;
    setErrorMsg('');
    if (!identifier.trim()) {
      setErrorMsg(`Please enter your ${loginMethod === 'email' ? 'username or email address' : 'mobile number'}.`);
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    
    setIsLoading(true);
    try {
      await loginUser(identifier.trim(), password);
      if (window.location.pathname !== '/portal/patient') {
        navigate('/portal/patient', { replace: true });
      }
    } catch (err) {
      if (err.status === 401) {
        setErrorMsg(err.message || 'Invalid username/email or password.');
      } else if (err.status === 403) {
        setErrorMsg(err.message || 'Your account is inactive or access is forbidden. Please contact hospital administration.');
      } else if (err.status === 423) {
        setErrorMsg(err.message || 'Your account is locked. Please contact support to unlock your account.');
      } else {
        setErrorMsg(err.message || 'Authentication failed. Please verify your credentials.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', overflow: 'hidden', fontFamily: ff, backgroundColor: '#F8FAFC' }}>
      <AtmosphericBackground />

      {/* Card */}
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
        className="w-full max-w-[430px] mx-3 sm:mx-4 my-4 relative z-10 bg-white border border-slate-200 rounded-3xl shadow-xl overflow-hidden"
      >
        {/* Top accent bar */}
        <div style={{ height: 4, background: `linear-gradient(90deg, ${TEAL}, ${CYAN})` }} />

        <div className="p-5 sm:p-8">
          {/* Logo & Back to Home */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 22 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <motion.div
                animate={{ boxShadow: [`0 0 0 0 rgba(13,148,136,0.35)`, `0 0 0 8px rgba(13,148,136,0)`, `0 0 0 0 rgba(13,148,136,0.35)`] }}
                transition={{ duration: 2.5, repeat: Infinity }}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs"
                style={{
                  width: 38, height: 38, borderRadius: 12,
                  background: `linear-gradient(135deg, ${TEAL}, ${CYAN})`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: '0 2px 8px rgba(13,148,136,0.25)',
                  flexShrink: 0,
                }}
              >
                <Activity size={18} color="#fff" strokeWidth={2.2} />
              </motion.div>
              <div>
                <div style={{ fontSize: 15, fontWeight: 800, color: '#0F172A', letterSpacing: '-0.02em', lineHeight: 1 }}>
                  LUNAR<span style={{ color: TEAL }}>HEALTH</span>
                </div>
                <div style={{ fontSize: 8.5, fontFamily: ffMono, letterSpacing: '0.12em', color: '#64748B', textTransform: 'uppercase', marginTop: 3, fontWeight: 600 }}>Patient Portal</div>
              </div>
            </div>

            <Link
              to="/"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '6px 10px',
                borderRadius: 10,
                fontSize: 10.5,
                fontFamily: ffMono,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: '#475569',
                background: '#F8FAFC',
                border: '1px solid #E2E8F0',
                cursor: 'pointer',
                textDecoration: 'none',
                transition: 'all 0.15s ease',
                flexShrink: 0,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = TEAL;
                e.currentTarget.style.borderColor = '#CCFBF1';
                e.currentTarget.style.background = '#F0FDFA';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = '#475569';
                e.currentTarget.style.borderColor = '#E2E8F0';
                e.currentTarget.style.background = '#F8FAFC';
              }}
            >
              <Home size={12} color={TEAL} />
              <span className="hidden sm:inline">Back to Home</span>
              <span className="sm:hidden">Home</span>
            </Link>
          </div>

          {/* Heading */}
          <div style={{ marginBottom: 20 }}>
            <h1 style={{ fontSize: 21, fontWeight: 800, color: '#0F172A', margin: '0 0 4px', letterSpacing: '-0.025em', lineHeight: 1.2 }}>
              Welcome back
            </h1>
            <p style={{ fontSize: 12.5, color: '#64748B', margin: 0 }}>
              Sign in to access your health records and appointments
            </p>
          </div>


          {/* Method toggle */}
          <div style={{
            display: 'flex', gap: 4, padding: 4,
            background: '#F1F5F9', borderRadius: 14,
            marginBottom: 20,
          }}>
            {[
              { id: 'email', label: 'Username / Email', icon: Mail },
              { id: 'phone', label: 'Mobile No.', icon: Phone }
            ].map((m) => (
              <motion.button
                key={m.id}
                type="button"
                onClick={() => { setLoginMethod(m.id); setIdentifier(''); setErrorMsg(''); }}
                whileTap={{ scale: 0.97 }}
                style={{
                  flex: 1, padding: '9px', borderRadius: 10, border: 'none', cursor: 'pointer',
                  fontSize: 11, fontFamily: ffMono, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em',
                  background: loginMethod === m.id ? '#FFFFFF' : 'transparent',
                  color: loginMethod === m.id ? '#0F172A' : '#64748B',
                  boxShadow: loginMethod === m.id ? '0 2px 6px rgba(15,23,42,0.08)' : 'none',
                  transition: 'all 0.18s ease',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                }}
              >
                <m.icon size={13} color={loginMethod === m.id ? TEAL : '#64748B'} />
                {m.label}
              </motion.button>
            ))}
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label htmlFor="login-identifier" style={{ fontSize: 10, fontFamily: ffMono, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.12em', color: '#475569', display: 'block', marginBottom: 7 }}>
                {loginMethod === 'email' ? 'Username or Email Address' : 'Mobile Number'}
              </label>
              <GlassInput
                id="login-identifier"
                type={loginMethod === 'email' ? 'text' : 'tel'}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={loginMethod === 'email' ? 'Username or you@example.com' : '+91 9000000011'}
                icon={loginMethod === 'email' ? Mail : Phone}
              />
            </div>
            <div>
              <label htmlFor="login-password" style={{ fontSize: 10, fontFamily: ffMono, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.12em', color: '#475569', display: 'block', marginBottom: 7 }}>
                Password
              </label>
              <GlassInput
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                icon={Lock}
                rightSlot={
                  <button type="button" onClick={() => setShowPassword((p) => !p)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: '#94A3B8' }}>
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                }
              />
            </div>

            {/* Forgot */}
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                id="forgot-password-link"
                data-testid="forgot-password-link"
                onClick={() => setIsForgotOpen(true)}
                style={{ fontSize: 11, fontFamily: ffMono, color: TEAL, background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700, letterSpacing: '0.05em' }}
              >
                Forgot Password?
              </button>
            </div>

            {/* Error */}
            <AnimatePresence>
              {errorMsg && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px',
                    background: '#FFF1F2', border: '1px solid #FECDD3',
                    borderRadius: 10,
                  }}
                >
                  <AlertCircle size={15} color="#E11D48" />
                  <p style={{ fontSize: 12, color: '#E11D48', margin: 0, lineHeight: 1.4, fontWeight: 500 }}>{errorMsg}</p>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Submit */}
            <motion.button
              type="submit"
              disabled={isLoading}
              whileHover={!isLoading ? { y: -1, boxShadow: `0 6px 20px rgba(13,148,136,0.35)` } : {}}
              whileTap={!isLoading ? { scale: 0.98 } : {}}
              style={{
                width: '100%', padding: '13px',
                background: isLoading ? '#94A3B8' : `linear-gradient(135deg, ${TEAL}, ${TEAL_DARK})`,
                border: 'none', borderRadius: 14,
                color: '#fff', fontSize: 12.5, fontFamily: ffMono, fontWeight: 700,
                textTransform: 'uppercase', letterSpacing: '0.1em', cursor: isLoading ? 'wait' : 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                boxShadow: `0 4px 14px rgba(13,148,136,0.25)`, transition: 'all 0.18s ease',
              }}
            >
              {isLoading ? (
                <>
                  <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                    style={{ width: 14, height: 14, border: '2px solid rgba(255,255,255,0.4)', borderTopColor: '#fff', borderRadius: '50%' }} />
                  Authenticating…
                </>
              ) : (
                <>
                  <Shield size={15} />
                  Sign In Securely
                  <ArrowRight size={15} />
                </>
              )}
            </motion.button>
          </form>

          {/* Register link */}
          <div style={{ textAlign: 'center', marginTop: 22 }}>
            <span style={{ fontSize: 13, color: '#64748B' }}>New patient? </span>
            <button onClick={() => setActiveTab('register')}
              style={{ fontSize: 13, fontWeight: 700, color: TEAL, background: 'none', border: 'none', cursor: 'pointer' }}>
              Create account →
            </button>
          </div>

          {/* Security note */}
          <div style={{
            marginTop: 22, padding: '10px 14px', borderRadius: 10,
            background: '#F8FAFC', border: '1px solid #E2E8F0',
            display: 'flex', alignItems: 'center', gap: 8,
          }}>
            <Shield size={13} color={TEAL} />
            <span style={{ fontSize: 10, color: '#64748B', fontFamily: ffMono, letterSpacing: '0.05em', fontWeight: 600 }}>
              256-bit encrypted · HIPAA compliant · ISO 27001
            </span>
          </div>
        </div>
      </motion.div>

      {isForgotOpen && <ForgotPasswordModal isOpen={isForgotOpen} onClose={() => setIsForgotOpen(false)} />}
    </div>
  );
};

export default PatientLogin;
