import { createContext, useContext, useState } from "react";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // null means logged out. Otherwise, it holds the user object.
  const [user, setUser] = useState(null);

  const login = (role) => {
    const demoUsers = {
      Guest: { name: "Guest User", role: "Guest", initials: "GU" },
      User: { name: "Ravi Patil", role: "User", initials: "RP" },
      Admin: { name: "Admin Officer", role: "Admin", initials: "AO" },
    };
    setUser(demoUsers[role] || demoUsers.Guest);
  };

  const logout = () => setUser(null);

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);