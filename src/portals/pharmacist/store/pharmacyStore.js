import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { pharmacyService } from '../services/pharmacyService';

// Adjust Stock: which way each type moves a batch. 'Returned' = sent back from hospital stock
// to the supplier, so it REMOVES stock. Shared with the Adjust Stock form so the preview, the
// review screen and the saved quantity always use the same calculation.
const ADD_TYPES = new Set(['Stock Received', 'Manual Addition']);
export const adjustmentDelta = (type, quantity) =>
  type === 'Correction' ? quantity : ADD_TYPES.has(type) ? Math.abs(quantity) : -Math.abs(quantity);

const seedData = () => ({
  readNotificationKeys: [],
});

// The data that is saved in the browser. UI-only state (isLoading) is not.
const PERSISTED_KEYS = ['readNotificationKeys'];

// localStorage can be full, blocked or missing (private mode): never let that break the app.
const safeLocalStorage = {
  getItem: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  setItem: (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage full or blocked — keep working in memory */ } },
  removeItem: (k) => { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};

export const usePharmacyStore = create(persist((set, get) => ({
  ...seedData(),
  isLoading: true,
  // Logged-in pharmacist's profile from the backend. Session only — never saved in the browser.
  // profileStatus: 'idle' | 'loading' | 'ready' | 'missing' (no profile yet) | 'error' | 'expired' (token rejected)
  profile: null,
  profileStatus: 'idle',

  loadProfile: async () => {
    set({ profileStatus: 'loading' });
    try {
      const profile = await pharmacyService.getMyProfile();
      set({ profile, profileStatus: profile ? 'ready' : 'missing' });
    } catch (error) {
      set({ profile: null, profileStatus: error.response?.status === 401 ? 'expired' : 'error' });
    }
  },

  updateProfile: async (payload) => {
    const res = await pharmacyService.updateMyProfile(payload);
    await get().loadProfile();
    return res;
  },

  clearProfile: () => set({ profile: null, profileStatus: 'idle' }),

  finishLoading: () => set({ isLoading: false }),

  // ---- Notifications -------------------------------------------------------
  // Notifications are generated live from stock/prescription state (utils/notifications.js);
  // only which ones have been read is stored.
  markNotificationRead: (key) =>
    set((state) => (state.readNotificationKeys.includes(key) ? state : { readNotificationKeys: [...state.readNotificationKeys, key] })),
  markAllNotificationsRead: (keys) =>
    set((state) => ({ readNotificationKeys: [...new Set([...state.readNotificationKeys, ...keys])] })),
}), {
  name: 'lunar-pharmacy-v1',
  // v4: all pharmacy data (including the activity log) now comes from the APIs; only read notifications are kept.
  version: 4,
  migrate: (saved) => ({ readNotificationKeys: saved?.readNotificationKeys || [] }),
  storage: createJSONStorage(() => safeLocalStorage),
  partialize: (state) => Object.fromEntries(PERSISTED_KEYS.map((k) => [k, state[k]])),
}));

