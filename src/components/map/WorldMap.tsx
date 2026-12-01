import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ComposableMap, Geographies, Geography, Marker, ZoomableGroup } from "react-simple-maps";
import { ZoomIn, ZoomOut, RotateCcw } from "lucide-react";

export interface MapCountryPoint {
  iso3: string;
  name: string;
  centroid: [number, number];
  count: number;
  avgRelevance: number;
}

const GEO_URL = `${import.meta.env.BASE_URL}world-110m.json`;

function colorForRelevance(avg: number): string {
  if (avg >= 65) return "#e0636b";
  if (avg >= 35) return "#e0a239";
  return "#4f8bf0";
}

export function WorldMap({ points }: { points: MapCountryPoint[] }) {
  const navigate = useNavigate();
  const [hovered, setHovered] = useState<MapCountryPoint | null>(null);
  const [zoom, setZoom] = useState(1);
  const [center, setCenter] = useState<[number, number]>([10, 20]);

  const maxCount = Math.max(1, ...points.map((p) => p.count));

  return (
    <div className="relative rounded border border-base-700 bg-base-900/40">
      <div className="absolute top-2 right-2 z-10 flex flex-col gap-1">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(8, z * 1.5))}
          className="rounded border border-base-600 bg-base-900/90 p-1.5 text-ink-300 hover:text-signal-cyan"
          aria-label="Zoom in"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(1, z / 1.5))}
          className="rounded border border-base-600 bg-base-900/90 p-1.5 text-ink-300 hover:text-signal-cyan"
          aria-label="Zoom out"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            setZoom(1);
            setCenter([10, 20]);
          }}
          className="rounded border border-base-600 bg-base-900/90 p-1.5 text-ink-300 hover:text-signal-cyan"
          aria-label="Reset view"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {hovered && (
        <div className="absolute top-2 left-2 z-10 rounded border border-base-600 bg-base-900/95 px-3 py-2 text-xs text-ink-200 max-w-xs">
          <p className="text-sm text-ink-100">{hovered.name}</p>
          <p className="text-ink-400 mt-0.5">
            {hovered.count} tracked event{hovered.count === 1 ? "" : "s"} · avg. relevance {Math.round(hovered.avgRelevance)}
          </p>
        </div>
      )}

      <ComposableMap
        projection="geoEqualEarth"
        projectionConfig={{ scale: 150 }}
        className="h-[420px] w-full lg:h-[520px]"
      >
        <ZoomableGroup zoom={zoom} center={center} onMoveEnd={({ coordinates, zoom: z }) => {
          setCenter(coordinates as [number, number]);
          setZoom(z);
        }}>
          <Geographies geography={GEO_URL}>
            {({ geographies }) =>
              geographies.map((geo) => (
                <Geography
                  key={geo.rsmKey}
                  geography={geo}
                  fill="#121826"
                  stroke="#273246"
                  strokeWidth={0.5}
                  style={{
                    default: { outline: "none" },
                    hover: { outline: "none", fill: "#1a2232" },
                    pressed: { outline: "none" },
                  }}
                />
              ))
            }
          </Geographies>

          {points.map((p) => {
            const r = 3 + (p.count / maxCount) * 9;
            return (
              <Marker
                key={p.iso3}
                coordinates={p.centroid}
                onMouseEnter={() => setHovered(p)}
                onMouseLeave={() => setHovered(null)}
                onClick={() => navigate(`/countries/${p.iso3.toLowerCase()}`)}
                style={{ default: { cursor: "pointer" }, hover: { cursor: "pointer" }, pressed: { cursor: "pointer" } }}
              >
                <circle r={r} fill={colorForRelevance(p.avgRelevance)} fillOpacity={0.75} stroke="#05070c" strokeWidth={0.75} />
              </Marker>
            );
          })}
        </ZoomableGroup>
      </ComposableMap>
    </div>
  );
}
