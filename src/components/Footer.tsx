import { REPO_URL } from "@/lib/site";

export function Footer() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto max-w-5xl px-4 py-4 text-sm text-muted">
        FrugalRoute, a cost-aware LLM router. A personal, non-commercial demo.{" "}
        {REPO_URL && (
          <a href={REPO_URL} className="underline">
            Source on GitHub
          </a>
        )}
      </div>
    </footer>
  );
}
