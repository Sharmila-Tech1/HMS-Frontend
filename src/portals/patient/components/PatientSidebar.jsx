/**
 * PatientSidebar.jsx — Light Aesthetic Sidebar (matching Landing Page)
 * Framer Motion animated active indicator, teal nav highlights, slide-over mobile drawer.
 */
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { usePatient } from '../context/PatientContext';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard, CalendarPlus, CalendarCheck,
  FileSpreadsheet, CreditCard, User, LogOut, Home,
  Activity, X, Sparkles, ShieldCheck, Phone,
  Pill,
} from 'lucide-react';

const TEAL = '#0D9488';
const CYAN = '#0891B2';

// Toggle to temporarily mark the Hospital Website link inactive
const IS_HOSPITAL_WEBSITE_ACTIVE = false;

const navItems = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, accent: TEAL },
  { id: 'book', label: 'Book Appointment', icon: CalendarPlus, accent: CYAN },
  { id: 'appointments', label: 'My Appointments', icon: CalendarCheck, accent: TEAL },
  { id: 'prescriptions', label: 'Prescriptions', icon: Pill, accent: '#10B981' },
  { id: 'reports', label: 'Medical Records', icon: FileSpreadsheet, accent: CYAN },
  { id: 'payments', label: 'Billing', icon: CreditCard, accent: '#0284C7' },
  { id: 'profile', label: 'Profile', icon: User, accent: TEAL },
];

