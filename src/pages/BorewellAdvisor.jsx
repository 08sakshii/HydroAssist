import { useState, useEffect } from "react";
import PageHeader from "../components/PageHeader";
import SectionCard from "../components/SectionCard";
import CategoryBadge from "../components/CategoryBadge";
import Disclaimer from "../components/Disclaimer";
import SourceReference from "../components/SourceReference";
import ApiError from "../components/ApiError";
import { getDistricts, getTalukas, getUnitTimeline } from "../services/api";
import { YEARS, LATEST_YEAR, getYearLabel } from "../config/years";

export default function BorewellAdvisor() {
  const [selectedYear, setSelectedYear] = useState(LATEST_YEAR);
  const [districtName, setDistrictName] = useState("");
  const [unitKey, setUnitKey] = useState("");
  const [districts, setDistricts] = useState([]);
  const [talukas, setTalukas] = useState([]);
  const [timeline, setTimeline] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- must run before fetch to show spinner on year change; no async chain to move it into
    setLoading(true);
    getDistricts(selectedYear)
      .then((d) => {
        setError(null);
        setDistricts(d);
        setDistrictName(d[0]?.name || "");
        setUnitKey("");
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || "Failed to reach the API");
        setLoading(false);
      });
  }, [selectedYear]);

  useEffect(() => {
    if (!districtName) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reset when district is deselected; early-return guard, no async chain to move it into
      setTalukas([]);
      return;
    }
    const d = districts.find((x) => x.name === districtName);
    if (!d) {
      setTalukas([]);
      return;
    }
    getTalukas(d.id, selectedYear)
      .then(setTalukas)
      .catch(() => setTalukas([]));
  }, [districtName, districts, selectedYear]);

  useEffect(() => {
    if (!unitKey) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reset when taluka is deselected; early-return guard, no async chain to move it into
      setTimeline([]);
      return;
    }
    getUnitTimeline(unitKey)
      .then(setTimeline)
      .catch(() => setTimeline([]));
  }, [unitKey]);

  const selectedDistrict = districts.find((d) => d.name === districtName);
  const selectedTaluka = talukas.find((t) => t.unitKey === unitKey);

  const guidance = {
    Safe: "Safe: Groundwater extraction is within sustainable limits. Standard practices apply, but site-specific assessment is still recommended.",
    "Semi-Critical":
      "Semi-Critical: Moderate pressure on groundwater. Consider rainwater harvesting before expanding extraction.",
    Critical:
      "Critical: High pressure on groundwater. Significant recharge interventions are needed. A site survey is strongly advised before drilling.",
    "Over-Exploited":
      "Over-Exploited: Extraction exceeds safe limits. New borewells are risky. We strongly advise against drilling without a detailed site survey and approval.",
    Saline:
      "Saline: Groundwater has high salinity. Quality testing is essential before use.",
  };

  if (error) return <ApiError error={error} />;
  if (loading)
    return <div className="p-8 text-center text-muted">Loading…</div>;

  return (
    <>
      <PageHeader
        title="Borewell Advisor"
        subtitle={`Regional guidance (${getYearLabel(selectedYear)})`}
        actions={
          <select
            className="input-base w-auto"
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}>
            {YEARS.map((y) => (
              <option key={y.key} value={y.key}>
                {y.label}
              </option>
            ))}
          </select>
        }
      />

      <Disclaimer tone="warning">
        This is regional guidance, not a site survey. Borewell success depends
        on local geology. Check drilling rules and permissions with your local
        groundwater survey office (GSDA) or district authority before drilling.
      </Disclaimer>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
        <SectionCard title="Select Region" className="lg:col-span-1 h-fit">
          <label className="label-sm">District</label>
          <select
            value={districtName}
            onChange={(e) => {
              setDistrictName(e.target.value);
              setUnitKey("");
            }}
            className="input-base mb-4">
            {districts.map((d) => (
              <option key={d.id} value={d.name}>
                {d.name}
              </option>
            ))}
          </select>

          <label className="label-sm">Taluka (Optional)</label>
          <select
            value={unitKey}
            onChange={(e) => setUnitKey(e.target.value)}
            className="input-base mb-4">
            <option value="">-- Select a Taluka --</option>
            {talukas.map((t) => (
              <option key={t.unitKey} value={t.unitKey}>
                {t.unitName}
              </option>
            ))}
          </select>

          <SourceReference
            text={`CGWB / INGRES — ${getYearLabel(selectedYear)}`}
          />
        </SectionCard>

        <SectionCard title="Regional Advisory" className="lg:col-span-2">
          {!selectedDistrict ? (
            <div className="text-center py-10 text-muted text-sm">
              No district selected.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-ink">
                  {selectedDistrict.name}
                </h3>
                <CategoryBadge category={selectedDistrict.category} />
              </div>

              <div className="space-y-4 mb-6">
                {selectedDistrict.stage !== undefined && (
                  <div className="p-4 rounded-xl bg-subtle border border-border/50">
                    <p className="text-xs text-muted uppercase tracking-wider mb-1">
                      District Stage of Extraction
                    </p>
                    <p className="text-2xl font-bold text-ink">
                      {selectedDistrict.stage}%
                    </p>
                  </div>
                )}
                <div className="rounded-xl border border-border p-5 bg-white">
                  <p className="text-sm text-ink leading-relaxed">
                    {guidance[selectedDistrict.category]}
                  </p>
                </div>
              </div>

              {selectedTaluka && timeline.length > 0 && (
                <div className="border-t border-border/60 pt-4">
                  <p className="text-xs font-semibold text-muted uppercase tracking-wider mb-3">
                    {selectedTaluka.unitName} Timeline
                  </p>
                  <div className="space-y-2">
                    {timeline.map((t) => (
                      <div
                        key={t.year}
                        className="flex justify-between items-center text-sm p-2 rounded-lg bg-subtle/50">
                        <span className="font-medium">{t.year}</span>
                        <CategoryBadge category={t.category || "Safe"} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </SectionCard>
      </div>
    </>
  );
}
