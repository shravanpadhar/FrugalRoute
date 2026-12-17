import { getDb } from "@/lib/db";
import { getStore } from "@/lib/kv";
import { ROUTER_VERSION } from "@/lib/router";

export const dynamic = "force-dynamic";

async function check(run: () => Promise<boolean>) {
  try {
    return await run();
  } catch (error) {
    console.error("health check failed:", (error as Error).message);
    return false;
  }
}

export async function GET() {
  const [redis, db] = await Promise.all([
    check(async () => {
      const store = getStore();
      return store.kind === "upstash" && (await store.ping());
    }),
    check(async () => {
      const query = getDb();
      if (!query) return false;
      await query("SELECT 1");
      return true;
    }),
  ]);
  const ok = redis && db;
  return Response.json({ ok, redis, db, router_version: ROUTER_VERSION }, { status: ok ? 200 : 503 });
}
