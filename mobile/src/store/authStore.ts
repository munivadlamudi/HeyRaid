import { create } from "zustand";
import { secureStorage } from "./secureStorage";
import type { DriverProfile, User } from "../types";

const TOKEN_KEY = "rideapp_token";

interface AuthState {
  token: string | null;
  user: User | null;
  driverProfile: DriverProfile | null;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setSession: (token: string, user: User, driverProfile?: DriverProfile | null) => Promise<void>;
  setDriverProfile: (driverProfile: DriverProfile) => void;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  user: null,
  driverProfile: null,
  hydrated: false,

  hydrate: async () => {
    const token = await secureStorage.getItem(TOKEN_KEY);
    set({ token, hydrated: true });
  },

  setSession: async (token, user, driverProfile = null) => {
    await secureStorage.setItem(TOKEN_KEY, token);
    set({ token, user, driverProfile });
  },

  setDriverProfile: (driverProfile) => set({ driverProfile }),

  logout: async () => {
    await secureStorage.deleteItem(TOKEN_KEY);
    set({ token: null, user: null, driverProfile: null });
  },
}));
