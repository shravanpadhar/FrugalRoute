const BOXES: { y: number; title: string; detail: string }[] = [
  { y: 8, title: "Browser", detail: "POST /api/chat" },
  { y: 78, title: "Rate limit", detail: "per IP and per day · Upstash Redis" },
  { y: 148, title: "Router", detail: "features + logistic regression" },
  { y: 218, title: "Exact-match cache", detail: "hit: answer at no cost" },
];

function Box({ x, y, width, title, detail, stroke = "var(--control)" }: { x: number; y: number; width: number; title: string; detail: string; stroke?: string }) {
  return (
    <g>
      <rect x={x} y={y} width={width} height={50} rx={10} fill="var(--surface)" stroke={stroke} strokeWidth={1.5} />
      <text x={x + width / 2} y={y + 21} textAnchor="middle" fontSize={13} fontWeight={700} fill="var(--text)">{title}</text>
      <text x={x + width / 2} y={y + 38} textAnchor="middle" fontSize={10.5} fill="var(--muted)">{detail}</text>
    </g>
  );
}

export function ArchitectureDiagram() {
  const arrow = (d: string) => <path d={d} fill="none" stroke="var(--muted)" strokeWidth={1.5} markerEnd="url(#arrow)" />;
  return (
    <svg viewBox="0 0 360 500" className="mx-auto w-full max-w-md" role="img" aria-labelledby="arch-title arch-desc">
      <title id="arch-title">How a request moves through FrugalRoute</title>
      <desc id="arch-desc">
        The browser posts to the chat API, which applies a rate limit, scores difficulty, checks the cache, then calls
        the cheap or strong tier. The cheap tier tries Groq, Gemini then OpenRouter; the strong tier tries Groq, Gemini then OpenRouter. Metadata is logged to
        Postgres.
      </desc>
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 0L10 5L0 10z" fill="var(--muted)" />
        </marker>
      </defs>
      {BOXES.map((b) => (
        <Box key={b.title} x={60} width={240} y={b.y} title={b.title} detail={b.detail} />
      ))}
      {arrow("M180 58V76")}
      {arrow("M180 128V146")}
      {arrow("M180 198V216")}
      {arrow("M180 268C180 290 90 284 90 306")}
      {arrow("M180 268C180 290 270 284 270 306")}
      <Box x={8} y={308} width={164} title="Cheap tier" detail="Groq → Gemini → OpenRouter" stroke="var(--cheap)" />
      <Box x={188} y={308} width={164} title="Strong tier" detail="Groq → Gemini → OpenRouter" stroke="var(--strong)" />
      {arrow("M90 358C90 380 180 374 180 394")}
      {arrow("M270 358C270 380 180 374 180 394")}
      <Box x={60} y={396} width={240} title="Cost, cache and log" detail="tokens × price · Neon Postgres" />
      <text x={180} y={478} textAnchor="middle" fontSize={11} fill="var(--muted)">
        Training runs offline on Kaggle and ships as JSON.
      </text>
    </svg>
  );
}
