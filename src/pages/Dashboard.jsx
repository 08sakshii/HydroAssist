import { useState, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import PageHeader from "../components/PageHeader";
import KPIStatCard from "../components/KPIStatCard";
import SectionCard from "../components/SectionCard";
import CategoryBadge from "../components/CategoryBadge";
import SourceReference from "../components/SourceReference";
import MapVisualizer from "../components/MapVisualizer";
import GlossaryTerm from "../components/GlossaryTerm";
import { INGRES_HOME } from "../config/links";
import {
  getDistricts,
  getStateSummary,
  getTalukas,
  getAreaOfFocus,
  getUnitCategoryCounts,
} from "../services/api";
import { YEARS, LATEST_YEAR, getYearLabel } from "../config/years";

export default function Dashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedDistrictName = searchParams.get("district");
  const [selectedYear, setSelectedYear] = useState(LATEST_YEAR);
  const [hoveredDistrict, setHoveredDistrict] = useState(null);
  const [talukaSort, setTalukaSort] = useState("severity");

  // NEW: State to toggle Critical/Saline visibility
  const [showAllFocus, setShowAllFocus] = useState(false);

  const currentDistricts = useMemo(
    () => getDistricts(selectedYear),
    [selectedYear],
  );
  const stateSummary = useMemo(
    () => getStateSummary(selectedYear),
    [selectedYear],
  );
  const unitCounts = useMemo(
    () => getUnitCategoryCounts(selectedYear),
    [selectedYear],
  );

  // Fetch all focus units (OE + Critical + Saline)
  const allFocusUnits = useMemo(
    () => getAreaOfFocus(selectedYear),
    [selectedYear],
  );

  // Filter based on the checkbox
  const displayFocusUnits = useMemo(() => {
    if (showAllFocus) return allFocusUnits;
    return allFocusUnits.filter((u) => u.category === "Over-Exploited");
  }, [allFocusUnits, showAllFocus]);

  const selectedDistrict = useMemo(() => {
    if (!selectedDistrictName) return null;
    return currentDistricts.find(
      (d) => d.name.toLowerCase() === selectedDistrictName.toLowerCase(),
    );
  }, [currentDistricts, selectedDistrictName]);

  const displayDistrict = selectedDistrict || hoveredDistrict;
  const hasDistrictData = currentDistricts.length > 0;

  const talukas = useMemo(() => {
    if (!selectedDistrict) return [];
    return getTalukas(selectedDistrict.id, selectedYear);
  }, [selectedDistrict, selectedYear]);

  const kpis = useMemo(() => {
    const total = unitCounts.total || 1;
    return [
      {
        label: "Total Units",
        value: total.toString(),
        note: "Talukas & blocks",
      },
      {
        label: "Safe",
        value: unitCounts.Safe.toString(),
        note: `${((unitCounts.Safe / total) * 100).toFixed(1)}% of total`,
        tone: "safe",
      },
      {
        label: "Semi-Critical",
        value: unitCounts["Semi-Critical"].toString(),
        note: `${((unitCounts["Semi-Critical"] / total) * 100).toFixed(1)}% of total`,
        tone: "semcritical",
      },
      {
        label: "Critical",
        value: unitCounts.Critical.toString(),
        note: `${((unitCounts.Critical / total) * 100).toFixed(1)}% of total`,
        tone: "critical",
      },
      {
        label: "Over-Exploited",
        value: unitCounts["Over-Exploited"].toString(),
        note: `${((unitCounts["Over-Exploited"] / total) * 100).toFixed(1)}% of total`,
        tone: "over",
      },
      {
        label: "Saline",
        value: unitCounts.Saline.toString(),
        note: `${((unitCounts.Saline / total) * 100).toFixed(1)}% of total`,
        tone: "saline",
      },
    ];
  }, [unitCounts]);

  const resourceSummary = useMemo(() => {
    const hasData = stateSummary.recharge_bcm !== null;
    return [
      {
        label: "Annual Rainfall",
        value: hasData ? "Varies by region" : "Not available",
        note: "Konkan > 2000mm, Marathwada < 700mm",
      },
      {
        label: "Total Recharge",
        value: hasData ? `${stateSummary.recharge_bcm} BCM` : "Not available",
        note: "Billion cubic metres",
      },
      {
        label: "Natural Discharges",
        value: hasData ? `${stateSummary.discharge_bcm} BCM` : "Not available",
        note: "Non-committed",
      },
      {
        label: "Extractable Resource",
        value: hasData
          ? `${stateSummary.extractable_bcm} BCM`
          : "Not available",
        note: "Recharge − Discharge",
      },
      {
        label: "Total Extraction",
        value: hasData ? `${stateSummary.extraction_bcm} BCM` : "Not available",
        note: "All uses",
      },
      {
        label: "Stage of Extraction",
        value: hasData ? `${stateSummary.stage_pct}%` : "Not available",
        note: "State aggregate",
      },
    ];
  }, [stateSummary]);

  return (
    <div className="animate-in fade-in duration-300">
      <PageHeader
        title="Groundwater Overview"
        subtitle={`Maharashtra taluka-level groundwater assessment (${getYearLabel(selectedYear)})`}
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
              <option key={y.key} value={y.key}>
                {y.label}
              </option>
            ))}
          </select>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
        {kpis.map((k) => (
          <KPIStatCard key={k.label} {...k} />
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
        <SectionCard
          title="District Status Map"
          subtitle={`Click or hover over a district (${getYearLabel(selectedYear)})`}
          className="xl:col-span-2">
          {!hasDistrictData ? (
            <div className="flex flex-col items-center justify-center h-[450px] bg-subtle/30 rounded-xl border border-border text-center px-6">
              <p className="text-sm font-semibold text-ink">
                District map not available
              </p>
              <p className="text-xs text-muted mt-2 max-w-sm">
                The CGWB did not publish district-level numerical data for{" "}
                {getYearLabel(selectedYear)}. However, taluka-level categories
                are available in the table below.
              </p>
            </div>
          ) : (
            <MapVisualizer
              data={currentDistricts}
              selectedDistrictId={selectedDistrictName}
              onSelectDistrict={(name) =>
                setSearchParams(name ? { district: name } : {})
              }
              onHoverDistrict={setHoveredDistrict}
            />
          )}
          <SourceReference
            text={`CGWB / INGRES — ${getYearLabel(selectedYear)} Assessment`}
          />
        </SectionCard>

        <SectionCard
          title={displayDistrict ? displayDistrict.name : "Select a District"}>
          {!displayDistrict ? (
            <div className="flex flex-col items-center justify-center h-full text-center py-10 px-4">
              <p className="text-sm font-semibold text-ink">
                District data not available
              </p>
              <p className="text-xs text-muted mt-2">
                {!hasDistrictData
                  ? `The CGWB did not publish district-level numerical data for ${getYearLabel(selectedYear)}. Please refer to the taluka table below.`
                  : "Hover over or click a district on the map to view its assessment data."}
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between mt-1 mb-4">
                <CategoryBadge category={displayDistrict.category} />
                <span className="text-xs text-muted font-medium bg-subtle px-2 py-1 rounded border border-border/50">
                  {selectedDistrict
                    ? getYearLabel(selectedYear)
                    : "Hover Preview"}
                </span>
              </div>
              <dl className="space-y-3 text-sm mb-6">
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
              <div className="border-t border-border/60 pt-4">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-semibold text-muted uppercase tracking-wider">
                    Taluka Breakdown
                  </p>
                  <select
                    className="text-[10px] bg-subtle border border-border rounded px-1 py-0.5 text-muted focus:outline-none"
                    value={talukaSort}
                    onChange={(e) => setTalukaSort(e.target.value)}>
                    <option value="severity">Sort: Severity</option>
                    <option value="alpha">Sort: A-Z</option>
                  </select>
                </div>
                <div className="max-h-[250px] overflow-y-auto pr-2 space-y-2">
                  {talukas.length === 0 ? (
                    <p className="text-xs text-muted">
                      No taluka data available for this year.
                    </p>
                  ) : (
                    [...talukas]
                      .sort((a, b) => {
                        if (talukaSort === "alpha")
                          return a.unitName.localeCompare(b.unitName);
                        const order = {
                          "Over-Exploited": 1,
                          Critical: 2,
                          "Semi-Critical": 3,
                          Safe: 4,
                          Saline: 5,
                        };
                        const diff =
                          (order[a.category] || 9) - (order[b.category] || 9);
                        return diff !== 0
                          ? diff
                          : a.unitName.localeCompare(b.unitName);
                      })
                      .map((t) => (
                        <div
                          key={t.unitKey}
                          className="flex justify-between items-center text-sm p-2 rounded-lg bg-subtle/50 hover:bg-subtle transition-colors">
                          <span className="text-ink font-medium">
                            {t.unitName}
                          </span>
                          <CategoryBadge category={t.category} />
                        </div>
                      ))
                  )}
                </div>
                <p className="text-[10px] text-muted mt-3 italic">
                  Numeric values (stage, recharge, extraction) are only
                  available at the district level.
                </p>
              </div>
              <SourceReference text="District-level numeric values. Taluka-level category only." />
            </>
          )}
        </SectionCard>
      </div>

      {/* UPDATED: Area of Focus with Checkbox */}
      <SectionCard
        title={`Area of Focus (${getYearLabel(selectedYear)})`}
        subtitle="Units requiring attention."
        className="mb-6">
        {/* Checkbox to toggle Critical/Saline */}
        <div className="flex items-center gap-2 mb-4">
          <input
            type="checkbox"
            id="showAllFocus"
            className="w-4 h-4 text-teal rounded border-border focus:ring-teal cursor-pointer"
            checked={showAllFocus}
            onChange={(e) => setShowAllFocus(e.target.checked)}
          />
          <label
            htmlFor="showAllFocus"
            className="text-sm text-ink cursor-pointer select-none">
            Include Critical and Saline units (early warning signs)
          </label>
        </div>

        <div className="overflow-x-auto -mx-6 px-6 max-h-[400px] overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white">
              <tr className="text-left text-xs text-muted border-b border-border bg-subtle/50">
                <th className="py-3 px-4 font-medium rounded-tl-lg">
                  District
                </th>
                <th className="py-3 px-4 font-medium">Taluka / Unit</th>
                <th className="py-3 px-4 font-medium rounded-tr-lg">
                  Category
                </th>
              </tr>
            </thead>
            <tbody>
              {displayFocusUnits.map((u) => (
                <tr
                  key={u.unitKey}
                  className="border-b border-border/60 hover:bg-subtle/30 transition-colors">
                  <td className="py-3 px-4">{u.districtName}</td>
                  <td className="py-3 px-4 font-medium">{u.unitName}</td>
                  <td className="py-3 px-4">
                    <CategoryBadge category={u.category} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <SourceReference text="Source: CGWB / INGRES. Category only; numeric values are not available at taluka level." />
      </SectionCard>

      <SectionCard
        title="Groundwater Resource Summary"
        subtitle={`State-level aggregate (${getYearLabel(selectedYear)})`}>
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
          text={`CGWB / INGRES — ${getYearLabel(selectedYear)}. ${!hasDistrictData ? "District-level numeric data is not available for this assessment year." : "State aggregates derived from official district reports."}`}
        />
      </SectionCard>

      <div className="text-center mt-8 pb-4">
        <a
          href={INGRES_HOME}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-teal hover:underline">
          Verify data on INGRES Portal ↗
        </a>
      </div>
    </div>
  );
}
