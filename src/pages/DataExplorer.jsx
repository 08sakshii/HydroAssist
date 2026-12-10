import { useState, useMemo } from "react";
import PageHeader from "../components/PageHeader";
import SectionCard from "../components/SectionCard";
import CategoryBadge from "../components/CategoryBadge";
import SourceReference from "../components/SourceReference";
import EmptyState from "../components/EmptyState";
import { assessmentYear } from "../data/mockData";
import { getDistricts, getUnits } from "../services/api";
import { exportToCSV } from "../utils/exportUtils"; // <-- Import utility

const categories = ["All", "Safe", "Semi-Critical", "Critical", "Over-Exploited", "Saline"];

export default function DataExplorer() {
  const districts = getDistricts();
  const allUnits = getUnits();

  const [districtFilter, setDistrictFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    return allUnits.filter((u) => {
      if (districtFilter !== "All" && u.district !== districtFilter) return false;
      if (categoryFilter !== "All" && u.category !== categoryFilter) return false;
      if (search && !u.name.toLowerCase().includes(search.toLowerCase()) && !u.district.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [allUnits, districtFilter, categoryFilter, search]);

  const handleExport = () => {
    // Format the data for the CSV (e.g., converting ham to BCM for readability)
    const exportData = filtered.map(u => ({
      ID: u.id,
      District: u.district,
      "Assessment Unit": u.name,
      Category: u.category,
      "Stage %": u.stage_pct,
      "Rainfall (mm)": u.rainfall_mm,
      "Recharge (BCM)": (u.recharge_ham / 100000).toFixed(2),
      "Extractable (BCM)": (u.extractable_ham / 100000).toFixed(2),
      "Extraction (BCM)": (u.extraction_ham / 100000).toFixed(2),
      Year: u.year,
    }));

    exportToCSV(exportData, `hydroassist_units_${assessmentYear}`);
  };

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
            <select value={districtFilter} onChange={(e) => setDistrictFilter(e.target.value)} className="input-base">
              <option value="All">All districts</option>
              {districts.map((d) => (
                <option key={d.id} value={d.name}>{d.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-sm">Category</label>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="input-base">
              {categories.map((c) => (
                <option key={c} value={c}>{c === "All" ? "All categories" : c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-sm">Search</label>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search unit or district..." className="input-base" />
          </div>
        </div>
      </SectionCard>

      {filtered.length === 0 ? (
        <EmptyState title="No records match your filters" description="Try widening the filters or clearing the search." />
      ) : (
        <SectionCard>
          <div className="overflow-x-auto -mx-6 px-6 max-h-[600px] overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-white z-10 shadow-sm">
                <tr className="text-xs text-muted border-b border-border">
                  <th className="py-3 pr-4 text-left font-medium">District</th>
                  <th className="py-3 pr-4 text-left font-medium">Assessment Unit</th>
                  <th className="py-3 pr-4 text-left font-medium">Category</th>
                  <th className="py-3 pr-4 text-right font-medium">Stage %</th>
                  <th className="py-3 pl-4 text-right font-medium">Extraction (BCM)</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => (
                  <tr key={u.id} className="border-b border-border/60 hover:bg-subtle/30">
                    <td className="py-3 pr-4">{u.district}</td>
                    <td className="py-3 pr-4 font-medium">{u.name}</td>
                    <td className="py-3 pr-4"><CategoryBadge category={u.category} /></td>
                    <td className="py-3 pr-4 text-right">{u.stage_pct}</td>
                    <td className="py-3 pl-4 text-right">{(u.extraction_ham / 100000).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between mt-4 text-xs text-muted">
            <span>{filtered.length} record(s)</span>
            <button 
              onClick={handleExport}
              className="btn-secondary"
            >
              Export CSV
            </button>
          </div>
          <SourceReference text={`CGWB / INGRES — ${assessmentYear} (mock data).`} />
        </SectionCard>
      )}
    </>
  );
}