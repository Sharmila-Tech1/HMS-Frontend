import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { MAIN_NAV_ITEMS } from '../../constants/navigation';
import { HOSPITAL_INFO } from '../../constants/hospital';
import { useUIStore } from '../../stores/uiStore';
import { Button } from '../ui/Button';
import { X, Calendar, PhoneCall, Search, ShieldAlert, ChevronRight, User, Building2, Stethoscope, UserPlus } from 'lucide-react';
import { LunarLogo } from '../visual/LunarLogo';

export const MobileNavigation = () => {
  const { isMobileNavOpen, setMobileNavOpen, openAppointmentModal, openPatientRegisterModal, toggleCommandPalette } = useUIStore();
  return (<AnimatePresence>
    {isMobileNavOpen && (<>
      {/* Backdrop */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileNavOpen(false)} className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md lg:hidden" />

      {/* Full Screen Drawer */}
      <motion.div initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 25, stiffness: 200 }} className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-[#06080F]/95 backdrop-blur-2xl border-l border-white/10 p-6 flex flex-col justify-between overflow-y-auto lg:hidden">
        <div>
          {/* Drawer Header */}
          <div className="flex items-center justify-between pb-6 border-b border-white/10">
            <div className="flex items-center gap-2.5">
              <LunarLogo className="w-7 h-7" />
              <div>
                <div className="text-base font-bold text-white">LUNAR HOSPITALS</div>
                <div className="text-[10px] text-cyan-400 font-mono-numbers uppercase">Medical Portal</div>
              </div>
            </div>
            <button onClick={() => setMobileNavOpen(false)} className="p-2 text-slate-400 hover:text-white rounded-lg bg-slate-900 border border-slate-800" aria-label="Close navigation">
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Quick Actions Bar */}
          <div className="my-6 grid grid-cols-3 gap-2">
            <button onClick={() => {
              setMobileNavOpen(false);
              toggleCommandPalette();
            }} className="p-2.5 bg-slate-900/90 border border-slate-800 rounded-xl text-left hover:border-cyan-500/40 cursor-pointer">
              <Search className="w-4 h-4 text-cyan-400 mb-1" />
              <div className="text-xs font-semibold text-slate-200">Search</div>
              <div className="text-[9px] text-slate-400 truncate">Doctors</div>
            </button>
            <button onClick={() => {
              setMobileNavOpen(false);
              openAppointmentModal();
            }} className="p-2.5 bg-cyan-950/40 border border-cyan-500/30 rounded-xl text-left hover:border-cyan-400/60 cursor-pointer">
              <Calendar className="w-4 h-4 text-cyan-400 mb-1" />
              <div className="text-xs font-semibold text-cyan-200">Book Visit</div>
              <div className="text-[9px] text-cyan-400/80 truncate">Appointments</div>
            </button>
            <button onClick={() => {
              setMobileNavOpen(false);
              openPatientRegisterModal();
            }} className="p-2.5 bg-teal-950/40 border border-teal-500/30 rounded-xl text-left hover:border-teal-400/60 cursor-pointer">
              <UserPlus className="w-4 h-4 text-emerald-400 mb-1" />
              <div className="text-xs font-semibold text-teal-200">Register</div>
              <div className="text-[9px] text-teal-400/80 truncate">New Patient</div>
            </button>
          </div>

          {/* Main Nav Links */}
          <div className="space-y-1 my-4">
            {MAIN_NAV_ITEMS.map((item) => (<Link key={item.label} to={item.href} onClick={() => setMobileNavOpen(false)} className="flex items-center justify-between p-3.5 rounded-xl text-slate-200 hover:text-cyan-300 hover:bg-slate-900/60 border border-transparent hover:border-white/5 transition-all text-sm font-medium">
              <span>{item.label}</span>
              <ChevronRight className="w-4 h-4 text-slate-500" />
            </Link>))}
          </div>

          {/* Login Portal Buttons */}
          <div className="pt-2 pb-1 space-y-2">
            <Link
              to="/login"
              onClick={() => setMobileNavOpen(false)}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-medium text-slate-200 bg-slate-900/90 border border-slate-800 hover:border-teal-500/50 transition-all cursor-pointer"
            >
              <User className="w-4 h-4 text-teal-400" />
              <span>Patient Login</span>
            </Link>
            <Link
              to="/login"
              onClick={() => setMobileNavOpen(false)}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold text-white bg-teal-800 hover:bg-teal-700 transition-all cursor-pointer"
            >
              <Building2 className="w-4 h-4 text-teal-200" />
              <span>Hospital Portal Login</span>
            </Link>
          </div>
        </div>

        {/* Drawer Footer Emergency Call */}
        <div className="pt-6 border-t border-white/10 space-y-3">
          <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-600/30 flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-rose-300 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-rose-400" />
                Emergency Helpline
              </div>
              <div className="text-sm font-mono-numbers font-bold text-white mt-1">
                {HOSPITAL_INFO.emergencyNumber}
              </div>
            </div>
            <a href={`tel:${HOSPITAL_INFO.emergencyNumber}`}>
              <Button variant="emergency" size="sm" icon={<PhoneCall className="w-3.5 h-3.5" />}>
                Call
              </Button>
            </a>
          </div>
        </div>
      </motion.div>
    </>)}
  </AnimatePresence>);
};
