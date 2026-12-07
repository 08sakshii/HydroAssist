import { NavLink, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { LogOut } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const navItems = [
  { to: "/", label: "dashboard" },
  { to: "/assistant", label: "assistant" },
  { to: "/borewell", label: "borewell" },
  { to: "/compare", label: "compare" },
  { to: "/trends", label: "trends" },
  { to: "/scenario", label: "scenario" },
  { to: "/explorer", label: "explorer" },
];

export default function Sidebar({ onNavigate }) {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const displayUser = user || {
    name: "Guest User",
    role: "Prototype mode",
    initials: "GU",
  };

  return (
    <aside className="h-full flex flex-col bg-white border-r border-border">
      <div className="px-6 h-16 flex items-center border-b border-border">
        <span className="font-bold text-xl text-ink tracking-tight">
          Hydro<span className="text-teal">Assist</span>
        </span>
      </div>

      <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
        {/* 1. Standard Navigation */}
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/"}
            onClick={onNavigate}
            className={({ isActive }) =>
              `block px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                isActive
                  ? "bg-subtle text-teal border-l-4 border-teal pl-3 shadow-sm"
                  : "text-muted hover:bg-subtle/50 hover:text-ink border-l-4 border-transparent"
              }`
            }>
            {t(item.label)}
          </NavLink>
        ))}

        {/* 2. Personal Section (Show ONLY to User role) */}
        {user?.role === "User" && (
          <div className="pt-4 mt-4 border-t border-border">
            <p className="px-4 text-xs font-semibold text-muted uppercase tracking-wider mb-2">
              Personal
            </p>
            <NavLink
              to="/workspace"
              onClick={onNavigate}
              className={({ isActive }) =>
                `block px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? "bg-subtle text-teal border-l-4 border-teal pl-3 shadow-sm"
                    : "text-muted hover:bg-subtle/50 hover:text-ink border-l-4 border-transparent"
                }`
              }>
              My Workspace
            </NavLink>
          </div>
        )}

        {/* 3. Admin Section (Show ONLY to Admin role) */}
        {user?.role === "Admin" && (
          <div className="pt-4 mt-4 border-t border-border">
            <p className="px-4 text-xs font-semibold text-muted uppercase tracking-wider mb-2">
              Admin
            </p>
            <NavLink
              to="/admin"
              onClick={onNavigate}
              className={({ isActive }) =>
                `block px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? "bg-subtle text-teal border-l-4 border-teal pl-3 shadow-sm"
                    : "text-muted hover:bg-subtle/50 hover:text-ink border-l-4 border-transparent"
                }`
              }>
              Data Administration
            </NavLink>
          </div>
        )}
      </nav>

      {/* User Profile Section */}
      <div className="border-t border-border p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full bg-aqua/20 flex items-center justify-center text-teal text-xs font-bold border border-aqua/30 flex-shrink-0">
              {displayUser.initials}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink truncate">
                {displayUser.name}
              </p>
              <p className="text-xs text-muted truncate">{displayUser.role}</p>
            </div>
          </div>
          {user && (
            <button
              onClick={handleLogout}
              className="p-2 text-muted hover:text-over hover:bg-over/10 rounded-lg transition-colors"
              title="Log out">
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
