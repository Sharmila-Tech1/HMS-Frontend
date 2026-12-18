import { useEffect, useState } from 'react';

// Persists Staff-portal-only demo state to localStorage under staff_* keys.
export function useLocalStorageState(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const stored = window.localStorage.getItem(key);
      return stored ? JSON.parse(stored) : initialValue;
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // storage unavailable (private mode / quota) — demo state stays in-memory only
    }
  }, [key, value]);

  return [value, setValue];
}
