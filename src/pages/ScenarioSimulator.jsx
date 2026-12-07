import { useState, useMemo } from "react";
import PageHeader from "../components/PageHeader";
import SectionCard from "../components/SectionCard";
import Disclaimer from "../components/Disclaimer";
import SourceReference from "../components/SourceReference";
import { districts, assessmentYear } from "../data/mockData";

// Helper to determine category based on stage percentage
const getCategory = (stage) => {
  if (stage <= 70) return "Safe";
  if (stage <= 90) return "Semi-Critical";
  if (stage <= 100) return "Critical";
  return "Over-Exploited";
};

// Helper to get the color for the gauge and bars
const getCategoryColor = (stage) => {
  if (stage <= 70) return "#10B981"; // Safe
  if (stage <= 90) return "#F59E0B"; // Semi-Critical
  if (stage <= 100) return "#EA580C"; // Critical
  return "#DC2626"; // Over-Exploited
};

export default function ScenarioSimulator() {
  const [districtId, setDistrictId] = useState(districts[0].id);
  const [extractionAdj, setExtractionAdj] = useState(0);
  const [rechargeAdj, setRechargeAdj] = useState(0);

  const base = districts.find((d) => d.id === districtId);

  // Calculate scenario values
  const scenario = useMemo(() => {
    const extraction = base.extraction * (1 + extractionAdj / 100);
    const recharge = base.recharge * (1 + rechargeAdj / 100);
    
    // Use baseline natural discharge (assume it stays constant for simplicity)
    const naturalDischarge = base.recharge - (base.extraction / (base.stage / 100)); 
    const extractable = Math.max(recharge - naturalDischarge, 0.01);
    const stage = (extraction / extractable) * 100;

    return {
      extraction: Math.round(extraction * 100) / 100,
      recharge: Math.round(recharge * 100) / 100,
      naturalDischarge: Math.round(naturalDischarge * 100) / 100,
      extractable: Math.round(extractable * 100) / 100,
      stage: Math.round(stage * 10) / 10,
    };
  }, [base, extractionAdj, rechargeAdj]);

  // Gauge calculations (semi-circle)
  const radius = 80;
  const circumference = Math.PI * radius;
  // Cap stage at 150 for gauge visual representation
  const clampedStage = Math.min(scenario.stage, 150); 
  const strokeDashoffset = circumference - (clampedStage / 150) * circumference;
  const gaugeColor = getCategoryColor(scenario.stage);
  
  const baseCategory = base.category;
  const simCategory = getCategory(scenario.stage);

  return (
    <>
      <PageHeader
        title="Scenario Simulator"
        subtitle="Explore hypothetical changes in recharge and extraction."
      />

      <Disclaimer tone="warning">
        This simulator produces hypothetical projections for illustration only.
        It is not an official groundwater assessment and must not be used for
        planning decisions.
      </Disclaimer>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
        {/* Inputs */}
        <SectionCard title="Inputs" className="lg:col-span-1">
          <label className="label-sm">Assessment Unit (District)</label>
          <select
            value={districtId}
            onChange={(e) => setDistrictId(e.target.value)}
            className="input-base mb-6"
          >
            {districts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <div className="mb-6">
            <div className="flex justify-between items-end mb-2">
              <label className="label-sm mb-0">Extraction Change</label>
              <span className={`text-sm font-bold ${extractionAdj > 0 ? "text-over" : extractionAdj < 0 ? "text-safe" : "text-muted"}`}>
                {extractionAdj > 0 ? "+" : ""}{extractionAdj}%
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
              <span className={`text-sm font-bold ${rechargeAdj > 0 ? "text-safe" : rechargeAdj < 0 ? "text-over" : "text-muted"}`}>
                {rechargeAdj > 0 ? "+" : ""}{rechargeAdj}%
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

        {/* Visualizer (Gauge + Badge) */}
        <SectionCard title="Simulated Status" className="lg:col-span-2 relative overflow-hidden flex flex-col items-center justify-center">
          
          {/* Animated Gauge */}
          <div className="relative w-64 h-32 flex justify-center items-end mt-4">
            <svg className="w-full h-full" viewBox="0 0 200 100">
              {/* Background Arc */}
              <path
                d="M 20 90 A 80 80 0 0 1 180 90"
                fill="none"
                stroke="#E2ECEC"
                strokeWidth="16"
                strokeLinecap="round"
              />
              {/* Animated Value Arc */}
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
              <p className="text-xs font-medium text-muted mt-1 uppercase tracking-wider">Stage of Extraction</p>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-center gap-4 bg-subtle/50 px-6 py-3 rounded-xl border border-border">
            <div className="text-center">
              <p className="text-xs text-muted mb-1">Baseline</p>
              <span className="text-sm font-medium text-ink">{baseCategory}</span>
            </div>
            <div className="text-muted font-bold">→</div>
            <div className="text-center">
              <p className="text-xs text-muted mb-1">Simulated</p>
              <span className="text-sm font-bold" style={{ color: gaugeColor }}>{simCategory}</span>
            </div>
          </div>
        </SectionCard>
      </div>

      {/* Water Balance Bars */}
      <SectionCard title="Water Balance (BCM)" className="mt-6">
        <div className="space-y-6">
          {/* Recharge */}
          <div>
            <div className="flex justify-between text-sm mb-2">
              <span className="font-medium text-ink">Recharge</span>
              <span className="text-muted">
                {base.recharge} → <strong className="text-ink transition-all">{scenario.recharge}</strong>
              </span>
            </div>
            <div className="h-3 w-full bg-border rounded-full overflow-hidden">
              <div 
                className="h-full bg-cyan transition-all duration-500 ease-out" 
                style={{ width: `${(scenario.recharge / 4) * 100}%` }} // Max scale approx 4 BCM
              />
            </div>
          </div>

          {/* Natural Discharge */}
          <div>
            <div className="flex justify-between text-sm mb-2">
              <span className="font-medium text-ink">Natural Discharges</span>
              <span className="text-muted">
                {base.recharge - (base.extraction / (base.stage / 100))} → <strong className="text-ink">{scenario.naturalDischarge}</strong>
              </span>
            </div>
            <div className="h-3 w-full bg-border rounded-full overflow-hidden">
              <div 
                className="h-full bg-saline transition-all duration-500 ease-out" 
                style={{ width: `${(scenario.naturalDischarge / 4) * 100}%` }}
              />
            </div>
          </div>

          {/* Extractable Resource */}
          <div>
            <div className="flex justify-between text-sm mb-2">
              <span className="font-medium text-ink">Extractable Resource</span>
              <span className="text-muted">
                {Math.round((base.recharge - (base.extraction / (base.stage / 100))) * 100) / 100} → <strong className="text-ink">{scenario.extractable}</strong>
              </span>
            </div>
            <div className="h-3 w-full bg-border rounded-full overflow-hidden">
              <div 
                className="h-full bg-safe transition-all duration-500 ease-out" 
                style={{ width: `${(scenario.extractable / 4) * 100}%` }}
              />
            </div>
          </div>

          {/* Extraction */}
          <div>
            <div className="flex justify-between text-sm mb-2">
              <span className="font-medium text-ink">Total Extraction</span>
              <span className="text-muted">
                {base.extraction} → <strong className="text-ink">{scenario.extraction}</strong>
              </span>
            </div>
            <div className="h-3 w-full bg-border rounded-full overflow-hidden">
              <div 
                className="h-full transition-all duration-500 ease-out" 
                style={{ 
                  width: `${(scenario.extraction / 4) * 100}%`,
                  backgroundColor: scenario.extraction > scenario.extractable ? "#DC2626" : "#007F86"
                }}
              />
            </div>
          </div>
        </div>

        <div className="mt-6 p-4 rounded-xl bg-subtle">
          <p className="text-xs text-muted">
            <strong className="text-ink">Formulas used:</strong> Extractable = Recharge − Natural Discharges. Stage of Extraction = (Extraction ÷ Extractable Resource) × 100.
          </p>
          <SourceReference text={`Baseline: CGWB / INGRES — ${assessmentYear} (mock).`} />
        </div>
      </SectionCard>
    </>
  );
}