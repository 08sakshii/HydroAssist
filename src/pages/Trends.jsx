import { useState } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Legend,
} from "recharts";
import PageHeader from "../components/PageHeader";
import SectionCard from "../components/SectionCard";
import SourceReference from "../components/SourceReference";
import historicalData from "../data/historical-trends.json";

export default function Trends() {
  const [metric, setMetric] = useState("stage_pct");

  const metrics = {
    stage_pct: {
      label: "Stage of Extraction (%)",
      color: "#007F86",
      unit: "%",
    },
    total_extraction_bcm: {
      label: "Total Extraction (BCM)",
      color: "#00CFC8",
      unit: " BCM",
    },
    total_extractable_bcm: {
      label: "Extractable Resource (BCM)",
      color: "#F59E0B",
      unit: " BCM",
    },
    recharge_bcm: {
      label: "Total Recharge (BCM)",
      color: "#10B981",
      unit: " BCM",
    },
  };

  const activeMetric = metrics[metric];

  return (
    <>
      <PageHeader
        title="Historical Trends"
        subtitle="Changes in groundwater indicators based on CGWB assessment years."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        {/* Main Trend Chart */}
        <SectionCard
          title="State-Level Trend"
          subtitle="CGWB Assessment Data (2020–2025)"
          className="lg:col-span-2"
          actions={
            <select
              value={metric}
              onChange={(e) => setMetric(e.target.value)}
              className="input-base w-auto text-xs h-8 py-1">
              {Object.entries(metrics).map(([key, config]) => (
                <option key={key} value={key}>
                  {config.label}
                </option>
              ))}
            </select>
          }>
          <div className="h-[300px] w-full mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={historicalData}
                margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorMetric" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="5%"
                      stopColor={activeMetric.color}
                      stopOpacity={0.3}
                    />
                    <stop
                      offset="95%"
                      stopColor={activeMetric.color}
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#E2ECEC"
                />
                <XAxis
                  dataKey="year"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: "#647A80" }}
                  dy={10}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: "#647A80" }}
                  domain={["auto", "auto"]}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "8px",
                    border: "1px solid #E2ECEC",
                    boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                  }}
                  labelStyle={{
                    fontWeight: "bold",
                    color: "#172F3A",
                    marginBottom: "4px",
                  }}
                  formatter={(value) => [
                    `${value}${activeMetric.unit}`,
                    activeMetric.label,
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey={metric}
                  stroke={activeMetric.color}
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#colorMetric)"
                  activeDot={{
                    r: 6,
                    fill: activeMetric.color,
                    stroke: "#fff",
                    strokeWidth: 2,
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        {/* Key Observations */}
        <SectionCard title="Key Observations">
          <ul className="space-y-4 text-sm text-ink">
            <li className="flex gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-over mt-1.5 flex-shrink-0"></span>
              <p>
                State extraction pressure peaked in{" "}
                <strong>
                  assessmentYear at {historicalData[2].stage_pct}%
                </strong>{" "}
                before dropping to{" "}
                <strong>{historicalData[3].stage_pct}%</strong> in the latest
                2025-26 assessment.
              </p>
            </li>
            <li className="flex gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-safe mt-1.5 flex-shrink-0"></span>
              <p>
                The 2025 improvement is driven by a{" "}
                <strong>
                  +
                  {(
                    historicalData[3].recharge_bcm -
                    historicalData[2].recharge_bcm
                  ).toFixed(2)}{" "}
                  BCM
                </strong>{" "}
                increase in total annual recharge compared to the previous
                cycle.
              </p>
            </li>
            <li className="flex gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-teal mt-1.5 flex-shrink-0"></span>
              <p>
                Despite the positive trend,{" "}
                <strong>
                  {historicalData[3].critical_units +
                    historicalData[3].over_exploited_units}{" "}
                  units
                </strong>{" "}
                remain in Critical or Over-Exploited categories requiring urgent
                local intervention.
              </p>
            </li>
          </ul>
        </SectionCard>
      </div>

      {/* Category Distribution Chart */}
      <SectionCard
        title="Category Distribution Timeline"
        subtitle="Number of assessment units per category (2020–2025)"
        className="mb-6">
        <div className="h-[300px] w-full mt-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={historicalData}
              margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#E2ECEC"
              />
              <XAxis
                dataKey="year"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 12, fill: "#647A80" }}
                dy={10}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 12, fill: "#647A80" }}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: "8px",
                  border: "1px solid #E2ECEC",
                  boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                }}
                cursor={{ fill: "#F5FAFA" }}
              />
              <Legend
                iconType="circle"
                wrapperStyle={{ fontSize: "12px", paddingTop: "10px" }}
              />
              <Bar
                dataKey="safe_units"
                name="Safe"
                stackId="a"
                fill="#86CFAE"
              />
              <Bar
                dataKey="semi_critical_units"
                name="Semi-Critical"
                stackId="a"
                fill="#F4D28A"
              />
              <Bar
                dataKey="critical_units"
                name="Critical"
                stackId="a"
                fill="#F4A582"
              />
              <Bar
                dataKey="over_exploited_units"
                name="Over-Exploited"
                stackId="a"
                fill="#E58B91"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <SourceReference text="Source: Official CGWB / INGRES Maharashtra Assessment Reports (2020, 2022, 2024, 2025)." />
      </SectionCard>
    </>
  );
}
