import { useState, useEffect, useMemo } from "react";
import { HelpCircle } from "lucide-react";
import PageHeader from "../components/PageHeader";
import SectionCard from "../components/SectionCard";
import Disclaimer from "../components/Disclaimer";
import SourceReference from "../components/SourceReference";
import GlossaryTerm from "../components/GlossaryTerm";
import ExplainModal from "../components/ExplainModal";
import ApiError from "../components/ApiError";
import { getDistricts } from "../services/api";
import { YEARS, LATEST_YEAR, getYearLabel } from "../config/years";

const getCategory = (stage) =>
  stage <= 70
    ? "Safe"
    : stage <= 90
      ? "Semi-Critical"
      : stage <= 100
        ? "Critical"
        : "Over-Exploited";
const getCategoryColor = (stage) =>
  stage <= 70
    ? "#10B981"
    : stage <= 90
      ? "#F59E0B"
      : stage <= 100
        ? "#EA580C"
        : "#DC2626";

export default function ScenarioSimulator() {
  const [selectedYear, setSelectedYear] = useState(LATEST_YEAR);
  const [districts, setDistricts] = useState([]);
  const [districtName, setDistrictName] = useState("");
  const [extractionAdj, setExtractionAdj] = useState(0);
  const [rechargeAdj, setRechargeAdj] = useState(0);
  const [explainTerm, setExplainTerm] = useState(null);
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
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || "Failed to reach the API");
        setLoading(false);
      });
  }, [selectedYear]);

  const base = districts.find((d) => d.name === districtName);

  const scenario = useMemo(() => {
    if (!base) return {};
    const natural = base.recharge_bcm - base.extractable_bcm;
    const extraction = base.extraction_bcm * (1 + extractionAdj / 100);
    const recharge = base.recharge_bcm * (1 + rechargeAdj / 100);
    const extractable = Math.max(recharge - natural, 0.01);
    const stage = (extraction / extractable) * 100;
    return {
      extraction: +extraction.toFixed(2),
      recharge: +recharge.toFixed(2),
      naturalDischarge: +natural.toFixed(2),
      extractable: +extractable.toFixed(2),
      stage: +stage.toFixed(1),
    };
  }, [base, extractionAdj, rechargeAdj]);

  if (error) return <ApiError error={error} />;
  if (loading)
    return <div className="p-8 text-center text-muted">Loading…</div>;
  if (!base)
    return (
      <div className="p-8 text-center text-muted">
        District data not available for this year.
      </div>
    );

  const radius = 80;
  const circumference = Math.PI * radius;
  const clamped = Math.min(scenario.stage, 150);
  const offset = circumference - (clamped / 150) * circumference;
  const gaugeColor = getCategoryColor(scenario.stage);
  const maxBar =
    Math.max(scenario.recharge, scenario.extraction, scenario.extractable) *
    1.2;

  return (
    <>
      <PageHeader
        title="Scenario Simulator"
        subtitle={`Hypothetical projections (${getYearLabel(selectedYear)}).`}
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
        Hypothetical projections for illustration only. Not an official
        groundwater assessment.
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
            <div className="flex justify-between mb-2">
              <label className="label-sm mb-0">Extraction Change</label>
              <span className="text-sm font-bold">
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
              onChange={(e) => setExtractionAdj(+e.target.value)}
              className="w-full accent-teal"
            />
          </div>

          <div>
            <div className="flex justify-between mb-2">
              <label className="label-sm mb-0">Recharge Change</label>
              <span className="text-sm font-bold">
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
              onChange={(e) => setRechargeAdj(+e.target.value)}
              className="w-full accent-teal"
            />
          </div>
        </SectionCard>

        <SectionCard
          title="Simulated Status"
          className="lg:col-span-2 relative flex flex-col items-center justify-center">
          <button
            onClick={() => setExplainTerm("Stage of Extraction")}
            className="absolute top-4 right-4 text-xs text-teal flex items-center gap-1 hover:underline bg-white/80 px-2 py-1 rounded">
            <HelpCircle className="w-3.5 h-3.5" /> Explain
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
                strokeDashoffset={offset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute text-center mb-2">
              <span className="text-4xl font-bold">{scenario.stage}%</span>
              <p className="text-xs text-muted uppercase">
                Stage of Extraction
              </p>
            </div>
          </div>
          <div className="mt-6 flex items-center gap-4 bg-subtle/50 px-6 py-3 rounded-xl border">
            <div>
              <p className="text-xs text-muted">Baseline</p>
              <span className="text-sm font-medium">{base.category}</span>
            </div>
            <div className="text-muted font-bold">→</div>
            <div>
              <p className="text-xs text-muted">Simulated</p>
              <span className="text-sm font-bold" style={{ color: gaugeColor }}>
                {getCategory(scenario.stage)}
              </span>
            </div>
          </div>
        </SectionCard>
      </div>

      <SectionCard title="Water Balance (BCM)" className="mt-6">
        <div className="space-y-6">
          {[
            {
              label: "Recharge",
              baseVal: base.recharge_bcm,
              simVal: scenario.recharge,
              color: "bg-cyan",
              term: "Recharge",
            },
            {
              label: "Natural Discharges",
              baseVal: scenario.naturalDischarge,
              simVal: scenario.naturalDischarge,
              color: "bg-saline",
              term: "Natural Discharges",
            },
            {
              label: "Extractable Resource",
              baseVal: base.extractable_bcm,
              simVal: scenario.extractable,
              color: "bg-safe",
              term: "Extractable Resource",
            },
            {
              label: "Total Extraction",
              baseVal: base.extraction_bcm,
              simVal: scenario.extraction,
              color:
                scenario.extraction > scenario.extractable
                  ? "bg-over"
                  : "bg-teal",
              term: "Total Extraction",
            },
          ].map((row) => (
            <div key={row.label}>
              <div className="flex justify-between text-sm mb-2">
                <span className="font-medium">
                  <GlossaryTerm term={row.term}>{row.label}</GlossaryTerm>
                </span>
                <span className="text-muted">
                  {row.baseVal} → <strong>{row.simVal}</strong>
                </span>
              </div>
              <div className="h-3 w-full bg-border rounded-full overflow-hidden">
                <div
                  className={`h-full ${row.color} transition-all duration-500`}
                  style={{ width: `${(row.simVal / maxBar) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
        <SourceReference
          text={`Baseline: CGWB / INGRES — ${getYearLabel(selectedYear)}.`}
        />
      </SectionCard>

      {explainTerm && (
        <ExplainModal term={explainTerm} onClose={() => setExplainTerm(null)} />
      )}
    </>
  );
}
