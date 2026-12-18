import React from 'react';
import {
  LayoutDashboard,
  Users,
  CalendarClock,
  Stethoscope,
  BedDouble,
  ListChecks,
  Building2,
  BarChart3,
  LifeBuoy,
  UserCircle,
  LogOut,
  ChevronsLeft,
  ChevronsRight,
  X,
} from 'lucide-react';
import { cn } from '../../../utils/cn';
import { LunarLogo } from '../../../components/visual/LunarLogo';

export const STAFF_NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'patients', label: 'Patients', icon: Users },
  { id: 'appointments', label: 'Appointments', icon: CalendarClock },
  { id: 'opd', label: 'OPD', icon: Stethoscope },
  { id: 'admissions', label: 'Admissions', icon: BedDouble },
  { id: 'tasks', label: 'Tasks', icon: ListChecks },
  { id: 'departments', label: 'Departments', icon: Building2 },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
];

function NavButton({ item, active, collapsed, onClick }) {
  const Icon = item.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      title={collapsed ? item.label : undefined}
      className={cn(
        'group relative flex items-center gap-3 w-full rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors cursor-pointer',
        collapsed && 'justify-center px-2',
        active ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
      )}
    >
      {active && <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-full bg-blue-600" />}
      <Icon className="w-4.5 h-4.5 shrink-0" />
      {!collapsed && <span className="truncate">{item.label}</span>}
    </button>
  );
}

export function StaffSidebar({
  activeView,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onOpenHelp,
  onOpenProfile,
  onLogout,
}) {
  const content = (
    <div className="flex flex-col h-full">
      <div className={cn('flex items-center gap-2.5 px-4 py-5 border-b border-slate-100', collapsed && 'justify-center px-2')}>
        <LunarLogo className="w-9 h-9 shrink-0" />
        {!collapsed && (
          <div className="min-w-0">
            <div className="text-[13px] font-bold text-slate-900 leading-tight">Lunar Hospitals Advanced Multispecialty Care</div>
            <div className="text-[11px] text-slate-500 mt-1 truncate">Hospital Management System</div>
          </div>
        )}
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden ml-auto p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-4 flex flex-col gap-1">
        {STAFF_NAV_ITEMS.map((item) => (
          <NavButton
            key={item.id}
            item={item}
            collapsed={collapsed}
            active={activeView === item.id}
            onClick={() => onNavigate(item.id)}
          />
        ))}
      </nav>

      <div className="px-2.5 py-4 border-t border-slate-100 flex flex-col gap-1">
        <NavButton item={{ id: 'help', label: 'Help & Support', icon: LifeBuoy }} collapsed={collapsed} active={false} onClick={onOpenHelp} />
        <NavButton item={{ id: 'profile', label: 'Staff Profile', icon: UserCircle }} collapsed={collapsed} active={false} onClick={onOpenProfile} />
        <NavButton item={{ id: 'logout', label: 'Logout', icon: LogOut }} collapsed={collapsed} active={false} onClick={onLogout} />

        <button
          type="button"
          onClick={onToggleCollapse}
          className={cn('hidden lg:flex items-center gap-2 mt-2 px-3 py-2 text-xs font-semibold text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer', collapsed && 'justify-center px-2')}
        >
          {collapsed ? <ChevronsRight className="w-4 h-4" /> : <><ChevronsLeft className="w-4 h-4" /> Collapse</>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop / tablet sidebar */}
      <aside className={cn('hidden lg:flex flex-col shrink-0 bg-white border-r border-slate-200 h-screen sticky top-0 transition-all duration-200', collapsed ? 'w-[76px]' : 'w-64')}>
        {content}
      </aside>

      {/* Mobile drawer */}
      <div className={cn('lg:hidden fixed inset-0 z-[90]', mobileOpen ? '' : 'pointer-events-none')}>
        <div
          className={cn('absolute inset-0 bg-slate-900/50 transition-opacity', mobileOpen ? 'opacity-100' : 'opacity-0')}
          onClick={onCloseMobile}
        />
        <aside className={cn('absolute left-0 top-0 h-full w-72 bg-white shadow-xl transition-transform duration-200', mobileOpen ? 'translate-x-0' : '-translate-x-full')}>
          {content}
        </aside>
      </div>
    </>
  );
}
