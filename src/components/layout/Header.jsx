import React from 'react';
import { useScrollProgress } from '../../hooks/useScrollProgress';
import { useUIStore } from '../../stores/uiStore';
import { Search, ArrowRight, Menu, UserPlus } from 'lucide-react';
import { LunarLogo } from '../visual/LunarLogo';
import { Link } from 'react-router-dom';

export const Header = () => {
  const { isScrolled } = useScrollProgress();
  const { toggleCommandPalette, openAppointmentModal, openPatientRegisterModal, toggleMobileNav, setCursorMode } = useUIStore();

  return (
    <header className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${isScrolled
      ? 'bg-white/95 backdrop-blur-md py-3.5 border-b border-slate-200/80 shadow-sm text-slate-900'
      : 'bg-transparent py-5 text-slate-900'}`}>
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4">

          {/* Logo - LUNAR HOSPITALS with Half Moon Logo */}
          <Link to="/#hero" className="flex items-center gap-3 shrink-0 group">
            <LunarLogo className="w-8 h-8" />
            <div className="flex flex-col">
              <div className="text-sm sm:text-base font-black tracking-widest text-slate-900 uppercase font-sans leading-none flex items-center gap-1.5">
                <span>LUNAR HOSPITALS</span>
              </div>
              <div className="text-[9px] tracking-widest text-teal-800 font-mono uppercase mt-0.5 font-semibold">
                ADVANCED MULTISPECIALITY CARE
              </div>
            </div>
          </Link>

          {/* Center Navigation + Search & Book Appointment */}
          <div className="hidden lg:flex items-center gap-4 xl:gap-6">
            <nav className="flex items-center gap-4 xl:gap-6 text-xs font-sans tracking-wide font-medium text-slate-700">
              <Link to="/#hero" className="hover:text-teal-700 transition-colors">Home</Link>
              <Link to="/#about" className="hover:text-teal-700 transition-colors">About</Link>
              <Link to="/specialities" className="hover:text-teal-700 transition-colors">Specialities</Link>
              <Link to="/doctors" className="hover:text-teal-700 transition-colors">Our Doctors</Link>
              <Link to="/#at-a-glance" className="hover:text-teal-700 transition-colors">Patient Care</Link>
            </nav>

            {/* Divider right after Patient Care */}
            <span className="w-px h-4 bg-slate-300 shrink-0" />

            {/* Search, Book Appointment & Register Patient */}
            <div className="flex items-center gap-2 xl:gap-2.5">
              {/* <button onClick={toggleCommandPalette} onMouseEnter={() => setCursorMode('explore')} onMouseLeave={() => setCursorMode('default')} className="p-1.5 text-slate-600 hover:text-teal-700 hover:bg-slate-100 rounded-full transition-colors cursor-pointer" aria-label="Search">
                <Search className="w-4 h-4" />
              </button> */}

              <button onClick={() => openAppointmentModal()} onMouseEnter={() => setCursorMode('book')} onMouseLeave={() => setCursorMode('default')} className="inline-flex items-center gap-2 px-3.5 xl:px-4 py-2 text-xs font-mono tracking-wider xl:tracking-widest font-semibold text-slate-800 border border-slate-300 rounded-full hover:border-teal-700 hover:text-teal-800 hover:bg-teal-50/50 transition-all cursor-pointer shadow-xs whitespace-nowrap">
                <span>BOOK APPOINTMENT</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-700" />
              </button>

              <button
                id="header-register-patient-btn"
                onClick={() => openPatientRegisterModal()}
                onMouseEnter={() => setCursorMode('book')}
                onMouseLeave={() => setCursorMode('default')}
                className="inline-flex items-center gap-1.5 px-3.5 xl:px-4 py-2 text-xs font-mono tracking-wider xl:tracking-widest font-semibold text-teal-900 bg-teal-50/90 hover:bg-teal-700 hover:text-white border border-teal-600/30 hover:border-teal-700 rounded-full transition-all cursor-pointer shadow-xs whitespace-nowrap group"
              >
                <UserPlus className="w-3.5 h-3.5 text-teal-700 group-hover:text-white transition-colors" />
                <span>REGISTER PATIENT</span>
              </button>
            </div>
          </div>

          {/* Right Action Controls: Login */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <Link
              to="/login"
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 border border-teal-800 rounded-full transition-all cursor-pointer shadow-xs whitespace-nowrap"
            >
              Login
            </Link>

            {/* Mobile Search Trigger */}
            {/* <button onClick={toggleCommandPalette} className="lg:hidden p-2 text-slate-600 hover:text-teal-700 transition-colors" aria-label="Search">
              <Search className="w-4 h-4" />
            </button> */}

            {/* Mobile Menu Trigger */}
            <button onClick={toggleMobileNav} className="lg:hidden p-2 text-slate-700 hover:text-teal-700" aria-label="Open navigation drawer">
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
