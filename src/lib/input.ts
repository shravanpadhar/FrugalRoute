import { z } from "zod";
import { MAX_PROMPT_CHARS } from "./config";
import { sanitize } from "./normalize";

const prompt = z.string().transform(sanitize).pipe(z.string().min(1).max(MAX_PROMPT_CHARS));

export const chatBody = z.object({ prompt, forceTier: z.enum(["cheap", "strong"]).optional() });
export const routeBody = z.object({ prompt });

export const BAD_PROMPT_MESSAGE = `Send JSON with a "prompt" of 1 to ${MAX_PROMPT_CHARS} characters.`;
