import React, { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Sidebar, MobileSidebar } from './Sidebar';
import { PharmacyHeader } from './PharmacyHeader';
import { usePharmacyStore } from '../store/pharmacyStore';

export const PharmacyLayout = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const finishLoading = usePharmacyStore((s) => s.finishLoading);
  const location = useLocation();
  const navigate = useNavigate();

  // Pages opened with an instruction ("open this medicine", "create a PO for this") read it once
  // when they load. The browser keeps it on refresh, so clear it — otherwise F5 reopens what was closed.
  useEffect(() => {
    if (location.state) navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
  }, [location, navigate]);

  useEffect(() => {
    const t = setTimeout(finishLoading, 450);
    return () => clearTimeout(t);
  }, [finishLoading]);

  // Scrolling over a focused number box would silently change its value (browser default).
  // Drop focus first, and if the wheel is over that box itself also cancel the wheel so no
  // browser can step the value. Capture phase on window runs before anything else.
  // One listener covers every number input in the pharmacy portal (opening stock, pack size, prices...).
  useEffect(() => {
    const onWheel = (e) => {
      const el = document.activeElement;
      if (el?.type !== 'number') return;
      el.blur();
      // ponytail: that one wheel tick won't scroll the modal; the next one does (box is no longer focused)
      if (e.target === el) e.preventDefault();
    };
    window.addEventListener('wheel', onWheel, { passive: false, capture: true });
    return () => window.removeEventListener('wheel', onWheel, { capture: true });
  }, []);

  return (
    <div className="pharmacy-portal min-h-screen bg-[#F8FAF9] text-slate-900 flex">
      <Sidebar />
      <MobileSidebar open={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="flex-1 min-w-0 flex flex-col">
        <PharmacyHeader onOpenMenu={() => setMobileOpen(true)} />
        <main className="flex-1 min-w-0 px-4 sm:px-6 py-6 max-w-[1600px] w-full mx-auto overflow-x-hidden">
          {/* Keying by pathname remounts this wrapper on every navigation,
              which restarts the pp-page-in animation — gives every
              pharmacist page the same subtle transition from one place. */}
          <div key={location.pathname} className="pp-page-transition">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
