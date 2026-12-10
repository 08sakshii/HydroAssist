import { useState, useRef, useEffect } from "react";

const GLOSSARY = {
  "Stage of Extraction":
    "The ratio of annual groundwater extraction to the extractable resource, expressed as a percentage. Formula: (Extraction ÷ Extractable) × 100.",
  "Extractable Resource":
    "The volume of groundwater available for extraction (Recharge minus Natural Discharges).",
  Recharge:
    "The total volume of water that enters the groundwater system (e.g., from rainfall).",
  "Total Recharge":
    "The total volume of water that enters the groundwater system (e.g., from rainfall).",
  "Natural Discharges":
    "The volume of water that naturally leaves the aquifer (e.g., into rivers or evaporation).",
  "Annual Rainfall":
    "The average annual precipitation in the region. It varies significantly across Maharashtra, from over 2000mm in the Konkan to under 700mm in Marathwada.",
  "Total Extraction":
    "The total volume of groundwater pumped out for all uses (irrigation, drinking, industry).",
  "Over-Exploited":
    "An assessment unit where annual extraction exceeds 100% of the extractable resource.",
  Critical:
    "An assessment unit where extraction is between 90% and 100% of the extractable resource.",
  "Semi-Critical":
    "An assessment unit where extraction is between 70% and 90% of the extractable resource.",
  Safe: "An assessment unit where extraction is up to 70% of the extractable resource.",
  Saline:
    "Groundwater that has a high concentration of dissolved salts, making it unsuitable for most uses.",
};

export default function GlossaryTerm({ term, children }) {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const triggerRef = useRef(null);
  const tooltipRef = useRef(null);

  const definition = GLOSSARY[term];

  useEffect(() => {
    if (isOpen && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      let top = rect.bottom + 8;
      let left = rect.left;

      if (left + 280 > window.innerWidth) {
        left = window.innerWidth - 290;
      }
      if (left < 10) left = 10;

      setCoords({ top, left });
    }
  }, [isOpen]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (
        isOpen &&
        triggerRef.current &&
        !triggerRef.current.contains(e.target) &&
        tooltipRef.current &&
        !tooltipRef.current.contains(e.target)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === "Escape" && isOpen) {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
      document.addEventListener("keydown", handleKeyDown);
      window.addEventListener("scroll", () => setIsOpen(false), {
        passive: true,
      });
    }

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", () => setIsOpen(false));
    };
  }, [isOpen]);

  // If the term is not in the glossary, just render the children normally
  if (!definition) return <>{children}</>;

  return (
    <>
      <span
        ref={triggerRef}
        tabIndex={0}
        onMouseEnter={() => setIsOpen(true)}
        onMouseLeave={() => setIsOpen(false)}
        onClick={() => setIsOpen(!isOpen)}
        onFocus={() => setIsOpen(true)}
        onBlur={(e) => {
          if (
            tooltipRef.current &&
            tooltipRef.current.contains(e.relatedTarget)
          )
            return;
          setIsOpen(false);
        }}
        // Made the dashed border and hover state more obvious
        className="border-b-2 border-dashed border-teal/40 cursor-help hover:text-teal hover:border-teal transition-all focus:outline-none focus:text-teal focus:border-teal focus:ring-2 focus:ring-aqua/50 rounded-sm inline-block"
        aria-describedby={isOpen ? "glossary-tooltip" : undefined}>
        {children}
      </span>

      {isOpen && (
        <div
          ref={tooltipRef}
          id="glossary-tooltip"
          role="tooltip"
          className="fixed z-[9999] w-[280px] bg-ink text-white text-xs p-3 rounded-lg shadow-xl border border-white/10"
          style={{ top: coords.top, left: coords.left }}>
          <div className="font-semibold text-aqua mb-1">{term}</div>
          <p className="leading-relaxed text-white/90">{definition}</p>
          <div className="absolute -top-1.5 left-6 w-3 h-3 bg-ink rotate-45 border-t border-l border-white/10" />
        </div>
      )}
    </>
  );
}
