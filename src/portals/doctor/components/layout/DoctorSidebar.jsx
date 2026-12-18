import React from 'react';
import { formatDoctorDisplayName } from '../../../../utils/format.jsx';
import { useDoctorStore } from '../../stores/useDoctorStore';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarDays,
  AlertOctagon,
  BedDouble,
  FileText,
  BarChart3,
  UserCheck,
  LogOut,
  ExternalLink,
  ChevronRight,
  Shield,
  Pill,
  Activity,
} from 'lucide-react';

export const DoctorSidebar = ({ isMobileOpen, setIsMobileOpen }) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    activeTab,
    setActiveTab,
    activeDoctor,
    appointments,
    admittedPatients,
    activeEmergencyCase,
    notifications,
    prescriptions,
    logout,
  } = useDoctorStore();

  const todayIso = new Date().toISOString().split('T')[0];
  const todayAppointments = appointments.filter((a) => a.appointmentDate === todayIso);
  const unreadAlerts = notifications.filter((n) => !n.read && n.priority === 'critical').length;

  const navItems = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
      badge: null,
    },
    {
      id: 'schedule',
      label: 'Schedule & Reminders',
      icon: CalendarDays,
      badge: todayAppointments.length > 0 ? todayAppointments.length : null,
      badgeColor: 'bg-teal-50 text-teal-800 border-teal-200',
    },
    {
      id: 'emergency',
      label: 'Emergency Cases',
      icon: AlertOctagon,
      disabled: true,
      badge: activeEmergencyCase?.status === 'Attended' ? 'Active' : '1',
      badgeColor:
        activeEmergencyCase?.status === 'Attended'
          ? 'bg-rose-50 text-rose-700 border-rose-200'
          : 'bg-rose-50 text-rose-700 border-rose-300 font-extrabold',
    },
    {
      id: 'ipd',
      label: 'Admitted (IPD)',
      icon: BedDouble,
      disabled: true,
      badge: admittedPatients.length,
      badgeColor: 'bg-sky-50 text-sky-800 border-sky-200',
    },
    {
      id: 'prescriptions',
      label: 'Prescriptions',
      icon: Pill,
      badge: prescriptions?.length > 0 ? prescriptions.length : null,
      badgeColor: 'bg-teal-50 text-teal-800 border-teal-200',
    },
    {
      id: 'emr',
      label: 'Medical Records',
      icon: FileText,
      badge: null,
    },
    {
      id: 'reports',
      label: 'Reports & Analytics',
      icon: BarChart3,
      disabled: true,
      badge: null,
    },
    {
      id: 'profile',
      label: 'Profile & Slots',
      icon: UserCheck,
      badge: null,
    },
  ];

  const handleNavClick = (item) => {
    if (item?.disabled) return;
    setActiveTab(item.id);
    setSearchParams({ tab: item.id });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (setIsMobileOpen) setIsMobileOpen(false);
  };

  return (
    <aside className="h-full flex flex-col justify-between bg-white border-r border-slate-200/80 select-none">
      {/* Top Section */}
      <div>
        {/* Brand Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-teal-800 flex items-center justify-center text-teal-200 shadow-sm shadow-teal-900/10">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-black text-slate-900 tracking-tight text-base font-mono">
                  LUNAR
                </span>
                <span className="text-[10px] font-black uppercase tracking-widest bg-teal-50 text-teal-800 px-1.5 py-0.5 rounded border border-teal-200">
                  DOCTOR
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium">
                Clinical Workstation v4.2
              </p>
            </div>
          </div>
        </div>

        {/* Doctor Summary Card */}
        <div className="p-3.5 mx-3 mt-3 rounded-2xl bg-gradient-to-br from-slate-50 to-teal-50/20 border border-slate-200/70">
          <div className="flex items-center gap-3">
            <div className="relative">
              <img
                src={activeDoctor?.avatar || '/assets/doctor-profile.png'}
                alt={activeDoctor?.name || 'Doctor'}
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = '/assets/doctor-profile.png';
                }}
                className="w-11 h-11 rounded-xl object-cover object-top border border-slate-200 shadow-xs"
              />
              <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white" />
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="font-extrabold text-xs text-slate-900 truncate">
                {formatDoctorDisplayName(activeDoctor.name)}
              </h4>
              <p className="text-[11px] text-teal-700 font-semibold truncate">
                {activeDoctor.specialization || activeDoctor.department || 'Cardiology'}
              </p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[10px] font-semibold text-emerald-800">
                  {activeDoctor.dutyStatus || activeDoctor.status || 'On Duty'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="p-3 space-y-1 mt-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isDisabled = Boolean(item.disabled);
            const isActive = !isDisabled && activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={isDisabled}
                aria-disabled={isDisabled}
                title={isDisabled ? `${item.label} is currently inactive` : undefined}
                onClick={() => handleNavClick(item)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all duration-200 ${isDisabled
                  ? 'text-slate-400 opacity-50 cursor-not-allowed'
                  : isActive
                    ? 'bg-teal-800 text-white shadow-sm shadow-teal-900/10 cursor-pointer'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70 cursor-pointer'
                  }`}
              >
                <div className="flex items-center gap-3">
                  <Icon
                    className={`w-4 h-4 ${isDisabled
                      ? 'text-slate-300'
                      : isActive
                        ? 'text-teal-200'
                        : 'text-slate-400'
                      }`}
                  />
                  <span>{item.label}</span>
                </div>

                {item.badge && (
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${isDisabled
                      ? 'bg-slate-100 text-slate-400 border-slate-200'
                      : isActive
                        ? 'bg-teal-700/80 text-white border-teal-600'
                        : item.badgeColor
                      }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Section */}
      <div className="p-4 border-t border-slate-100 space-y-2 bg-slate-50/50">
        <Link
          to="/"
          className="flex items-center justify-between w-full px-3.5 py-2 text-xs font-semibold text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-xl transition-colors"
        >
          <div className="flex items-center gap-2.5">
            <ExternalLink className="w-4 h-4 text-gray-400" />
            <span>Lunar Public Website</span>
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
        </Link>

        <button
          onClick={() => {
            logout();
            navigate('/login', { replace: true });
          }}
          className="flex items-center gap-2.5 w-full px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 text-rose-600" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
};
