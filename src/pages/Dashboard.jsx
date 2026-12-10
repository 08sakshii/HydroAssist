import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowLeft, HelpCircle } from "lucide-react";
import PageHeader from "../components/PageHeader";
import KPIStatCard from "../components/KPIStatCard";
import SectionCard from "../components/SectionCard";
import CategoryBadge from "../components/CategoryBadge";
import SourceReference from "../components/SourceReference";
import MapVisualizer from "../components/MapVisualizer";
import UnitDetailView from "../components/UnitDetailView";
import GlossaryTerm from "../components/GlossaryTerm";
import ExplainModal from "../components/ExplainModal";
import { assessmentYear } from "../data/mockData";
import {
  getDistricts,
  getDistrict,
  getUnits,
  getStateSummary,
  getCategoryCounts,
  getFocusUnits,
} from "../services/api";

export default function Dashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedDistrictId = searchParams.get("district");

  const [selectedUnit, setSelectedUnit] = useState(null);
  const [hoveredDistrict, setHoveredDistrict] = useState(null);
  const [explainTerm, setExplainTerm] = useState(null);

  const districts = getDistricts();
  const stateSummary = getStateSummary();
  const categoryCounts = getCategoryCounts();
  const focusUnits = getFocusUnits();

  const selectedDistrict = selectedDistrictId
    ? getDistrict(selectedDistrictId)
    : null;
  const districtUnits = selectedDistrictId
    ? getUnits({ district: selectedDistrict?.name })
    : [];

  const displayDistrict = selectedDistrict || hoveredDistrict;

  const kpis = [
    {
      label: "Total Assessment Units",
      value: stateSummary.total_units.toLocaleString(),
      note: "Talukas & sub-units",
    },
    {
      label: "Safe",
      value: categoryCounts.Safe.toLocaleString(),
      note: `${((categoryCounts.Safe / stateSummary.total_units) * 100).toFixed(1)}% of total`,
      tone: "safe",
    },
    {
      label: "Semi-Critical",
      value: categoryCounts["Semi-Critical"].toLocaleString(),
      note: `${((categoryCounts["Semi-Critical"] / stateSummary.total_units) * 100).toFixed(1)}% of total`,
      tone: "semcritical",
    },
    {
      label: "Critical",
      value: categoryCounts.Critical.toLocaleString(),
      note: `${((categoryCounts.Critical / stateSummary.total_units) * 100).toFixed(1)}% of total`,
      tone: "critical",
    },
    {
      label: "Over-Exploited",
      value: categoryCounts["Over-Exploited"].toLocaleString(),
      note: `${((categoryCounts["Over-Exploited"] / stateSummary.total_units) * 100).toFixed(1)}% of total`,
      tone: "over",
    },
  ];

  const resourceSummary = [
    {
      label: "Annual Rainfall",
      value: "Varies by region",
      note: "Konkan > 2000mm, Marathwada < 700mm",
    },
    {
      label: "Total Recharge",
      value: `${stateSummary.recharge_bcm} BCM`,
      note: "Billion cubic metres",
    },
    {
      label: "Natural Discharges",
      value: `${stateSummary.discharge_bcm} BCM`,
      note: "Non-committed",
    },
    {
      label: "Extractable Resource",
      value: `${stateSummary.extractable_bcm} BCM`,
      note: "Recharge − Discharge",
    },
    {
      label: "Total Extraction",
      value: `${stateSummary.extraction_bcm} BCM`,
      note: "All uses",
    },
    {
      label: "Stage of Extraction",
      value: `${stateSummary.stage_pct}%`,
      note: "State aggregate",
    },
  ];

  const handleSelectDistrict = (id) => {
    if (!id) {
      setSearchParams({});
    } else {
      setSearchParams({ district: id });
    }
  };

  const categoryColors = {
    Safe: "bg-safe",
    "Semi-Critical": "bg-semcritical",
    Critical: "bg-critical",
    "Over-Exploited": "bg-over",
    Saline: "bg-saline",
  };

  return (
    <>
      <PageHeader
        title="Groundwater Overview"
        subtitle="Maharashtra groundwater resource assessment"
        actions={
          <select
            className="input-base w-auto"
            defaultValue={assessmentYear}
            disabled>
            <option>{assessmentYear}</option>
          </select>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4 mb-6">
        {kpis.map((k) => (
          <KPIStatCard key={k.label} {...k} />
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
        <SectionCard
          title="District Groundwater Status"
          subtitle="Click a district on the map to drill down"
          className="xl:col-span-2">
          <MapVisualizer
            selectedDistrictId={selectedDistrictId}
            onSelectDistrict={handleSelectDistrict}
            onHoverDistrict={setHoveredDistrict}
          />
          <SourceReference
            text={`CGWB / INGRES — ${assessmentYear} (mock values)`}
          />
        </SectionCard>

        <SectionCard
          title={
            <div className="flex items-center justify-between w-full">
              <span>
                {displayDistrict ? displayDistrict.name : "Select a District"}
              </span>
              {displayDistrict && (
                <button
                  onClick={() => setExplainTerm("Stage of Extraction")}
                  className="text-xs font-medium text-teal flex items-center gap-1 hover:underline">
                  <HelpCircle className="w-3.5 h-3.5" /> Explain simply
                </button>
              )}
            </div>
          }>
          {!displayDistrict ? (
            <div className="flex flex-col items-center justify-center h-full text-center py-10">
              <p className="text-sm text-muted">
                Click or hover over a district in the map to view its aggregated
                data and taluka breakdown.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between mt-1 mb-4">
                <CategoryBadge category={displayDistrict.category} />
                <span className="text-xs text-muted font-medium bg-subtle px-2 py-1 rounded border border-border/50">
                  {selectedDistrict ? "District Aggregate" : "Hover Preview"}
                </span>
              </div>

              <dl className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted">
                    <GlossaryTerm term="Stage of Extraction">
                      Stage of Extraction
                    </GlossaryTerm>
                  </dt>
                  <dd className="font-medium text-ink">
                    {displayDistrict.stage}%
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">
                    <GlossaryTerm term="Extractable Resource">
                      Extractable Resource
                    </GlossaryTerm>
                  </dt>
                  <dd className="font-medium text-ink">
                    {displayDistrict.extractable_bcm} BCM
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">
                    <GlossaryTerm term="Total Extraction">
                      Total Extraction
                    </GlossaryTerm>
                  </dt>
                  <dd className="font-medium text-ink">
                    {displayDistrict.extraction_bcm} BCM
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Assessment Units</dt>
                  <dd className="font-medium text-ink">
                    {displayDistrict.units}
                  </dd>
                </div>
              </dl>

              <div className="mt-6 pt-4 border-t border-border/60">
                <p className="text-xs font-semibold text-muted uppercase tracking-wider mb-3">
                  Unit Breakdown
                </p>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(displayDistrict.categoryCounts).map(
                    ([cat, count]) => {
                      if (count === 0) return null;
                      return (
                        <span
                          key={cat}
                          className="inline-flex items-center text-xs bg-subtle px-2 py-1 rounded-md gap-1.5 border border-border/50">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${categoryColors[cat] || "bg-muted"}`}></span>
                          {count} {cat}
                        </span>
                      );
                    },
                  )}
                </div>
              </div>
              <SourceReference
                text={
                  selectedDistrict
                    ? "Mock district-level aggregate"
                    : "Hover preview (mock data)"
                }
              />
            </>
          )}
        </SectionCard>
      </div>

      {selectedDistrict && (
        <SectionCard
          title={`Taluka Units in ${selectedDistrict.name}`}
          subtitle="Click a row to view detailed unit records"
          className="mb-6 animate-in slide-in-from-bottom-4 duration-300"
          actions={
            <button
              onClick={() => handleSelectDistrict(null)}
              className="text-xs font-medium text-muted hover:text-ink flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Overview
            </button>
          }>
          <div className="overflow-x-auto -mx-6 px-6">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted border-b border-border bg-subtle/50">
                  <th className="py-3 px-4 font-medium rounded-tl-lg">
                    Taluka Name
                  </th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium text-right">Stage %</th>
                  <th className="py-3 px-4 font-medium text-right">
                    Extraction
                  </th>
                  <th className="py-3 px-4 font-medium text-right rounded-tr-lg">
                    Extractable
                  </th>
                </tr>
              </thead>
              <tbody>
                {districtUnits.map((u) => (
                  <tr
                    key={u.id}
                    onClick={() => setSelectedUnit(u)}
                    className="border-b border-border/60 hover:bg-subtle/50 cursor-pointer transition-colors">
                    <td className="py-3 px-4 font-medium text-ink">{u.name}</td>
                    <td className="py-3 px-4">
                      <CategoryBadge category={u.category} />
                    </td>
                    <td className="py-3 px-4 text-right font-medium">
                      {u.stage_pct}%
                    </td>
                    <td className="py-3 px-4 text-right text-muted">
                      {(u.extraction_ham / 100000).toFixed(2)} BCM
                    </td>
                    <td className="py-3 px-4 text-right text-muted">
                      {(u.extractable_ham / 100000).toFixed(2)} BCM
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SourceReference
            text={`CGWB / INGRES — ${assessmentYear} (mock values)`}
          />
        </SectionCard>
      )}

      {!selectedDistrict && (
        <SectionCard
          title="Area of Focus"
          subtitle="All Critical, Over-Exploited, and Saline units statewide"
          className="mb-6">
          <div className="overflow-x-auto -mx-6 px-6">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted border-b border-border bg-subtle/50">
                  <th className="py-3 px-4 font-medium rounded-tl-lg">
                    District
                  </th>
                  <th className="py-3 px-4 font-medium">Assessment Unit</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium text-right rounded-tr-lg">
                    Stage %
                  </th>
                </tr>
              </thead>
              <tbody>
                {focusUnits.map((u) => (
                  <tr
                    key={u.id}
                    className="border-b border-border/60 hover:bg-subtle/30 transition-colors">
                    <td className="py-3 px-4">{u.district}</td>
                    <td className="py-3 px-4 font-medium">{u.name}</td>
                    <td className="py-3 px-4">
                      <CategoryBadge category={u.category} />
                    </td>
                    <td className="py-3 px-4 text-right font-medium">
                      {u.stage_pct}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      {!selectedDistrict && (
        <SectionCard
          title="Groundwater Resource Summary"
          subtitle="State-level aggregate (derived)">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {resourceSummary.map((r) => (
              <div key={r.label} className="p-4 rounded-xl bg-subtle">
                <p className="text-xs text-muted">
                  <GlossaryTerm term={r.label}>{r.label}</GlossaryTerm>
                </p>
                <p className="text-lg font-semibold text-ink mt-1">{r.value}</p>
                <p className="text-[11px] text-muted mt-0.5">{r.note}</p>
              </div>
            ))}
          </div>
          <SourceReference
            text={`CGWB / INGRES — ${assessmentYear}. State aggregates derived from ${stateSummary.total_units} mock units.`}
          />
        </SectionCard>
      )}

      {selectedUnit && (
        <UnitDetailView
          unit={selectedUnit}
          onClose={() => setSelectedUnit(null)}
        />
      )}

      {explainTerm && (
        <ExplainModal term={explainTerm} onClose={() => setExplainTerm(null)} />
      )}
    </>
  );
}