// ── NavItem ────────────────────────────────────────────────────────────────────
const NavItem = ({ item, isActive, onClick, badge, activeBarLayoutId }) => {
  const Icon = item.icon;
  return (
    <motion.button
      type="button"
      onClick={() => onClick(item.id)}
      whileHover={{ x: 3 }}
      whileTap={{ scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 400, damping: 28 }}
      style={{
        position: 'relative',
        width: '100%',
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        gap: 11,
        padding: '10px 12px',
        borderRadius: 12,
        border: 'none',
        cursor: 'pointer',
        fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
        fontSize: 13,
        fontWeight: isActive ? 700 : 500,
        textAlign: 'left',
        background: isActive ? '#F0FDFA' : 'transparent',
        color: isActive ? TEAL : '#475569',
        transition: 'color 0.18s ease, background 0.18s ease',
        outline: 'none',
      }}
      aria-current={isActive ? 'page' : undefined}
    >
      {/* Active left border */}
      <AnimatePresence>
        {isActive && (
          <motion.div
            layoutId={activeBarLayoutId}
            initial={{ opacity: 0, scaleY: 0 }}
            animate={{ opacity: 1, scaleY: 1 }}
            exit={{ opacity: 0, scaleY: 0 }}
            transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
            style={{
              position: 'absolute',
              left: 0, top: '18%',
              width: 3.5, height: '64%', borderRadius: 4,
              transformOrigin: 'center',
              background: `linear-gradient(180deg, ${TEAL}, ${CYAN})`,
              boxShadow: `0 0 8px rgba(13,148,136,0.35)`,
            }}
          />
        )}
      </AnimatePresence>

      {/* Icon */}
      <div style={{
        width: 32, height: 32, borderRadius: 8, flexShrink: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: isActive ? '#CCFBF1' : '#F1F5F9',
        border: `1px solid ${isActive ? 'rgba(13,148,136,0.3)' : '#E2E8F0'}`,
        transition: 'all 0.18s ease',
      }}>
        <Icon size={15} color={isActive ? TEAL : '#64748B'} />
      </div>

      <span style={{ flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {item.label}
      </span>

      {/* Badge */}
      {badge != null && (
        <span style={{
          minWidth: 18, height: 18, padding: '0 5px', borderRadius: 9,
          background: '#0D9488', color: '#fff', flexShrink: 0,
          fontSize: 10, fontWeight: 700, fontFamily: 'monospace',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          {badge}
        </span>
      )}
    </motion.button>
  );
};

// ── Sidebar Health Tip ─────────────────────────────────────────────────────────
const HEALTH_TIPS = [
  { tip: 'Drink 8 glasses of water daily to stay hydrated and energised.', icon: '💧' },
  { tip: 'A 30-min walk every day reduces heart disease risk by 35%.', icon: '🚶' },
  { tip: 'Sleep 7–8 hours per night for optimal immune function.', icon: '😴' },
  { tip: 'Regular check-ups catch 80% of conditions before symptoms appear.', icon: '🩺' },
];

const SidebarHealthTip = () => {
  const [idx, setIdx] = useState(0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    let timeoutId;
    const interval = setInterval(() => {
      setVisible(false);
      timeoutId = setTimeout(() => {
        setIdx((i) => (i + 1) % HEALTH_TIPS.length);
        setVisible(true);
      }, 350);
    }, 4000);
    return () => {
      clearInterval(interval);
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, []);

  const tip = HEALTH_TIPS[idx];

  return (
    <div style={{
      flexShrink: 0,
      borderRadius: 12, border: '1px solid #E0F2FE',
      background: 'linear-gradient(135deg, #F0FDFA 0%, #E0F2FE 100%)',
      padding: '11px 12px',
      overflow: 'hidden',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 7 }}>
        <Sparkles size={11} color={TEAL} />
        <span style={{ fontSize: 9, fontFamily: 'monospace', fontWeight: 700, color: TEAL, textTransform: 'uppercase', letterSpacing: '0.13em' }}>
          Health Tip
        </span>
      </div>
      <motion.div
        key={idx}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: visible ? 1 : 0, y: visible ? 0 : -6 }}
        transition={{ duration: 0.3, ease: 'easeInOut' }}
        style={{ fontSize: 11, color: '#0F4C3A', lineHeight: 1.55, fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif", fontWeight: 500 }}
      >
        <span style={{ marginRight: 5 }}>{tip.icon}</span>{tip.tip}
      </motion.div>
      {/* Progress dots */}
      <div style={{ display: 'flex', gap: 4, marginTop: 9 }}>
        {HEALTH_TIPS.map((_, i) => (
          <div key={i} style={{
            width: i === idx ? 16 : 5, height: 4, borderRadius: 3,
            background: i === idx ? TEAL : '#B2E0DA',
            transition: 'width 0.35s ease, background 0.35s ease',
          }} />
        ))}
      </div>
    </div>
  );
};

// ── Sidebar Content ────────────────────────────────────────────────────────────
const SidebarContent = ({ onClose, isMobile = false }) => {
  const { activeTab, setActiveTab, invoices = [], logoutUser, startBookingWithDoctor, doctors = [] } = usePatient();
  const pendingCount = (invoices || []).filter((i) => i.status === 'Pending').length;
  const activeBarLayoutId = isMobile ? 'nav-active-bar-mobile' : 'nav-active-bar-desktop';

  const handleNav = (id) => {
    setActiveTab(id);
    if (onClose) onClose();
  };

  const handleAnnualCheckupClick = () => {
    const generalDoc = (doctors || []).find((d) =>
      (d.specialty && d.specialty.toLowerCase().includes('general')) ||
      (d.specialization && d.specialization.toLowerCase().includes('general'))
    ) || doctors?.[0] || null;

    if (startBookingWithDoctor) {
      startBookingWithDoctor({
        ...(generalDoc || {}),
        initialReason: 'Annual Health Checkup Package',
        preferredSpecialty: 'General Medicine',
      });
    } else {
      setActiveTab('book');
    }
    if (onClose) onClose();
  };

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', flex: 1, height: '100%', minHeight: 0,
      overflow: 'hidden',
      fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
    }}>
      {/* Brand (Pinned Top) */}
      <div
        className="patient-sidebar-brand"
        style={{
          flexShrink: 0,
          display: 'flex', alignItems: 'center', gap: 10,
          padding: isMobile
            ? 'calc(16px + env(safe-area-inset-top, 0px)) 16px 14px'
            : '20px 18px 18px',
          borderBottom: '1px solid #F1F5F9',
          background: '#FFFFFF',
        }}
      >
        <motion.div
          className="portal-float-slow portal-pulse-glow"
          animate={{ boxShadow: ['0 0 0 0 rgba(13,148,136,0.3)', '0 0 0 6px rgba(13,148,136,0)', '0 0 0 0 rgba(13,148,136,0.3)'] }}
          transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
          style={{
            width: 36, height: 36, borderRadius: 10, flexShrink: 0,
            background: 'linear-gradient(135deg, #0D9488, #0891B2)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 2px 8px rgba(13,148,136,0.25)',
          }}
        >
          <Activity size={18} color="#fff" strokeWidth={2.2} />
        </motion.div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: '#0F172A', letterSpacing: '-0.02em', lineHeight: 1 }}>
            LUNAR<span style={{ color: TEAL }}>HEALTH</span>
          </div>
          <div style={{ fontSize: 9, fontFamily: 'monospace', letterSpacing: '0.15em', color: '#64748B', textTransform: 'uppercase', marginTop: 3, fontWeight: 600 }}>
            Patient Portal
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar menu"
            style={{
              marginLeft: 'auto',
              width: 32,
              height: 32,
              borderRadius: 8,
              background: '#F1F5F9',
              border: 'none',
              cursor: 'pointer',
              color: '#64748B',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              transition: 'all 0.15s ease',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = '#E2E8F0'; e.currentTarget.style.color = '#0F172A'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = '#F1F5F9'; e.currentTarget.style.color = '#64748B'; }}
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Single Scrollable Body: Status Pill + Full Navigation + Promo Cards */}
      <div
        className="patient-sidebar-scroll"
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          overflowX: 'hidden',
          WebkitOverflowScrolling: 'touch',
          overscrollBehavior: 'contain',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Status pill */}
        <div style={{ flexShrink: 0, padding: '12px 16px 8px', display: 'flex', alignItems: 'center', gap: 6 }}>
          <motion.div
            animate={{ opacity: [1, 0.4, 1] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            style={{ width: 6, height: 6, borderRadius: '50%', background: TEAL, flexShrink: 0 }}
          />
          <span style={{ fontSize: 9.5, fontFamily: 'monospace', letterSpacing: '0.15em', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>
            Advanced Care
          </span>
        </div>

        {/* Nav */}
        <nav
          style={{
            flexShrink: 0,
            padding: '2px 10px 14px',
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
          aria-label="Patient portal navigation"
        >
          {navItems.map((item) => (
            <NavItem
              key={item.id}
              item={item}
              isActive={activeTab === item.id}
              onClick={handleNav}
              activeBarLayoutId={activeBarLayoutId}
              badge={item.id === 'payments' && pendingCount > 0 ? pendingCount : undefined}
            />
          ))}
        </nav>

        {/* ── Promo / Ad Block (Scrollable with Nav so it never overlaps on mobile) ── */}
        <div
          className="patient-sidebar-promo"
          style={{
            flexShrink: 0,
            marginTop: isMobile ? 6 : 'auto',
            padding: '14px 10px 14px',
            borderTop: '1px solid #F1F5F9',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          {/* Health Tip Card */}
          <SidebarHealthTip />

          {/* Hospital Promo Banner */}
          <motion.div
            whileHover={{ scale: 1.02 }}
            transition={{ type: 'spring', stiffness: 380, damping: 26 }}
            onClick={handleAnnualCheckupClick}
            style={{
              flexShrink: 0,
              borderRadius: 14,
              background: 'linear-gradient(135deg, #0D9488 0%, #0891B2 100%)',
              padding: '14px 14px 12px',
              position: 'relative',
              overflow: 'hidden',
              cursor: 'pointer',
              boxShadow: '0 4px 14px rgba(13,148,136,0.28)',
            }}
          >
            {/* Decorative circles */}
            <div style={{ position: 'absolute', top: -18, right: -18, width: 70, height: 70, borderRadius: '50%', background: 'rgba(255,255,255,0.08)' }} />
            <div style={{ position: 'absolute', bottom: -10, right: 20, width: 40, height: 40, borderRadius: '50%', background: 'rgba(255,255,255,0.06)' }} />

            <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 8 }}>
              <div style={{ width: 26, height: 26, borderRadius: 8, background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ShieldCheck size={13} color="#fff" />
              </div>
              <span style={{ fontSize: 9, fontFamily: 'monospace', fontWeight: 700, color: 'rgba(255,255,255,0.75)', textTransform: 'uppercase', letterSpacing: '0.14em' }}>Free This Month</span>
            </div>

            <div style={{ fontSize: 13, fontWeight: 800, color: '#fff', lineHeight: 1.3, marginBottom: 5 }}>
              Annual Health
              <br />Checkup Package
            </div>
            <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.78)', fontFamily: 'monospace', marginBottom: 10, lineHeight: 1.4 }}>
              Full body screening + lab reports included
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ flex: 1, height: 28, borderRadius: 8, background: 'rgba(255,255,255,0.18)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
                <Phone size={11} color="#fff" />
                <span style={{ fontSize: 10, fontWeight: 700, color: '#fff', fontFamily: 'monospace' }}>Book Now</span>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* ── Bottom Pinned Footer (Links & Sign Out only) ── */}
      <div
        className="patient-sidebar-footer"
        style={{
          flexShrink: 0,
          padding: isMobile
            ? '10px 10px calc(12px + env(safe-area-inset-bottom, 0px))'
            : '12px 10px 14px',
          borderTop: '1px solid #F1F5F9',
          background: '#FFFFFF',
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
        }}
      >
        {IS_HOSPITAL_WEBSITE_ACTIVE ? (
          <Link
            to="/"
            onClick={() => { if (onClose) onClose(); }}
            style={{
              display: 'flex', alignItems: 'center', gap: 10, padding: '9px 14px',
              borderRadius: 10, fontSize: 12.5, fontWeight: 600, color: '#64748B',
              textDecoration: 'none', transition: 'all 0.15s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = '#0F172A';
              e.currentTarget.style.background = '#F8FAFC';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = '#64748B';
              e.currentTarget.style.background = 'transparent';
            }}
          >
            <Home size={15} />
            <span>Hospital Website</span>
          </Link>
        ) : (
          <button
            type="button"
            disabled
            aria-disabled="true"
            title="Temporarily inactive"
            style={{
              display: 'flex', alignItems: 'center', gap: 10, padding: '9px 14px',
              borderRadius: 10, fontSize: 12.5, fontWeight: 600, color: '#94A3B8',
              background: 'transparent', border: 'none', width: '100%', textAlign: 'left',
              opacity: 0.55, cursor: 'not-allowed', userSelect: 'none',
            }}
          >
            <Home size={15} />
            <span>Hospital Website</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            if (onClose) onClose();
            logoutUser();
          }}
          style={{
            display: 'flex', alignItems: 'center', gap: 10, padding: '9px 14px',
            borderRadius: 10, fontSize: 12.5, fontWeight: 600, color: '#E11D48',
            background: 'none', border: 'none', cursor: 'pointer', width: '100%', textAlign: 'left',
            transition: 'all 0.15s ease',
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = '#FFF1F2'; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
        >
          <LogOut size={15} />
          <span>Sign Out</span>
        </button>
        <div
          className="patient-sidebar-tagline"
          style={{ fontSize: 8, fontFamily: 'monospace', color: '#94A3B8', textAlign: 'center', letterSpacing: '0.18em', textTransform: 'uppercase', paddingTop: 6, fontWeight: 600 }}
        >
          PEOPLE · SCIENCE · HEALTH
        </div>
      </div>
    </div>
  );
};

// ── PatientSidebar ─────────────────────────────────────────────────────────────
const PatientSidebar = () => {
  const { isMobileSidebarOpen, setIsMobileSidebarOpen } = usePatient();

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isMobileSidebarOpen) {
        setIsMobileSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileSidebarOpen, setIsMobileSidebarOpen]);

  // Lock body scroll when mobile sidebar drawer is open
  useEffect(() => {
    if (isMobileSidebarOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isMobileSidebarOpen]);

  const sidebarStyle = {
    width: 240,
    background: '#FFFFFF',
    borderRight: '1px solid #E2E8F0',
    boxShadow: '1px 0 10px rgba(15,23,42,0.03)',
    position: 'relative',
    flexShrink: 0,
    zIndex: 10,
  };

  return (
    <>
      {/* Desktop Sidebar: Visible on large screens (>=1024px) */}
      <aside
        className="portal-desktop-sidebar hidden lg:flex lg:flex-col"
        style={sidebarStyle}
        aria-label="Portal sidebar navigation"
      >
        <SidebarContent />
      </aside>

      {/* Mobile Drawer: Slides over as an overlay on screens < 1024px */}
      <AnimatePresence>
        {isMobileSidebarOpen && (
          <div
            className="portal-mobile-sidebar-container lg:hidden"
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 9999,
              display: 'flex',
            }}
          >
            {/* Backdrop Overlay */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              onClick={() => setIsMobileSidebarOpen(false)}
              style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(15, 23, 42, 0.55)',
                backdropFilter: 'blur(5px)',
                WebkitBackdropFilter: 'blur(5px)',
                zIndex: 9999,
              }}
              aria-hidden="true"
            />

            {/* Slide-out Drawer Panel */}
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              style={{
                position: 'fixed',
                top: 0,
                bottom: 0,
                left: 0,
                height: '100%',
                maxHeight: '100dvh',
                width: 280,
                maxWidth: '85vw',
                background: '#FFFFFF',
                zIndex: 10000,
                boxShadow: '4px 0 28px rgba(15, 23, 42, 0.22)',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
              }}
              aria-label="Mobile portal navigation drawer"
            >
              <SidebarContent isMobile onClose={() => setIsMobileSidebarOpen(false)} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <style>{`
        .patient-sidebar-scroll {
          scrollbar-width: thin;
          scrollbar-color: #CBD5E1 transparent;
        }
        .patient-sidebar-scroll::-webkit-scrollbar {
          width: 4px;
        }
        .patient-sidebar-scroll::-webkit-scrollbar-track {
          background: transparent;
        }
        .patient-sidebar-scroll::-webkit-scrollbar-thumb {
          background: #CBD5E1;
          border-radius: 9999px;
        }
        .patient-sidebar-scroll::-webkit-scrollbar-thumb:hover {
          background: #94A3B8;
        }
        @media (max-width: 1023px) {
          .portal-desktop-sidebar {
            display: none !important;
          }
        }
        @media (min-width: 1024px) {
          .portal-mobile-sidebar-container {
            display: none !important;
          }
        }
        @media (max-height: 520px) {
          .patient-sidebar-brand {
            padding-top: 10px !important;
            padding-bottom: 10px !important;
          }
          .patient-sidebar-footer {
            padding-top: 6px !important;
            padding-bottom: 8px !important;
          }
          .patient-sidebar-tagline {
            display: none !important;
          }
        }
      `}</style>
    </>
  );
};

export default PatientSidebar;
