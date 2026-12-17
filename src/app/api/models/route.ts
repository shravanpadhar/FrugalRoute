import { createCircuitBreaker } from "@/lib/circuit";
import { modelKey, tiers } from "@/lib/config";
import { errorResponse } from "@/lib/errors";
import { getStore } from "@/lib/kv";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const breaker = createCircuitBreaker(getStore());
    const result = await Promise.all(
      Object.entries(tiers).map(async ([tier, config]) => [
        tier,
        await Promise.all(
          config.chain.map(async ({ provider, model }) => ({
            provider,
            model,
            circuit: (await breaker.isOpen(modelKey({ provider, model }))) ? "open" : "closed",
          })),
        ),
      ]),
    );
    return Response.json({ tiers: Object.fromEntries(result) });
  } catch (error) {
    console.error("models failed:", (error as Error).message);
    return errorResponse("INTERNAL", "Model status is unavailable.");
  }
}
