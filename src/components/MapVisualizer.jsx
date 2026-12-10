import { useState, useMemo } from "react";
import {
  ComposableMap,
  Geographies,
  Geography,
  ZoomableGroup,
  Marker,
} from "react-simple-maps";
import { geoCentroid, geoArea } from "d3-geo";
import { getDistricts } from "../services/api";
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

// GeoJSON uses 2011 names; map them to the names used in your data.
const geoAliases = {
  aurangabad: "chhatrapatisambhajinagar",
  osmanabad: "dharashiv",
  ahmednagar: "ahilyanagar",
  // The map has one "Mumbai" polygon; the data has Mumbai City and Mumbai Suburban.
  // Showing Mumbai Suburban for the prototype. Merge the two if you need exact values.
  mumbai: "mumbaisuburban",
};

const getGeoName = (geo) => {
  const p = geo.properties || {};
  return p.district || p.NAME_2 || p.name || "Unknown";
};

export default function MapVisualizer({
  selectedDistrictId,
  onSelectDistrict,
  onHoverDistrict,
}) {
  const [hovered, setHovered] = useState(null);
  const [position, setPosition] = useState({
    coordinates: MAP_CENTER,
    zoom: 1,
  });

  const districts = useMemo(() => {
    const d = getDistricts();
    return Array.isArray(d) ? d : [];
  }, []);

  const lookup = useMemo(
    () => new Map(districts.map((d) => [norm(d.name), d])),
    [districts],
  );

  const getDistrictData = (geoName) => {
    const key = norm(geoName);
    return lookup.get(geoAliases[key] || key) || lookup.get(key) || null;
  };

  const handleZoomIn = () =>
    setPosition((p) => ({ ...p, zoom: Math.min(p.zoom * 1.5, 8) }));
  const handleZoomOut = () =>
    setPosition((p) => ({ ...p, zoom: Math.max(p.zoom / 1.5, 1) }));
  const handleReset = () => setPosition({ coordinates: MAP_CENTER, zoom: 1 });

  const hoveredData = hovered ? getDistrictData(hovered) : null;

  return (
    <div className="relative w-full h-[450px] bg-[#F8FAFC] rounded-xl overflow-hidden border border-border">
      <ComposableMap
        projection="geoMercator"
        projectionConfig={{ scale: 3200, center: MAP_CENTER }}
        width={800}
        height={500}
        style={{ width: "100%", height: "100%", display: "block" }}>
        <ZoomableGroup
          zoom={position.zoom}
          center={position.coordinates}
          minZoom={1}
          maxZoom={8}
          onMoveEnd={(pos) => setPosition(pos)}>
          <Geographies geography={geoData}>
            {({ geographies }) =>
              geographies.map((geo) => {
                const name = getGeoName(geo);
                const data = getDistrictData(name);
                const fillColor =
                  (data && categoryColors[data.category]) || NO_DATA_COLOR;
                const isSelected = data && data.id === selectedDistrictId;
                const stroke = isSelected ? "#007F86" : "#475569";
                const strokeWidth = isSelected ? 1.6 : 0.8;

                return (
                  <Geography
                    key={geo.rsmKey}
                    geography={geo}
                    fill={fillColor}
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                    onMouseEnter={() => {
                      setHovered(name);
                      if (onHoverDistrict) onHoverDistrict(data);
                    }}
                    onMouseLeave={() => {
                      setHovered(null);
                      if (onHoverDistrict) onHoverDistrict(null);
                    }}
                    onClick={() => {
                      if (data && onSelectDistrict) onSelectDistrict(data.id);
                    }}
                    style={{
                      default: {
                        fill: fillColor,
                        stroke,
                        strokeWidth,
                        outline: "none",
                      },
                      hover: {
                        fill: fillColor,
                        stroke: "#007F86",
                        strokeWidth: 1.5,
                        outline: "none",
                        cursor: data ? "pointer" : "default",
                      },
                      pressed: {
                        fill: fillColor,
                        stroke: "#007F86",
                        strokeWidth: 2,
                        outline: "none",
                      },
                    }}
                  />
                );
              })
            }
          </Geographies>

          {/* District names */}
          {geoData.features.map((feature, i) => {
            const name = getGeoName(feature);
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
                  {name}
                </text>
              </Marker>
            );
          })}
        </ZoomableGroup>
      </ComposableMap>

      {/* Zoom controls */}
      <div className="absolute top-4 right-4 z-10 flex flex-col gap-1">
        <button
          onClick={handleZoomIn}
          className="w-8 h-8 bg-white border border-border rounded-lg shadow-sm text-ink text-lg font-semibold hover:bg-subtle">
          +
        </button>
        <button
          onClick={handleZoomOut}
          className="w-8 h-8 bg-white border border-border rounded-lg shadow-sm text-ink text-lg font-semibold hover:bg-subtle">
          −
        </button>
        <button
          onClick={handleReset}
          className="w-8 h-8 bg-white border border-border rounded-lg shadow-sm text-ink text-xs font-semibold hover:bg-subtle">
          ⟲
        </button>
      </div>

      {/* Tooltip */}
      {hovered && (
        <div className="absolute top-4 left-4 bg-white/95 backdrop-blur-sm border border-border p-3 rounded-lg shadow-lg pointer-events-none z-10 text-sm">
          <p className="font-semibold text-ink">{hovered}</p>
          {!hoveredData ? (
            <p className="text-muted text-xs mt-1">No data available</p>
          ) : (
            <>
              <p className="text-muted text-xs mt-1">
                Category: {hoveredData.category}
              </p>
              <p className="text-muted text-xs">Units: {hoveredData.units}</p>
              <p className="text-muted text-xs">Stage: {hoveredData.stage}%</p>
            </>
          )}
        </div>
      )}

      {/* Legend */}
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
