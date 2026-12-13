import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Droplets, Lock, Mail } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");

  const handleLogin = (e) => {
    e.preventDefault();
    login("User"); // Default to User role if email form is used
    navigate("/");
  };

  const handleDemoLogin = (role) => {
    login(role);
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-page flex flex-col items-center justify-center p-4">
      {/* Logo Header */}
      <div className="flex flex-col items-center mb-8">
        <div className="w-12 h-12 bg-aqua/20 rounded-xl flex items-center justify-center mb-4">
          <Droplets className="w-6 h-6 text-teal" />
        </div>
        <h1 className="text-3xl font-bold text-ink tracking-tight">
          Hydro<span className="text-teal">Assist</span>
        </h1>
        <p className="text-sm text-muted mt-1">
          Groundwater Intelligence for Maharashtra
        </p>
      </div>

      {/* Login Card */}
      <div className="card w-full max-w-md p-8">
        <h2 className="text-xl font-semibold text-ink">
          Sign in to HydroAssist
        </h2>
        <p className="text-sm text-muted mt-1 mb-6">
          Access saved districts and advanced features
        </p>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="label-sm">Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="input-base pl-10"
                required
              />
            </div>
          </div>
          <div>
            <label className="label-sm">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
              <input
                type="password"
                placeholder="••••••••"
                className="input-base pl-10"
                required
              />
            </div>
          </div>
          <button type="submit" className="btn-primary w-full mt-2">
            Sign In
          </button>
        </form>

        {/* Demo Accounts Divider */}
        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-border"></div>
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="bg-white px-3 text-muted">
              Demo accounts (click to use)
            </span>
          </div>
        </div>

        {/* Demo Accounts List */}
        <div className="space-y-2">
          {[
            {
              role: "Guest",
              label: "Guest User",
              color: "bg-subtle text-muted",
            },
            {
              role: "User",
              label: "Ravi Patil",
              color: "bg-aqua/10 text-teal",
            },
            {
              role: "Admin",
              label: "Admin Officer",
              color: "bg-teal/10 text-teal",
            },
          ].map((account) => (
            <button
              key={account.role}
              onClick={() => handleDemoLogin(account.role)}
              className="w-full flex items-center justify-between p-3 rounded-xl border border-border hover:border-teal hover:bg-subtle/30 transition-all text-left">
              <span className="text-sm font-medium text-ink">
                {account.label}
              </span>
              <span
                className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md ${account.color}`}>
                {account.role}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
