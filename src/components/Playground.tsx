"use client";

import { useRef, useState } from "react";
import { AnswerCard } from "./AnswerCard";
import { ErrorState } from "./ErrorState";
import { ExamplePrompts } from "./ExamplePrompts";
import { PromptForm } from "./PromptForm";
import { ReceiptPanel } from "./ReceiptPanel";
import { Skeleton } from "./Skeleton";
import type { ApiError, ChatResponse, RouteOnlyResponse, Tier } from "@/types";

interface Failure {
  id: number;
  title: string;
  message: string;
  retryAfterSec?: number;
}

const post = (url: string, body: unknown) =>
  fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

const TITLES: Partial<Record<ApiError["error"]["code"], string>> = {
  RATE_LIMITED: "Slow down a little",
  DAILY_CAP: "Demo quota used for today",
  ALL_PROVIDERS_FAILED: "All providers are busy",
  BAD_INPUT: "That question can't be sent",
};

export function Playground({ models }: { models: Record<Tier, string> }) {
  const [prompt, setPrompt] = useState("");
  const [tier, setTier] = useState<Tier | "auto">("auto");
  const [busy, setBusy] = useState<string | null>(null);
  const [data, setData] = useState<ChatResponse | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const errorCount = useRef(0);

  const fail = (title: string, message: string, retryAfterSec?: number) =>
    setFailure({ id: ++errorCount.current, title, message, retryAfterSec });

  async function ask(text: string) {
    setData(null);
    setFailure(null);
    setBusy("Routing…");
    try {
      // Preview the route first so the button can name the model. It is optional.
      let chosen = tier === "auto" ? undefined : tier;
      if (!chosen) {
        const preview = await post("/api/route-only", { prompt: text }).catch(() => null);
        if (preview?.ok) chosen = ((await preview.json()) as RouteOnlyResponse).tier;
      }
      setBusy(chosen ? `Asking ${models[chosen]}…` : "Asking…");

      const response = await post("/api/chat", { prompt: text, ...(tier === "auto" ? {} : { forceTier: tier }) });
      const body = await response.json();
      if (response.ok) setData(body as ChatResponse);
      else {
        const { code, message, retryAfterSec } = (body as ApiError).error;
        fail(TITLES[code] ?? "Something went wrong", message, retryAfterSec);
      }
    } catch {
      fail("Couldn't reach the server", "Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <PromptForm value={prompt} onChange={setPrompt} tier={tier} onTierChange={setTier} onSubmit={() => ask(prompt)} busy={busy} />
      <ExamplePrompts
        disabled={busy !== null}
        onPick={(text) => {
          setPrompt(text);
          ask(text);
        }}
      />

      <div aria-live="polite" aria-busy={busy !== null}>
        {busy && (
          <div className="card space-y-3">
            <span className="sr-only">{busy}</span>
            <Skeleton className="h-4 w-1/3" />
            <Skeleton />
            <Skeleton />
            <Skeleton className="h-4 w-2/3" />
          </div>
        )}
        {data && (
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_20rem] md:items-start">
            <AnswerCard data={data} />
            <ReceiptPanel receipt={data.receipt} />
          </div>
        )}
        {!busy && !data && !failure && (
          <p className="text-muted">Ask anything. FrugalRoute picks the cheapest model that can answer it.</p>
        )}
      </div>
      {failure && (
        <ErrorState key={failure.id} title={failure.title} message={failure.message} retryAfterSec={failure.retryAfterSec} onRetry={() => ask(prompt)} />
      )}
    </div>
  );
}
