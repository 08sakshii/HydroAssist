import { useState, useMemo } from "react";
import PageHeader from "../components/PageHeader";
import SectionCard from "../components/SectionCard";
import CategoryBadge from "../components/CategoryBadge";
import SourceReference from "../components/SourceReference";
import EmptyState from "../components/EmptyState";
import { getDistricts } from "../services/api";
import { exportToCSV } from "../utils/exportUtils";
import { YEARS, getYearLabel } from "../config/years";
import { INGRES_HOME } from "../config/links";

const categories = [
  "All",
  "Safe",
  "Semi-Critical",
  "Critical",
  "Over-Exploited",
];

export default function DataExplorer() {
  const [selectedYear, setSelectedYear] = useState("2025");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [search, setSearch] = useState("");

  const allDistricts = useMemo(
    () => getDistricts(selectedYear),
    [selectedYear],
  );

  const filtered = useMemo(() => {
    return allDistricts.filter((d) => {
      if (categoryFilter !== "All" && d.category !== categoryFilter)
        return false;
      if (search && !d.name.toLowerCase().includes(search.toLowerCase()))
        return false;
      return true;
    });
  }, [allDistricts, categoryFilter, search]);

  const handleExport = () => {
    const exportData = filtered.map((d) => ({
      District: d.name,
      Year: getYearLabel(selectedYear),
      Category: d.category,
      "Stage %": d.stage,
      "Recharge (BCM)": d.recharge_bcm,
      "Extractable (BCM)": d.extractable_bcm,
      "Extraction (BCM)": d.extraction_bcm,
    }));
    exportToCSV(exportData, `districts_${selectedYear}`);
  };

  return (
    <>
      <PageHeader
        title="Data Explorer"
        subtitle={`Browse official groundwater records for ${getYearLabel(selectedYear)}.`}
      />

      {/* Print-only Header */}
      <div className="hidden print:block mb-6 border-b border-border pb-4">
        <h1 className="text-2xl font-bold text-ink">HydroAssist</h1>
        <p className="text-sm text-muted">
          Data Explorer Report ({getYearLabel(selectedYear)})
        </p>
      </div>

      <SectionCard className="mb-6 no-print">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="label-sm">Assessment Year</label>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="input-base">
              {YEARS.map((y) => (
                <option key={y.key} value={y.key}>
                  {y.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-sm">Category</label>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="input-base">
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c === "All" ? "All categories" : c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-sm">Search District</label>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="e.g. Pune"
              className="input-base"
            />
          </div>
        </div>
      </SectionCard>

      {filtered.length === 0 ? (
        <EmptyState
          title="No records match your filters"
          description="Try widening the filters or clearing the search."
        />
      ) : (
        <SectionCard>
          <div className="overflow-x-auto -mx-6 px-6 max-h-[600px] overflow-y-auto print:max-h-none print:overflow-visible">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-white z-10 shadow-sm print:static print:shadow-none">
                <tr className="text-xs text-muted border-b border-border">
                  <th className="py-3 pr-4 text-left font-medium">District</th>
                  <th className="py-3 pr-4 text-left font-medium">Category</th>
                  <th className="py-3 pr-4 text-right font-medium">Stage %</th>
                  <th className="py-3 pr-4 text-right font-medium">
                    Recharge (BCM)
                  </th>
                  <th className="py-3 pl-4 text-right font-medium">
                    Extraction (BCM)
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((d) => (
                  <tr
                    key={d.name}
                    className="border-b border-border/60 hover:bg-subtle/30">
                    <td className="py-3 pr-4 font-medium">{d.name}</td>
                    <td className="py-3 pr-4">
                      <CategoryBadge category={d.category} />
                    </td>
                    <td className="py-3 pr-4 text-right">{d.stage}</td>
                    <td className="py-3 pr-4 text-right">{d.recharge_bcm}</td>
                    <td className="py-3 pl-4 text-right">{d.extraction_bcm}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between mt-4 text-xs text-muted no-print">
            <span>{filtered.length} record(s)</span>
            <div className="flex gap-2">
              <button onClick={handleExport} className="btn-secondary">
                Export CSV
              </button>
              <button onClick={() => window.print()} className="btn-secondary">
                Export PDF
              </button>
            </div>
          </div>

          <SourceReference
            text={`CGWB / INGRES — ${getYearLabel(selectedYear)} Assessment.`}
          />
        </SectionCard>
      )}

      {/* NEW: Footer Link */}
      <div className="text-center mt-8 pb-4 no-print">
        <a
          href={INGRES_HOME}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-teal hover:underline">
          Verify data on INGRES Portal ↗
        </a>
      </div>
    </>
  );
}
