import { answer } from "@/lib/chat";
import { errorResponse, readJson } from "@/lib/errors";
import { BAD_PROMPT_MESSAGE, chatBody } from "@/lib/input";
import { AllProvidersFailedError, BadInputError } from "@/lib/providers/chain";
import { checkChatLimit, clientIp } from "@/lib/ratelimit";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const body = chatBody.safeParse(await readJson(request));
    if (!body.success) return errorResponse("BAD_INPUT", BAD_PROMPT_MESSAGE);

    const limit = await checkChatLimit(clientIp(request.headers));
    if (!limit.ok) {
      const message =
        limit.code === "DAILY_CAP"
          ? "Demo quota used for today. See the Benchmark page."
          : "Too many requests. Please wait a moment.";
      return errorResponse(limit.code, message, limit.retryAfterSec);
    }

    return Response.json(await answer(body.data.prompt, body.data.forceTier));
  } catch (error) {
    if (error instanceof BadInputError) {
      return errorResponse("BAD_INPUT", "The model could not accept that question. Try rephrasing or shortening it.");
    }
    if (error instanceof AllProvidersFailedError) {
      return errorResponse("ALL_PROVIDERS_FAILED", "Every model provider is busy right now. Please try again shortly.", 30);
    }
    console.error("chat failed:", (error as Error).message);
    return errorResponse("INTERNAL", "Something went wrong. Please try again.");
  }
}
