import "server-only";
import { neon } from "@neondatabase/serverless";
import { getEnv } from "./env";

export type Query = (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;

/** Returns null when no database is configured; the app still answers questions. */
export function getDb(): Query | null {
  const url = getEnv().DATABASE_URL;
  if (!url) return null;
  const sql = neon(url);
  return (text, params = []) => sql.query(text, params) as Promise<Record<string, unknown>[]>;
}
