import "server-only";
import { z } from "zod";

// Dashboards often keep the quotes from a pasted KEY="value" line, while dotenv removes them.
function clean(value: unknown) {
  if (typeof value !== "string") return value;
  const text = value.trim().replace(/^(["'])(.*)\1$/, "$2").trim();
  return text === "" ? undefined : text;
}

// An empty value means "not set".
const optional = <T extends z.ZodType>(schema: T) => z.preprocess(clean, schema.optional());

const schema = z.object({
  GROQ_API_KEY: optional(z.string().trim()),
  GEMINI_API_KEY: optional(z.string().trim()),
  OPENROUTER_API_KEY: optional(z.string().trim()),
  UPSTASH_REDIS_REST_URL: optional(z.url()),
  UPSTASH_REDIS_REST_TOKEN: optional(z.string().trim()),
  DATABASE_URL: optional(z.string().trim()),
  ROUTER_THRESHOLD: optional(z.coerce.number().min(0).max(1)),
  DAILY_REQUEST_CAP: optional(z.coerce.number().int().positive()),
  PER_IP_PER_MINUTE: optional(z.coerce.number().int().positive()),
  NEXT_PUBLIC_SITE_URL: optional(z.url()),
});

export type Env = Omit<z.infer<typeof schema>, "DAILY_REQUEST_CAP" | "PER_IP_PER_MINUTE"> & {
  DAILY_REQUEST_CAP: number;
  PER_IP_PER_MINUTE: number;
};

/** Read and validate the environment. Called inside request handlers, never at import time. */
export function getEnv(): Env {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    // Name the variables only: the values may be secrets.
    const names = [...new Set(parsed.error.issues.map((i) => i.path.join(".")))].join(", ");
    throw new Error(`Invalid environment variables: ${names}`);
  }
  return {
    ...parsed.data,
    DAILY_REQUEST_CAP: parsed.data.DAILY_REQUEST_CAP ?? 300,
    PER_IP_PER_MINUTE: parsed.data.PER_IP_PER_MINUTE ?? 8,
  };
}
