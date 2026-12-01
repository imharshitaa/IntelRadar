"use client";

import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { IndicatorSeries } from "@/lib/types";
import { FreshnessTag } from "@/components/intel/FreshnessTag";

function formatValue(v: number, unit: string): string {
  if (unit === "USD") {
    if (Math.abs(v) >= 1e12) return `$${(v / 1e12).toFixed(2)}T`;
    if (Math.abs(v) >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
    return `$${(v / 1e6).toFixed(1)}M`;
  }
  if (unit === "people") {
    if (Math.abs(v) >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
    return `${(v / 1e3).toFixed(0)}K`;
  }
  if (unit === "%") return `${v.toFixed(2)}%`;
  return v.toLocaleString();
}

export function IndicatorChart({ series }: { series: IndicatorSeries }) {
  if (series.points.length === 0) {
    return (
      <div className="rounded border border-base-700 bg-base-900/60 p-3">
        <div className="flex items-center justify-between mb-1">
          <p className="text-sm text-ink-200">{series.indicatorName}</p>
          <FreshnessTag freshness={series.source.freshness} note={series.source.note} />
        </div>
        <p className="text-xs text-ink-400">No data available for this series.</p>
      </div>
    );
  }

  const latest = series.points[series.points.length - 1];

  return (
    <div className="rounded border border-base-700 bg-base-900/60 p-3">
      <div className="flex items-center justify-between mb-1">
        <p className="text-sm text-ink-200">{series.indicatorName}</p>
        <FreshnessTag freshness={series.source.freshness} note={series.source.note} />
      </div>
      <p className="font-data text-lg text-ink-100 mb-2">{formatValue(latest.value, series.unit)}</p>
      <div className="h-32">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={series.points} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
            <XAxis dataKey="date" hide />
            <YAxis hide domain={["dataMin", "dataMax"]} />
            <Tooltip
              formatter={(value: number) => formatValue(value, series.unit)}
              labelFormatter={(label) => label}
              contentStyle={{ background: "#0e131d", border: "1px solid #1a2232", fontSize: 11 }}
            />
            <Line type="monotone" dataKey="value" stroke="#4fd1e8" strokeWidth={1.75} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
