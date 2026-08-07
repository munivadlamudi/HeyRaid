import React, { createContext, useContext, useEffect, useState } from "react";
import { api, apiErrorMessage, clearToken, getToken, setToken } from "../api/client";
import { connectAdminSocket, disconnectSocket } from "../api/sockets";
import type { User } from "../types";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get("/auth/me")
      .then(({ data }) => {
        if (data.user.role !== "ADMIN") throw new Error("Not an admin account");
        setUser(data.user);
        connectAdminSocket(token);
      })
      .catch(() => clearToken())
      .finally(() => setLoading(false));
  }, []);

  async function login(email: string, password: string) {
    setError(null);
    try {
      const { data } = await api.post("/auth/login", { email, password });
      if (data.user.role !== "ADMIN") {
        setError("This account is not an admin account.");
        return;
      }
      setToken(data.token);
      setUser(data.user);
      connectAdminSocket(data.token);
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }

  function logout() {
    clearToken();
    disconnectSocket();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, error, login, logout }}>{children}</AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
