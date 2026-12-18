/**
 * PatientHeader.jsx — Light Aesthetic Header (matching Landing Page)
 * Real-time clock, animated notification panel, profile dropdown, quick book CTA.
 */
import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { usePatient } from '../context/PatientContext';
import { formatPersonName } from '../../../utils/format.jsx';
import { Link } from 'react-router-dom';
import {
  Bell, LogOut, CheckCheck, Check, FileText, Calendar, Clock,
  CreditCard, Shield, ChevronDown, User, Home, Menu,
} from 'lucide-react';

const TEAL = '#0D9488';
const CYAN = '#0891B2';

const dropdownVariants = {
  hidden: { opacity: 0, y: -8, scale: 0.96 },
  visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.2, ease: [0.4, 0, 0.2, 1] } },
  exit: { opacity: 0, y: -6, scale: 0.97, transition: { duration: 0.14 } },
};

const tabTitles = {
  dashboard: 'Patient Overview',
  book: 'Book Consultation',
  appointments: 'My Appointments',
  prescriptions: 'Prescriptions & Meds',
  reports: 'Medical Records',
  payments: 'Billing & Invoices',
  profile: 'Patient Profile',
};

// ── PatientHeader ──────────────────────────────────────────────────────────────
const PatientHeader = () => {
  const {
    patient = {},
    notifications = [],
    appointmentReminders = [],
    markNotificationRead,
    markAllNotificationsRead,
    logoutUser,
    activeTab,
    setActiveTab,
    setIsMobileSidebarOpen,
    toggleMobileSidebar,
  } = usePatient();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [newlyViewedIds, setNewlyViewedIds] = useState(() => new Set());
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  const unread = (notifications || []).filter((n) => !n.read).length;
  const unreadReminders = (appointmentReminders || []).filter((r) => !r.read).length;
  const regularNotifications = (notifications || []).filter((n) => !n.isReminder);

  // Close dropdowns on outside click
  useEffect(() => {
    const handler = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
        setNewlyViewedIds(new Set());
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleToggleNotifications = () => {
    setNotifOpen((prev) => {
      const willOpen = !prev;
      if (willOpen) {
        // Collect currently unread notification and reminder IDs so user sees what was just new
        const currentUnreadIds = new Set(
          [...(appointmentReminders || []), ...(notifications || [])]
            .filter((item) => !item.read)
            .map((item) => String(item.id))
        );
        setNewlyViewedIds(currentUnreadIds);

        // Clears the notification badge count immediately upon viewing
        if (markAllNotificationsRead) {
          markAllNotificationsRead();
        }
      } else {
        setNewlyViewedIds(new Set());
      }
      return willOpen;
    });
    setProfileOpen(false);
  };

  const notifIconStyle = (type, reminderDay) => {
    if (type === 'reminder') {
      return reminderDay === 'today'
        ? { color: '#D97706', bg: '#FEF3C7' }
        : { color: CYAN, bg: '#E0F2FE' };
    }
    if (type === 'appointment') return { color: CYAN, bg: '#E0F2FE' };
    if (type === 'report') return { color: TEAL, bg: '#CCFBF1' };
    return { color: '#0284C7', bg: '#F0F9FF' };
  };

  const handleNotificationClick = (item) => {
    if (markNotificationRead && item?.id) {
      markNotificationRead(item.id);
    }
    setNewlyViewedIds((prev) => {
      if (!prev.has(String(item?.id))) return prev;
      const next = new Set(prev);
      next.delete(String(item?.id));
      return next;
    });
    if (item?.isReminder || item?.type === 'appointment') {
      setActiveTab('appointments');
      setNotifOpen(false);
    } else if (item?.type === 'report') {
      setActiveTab('reports');
      setNotifOpen(false);
    } else if (item?.type === 'invoice') {
      setActiveTab('payments');
      setNotifOpen(false);
    } else {
      setNotifOpen(false);
    }
  };

  return (
    <motion.header
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
      className="patient-header-bar"
      style={{
        position: 'sticky', top: 0, zIndex: 30,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 16px',
        height: 62,
        background: 'rgba(255,255,255,0.95)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        borderBottom: '1px solid #E2E8F0',
        boxShadow: '0 1px 3px rgba(15,23,42,0.04)',
        fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
      }}
    >
      {/* ── Left: breadcrumb ── */}
      <div className="patient-header-left" style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: '1 1 auto' }}>
        {/* Mobile Hamburger Menu Toggle */}
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setIsMobileSidebarOpen(true)}
          className="patient-mobile-menu-btn"
          type="button"
          aria-label="Open navigation menu"
          style={{
            width: 36,
            height: 36,
            borderRadius: 10,
            background: '#F0FDFA',
            border: '1px solid #CCFBF1',
            alignItems: 'center',
            justifyContent: 'center',
            color: TEAL,
            cursor: 'pointer',
            flexShrink: 0,
            boxShadow: '0 1px 3px rgba(13,148,136,0.1)',
          }}
        >
          <Menu size={18} strokeWidth={2.2} />
        </motion.button>

        <div
          className="hidden sm:flex"
          style={{
            width: 30, height: 30, borderRadius: 8, flexShrink: 0,
            background: '#F0FDFA', border: '1px solid #CCFBF1',
            alignItems: 'center', justifyContent: 'center',
          }}
        >
          <Shield size={14} color={TEAL} />
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 8.5, fontFamily: 'monospace', letterSpacing: '0.14em', color: TEAL, textTransform: 'uppercase', lineHeight: 1, fontWeight: 700 }}>
            Lunar Hospitals
          </div>
          <h2 style={{ fontSize: 13, fontWeight: 700, color: '#0F172A', margin: 0, lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '35vw' }}>
            {tabTitles[activeTab] || 'Portal'}
          </h2>
        </div>
      </div>

      {/* ── Right: clock + actions ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>

        {/* Back to Home Button (Opens Patient Dashboard) */}
        {activeTab !== 'dashboard' && (
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            title="Back to Dashboard"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '7px 12px',
              borderRadius: 20,
              fontSize: 10.5,
              fontFamily: 'monospace',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              background: '#F0FDFA',
              border: '1px solid #CCFBF1',
              color: TEAL,
              cursor: 'pointer',
              transition: 'all 0.18s ease',
              flexShrink: 0,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = TEAL;
              e.currentTarget.style.color = '#FFFFFF';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = '#F0FDFA';
              e.currentTarget.style.color = TEAL;
            }}
          >
            <Home size={13} />
            <span className="hidden sm:inline">Back to Home</span>
          </button>
        )}

        {/* Highlighted Book Appointment CTA */}
        <motion.button
          whileHover={{
            scale: 1.05,
            boxShadow: '0 6px 20px rgba(13,148,136,0.48), 0 0 0 3px rgba(20,184,166,0.3)',
          }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setActiveTab('book')}
          className="flex items-center"
          title="Book an Appointment"
          style={{
            alignItems: 'center',
            gap: 7,
            padding: '9px 18px',
            borderRadius: 24,
            fontSize: 12,
            fontFamily: 'monospace',
            fontWeight: 800,
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            background: 'linear-gradient(135deg, #0D9488 0%, #0891B2 60%, #0284C7 100%)',
            border: '1.5px solid rgba(255, 255, 255, 0.45)',
            color: '#FFFFFF',
            boxShadow: '0 4px 14px rgba(13,148,136,0.38), 0 0 0 2px rgba(13,148,136,0.18)',
            cursor: 'pointer',
            transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
            flexShrink: 0,
          }}
        >
          <Calendar size={15} strokeWidth={2.4} style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.15))' }} />
          <span className="hidden sm:inline">Book Appointment</span>
          <span className="sm:hidden">Book</span>
        </motion.button>

        {/* Notifications */}
        <div ref={notifRef} style={{ position: 'relative' }}>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={handleToggleNotifications}
            aria-label={`Notifications${unread > 0 ? `, ${unread} unread` : ''}`}
            aria-expanded={notifOpen}
            style={{
              position: 'relative', width: 36, height: 36, borderRadius: 10,
              background: unreadReminders > 0 ? '#F0FDFA' : '#F8FAFC',
              border: unreadReminders > 0 ? '1px solid #99F6E4' : '1px solid #E2E8F0',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', color: unreadReminders > 0 ? TEAL : '#475569',
            }}
          >
            <Bell size={16} />
            <AnimatePresence>
              {unread > 0 && (
                <motion.span
                  initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}
                  style={{
                    position: 'absolute', top: -4, right: -4,
                    minWidth: 17, height: 17, padding: '0 4px', borderRadius: 999,
                    background: unreadReminders > 0 ? '#D97706' : '#0D9488', color: '#fff',
                    fontSize: 9, fontWeight: 800, fontFamily: 'monospace',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    border: '2px solid #FFFFFF',
                  }}
                >
                  {unread > 99 ? '99+' : unread}
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>

          <AnimatePresence>
            {notifOpen && (
              <motion.div
                variants={dropdownVariants} initial="hidden" animate="visible" exit="exit"
                style={{
                  position: 'absolute', right: 0, top: 46, width: 356, maxWidth: 'calc(100vw - 24px)',
                  background: '#FFFFFF',
                  border: '1px solid #E2E8F0',
                  borderRadius: 16, boxShadow: '0 12px 36px rgba(15,23,42,0.12)',
                  overflow: 'hidden', zIndex: 60,
                }}
              >
                <div style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '14px 16px', borderBottom: '1px solid #F1F5F9',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <Bell size={14} color={TEAL} />
                    <span style={{ fontSize: 11.5, fontFamily: 'monospace', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.12em', color: '#0F172A' }}>
                      Notifications
                    </span>
                  </div>
                  {(unread > 0 || newlyViewedIds.size > 0) && (
                    <button
                      onClick={() => {
                        if (markAllNotificationsRead) markAllNotificationsRead();
                        setNewlyViewedIds(new Set());
                      }}
                      style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, fontFamily: 'monospace', fontWeight: 700, color: TEAL, background: 'none', border: 'none', cursor: 'pointer', textTransform: 'uppercase', letterSpacing: '0.08em' }}
                    >
                      <CheckCheck size={12} /> Mark all read
                    </button>
                  )}
                </div>
                <div style={{ maxHeight: 360, overflowY: 'auto' }}>
                  {/* Today & Tomorrow Appointment Reminders Section */}
                  <div style={{ borderBottom: '1px solid #F1F5F9' }}>
                    <div style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      padding: '9px 16px', background: '#F8FAFC',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Clock size={12} color={TEAL} />
                        <span style={{ fontSize: 10, fontFamily: 'monospace', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#334155' }}>
                          Appointment Reminders (Today & Tomorrow)
                        </span>
                      </div>
                      {appointmentReminders.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            if (appointmentReminders.length > 0 && markNotificationRead) {
                              appointmentReminders.forEach((r) => markNotificationRead(r.id));
                            }
                            setActiveTab('appointments');
                            setNotifOpen(false);
                            setNewlyViewedIds(new Set());
                          }}
                          style={{ fontSize: 10, fontFamily: 'monospace', fontWeight: 700, color: TEAL, background: 'none', border: 'none', cursor: 'pointer' }}
                        >
                          View all
                        </button>
                      )}
                    </div>

                    {appointmentReminders.length === 0 ? (
                      <p style={{ padding: '12px 16px', margin: 0, fontSize: 11, color: '#94A3B8', textAlign: 'center' }}>
                        No appointments scheduled for today or tomorrow.
                      </p>
                    ) : (
                      appointmentReminders.map((r, i) => {
                        const isToday = r.reminderDay === 'today';
                        const isUnread = !r.read || newlyViewedIds.has(String(r.id));
                        const { color, bg } = notifIconStyle('reminder', r.reminderDay);
                        return (
                          <motion.div
                            key={r.id}
                            initial={{ opacity: 0, x: -8 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.04 }}
                            onClick={() => handleNotificationClick(r)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleNotificationClick(r); }}
                            style={{
                              padding: '12px 16px',
                              borderTop: i > 0 ? '1px solid #F1F5F9' : 'none',
                              background: isUnread ? (isToday ? '#FFFBEB' : '#F0F9FF') : '#FFFFFF',
                              display: 'flex', gap: 10, alignItems: 'flex-start',
                              cursor: 'pointer',
                              transition: 'background 0.15s ease',
                            }}
                          >
                            <div style={{ width: 30, height: 30, borderRadius: 8, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                              <Calendar size={14} color={color} />
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 3 }}>
                                <span style={{
                                  display: 'inline-flex', alignItems: 'center',
                                  padding: '2px 7px', borderRadius: 999,
                                  fontSize: 9.5, fontFamily: 'monospace', fontWeight: 800, letterSpacing: '0.08em',
                                  textTransform: 'uppercase',
                                  background: isToday ? '#FEF3C7' : '#E0F2FE',
                                  color: isToday ? '#B45309' : '#0369A1',
                                }}>
                                  {isToday ? 'Today' : 'Tomorrow'}
                                </span>
                                <span style={{ fontSize: 10.5, fontWeight: 700, color: '#0F172A', fontFamily: 'monospace', whiteSpace: 'nowrap' }}>
                                  {r.appointmentTime}
                                </span>
                              </div>
                              <div style={{ fontSize: 12, fontWeight: 700, color: '#0F172A', marginBottom: 2 }}>
                                {r.doctorName}
                                {r.department ? <span style={{ fontWeight: 500, color: '#64748B' }}> · {r.department}</span> : null}
                              </div>
                              <p style={{ fontSize: 11, color: '#64748B', lineHeight: 1.4, margin: 0 }}>{r.message}</p>
                            </div>
                            {isUnread && (
                              <button
                                type="button"
                                title="Mark as read"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (markNotificationRead && r?.id) markNotificationRead(r.id);
                                  setNewlyViewedIds((prev) => {
                                    const next = new Set(prev);
                                    next.delete(String(r.id));
                                    return next;
                                  });
                                }}
                                style={{
                                  background: 'none', border: 'none', cursor: 'pointer', padding: 2,
                                  color: isToday ? '#D97706' : CYAN, display: 'flex', alignItems: 'center',
                                  flexShrink: 0, marginTop: 4,
                                }}
                              >
                                <span style={{
                                  width: 7, height: 7, borderRadius: '50%',
                                  background: isToday ? '#D97706' : CYAN,
                                  display: 'inline-block'
                                }} />
                              </button>
                            )}
                          </motion.div>
                        );
                      })
                    )}
                  </div>

                  {/* General Notifications Section */}
                  {regularNotifications.length > 0 && (
                    <div>
                      <div style={{
                        padding: '8px 16px', background: '#F8FAFC', borderBottom: '1px solid #F1F5F9',
                      }}>
                        <span style={{ fontSize: 10, fontFamily: 'monospace', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#64748B' }}>
                          Recent Activity
                        </span>
                      </div>
                      {regularNotifications.map((n, i) => {
                        const isUnread = !n.read || newlyViewedIds.has(String(n.id));
                        const { color, bg } = notifIconStyle(n.type);
                        return (
                          <motion.div
                            key={n.id}
                            initial={{ opacity: 0, x: -8 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.04 }}
                            onClick={() => handleNotificationClick(n)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleNotificationClick(n); }}
                            style={{
                              padding: '12px 16px',
                              borderBottom: '1px solid #F8FAFC',
                              background: isUnread ? '#F0FDFA' : '#FFFFFF',
                              display: 'flex', gap: 10, alignItems: 'flex-start',
                              cursor: 'pointer',
                            }}
                          >
                            <div style={{ width: 28, height: 28, borderRadius: 7, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                              {n.type === 'appointment' ? <Calendar size={13} color={color} /> : n.type === 'report' ? <FileText size={13} color={color} /> : <CreditCard size={13} color={color} />}
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6, marginBottom: 2 }}>
                                <span style={{ fontSize: 12, fontWeight: 700, color: '#0F172A' }}>{n.title}</span>
                                <span style={{ fontSize: 10, color: '#94A3B8', fontFamily: 'monospace', whiteSpace: 'nowrap' }}>{n.time}</span>
                              </div>
                              <p style={{ fontSize: 11, color: '#64748B', lineHeight: 1.4, margin: 0 }}>{n.message}</p>
                            </div>
                            {isUnread && (
                              <button
                                type="button"
                                title="Mark as read"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (markNotificationRead && n?.id) markNotificationRead(n.id);
                                  setNewlyViewedIds((prev) => {
                                    const next = new Set(prev);
                                    next.delete(String(n.id));
                                    return next;
                                  });
                                }}
                                style={{
                                  background: 'none', border: 'none', cursor: 'pointer', padding: 2,
                                  color: TEAL, display: 'flex', alignItems: 'center',
                                  flexShrink: 0, marginTop: 4,
                                }}
                              >
                                <span style={{ width: 6, height: 6, borderRadius: '50%', background: TEAL, display: 'inline-block' }} />
                              </button>
                            )}
                          </motion.div>
                        );
                      })}
                    </div>
                  )}

                  {appointmentReminders.length === 0 && regularNotifications.length === 0 && (
                    <p style={{ padding: 18, textAlign: 'center', fontSize: 12, color: '#94A3B8', fontFamily: 'monospace' }}>No new notifications</p>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Profile menu */}
        <div ref={profileRef} style={{ position: 'relative' }}>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => { setProfileOpen((p) => !p); setNotifOpen(false); }}
            aria-label="Patient profile menu"
            aria-expanded={profileOpen}
            style={{
              display: 'flex', alignItems: 'center', gap: 8, padding: '4px 10px 4px 4px',
              borderRadius: 20, cursor: 'pointer',
              background: '#F8FAFC', border: '1px solid #E2E8F0',
            }}
          >
            <div style={{
              width: 30, height: 30, borderRadius: '50%', flexShrink: 0,
              background: 'linear-gradient(135deg, #0D9488, #0891B2)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 12.5, fontWeight: 800, color: '#fff',
            }}>
              {patient?.fullName?.charAt(0) || 'P'}
            </div>
            <div className="hidden lg:block" style={{ textAlign: 'left' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#0F172A', lineHeight: 1 }}>{patient?.fullName?.split(' ')[0]}</div>
              <div style={{ fontSize: 9.5, color: '#64748B', fontFamily: 'monospace', marginTop: 2 }}>{patient?.id}</div>
            </div>
            <ChevronDown size={13} color="#64748B" />
          </motion.button>

          <AnimatePresence>
            {profileOpen && (
              <motion.div
                variants={dropdownVariants} initial="hidden" animate="visible" exit="exit"
                style={{
                  position: 'absolute', right: 0, top: 46, width: 220, maxWidth: 'min(220px, calc(100vw - 24px))',
                  background: '#FFFFFF',
                  border: '1px solid #E2E8F0',
                  borderRadius: 14, boxShadow: '0 12px 36px rgba(15,23,42,0.12)',
                  overflow: 'hidden', zIndex: 60, padding: '6px',
                }}
              >
                <div style={{ padding: '10px 12px', borderBottom: '1px solid #F1F5F9', marginBottom: 4 }}>
                  <p style={{ fontSize: 12.5, fontWeight: 700, color: '#0F172A', margin: '0 0 2px' }}>{formatPersonName(patient?.fullName)}</p>
                  <p style={{ fontSize: 10.5, color: '#64748B', fontFamily: 'monospace', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{patient?.email}</p>
                </div>
                {[
                  { icon: User, label: 'View Profile', tab: 'profile' },
                  { icon: FileText, label: 'Medical Records', tab: 'reports' },
                  { icon: CreditCard, label: 'Billing', tab: 'payments' },
                ].map(({ icon: Icon, label, tab }) => (
                  <button key={tab} onClick={() => { setActiveTab(tab); setProfileOpen(false); }}
                    style={{
                      width: '100%', display: 'flex', alignItems: 'center', gap: 9,
                      padding: '9px 12px', borderRadius: 8, fontSize: 12.5, fontWeight: 500,
                      color: '#475569', background: 'none', border: 'none',
                      cursor: 'pointer', textAlign: 'left', transition: 'all 0.14s ease',
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = '#F8FAFC'; e.currentTarget.style.color = '#0F172A'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = '#475569'; }}
                  >
                    <Icon size={14} color="#0D9488" />
                    {label}
                  </button>
                ))}
                <div style={{ borderTop: '1px solid #F1F5F9', marginTop: 4, paddingTop: 4 }}>
                  <button onClick={logoutUser}
                    style={{
                      width: '100%', display: 'flex', alignItems: 'center', gap: 9,
                      padding: '9px 12px', borderRadius: 8, fontSize: 12.5, fontWeight: 600,
                      color: '#E11D48', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left',
                      transition: 'all 0.14s ease',
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = '#FFF1F2'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'none'; }}
                  >
                    <LogOut size={14} />
                    Sign Out
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      <style>{`
        .patient-header-left {
          padding-left: 0;
        }
        .patient-mobile-menu-btn {
          display: flex !important;
        }
        @media (min-width: 1024px) {
          .patient-mobile-menu-btn {
            display: none !important;
          }
        }
      `}</style>
    </motion.header>
  );
};

export default PatientHeader;

