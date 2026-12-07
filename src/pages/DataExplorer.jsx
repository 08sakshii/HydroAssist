import { useState, useMemo } from "react";
import PageHeader from "../components/PageHeader";
import SectionCard from "../components/SectionCard";
import CategoryBadge from "../components/CategoryBadge";
import SourceReference from "../components/SourceReference";
import EmptyState from "../components/EmptyState";
import { districts } from "../data/mockData";

const categories = ["All", "Safe", "Semi-Critical", "Critical", "Over-Exploited"];

// Flatten districts into representative assessment-unit records for the table
const records = districts.flatMap((d) => [
  {
    id: `${d.id}-rep`,
    district: d.name,
    unit: "Representative Unit",
    category: d.category,
    stage: d.stage,
    extraction: d.extraction,
  },
]);

export default function DataExplorer() {
  const [districtFilter, setDistrictFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    return records.filter((r) => {
      if (districtFilter !== "All" && r.district !== districtFilter) return false;
      if (categoryFilter !== "All" && r.category !== categoryFilter) return false;
      if (search && !r.district.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [districtFilter, categoryFilter, search]);

  return (
    <>
      <PageHeader
        title="Data Explorer"
        subtitle="Browse and filter groundwater assessment records."
      />

      <SectionCard className="mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="label-sm">District</label>
            <select
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              className="input-base"
            >
              <option value="All">All districts</option>
              {districts.map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-sm">Category</label>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="input-base"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c === "All" ? "All categories" : c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-sm">Search</label>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by district…"
              className="input-base"
            />
          </div>
        </div>
      </SectionCard>

      {filtered.length === 0 ? (
        <EmptyState
          title="No records match your filters"
          description="Try widening the district or category filters, or clearing the search."
        />
      ) : (
        <SectionCard>
          <div className="overflow-x-auto -mx-6 px-6">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-muted bg-subtle/50 border-b border-border rounded-t-lg">
                  <th className="py-2 pr-4 text-left font-medium">District</th>
                  <th className="py-2 pr-4 text-left font-medium">Assessment Unit</th>
                  <th className="py-2 pr-4 text-left font-medium">Category</th>
                  <th className="py-2 pr-4 text-right font-medium">Stage %</th>
                  <th className="py-2 pl-4 text-right font-medium">Extraction (BCM)</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id} className="border-b border-border/60">
                    <td className="py-2.5 pr-4">{r.district}</td>
                    <td className="py-2.5 pr-4">{r.unit}</td>
                    <td className="py-2.5 pr-4">
                      <CategoryBadge category={r.category} />
                    </td>
                    <td className="py-2.5 pr-4 text-right">{r.stage}</td>
                    <td className="py-2.5 pl-4 text-right">{r.extraction}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between mt-4 text-xs text-muted">
            <span>{filtered.length} record(s)</span>
            <button className="btn-secondary" onClick={() => alert("CSV export is not implemented in this prototype.")}>
              Export CSV
            </button>
          </div>
          <SourceReference text="Mock records for prototype purposes. Not official CGWB data." />
        </SectionCard>
      )}
    </>
  );
}