import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Menu,
  UserCheck,
  Stethoscope,
  Users,
  CalendarCheck,
  ChevronDown,
  LogOut,
  Shield,
  ShieldCheck,
  Activity,
  CheckCircle2,
  Clock,
  Sparkles,
  CalendarX2,
  CalendarClock,
  UserPlus,
  RefreshCw,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import adminService from '../services/adminService';
import { HMSContext } from '../../superadmin/context/HMSContext.jsx';
import { GlobalSearch } from '../../superadmin/components/GlobalSearch.jsx';
import { useAuth } from '../../../features/auth/hooks/useAuth';
import { getUserDisplayName, formatRoleLabel, getUserInitials, getUserEmail } from '../../../utils/format.jsx';
import { useAdminNotifications, formatNotificationTime } from '../hooks/useAdminNotifications';
import { AppointmentDetailModal } from './AdminAppointmentsView';

// icon + colour per notification
const notificationLook = (e) => {
  if (e.kind === 'patient') return { Icon: UserPlus, cls: 'bg-teal-50 text-teal-700' };
  if (e.kind === 'doctor') return { Icon: Stethoscope, cls: 'bg-indigo-50 text-indigo-700' };
  if (e.status === 'Cancelled' || e.status === 'NoShow') return { Icon: CalendarX2, cls: 'bg-rose-50 text-rose-700' };
  if (e.status === 'Rescheduled') return { Icon: CalendarClock, cls: 'bg-amber-50 text-amber-700' };
  if (e.status === 'Completed') return { Icon: CheckCircle2, cls: 'bg-emerald-50 text-emerald-700' };
  if (e.status === 'In Consultation') return { Icon: Clock, cls: 'bg-sky-50 text-sky-700' };
  return { Icon: CalendarCheck, cls: 'bg-teal-50 text-teal-700' };
};

// Header shortcut: highlighted only while its page is open
const shortcutCls = (active) =>
  `inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border rounded-lg transition-colors cursor-pointer ${active ? 'text-teal-700 bg-teal-50 border-teal-200 hover:bg-teal-100' : 'text-slate-700 bg-slate-100 border-slate-200 hover:bg-slate-200 hover:text-slate-900'
  }`;

