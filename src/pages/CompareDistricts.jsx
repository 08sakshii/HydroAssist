import { useState } from "react";
import { ChevronDown, ChevronUp, AlertTriangle } from "lucide-react";
import PageHeader from "../components/PageHeader";
import SectionCard from "../components/SectionCard";
import CategoryBadge from "../components/CategoryBadge";
import SourceReference from "../components/SourceReference";
import GlossaryTerm from "../components/GlossaryTerm";
import { assessmentYear } from "../data/mockData";
import { getDistricts } from "../services/api";
import { exportToCSV } from "../utils/exportUtils";

export default function CompareDistricts() {
  const districts = getDistricts();
  
  // We will compare 3 districts as recommended
  const [selectedIds, setSelectedIds] = useState([
    districts[0]?.id || "", 
    districts[1]?.id || "", 
    districts[2]?.id || ""
  ]);
  
  const [showTable, setShowTable] = useState(false);

  const selectedDistricts = selectedIds.map(id => districts.find(d => d.id === id)).filter(Boolean);

  const handleDistrictChange = (index, newId) => {
    const newIds = [...selectedIds];
    newIds[index] = newId;
    setSelectedIds(newIds);
  };

  const handleExport = () => {
    const exportData = selectedDistricts.map(d => ({
      District: d.name,
      Category: d.category,
      Stage: `${d.stage}%`,
      Extractable: `${d.extractable_bcm} BCM`,
      Extraction: `${d.extraction_bcm} BCM`,
      Units: d.units
    }));
    exportToCSV(exportData, `comparison_export`);
  };

  // Helper to generate the plain english sentence
  const getPlainEnglish = (d) => {
    if (d.stage > 100) {
      return `${d.name} is extracting more water than can be safely replenished. It uses about ${d.stage}% of its safe limit.`;
    } else if (d.stage > 90) {
      return `${d.name} is very close to running out of its safe yearly water. It uses about ${d.stage}% of its safe limit.`;
    } else if (d.stage > 70) {
      return `${d.name} is under moderate stress. It uses about ${d.stage}% of its safe limit.`;
    } else {
      return `${d.name} has a healthy water balance. It uses about ${d.stage}% of its safe limit.`;
    }
  };

  // Helper to count non-safe talukas
  const getAttentionCount = (d) => {
    return (d.categoryCounts["Critical"] || 0) + (d.categoryCounts["Over-Exploited"] || 0) + (d.categoryCounts["Saline"] || 0);
  };

  return (
    <>
      <PageHeader
        title="Compare Districts"
        subtitle="Understand groundwater stress at a glance."
      />

      <SectionCard title="Select up to 3 Districts" className="mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[0, 1, 2].map((index) => (
            <div key={index}>
              <label className="label-sm">District {index + 1}</label>
              <select 
                value={selectedIds[index]} 
                onChange={(e) => handleDistrictChange(index, e.target.value)} 
                className="input-base"
              >
                {districts.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </SectionCard>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        {/* 1. Verdict Cards */}
        {selectedDistricts.map((d) => (
          <div key={d.id} className="card p-5 flex flex-col justify-between border-t-4 border-t-teal">
            <div>
              <div className="flex justify-between items-start mb-2">
                <h3 className="text-lg font-bold text-ink">{d.name}</h3>
                <CategoryBadge category={d.category} />
              </div>
              <div className="flex items-baseline gap-1 mb-3">
                <span className="text-4xl font-bold text-ink">{d.stage}%</span>
                <span className="text-xs text-muted uppercase tracking-wider font-semibold">
                  <GlossaryTerm term="Stage of Extraction">Stage</GlossaryTerm>
                </span>
              </div>
              <p className="text-sm text-ink leading-relaxed mb-4">
                {getPlainEnglish(d)}
              </p>
            </div>
            <div className="bg-subtle p-3 rounded-lg flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-over flex-shrink-0 mt-0.5" />
              <p className="text-xs text-ink font-medium">
                {getAttentionCount(d)} of {d.units} talukas need attention.
              </p>
            </div>
          </div>
        ))}
      </div>

      <SectionCard title="Water Tank: Share of Safe Groundwater Used" className="mb-6">
        <p className="text-sm text-muted mb-6">100% means a district uses exactly the amount of water it can safely replenish each year. Anything past 100% (red) is overdraft.</p>
        
        <div className="space-y-8">
          {selectedDistricts.map((d) => {
            // Cap the visual bar at 150% to prevent overflow issues
            const displayPct = Math.min(d.stage, 150);
            
            return (
              <div key={d.id}>
                <div className="flex justify-between items-end mb-2">
                  <span className="font-semibold text-ink">{d.name}</span>
                  <span className="text-sm font-bold text-ink">{d.stage}%</span>
                </div>
                
                {/* The Bar */}
                <div className="relative h-8 w-full bg-subtle rounded-lg overflow-hidden flex border border-border/50">
                  {/* Zones Background */}
                  <div className="absolute inset-0 flex opacity-20 pointer-events-none">
                    <div className="h-full bg-safe" style={{ width: '70%' }}></div>
                    <div className="h-full bg-semcritical" style={{ width: '20%' }}></div>
                    <div className="h-full bg-critical" style={{ width: '10%' }}></div>
                    <div className="h-full bg-over" style={{ width: '50%' }}></div> {/* Extra overflow zone */}
                  </div>
                  
                  {/* Fill */}
                  <div 
                    className={`h-full z-10 transition-all duration-1000 ${d.stage > 100 ? 'bg-over' : d.stage > 90 ? 'bg-critical' : d.stage > 70 ? 'bg-semcritical' : 'bg-safe'}`}
                    style={{ width: `${(displayPct / 150) * 100}%` }}
                  ></div>

                  {/* 100% Marker */}
                  <div className="absolute top-0 bottom-0 w-0.5 bg-ink z-20" style={{ left: '66.66%' }}></div>
                </div>
                <div className="flex justify-between text-[10px] text-muted mt-1 px-1">
                  <span>0%</span>
                  <span className="relative -left-2 font-bold text-ink">Safe Limit (100%)</span>
                  <span>150%</span>
                </div>
              </div>
            );
          })}
        </div>
      </SectionCard>

      {/* 4. Collapsible Table for Students */}
      <SectionCard className="mb-6">
        <button 
          onClick={() => setShowTable(!showTable)} 
          className="flex items-center gap-2 text-sm font-semibold text-ink hover:text-teal transition-colors w-full"
        >
          {showTable ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          See the numbers (Detailed Table)
        </button>
        
        {showTable && (
          <div className="overflow-x-auto mt-4 animate-in fade-in slide-in-from-top-2">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted border-b border-border">
                  <th className="py-2 pr-4 font-medium">District</th>
                  <th className="py-2 px-4 font-medium">Category</th>
                  <th className="py-2 px-4 font-medium text-right">Extractable (BCM)</th>
                  <th className="py-2 px-4 font-medium text-right">Extraction (BCM)</th>
                  <th className="py-2 pl-4 font-medium text-right">Talukas</th>
                </tr>
              </thead>
              <tbody>
                {selectedDistricts.map(d => (
                  <tr key={d.id} className="border-b border-border/60">
                    <td className="py-3 pr-4 font-medium text-ink">{d.name}</td>
                    <td className="py-3 px-4"><CategoryBadge category={d.category} /></td>
                    <td className="py-3 px-4 text-right">{d.extractable_bcm}</td>
                    <td className="py-3 px-4 text-right">{d.extraction_bcm}</td>
                    <td className="py-3 pl-4 text-right">{d.units}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <SourceReference text={`CGWB / INGRES — ${assessmentYear} (mock values)`} />
      </SectionCard>

      <div className="flex flex-wrap gap-2">
        <button onClick={handleExport} className="btn-secondary">
          Export CSV
        </button>
      </div>
    </>
  );
}