import { useState } from "react";
import {
  ComposableMap,
  Geographies,
  Geography,
  ZoomableGroup,
  Marker,
} from "react-simple-maps";
import { geoCentroid, geoArea } from "d3-geo";
import geoData from "../data/maharashtra-districts.json";

const MAP_CENTER = [75.8, 19.6];

const categoryColors = {
  Safe: "#86CFAE",
  "Semi-Critical": "#F4D28A",
  Critical: "#F4A582",
  "Over-Exploited": "#E58B91",
  Saline: "#AEBBCB",
};

const NO_DATA_COLOR = "#E8EDF2";
const norm = (s) =>
  String(s || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z]/g, "");

// Map GeoJSON names to modern data names for internal matching
const geoAliases = {
  aurangabad: "chhatrapatisambhajinagar",
  osmanabad: "dharashiv",
  ahmednagar: "ahilyanagar",
  ahmadnagar: "ahilyanagar",
};

// Map GeoJSON names to short, clean display labels for the map
const displayAliases = {
  aurangabad: "Chh. Sambhajinagar",
  osmanabad: "Dharashiv",
  ahmednagar: "Ahilyanagar",
  ahmadnagar: "Ahilyanagar",
  mumbaisub: "Mumbai Sub",
};

const getGeoName = (geo) => geo.properties?.district || "Unknown";
const getDisplayName = (geoName) => displayAliases[norm(geoName)] || geoName;

export default function MapVisualizer({
  data,
  selectedDistrictId,
  onSelectDistrict,
  onHoverDistrict,
}) {
  const [hovered, setHovered] = useState(null);
  const [position, setPosition] = useState({
    coordinates: MAP_CENTER,
    zoom: 1,
  });

  // Build a lookup from the passed-in data
  const lookup = new Map(data?.map((d) => [norm(d.name), d]) || []);

  const getDistrictData = (geoName) => {
    const key = norm(geoName);
    const aliasKey = geoAliases[key] || key;
    return lookup.get(aliasKey) || lookup.get(key) || null;
  };

  const handleZoomIn = () =>
    setPosition((p) => ({ ...p, zoom: Math.min(p.zoom * 1.5, 8) }));
  const handleZoomOut = () =>
    setPosition((p) => ({ ...p, zoom: Math.max(p.zoom / 1.5, 1) }));
  const handleReset = () => setPosition({ coordinates: MAP_CENTER, zoom: 1 });

  return (
    <div className="relative w-full h-[450px] bg-[#F8FAFC] rounded-xl overflow-hidden border border-border">
      <ComposableMap
        projection="geoMercator"
        projectionConfig={{ scale: 3200, center: MAP_CENTER }}
        width={800}
        height={500}
        style={{ width: "100%", height: "100%", display: "block" }}>
        <ZoomableGroup zoom={position.zoom} center={position.coordinates}>
          <Geographies geography={geoData}>
            {({ geographies }) =>
              geographies.map((geo) => {
                const rawName = getGeoName(geo);
                const district = getDistrictData(rawName);
                // Ensure fill is NEVER undefined
                const fillColor =
                  district && categoryColors[district.category]
                    ? categoryColors[district.category]
                    : NO_DATA_COLOR;
                const isSelected =
                  district && district.name === selectedDistrictId;

                return (
                  <Geography
                    key={geo.rsmKey}
                    geography={geo}
                    fill={fillColor}
                    stroke={isSelected ? "#007F86" : "#475569"}
                    strokeWidth={isSelected ? 1.6 : 0.8}
                    onMouseEnter={() => {
                      setHovered(rawName);
                      if (onHoverDistrict) onHoverDistrict(district);
                    }}
                    onMouseLeave={() => {
                      setHovered(null);
                      if (onHoverDistrict) onHoverDistrict(null);
                    }}
                    onClick={() => district && onSelectDistrict(district.name)}
                    style={{
                      default: { outline: "none" },
                      hover: {
                        fill: fillColor,
                        stroke: "#007F86",
                        strokeWidth: 1.5,
                        cursor: district ? "pointer" : "default",
                      },
                      pressed: { fill: fillColor, outline: "none" },
                    }}
                  />
                );
              })
            }
          </Geographies>

          {/* Map Labels */}
          {geoData.features.map((feature, i) => {
            const rawName = getGeoName(feature);
            const labelName = getDisplayName(rawName);
            const [lng, lat] = geoCentroid(feature);
            const fontSize = Math.max(
              3,
              Math.min(8, Math.sqrt(geoArea(feature)) * 500),
            );

            return (
              <Marker key={i} coordinates={[lng, lat]}>
                <text
                  textAnchor="middle"
                  style={{
                    fontSize,
                    fontWeight: 600,
                    fill: "#1E293B",
                    pointerEvents: "none",
                  }}>
                  {labelName}
                </text>
              </Marker>
            );
          })}
        </ZoomableGroup>
      </ComposableMap>

      {/* Zoom Controls */}
      <div className="absolute top-4 right-4 z-10 flex flex-col gap-1">
        <button
          onClick={handleZoomIn}
          className="w-8 h-8 bg-white border border-border rounded-lg shadow-sm text-ink text-lg font-semibold hover:bg-subtle flex items-center justify-center">
          +
        </button>
        <button
          onClick={handleZoomOut}
          className="w-8 h-8 bg-white border border-border rounded-lg shadow-sm text-ink text-lg font-semibold hover:bg-subtle flex items-center justify-center">
          −
        </button>
        <button
          onClick={handleReset}
          className="w-8 h-8 bg-white border border-border rounded-lg shadow-sm text-ink text-xs font-semibold hover:bg-subtle flex items-center justify-center">
          ⟲
        </button>
      </div>

      {/* Tooltip */}
      {hovered && (
        <div className="absolute top-4 left-4 bg-white/95 backdrop-blur-sm border border-border p-3 rounded-lg shadow-lg pointer-events-none z-10 text-sm">
          <p className="font-semibold text-ink">{getDisplayName(hovered)}</p>
          {(() => {
            const d = getDistrictData(hovered);
            if (!d)
              return (
                <p className="text-muted text-xs mt-1">No data available</p>
              );
            return (
              <>
                <p className="text-muted text-xs mt-1">
                  Category: {d.category}
                </p>
                <p className="text-muted text-xs">Stage: {d.stage}%</p>
              </>
            );
          })()}
        </div>
      )}

      {/* Legend (Restored) */}
      <div className="absolute bottom-4 left-4 right-4 flex flex-wrap gap-x-4 gap-y-2 bg-white/95 backdrop-blur-sm p-3 rounded-lg border border-border shadow-sm">
        {Object.entries(categoryColors).map(([name, color]) => (
          <div
            key={name}
            className="flex items-center gap-1.5 text-xs text-muted">
            <span
              className="w-3 h-3 rounded-sm"
              style={{ backgroundColor: color }}
            />
            <span>{name}</span>
          </div>
        ))}
        <div className="flex items-center gap-1.5 text-xs text-muted">
          <span
            className="w-3 h-3 rounded-sm"
            style={{ backgroundColor: NO_DATA_COLOR }}
          />
          <span>No Data</span>
        </div>
      </div>
    </div>
  );
}
