import { PROVIDER_NAMES } from "@/lib/format";
import type { ChatResponse } from "@/types";

export function AnswerCard({ data }: { data: ChatResponse }) {
  const { answer, receipt } = data;
  const busy = [...new Set(receipt.skipped.map((s) => PROVIDER_NAMES[s.provider]))];
  return (
    <div className="card">
      <h2 className="font-semibold">Answer</h2>
      {receipt.fallbacks_used > 0 && (
        <p className="mt-2 rounded-lg border border-cached px-3 py-2 text-sm text-cached">
          Note: {busy.join(" and ")} {busy.length > 1 ? "were" : "was"} unavailable, so {PROVIDER_NAMES[receipt.provider]}
          {receipt.escalated ? " (strong tier)" : ""} answered.
        </p>
      )}
      {/* Model output is rendered as plain text; React escapes it. */}
      <p className="mt-2 break-words whitespace-pre-wrap">{answer}</p>
    </div>
  );
}
