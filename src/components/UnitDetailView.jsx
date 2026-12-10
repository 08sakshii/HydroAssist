import { useState } from "react";
import { X, MapPin, Droplets, TrendingUp, HelpCircle } from "lucide-react";
import CategoryBadge from "./CategoryBadge";
import SourceReference from "./SourceReference";
import GlossaryTerm from "./GlossaryTerm";
import ExplainModal from "./ExplainModal";

export default function UnitDetailView({ unit, onClose }) {
  const [explainTerm, setExplainTerm] = useState(null);

  if (!unit) return null;

  const toBCM = (ham) => (ham / 100000).toFixed(2);

  return (
    <>
      <div className="fixed inset-0 bg-ink/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl w-full max-w-lg shadow-xl overflow-hidden animate-in fade-in zoom-in duration-200">
          <div className="flex items-center justify-between p-6 border-b border-border bg-subtle/30">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-aqua/10 flex items-center justify-center">
                <MapPin className="w-5 h-5 text-teal" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-ink flex items-center gap-2">
                  {unit.name}
                  <button
                    onClick={() => setExplainTerm("Stage of Extraction")}
                    className="text-xs font-medium text-teal flex items-center gap-1 hover:underline px-2 py-1 rounded bg-teal/5 border border-teal/10">
                    <HelpCircle className="w-3.5 h-3.5" /> Explain
                  </button>
                </h2>
                <p className="text-sm text-muted">{unit.district} District</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-border/50 transition-colors">
              <X className="w-5 h-5 text-muted" />
            </button>
          </div>

          <div className="p-6">
            <div className="flex justify-between items-center mb-6">
              <CategoryBadge category={unit.category} />
              <span className="text-sm text-muted font-medium bg-subtle px-3 py-1 rounded-md border border-border/50">
                Assessment Year: {unit.year}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="p-4 rounded-xl border border-border bg-white shadow-sm">
                <p className="text-xs text-muted uppercase tracking-wider mb-1">
                  <GlossaryTerm term="Stage of Extraction">
                    Stage of Extraction
                  </GlossaryTerm>
                </p>
                <p className="text-2xl font-bold text-ink">{unit.stage_pct}%</p>
              </div>
              <div className="p-4 rounded-xl border border-border bg-white shadow-sm">
                <p className="text-xs text-muted uppercase tracking-wider mb-1">
                  Rainfall
                </p>
                <p className="text-2xl font-bold text-ink">
                  {unit.rainfall_mm}{" "}
                  <span className="text-sm font-medium text-muted">mm</span>
                </p>
              </div>
            </div>

            <h3 className="text-sm font-semibold text-ink mb-3 flex items-center gap-2">
              <Droplets className="w-4 h-4 text-cyan" /> Water Balance
            </h3>

            <div className="space-y-3 mb-6">
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted">
                  <GlossaryTerm term="Recharge">Recharge</GlossaryTerm>
                </span>
                <span className="font-medium">
                  {toBCM(unit.recharge_ham)} BCM
                </span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted">
                  <GlossaryTerm term="Natural Discharges">
                    Natural Discharges
                  </GlossaryTerm>
                </span>
                <span className="font-medium">
                  {toBCM(unit.natural_discharges_ham)} BCM
                </span>
              </div>
              <div className="flex justify-between items-center text-sm border-t border-border pt-2">
                <span className="text-muted font-medium">
                  <GlossaryTerm term="Extractable Resource">
                    Extractable Resource
                  </GlossaryTerm>
                </span>
                <span className="font-bold text-safe">
                  {toBCM(unit.extractable_ham)} BCM
                </span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted">
                  <GlossaryTerm term="Total Extraction">
                    Total Extraction
                  </GlossaryTerm>
                </span>
                <span className="font-bold text-ink">
                  {toBCM(unit.extraction_ham)} BCM
                </span>
              </div>
            </div>

            <div className="p-4 bg-semcritical/10 border border-semcritical/20 rounded-xl flex gap-3 text-sm text-ink">
              <TrendingUp className="w-5 h-5 text-semcritical flex-shrink-0" />
              <p>
                This is a <strong>mock data record</strong> generated for the
                prototype. In the real system, this data would be fetched
                directly from the CGWB INGRES database.
              </p>
            </div>

            <SourceReference text="CGWB / INGRES — 2025-26 (mock data)" />
          </div>
        </div>
      </div>

      {/* Render Explain Modal at root level so it sits ABOVE the UnitDetailView */}
      {explainTerm && (
        <ExplainModal term={explainTerm} onClose={() => setExplainTerm(null)} />
      )}
    </>
  );
}
