"use client";

import { useEffect, useState } from "react";

interface Props {
  title?: string;
  message: string;
  retryAfterSec?: number;
  onRetry?: () => void;
}

/** Counts down a rate limit. Give it a new key for each new error. */
export function ErrorState({ title = "Something went wrong", message, retryAfterSec = 0, onRetry }: Props) {
  const [left, setLeft] = useState(retryAfterSec);

  useEffect(() => {
    if (left <= 0) return;
    const timer = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  // A wait of hours (the daily cap) is not worth a ticking countdown or a retry button.
  const tooLong = left > 600;
  return (
    <div role="alert" className="card border-danger">
      <p className="font-semibold text-danger">{title}</p>
      <p className="mt-1">{message}</p>
      {onRetry && !tooLong && (
        <button type="button" onClick={onRetry} disabled={left > 0} className="btn mt-3 disabled:cursor-not-allowed disabled:opacity-60">
          {/* The ticking number is visual only, so screen readers are not interrupted each second. */}
          {left > 0 ? <span aria-hidden="true">Try again in {left}s</span> : "Try again"}
          {left > 0 && <span className="sr-only">Try again, available after a short wait</span>}
        </button>
      )}
    </div>
  );
}
