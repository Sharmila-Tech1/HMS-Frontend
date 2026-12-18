import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Stethoscope,
  UserCheck,
  CalendarCheck,
  Receipt,
  Pill,
  FlaskConical,
  Activity,
  Package,
  FileBarChart,
  Settings,
  LogOut,
  Hospital,
  Shield,
  X,
  Lock,
} from 'lucide-react';
import { useAdmin, PENDING_MODULES } from '../context/AdminContext';
import { useAuth } from '../../../features/auth/hooks/useAuth';
import { getUserDisplayName, formatRoleLabel, getUserInitials } from '../../../utils/format.jsx';

export const AdminSidebar = ({ mobileOpen, setMobileOpen }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const {
    activeModule,
    setActiveModule,
    patients,
    patientsTotal,
    doctors,
    pharmacistsTotal,
    appointmentCounts,
  } = useAdmin();
  const activeAppointments = appointmentCounts.active;

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const handleSelectModule = (id) => {
    setActiveModule(id);
    if (setMobileOpen) setMobileOpen(false);
  };

  const displayName = getUserDisplayName(user);
  const displayRole = formatRoleLabel(user?.role || 'admin');
  const initials = getUserInitials(displayName);

  const coreModules = [
    { id: 'dashboard', label: 'Main Dashboard', icon: LayoutDashboard },
    { id: 'patients', label: 'Patient Management', icon: Users, badge: patientsTotal },
    { id: 'doctors', label: 'Doctor Management', icon: Stethoscope, badge: doctors.length },
    { id: 'pharmacists', label: 'Pharmacists', icon: UserCheck, badge: pharmacistsTotal },
    { id: 'appointments', label: 'Appointments & OPD', icon: CalendarCheck, badge: activeAppointments },
  ];

  // Clinical & Diagnostics section hidden for now; uncomment (and the render line below) to bring it back.
  // const clinicalModules = [
  //   { id: 'pharmacy', label: 'Pharmacy & Supplies', icon: Pill },
  //   { id: 'laboratory', label: 'Laboratory & Diagnostics', icon: FlaskConical },
  //   { id: 'radiology', label: 'Radiology & Imaging', icon: Activity },
  // ];

  const operationalModules = [
    { id: 'billing', label: 'Billing & Invoices', icon: Receipt },
    { id: 'inventory', label: 'Medical Inventory', icon: Package },
    { id: 'reports', label: 'Reports & Analytics', icon: FileBarChart },
    { id: 'settings', label: 'My Profile & Settings', icon: Settings },
  ];

  const renderNavGroup = (title, items) => (
    <div className="space-y-1">
      <div className="px-3 pb-1.5 pt-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
        {title}
      </div>
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = activeModule === item.id;
        const isPending = !!PENDING_MODULES[item.id];
        return (
          <button
            key={item.id}
            onClick={() => handleSelectModule(item.id)}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${isActive
              ? 'bg-teal-600 text-white shadow-sm'
              : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
              }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
              <span className={`truncate ${isPending ? 'opacity-60' : ''}`}>{item.label}</span>
            </div>
            {isPending ? (
              <span title="API integration pending" className="flex items-center gap-1 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 shrink-0">
                <Lock className="w-2.5 h-2.5" /> Soon
              </span>
            ) : item.badge !== undefined && (
              <span
                className={`text-[10px] font-mono px-2 py-0.5 rounded-full shrink-0 ${item.badgeColor || (isActive ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-400')
                  }`}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  const sidebarContent = (
    <aside className="w-64 xl:w-72 bg-slate-900 text-slate-200 flex flex-col h-full shrink-0 border-r border-slate-800 select-none">
      {/* Brand Header */}
      <div className="h-16 flex items-center justify-between px-5 border-b border-slate-800 bg-slate-950/60 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-teal-600 to-emerald-500 flex items-center justify-center text-white shadow-md shadow-teal-900/30 shrink-0">
            <Hospital className="w-5 h-5 text-white" />
          </div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-sm tracking-tight text-white">Hospital Admin</span>
              <span className="text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-teal-500/20 text-teal-300 border border-teal-500/30">
                PORTAL
              </span>
            </div>
            <span className="text-[11px] text-slate-400 font-medium truncate">Management Console</span>
          </div>
        </div>

        {setMobileOpen && (
          <button
            onClick={() => setMobileOpen(false)}
            className="md:hidden p-1 text-slate-400 hover:text-white rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Scrollable Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
        {renderNavGroup('Core Modules', coreModules)}
        {/* {renderNavGroup('Clinical & Diagnostics', clinicalModules)} */}
        {renderNavGroup('Operations & Governance', operationalModules)}
      </div>

      {/* Authenticated Admin User Session Section (Consistent with Super Admin, strictly restricted to Admin role) */}
      <div className="p-3 border-t border-slate-800 bg-slate-950/40 shrink-0">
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
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <div className="hidden md:flex h-screen shrink-0">{sidebarContent}</div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[85vw] h-full shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};

export default AdminSidebar;
