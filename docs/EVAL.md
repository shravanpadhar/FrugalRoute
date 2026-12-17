# Evaluation

## Question

Can routing cut cost by at least 50% against "always use the strong model" while losing less than 2 percentage points
of accuracy?

## Data

| Source | Kind | Items |
|---|---|---|
| ARC-Easy (`allenai/ai2_arc`, test) | Easy multiple choice | 300 |
| GSM8K (`openai/gsm8k`, test) | Grade-school maths, numeric answer | 300 |
| MMLU-Pro (`TIGER-Lab/MMLU-Pro`, test) | Hard multiple choice, stratified by category | 300 |

Split 60/20/20 into train, validation and test inside each source, seed 42.

## Labelling

Both models answer every question at temperature 0, with an output limit of 1,024 tokens for the cheap model and 2,048 for the strong one. The last
`Answer: X` is extracted by regex; numbers match within 1e-6. There is no model judge. When the format is missing, the
last letter or number is used and counted as a parse fallback.

## Router

Label: `needs_strong = cheap model answered wrongly`. Features: TF-IDF over unigrams and bigrams (3,000 terms,
`min_df=3`, sublinear tf) plus 13 hand-made signals. Model: logistic regression with balanced class weights; `C`
chosen by 5-fold cross-validation with the vocabulary refitted inside each fold.

The threshold is swept from 0 to 1 on validation. The cheapest threshold with an accuracy drop under 2 points wins.
Results are then read once from the test split.

## Baselines

Always cheap, always strong, random routing with the same strong share, longest-prompt routing with the same strong
share, and an oracle that uses the strong model only when it rescues a wrong cheap answer.

## Can the target be met?

Paid USD per million tokens, checked 2026-12-13:

| Model | Input | Output |
|---|---|---|
| `openai/gpt-oss-20b` (cheap) | 0.17 | 0.36 |
| `openai/gpt-oss-120b` (strong) | 0.33 | 0.71 |
| `gemini-3.8-flash` | 0.75 | 3.75 |

The strong model is `gpt-oss-120b`. Against it, always using the cheap model saves 1 − 0.17/0.33 = 48% on input and
1 − 0.36/0.71 = 49% on output. **The 50% target is therefore out of reach with this pair**, and the router's saving will
be lower than that ceiling because hard questions still go to the strong model. The target is left as it was and the
result is reported against it.

`gemini-3.8-flash` would have allowed up to 90% on price, but third-party reports and the project's AI Studio account put
its free tier at about 20 requests a day, so labelling 900 questions would take 45 days. It is the live app's backup.

The plan's default cheap model, `llama-3.1-8b-instant`, was shut down by Groq for free and developer accounts on
2026-08-16.

## Results

Not run yet. After notebook 03, paste its printed table here and report it as it is, whether or not the target is met.

| Strategy | Accuracy | Drop (pp) | Cost per 1k | Saving | Strong share |
|---|---|---|---|---|---|
| Always cheap | | | | | |
| Always strong | | | | | |
| Random | | | | | |
| Length heuristic | | | | | |
| FrugalRoute | | | | | |
| Oracle | | | | | |
