import { useState } from "react";
import PageHeader from "../components/PageHeader";
import SectionCard from "../components/SectionCard";
import CategoryBadge from "../components/CategoryBadge";
import SourceReference from "../components/SourceReference";
import { assessmentYear } from "../data/mockData";
import { getDistricts } from "../services/api";
import { exportToCSV } from "../utils/exportUtils"; // <-- Import utility

export default function CompareDistricts() {
  const districts = getDistricts();

  const [idA, setIdA] = useState(districts[0]?.id || "");
  const [idB, setIdB] = useState(districts[1]?.id || "");

  const a = districts.find((d) => d.id === idA);
  const b = districts.find((d) => d.id === idB);

  if (!a || !b) return <div>Loading...</div>;

  const metrics = [
    {
      label: "Category",
      render: (d) => <CategoryBadge category={d.category} />,
    },
    { label: "Stage of Extraction", render: (d) => `${d.stage}%` },
    {
      label: "Extractable Resource",
      render: (d) => `${d.extractable_bcm} BCM`,
    },
    { label: "Total Extraction", render: (d) => `${d.extraction_bcm} BCM` },
    { label: "Assessment Units", render: (d) => d.units },
  ];

  const difference = Math.round((a.stage - b.stage) * 10) / 10;

  const handleExport = () => {
    const exportData = [
      { Metric: "District", [a.name]: a.name, [b.name]: b.name },
      { Metric: "Category", [a.name]: a.category, [b.name]: b.category },
      {
        Metric: "Stage of Extraction",
        [a.name]: `${a.stage}%`,
        [b.name]: `${b.stage}%`,
      },
      {
        Metric: "Extractable Resource",
        [a.name]: `${a.extractable_bcm} BCM`,
        [b.name]: `${b.extractable_bcm} BCM`,
      },
      {
        Metric: "Total Extraction",
        [a.name]: `${a.extraction_bcm} BCM`,
        [b.name]: `${b.extraction_bcm} BCM`,
      },
      { Metric: "Assessment Units", [a.name]: a.units, [b.name]: b.units },
    ];
    exportToCSV(exportData, `comparison_${a.name}_vs_${b.name}`);
  };

  return (
    <>
      <PageHeader
        title="Compare Districts"
        subtitle="Side-by-side groundwater assessment comparison."
      />

      <SectionCard title="Select Districts" className="mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label-sm">District A</label>
            <select
              value={idA}
              onChange={(e) => setIdA(e.target.value)}
              className="input-base">
              {districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-sm">District B</label>
            <select
              value={idB}
              onChange={(e) => setIdB(e.target.value)}
              className="input-base">
              {districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Comparison" className="mb-6">
        <div className="overflow-x-auto -mx-6 px-6">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-muted border-b border-border">
                <th className="py-2 pr-4 text-left font-medium">Metric</th>
                <th className="py-2 px-4 text-left font-medium">{a.name}</th>
                <th className="py-2 pl-4 text-left font-medium">{b.name}</th>
              </tr>
            </thead>
            <tbody>
              {metrics.map((m) => (
                <tr key={m.label} className="border-b border-border/60">
                  <td className="py-3 pr-4 text-muted">{m.label}</td>
                  <td className="py-3 px-4 font-medium text-ink">
                    {m.render(a)}
                  </td>
                  <td className="py-3 pl-4 font-medium text-ink">
                    {m.render(b)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <SourceReference
          text={`CGWB / INGRES — ${assessmentYear} (mock values)`}
        />
      </SectionCard>

      <SectionCard title="Key Differences" className="mb-6">
        <p className="text-sm text-ink">
          {a.name} reports a stage of extraction of{" "}
          <span className="font-semibold">{a.stage}%</span> compared with{" "}
          <span className="font-semibold">{b.stage}%</span> for {b.name} — a
          difference of{" "}
          <span className="font-semibold">
            {difference > 0 ? "+" : ""}
            {difference} percentage points
          </span>
          . The higher value indicates greater pressure on extractable
          groundwater in that district.
        </p>
      </SectionCard>

      <div className="flex flex-wrap gap-2">
        <button onClick={handleExport} className="btn-secondary">
          Export CSV
        </button>
        <button
          className="btn-secondary"
          onClick={() =>
            alert("PDF export is not implemented in this prototype.")
          }>
          Export PDF
        </button>
      </div>
    </>
  );
}
