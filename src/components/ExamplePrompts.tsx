const EXAMPLES = [
  { kind: "Easy", text: "What is the capital of Australia?" },
  { kind: "Easy", text: "Convert 12 miles to km." },
  { kind: "Hard", text: "A train leaves at 3:40 pm at 72 km/h; another leaves the same station at 4:10 pm at 90 km/h. When does the second catch up?" },
  { kind: "Hard", text: "Explain why the halting problem is undecidable, in 5 lines." },
];

export function ExamplePrompts({ onPick, disabled }: { onPick: (text: string) => void; disabled: boolean }) {
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Example prompts">
      {EXAMPLES.map(({ kind, text }) => (
        <li key={text}>
          <button type="button" disabled={disabled} onClick={() => onPick(text)} className="btn justify-start text-left text-sm disabled:opacity-60">
            <span className="mr-2 font-bold text-muted">{kind}</span>
            {text.length > 48 ? `${text.slice(0, 48)}…` : text}
          </button>
        </li>
      ))}
    </ul>
  );
}
