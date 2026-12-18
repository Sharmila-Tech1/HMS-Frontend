
import { useState, useEffect } from 'react';
import { authService } from '../services/authService';
import { clearInFlightRequests } from '../../../axios/axios';
import {
  getValidAuthSession,
  setAuthSession,
  performLogout,
} from '../../../utils/authSession';

export const useAuth = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const [user, setUser] = useState(() => getValidAuthSession().user);

  useEffect(() => {
    const handleAuthChange = () => {
      setUser(getValidAuthSession().user);
    };

    window.addEventListener('storage', handleAuthChange);
    window.addEventListener('auth-change', handleAuthChange);
    window.addEventListener('auth-logout', handleAuthChange);

    return () => {
      window.removeEventListener('storage', handleAuthChange);
      window.removeEventListener('auth-change', handleAuthChange);
      window.removeEventListener('auth-logout', handleAuthChange);
    };
  }, []);

  const login = async (email, password, role = null) => {
    setIsLoading(true);
    setError(null);

    try {
      // role = null means Admin / SuperAdmin common login
      // Otherwise, selected role API will be called.
      const response = await authService.login(
        email,
        password,
        role
      );

      const userRole =
        response?.user?.role ||
        response?.role ||
        response?.user?.roleName;

      if (!userRole) {
        throw new Error('User role was not returned by the server.');
      }

      if (!response?.token) {
        throw new Error('Authentication token was not returned.');
      }

      const userData = {
        ...response.user,
        role: userRole,
      };

      // Clear any cached requests/state and store session strictly in sessionStorage
      clearInFlightRequests();
      setAuthSession({
        token: response.token,
        refreshToken: response.refreshToken,
        user: userData,
      });

      setUser(getValidAuthSession().user || userData);

      return response;

    } catch (err) {
      setError(
        err.message || 'An error occurred during login.'
      );
      throw err;

    } finally {
      setIsLoading(false);
    }
  };

  const logout = (redirectTo = '/login') => {
    setUser(null);
    clearInFlightRequests();
    performLogout(typeof redirectTo === 'string' ? redirectTo : '/login');
  };

  const isAuthenticated = getValidAuthSession().isAuthenticated;

  const clearError = () => setError(null);

  return {
    login,
    logout,
    isLoading,
    error,
    clearError,
    user,
    isAuthenticated,
  };
};
