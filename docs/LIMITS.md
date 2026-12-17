# Free-tier limits and model checks

Checked on **2026-12-13** from public pages. Numbers marked *to confirm* must be read from your own console.

| Service | Limit | Source |
|---|---|---|
| Groq `gpt-oss-20b` and `gpt-oss-120b` | 30 RPM, 1K RPD, 8K TPM, 200K TPD each (*to confirm*: the page does not clearly label which plan) | console.groq.com/docs/rate-limits |
| Gemini `3.8-flash` (strong tier backup) | Free of charge; about 20 RPD (reported by the project owner from AI Studio), about 5 RPM per third-party reports | ai.google.dev/gemini-api/docs/pricing |
| Gemini `3.1-flash-lite` | Free of charge; RPM and RPD *to confirm* in AI Studio | ai.google.dev/gemini-api/docs/pricing |
| OpenRouter `:free` models | 20 requests/min, 50 requests/day (from the project plan, *to confirm*) | openrouter.ai |
| Upstash Redis | 256 MB, 500K commands/month (from the project plan, *to confirm*) | console.upstash.com |
| Neon Postgres | 100 CU-hours and 1 GB per project (from the project plan, *to confirm*) | console.neon.tech |
| Vercel Hobby | 1M invocations/month, personal non-commercial use (from the project plan, *to confirm*) | vercel.com |

## Model changes against the original plan

- `llama-3.1-8b-instant` was shut down on Groq free and developer accounts on 2026-08-16
  (console.groq.com/docs/deprecations). The cheap tier uses `openai/gpt-oss-20b`, Groq's listed replacement.
- Groq prices on the official models page are higher than several third-party blogs quote. The official figures are
  the ones in `config/prices.json`.
- OpenRouter fallbacks chosen from its public model list: `google/gemma-4-26b-a4b-it:free` (cheap) and
  `nvidia/nemotron-3-ultra-550b-a55b:free` (strong). Their shadow price is the paid variant's price.

## Your console values

| Model | RPM | RPD | TPM | TPD | Date |
|---|---|---|---|---|---|
| | | | | | |
