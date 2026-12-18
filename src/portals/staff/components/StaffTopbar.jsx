import React, { useState } from 'react';
import { Menu, Search, Bell, ChevronRight } from 'lucide-react';
import { STAFF_NAV_ITEMS } from './StaffSidebar';
import { STAFF_PROFILE } from '../data/staffMockData';

const TODAY_LABEL = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

export function StaffTopbar({ activeView, onOpenMobileNav, alertsCount, onOpenAlerts, onOpenProfile, searchQuery, onSearchChange }) {
  const [localSearch, setLocalSearch] = useState(searchQuery || '');
  const current = STAFF_NAV_ITEMS.find((item) => item.id === activeView);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    onSearchChange?.(localSearch);
  };

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="flex items-center gap-3 px-4 sm:px-6 py-3.5">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation"
          className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-semibold uppercase tracking-wide">
            <span>Staff Portal</span>
            <ChevronRight className="w-3 h-3" />
            <span className="text-slate-500">{current?.label || 'Dashboard'}</span>
          </div>
          <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">{current?.label || 'Dashboard'}</h2>
        </div>

        {onSearchChange && (
          <form onSubmit={handleSearchSubmit} className="hidden xl:flex items-center flex-1 max-w-sm ml-4">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={localSearch}
                onChange={(e) => {
                  setLocalSearch(e.target.value);
                  onSearchChange(e.target.value);
                }}
                type="search"
                placeholder="Search patients, appointments..."
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-400/50 focus:border-blue-400"
              />
            </div>
          </form>
        )}

        <div className="ml-auto flex items-center gap-3 sm:gap-4 shrink-0">
          <span className="hidden sm:block text-xs font-medium text-slate-500">{TODAY_LABEL}</span>

          <button
            type="button"
            onClick={onOpenAlerts}
            aria-label={`Alerts (${alertsCount} active)`}
            className="relative p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-blue-700 cursor-pointer"
          >
            <Bell className="w-5 h-5" />
            {alertsCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                {alertsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenProfile}
            className="flex items-center gap-2.5 pl-2 pr-1 sm:pr-3 py-1 rounded-full hover:bg-slate-100 cursor-pointer"
          >
            <span className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center shrink-0">
              {STAFF_PROFILE.name.split(' ').map((n) => n[0]).join('')}
            </span>
            <span className="hidden sm:block text-left">
              <span className="block text-xs font-bold text-slate-900 leading-tight">{STAFF_PROFILE.name}</span>
              <span className="block text-[11px] text-slate-500 leading-tight">{STAFF_PROFILE.role}</span>
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
