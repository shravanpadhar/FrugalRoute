export function DifficultyMeter({ value, threshold }: { value: number; threshold: number }) {
  const pct = Math.round(value * 100);
  const strong = value >= threshold;
  return (
    <div>
      <div className="flex justify-between gap-2 text-sm">
        <span className="text-muted">Difficulty score</span>
        <span className="numeric">
          {value.toFixed(2)} <span className="text-muted">/ threshold {threshold.toFixed(2)}</span>
        </span>
      </div>
      <div
        role="meter"
        aria-label="Difficulty score"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-valuetext={`${value.toFixed(2)}, ${strong ? "at or above" : "below"} the threshold of ${threshold.toFixed(2)}`}
        className="relative mt-1 h-2 rounded-full bg-border"
      >
        <div className={`h-full rounded-full ${strong ? "bg-strong" : "bg-cheap"}`} style={{ width: `${pct}%` }} />
        <div className="absolute -top-1 h-4 w-0.5 bg-text" style={{ left: `${Math.min(99, threshold * 100)}%` }} />
      </div>
    </div>
  );
}
