import React, { useEffect } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  getValidAuthSession,
  getRolePortalPath,
  normalizeRole,
  performLogout,
  isLogoutRedirectInProgress,
} from '../../utils/authSession';

/**
 * Route guard component that verifies active session authentication and role authorization.
 * Prevents unauthorized access and locks the browser back button so authenticated users
 * cannot leave their portal via browser navigation (they must use the portal's Logout button).
 */
export const ProtectedRoute = ({ children, allowedRole, allowedRoles }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const session = getValidAuthSession();

  useEffect(() => {
    // Capture the current portal URL
    const portalUrl = window.location.href;

    // Trap backward navigation by pushing an identical history state entry upon portal load/route change
    try {
      window.history.pushState(null, '', portalUrl);
    } catch { }

    const verifyAuth = () => {
      if (isLogoutRedirectInProgress()) return;

      const activeSession = getValidAuthSession();
      if (!activeSession.isAuthenticated) {
        performLogout('/login');
        return;
      }

      if (allowedRole || allowedRoles) {
        const expectedRoles = (allowedRoles || (allowedRole ? [allowedRole] : [])).map(normalizeRole);
        const isRoleMatch = Boolean(activeSession.role) && expectedRoles.includes(activeSession.role);

        if (!isRoleMatch) {
          navigate(getRolePortalPath(activeSession.role), { replace: true });
        }
      }
    };

    // Lock back button: When user clicks Back in the browser while logged into any portal,
    // re-push the portal URL to lock navigation so they cannot exit the portal via browser back.
    const handlePopState = () => {
      if (isLogoutRedirectInProgress()) return;

      const activeSession = getValidAuthSession();
      if (activeSession.isAuthenticated) {
        try {
          window.history.pushState(null, '', portalUrl);
        } catch { }
        verifyAuth();
      } else {
        performLogout('/login');
      }
    };

    // Protect against browser back button / bfcache (Back-Forward Cache) restoration
    const handlePageShow = (event) => {
      if (isLogoutRedirectInProgress()) return;

      const activeSession = getValidAuthSession();
      if (event.persisted || !activeSession.isAuthenticated) {
        if (!activeSession.isAuthenticated) {
          performLogout('/login');
        } else {
          verifyAuth();
        }
      } else {
        try {
          window.history.pushState(null, '', portalUrl);
        } catch { }
      }
    };

    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('storage', verifyAuth);
    window.addEventListener('auth-change', verifyAuth);

    return () => {
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('storage', verifyAuth);
      window.removeEventListener('auth-change', verifyAuth);
    };
  }, [navigate, allowedRole, allowedRoles, location.pathname, location.search]);

  if (!session.isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (allowedRole || allowedRoles) {
    const expectedRoles = (allowedRoles || (allowedRole ? [allowedRole] : [])).map(normalizeRole);
    const isRoleMatch = Boolean(session.role) && expectedRoles.includes(session.role);

    if (!isRoleMatch) {
      return <Navigate to={getRolePortalPath(session.role)} replace />;
    }
  }

  return children;
};

export default ProtectedRoute;
