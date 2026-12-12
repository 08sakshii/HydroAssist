import { useState, useMemo, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import PageHeader from "../components/PageHeader";
import KPIStatCard from "../components/KPIStatCard";
import SectionCard from "../components/SectionCard";
import CategoryBadge from "../components/CategoryBadge";
import SourceReference from "../components/SourceReference";
import MapVisualizer from "../components/MapVisualizer";
import GlossaryTerm from "../components/GlossaryTerm";
import {
  getDistricts,
  getStateSummary,
  getCategoryCounts,
  getFocusUnits,
} from "../services/api";

const YEARS = ["2020-21", "2022-23", "2024-25", "2025-26"];

export default function Dashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedDistrictName = searchParams.get("district");

  // 1. Force the default state to be a valid year
  const [selectedYear, setSelectedYear] = useState(YEARS[3]); // "2025-26"
  const [hoveredDistrict, setHoveredDistrict] = useState(null);

  // 2. Add a safety check: if data fails to load, fallback to 2025-26
  useEffect(() => {
    const check = getDistricts(selectedYear);
    if (check.length === 0) {
      console.warn(`No data for ${selectedYear}, falling back to 2025-26`);
      setSelectedYear("2025-26");
    }
  }, [selectedYear]);

  // 3. Fetch data with robust fallback
  const currentDistricts = useMemo(
    () => getDistricts(selectedYear),
    [selectedYear],
  );
  const stateSummary = useMemo(
    () => getStateSummary(selectedYear),
    [selectedYear],
  );
  const categoryCounts = useMemo(
    () => getCategoryCounts(selectedYear),
    [selectedYear],
  );
  const focusUnits = useMemo(() => getFocusUnits(selectedYear), [selectedYear]);

  // 4. KPIs with safety check
  const kpis = useMemo(() => {
    const total = stateSummary.total_units || 1;
    return [
      {
        label: "Total Districts",
        value: stateSummary.total_units.toString(),
        note: "Maharashtra",
      },
      {
        label: "Safe",
        value: categoryCounts.Safe.toString(),
        note: `${((categoryCounts.Safe / total) * 100).toFixed(1)}% of total`,
        tone: "safe",
      },
      {
        label: "Semi-Critical",
        value: categoryCounts["Semi-Critical"].toString(),
        note: `${((categoryCounts["Semi-Critical"] / total) * 100).toFixed(1)}% of total`,
        tone: "semcritical",
      },
      {
        label: "Critical",
        value: categoryCounts.Critical.toString(),
        note: `${((categoryCounts.Critical / total) * 100).toFixed(1)}% of total`,
        tone: "critical",
      },
      {
        label: "Over-Exploited",
        value: categoryCounts["Over-Exploited"].toString(),
        note: `${((categoryCounts["Over-Exploited"] / total) * 100).toFixed(1)}% of total`,
        tone: "over",
      },
    ];
  }, [stateSummary, categoryCounts]);

  const resourceSummary = useMemo(
    () => [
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
    ],
    [stateSummary],
  );

  const selectedDistrict = useMemo(() => {
    if (!selectedDistrictName) return null;
    return currentDistricts.find(
      (d) => d.name.toLowerCase() === selectedDistrictName.toLowerCase(),
    );
  }, [currentDistricts, selectedDistrictName]);

  const displayDistrict = selectedDistrict || hoveredDistrict;

  return (
    <div className="animate-in fade-in duration-300">
      <PageHeader
        title="Groundwater Overview"
        subtitle="Maharashtra district-level groundwater assessment"
        actions={
          <select
            className="input-base w-auto font-medium"
            value={selectedYear}
            onChange={(e) => {
              setSelectedYear(e.target.value);
              setSearchParams({});
              setHoveredDistrict(null);
            }}>
            {YEARS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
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
          title="District Status Map"
          subtitle={`Click or hover over a district (${selectedYear})`}
          className="xl:col-span-2">
          <MapVisualizer
            data={currentDistricts}
            selectedDistrictId={selectedDistrictName}
            onSelectDistrict={(name) =>
              setSearchParams(name ? { district: name } : {})
            }
            onHoverDistrict={setHoveredDistrict}
          />
          <SourceReference
            text={`CGWB / INGRES — ${selectedYear} Assessment`}
          />
        </SectionCard>

        <SectionCard
          title={displayDistrict ? displayDistrict.name : "Select a District"}>
          {!displayDistrict ? (
            <div className="flex flex-col items-center justify-center h-full text-center py-10">
              <p className="text-sm text-muted">
                Hover over or click a district on the map to view its assessment
                data for {selectedYear}.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between mt-1 mb-4">
                <CategoryBadge category={displayDistrict.category} />
                <span className="text-xs text-muted font-medium bg-subtle px-2 py-1 rounded border border-border/50">
                  {selectedDistrict ? selectedYear : "Hover Preview"}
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
                  <dt className="text-muted">
                    <GlossaryTerm term="Recharge">Total Recharge</GlossaryTerm>
                  </dt>
                  <dd className="font-medium text-ink">
                    {displayDistrict.recharge_bcm} BCM
                  </dd>
                </div>
              </dl>
              <SourceReference text="Official district-level assessment" />
            </>
          )}
        </SectionCard>
      </div>

      <SectionCard
        title="Area of Focus"
        subtitle={`Districts with Critical or Over-Exploited status (${selectedYear})`}
        className="mb-6">
        <div className="overflow-x-auto -mx-6 px-6">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted border-b border-border bg-subtle/50">
                <th className="py-3 px-4 font-medium rounded-tl-lg">
                  District
                </th>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium text-right rounded-tr-lg">
                  Stage %
                </th>
              </tr>
            </thead>
            <tbody>
              {focusUnits.map((u) => (
                <tr
                  key={u.name}
                  className="border-b border-border/60 hover:bg-subtle/30 transition-colors">
                  <td className="py-3 px-4 font-medium">{u.name}</td>
                  <td className="py-3 px-4">
                    <CategoryBadge category={u.category} />
                  </td>
                  <td className="py-3 px-4 text-right font-medium">
                    {u.stage}%
                  </td>
                </tr>
              ))}
              {focusUnits.length === 0 && (
                <tr>
                  <td colSpan={3} className="py-4 text-center text-muted">
                    No Critical or Over-Exploited districts for this year.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard
        title="Groundwater Resource Summary"
        subtitle={`State-level aggregate (${selectedYear})`}>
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
          text={`CGWB / INGRES — ${selectedYear}. State aggregates derived from official district reports.`}
        />
      </SectionCard>
    </div>
  );
}
