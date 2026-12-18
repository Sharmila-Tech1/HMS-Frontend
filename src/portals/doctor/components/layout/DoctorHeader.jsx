import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useDoctorStore } from '../../stores/useDoctorStore';
import {
  Menu,
  Bell,
  AlertTriangle,
  AlertOctagon,
  Clock,
  Calendar,
  CheckCircle2,
  ChevronDown,
  User,
  Plus,
  Activity,
  LogOut,
} from 'lucide-react';

import { initialDoctors } from '../../../superadmin/data/mockData';
import { formatDoctorDisplayName } from '../../../../utils/format.jsx';

export const DoctorHeader = ({ onMobileMenuToggle }) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    activeDoctor,
    notifications,
    toggleNotificationDrawer,
    openEmergencyModal,
    activeEmergencyCase,
    activeTab,
    setActiveTab,
    logout,
    switchDoctor,
  } = useDoctorStore();

  const [currentTime, setCurrentTime] = useState('');
  const [currentDate, setCurrentDate] = useState('');
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);

  const allDoctors = useMemo(() => {
    try {
      const saved = localStorage.getItem('lunar_doctors_v2');
      const docs = saved ? JSON.parse(saved) : initialDoctors;
      return docs.filter((d) => d.isActive !== false);
    } catch {
      return initialDoctors;
    }
  }, [isProfileMenuOpen]);

  useEffect(() => {
    const updateDateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      );
      // Automatically updates dynamically day by day
      setCurrentDate(
        now.toLocaleDateString('en-US', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      );
    };
    updateDateTime();
    const interval = setInterval(updateDateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const criticalCount = notifications.filter((n) => !n.read && n.priority === 'critical').length;


  const handleNavigateTab = (tab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
      {/* Left: Mobile Toggle */}
      <div className="flex items-center gap-3">
        <button
          onClick={onMobileMenuToggle}
          className="lg:hidden p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Live Clock & Hospital Date (Clean Monochrome Black Theme) */}
        <div className="hidden lg:flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl bg-white border border-slate-200/90 shadow-2xs text-xs">
          <div className="flex items-center gap-1.5 text-black font-black font-mono">
            <Clock className="w-3.5 h-3.5 text-black" />
            <span className="tracking-tight">{currentTime || '10:30:00 AM'}</span>
          </div>

          <span className="text-slate-300 font-bold">|</span>

          <div className="flex items-center gap-1.5 text-black font-black font-sans">
            <Calendar className="w-3.5 h-3.5 text-black" />
            <span className="tracking-tight">
              {currentDate || 'Today'}
            </span>
          </div>
        </div>

        {/* Urgent Emergency Alert Display (UI only - action commented out) */}
        <button
          type="button"
          /* Action removed/commented out:
          onClick={() => {
            handleNavigateTab('emergency');
            openEmergencyModal();
          }}
          */
          className={`relative flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-default select-none border ${activeEmergencyCase?.status === 'Attended'
            ? 'bg-rose-50 text-rose-700 border-rose-300 shadow-[0_0_12px_rgba(244,63,94,0.18)] ring-1 ring-rose-300/80'
            : 'bg-gradient-to-r from-rose-600 to-red-600 text-white border-rose-500 shadow-md shadow-rose-900/15'
            }`}
          title="Emergency Alert"
        >
          <span className="relative flex h-2 w-2">
            <span
              className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${activeEmergencyCase?.status === 'Attended' ? 'bg-rose-500' : 'bg-white'
                }`}
            />
            <span
              className={`relative inline-flex rounded-full h-2 w-2 ${activeEmergencyCase?.status === 'Attended' ? 'bg-rose-600' : 'bg-white'
                }`}
            />
          </span>

          <AlertOctagon
            className={`w-3.5 h-3.5 ${activeEmergencyCase?.status === 'Attended'
              ? 'text-rose-600 animate-pulse'
              : 'text-white animate-pulse'
              }`}
          />
          <span className="hidden sm:inline">
            {activeEmergencyCase?.status === 'Attended' ? 'Emergency Attended' : 'Emergency Alert'}
          </span>
          <span
            className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${activeEmergencyCase?.status === 'Attended'
              ? 'bg-rose-200 text-rose-900'
              : 'bg-white/25 text-white'
              }`}
          >
            1
          </span>
        </button>


        {/* Profile Dropdown */}
        <div className="relative">
          <button
            onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
            className="flex items-center gap-2.5 p-1 pl-1.5 pr-2 rounded-xl hover:bg-slate-100/80 transition-colors cursor-pointer border border-transparent hover:border-slate-200"
          >
            <img
              src={activeDoctor.avatar || '/assets/doctor-profile.png'}
              alt={activeDoctor.name}
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = '/assets/doctor-profile.png';
              }}
              className="w-8 h-8 rounded-full object-cover border border-slate-200 shadow-2xs"
            />
            <div className="hidden lg:block text-left">
              <span className="block text-xs font-bold text-slate-800 leading-tight">
                {activeDoctor.name}
              </span>
              <span className="block text-[10px] text-slate-400 font-medium leading-tight truncate max-w-[140px]">
                {activeDoctor.specialization || activeDoctor.qualificationDegree || 'Cardiology'}
              </span>
            </div>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>

          {isProfileMenuOpen && (
            <div className="absolute right-0 mt-1.5 w-56 bg-white rounded-xl shadow-xl border border-slate-200/80 py-2 z-40">
              <div className="px-4 py-2 border-b border-gray-100">
                <p className="text-xs font-bold text-gray-900 truncate">
                  {formatDoctorDisplayName(activeDoctor.name)}
                </p>
                <p className="text-[11px] text-gray-500 truncate">
                  {activeDoctor.registrationNumber
                    ? `Reg: ${activeDoctor.registrationNumber}`
                    : (activeDoctor.username ? `@${activeDoctor.username}` : activeDoctor.email)}
                </p>
              </div>

              <button
                onClick={() => {
                  handleNavigateTab('profile');
                  setIsProfileMenuOpen(false);
                }}
                className="w-full flex items-center gap-2 px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors text-left cursor-pointer"
              >
                <User className="w-3.5 h-3.5 text-gray-400" />
                <span>My Profile & Slots</span>
              </button>

              <button
                onClick={() => {
                  handleNavigateTab('schedule');
                  setIsProfileMenuOpen(false);
                }}
                className="w-full flex items-center gap-2 px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors text-left cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5 text-gray-400" />
                <span>Today's Roster</span>
              </button>

              <div className="my-1 border-t border-gray-100" />

              {/* Quick Doctor Workspace Switcher */}
              {/* <div className="px-4 py-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold block">
                  Switch Doctor View
                </span>
              </div> */}
              {/* <div className="max-h-36 overflow-y-auto divide-y divide-gray-50">
                {allDoctors.map((doc) => {
                  const isCurrent = String(activeDoctor.id) === String(doc.id);
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => {
                        switchDoctor(doc.id);
                        setIsProfileMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-4 py-1.5 text-xs text-left cursor-pointer transition-colors ${
                        isCurrent
                          ? 'bg-emerald-50 text-emerald-900 font-bold'
                          : 'text-slate-700 hover:bg-slate-50 font-medium'
                      }`}
                    >
                      <span className="truncate">{doc.name}</span>
                    </button>
                  );
                })}
              </div> */}

              <div className="my-1 border-t border-gray-100" />

              <button
                onClick={() => {
                  setIsProfileMenuOpen(false);
                  logout();
                  navigate('/login', { replace: true });
                }}
                className="w-full flex items-center gap-2 px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 transition-colors text-left cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 text-rose-600" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
