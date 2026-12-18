import React, { useState } from 'react';
import { DoctorSidebar } from './DoctorSidebar';
import { DoctorHeader } from './DoctorHeader';
import { NotificationDrawer } from '../notifications/NotificationDrawer';
import { EmergencyCaseModal } from '../emergency/EmergencyCaseModal';
import { ToastContainer } from '../common/Toast';

export const DoctorLayout = ({ children }) => {
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F4F8F6] flex font-sans text-slate-900 antialiased overflow-x-hidden relative">
      {/* Desktop Sidebar */}
      <div className="hidden lg:block w-64 shrink-0 h-screen sticky top-0 z-40 border-r border-slate-200/80 bg-white">
        <DoctorSidebar />
      </div>

      {/* Mobile Sidebar Overlay */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            onClick={() => setIsMobileOpen(false)}
            className="fixed inset-0 bg-gray-900/50 backdrop-blur-xs"
          />
          <div className="relative w-72 max-w-[80vw] h-full bg-white z-10 shadow-2xl">
            <DoctorSidebar
              isMobileOpen={isMobileOpen}
              setIsMobileOpen={setIsMobileOpen}
            />
          </div>
        </div>
      )}

      {/* Main Workspace Column */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Global Top Header */}
        <DoctorHeader onMobileMenuToggle={() => setIsMobileOpen(!isMobileOpen)} />

        {/* Main Content Area */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Slide-out Notification Drawer */}
      <NotificationDrawer />

      {/* Emergency Case Modal Popup */}
      <EmergencyCaseModal />

      {/* Global In-Portal Toasts */}
      <ToastContainer />
    </div>
  );
};

export default DoctorLayout;
