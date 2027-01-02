import { useState, useEffect } from "react";
import PageHeader from "../components/PageHeader";
import SectionCard from "../components/SectionCard";
import CategoryBadge from "../components/CategoryBadge";
import ApiError from "../components/ApiError";
import { getDistricts } from "../services/api";
import { exportToCSV } from "../utils/exportUtils";
import { YEARS, getYearLabel } from "../config/years";

export default function CompareDistricts() {
  const [selectedYear, setSelectedYear] = useState("2025");
  const [districts, setDistricts] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    getDistricts(selectedYear)
      .then((d) => {
        setError(null);
        setDistricts(d);
        setSelectedIds([d[0]?.name, d[1]?.name, d[2]?.name].filter(Boolean));
      })
      .catch((err) => setError(err.message || "Failed to reach the API"));
  }, [selectedYear]);

  const selected = selectedIds
    .map((n) => districts.find((d) => d.name === n))
    .filter(Boolean);
  const handleChange = (i, name) => {
    const next = [...selectedIds];
    next[i] = name;
    setSelectedIds(next);
  };

  const handleExport = () => {
    const data = selected.map((d) => ({
      District: d.name,
      Category: d.category,
      Stage: `${d.stage}%`,
      Extractable_BCM: d.extractable_bcm,
      Extraction_BCM: d.extraction_bcm,
      Recharge_BCM: d.recharge_bcm,
    }));
    exportToCSV(data, `comparison_${selectedYear}`);
  };

  if (error) return <ApiError error={error} />;

  return (
    <>
      <PageHeader
        title="Compare Districts"
        subtitle={`Side-by-side comparison (${getYearLabel(selectedYear)}).`}
        actions={
          <select
            className="input-base w-auto"
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}>
            {YEARS.map((y) => (
              <option key={y.key} value={y.key}>
                {y.label}
              </option>
            ))}
          </select>
        }
      />

      <SectionCard title="Select up to 3 Districts" className="mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i}>
              <label className="label-sm">District {i + 1}</label>
              <select
                value={selectedIds[i] || ""}
                onChange={(e) => handleChange(i, e.target.value)}
                className="input-base">
                {districts.map((d) => (
                  <option key={d.name} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </SectionCard>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        {selected.map((d) => (
          <div
            key={d.name}
            className="card p-5 flex flex-col justify-between border-t-4 border-t-teal">
            <div>
              <div className="flex justify-between items-start mb-2">
                <h3 className="text-lg font-bold text-ink">{d.name}</h3>
                <CategoryBadge category={d.category} />
              </div>
              <div className="flex items-baseline gap-1 mb-3">
                <span className="text-4xl font-bold text-ink">{d.stage}%</span>
                <span className="text-xs text-muted uppercase">Stage</span>
              </div>
            </div>
            <div className="bg-subtle p-3 rounded-lg">
              <p className="text-xs text-ink">Recharge: {d.recharge_bcm} BCM</p>
            </div>
          </div>
        ))}
      </div>

      <SectionCard
        title="Water Tank: Share of Safe Groundwater Used"
        className="mb-6">
        <p className="text-sm text-muted mb-6">
          100% = amount safely replenished each year.
        </p>
        <div className="space-y-8">
          {selected.map((d) => {
            const pct = Math.min(d.stage, 150);
            return (
              <div key={d.name}>
                <div className="flex justify-between items-end mb-2">
                  <span className="font-semibold">{d.name}</span>
                  <span className="text-sm font-bold">{d.stage}%</span>
                </div>
                <div className="relative h-8 w-full bg-subtle rounded-lg border border-border/50">
                  <div
                    className={`h-full rounded-lg transition-all duration-1000 ${d.stage > 100 ? "bg-over" : d.stage > 90 ? "bg-critical" : d.stage > 70 ? "bg-semcritical" : "bg-safe"}`}
                    style={{ width: `${(pct / 150) * 100}%` }}
                  />
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-ink z-20"
                    style={{ left: "66.66%" }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </SectionCard>

      <div className="flex gap-2">
        <button onClick={handleExport} className="btn-secondary">
          Export CSV
        </button>
      </div>
    </>
  );
}
