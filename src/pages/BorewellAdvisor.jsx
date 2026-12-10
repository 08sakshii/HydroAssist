import { useState } from "react";
import PageHeader from "../components/PageHeader";
import SectionCard from "../components/SectionCard";
import CategoryBadge from "../components/CategoryBadge";
import Disclaimer from "../components/Disclaimer";
import SourceReference from "../components/SourceReference";
import { assessmentYear } from "../data/mockData";
import { getDistricts, getUnits } from "../services/api";

export default function BorewellAdvisor() {
  const districts = getDistricts();
  const [districtName, setDistrictName] = useState(districts[0]?.name || "");

  // Fetch units for the selected district
  const districtUnits = getUnits({ district: districtName });
  const [unitId, setUnitId] = useState(districtUnits[0]?.id || "");

  // Find selected objects
  const selectedDistrict = districts.find((d) => d.name === districtName);
  const selectedUnit =
    districtUnits.find((u) => u.id === unitId) || districtUnits[0];

  // When district changes, reset the unit selection to the first unit of the new district
  const handleDistrictChange = (e) => {
    const newDistrict = e.target.value;
    setDistrictName(newDistrict);
    const newUnits = getUnits({ district: newDistrict });
    setUnitId(newUnits[0]?.id || "");
  };

  const guidance = {
    Safe: "Regional groundwater availability appears relatively comfortable. Standard practices apply, but site-level assessment is still recommended.",
    "Semi-Critical":
      "Moderate pressure exists on extractable groundwater. Consider recharge structures and efficient irrigation before expanding extraction.",
    Critical:
      "Significant pressure. Prioritise water efficiency and recharge interventions before considering new extraction.",
    "Over-Exploited":
      "High stress on groundwater resources. New borewells should be approached with strong caution and site assessment.",
    Saline:
      "Groundwater quality may be affected by salinity in this unit. Quality testing is strongly advised.",
  };

  return (
    <>
      <PageHeader
        title="Borewell Advisor"
        subtitle="Regional groundwater guidance based on assessment-unit data."
      />

      <Disclaimer tone="warning">
        This is regional groundwater guidance based on assessment-unit-level
        data. It is not a site survey, drilling recommendation or guarantee of
        borewell yield.
      </Disclaimer>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
        <SectionCard title="Select Region" className="lg:col-span-1">
          <label className="label-sm">District</label>
          <select
            value={districtName}
            onChange={handleDistrictChange}
            className="input-base mb-4">
            {districts.map((d) => (
              <option key={d.name} value={d.name}>
                {d.name}
              </option>
            ))}
          </select>

          <label className="label-sm">Assessment Unit</label>
          <select
            value={selectedUnit?.id || ""}
            onChange={(e) => setUnitId(e.target.value)}
            className="input-base mb-4">
            {districtUnits.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>

          <SourceReference
            text={`CGWB / INGRES — ${assessmentYear} (mock values)`}
          />
        </SectionCard>

        <SectionCard title="Regional Guidance" className="lg:col-span-2">
          {!selectedUnit ? (
            <div className="text-center py-10 text-muted text-sm">
              No unit selected.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-lg font-semibold text-ink">
                    {selectedUnit.name}
                  </h3>
                  <p className="text-sm text-muted">
                    {selectedUnit.district} District
                  </p>
                </div>
                <CategoryBadge category={selectedUnit.category} />
              </div>

              <dl className="grid grid-cols-2 gap-4 mb-4">
                <div className="p-3 rounded-xl bg-subtle">
                  <dt className="text-xs text-muted">Stage of Extraction</dt>
                  <dd className="text-lg font-semibold text-ink mt-1">
                    {selectedUnit.stage_pct}%
                  </dd>
                </div>
                <div className="p-3 rounded-xl bg-subtle">
                  <dt className="text-xs text-muted">Extractable Resource</dt>
                  <dd className="text-lg font-semibold text-ink mt-1">
                    {(selectedUnit.extractable_ham / 100000).toFixed(2)} BCM
                  </dd>
                </div>
              </dl>

              <div className="rounded-xl border border-border p-4">
                <p className="text-xs font-medium text-muted mb-1">Verdict</p>
                <p className="text-sm text-ink">
                  {guidance[selectedUnit.category]}
                </p>
              </div>

              <p className="text-xs text-muted mt-4">
                Limitations: this guidance reflects assessment-unit averages and
                does not account for local geology, depth to water, water
                quality, or site-specific drilling conditions. Verify all
                information with a licensed hydrogeologist or the relevant state
                groundwater authority before any drilling decision.
              </p>
            </>
          )}
        </SectionCard>
      </div>
    </>
  );
}
