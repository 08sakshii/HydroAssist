import { useState } from "react";
import PageHeader from "../components/PageHeader";
import SectionCard from "../components/SectionCard";
import CategoryBadge from "../components/CategoryBadge";
import Disclaimer from "../components/Disclaimer";
import SourceReference from "../components/SourceReference";
import GlossaryTerm from "../components/GlossaryTerm"; // Using our new glossary
import { assessmentYear } from "../data/mockData";
import { getDistricts, getUnits } from "../services/api";
import { AlertCircle, Droplets, ArrowDownToLine } from "lucide-react";

export default function BorewellAdvisor() {
  const districts = getDistricts();
  const [districtName, setDistrictName] = useState(districts[0]?.name || "");
  
  const districtUnits = getUnits({ district: districtName });
  const [unitId, setUnitId] = useState(districtUnits[0]?.id || "");

  const selectedDistrict = districts.find((d) => d.name === districtName);
  const selectedUnit = districtUnits.find((u) => u.id === unitId) || districtUnits[0];

  const handleDistrictChange = (e) => {
    const newDistrict = e.target.value;
    setDistrictName(newDistrict);
    const newUnits = getUnits({ district: newDistrict });
    setUnitId(newUnits[0]?.id || "");
  };

  // --- Mock Advisory Logic ---
  // Calculates a hypothetical drilling depth and yield forecast based on the unit's stats
  const getAdvisory = (unit) => {
    if (!unit) return null;

    // 1. Depth Estimation (Mock logic based on rainfall & category)
    // Lower rainfall = deeper water. Over-exploited = deeper water.
    let baseDepth = 150; // feet
    if (unit.rainfall_mm < 800) baseDepth += 100;
    if (unit.category === "Over-Exploited") baseDepth += 80;
    else if (unit.category === "Critical") baseDepth += 40;
    else if (unit.category === "Safe") baseDepth -= 30;

    // Randomize slightly for realism
    const depth = Math.floor(baseDepth + (Math.random() * 40 - 20));

    // 2. Yield Forecast
    let yieldForecast = "";
    let yieldTone = "";
    if (unit.category === "Safe" || unit.category === "Semi-Critical") {
      yieldForecast = "Moderate to Good";
      yieldTone = "text-safe";
    } else {
      yieldForecast = "Low to Moderate";
      yieldTone = "text-over";
    }

    return { depth, yieldForecast, yieldTone };
  };

  const advisory = getAdvisory(selectedUnit);

  return (
    <>
      <PageHeader
        title="Borewell Advisor"
        subtitle="Regional groundwater guidance based on assessment-unit data."
      />

      <Disclaimer tone="warning">
        This is regional groundwater guidance based on assessment-unit-level data.
        It is not a site survey, drilling recommendation or guarantee of borewell
        yield. Always consult a licensed hydrogeologist.
      </Disclaimer>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
        {/* Inputs */}
        <SectionCard title="Select Region" className="lg:col-span-1 h-fit">
          <label className="label-sm">District</label>
          <select
            value={districtName}
            onChange={handleDistrictChange}
            className="input-base mb-4"
          >
            {districts.map((d) => (
              <option key={d.name} value={d.name}>{d.name}</option>
            ))}
          </select>

          <label className="label-sm">Assessment Unit (Taluka)</label>
          <select
            value={selectedUnit?.id || ""}
            onChange={(e) => setUnitId(e.target.value)}
            className="input-base mb-4"
          >
            {districtUnits.map((u) => (
              <option key={u.id} value={u.id}>{u.name}</option>
            ))}
          </select>

          <SourceReference text={`CGWB / INGRES — ${assessmentYear} (mock values)`} />
        </SectionCard>

        {/* Advisory Panel */}
        <SectionCard title="Advisory & Forecast" className="lg:col-span-2">
          {!selectedUnit ? (
            <div className="text-center py-10 text-muted text-sm">No unit selected.</div>
          ) : (
            <>
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-border/60">
                <div>
                  <h3 className="text-xl font-bold text-ink">{selectedUnit.name}</h3>
                  <p className="text-sm text-muted">{selectedUnit.district} District</p>
                </div>
                <CategoryBadge category={selectedUnit.category} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                {/* Stat 1: Depth */}
                <div className="p-4 rounded-xl bg-subtle border border-border/50">
                  <div className="flex items-center gap-2 mb-2">
                    <ArrowDownToLine className="w-4 h-4 text-teal" />
                    <p className="text-xs font-semibold text-muted uppercase tracking-wider">Est. Drill Depth</p>
                  </div>
                  <p className="text-2xl font-bold text-ink">{advisory.depth} <span className="text-sm font-medium text-muted">ft</span></p>
                  <p className="text-[11px] text-muted mt-1">Based on average rainfall ({selectedUnit.rainfall_mm}mm)</p>
                </div>

                {/* Stat 2: Yield */}
                <div className="p-4 rounded-xl bg-subtle border border-border/50">
                  <div className="flex items-center gap-2 mb-2">
                    <Droplets className="w-4 h-4 text-cyan" />
                    <p className="text-xs font-semibold text-muted uppercase tracking-wider">Yield Forecast</p>
                  </div>
                  <p className={`text-xl font-bold ${advisory.yieldTone}`}>{advisory.yieldForecast}</p>
                  <p className="text-[11px] text-muted mt-1">Based on category pressure</p>
                </div>

                {/* Stat 3: Stage */}
                <div className="p-4 rounded-xl bg-subtle border border-border/50">
                  <div className="flex items-center gap-2 mb-2">
                    <AlertCircle className="w-4 h-4 text-semcritical" />
                    <p className="text-xs font-semibold text-muted uppercase tracking-wider">
                      <GlossaryTerm term="Stage of Extraction">Stage</GlossaryTerm>
                    </p>
                  </div>
                  <p className="text-2xl font-bold text-ink">{selectedUnit.stage_pct}%</p>
                  <p className="text-[11px] text-muted mt-1">Regional extraction level</p>
                </div>
              </div>

              {/* Guidance Text */}
              <div className="rounded-xl border border-border p-5 bg-white shadow-sm">
                <h4 className="text-sm font-bold text-ink mb-2">Regional Verdict</h4>
                <p className="text-sm text-ink leading-relaxed">
                  {selectedUnit.category === "Safe" || selectedUnit.category === "Semi-Critical" ? (
                    <>The groundwater situation in <strong>{selectedUnit.name}</strong> is relatively stable. Standard drilling practices apply. However, ensure proper rainwater harvesting structures are built on-site to maintain this balance.</>
                  ) : (
                    <>The groundwater situation in <strong>{selectedUnit.name}</strong> is under high stress. We strongly advise against drilling a new borewell without a site-specific geological survey. Consider exploring deeper aquifers or alternative water sources.</>
                  )}
                </p>
              </div>

              <p className="text-xs text-muted mt-4">
                Limitations: This advisory reflects assessment-unit averages and does not account for local geology, fracture zones, depth to water, or water quality. Verify all information with a licensed hydrogeologist.
              </p>
            </>
          )}
        </SectionCard>
      </div>
    </>
  );
}