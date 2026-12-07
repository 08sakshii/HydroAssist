import PageHeader from "../components/PageHeader";
import SectionCard from "../components/SectionCard";
import EmptyState from "../components/EmptyState";

export default function Trends() {
  return (
    <>
      <PageHeader
        title="Trends"
        subtitle="Changes in groundwater indicators across assessment years."
      />

      <SectionCard title="Assessment Year" className="mb-6">
        <select className="input-base w-auto" disabled>
          <option>Historical data pending</option>
        </select>
        <p className="text-xs text-muted mt-2">
          Year selection will activate once multi-year assessment data is
          integrated.
        </p>
      </SectionCard>

      <EmptyState
        title="Historical data pending integration"
        description="Multi-year CGWB assessment records have not yet been loaded into this prototype. Trend charts will appear here once verified historical data is available. No placeholder values are shown by design."
      />
    </>
  );
}