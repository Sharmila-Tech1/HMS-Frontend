import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Bell,
  ShieldCheck,
  ChevronDown,
  Sparkles,
  LogOut,
  Menu,
  X
} from 'lucide-react';
import { useHMS } from '../context/HMSContext.jsx';
import { GlobalSearch } from './GlobalSearch.jsx';
import { useAuth } from '../../../features/auth/hooks/useAuth';
import { getUserDisplayName, formatRoleLabel, getUserInitials } from '../../../utils/format.jsx';
import {
  REGISTRATION_HEADER_BTN_CLASS,
  REGISTRATION_HEADER_ICON_CLASS,
  REGISTRATION_MOBILE_ITEM_CLASS,
  REGISTRATION_MOBILE_ICON_CLASS,
} from '../utils/buttonStyles.js';

export const Header = () => {
  const {
    activeModule,
    auditLogs,
    toggleMobileSidebar
  } = useHMS();

  const { user, logout } = useAuth();
  const location = useLocation();

  const handleLogout = () => {
    setShowProfileDropdown(false);
    logout();
  };

  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  const notificationRef = useRef(null);
  const profileRef = useRef(null);

  // Close dropdowns on outside click (mouse or touch)
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setShowProfileDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, []);

  // Close popups when switching portal sections or navigating
  useEffect(() => {
    setShowNotifications(false);
    setShowProfileDropdown(false);
  }, [activeModule, location.pathname]);

  const displayName = getUserDisplayName(user);
  const displayRole = formatRoleLabel(user?.role);
  const initials = getUserInitials(displayName);

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between gap-2 sm:gap-4 md:gap-6 border-b border-slate-200 bg-white px-3 sm:px-4 md:px-6 select-none shrink-0">
      {/* Left: Mobile Hamburger Toggle + Global Instant Search */}
      <div className="flex items-center gap-2 flex-1 min-w-0">
        <button
          type="button"
          onClick={toggleMobileSidebar}
          className="p-2 -ml-1 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors md:hidden cursor-pointer shrink-0"
          aria-label="Open mobile navigation menu"
          title="Open Navigation"
        >
          <Menu className="w-5 h-5 text-slate-700" />
        </button>

        {/* Global Instant Search */}
        <div className="flex-1 min-w-0 max-w-xs sm:max-w-md md:max-w-xl lg:max-w-2xl">
          <GlobalSearch />
        </div>
      </div>

      {/* Right: Notifications & Profile */}
      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        {/* Activity & System Notifications */}
        <div ref={notificationRef} className="relative">
          <button
            type="button"
            onClick={() => setShowNotifications((prev) => !prev)}
            className="relative inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 hover:text-slate-900 border border-slate-200 rounded-lg transition-colors cursor-pointer"
            title="Hospital Activity Log"
            aria-expanded={showNotifications}
            aria-label="Hospital Activity Log"
          >
            <Bell className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Notifications</span>
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-rose-500 rounded-full ring-2 ring-white"></span>
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-[calc(100vw-1.5rem)] max-w-sm sm:w-96 bg-white rounded-xl shadow-xl border border-slate-200 p-3 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 mb-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-teal-600" />
                  <span className="text-xs font-semibold text-slate-900">Lunar Hospitals Audit Stream</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-500">{auditLogs.length} events logged</span>
                  <button
                    type="button"
                    onClick={() => setShowNotifications(false)}
                    className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                    title="Close notifications"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="max-h-72 overflow-y-auto space-y-2">
                {auditLogs.slice(0, 5).map((log) => (
                  <div key={log.id} className="p-2 rounded-lg bg-slate-50 border border-slate-100 text-xs">
                    <div className="flex items-center justify-between font-medium text-slate-800">
                      <span>{log.action}</span>
                      <span className="text-[10px] text-slate-600 font-mono">{log.timestamp}</span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">{log.details}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Top Header Logged-in User Profile Section */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => setShowProfileDropdown(!showProfileDropdown)}
            className="flex items-center gap-2 pl-2 pr-1.5 sm:pl-2.5 sm:pr-2 py-1 bg-slate-900 text-white hover:bg-slate-800 rounded-lg transition-colors shadow-xs cursor-pointer"
            aria-label="User Profile Menu"
          >
            <div className="w-6 h-6 rounded-md bg-teal-600 flex items-center justify-center font-bold text-xs text-white shrink-0">
              {initials}
            </div>
            <div className="text-left hidden md:block">
              <div className="text-xs font-semibold leading-tight flex items-center gap-1">
                <span className="max-w-[120px] truncate">{displayName}</span>
                <ShieldCheck className="w-3 h-3 text-teal-400 shrink-0" />
              </div>
              <div className="text-[10px] text-slate-300 leading-tight truncate max-w-[120px]">{displayRole}</div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-300" />
          </button>

          {showProfileDropdown && (
            <div className="absolute right-0 mt-2 w-[calc(100vw-1.5rem)] max-w-xs sm:w-72 bg-white rounded-xl shadow-xl border border-slate-200 p-3 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <div className="w-10 h-10 rounded-lg bg-teal-600 flex items-center justify-center font-bold text-sm text-white shrink-0">
                  {initials}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-slate-900 truncate">{displayName}</div>
                  <div className="text-[11px] text-teal-700 font-semibold truncate">{displayRole}</div>
                  {user?.email && (
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">{user.email}</div>
                  )}
                </div>
              </div>

              <div className="py-2.5 text-[11px] text-slate-500 leading-relaxed border-b border-slate-100">
                Logged in with authenticated <span className="font-semibold text-slate-700">{displayRole}</span> permissions at Lunar Hospitals.
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors text-xs font-semibold cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5 text-rose-600" />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;