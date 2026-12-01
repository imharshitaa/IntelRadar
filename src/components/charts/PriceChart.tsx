"use client";

import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { MarketHistory } from "@/lib/types";
import { FreshnessTag } from "@/components/intel/FreshnessTag";

export function PriceChart({ history }: { history: MarketHistory }) {
  if (history.points.length === 0) {
    return (
      <div className="rounded border border-base-700 bg-base-900/60 p-4">
        <div className="flex items-center justify-between mb-2">
          <p className="text-sm text-ink-200">{history.displayName}</p>
          <FreshnessTag freshness={history.source.freshness} note={history.source.note} />
        </div>
        <p className="text-xs text-ink-400">
          Price history unavailable. {history.source.note ?? "Try again later, or check the official exchange."}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded border border-base-700 bg-base-900/60 p-4">
      <div className="flex items-center justify-between mb-2">
        <p className="text-sm text-ink-200">{history.displayName}</p>
        <FreshnessTag freshness={history.source.freshness} note={history.source.note} />
      </div>
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={history.points} margin={{ top: 4, right: 8, bottom: 0, left: 8 }}>
            <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#74839e" }} minTickGap={40} />
            <YAxis tick={{ fontSize: 10, fill: "#74839e" }} domain={["auto", "auto"]} width={50} />
            <Tooltip contentStyle={{ background: "#0e131d", border: "1px solid #1a2232", fontSize: 11 }} />
            <Line type="monotone" dataKey="close" stroke="#4fd1e8" strokeWidth={1.75} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-[10px] text-ink-400">Delayed daily close via Stooq. Not investment advice.</p>
    </div>
  );
}
