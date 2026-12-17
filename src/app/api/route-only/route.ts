import { getEnv } from "@/lib/env";
import { errorResponse, readJson } from "@/lib/errors";
import { BAD_PROMPT_MESSAGE, routeBody } from "@/lib/input";
import { checkRouteLimit, clientIp } from "@/lib/ratelimit";
import { predict } from "@/lib/router";

export async function POST(request: Request) {
  try {
    const body = routeBody.safeParse(await readJson(request));
    if (!body.success) return errorResponse("BAD_INPUT", BAD_PROMPT_MESSAGE);

    const limit = await checkRouteLimit(clientIp(request.headers));
    if (!limit.ok) return errorResponse(limit.code, "Too many requests. Please wait a moment.", limit.retryAfterSec);

    return Response.json(predict(body.data.prompt, getEnv().ROUTER_THRESHOLD));
  } catch (error) {
    console.error("route-only failed:", (error as Error).message);
    return errorResponse("INTERNAL", "Something went wrong. Please try again.");
  }
}
