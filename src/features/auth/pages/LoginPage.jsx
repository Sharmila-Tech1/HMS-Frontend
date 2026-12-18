
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import LoginForm from '../components/LoginForm';
import { useAuth } from '../hooks/useAuth';
import { useDoctorStore } from '../../../portals/doctor/stores/useDoctorStore';
import { getRolePortalPath, preloadPortalByPath } from '../../../app/App';
import { clearAuthSession } from '../../../utils/authSession';

const LoginPage = () => {
  const { login, isLoading, error, clearError } = useAuth();
  const navigate = useNavigate();
  const [isRedirecting, setIsRedirecting] = useState(false);
  const isSubmittingRef = useRef(false);

  // Ensure /login always starts with a clean, unauthenticated session so stale tokens
  // never auto-redirect back into a previous portal.
  useEffect(() => {
    if (!isSubmittingRef.current) {
      clearAuthSession();
    }
  }, []);

  const handleLoginSubmit = async (credentials) => {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setIsRedirecting(true);
    try {
      const response = await login(
        credentials.email,
        credentials.password,
        credentials.role
      );

      // Role returned by backend
      const resolvedRole =
        response?.user?.role ||
        response?.role ||
        response?.user?.roleName ||
        response?.roleName;

      if (!resolvedRole) {
        throw new Error(
          'Unable to identify the logged-in user role.'
        );
      }

      // Doctor-specific login
      if (String(resolvedRole).toLowerCase() === 'doctor') {
        useDoctorStore.getState().login(
          credentials.email,
          credentials.password
        );
      }

      const targetPortal = getRolePortalPath(resolvedRole);
      // Preload the portal chunk before navigating so React commits the portal in one frame without flashing /login
      await preloadPortalByPath(targetPortal);
      navigate(targetPortal, { replace: true });
    } catch (err) {
      isSubmittingRef.current = false;
      setIsRedirecting(false);
      console.error('Login error:', err);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fcfb] flex flex-col items-center pt-24 px-4 relative overflow-hidden">

      <div className="absolute top-20 left-0 w-full text-center pointer-events-none select-none opacity-5 overflow-hidden">
        <h1 className="text-[12rem] font-black tracking-tighter text-gray-900 whitespace-nowrap">
          PORTAL ACCESS
        </h1>
      </div>

      <div className="relative z-10 w-full max-w-4xl text-center mb-6">
        <div className="inline-block px-4 py-1 rounded-full border border-teal-200 bg-teal-50 text-teal-800 text-xs font-bold uppercase tracking-widest mb-3">
          <span className="mr-2">🔒</span>
          Secure Portal Access
        </div>

        <h1 className="text-4xl sm:text-4xl font-black text-[#0f2130] tracking-tight mb-3 uppercase">
          ACCESS YOUR{' '}
          <span className="text-teal-700">
            DASHBOARD.
          </span>
        </h1>

        <p className="text-gray-500 text-base sm:text-sm max-w-xl mx-auto">
          Please select your authorized role and enter your
          credentials to access the secure Lunar Hospitals network.
        </p>
      </div>

      <div className="relative z-10 w-full">
        {error && (
          <div className="max-w-lg mx-auto mb-3 p-3 bg-red-50 text-red-700 text-sm font-semibold rounded-lg text-center border border-red-100">
            {error}
          </div>
        )}

        <LoginForm
          onSubmit={handleLoginSubmit}
          isLoading={isLoading || isRedirecting}
          onRoleChange={() => clearError?.()}
        />
      </div>
    </div>
  );
};

export default LoginPage;
