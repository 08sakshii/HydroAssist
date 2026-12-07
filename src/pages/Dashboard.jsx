import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import PageHeader from "../components/PageHeader";
import KPIStatCard from "../components/KPIStatCard";
import SectionCard from "../components/SectionCard";
import CategoryBadge from "../components/CategoryBadge";
import SourceReference from "../components/SourceReference";
import MapVisualizer from "../components/MapVisualizer";
import {
  kpis,
  resourceSummary,
  districts,
  focusUnits,
  assessmentYear,
} from "../data/mockData";

export default function Dashboard() {
  // Keep useAuth in case we want to personalize the subtitle later
  const { user } = useAuth(); 
  const [selectedDistrictId, setSelectedDistrictId] = useState(districts[0].id);
  
  // Derive the full district object for the details panel
  const selected = districts.find((d) => d.id === selectedDistrictId);

  return (
    <>
      <PageHeader
        title="Groundwater Overview"
        subtitle="Maharashtra groundwater resource assessment"
        actions={
          <select className="input-base w-auto" defaultValue={assessmentYear}>
            <option>{assessmentYear}</option>
          </select>
        }
      />

      {/* KPI row */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4 mb-6">
        {kpis.map((k) => (
          <KPIStatCard key={k.label} {...k} />
        ))}
      </div>

      {/* Map + details */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
        <SectionCard
          title="District Groundwater Status"
          subtitle="Click a district on the map to view details"
          className="xl:col-span-2"
        >
          <MapVisualizer
            selectedDistrictId={selectedDistrictId}
            onSelectDistrict={setSelectedDistrictId}
          />
          <SourceReference text={`CGWB / INGRES — ${assessmentYear} (mock values)`} />
        </SectionCard>

        <SectionCard title="Selected Region">
          {!selected ? (
            <div className="flex flex-col items-center justify-center h-full text-center py-10">
              <p className="text-sm font-semibold text-ink">Data not available</p>
              <p className="text-xs text-muted mt-1 max-w-[200px]">
                Assessment records for this district are not loaded in the prototype.
              </p>
            </div>
          ) : (
            <>
              <h3 className="text-lg font-semibold text-ink">{selected.name}</h3>
              <div className="mt-1 mb-4">
                <CategoryBadge category={selected.category} />
              </div>
              <dl className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted">Stage of Extraction</dt>
                  <dd className="font-medium text-ink">{selected.stage}%</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Extraction</dt>
                  <dd className="font-medium text-ink">{selected.extraction} BCM</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Recharge</dt>
                  <dd className="font-medium text-ink">{selected.recharge} BCM</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Assessment Units</dt>
                  <dd className="font-medium text-ink">{selected.units}</dd>
                </div>
              </dl>
              <SourceReference text="Mock district-level record" />
            </>
          )}
        </SectionCard>
      </div>

      {/* Area of Focus */}
      <SectionCard
        title="Area of Focus"
        subtitle="Units requiring attention"
        className="mb-6"
      >
        <div className="overflow-x-auto -mx-6 px-6">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted border-b border-border bg-subtle/50">
                <th className="py-3 px-4 font-medium rounded-tl-lg">District</th>
                <th className="py-3 px-4 font-medium">Assessment Unit</th>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium text-right rounded-tr-lg">Stage %</th>
              </tr>
            </thead>
            <tbody>
              {focusUnits.map((u) => (
                <tr key={`${u.district}-${u.unit}`} className="border-b border-border/60 hover:bg-subtle/30 transition-colors">
                  <td className="py-3 px-4">{u.district}</td>
                  <td className="py-3 px-4 font-medium">{u.unit}</td>
                  <td className="py-3 px-4">
                    <CategoryBadge category={u.category} />
                  </td>
                  <td className="py-3 px-4 text-right font-medium">{u.stage}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>

      {/* Resource Summary */}
      <SectionCard title="Groundwater Resource Summary" subtitle="State-level (mock)">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {resourceSummary.map((r) => (
            <div key={r.label} className="p-4 rounded-xl bg-subtle">
              <p className="text-xs text-muted">{r.label}</p>
              <p className="text-lg font-semibold text-ink mt-1">{r.value}</p>
              <p className="text-[11px] text-muted mt-0.5">{r.note}</p>
            </div>
          ))}
        </div>
        <SourceReference text={`CGWB / INGRES — ${assessmentYear}. Methodology per GEC-2015. Values are mock for prototype purposes.`} />
      </SectionCard>
    </>
  );
}