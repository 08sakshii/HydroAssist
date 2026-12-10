import { Routes, Route, Navigate, Outlet } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import ErrorBoundary from "./components/ErrorBoundary";
// Layout
import ApplicationLayout from "./components/ApplicationLayout";

// Pages
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Assistant from "./pages/Assistant";
import BorewellAdvisor from "./pages/BorewellAdvisor";
import CompareDistricts from "./pages/CompareDistricts";
import Trends from "./pages/Trends";
import ScenarioSimulator from "./pages/ScenarioSimulator";
import DataExplorer from "./pages/DataExplorer";
import Workspace from "./pages/Workspace"; // <-- Added Import
import AdminDashboard from "./pages/AdminDashboard"; // <-- Added Import

// Protected Route Wrapper
// This checks if a user is logged in. If not, it redirects to /login.
function ProtectedLayout() {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <ApplicationLayout>
      <Outlet />
    </ApplicationLayout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <Routes>
          {/* Public Route */}
          <Route path="/login" element={<Login />} />

          {/* Protected Routes */}
          <Route element={<ProtectedLayout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/assistant" element={<Assistant />} />
            <Route path="/borewell" element={<BorewellAdvisor />} />
            <Route path="/compare" element={<CompareDistricts />} />
            <Route path="/trends" element={<Trends />} />
            <Route path="/scenario" element={<ScenarioSimulator />} />
            <Route path="/explorer" element={<DataExplorer />} />

            {/* User & Admin Routes */}
            <Route path="/workspace" element={<Workspace />} />
            <Route path="/admin" element={<AdminDashboard />} />
          </Route>

          {/* Catch-all: redirect unknown paths to dashboard */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </ErrorBoundary>
  );
}
