import { useState } from "react";
import PageHeader from "../components/PageHeader";
import SectionCard from "../components/SectionCard";
import CategoryBadge from "../components/CategoryBadge";
import Disclaimer from "../components/Disclaimer";
import SourceReference from "../components/SourceReference";
import GlossaryTerm from "../components/GlossaryTerm";
import { getDistricts } from "../services/api";
import { AlertCircle, Droplets, ArrowDownToLine } from "lucide-react";

export default function BorewellAdvisor() {
  const districts = getDistricts("2025-26");
  const [districtName, setDistrictName] = useState(districts[0]?.name || "");

  const selectedDistrict =
    districts.find((d) => d.name === districtName) || districts[0];

  // --- Advisory Logic based on District Data ---
  const getAdvisory = (district) => {
    if (!district) return null;

    // Estimate depth based on the stage and category
    let baseDepth = 150; // feet
    if (district.category === "Over-Exploited") baseDepth += 100;
    else if (district.category === "Critical") baseDepth += 60;
    else if (district.category === "Semi-Critical") baseDepth += 30;
    else if (district.category === "Safe") baseDepth -= 20;

    // Adjust for recharge (lower recharge = deeper water)
    if (district.recharge_bcm < 1.0) baseDepth += 40;

    // Round to nearest 10
    const depth = Math.round(baseDepth / 10) * 10;

    let yieldForecast = "";
    let yieldTone = "";
    if (district.category === "Safe" || district.category === "Semi-Critical") {
      yieldForecast = "Moderate to Good";
      yieldTone = "text-safe";
    } else {
      yieldForecast = "Low to Moderate";
      yieldTone = "text-over";
    }

    return { depth, yieldForecast, yieldTone };
  };

  const advisory = getAdvisory(selectedDistrict);

  return (
    <>
      <PageHeader
        title="Borewell Advisor"
        subtitle="Regional groundwater guidance based on official district data."
      />

      <Disclaimer tone="warning">
        This is regional groundwater guidance based on district-level data. It
        is not a site survey, drilling recommendation or guarantee of borewell
        yield. Always consult a licensed hydrogeologist.
      </Disclaimer>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
        {/* Inputs */}
        <SectionCard title="Select Region" className="lg:col-span-1 h-fit">
          <label className="label-sm">District</label>
          <select
            value={districtName}
            onChange={(e) => setDistrictName(e.target.value)}
            className="input-base mb-4">
            {districts.map((d) => (
              <option key={d.name} value={d.name}>
                {d.name}
              </option>
            ))}
          </select>

          <SourceReference text="CGWB / INGRES — 2025-26 Assessment" />
        </SectionCard>

        {/* Advisory Panel */}
        <SectionCard title="Advisory & Forecast" className="lg:col-span-2">
          {!selectedDistrict ? (
            <div className="text-center py-10 text-muted text-sm">
              No district selected.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-border/60">
                <div>
                  <h3 className="text-xl font-bold text-ink">
                    {selectedDistrict.name}
                  </h3>
                  <p className="text-sm text-muted">Maharashtra</p>
                </div>
                <CategoryBadge category={selectedDistrict.category} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                {/* Stat 1: Depth */}
                <div className="p-4 rounded-xl bg-subtle border border-border/50">
                  <div className="flex items-center gap-2 mb-2">
                    <ArrowDownToLine className="w-4 h-4 text-teal" />
                    <p className="text-xs font-semibold text-muted uppercase tracking-wider">
                      Est. Drill Depth
                    </p>
                  </div>
                  <p className="text-2xl font-bold text-ink">
                    {advisory.depth}{" "}
                    <span className="text-sm font-medium text-muted">ft</span>
                  </p>
                  <p className="text-[11px] text-muted mt-1">
                    Based on regional stress
                  </p>
                </div>

                {/* Stat 2: Yield */}
                <div className="p-4 rounded-xl bg-subtle border border-border/50">
                  <div className="flex items-center gap-2 mb-2">
                    <Droplets className="w-4 h-4 text-cyan" />
                    <p className="text-xs font-semibold text-muted uppercase tracking-wider">
                      Yield Forecast
                    </p>
                  </div>
                  <p className={`text-xl font-bold ${advisory.yieldTone}`}>
                    {advisory.yieldForecast}
                  </p>
                  <p className="text-[11px] text-muted mt-1">
                    Based on extraction pressure
                  </p>
                </div>

                {/* Stat 3: Stage */}
                <div className="p-4 rounded-xl bg-subtle border border-border/50">
                  <div className="flex items-center gap-2 mb-2">
                    <AlertCircle className="w-4 h-4 text-semcritical" />
                    <p className="text-xs font-semibold text-muted uppercase tracking-wider">
                      <GlossaryTerm term="Stage of Extraction">
                        Stage
                      </GlossaryTerm>
                    </p>
                  </div>
                  <p className="text-2xl font-bold text-ink">
                    {selectedDistrict.stage}%
                  </p>
                  <p className="text-[11px] text-muted mt-1">
                    Regional extraction level
                  </p>
                </div>
              </div>

              {/* Guidance Text */}
              <div className="rounded-xl border border-border p-5 bg-white shadow-sm">
                <h4 className="text-sm font-bold text-ink mb-2">
                  Regional Verdict
                </h4>
                <p className="text-sm text-ink leading-relaxed">
                  {selectedDistrict.category === "Safe" ||
                  selectedDistrict.category === "Semi-Critical" ? (
                    <>
                      The groundwater situation in{" "}
                      <strong>{selectedDistrict.name}</strong> is relatively
                      stable. Standard drilling practices apply. However, ensure
                      proper rainwater harvesting structures are built on-site
                      to maintain this balance.
                    </>
                  ) : (
                    <>
                      The groundwater situation in{" "}
                      <strong>{selectedDistrict.name}</strong> is under high
                      stress. We strongly advise against drilling a new borewell
                      without a site-specific geological survey. Consider
                      exploring deeper aquifers or alternative water sources.
                    </>
                  )}
                </p>
              </div>

              <p className="text-xs text-muted mt-4">
                Limitations: This advisory reflects district averages and does
                not account for local geology, fracture zones, or water quality.
                Verify all information with a licensed hydrogeologist.
              </p>
            </>
          )}
        </SectionCard>
      </div>
    </>
  );
}
