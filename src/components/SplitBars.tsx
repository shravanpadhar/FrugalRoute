/** Horizontal bars as plain HTML: every value is printed, so no tooltip is needed. */
export function SplitBars({ title, rows }: { title: string; rows: { label: string; value: number; color: string }[] }) {
  const total = rows.reduce((sum, r) => sum + r.value, 0);
  return (
    <section className="card">
      <h2 className="font-semibold">{title}</h2>
      {total === 0 ? (
        <p className="mt-2 text-sm text-muted">No answered requests in this period.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {rows.map((r) => (
            <li key={r.label}>
              <div className="flex justify-between gap-2 text-sm">
                <span>{r.label}</span>
                <span className="numeric">
                  {r.value} <span className="text-muted">({Math.round((100 * r.value) / total)}%)</span>
                </span>
              </div>
              <div aria-hidden="true" className="mt-1 h-2 rounded-r bg-border">
                <div className="h-full rounded-r" style={{ width: `${(100 * r.value) / total}%`, background: r.color }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
