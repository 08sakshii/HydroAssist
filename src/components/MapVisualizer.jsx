import {
  ComposableMap,
  Geographies,
  Geography,
  ZoomableGroup,
  Marker,
} from "react-simple-maps";
import { useState } from "react";
import { geoCentroid, geoArea } from "d3-geo";
import { districts } from "../data/mockData";
import geoData from "../data/maharashtra-districts.json";

// 1. EXPLICIT COLOR MAP (No dependencies on mockData.js keys)
const categoryColors = {
  Safe: "#86CFAE",
  "Semi-Critical": "#F4D28A",
  Critical: "#F4A582",
  "Over-Exploited": "#E58B91",
  Saline: "#AEBBCB",
};

const noDataColor = "#E8EDF2";
const MAP_CENTER = [75.8, 18.6];

const normalizeName = (name) =>
  String(name || "")
    .trim()
    .toLowerCase()
    .replace(/[_\s-]+/g, "");

const districtAliases = {
  aurangabad: "chhatrapatisambhajinagar",
  chhatrapatisambhajinagar: "chhatrapatisambhajinagar",
};

const getDistrictKey = (name) => {
  const normalized = normalizeName(name);
  return districtAliases[normalized] || normalized;
};

const getDistrictName = (geo) => {
  const properties = geo.properties || {};
  return (
    properties.district || properties.NAME_2 || properties.name || "Unknown"
  );
};

const getDistrictData = (geoName) => {
  const geoKey = getDistrictKey(geoName);
  return districts.find((district) => getDistrictKey(district.name) === geoKey);
};

export default function MapVisualizer({
  selectedDistrictId,
  onSelectDistrict,
}) {
  const [hovered, setHovered] = useState(null);
  const [position, setPosition] = useState({
    coordinates: MAP_CENTER,
    zoom: 1,
  });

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
        <ZoomableGroup
          zoom={position.zoom}
          center={position.coordinates}
          minZoom={1}
          maxZoom={8}
          onMoveEnd={(pos) => setPosition(pos)}>
          <Geographies geography={geoData}>
            {({ geographies }) => {
              if (!geographies.length) return null;

              return geographies.map((geo) => {
                const districtName = getDistrictName(geo);
                const data = getDistrictData(districtName);

                // 2. SAFE COLOR LOOKUP
                let fillColor = noDataColor;
                if (data && categoryColors[data.category]) {
                  fillColor = categoryColors[data.category];
                }

                return (
                  <Geography
                    key={geo.rsmKey}
                    geography={geo}
                    fill={fillColor}
                    stroke="#475569"
                    strokeWidth={0.8}
                    onMouseEnter={() => setHovered(districtName)}
                    onMouseLeave={() => setHovered(null)}
                    onClick={() => {
                      if (data && onSelectDistrict) onSelectDistrict(data.id);
                    }}
                    style={{
                      default: {
                        fill: fillColor, // Will never be black now
                        stroke: "#475569",
                        strokeWidth: 0.8, // Thinner borders look cleaner
                        outline: "none",
                        transition: "all 200ms ease",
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
              });
            }}
          </Geographies>

          {/* District names */}
          {geoData.features.map((feature, i) => {
            const name = getDistrictName(feature);
            const [lng, lat] = geoCentroid(feature);

            // bigger district = bigger text
            const area = geoArea(feature);
            const fontSize = Math.max(3, Math.min(8, Math.sqrt(area) * 500));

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
          className="w-8 h-8 bg-white border border-gray-200 rounded-lg shadow-sm text-gray-700 text-lg font-semibold hover:bg-gray-50">
          +
        </button>
        <button
          onClick={handleZoomOut}
          className="w-8 h-8 bg-white border border-gray-200 rounded-lg shadow-sm text-gray-700 text-lg font-semibold hover:bg-gray-50">
          −
        </button>
        <button
          onClick={handleReset}
          className="w-8 h-8 bg-white border border-gray-200 rounded-lg shadow-sm text-gray-700 text-xs font-semibold hover:bg-gray-50">
          ⟲
        </button>
      </div>
      {/* District Tooltip */}
      {hovered && (
        <div className="absolute top-4 left-4 bg-white/95 backdrop-blur-sm border border-gray-200 p-3 rounded-lg shadow-lg pointer-events-none z-10 text-sm">
          <p className="font-semibold text-gray-800">{hovered}</p>
          {(() => {
            const data = getDistrictData(hovered);
            if (!data)
              return (
                <p className="text-gray-500 text-xs mt-1">No data available</p>
              );
            return (
              <>
                <p className="text-gray-600 text-xs mt-1">
                  Category: {data.category}
                </p>
                <p className="text-gray-600 text-xs">Stage: {data.stage}%</p>
              </>
            );
          })()}
        </div>
      )}

      {/* Map Legend */}
      <div className="absolute bottom-4 left-4 right-4 flex flex-wrap gap-x-4 gap-y-2 bg-white/95 backdrop-blur-sm p-3 rounded-lg border border-gray-200 shadow-sm">
        {Object.entries(categoryColors).map(([key, color]) => (
          <div
            key={key}
            className="flex items-center gap-1.5 text-xs text-gray-600">
            <span
              className="w-3 h-3 rounded-sm"
              style={{ backgroundColor: color }}
            />
            <span>{key}</span>
          </div>
        ))}
        <div className="flex items-center gap-1.5 text-xs text-gray-600">
          <span
            className="w-3 h-3 rounded-sm"
            style={{ backgroundColor: noDataColor }}
          />
          <span>No Data</span>
        </div>
      </div>
    </div>
  );
}
