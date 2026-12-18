import { useState, useEffect, useCallback } from 'react';

// Loads one server-side page for the Patient / Doctor tables.
// params = { page, pageSize, search, filters }; any change refetches after a short pause so typing doesn't fire a request per key.
export const usePagedList = (fetchPage, params) => {
  const key = JSON.stringify(params);
  const [state, setState] = useState({ items: [], total: 0, loading: true, error: null });
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    const timer = setTimeout(() => {
      fetchPage(JSON.parse(key))
        .then(({ items, total, overallTotal }) => alive && setState({ items, total, overallTotal, loading: false, error: null }))
        .catch((err) => {
          if (!alive) return;
          const status = err.response?.status;
          const error =
            status === 401
              ? 'Session expired. Please log in again.'
              : status === 403
              ? 'Access forbidden: Insufficient administrative privileges.'
              : err.response?.data?.message || err.message || 'Failed to load records.';
          setState((s) => ({ ...s, loading: false, error }));
        });
    }, 300);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [fetchPage, key, reloadCount]);

  const reload = useCallback(() => setReloadCount((n) => n + 1), []);
  return { ...state, reload };
};
