import { PrivacyNote } from "./PrivacyNote";
import type { Tier } from "@/types";

const MAX = 2000;

interface Props {
  value: string;
  onChange: (value: string) => void;
  tier: Tier | "auto";
  onTierChange: (tier: Tier | "auto") => void;
  onSubmit: () => void;
  /** Button text while a request is running, otherwise null. */
  busy: string | null;
}

export function PromptForm({ value, onChange, tier, onTierChange, onSubmit, busy }: Props) {
  const disabled = busy !== null || value.trim().length === 0;
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!disabled) onSubmit();
      }}
    >
      <label htmlFor="prompt" className="block font-medium">
        Your question
      </label>
      <textarea
        id="prompt"
        value={value}
        maxLength={MAX}
        rows={4}
        aria-describedby="privacy-note char-count"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }}
        className="w-full rounded-xl border border-control bg-surface p-3 text-base"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm">
          Route
          <select
            value={tier}
            onChange={(event) => onTierChange(event.target.value as Tier | "auto")}
            className="min-h-11 rounded-lg border border-control bg-surface px-2 text-base"
          >
            <option value="auto">Let the router decide</option>
            <option value="cheap">Force cheap</option>
            <option value="strong">Force strong</option>
          </select>
        </label>
        <span id="char-count" className="numeric text-sm text-muted">
          {value.length} / {MAX}
        </span>
        <button type="submit" disabled={disabled} className="btn border-transparent bg-text text-bg disabled:cursor-not-allowed disabled:opacity-60">
          {busy ?? "Ask (Ctrl+Enter)"}
        </button>
      </div>
      <PrivacyNote id="privacy-note" />
    </form>
  );
}
