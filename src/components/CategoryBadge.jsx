import { categoryColor } from "../data/mockData";

const toneClasses = {
  safe: "bg-safe/10 text-safe border-safe/20",
  semcritical: "bg-semcritical/10 text-semcritical border-semcritical/20",
  critical: "bg-critical/10 text-critical border-critical/20",
  over: "bg-over/10 text-over border-over/20",
  saline: "bg-saline/10 text-saline border-saline/20",
};

export default function CategoryBadge({ category }) {
  const tone = categoryColor[category] || "saline";
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-semibold ${toneClasses[tone]}`}
    >
      {category}
    </span>
  );
}