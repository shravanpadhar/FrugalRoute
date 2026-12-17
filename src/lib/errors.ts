import type { ApiError, ErrorCode } from "@/types";

const STATUS: Record<ErrorCode, number> = {
  BAD_INPUT: 400,
  RATE_LIMITED: 429,
  DAILY_CAP: 429,
  INTERNAL: 500,
  ALL_PROVIDERS_FAILED: 503,
};

export function errorResponse(code: ErrorCode, message: string, retryAfterSec?: number, status = STATUS[code]) {
  const body: ApiError = { error: { code, message, ...(retryAfterSec ? { retryAfterSec } : {}) } };
  return Response.json(body, {
    status,
    headers: retryAfterSec ? { "Retry-After": String(retryAfterSec) } : undefined,
  });
}

const MAX_BODY_BYTES = 16_000;

/** Parse a JSON request body; returns undefined for anything that is not small, valid JSON. */
export async function readJson(request: Request): Promise<unknown> {
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) return undefined;
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return undefined;
  try {
    const text = await request.text();
    return text.length > MAX_BODY_BYTES ? undefined : JSON.parse(text);
  } catch {
    return undefined;
  }
}
