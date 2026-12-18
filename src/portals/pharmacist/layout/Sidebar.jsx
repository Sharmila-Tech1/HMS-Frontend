import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { cn } from '../../../utils/cn';
import { LunarLogo } from '../../../components/visual/LunarLogo';
import { PHARMACY_NAV, isNavActive } from '../constants/pharmacyNav';

const NavItem = ({ item, onNavigate }) => {
  const { pathname } = useLocation();
  const isActive = isNavActive(item, pathname);
  return (
  <NavLink
    to={item.to}
    end={item.end}
    onClick={onNavigate}
    className={() =>
      cn(
        'group flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 relative',
        isActive ? 'bg-teal-600/90 text-white shadow-sm' : 'text-slate-300 hover:bg-white/5 hover:text-white hover:pl-4'
      )
    }
  >
    <item.icon className="w-[18px] h-[18px] shrink-0 transition-transform duration-200 group-hover:scale-110" />
    <span className="truncate">{item.label}</span>
  </NavLink>
  );
};

const SidebarContent = ({ onNavigate }) => (
  <div className="flex flex-col h-full">
    <div className="flex items-center gap-2.5 px-5 py-5 shrink-0">
      <LunarLogo className="w-8 h-8" variant="white" />
      <div>
        <div className="text-sm font-bold text-white tracking-wide">LUNAR HOSPITALS</div>
        <div className="text-[10px] text-teal-300 uppercase tracking-widest font-semibold">Pharmacy Portal</div>
      </div>
    </div>

    <nav className="flex-1 overflow-y-auto px-3 pb-4 space-y-6 scrollbar-none">
      {PHARMACY_NAV.map((section) => (
        <div key={section.group}>
          <div className="px-3.5 text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">{section.group}</div>
          <div className="space-y-1">
            {section.items.map((item) => (
              <NavItem key={item.label} item={item} onNavigate={onNavigate} />
            ))}
          </div>
        </div>
      ))}
    </nav>

    <div className="px-5 py-4 border-t border-white/10 shrink-0">
      <div className="text-[11px] text-slate-400 leading-relaxed">Main Pharmacy · Ground Floor</div>
      <div className="text-[10px] text-slate-500 mt-0.5">v1.0</div>
    </div>
  </div>
);

export const Sidebar = () => (
  <aside className="hidden lg:flex flex-col w-64 shrink-0 h-screen sticky top-0 bg-[#0D2E24] border-r border-black/10">
    <SidebarContent />
  </aside>
);

export const MobileSidebar = ({ open, onClose }) => (
  <>
    <div
      className={cn('fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-sm transition-opacity lg:hidden', open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none')}
      onClick={onClose}
    />
    <div
      className={cn(
        'fixed inset-y-0 left-0 z-[65] w-72 bg-[#0D2E24] shadow-xl transition-transform duration-300 lg:hidden',
        open ? 'translate-x-0' : '-translate-x-full'
      )}
    >
      <button onClick={onClose} aria-label="Close menu" className="pp-press absolute top-4 right-4 w-8 h-8 rounded-lg bg-white/5 text-slate-300 flex items-center justify-center hover:text-white hover:bg-white/10 transition-colors">
        <X className="w-4 h-4" />
      </button>
      <SidebarContent onNavigate={onClose} />
    </div>
  </>
);
