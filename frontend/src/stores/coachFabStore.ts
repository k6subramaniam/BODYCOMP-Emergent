import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

const STORAGE_KEY = 'coach_fab_position_v1';

export type FabPosition = { x: number; y: number };

interface CoachFabState {
  isVisible: boolean;
  position: FabPosition | null;
  hydrated: boolean;

  setVisible: (visible: boolean) => void;
  setPosition: (pos: FabPosition) => Promise<void>;
  hydrate: () => Promise<void>;
  resetPosition: () => Promise<void>;
}

export const useCoachFabStore = create<CoachFabState>((set, get) => ({
  isVisible: true,
  position: null,
  hydrated: false,

  setVisible: (visible) => set({ isVisible: visible }),

  setPosition: async (pos) => {
    set({ position: pos });
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(pos));
    } catch {
      // non-fatal
    }
  },

  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (!raw) {
        set({ hydrated: true });
        return;
      }
      const parsed = JSON.parse(raw);
      if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
        set({ position: { x: parsed.x, y: parsed.y }, hydrated: true });
        return;
      }
    } catch {
      // ignore
    }
    set({ hydrated: true });
  },

  resetPosition: async () => {
    set({ position: null });
    try {
      await AsyncStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  },
}));
