/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState } from "react";

const AuthContext = createContext(null);

const STORAGE_KEY = "hydroassist_user";

const demoUsers = {
  Guest: { name: "Guest User", role: "Guest", initials: "GU" },
  User: { name: "Ravi Patil", role: "User", initials: "RP" },
  Admin: { name: "Admin Officer", role: "Admin", initials: "AO" },
};

export function AuthProvider({ children }) {
  // does not log the person out (demo auth only).
  const [user, setUser] = useState(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const login = (role) => {
    const next = demoUsers[role] || demoUsers.Guest;
    setUser(next);
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* storage unavailable: login still works for this session */
    }
  };

  const logout = () => {
    setUser(null);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  };

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
