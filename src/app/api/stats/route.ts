import { getDb } from "@/lib/db";
import { errorResponse } from "@/lib/errors";
import { getStore } from "@/lib/kv";
import { dailyKey } from "@/lib/ratelimit";
import { getStats } from "@/lib/stats";

export const dynamic = "force-dynamic";

/** Redis keeps a daily counter, so something can be shown while the database is down. */
async function requestsToday(): Promise<number | null> {
  try {
    return (await getStore().get<number>(dailyKey())) ?? 0;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("days") ?? "7";
  const days = Number(raw);
  if (!Number.isInteger(days) || days < 1 || days > 30) {
    return errorResponse("BAD_INPUT", "days must be a whole number from 1 to 30.");
  }

  try {
    const db = getDb();
    if (db) {
      return Response.json(await getStats(db, days), {
        headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=60" },
      });
    }
  } catch (error) {
    console.error("stats failed:", (error as Error).message);
  }
  const body = {
    error: { code: "INTERNAL", message: "Stats are unavailable right now." },
    requests_today: await requestsToday(),
  };
  return Response.json(body, { status: 503 });
}
