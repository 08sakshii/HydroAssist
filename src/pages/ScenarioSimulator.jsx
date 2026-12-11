import { useState, useMemo } from "react";
import { HelpCircle } from "lucide-react";
import PageHeader from "../components/PageHeader";
import SectionCard from "../components/SectionCard";
import Disclaimer from "../components/Disclaimer";
import SourceReference from "../components/SourceReference";
import GlossaryTerm from "../components/GlossaryTerm";
import ExplainModal from "../components/ExplainModal";
import { getDistricts } from "../services/api";

const getCategory = (stage) => {
  if (stage <= 70) return "Safe";
  if (stage <= 90) return "Semi-Critical";
  if (stage <= 100) return "Critical";
  return "Over-Exploited";
};

const getCategoryColor = (stage) => {
  if (stage <= 70) return "#10B981";
  if (stage <= 90) return "#F59E0B";
  if (stage <= 100) return "#EA580C";
  return "#DC2626";
};

export default function ScenarioSimulator() {
  const [selectedYear, setSelectedYear] = useState("2025-26");
  const districts = getDistricts(selectedYear);

  const [districtName, setDistrictName] = useState(districts[0]?.name || "");
  const [extractionAdj, setExtractionAdj] = useState(0);
  const [rechargeAdj, setRechargeAdj] = useState(0);
  const [explainTerm, setExplainTerm] = useState(null);

  // Find the base district
  const base = districts.find((d) => d.name === districtName) || districts[0];

  const scenario = useMemo(() => {
    if (!base) return {};

    // Base values from CSV (in BCM)
    const baseRecharge = base.recharge_bcm;
    const baseExtraction = base.extraction_bcm;
    const baseExtractable = base.extractable_bcm;

    // Calculate natural discharge based on real data (Recharge - Extractable)
    const naturalDischarge = baseRecharge - baseExtractable;

    // Apply user adjustments
    const newExtraction = baseExtraction * (1 + extractionAdj / 100);
    const newRecharge = baseRecharge * (1 + rechargeAdj / 100);

    // Recalculate extractable based on new recharge
    const newExtractable = Math.max(newRecharge - naturalDischarge, 0.01);
    const newStage = (newExtraction / newExtractable) * 100;

    return {
      extraction: Number(newExtraction.toFixed(2)),
      recharge: Number(newRecharge.toFixed(2)),
      naturalDischarge: Number(naturalDischarge.toFixed(2)),
      extractable: Number(newExtractable.toFixed(2)),
      stage: Number(newStage.toFixed(1)),
    };
  }, [base, extractionAdj, rechargeAdj]);

  if (!base) return <div>Loading...</div>;

  const radius = 80;
  const circumference = Math.PI * radius;
  const clampedStage = Math.min(scenario.stage, 150);
  const strokeDashoffset = circumference - (clampedStage / 150) * circumference;
  const gaugeColor = getCategoryColor(scenario.stage);

  const simCategory = getCategory(scenario.stage);
  const maxBar =
    Math.max(scenario.recharge, scenario.extraction, scenario.extractable) *
    1.2;

  return (
    <>
      <PageHeader
        title="Scenario Simulator"
        subtitle={`Explore hypothetical changes in recharge and extraction (${selectedYear}).`}
        actions={
          <select
            className="input-base w-auto font-medium"
            value={selectedYear}
            onChange={(e) => {
              setSelectedYear(e.target.value);
              setDistrictName(getDistricts(e.target.value)[0]?.name || "");
            }}>
            {["2020-21", "2022-23", "2024-25", "2025-26"].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        }
      />

      <Disclaimer tone="warning">
        This simulator produces hypothetical projections for illustration only.
        It is not an official groundwater assessment and must not be used for
        planning decisions.
      </Disclaimer>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
        <SectionCard title="Inputs" className="lg:col-span-1">
          <label className="label-sm">District</label>
          <select
            value={districtName}
            onChange={(e) => setDistrictName(e.target.value)}
            className="input-base mb-6">
            {districts.map((d) => (
              <option key={d.name} value={d.name}>
                {d.name}
              </option>
            ))}
          </select>

          <div className="mb-6">
            <div className="flex justify-between items-end mb-2">
              <label className="label-sm mb-0">Extraction Change</label>
              <span
                className={`text-sm font-bold ${extractionAdj > 0 ? "text-over" : extractionAdj < 0 ? "text-safe" : "text-muted"}`}>
                {extractionAdj > 0 ? "+" : ""}
                {extractionAdj}%
              </span>
            </div>
            <input
              type="range"
              min={-50}
              max={50}
              step={5}
              value={extractionAdj}
              onChange={(e) => setExtractionAdj(Number(e.target.value))}
              className="w-full accent-teal"
            />
          </div>

          <div>
            <div className="flex justify-between items-end mb-2">
              <label className="label-sm mb-0">Recharge Change</label>
              <span
                className={`text-sm font-bold ${rechargeAdj > 0 ? "text-safe" : rechargeAdj < 0 ? "text-over" : "text-muted"}`}>
                {rechargeAdj > 0 ? "+" : ""}
                {rechargeAdj}%
              </span>
            </div>
            <input
              type="range"
              min={-50}
              max={50}
              step={5}
              value={rechargeAdj}
              onChange={(e) => setRechargeAdj(Number(e.target.value))}
              className="w-full accent-teal"
            />
          </div>
        </SectionCard>

        <SectionCard
          title="Simulated Status"
          className="lg:col-span-2 relative overflow-hidden flex flex-col items-center justify-center">
          <button
            onClick={() => setExplainTerm("Stage of Extraction")}
            className="absolute top-4 right-4 text-xs font-medium text-teal flex items-center gap-1 hover:underline bg-white/80 px-2 py-1 rounded">
            <HelpCircle className="w-3.5 h-3.5" /> Explain simply
          </button>

          <div className="relative w-64 h-32 flex justify-center items-end mt-4">
            <svg className="w-full h-full" viewBox="0 0 200 100">
              <path
                d="M 20 90 A 80 80 0 0 1 180 90"
                fill="none"
                stroke="#E2ECEC"
                strokeWidth="16"
                strokeLinecap="round"
              />
              <path
                d="M 20 90 A 80 80 0 0 1 180 90"
                fill="none"
                stroke={gaugeColor}
                strokeWidth="16"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-500 ease-out"
              />
            </svg>
            <div className="absolute text-center mb-2">
              <span className="text-4xl font-bold text-ink transition-all duration-500">
                {scenario.stage}%
              </span>
              <p className="text-xs font-medium text-muted mt-1 uppercase tracking-wider">
                Stage of Extraction
              </p>
            </div>
          </div>
          <div className="mt-6 flex items-center justify-center gap-4 bg-subtle/50 px-6 py-3 rounded-xl border border-border">
            <div className="text-center">
              <p className="text-xs text-muted mb-1">Baseline</p>
              <span className="text-sm font-medium text-ink">
                {base.category}
              </span>
            </div>
            <div className="text-muted font-bold">→</div>
            <div className="text-center">
              <p className="text-xs text-muted mb-1">Simulated</p>
              <span className="text-sm font-bold" style={{ color: gaugeColor }}>
                {simCategory}
              </span>
            </div>
          </div>
        </SectionCard>
      </div>

      <SectionCard title="Water Balance (BCM)" className="mt-6">
        <div className="space-y-6">
          <div>
            <div className="flex justify-between text-sm mb-2">
              <span className="font-medium text-ink">
                <GlossaryTerm term="Recharge">Recharge</GlossaryTerm>
              </span>
              <span className="text-muted">
                {base.recharge_bcm} →{" "}
                <strong className="text-ink">{scenario.recharge}</strong>
              </span>
            </div>
            <div className="h-3 w-full bg-border rounded-full overflow-hidden">
              <div
                className="h-full bg-cyan transition-all duration-500 ease-out"
                style={{ width: `${(scenario.recharge / maxBar) * 100}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-sm mb-2">
              <span className="font-medium text-ink">
                <GlossaryTerm term="Natural Discharges">
                  Natural Discharges
                </GlossaryTerm>
              </span>
              <span className="text-muted">
                {scenario.naturalDischarge} →{" "}
                <strong className="text-ink">
                  {scenario.naturalDischarge}
                </strong>
              </span>
            </div>
            <div className="h-3 w-full bg-border rounded-full overflow-hidden">
              <div
                className="h-full bg-saline transition-all duration-500 ease-out"
                style={{
                  width: `${(scenario.naturalDischarge / maxBar) * 100}%`,
                }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-sm mb-2">
              <span className="font-medium text-ink">
                <GlossaryTerm term="Extractable Resource">
                  Extractable Resource
                </GlossaryTerm>
              </span>
              <span className="text-muted">
                {base.extractable_bcm} →{" "}
                <strong className="text-ink">{scenario.extractable}</strong>
              </span>
            </div>
            <div className="h-3 w-full bg-border rounded-full overflow-hidden">
              <div
                className="h-full bg-safe transition-all duration-500 ease-out"
                style={{ width: `${(scenario.extractable / maxBar) * 100}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-sm mb-2">
              <span className="font-medium text-ink">
                <GlossaryTerm term="Total Extraction">
                  Total Extraction
                </GlossaryTerm>
              </span>
              <span className="text-muted">
                {base.extraction_bcm} →{" "}
                <strong className="text-ink">{scenario.extraction}</strong>
              </span>
            </div>
            <div className="h-3 w-full bg-border rounded-full overflow-hidden">
              <div
                className="h-full transition-all duration-500 ease-out"
                style={{
                  width: `${(scenario.extraction / maxBar) * 100}%`,
                  backgroundColor:
                    scenario.extraction > scenario.extractable
                      ? "#DC2626"
                      : "#007F86",
                }}
              />
            </div>
          </div>
        </div>
        <SourceReference text={`Baseline: CGWB / INGRES — ${selectedYear}.`} />
      </SectionCard>

      {explainTerm && (
        <ExplainModal term={explainTerm} onClose={() => setExplainTerm(null)} />
      )}
    </>
  );
}
