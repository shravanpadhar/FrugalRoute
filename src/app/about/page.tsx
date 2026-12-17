import type { Metadata } from "next";
import { ArchitectureDiagram } from "@/components/ArchitectureDiagram";
import { HEURISTIC_VERSION, ROUTER_VERSION } from "@/lib/router";
import { REPO_URL } from "@/lib/site";

export const metadata: Metadata = { title: "About" };

const STACK = "Next.js, TypeScript, Tailwind CSS, Recharts, Groq, Gemini, OpenRouter, Upstash Redis, Neon Postgres, scikit-learn on Kaggle, Vercel.";

export default function AboutPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">About</h1>
      <p>
        Many requests sent to a large model are easy. FrugalRoute sends those to a cheaper model, keeps the strong one
        for harder questions, caches repeats and falls back when a provider is busy.
      </p>
      <section className="card">
        <ArchitectureDiagram />
      </section>
      <section className="card">
        <h2 className="font-semibold">How routing works</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>The question becomes TF-IDF word counts plus simple signals such as length, digits and question words.</li>
          <li>A logistic regression turns them into the chance that the cheap model would get it wrong.</li>
          <li>At or above the threshold the question goes to the strong tier; below it, to the cheap tier.</li>
        </ol>
        {ROUTER_VERSION === HEURISTIC_VERSION && (
          <p className="mt-2 rounded-lg border border-cached px-3 py-2 text-sm text-cached">
            The trained model is not installed yet. A simple keyword and length heuristic is routing for now.
          </p>
        )}
      </section>
      <section className="card">
        <h2 className="font-semibold">Limitations</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>The router learns from exam-style questions. Everyday chat may be routed less well.</li>
          <li>Costs are estimates: free tiers bill nothing, and the always-strong figure assumes the same token counts.</li>
          <li>The cache matches only the same question, ignoring case and spacing.</li>
          <li>Single questions only: no conversation memory, files or images.</li>
          <li>Free quotas are small, so the demo has a daily limit.</li>
        </ul>
      </section>
      <section className="card">
        <h2 className="font-semibold">Built with</h2>
        <p className="mt-2">{STACK}</p>
        {REPO_URL && (
          <p className="mt-2">
            <a className="underline" href={REPO_URL}>Source on GitHub</a>
          </p>
        )}
      </section>
    </div>
  );
}
