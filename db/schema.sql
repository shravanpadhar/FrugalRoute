CREATE TABLE IF NOT EXISTS requests (
  id               BIGSERIAL PRIMARY KEY,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  prompt_hash      CHAR(64)    NOT NULL,          -- sha256, never raw text
  prompt_chars     INT         NOT NULL,
  router_version   TEXT        NOT NULL,
  p_hard           REAL,                           -- null on cache hit
  tier             TEXT        NOT NULL CHECK (tier IN ('cheap','strong')),
  forced           BOOLEAN     NOT NULL DEFAULT false,
  provider         TEXT,                           -- groq | gemini | openrouter | cache
  model            TEXT,
  cache_hit        BOOLEAN     NOT NULL DEFAULT false,
  fallbacks_used   INT         NOT NULL DEFAULT 0,
  latency_ms       INT         NOT NULL,
  input_tokens     INT         NOT NULL DEFAULT 0,
  output_tokens    INT         NOT NULL DEFAULT 0,
  cost_usd         NUMERIC(12,8) NOT NULL DEFAULT 0,
  baseline_cost_usd NUMERIC(12,8) NOT NULL DEFAULT 0,
  status           TEXT        NOT NULL CHECK (status IN ('ok','error')),
  error_code       TEXT
);
CREATE INDEX IF NOT EXISTS idx_requests_created_at ON requests (created_at);
