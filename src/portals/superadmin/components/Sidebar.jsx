import React, { useEffect } from 'react';
import {
  LayoutDashboard,
  Users,
  Stethoscope,
  Shield,
  BedDouble,
  CalendarCheck,
  Pill,
  History,
  Activity,
  Hospital,
  UserCheck,
  LogOut,
  X,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { useHMS } from '../context/HMSContext.jsx';
import { useAuth } from '../../../features/auth/hooks/useAuth';
import { getUserDisplayName, formatRoleLabel } from '../../../utils/format.jsx';

export const Sidebar = () => {
  const { user, logout } = useAuth();

  const handleLogout = () => {
    logout();
  };

  const {
    activeModule,
    setActiveModule,
    patients,
    patientPaginationMeta,
    doctors,
    doctorPaginationMeta,
    wardBeds,
    appointments,
    isMobileSidebarOpen,
    closeMobileSidebar,
    isSidebarCollapsed,
    toggleSidebarCollapsed
  } = useHMS();

  // Escape key closes mobile sidebar drawer
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isMobileSidebarOpen) {
        closeMobileSidebar();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileSidebarOpen, closeMobileSidebar]);

  const displayName = getUserDisplayName(user);
  const displayRole = formatRoleLabel(user?.role);

  const occupiedBedsCount = wardBeds.filter((b) => b.status === 'Occupied').length;
  const scheduledAptsCount = appointments.filter((a) =>
    ['Scheduled', 'Booked', 'Rescheduled', 'In Consultation', 'In-Consultation'].includes(a.status)
  ).length;
  const totalPatientsBadge = patientPaginationMeta?.total || patients.length;
  const totalDoctorsBadge = doctorPaginationMeta?.total || doctors.length;

  const mainNavItems = [
    { id: 'dashboard', label: 'Main Dashboard', icon: LayoutDashboard },
    { id: 'users', label: 'User Management', icon: UserCheck },
    { id: 'patients', label: 'Patient Management', icon: Users, badge: totalPatientsBadge },
    { id: 'doctors', label: 'Doctor Management', icon: Stethoscope, badge: totalDoctorsBadge },
    { id: 'roles', label: 'Roles & Department Mapping', icon: Shield },
    // Temporarily non-interactive until the Bed & Ward Occupancy screen is implemented in the next phase
    { id: 'beds', label: 'Bed & Ward Occupancy', icon: BedDouble, badge: `${occupiedBedsCount}/${wardBeds.length}`, disabled: true },
    { id: 'appointments', label: 'OPD & Appointments', icon: CalendarCheck, badge: scheduledAptsCount },
    { id: 'pharmacy', label: 'Pharmacy & Supplies', icon: Pill },
    { id: 'audit', label: 'Audit & Activity Logs', icon: History },
  ];

  const renderNavItem = (item, isMobile = false) => {
    const Icon = item.icon;
    const isDisabled = Boolean(item.disabled);
    const isActive = !isDisabled && activeModule === item.id;
    const collapsed = !isMobile && isSidebarCollapsed;

    const handleNavClick = (e) => {
      if (isDisabled) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      setActiveModule(item.id);
      if (isMobile) {
        closeMobileSidebar();
      }
    };

    const layoutClass = collapsed
      ? 'justify-center px-2 py-2 relative group'
      : isMobile
        ? 'justify-between px-3 py-2.5'
        : 'justify-between px-3 py-1.5';

    const stateClass = isActive
      ? 'bg-teal-600 text-white shadow-sm'
      : isDisabled
        ? 'text-slate-300'
        : 'text-slate-300 hover:text-white hover:bg-slate-800/70';

    const badgeStateClass = isActive
      ? 'bg-white/20 text-white'
      : isDisabled || isMobile
        ? 'bg-slate-800 text-slate-400'
        : 'bg-slate-800 text-slate-400 group-hover:text-slate-200';

    return (
      <button
        key={item.id}
        type="button"
        disabled={isDisabled}
        aria-disabled={isDisabled || undefined}
        onClick={handleNavClick}
        title={collapsed ? `${item.label} ${item.badge !== undefined ? `(${item.badge})` : ''}` : undefined}
        className={`w-full flex items-center ${layoutClass} rounded-lg text-xs font-medium transition-colors ${isDisabled ? 'cursor-not-allowed' : 'cursor-pointer'
          } ${stateClass}`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
          {!collapsed && <span className="truncate">{item.label}</span>}
        </div>
        {!collapsed && item.badge !== undefined && (
          <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full shrink-0 ${badgeStateClass}`}>
            {item.badge}
          </span>
        )}
        {collapsed && item.badge !== undefined && (
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-teal-400 ring-2 ring-slate-900" />
        )}
      </button>
    );
  };

  return (
    <>
      {/* 1. Mobile Backdrop Overlay (< 768px) */}
      {isMobileSidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-40 transition-opacity md:hidden"
          onClick={closeMobileSidebar}
          aria-hidden="true"
        />
      )}

      {/* 2. Mobile Slide-out Drawer (< 768px) */}
      <aside
        id="mobile-superadmin-sidebar"
        className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] bg-slate-900 text-slate-200 flex flex-col h-full shadow-2xl border-r border-slate-800 md:hidden transition-transform duration-300 ease-in-out select-none ${isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full pointer-events-none'
          }`}
        aria-label="Mobile Super Admin navigation"
      >
        {/* Mobile Brand Header with Close Button */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-800 bg-slate-950/60 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-teal-600 to-emerald-500 flex items-center justify-center text-white shadow-md shadow-teal-900/30 shrink-0">
              <Hospital className="w-5 h-5 text-white" />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-sm tracking-tight text-white truncate">Lunar Hospitals</span>
                <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-teal-500/20 text-teal-300 border border-teal-500/30 shrink-0">
                  HMS
                </span>
              </div>
              <span className="text-[11px] text-slate-400 font-medium truncate">{displayRole} Portal</span>
            </div>
          </div>
          <button
            type="button"
            onClick={closeMobileSidebar}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mobile Navigation Links */}
        <div className="flex-1 overflow-y-auto sidebar-scrollbar px-3 py-4 space-y-6">
          <div>
            <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Core Modules
            </div>
            <nav className="space-y-1">
              {mainNavItems.map((item) => renderNavItem(item, true))}
            </nav>
          </div>

          {/* Quick Hospital Overview Card */}
          <div className="mx-1 p-3 rounded-xl bg-slate-950/70 border border-slate-800 text-xs text-slate-300 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-white flex items-center gap-1.5 text-[11px]">
                <Activity className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                Lunar Inpatient Health
              </span>
              <span className="text-[10px] text-teal-300 font-mono">
                {wardBeds.length > 0 ? Math.round((occupiedBedsCount / wardBeds.length) * 100) : 0}%
              </span>
            </div>
            <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
              <div
                className="bg-teal-500 h-full rounded-full transition-all duration-300"
                style={{ width: `${wardBeds.length > 0 ? (occupiedBedsCount / wardBeds.length) * 100 : 0}%` }}
              ></div>
            </div>
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>{occupiedBedsCount} Occupied</span>
              <span>{wardBeds.length - occupiedBedsCount} Free Beds</span>
            </div>
          </div>
        </div>

        {/* Authenticated User Session Section */}
        <div className="p-3 border-t border-slate-800 bg-slate-950/40 space-y-2 shrink-0">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 shrink-0 rounded-lg bg-teal-500/20 text-teal-300 flex items-center justify-center font-bold text-xs border border-teal-500/30">
                <UserCheck className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white leading-tight truncate">{displayName}</div>
                <div className="text-[10px] text-teal-400 font-medium truncate">{displayRole}</div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleLogout}
                title="Logout from portal"
                className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* 3. Tablet & Desktop Sidebar (In flow, >= 768px) */}
      <aside
        className={`hidden md:flex flex-col h-dvh shrink-0 border-r border-slate-800 select-none bg-slate-900 text-slate-200 transition-all duration-200 ${
          isSidebarCollapsed ? 'w-20' : 'w-64 xl:w-72'
        }`}
        aria-label="Super Admin Desktop Navigation"
      >
        {/* Brand Header with Collapse Toggle */}
        <div className="h-14 flex items-center justify-between px-3 xl:px-4 border-b border-slate-800 bg-slate-950/60 shrink-0">
          <div className="flex items-center gap-3 min-w-0 overflow-hidden">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-teal-600 to-emerald-500 flex items-center justify-center text-white shadow-md shadow-teal-900/30 shrink-0">
              <Hospital className="w-5 h-5 text-white" />
            </div>
            {!isSidebarCollapsed && (
              <div className="flex flex-col min-w-0 animate-in fade-in duration-150">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-sm tracking-tight text-white truncate">Lunar Hospitals</span>
                  <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-teal-500/20 text-teal-300 border border-teal-500/30 shrink-0">
                    HMS
                  </span>
                </div>
                <span className="text-[11px] text-slate-400 font-medium truncate">{displayRole} Portal</span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shrink-0"
            title={isSidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            aria-label={isSidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {isSidebarCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Navigation Links */}
        <div className="flex-1 overflow-y-auto sidebar-scrollbar px-2.5 py-2.5 space-y-3">
          <div>
            {!isSidebarCollapsed && (
              <div className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 animate-in fade-in duration-150">
                Core Modules
              </div>
            )}
            <nav className="space-y-0.5">
              {mainNavItems.map((item) => renderNavItem(item, false))}
            </nav>
          </div>

          {/* Quick Hospital Overview Card (expanded mode only) */}
          {!isSidebarCollapsed && (
            <div className="mx-1 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 text-xs text-slate-300 space-y-1.5 animate-in fade-in duration-150">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white flex items-center gap-1.5 text-[11px]">
                  <Activity className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                  Lunar Inpatient Health
                </span>
                <span className="text-[10px] text-teal-300 font-mono">
                  {wardBeds.length > 0 ? Math.round((occupiedBedsCount / wardBeds.length) * 100) : 0}%
                </span>
              </div>
              <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div
                  className="bg-teal-500 h-full rounded-full transition-all duration-300"
                  style={{ width: `${wardBeds.length > 0 ? (occupiedBedsCount / wardBeds.length) * 100 : 0}%` }}
                ></div>
              </div>
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>{occupiedBedsCount} Occupied</span>
                <span>{wardBeds.length - occupiedBedsCount} Free Beds</span>
              </div>
            </div>
          )}
        </div>

        {/* User Session Section */}
        <div className="p-3 border-t border-slate-800 bg-slate-950/40 shrink-0">
          {isSidebarCollapsed ? (
            <div className="flex flex-col items-center gap-2">
              <div
                className="w-8 h-8 rounded-lg bg-teal-500/20 text-teal-300 flex items-center justify-center font-bold text-xs border border-teal-500/30"
                title={`${displayName} (${displayRole})`}
              >
                <UserCheck className="w-4 h-4" />
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Logout"
                className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 shrink-0 rounded-lg bg-teal-500/20 text-teal-300 flex items-center justify-center font-bold text-xs border border-teal-500/30">
                  <UserCheck className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white leading-tight truncate">{displayName}</div>
                  <div className="text-[10px] text-teal-400 font-medium truncate">{displayRole}</div>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Logout from portal"
                  className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};

export default Sidebar;