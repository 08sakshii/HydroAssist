import { useEffect } from "react";
import { X } from "lucide-react";
import GlossaryTerm from "./GlossaryTerm";

export default function ExplainModal({ term, onClose }) {
  // Handle Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const getSimpleExplanation = (t) => {
    switch (t) {
      case "Stage of Extraction":
        return "Think of it like a bank account. Your 'Extractable Resource' is the balance. Your 'Extraction' is how much you withdraw. The 'Stage' is the percentage of the balance you took out. If you take more than 100%, you've overdrawn the account (Over-Exploited).";
      case "Water Balance":
        return "This shows where the water comes from (Recharge) and where it goes (Discharge). The remaining water is what we can safely pump out (Extractable).";
      default:
        return "This term represents a specific measurement in the groundwater assessment. Please refer to the glossary tooltip for the technical definition.";
    }
  };

  return (
    <div className="fixed inset-0 bg-ink/60 backdrop-blur-sm z-[10000] flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden border border-border">
        <div className="flex items-center justify-between p-4 border-b border-border bg-subtle/50">
          <h3 className="text-base font-semibold text-ink flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-aqua"></span>
            Explain: {term}
          </h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-border/50 transition-colors">
            <X className="w-5 h-5 text-muted" />
          </button>
        </div>
        <div className="p-6">
          <p className="text-sm text-ink leading-relaxed">
            {getSimpleExplanation(term)}
          </p>
          <div className="mt-6 flex justify-end">
            <button onClick={onClose} className="btn-primary">
              Got it
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}