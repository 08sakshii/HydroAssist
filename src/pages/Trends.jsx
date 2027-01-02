import { useState, useEffect } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import PageHeader from "../components/PageHeader";
import SectionCard from "../components/SectionCard";
import SourceReference from "../components/SourceReference";
import ApiError from "../components/ApiError";
import { getAllUnitCategoryCounts, getStateSummary } from "../services/api";
import { YEARS } from "../config/years";

export default function Trends() {
  const [counts, setCounts] = useState([]);
  const [districtData, setDistrictData] = useState([]);
  const [missingYears, setMissingYears] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const districtYears = YEARS.filter((y) => y.hasDistrict);
    const missing = YEARS.filter((y) => !y.hasDistrict).map((y) => y.label);

    Promise.all([
      getAllUnitCategoryCounts(),
      Promise.all(
        districtYears.map(async (y) => {
          try {
            const s = await getStateSummary(y.key);
            return {
              year: y.label,
              stage: s.stage_pct,
              recharge: s.recharge_bcm,
              extraction: s.extraction_bcm,
            };
          } catch {
            return null;
          }
        }),
      ),
    ])
      .then(([c, d]) => {
        setError(null);
        setCounts(c);
        setDistrictData(d.filter(Boolean));
        setMissingYears(missing);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || "Failed to reach the API");
        setLoading(false);
      });
  }, []);

  if (error) return <ApiError error={error} />;
  if (loading)
    return <div className="p-8 text-center text-muted">Loading…</div>;

  return (
    <>
      <PageHeader
        title="Historical Trends"
        subtitle="Changes in groundwater categories and state aggregates."
      />

      <SectionCard
        title="Unit Category Breakdown"
        subtitle="Number of assessment units per category">
        <div className="h-[350px] w-full mt-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={counts}
              margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#E2ECEC"
              />
              <XAxis
                dataKey="year"
                tickFormatter={(v) => `GWRA-${v}`}
                tick={{ fontSize: 12, fill: "#647A80" }}
                dy={10}
              />
              <YAxis tick={{ fontSize: 12, fill: "#647A80" }} />
              <Tooltip
                contentStyle={{ borderRadius: 8, border: "1px solid #E2ECEC" }}
                cursor={{ fill: "#F5FAFA" }}
              />
              <Legend
                iconType="circle"
                wrapperStyle={{ fontSize: 12, paddingTop: 10 }}
              />
              <Bar dataKey="Safe" stackId="a" fill="#86CFAE" />
              <Bar dataKey="Semi-Critical" stackId="a" fill="#F4D28A" />
              <Bar dataKey="Critical" stackId="a" fill="#F4A582" />
              <Bar dataKey="Over-Exploited" stackId="a" fill="#E58B91" />
              <Bar
                dataKey="Saline"
                stackId="a"
                fill="#AEBBCB"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="text-xs text-muted mt-4 italic">
          Units rose from 353 to 359 in 2024 (urban areas added), so earlier and
          later years are not like-for-like.
        </p>
        <SourceReference text="Source: Official CGWB / INGRES Block-wise Categorization Reports." />
      </SectionCard>

      <SectionCard
        title="District-Level Aggregate Trend"
        subtitle="State stage of extraction (only years with district data)">
        <div className="h-[300px] w-full mt-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={districtData}
              margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#E2ECEC"
              />
              <XAxis
                dataKey="year"
                tick={{ fontSize: 12, fill: "#647A80" }}
                dy={10}
              />
              <YAxis tick={{ fontSize: 12, fill: "#647A80" }} />
              <Tooltip
                contentStyle={{ borderRadius: 8, border: "1px solid #E2ECEC" }}
              />
              <Bar dataKey="stage" fill="#007F86" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        {missingYears.length > 0 && (
          <p className="text-xs text-muted mt-4 italic">
            District-level numbers not available for: {missingYears.join(", ")}.
          </p>
        )}
        <SourceReference text="Source: CGWB / INGRES District-wise Reports." />
      </SectionCard>
    </>
  );
}
