import { useNavigate } from "react-router-dom";
import {
  History,
  BellRing,
  ArrowRight,
  Activity,
  LayoutDashboard,
  BarChart2,
  GitCompare,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import PageHeader from "../components/PageHeader";
import SectionCard from "../components/SectionCard";

export default function Workspace() {
  const { user } = useAuth();
  const navigate = useNavigate();

  return (
    <>
      <PageHeader
        title={`Welcome back, ${user?.name.split(" ")[0] || "User"}`}
        subtitle="Your personalized groundwater intelligence workspace"
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quick Access (Replaces Saved Districts) */}
        <SectionCard
          title={
            <div className="flex items-center gap-2">
              <LayoutDashboard className="w-4 h-4 text-teal" />
              <span>Quick Access</span>
            </div>
          }
          className="h-fit">
          <div className="space-y-3">
            <button
              onClick={() => navigate("/explorer")}
              className="w-full flex items-center justify-between p-3 rounded-lg border border-border/50 hover:border-aqua hover:bg-subtle/30 cursor-pointer transition-all">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-aqua/10 flex items-center justify-center text-teal">
                  <LayoutDashboard className="w-4 h-4" />
                </div>
                <span className="text-sm font-medium text-ink">
                  Data Explorer
                </span>
              </div>
              <ArrowRight className="w-4 h-4 text-muted" />
            </button>

            <button
              onClick={() => navigate("/compare")}
              className="w-full flex items-center justify-between p-3 rounded-lg border border-border/50 hover:border-aqua hover:bg-subtle/30 cursor-pointer transition-all">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-aqua/10 flex items-center justify-center text-teal">
                  <GitCompare className="w-4 h-4" />
                </div>
                <span className="text-sm font-medium text-ink">
                  Compare Districts
                </span>
              </div>
              <ArrowRight className="w-4 h-4 text-muted" />
            </button>

            <button
              onClick={() => navigate("/scenario")}
              className="w-full flex items-center justify-between p-3 rounded-lg border border-border/50 hover:border-aqua hover:bg-subtle/30 cursor-pointer transition-all">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-aqua/10 flex items-center justify-center text-teal">
                  <BarChart2 className="w-4 h-4" />
                </div>
                <span className="text-sm font-medium text-ink">
                  Scenario Simulator
                </span>
              </div>
              <ArrowRight className="w-4 h-4 text-muted" />
            </button>
          </div>
        </SectionCard>

        {/* Recent Activity (Static Demo) */}
        <SectionCard
          title={
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-teal" />
              <span>Recent Activity</span>
            </div>
          }
          className="h-fit">
          <div className="space-y-4 text-sm">
            <div className="flex justify-between items-center text-muted border-b border-border/50 pb-3">
              <div>
                <span className="block text-xs text-muted mb-0.5">
                  Viewed District
                </span>
                <span className="font-medium text-ink">Pune</span>
              </div>
              <span className="text-xs">2h ago</span>
            </div>
            <div className="flex justify-between items-center text-muted border-b border-border/50 pb-3">
              <div>
                <span className="block text-xs text-muted mb-0.5">
                  Compared
                </span>
                <span className="font-medium text-ink">Pune vs Nashik</span>
              </div>
              <span className="text-xs">Yesterday</span>
            </div>
            <div className="flex justify-between items-center text-muted">
              <div>
                <span className="block text-xs text-muted mb-0.5">
                  Ran Scenario
                </span>
                <span className="font-medium text-ink">
                  -20% Rain in Solapur
                </span>
              </div>
              <span className="text-xs">3 days ago</span>
            </div>
          </div>
        </SectionCard>

        {/* Alerts (Static Demo) */}
        <SectionCard
          title={
            <div className="flex items-center gap-2">
              <BellRing className="w-4 h-4 text-over" />
              <span>Alerts</span>
            </div>
          }
          className="h-fit">
          <div className="p-4 bg-over/5 rounded-lg border border-over/20">
            <div className="flex items-start gap-3">
              <Activity className="w-5 h-5 text-over flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-ink">
                  Amravati status changed
                </p>
                <p className="text-xs text-muted mt-1">
                  Amravati district moved to Critical based on recent 2025 data.
                </p>
                <button className="text-xs font-medium text-over mt-3 flex items-center gap-1 hover:underline">
                  View details <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        </SectionCard>
      </div>
    </>
  );
}