export const AdminHeader = ({ setMobileOpen }) => {
  const {
    searchQuery,
    setSearchQuery,
    activeModule,
    setActiveModule,
    appointmentsVersion,
    showToast,
    patients,
    doctors,
    pharmacists,
    appointments,
    setSelectedPatient,
    setSelectedDoctor,
    setSelectedPharmacist,
  } = useAdmin();
  const { user, logout } = useAuth();

  // Top-bar search reuses the Super Admin GlobalSearch, fed by an admin-backed HMSContext.
  // Patients, doctors and pharmacists are all searched on the server across every record.
  const searchService = useMemo(
    () => ({
      search: async ({ search, pageSize }) => {
        const opts = { page: 1, pageSize, search };
        const empty = { items: [], total: 0 }; // one failing list doesn't empty the others
        const [p, d, phm] = await Promise.all([
          adminService.getPatientsPage(opts),
          adminService.getDoctorsPage(opts),
          adminService.getPharmacistsPage(opts).catch(() => empty),
        ]);
        const section = (data, total) => ({ data, meta: { total } });
        return {
          users: section([], 0),
          patients: section(p.items, p.total),
          doctors: section(d.items, d.total),
          pharmacists: section(phm.items, phm.total),
          appointments: section([], 0),
        };
      },
    }),
    []
  );

  const globalSearchContext = {
    searchQuery,
    setSearchQuery,
    patients,
    doctors,
    pharmacists,
    appointments,
    // GlobalSearch's "View all" uses the Super Admin module key 'pharmacy' for pharmacists
    setActiveModule: (key) => setActiveModule(key === 'pharmacy' ? 'pharmacists' : key),
    setSelectedPatientForDetail: setSelectedPatient,
    setSelectedDoctorForDetail: setSelectedDoctor,
    setSelectedPharmacistForDetail: setSelectedPharmacist,
    searchService,
    searchLabel: 'Patients · Doctors · Pharmacists',
    placeholder: 'Search patients, doctors, MRN, phone...',
  };
  const navigate = useNavigate();

  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [openAppointmentId, setOpenAppointmentId] = useState(null);
  const notificationRef = useRef(null);
  const profileRef = useRef(null);

  const notifications = useAdminNotifications({
    user,
    reloadKey: appointmentsVersion,
    onNew: (e) => showToast(e.title, e.text),
  });

  // close the popovers on an outside click
  useEffect(() => {
    const onDown = (ev) => {
      if (!notificationRef.current?.contains(ev.target)) setShowNotifications(false);
      if (!profileRef.current?.contains(ev.target)) setShowProfileDropdown(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, []);

  const openNotification = (e) => {
    notifications.markOneRead(e.key);
    setShowNotifications(false);
    if (e.kind === 'appointment') setOpenAppointmentId(e.id);
    else if (e.kind === 'patient') setSelectedPatient(e.record);
    else setSelectedDoctor(e.record);
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const displayName = getUserDisplayName(user);
  const displayRole = formatRoleLabel(user?.role || 'admin');
  const userEmail = getUserEmail(user);
  const initials = getUserInitials(displayName);

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 md:px-6 shrink-0">
      {/* Left: Mobile Drawer Trigger + Global Instant Search */}
      <div className="flex items-center gap-3 flex-1 max-w-lg min-w-0">
        <button
          onClick={() => setMobileOpen(true)}
          className="md:hidden p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg shrink-0"
          aria-label="Open Navigation"
        >
          <Menu className="w-5 h-5" />
        </button>

        <HMSContext.Provider value={globalSearchContext}>
          <GlobalSearch />
        </HMSContext.Provider>
      </div>

      {/* Right: Quick Actions & Authenticated Admin Info */}
      <div className="flex items-center gap-3 sm:gap-4 shrink-0">
        {/* Quick Module Navigation Shortcuts */}
        <div className="hidden lg:flex items-center gap-2">
          <button
            onClick={() => setActiveModule('patients')}
            className={shortcutCls(activeModule === 'patients')}
            title="Go to Patients Directory"
          >
            <Users className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Patients</span>
          </button>

          <button
            onClick={() => setActiveModule('doctors')}
            className={shortcutCls(activeModule === 'doctors')}
            title="Go to Doctors Roster"
          >
            <Stethoscope className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Doctors</span>
          </button>

          <button
            onClick={() => setActiveModule('appointments')}
            className={shortcutCls(activeModule === 'appointments')}
            title="Go to Appointments"
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Appointments</span>
          </button>
        </div>

        <div className="h-6 w-px bg-slate-200 hidden sm:block"></div>

        {/* Notifications Popover */}
        <div ref={notificationRef} className="relative">
          <button
            onClick={() => {
              if (!showNotifications) notifications.reload();
              setShowNotifications(!showNotifications);
              setShowProfileDropdown(false);
            }}
            className="relative p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            aria-label="Activity Notifications"
          >
            <Bell className="w-4 h-4" />
            {notifications.unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold leading-4 text-center ring-2 ring-white">
                {notifications.unreadCount > 99 ? '99+' : notifications.unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-xl border border-slate-200 py-3 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="px-4 pb-2 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-teal-600" />
                  <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Notifications</h4>
                  {notifications.unreadCount > 0 && (
                    <span className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-1.5 rounded-full">
                      {notifications.unreadCount} new
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={notifications.markAllRead}
                    disabled={notifications.unreadCount === 0}
                    className="text-[11px] font-semibold text-teal-700 hover:text-teal-800 disabled:text-slate-300 cursor-pointer disabled:cursor-default"
                  >
                    Mark all read
                  </button>
                  <button onClick={notifications.reload} className="text-slate-400 hover:text-teal-700 cursor-pointer" aria-label="Refresh notifications">
                    <RefreshCw className={`w-3.5 h-3.5 ${notifications.loading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              <div className="max-h-80 overflow-y-auto px-2 py-1">
                {notifications.error && notifications.items.length === 0 && (
                  <div className="py-4 text-center text-[11px] text-rose-600">{notifications.error}</div>
                )}
                {!notifications.error && notifications.items.length === 0 && (
                  <div className="py-4 text-center text-[11px] text-slate-400">
                    {notifications.loading ? 'Loading notifications...' : 'No notifications yet.'}
                  </div>
                )}
                {notifications.items.map((e) => {
                  const { Icon, cls } = notificationLook(e);
                  const unread = !notifications.isRead(e);
                  return (
                    <button
                      key={e.key}
                      onClick={() => openNotification(e)}
                      className={`w-full text-left flex items-start gap-2.5 px-2 py-2 rounded-lg hover:bg-slate-50 cursor-pointer ${unread ? 'bg-teal-50/40' : ''}`}
                    >
                      <span className={`mt-0.5 w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${cls}`}>
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className={`text-xs truncate ${unread ? 'font-bold text-slate-900' : 'font-semibold text-slate-700'}`}>{e.title}</span>
                          <span className="text-[10px] font-mono text-slate-400 shrink-0">{formatNotificationTime(e.at)}</span>
                        </span>
                        <span className="block text-[11px] text-slate-500 mt-0.5 line-clamp-2">{e.text}</span>
                      </span>
                      {unread && <span className="mt-2 w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <div className="px-4 pt-2 border-t border-slate-100 text-center">
                <button
                  onClick={() => {
                    setActiveModule('appointments');
                    setShowNotifications(false);
                  }}
                  className="text-xs font-semibold text-teal-700 hover:text-teal-900 cursor-pointer"
                >
                  View All Appointments →
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Top Header Logged-in User Profile Section (Consistent with Super Admin) */}
        <div ref={profileRef} className="relative">
          <button
            onClick={() => {
              setShowProfileDropdown(!showProfileDropdown);
              setShowNotifications(false);
            }}
            className="flex items-center gap-2.5 pl-2.5 pr-2 py-1 bg-slate-900 text-white hover:bg-slate-800 rounded-lg transition-colors shadow-xs cursor-pointer"
            aria-label="User Profile Menu"
          >
            <div className="w-6 h-6 rounded-md bg-teal-600 flex items-center justify-center font-bold text-xs text-white">
              {initials}
            </div>
            <div className="text-left hidden md:block">
              <div className="text-xs font-semibold leading-tight flex items-center gap-1">
                {displayName}
                <ShieldCheck className="w-3 h-3 text-teal-400" />
              </div>
              <div className="text-[10px] text-slate-300 leading-tight">{displayRole}</div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-300" />
          </button>

          {showProfileDropdown && (
            <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-xl border border-slate-200 p-3 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <div className="w-10 h-10 rounded-lg bg-teal-600 flex items-center justify-center font-bold text-sm text-white shrink-0">
                  {initials}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-slate-900 truncate">{displayName}</div>
                  <div className="text-[11px] text-teal-700 font-semibold truncate">{displayRole}</div>
                  {userEmail ? (
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">{userEmail}</div>
                  ) : user?.username ? (
                    <div className="text-[10px] text-slate-400 truncate mt-0.5 font-mono">@{user.username}</div>
                  ) : null}
                </div>
              </div>

              <div className="py-2.5 text-[11px] text-slate-500 leading-relaxed border-b border-slate-100">
                Logged in with authenticated <span className="font-semibold text-slate-700">{displayRole}</span> permissions at Lunar Hospitals.
              </div>

              <div className="py-2 border-b border-slate-100">
                <button
                  onClick={() => {
                    setActiveModule('settings');
                    setShowProfileDropdown(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
                  <span>Admin Profile & Settings</span>
                </button>
              </div>

              <div className="pt-2">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors text-xs font-semibold cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <LogOut className="w-3.5 h-3.5 text-rose-600" />
                    <span>Logout</span>
                  </div>
                  <span className="text-[10px] text-rose-400 font-normal">End Session</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Visible Logout Option in Portal Header (Consistent with Super Admin) */}
        <button
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 hover:border-rose-300 transition-colors shadow-xs cursor-pointer"
          title="Logout from Portal"
        >
          <LogOut className="w-3.5 h-3.5 text-rose-600" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
      {openAppointmentId && <AppointmentDetailModal appointmentId={openAppointmentId} onClose={() => setOpenAppointmentId(null)} />}
    </header>
  );
};

export default AdminHeader;
