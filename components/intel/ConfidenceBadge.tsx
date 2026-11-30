export function ConfidenceBadge({ score, factors }: { score: number; factors?: string[] }) {
  const tier = score >= 65 ? "high" : score >= 35 ? "moderate" : "low";
  const styles = {
    high: "text-signal-green border-signal-green/30 bg-signal-green/10",
    moderate: "text-signal-blue border-signal-blue/30 bg-signal-blue/10",
    low: "text-signal-amber border-signal-amber/30 bg-signal-amber/10",
  }[tier];
  const label = { high: "High confidence", moderate: "Moderate confidence", low: "Low confidence" }[tier];

  return (
    <div className="inline-flex flex-col gap-1">
      <span className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-data ${styles}`}>
        {label} · {score}/100
      </span>
      {factors && factors.length > 0 && (
        <ul className="text-[11px] text-ink-400 list-disc list-inside space-y-0.5">
          {factors.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
