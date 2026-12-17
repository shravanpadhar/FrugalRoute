import type { Tier } from "@/types";

const STYLES = {
  cheap: { label: "CHEAP", color: "text-cheap", icon: "M5 12l5 5L19 7" },
  strong: { label: "STRONG", color: "text-strong", icon: "M13 3L5 14h6l-1 7 9-12h-6z" },
  cached: { label: "CACHED", color: "text-cached", icon: "M4 7c0-2 4-3 8-3s8 1 8 3-4 3-8 3-8-1-8-3v10c0 2 4 3 8 3s8-1 8-3V7" },
};

/** Always text plus an icon, so the tier never depends on colour alone. */
export function TierBadge({ kind }: { kind: Tier | "cached" }) {
  const { label, color, icon } = STYLES[kind];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border border-current px-2 py-1 text-xs font-bold ${color}`}>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d={icon} />
      </svg>
      {label}
    </span>
  );
}
