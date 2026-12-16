"use client";

import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from "react";

export type Role = "JOB_SEEKER" | "RECRUITER" | "ADMIN";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: Role;
  phone?: string | null;
  location?: string | null;
  headline?: string | null;
  summary?: string | null;
  skills?: string[];
  education?: any[];
  experience?: any[];
  projects?: any[];
  certifications?: any[];
  linkedinUrl?: string | null;
  githubUrl?: string | null;
  portfolioUrl?: string | null;
  company?: {
    id: string;
    name: string;
    website?: string | null;
    industry?: string | null;
    size?: string | null;
    location?: string | null;
    description?: string | null;
    verified?: boolean;
  } | null;
  resume?: {
    id: string;
    fileName: string;
    originalName: string;
    fileSize: number;
    createdAt: string;
  } | null;
}

interface AppContextType {
  user: UserProfile | null;
  loading: boolean;
  setUser: (u: UserProfile | null) => void;
  refreshUser: () => Promise<void>;
  login: (email: string, password: string) => Promise<{ success: boolean; message?: string }>;
  register: (data: { email: string; password: string; name: string; role: "JOB_SEEKER" | "RECRUITER"; companyName?: string }) => Promise<{ success: boolean; message?: string }>;
  logout: () => Promise<void>;
  demoLogin: (role: Role) => Promise<void>;
}

const AppContext = createContext<AppContextType | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setUser(json.data);
          return;
        }
      }
      setUser(null);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  async function login(email: string, password: string) {
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error?.message || "Login failed" };
      }
      await refreshUser();
      return { success: true };
    } catch {
      return { success: false, message: "Network connection error" };
    }
  }

  async function register(payload: { email: string; password: string; name: string; role: "JOB_SEEKER" | "RECRUITER"; companyName?: string }) {
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error?.message || "Registration failed" };
      }
      await refreshUser();
      return { success: true };
    } catch {
      return { success: false, message: "Network connection error" };
    }
  }

  async function logout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      setUser(null);
    }
  }

  async function demoLogin(role: Role) {
    try {
      setLoading(true);
      const res = await fetch("/api/auth/dev-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      if (res.ok) {
        await refreshUser();
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppContext.Provider
      value={{
        user,
        loading,
        setUser,
        refreshUser,
        login,
        register,
        logout,
        demoLogin,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
