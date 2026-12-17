# FrugalRoute: a cost-aware LLM router

**Live demo:** [frugalroute-alpha.vercel.app](https://frugalroute-alpha.vercel.app)

Sends easy questions to a cheap model and hard ones to a strong model, with caching and fallbacks.

**Target:** cut spend by at least 50% with an accuracy drop under 2 percentage points.

**Result:** not measured yet. The benchmark has to be run on Kaggle first (see below).

> **The strong model is `gpt-oss-120b` on Groq**, with `gemini-3.8-flash` as its backup. At these paid prices the most
> that can be saved is about 49%, so the 50% target cannot be met with this pair. See
> [docs/EVAL.md](docs/EVAL.md#can-the-target-be-met).

## How it works

```mermaid
flowchart TD
    U["Browser"] -->|POST /api/chat| RL{"Rate limit<br/>per IP + daily cap"}
    RL -->|over limit| E["429"]
    RL -->|ok| RT["Router<br/>features + logistic regression"]
    RT --> CK{"Exact-match cache"}
    CK -->|hit| RESP["Answer + receipt"]
    CK -->|miss, p_hard below threshold| CH["Cheap tier<br/>Groq → Gemini → OpenRouter"]
    CK -->|miss, p_hard at or above| ST["Strong tier<br/>Groq → Gemini → OpenRouter"]
    CH -->|all fail| ST
    CH --> COST["Shadow cost, cache, log"]
    ST --> COST
    COST --> RESP
    COST --> DB[("Neon Postgres<br/>metadata only")]
```

1. The router turns the question into TF-IDF terms plus simple signals (length, digits, question words, options).
2. A logistic regression, trained offline, gives the chance the cheap model would get it wrong. In production this is a
   dot product in TypeScript: no ML library and no model download.
3. Each tier is an ordered chain of providers. A 429 opens that provider's circuit; a 5xx is retried once; a timeout
   moves on.
4. Every request logs tokens, latency and **shadow cost**: the tokens used × published paid prices. The demo runs on
   free tiers, so the real bill is $0.

Until `router/router_weights.json` is replaced with a trained model, a simple keyword and length heuristic routes, and
the app says so (`heuristic-v1` on the receipt).

## Run it locally

Needs Node 22 or newer.

```bash
npm install
cp .env.example .env.local   # then add your keys
npm run dev
```

With no Upstash keys the app uses an in-memory store (local only; a Vercel deployment refuses to run without Redis).
With no `DATABASE_URL` it answers questions but the dashboard shows no data.

| Command | What it does |
|---|---|
| `npm test` | Unit and API tests (no keys, no network) |
| `npm run typecheck` | Type check |
| `npm run lint` | ESLint |
| `npm run check:prices` | Fails if a configured model has no price |

## Set up the services

All free, no credit card. Record your real limits in [docs/LIMITS.md](docs/LIMITS.md).

| Variable | Where to get it |
|---|---|
| `GROQ_API_KEY` | console.groq.com → API Keys |
| `GEMINI_API_KEY` | aistudio.google.com → Get API key (do not link billing) |
| `OPENROUTER_API_KEY` | openrouter.ai → Keys (set the credit limit to 0) |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | console.upstash.com → Create Database → REST API |
| `DATABASE_URL` | console.neon.tech → Create project → pooled connection string |

Then run [db/schema.sql](db/schema.sql) once in the Neon SQL editor.

## Reproduce the benchmark on Kaggle

Upload the notebooks in [notebooks/](notebooks/) in order.

1. `01_build_eval_set.ipynb`: Internet on, Run All, Save Version.
2. `02_label_with_models.ipynb`: add the secrets `GROQ_API_KEY` (and `GEMINI_API_KEY`), add notebook 01's output as
   input, Run All. The free plans have daily limits, so it takes more than one run: each time, also add the previous
   output of this notebook as input, and it carries on where it stopped. On Groq's free plan, 900 questions take
   roughly 3 to 6 days (an estimate from its daily token limit).
3. `03_train_router_and_eval.ipynb`: add both outputs as input, Run All.

Then copy `router_weights.json` and `parity_samples.json` into `router/`, `eval_results.json` into `data/`,
`cost_quality_curve.png` into `docs/screenshots/`, and run `npm test`. The parity test must pass.

## Deploy on Vercel

1. vercel.com → Add New → Project → import this repository (framework: Next.js).
2. Add every variable from `.env.example` for Production and Preview, then Deploy.
3. Open `/api/health`; it should return `"ok": true`.

Environment changes apply only after a redeploy. Vercel Hobby is for personal, non-commercial use.

## API

| Method and path | Purpose |
|---|---|
| `POST /api/chat` `{ prompt, forceTier? }` | Answer plus receipt |
| `POST /api/route-only` `{ prompt }` | Routing decision and top features, no model call |
| `GET /api/stats?days=7` | Dashboard totals (1–30 days) |
| `GET /api/models` | Tier chains and circuit state |
| `GET /api/health` | Redis, database and router version |

## Privacy and security

Prompts and answers are kept only in the Redis cache for 7 days, never in Postgres. IP addresses are hashed before
being used as rate-limit keys. Keys stay server-side. Free-tier AI providers may use inputs to improve their services,
and the app tells users so.

## Known limitations

- The strong tier's small free quota means many live "strong" answers come from the Groq fallback.
- The router learns from exam-style questions (ARC-Easy, GSM8K, MMLU-Pro), not everyday chat.
- With about 180 test questions, a 2-point accuracy difference is within noise; the benchmark reports an interval.
- The always-strong cost in a live receipt assumes the strong model would use the same number of tokens.
- Exact-match cache only, single-turn questions only.
- A script rotating IP addresses can still use up the daily cap.

## With a budget

Paid tiers for steadier latency, a mid tier, a semantic cache, streaming, and labels from real traffic.

## Stack

Next.js, TypeScript, Tailwind CSS, Recharts, Upstash Redis, Neon Postgres, scikit-learn (Kaggle only), Vitest, Vercel.

MIT licence.
