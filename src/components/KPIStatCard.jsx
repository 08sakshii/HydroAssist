const toneMap = {
  safe: "text-safe",
  semcritical: "text-semcritical",
  critical: "text-critical",
  over: "text-over",
};

const borderMap = {
  safe: "border-t-safe",
  semcritical: "border-t-semcritical",
  critical: "border-t-critical",
  over: "border-t-over",
};

export default function KPIStatCard({ label, value, note, tone }) {
  return (
    <div className={`card p-5 border-t-4 ${tone ? borderMap[tone] : 'border-t-teal'}`}>
      <p className="text-xs font-semibold text-muted uppercase tracking-wider">{label}</p>
      <p className={`text-4xl font-bold mt-2 ${toneMap[tone] || "text-ink"}`}>{value}</p>
      {note && <p className="text-xs text-muted mt-2 font-medium">{note}</p>}
    </div>
  );
}